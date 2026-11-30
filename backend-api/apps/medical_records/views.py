"""
Medical Records Views — Role-Scoped (PATIENT: own, DOCTOR: own patients, ADMIN: all).
"""
from django.db import models
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import MedicalRecord
from .serializers import MedicalRecordSerializer
from .drug_interactions import check_drug_interactions
from .hmac_utils import generate_prescription_hmac, verify_prescription_hmac
from apps.accounts.models import DoctorProfile
from apps.appointments.models import Appointment


class MedicalRecordListView(generics.ListCreateAPIView):
    serializer_class = MedicalRecordSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs = MedicalRecord.objects.select_related(
            'patient', 'patient__patient_profile',
            'doctor__user', 'doctor__clinic',
            'appointment__clinic', 'appointment__time_slot'
        )
        if user.role == 'PATIENT':
            return qs.filter(patient=user)
        elif user.role == 'DOCTOR':
            return qs.filter(
                models.Q(doctor__user=user) |
                models.Q(patient__appointments__doctor__user=user)
            ).distinct()
        return qs

    def create(self, request, *args, **kwargs):
        user = request.user
        if user.role not in ('DOCTOR', 'ADMIN'):
            return Response(
                {'status': 'error', 'message': 'Chỉ Bác sĩ hoặc Quản trị viên mới có quyền tạo bệnh án.'},
                status=status.HTTP_403_FORBIDDEN
            )

        data = request.data.copy()
        appointment_id = data.get('appointment')
        doctor_profile = getattr(user, 'doctor_profile', None)

        if not doctor_profile:
            if appointment_id:
                app = Appointment.objects.filter(id=appointment_id).select_related('doctor').first()
                if app:
                    doctor_profile = app.doctor
            if not doctor_profile and data.get('doctor'):
                doctor_profile = DoctorProfile.objects.filter(id=data.get('doctor')).first()
            if not doctor_profile:
                doctor_profile = DoctorProfile.objects.first()

        if appointment_id:
            existing = MedicalRecord.objects.filter(appointment_id=appointment_id).first()
            if existing:
                for field in ('diagnosis', 'symptoms', 'prescription', 'notes', 'follow_up_date'):
                    if field in data:
                        val = data[field]
                        if field == 'follow_up_date' and not val:
                            val = None
                        setattr(existing, field, val)
                if doctor_profile:
                    existing.doctor = doctor_profile
                existing.save()
                Appointment.objects.filter(id=appointment_id).update(status=Appointment.Status.COMPLETED)
                return Response({
                    'status': 'success',
                    'data': MedicalRecordSerializer(existing).data,
                    'message': 'Đã cập nhật hồ sơ bệnh án thành công.'
                })

        if 'follow_up_date' in data and not data.get('follow_up_date'):
            data['follow_up_date'] = None
        serializer = self.get_serializer(data=data)
        serializer.is_valid(raise_exception=True)
        record = serializer.save(doctor=doctor_profile)
        if record.appointment_id:
            Appointment.objects.filter(id=record.appointment_id).update(status=Appointment.Status.COMPLETED)
        return Response({
            'status': 'success',
            'data': MedicalRecordSerializer(record).data,
            'message': 'Đã tạo hồ sơ bệnh án thành công.'
        }, status=status.HTTP_201_CREATED)


class MedicalRecordDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = MedicalRecordSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs = MedicalRecord.objects.select_related(
            'patient', 'patient__patient_profile',
            'doctor__user', 'doctor__clinic',
            'appointment__clinic', 'appointment__time_slot',
            'dispensed_by'
        )
        if user.role == 'PATIENT':
            return qs.filter(patient=user)
        elif user.role == 'DOCTOR':
            return qs.filter(
                models.Q(doctor__user=user) |
                models.Q(patient__appointments__doctor__user=user)
            ).distinct()
        return qs

    def update(self, request, *args, **kwargs):
        # RBAC Check: Dược sĩ bị cấm sửa đổi bệnh án EMR (Bảng 4.8 / Table 29 trong Đồ án)
        if request.user.role == 'PHARMACIST':
            return Response({
                'status': 'error',
                'message': 'Dược sĩ không có quyền chỉnh sửa nội dung bệnh án lâm sàng EMR.'
            }, status=status.HTTP_403_FORBIDDEN)
        return super().update(request, *args, **kwargs)


class PharmacyPrescriptionListView(APIView):
    """
    GET /api/medical-records/pharmacy/prescriptions/
    Danh sách các đơn thuốc ngoại trú cho Dược sĩ thẩm định và phát thuốc.
    Hỗ trợ lọc theo trạng thái (status=PENDING/DISPENSED/all) và tìm kiếm (search).
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        if user.role not in ('PHARMACIST', 'ADMIN', 'DOCTOR'):
            return Response({
                'status': 'error',
                'message': 'Chỉ Dược sĩ, Bác sĩ hoặc Quản trị viên mới có quyền truy cập Cổng Dược.'
            }, status=status.HTTP_403_FORBIDDEN)

        qs = MedicalRecord.objects.exclude(prescription='').select_related(
            'patient', 'patient__patient_profile',
            'doctor__user', 'doctor__clinic',
            'appointment__clinic', 'appointment__time_slot',
            'dispensed_by'
        ).order_by('-created_at')

        status_filter = request.query_params.get('status')
        if status_filter and status_filter.upper() in ('PENDING', 'DISPENSED', 'CANCELLED'):
            qs = qs.filter(prescription_status=status_filter.upper())

        search = request.query_params.get('search', '').strip()
        if search:
            qs = qs.filter(
                models.Q(prescription_code__icontains=search) |
                models.Q(patient__first_name__icontains=search) |
                models.Q(patient__last_name__icontains=search) |
                models.Q(patient__username__icontains=search) |
                models.Q(patient__phone__icontains=search) |
                models.Q(diagnosis__icontains=search)
            )

        serializer = MedicalRecordSerializer(qs, many=True)
        return Response({
            'status': 'success',
            'data': serializer.data,
            'count': qs.count()
        })


class PharmacyVerifyHMACView(APIView):
    """
    POST /api/medical-records/pharmacy/verify-hmac/
    Thẩm định chữ ký số HMAC-SHA256 của đơn thuốc chống can thiệp trái phép.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        from apps.accounts.models import DoctorProfile

        record_id = request.data.get('record_id')
        code = request.data.get('prescription_code', '').strip()
        signature = request.data.get('signature', '').strip()
        prescription_text = request.data.get('prescription', '')
        patient_id = request.data.get('patient_id')
        doctor_id = request.data.get('doctor_id')

        # Nạp record từ Database nếu có record_id hoặc prescription_code
        record = None
        if record_id:
            record = MedicalRecord.objects.filter(id=record_id).select_related('doctor', 'patient').first()
        elif code:
            record = MedicalRecord.objects.filter(prescription_code=code).select_related('doctor', 'patient').first()

        if record:
            code = record.prescription_code
            patient_id = record.patient_id
            doctor_id = record.doctor.user_id if (record.doctor and record.doctor.user_id) else (record.doctor_id or 0)
            if prescription_text is None or prescription_text == '':
                prescription_text = record.prescription
            if not signature:
                signature = record.hmac_signature
        else:
            # Nếu gửi doctor_id là DoctorProfile ID, thử chuyển sang User ID
            if doctor_id:
                doc_prof = DoctorProfile.objects.filter(id=doctor_id).first()
                if doc_prof and doc_prof.user_id:
                    # Kiểm tra xem chữ ký khớp với doc_prof.user_id hay doctor_id
                    test_hmac = generate_prescription_hmac(code, patient_id or 0, doc_prof.user_id, prescription_text or '')
                    if signature and test_hmac.lower() == signature.lower():
                        doctor_id = doc_prof.user_id

        expected_hmac = generate_prescription_hmac(
            code,
            patient_id or 0,
            doctor_id or 0,
            prescription_text or ''
        )

        # Nếu chưa khớp, kiểm tra fallback với DoctorProfile user_id nếu có
        is_valid = bool(signature and expected_hmac.lower() == signature.lower())
        if not is_valid and doctor_id:
            doc_prof = DoctorProfile.objects.filter(id=doctor_id).first()
            if doc_prof and doc_prof.user_id:
                alt_hmac = generate_prescription_hmac(code, patient_id or 0, doc_prof.user_id, prescription_text or '')
                if alt_hmac.lower() == signature.lower():
                    expected_hmac = alt_hmac
                    is_valid = True

        return Response({
            'status': 'success',
            'data': {
                'is_valid': is_valid,
                'prescription_code': code,
                'computed_hmac': expected_hmac,
                'provided_hmac': signature,
                'message': (
                    'Chữ ký số HMAC-SHA256 hợp lệ: Dữ liệu đơn thuốc toàn vẹn và nguyên bản.'
                    if is_valid else
                    'CẢNH BÁO: Chữ ký số không khớp! Dữ liệu đơn thuốc đã bị thay đổi trái phép (Data Tampering).'
                )
            }
        })


class PharmacyDispenseView(APIView):
    """
    POST /api/medical-records/pharmacy/prescriptions/<int:pk>/dispense/
    Dược sĩ xác nhận đã cấp phát thuốc cho người bệnh.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        user = request.user
        if user.role not in ('PHARMACIST', 'ADMIN'):
            return Response({
                'status': 'error',
                'message': 'Chỉ Dược sĩ hoặc Quản trị viên mới có quyền xác nhận phát thuốc.'
            }, status=status.HTTP_403_FORBIDDEN)

        record = MedicalRecord.objects.filter(pk=pk).select_related('patient', 'doctor').first()
        if not record:
            return Response({
                'status': 'error',
                'message': 'Không tìm thấy đơn thuốc yêu cầu.'
            }, status=status.HTTP_404_NOT_FOUND)

        if not record.prescription or not record.prescription.strip():
            return Response({
                'status': 'error',
                'message': 'Hồ sơ này không có danh mục thuốc kê đơn.'
            }, status=status.HTTP_400_BAD_REQUEST)

        if record.prescription_status == MedicalRecord.PrescriptionStatus.DISPENSED:
            return Response({
                'status': 'warning',
                'message': f"Đơn thuốc đã được cấp phát trước đó vào lúc {record.dispensed_at.strftime('%H:%M %d/%m/%Y') if record.dispensed_at else ''}."
            }, status=status.HTTP_400_BAD_REQUEST)

        # Cập nhật trạng thái
        record.prescription_status = MedicalRecord.PrescriptionStatus.DISPENSED
        record.dispensed_at = timezone.now()
        record.dispensed_by = user
        notes = request.data.get('pharmacist_notes', '')
        if notes:
            record.pharmacist_notes = notes
        record.save()

        return Response({
            'status': 'success',
            'data': MedicalRecordSerializer(record).data,
            'message': f"Đã xác nhận cấp phát thành công đơn thuốc #{record.prescription_code} cho bệnh nhân {record.patient.get_full_name()}."
        })



class CheckDrugInteractionsView(APIView):
    """
    POST /api/medical-records/check-interactions/
    Kiểm tra tương tác thuốc từ chuỗi đơn thuốc.
    Body: { "prescription": "Aspirin 81mg|...\nWarfarin 5mg|..." }
    Returns: { "interactions": [...], "has_warnings": true/false }
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        prescription = request.data.get('prescription', '')
        if not prescription:
            return Response({
                'status': 'success',
                'data': {'interactions': [], 'has_warnings': False}
            })

        interactions = check_drug_interactions(prescription)
        return Response({
            'status': 'success',
            'data': {
                'interactions': interactions,
                'has_warnings': len(interactions) > 0,
            }
        })
