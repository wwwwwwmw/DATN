# -*- coding: utf-8 -*-
"""
HMAC-SHA256 Utility for Prescription Integrity & Verification.
Tuân thủ Công thức 2.1 trong Báo cáo Đồ án MedTech AI:
HMAC(K, m) = H((K ^ opad) || H((K ^ ipad) || m))
"""
import hmac
import hashlib
import json
from django.conf import settings

# Khóa bí mật dùng chung cho giải thuật HMAC-SHA256 đơn thuốc
PRESCRIPTION_HMAC_SECRET = 'medtech-ai-prescription-hmac-sha256-secret-2026'


def get_hmac_secret() -> str:
    return getattr(settings, 'PRESCRIPTION_HMAC_SECRET', PRESCRIPTION_HMAC_SECRET)


def canonicalize_prescription_data(code: str, patient_id: int, doctor_id: int, prescription_text: str) -> str:
    """
    Chuẩn hóa dữ liệu đơn thuốc thành Canonical JSON với key sắp xếp tăng dần.
    Đảm bảo tính nhất quán tuyệt đối giữa lúc tạo chữ ký và lúc dược sĩ đối soát.
    """
    data = {
        "code": (code or "").strip(),
        "doctor_id": int(doctor_id) if doctor_id else 0,
        "patient_id": int(patient_id) if patient_id else 0,
        "prescription": (prescription_text or "").strip()
    }
    return json.dumps(data, sort_keys=True, separators=(',', ':'))


def generate_prescription_hmac(code: str, patient_id: int, doctor_id: int, prescription_text: str) -> str:
    """
    Sinh chữ ký số HMAC-SHA256 cho đơn thuốc.
    """
    canonical_str = canonicalize_prescription_data(code, patient_id, doctor_id, prescription_text)
    return hmac.new(
        get_hmac_secret().encode('utf-8'),
        canonical_str.encode('utf-8'),
        hashlib.sha256
    ).hexdigest()


def verify_prescription_hmac(code: str, patient_id: int, doctor_id: int, prescription_text: str, signature: str) -> bool:
    """
    Đối soát tính toàn vẹn chữ ký số HMAC-SHA256.
    Trả về True nếu dữ liệu nguyên vẹn, False nếu phát hiện can thiệp trái phép.
    """
    if not signature:
        return False
    expected_hmac = generate_prescription_hmac(code, patient_id, doctor_id, prescription_text)
    return hmac.compare_digest(expected_hmac.lower(), signature.strip().lower())
