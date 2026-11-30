from django.urls import path
from . import views

app_name = 'medical_records'

urlpatterns = [
    path('', views.MedicalRecordListView.as_view(), name='list'),
    path('<int:pk>/', views.MedicalRecordDetailView.as_view(), name='detail'),
    path('check-interactions/', views.CheckDrugInteractionsView.as_view(), name='check-interactions'),

    # Pharmacy Endpoints cho Dược sĩ
    path('pharmacy/prescriptions/', views.PharmacyPrescriptionListView.as_view(), name='pharmacy-prescriptions'),
    path('pharmacy/verify-hmac/', views.PharmacyVerifyHMACView.as_view(), name='pharmacy-verify-hmac'),
    path('pharmacy/prescriptions/<int:pk>/dispense/', views.PharmacyDispenseView.as_view(), name='pharmacy-dispense'),
]
