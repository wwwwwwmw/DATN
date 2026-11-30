import { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { medicalRecordAPI } from '../services/api'
import { parseMedications } from '../utils/prescriptionTemplate'
import QRScannerModal from '../components/QRScannerModal'
import {
  ShieldCheck, ShieldAlert, QrCode, Search, CheckCircle2,
  Clock, RefreshCw, AlertCircle, FileText, CheckCircle, Shield
} from 'lucide-react'

export default function PharmacyPortal() {
  const { user } = useAuth()

  // Danh sách đơn thuốc
  const [prescriptions, setPrescriptions] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [searchInput, setSearchInput] = useState('')
  const [hasSearched, setHasSearched] = useState(false)

  // Đơn thuốc đang hiển thị
  const [selectedRecord, setSelectedRecord] = useState<any | null>(null)
  const [pharmacistNote, setPharmacistNote] = useState('')
  const [isDispensing, setIsDispensing] = useState(false)
  const [dispenseSuccessMsg, setDispenseSuccessMsg] = useState('')
  const [dispenseErrorMsg, setDispenseErrorMsg] = useState('')

  // Trạng thái thẩm định chữ ký số HMAC-SHA256
  const [verifyingHmac, setVerifyingHmac] = useState(false)
  const [hmacResult, setHmacResult] = useState<{
    isValid: boolean
    message: string
    computedHmac: string
    providedHmac: string
    isTamperedDemo?: boolean
  } | null>(null)

  // Modal quét mã QR (Camera & File upload)
  const [isQrScannerOpen, setIsQrScannerOpen] = useState(false)

  // Tải danh sách đơn thuốc ban đầu từ API
  const fetchAllPrescriptions = async () => {
    setLoading(true)
    try {
      const res = await medicalRecordAPI.pharmacyPrescriptions({})
      const list = res?.data?.data || []
      setPrescriptions(list)

      // Nếu chưa có đơn được chọn và danh sách có dữ liệu, chọn đơn đầu tiên làm mẫu
      if (!selectedRecord && list.length > 0 && !hasSearched) {
        handleSelectPrescription(list[0])
      }
    } catch (err: any) {
      console.error('Error fetching prescriptions:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAllPrescriptions()
  }, [])

  // Thẩm định chữ ký số HMAC-SHA256
  const verifyRecordHmac = async (record: any) => {
    if (!record) return
    setVerifyingHmac(true)
    setHmacResult(null)

    try {
      const testPrescriptionText = record.prescription || ''
      const signatureToVerify = record.hmac_signature || ''

      const res = await medicalRecordAPI.verifyHMAC({
        record_id: record.id,
        prescription_code: record.prescription_code,
        patient_id: record.patient,
        doctor_id: record.doctor,
        prescription: testPrescriptionText,
        signature: signatureToVerify
      })

      const data = res?.data?.data
      if (data) {
        setHmacResult({
          isValid: data.is_valid,
          message: data.message,
          computedHmac: data.computed_hmac,
          providedHmac: data.provided_hmac,
        })
      }
    } catch (err: any) {
      console.error('Error verifying HMAC:', err)
    } finally {
      setVerifyingHmac(false)
    }
  }

  // Chọn và load đơn thuốc
  const handleSelectPrescription = (record: any) => {
    setSelectedRecord(record)
    setDispenseSuccessMsg('')
    setDispenseErrorMsg('')
    setPharmacistNote(record.pharmacist_notes || '')
    verifyRecordHmac(record)
  }

  // Tìm kiếm theo mã đơn thuốc
  const handleSearch = (codeToSearch?: string) => {
    const rawTerm = (codeToSearch !== undefined ? codeToSearch : searchInput).trim()
    setHasSearched(true)
    setDispenseSuccessMsg('')
    setDispenseErrorMsg('')

    if (!rawTerm) {
      if (prescriptions.length > 0) {
        handleSelectPrescription(prescriptions[0])
      }
      return
    }

    const termUpper = rawTerm.toUpperCase()

    // 1. Tìm trong danh sách đã tải
    const found = prescriptions.find((p: any) =>
      (p.prescription_code && p.prescription_code.toUpperCase().includes(termUpper)) ||
      String(p.id) === termUpper ||
      (p.patient_code && p.patient_code.toUpperCase().includes(termUpper)) ||
      (p.patient_name && p.patient_name.toUpperCase().includes(termUpper)) ||
      (p.patient_phone && p.patient_phone.includes(termUpper))
    )

    if (found) {
      handleSelectPrescription(found)
    } else {
      setSelectedRecord(null)
    }
  }

  // Khi quét QR thành công (từ camera hoặc tải ảnh lên)
  const handleScanSuccess = (scannedCode: string) => {
    setSearchInput(scannedCode)
    handleSearch(scannedCode)
  }

  // Xác nhận phát thuốc
  const handleConfirmDispense = async () => {
    if (!selectedRecord) return
    if (selectedRecord.prescription_status === 'DISPENSED') {
      alert('Đơn thuốc này đã được cấp phát trước đó.')
      return
    }

    if (hmacResult && !hmacResult.isValid) {
      if (!window.confirm('CẢNH BÁO NGUY HIỂM: Chữ ký số HMAC của đơn thuốc không khớp (dữ liệu có nguy cơ bị can thiệp)! Bạn có chắc chắn muốn tiếp tục phát thuốc không?')) {
        return
      }
    }

    setIsDispensing(true)
    setDispenseSuccessMsg('')
    setDispenseErrorMsg('')

    try {
      const res = await medicalRecordAPI.dispensePrescription(selectedRecord.id, {
        pharmacist_notes: pharmacistNote.trim()
      })
      const updatedRecord = res?.data?.data
      setDispenseSuccessMsg(`Đã xác nhận cấp phát thành công đơn thuốc #${selectedRecord.prescription_code}!`)

      if (updatedRecord) {
        setSelectedRecord(updatedRecord)
        // Cập nhật lại trong list prescriptions
        setPrescriptions(prev => prev.map(p => p.id === updatedRecord.id ? updatedRecord : p))
      }
    } catch (err: any) {
      console.error('Error dispensing prescription:', err)
      setDispenseErrorMsg(err?.response?.data?.message || 'Có lỗi xảy ra khi xác nhận cấp phát thuốc.')
    } finally {
      setIsDispensing(false)
    }
  }

  const parsedMedications = selectedRecord ? parseMedications(selectedRecord.prescription) : []
  const isDispensed = selectedRecord?.prescription_status === 'DISPENSED'

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '16px 20px', fontFamily: 'system-ui, sans-serif' }}>
      {/* Header tinh gọn: Kiểm tra đơn thuốc */}
      <div style={{
        background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
        borderRadius: 16,
        padding: '22px 28px',
        color: '#fff',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 16,
        boxShadow: '0 10px 25px -5px rgba(2, 132, 199, 0.25)',
        marginBottom: 20
      }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 800, margin: '0 0 6px 0', letterSpacing: -0.5 }}>
            Kiểm tra đơn thuốc
          </h1>
          <p style={{ margin: 0, fontSize: 13.5, opacity: 0.9 }}>
            Quét mã QR / Nhập mã đơn &bull; Thẩm định chữ ký số HMAC-SHA256 &bull; Xác nhận cấp phát thuốc
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            background: 'rgba(255,255,255,0.15)',
            backdropFilter: 'blur(8px)',
            padding: '10px 18px',
            borderRadius: 12,
            border: '1px solid rgba(255,255,255,0.25)',
            textAlign: 'right'
          }}>
            <div style={{ fontSize: 11, textTransform: 'uppercase', opacity: 0.85, fontWeight: 600 }}>Dược sĩ phụ trách</div>
            <div style={{ fontSize: 15, fontWeight: 700 }}>
              {user?.first_name || user?.last_name ? `DS. ${user.first_name} ${user.last_name}` : 'DS. Lê Thị Mai'}
            </div>
            <div style={{ fontSize: 12, color: '#bae6fd' }}>Khoa Dược Bệnh Viện</div>
          </div>
          <button
            onClick={fetchAllPrescriptions}
            title="Làm mới dữ liệu"
            style={{
              background: '#fff',
              color: '#0369a1',
              border: 'none',
              padding: '12px',
              borderRadius: 12,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
            }}
          >
            <RefreshCw size={20} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* THANH TÌM KIẾM THEO MÃ ĐƠN & QUÉT QR CODE */}
      <div style={{
        background: '#fff',
        borderRadius: 14,
        padding: '16px 20px',
        border: '1px solid #e2e8f0',
        boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
        marginBottom: 20
      }}>
        <form
          onSubmit={(e) => { e.preventDefault(); handleSearch(); }}
          style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}
        >
          <div style={{ position: 'relative', flex: 1, minWidth: 280 }}>
            <Search size={18} color="#94a3b8" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              placeholder="Nhập mã đơn thuốc (VD: MĐT-42-20261106, MĐT-44 hoặc tên/SĐT bệnh nhân)..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              style={{
                width: '100%',
                padding: '11px 14px 11px 40px',
                borderRadius: 10,
                border: '1px solid #cbd5e1',
                fontSize: 14,
                outline: 'none',
                boxSizing: 'border-box'
              }}
            />
          </div>

          <button
            type="submit"
            style={{
              background: '#0284c7',
              color: '#fff',
              border: 'none',
              padding: '11px 20px',
              borderRadius: 10,
              fontSize: 13.5,
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              boxShadow: '0 2px 6px rgba(2, 132, 199, 0.25)'
            }}
          >
            <Search size={16} /> Tìm đơn
          </button>

          <button
            type="button"
            onClick={() => setIsQrScannerOpen(true)}
            style={{
              background: '#f0fdf4',
              color: '#15803d',
              border: '1.5px solid #86efac',
              padding: '11px 18px',
              borderRadius: 10,
              fontSize: 13.5,
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              boxShadow: '0 2px 6px rgba(22, 163, 74, 0.15)'
            }}
          >
            <QrCode size={18} /> Quét mã QR
          </button>
        </form>
      </div>

      {/* THÔNG BÁO THÀNH CÔNG HOẶC LỖI KHI CẤP PHÁT */}
      {dispenseSuccessMsg && (
        <div style={{
          marginBottom: 16,
          padding: '14px 18px',
          background: '#f0fdf4',
          border: '1px solid #86efac',
          borderRadius: 12,
          color: '#15803d',
          fontSize: 14,
          display: 'flex',
          alignItems: 'center',
          gap: 10
        }}>
          <CheckCircle2 size={20} />
          <strong>{dispenseSuccessMsg}</strong>
        </div>
      )}

      {dispenseErrorMsg && (
        <div style={{
          marginBottom: 16,
          padding: '14px 18px',
          background: '#fef2f2',
          border: '1px solid #fecaca',
          borderRadius: 12,
          color: '#b91c1c',
          fontSize: 14,
          display: 'flex',
          alignItems: 'center',
          gap: 10
        }}>
          <AlertCircle size={20} />
          <strong>{dispenseErrorMsg}</strong>
        </div>
      )}

      {/* HIỂN THỊ KẾT QUẢ ĐƠN THUỐC HOẶC THÔNG BÁO KHÔNG CÓ TRONG CƠ SỞ DỮ LIỆU */}
      {selectedRecord ? (
        <div style={{
          background: '#fff',
          borderRadius: 16,
          border: '1px solid #e2e8f0',
          overflow: 'hidden',
          boxShadow: '0 4px 16px rgba(0,0,0,0.04)'
        }}>
          {/* Header Đơn Thuốc */}
          <div style={{
            padding: '20px 24px',
            borderBottom: '1px solid #f1f5f9',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            background: isDispensed ? '#f8fafc' : '#fff'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ fontSize: 20, fontWeight: 800, color: '#0f172a' }}>
                {selectedRecord.prescription_code || `MĐT-${selectedRecord.id}`}
              </div>

              {/* NHÃN TRẠNG THÁI: ĐÃ PHÁT THUỐC HAY CHƯA */}
              {isDispensed ? (
                <span style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 14px',
                  borderRadius: 20,
                  fontSize: 12.5,
                  fontWeight: 800,
                  background: '#dcfce7',
                  color: '#15803d',
                  border: '1.5px solid #86efac'
                }}>
                  <CheckCircle size={15} /> ĐÃ PHÁT THUỐC
                </span>
              ) : (
                <span style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 14px',
                  borderRadius: 20,
                  fontSize: 12.5,
                  fontWeight: 800,
                  background: '#ffedd5',
                  color: '#c2410c',
                  border: '1.5px solid #fdba74'
                }}>
                  <Clock size={15} /> CHƯA PHÁT THUỐC
                </span>
              )}
            </div>
          </div>

          {/* Dòng ghi chú thời gian phát thuốc (nếu đã phát) */}
          {isDispensed && (
            <div style={{
              padding: '10px 24px',
              background: '#f0fdf4',
              borderBottom: '1px solid #dcfce7',
              fontSize: 13,
              color: '#166534',
              display: 'flex',
              alignItems: 'center',
              gap: 8
            }}>
              <CheckCircle2 size={16} />
              <span>
                Đã cấp phát lúc: <strong>{new Date(selectedRecord.dispensed_at || selectedRecord.updated_at).toLocaleString('vi-VN')}</strong>
              </span>
            </div>
          )}

          <div style={{ padding: '24px' }}>
            {/* PANEL THẨM ĐỊNH CHỮ KÝ SỐ HMAC-SHA256 (CÔNG THỨC 2.1 TRONG ĐỒ ÁN) */}
            <div style={{
              background: '#f8fafc',
              borderRadius: 14,
              padding: 16,
              border: '1px solid #e2e8f0',
              marginBottom: 20
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <Shield size={18} color="#0284c7" />
                <span style={{ fontWeight: 700, fontSize: 13.5, color: '#0f172a' }}>
                  Thẩm định Chữ ký số HMAC-SHA256 (Chống giả mạo đơn thuốc)
                </span>
              </div>

              {verifyingHmac ? (
                <div style={{ fontSize: 13, color: '#64748b' }}>Đang đối soát chữ ký số mật mã...</div>
              ) : hmacResult?.isValid ? (
                <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8, padding: '10px 14px', color: '#166534', fontSize: 13 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
                    <ShieldCheck size={18} color="#16a34a" /> CHỮ KÝ SỐ HỢP LỆ — TOÀN VẸN 100%
                  </div>
                  <div style={{ fontSize: 11.5, marginTop: 4, opacity: 0.9 }}>
                    Đơn thuốc nguyên bản từ Bác sĩ điều trị, không có dấu hiệu can thiệp hay sửa đổi trái phép dữ liệu.
                  </div>
                  <div style={{ fontSize: 11, fontFamily: 'Consolas, monospace', marginTop: 4, color: '#15803d' }}>
                    HMAC-SHA256: {hmacResult.computedHmac}
                  </div>
                </div>
              ) : hmacResult && !hmacResult.isValid ? (
                <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '10px 14px', color: '#991b1b', fontSize: 13 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
                    <ShieldAlert size={18} color="#dc2626" /> CẢNH BÁO NGUY HIỂM: CHỮ KÝ SỐ KHÔNG KHỚP!
                  </div>
                  <div style={{ fontSize: 12, marginTop: 4 }}>
                    Dữ liệu đơn thuốc đã bị thay đổi trái phép (Data Tampering) hoặc không xuất phát từ hệ thống EMR gốc!
                  </div>
                  <div style={{ fontSize: 11, fontFamily: 'Consolas, monospace', marginTop: 4 }}>
                    HMAC: {hmacResult.providedHmac || 'null'}
                  </div>
                </div>
              ) : null}
            </div>

            {/* THÔNG TIN NGƯỜI BỆNH & BÁC SĨ CHỈ ĐỊNH */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16, marginBottom: 20 }}>
              <div style={{ background: '#f8fafc', padding: 14, borderRadius: 10, border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: 4 }}>
                  Thông tin người bệnh
                </div>
                <div style={{ fontSize: 15, fontWeight: 700, color: '#0f172a' }}>
                  {selectedRecord.patient_name || 'Nguyễn Văn An'}
                </div>
                <div style={{ fontSize: 12.5, color: '#475569', marginTop: 4, lineHeight: 1.5 }}>
                  Mã BN: <strong>#{selectedRecord.patient_code || 'BN-10023'}</strong> &bull; Giới tính: {selectedRecord.patient_gender || 'Nam'} &bull; Tuổi: {selectedRecord.patient_age || '42'} tuổi<br />
                  Điện thoại: {selectedRecord.patient_phone || '0901234567'}<br />
                  Địa chỉ: {selectedRecord.patient_address || 'TP. Hồ Chí Minh'}
                </div>
              </div>

              <div style={{ background: '#f8fafc', padding: 14, borderRadius: 10, border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: 4 }}>
                  Bác sĩ chỉ định kê đơn
                </div>
                <div style={{ fontSize: 15, fontWeight: 700, color: '#0f172a' }}>
                  BS. {selectedRecord.doctor_name || 'Sarah Jenkins'}
                </div>
                <div style={{ fontSize: 12.5, color: '#475569', marginTop: 4, lineHeight: 1.5 }}>
                  Chuyên khoa: {selectedRecord.doctor_specialization || 'Nội Tim mạch'}<br />
                  Cơ sở: {selectedRecord.clinic_name || 'Bệnh viện Đa khoa Quốc tế MedTech Sài Gòn'}<br />
                  Chẩn đoán (ICD-10): <strong style={{ color: '#b91c1c' }}>{selectedRecord.diagnosis || 'Chưa cập nhật'}</strong>
                </div>
              </div>
            </div>

            {/* DANH MỤC THUỐC ĐIỀU TRỊ */}
            <div style={{ marginBottom: 20 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: '#0f172a', marginBottom: 10 }}>
                Chỉ định thuốc điều trị
              </div>
              <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, overflow: 'hidden' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 13 }}>
                  <thead>
                    <tr style={{ background: '#f1f5f9', color: '#475569', borderBottom: '1px solid #e2e8f0' }}>
                      <th style={{ padding: '10px 14px' }}>Tên thuốc / Hoạt chất</th>
                      <th style={{ padding: '10px 14px' }}>Tổng SL</th>
                      <th style={{ padding: '10px 14px' }}>Phân liều 4 bữa (Sáng / Trưa / Chiều / Tối)</th>
                      <th style={{ padding: '10px 14px' }}>Số ngày</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parsedMedications.length > 0 ? (
                      parsedMedications.map((med, idx) => (
                        <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '10px 14px' }}>
                            <div style={{ fontWeight: 700, color: '#0f172a' }}>{med.name}</div>
                            <div style={{ fontSize: 11.5, color: '#64748b' }}>{med.note}</div>
                          </td>
                          <td style={{ padding: '10px 14px', fontWeight: 700, color: '#0284c7' }}>
                            {med.totalQuantity || '1 hộp'}
                          </td>
                          <td style={{ padding: '10px 14px' }}>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                              <span style={{ background: '#eff6ff', color: '#1d4ed8', padding: '3px 8px', borderRadius: 4, fontSize: 11.5, fontWeight: 600 }}>
                                Sáng: {med.morning}
                              </span>
                              <span style={{ background: '#eff6ff', color: '#1d4ed8', padding: '3px 8px', borderRadius: 4, fontSize: 11.5, fontWeight: 600 }}>
                                Trưa: {med.noon}
                              </span>
                              <span style={{ background: '#eff6ff', color: '#1d4ed8', padding: '3px 8px', borderRadius: 4, fontSize: 11.5, fontWeight: 600 }}>
                                Chiều: {med.afternoon}
                              </span>
                              <span style={{ background: '#eff6ff', color: '#1d4ed8', padding: '3px 8px', borderRadius: 4, fontSize: 11.5, fontWeight: 600 }}>
                                Tối: {med.evening}
                              </span>
                            </div>
                          </td>
                          <td style={{ padding: '10px 14px', color: '#64748b' }}>
                            {med.days} ngày
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} style={{ padding: 14, textAlign: 'center', color: '#64748b' }}>
                          {selectedRecord.prescription || 'Chưa có thông tin thuốc.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* KHU VỰC XÁC NHẬN CẤP PHÁT THUỐC */}
            <div style={{
              background: isDispensed ? '#f8fafc' : '#f0fdf4',
              borderRadius: 12,
              padding: 20,
              border: isDispensed ? '1px solid #e2e8f0' : '1.5px solid #86efac'
            }}>
              {isDispensed ? (
                <div style={{ textAlign: 'center', color: '#166534' }}>
                  <CheckCircle2 size={36} color="#16a34a" style={{ margin: '0 auto 8px auto' }} />
                  <div style={{ fontSize: 16, fontWeight: 800 }}>ĐƠN THUỐC NÀY ĐÃ ĐƯỢC CẤP PHÁT HOÀN TẤT</div>
                  <div style={{ fontSize: 13, marginTop: 4, color: '#475569' }}>
                    Thuốc đã được xuất khỏi kho dược và giao tận tay người bệnh. Bạn có thể xem lại tại mục <strong>"Lịch sử phát thuốc"</strong> trên thanh menu.
                  </div>
                </div>
              ) : (
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14, color: '#166534', marginBottom: 8 }}>
                    Dược sĩ ghi chú & Dặn dò khi phát thuốc:
                  </div>
                  <textarea
                    rows={2}
                    placeholder="Ghi chú thêm của dược sĩ khi giao thuốc cho bệnh nhân (ví dụ: Uống sau bữa ăn, tránh ánh nắng trực tiếp, bảo quản mát...)"
                    value={pharmacistNote}
                    onChange={(e) => setPharmacistNote(e.target.value)}
                    style={{
                      width: '100%',
                      borderRadius: 8,
                      border: '1px solid #cbd5e1',
                      padding: '10px 12px',
                      fontSize: 13,
                      marginBottom: 14,
                      boxSizing: 'border-box'
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleConfirmDispense}
                    disabled={isDispensing}
                    style={{
                      width: '100%',
                      background: '#16a34a',
                      color: '#fff',
                      border: 'none',
                      padding: '14px 20px',
                      borderRadius: 10,
                      fontSize: 15,
                      fontWeight: 800,
                      cursor: isDispensing ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 10,
                      boxShadow: '0 4px 12px rgba(22, 163, 74, 0.3)'
                    }}
                  >
                    <CheckCircle2 size={20} />
                    {isDispensing ? 'Đang lưu vào hệ thống EMR...' : 'Xác nhận ĐÃ PHÁT THUỐC cho người bệnh'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : hasSearched ? (
        /* THÔNG BÁO KHÔNG CÓ ĐƠN TRONG CƠ SỞ DỮ LIỆU */
        <div style={{
          background: '#fff',
          borderRadius: 16,
          border: '1.5px dashed #f59e0b',
          padding: '60px 24px',
          textAlign: 'center',
          boxShadow: '0 4px 12px rgba(0,0,0,0.02)'
        }}>
          <AlertCircle size={48} color="#d97706" style={{ margin: '0 auto 12px auto' }} />
          <div style={{ fontSize: 18, fontWeight: 800, color: '#92400e' }}>
            Không có đơn thuốc trong cơ sở dữ liệu
          </div>
          <p style={{ fontSize: 14, color: '#b45309', maxWidth: 480, margin: '8px auto 16px auto' }}>
            Hệ thống không tìm thấy đơn thuốc nào khớp với mã <strong>"{searchInput}"</strong>. Vui lòng kiểm tra lại mã đơn hoặc quét lại mã QR trên phiếu khám!
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
            <button
              type="button"
              onClick={() => { setSearchInput(''); handleSearch(''); }}
              style={{
                background: '#fff',
                border: '1px solid #cbd5e1',
                padding: '8px 16px',
                borderRadius: 8,
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              Xem danh sách đơn thuốc có sẵn
            </button>
            <button
              type="button"
              onClick={() => setIsQrScannerOpen(true)}
              style={{
                background: '#0284c7',
                color: '#fff',
                border: 'none',
                padding: '8px 16px',
                borderRadius: 8,
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 6
              }}
            >
              <QrCode size={16} /> Quét lại mã QR
            </button>
          </div>
        </div>
      ) : (
        /* CHƯA NHẬP TÌM KIẾM */
        <div style={{
          background: '#fff',
          borderRadius: 16,
          border: '2px dashed #cbd5e1',
          padding: '60px 20px',
          textAlign: 'center',
          color: '#64748b'
        }}>
          <FileText size={48} color="#94a3b8" style={{ margin: '0 auto 12px auto' }} />
          <div style={{ fontSize: 16, fontWeight: 700, color: '#334155' }}>
            Sẵn sàng kiểm tra đơn thuốc
          </div>
          <div style={{ fontSize: 13, marginTop: 4 }}>
            Nhập mã đơn thuốc vào thanh tìm kiếm hoặc bấm <strong>"Quét mã QR"</strong> để mở camera/tải ảnh đơn thuốc.
          </div>
        </div>
      )}

      {/* MODAL QUÉT MÃ QR (CAMERA & TẢI ẢNH) */}
      <QRScannerModal
        isOpen={isQrScannerOpen}
        onClose={() => setIsQrScannerOpen(false)}
        onScanSuccess={handleScanSuccess}
      />
    </div>
  )
}
