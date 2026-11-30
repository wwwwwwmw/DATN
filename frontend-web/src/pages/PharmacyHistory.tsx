import { useState, useEffect } from 'react'
import { medicalRecordAPI } from '../services/api'
import { parseMedications, generatePrescriptionHtml } from '../utils/prescriptionTemplate'
import {
  Clock, CheckCircle, Search, Printer, FileText,
  RefreshCw, User, Stethoscope, Pill, ChevronDown, ChevronUp
} from 'lucide-react'

export default function PharmacyHistory() {
  const [dispensedList, setDispensedList] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [expandedId, setExpandedId] = useState<number | null>(null)

  const fetchDispensedHistory = async () => {
    setLoading(true)
    try {
      const res = await medicalRecordAPI.pharmacyPrescriptions({ status: 'DISPENSED' })
      const list = res?.data?.data || []
      setDispensedList(list)
    } catch (err) {
      console.error('Error fetching dispensed history:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDispensedHistory()
  }, [])

  // In đơn thuốc
  const handlePrint = (record: any, e?: React.MouseEvent) => {
    if (e) e.stopPropagation()
    const html = generatePrescriptionHtml(record)
    const printWindow = window.open('', '_blank', 'width=950,height=850')
    if (printWindow) {
      printWindow.document.write(html)
      printWindow.document.close()
      printWindow.focus()
      printWindow.print()
    }
  }

  const toggleExpand = (id: number) => {
    setExpandedId(prev => prev === id ? null : id)
  }

  // Lọc theo tìm kiếm
  const filteredList = dispensedList.filter((item: any) => {
    if (!searchTerm.trim()) return true
    const term = searchTerm.toLowerCase().trim()
    return (
      (item.prescription_code && item.prescription_code.toLowerCase().includes(term)) ||
      (item.patient_name && item.patient_name.toLowerCase().includes(term)) ||
      (item.patient_code && item.patient_code.toLowerCase().includes(term)) ||
      (item.patient_phone && item.patient_phone.includes(term)) ||
      (item.diagnosis && item.diagnosis.toLowerCase().includes(term))
    )
  })

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '16px 20px', fontFamily: 'system-ui, sans-serif' }}>
      {/* Header tinh gọn */}
      <div style={{
        background: 'linear-gradient(135deg, #0f766e 0%, #0d9488 100%)',
        borderRadius: 16,
        padding: '20px 26px',
        color: '#fff',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 16,
        boxShadow: '0 10px 25px -5px rgba(13, 148, 136, 0.25)',
        marginBottom: 20
      }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 800, margin: '0 0 4px 0', letterSpacing: -0.5 }}>
            Lịch sử phát thuốc
          </h1>
          <p style={{ margin: 0, fontSize: 13, opacity: 0.9 }}>
            Danh sách đơn thuốc ngoại trú đã cấp phát &bull; Bấm vào từng đơn để xem chi tiết
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            background: 'rgba(255,255,255,0.15)',
            backdropFilter: 'blur(8px)',
            padding: '6px 14px',
            borderRadius: 10,
            border: '1px solid rgba(255,255,255,0.25)',
            textAlign: 'right'
          }}>
            <span style={{ fontSize: 12, opacity: 0.85 }}>Đã cấp phát: </span>
            <strong style={{ fontSize: 16 }}>{dispensedList.length} đơn</strong>
          </div>
          <button
            onClick={fetchDispensedHistory}
            title="Làm mới lịch sử"
            style={{
              background: '#fff',
              color: '#0f766e',
              border: 'none',
              padding: '10px',
              borderRadius: 10,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
            }}
          >
            <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Thanh tìm kiếm */}
      <div style={{
        background: '#fff',
        borderRadius: 12,
        padding: '12px 16px',
        border: '1px solid #e2e8f0',
        boxShadow: '0 2px 6px rgba(0,0,0,0.02)',
        marginBottom: 16,
        display: 'flex',
        alignItems: 'center',
        gap: 12
      }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <Search size={16} color="#94a3b8" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
          <input
            type="text"
            placeholder="Tìm nhanh theo Mã đơn, Tên bệnh nhân, SĐT hoặc chẩn đoán..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              width: '100%',
              padding: '9px 12px 9px 36px',
              borderRadius: 8,
              border: '1px solid #cbd5e1',
              fontSize: 13.5,
              outline: 'none',
              boxSizing: 'border-box'
            }}
          />
        </div>
        <span style={{ fontSize: 12.5, color: '#64748b', fontWeight: 600, whiteSpace: 'nowrap' }}>
          Tổng: <strong>{filteredList.length}</strong> đơn
        </span>
      </div>

      {/* DANH SÁCH RÚT GỌN (COMPACT ACCORDION LIST) */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '50px 20px', color: '#64748b', background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0' }}>
          <div className="loading-spinner" style={{ margin: '0 auto 10px auto' }} />
          <div style={{ fontSize: 13 }}>Đang tải danh sách lịch sử cấp phát thuốc...</div>
        </div>
      ) : filteredList.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {filteredList.map((item: any) => {
            const isExpanded = expandedId === item.id
            const meds = parseMedications(item.prescription)
            const dispensedDateStr = item.dispensed_at
              ? new Date(item.dispensed_at).toLocaleString('vi-VN')
              : new Date(item.updated_at).toLocaleString('vi-VN')

            return (
              <div
                key={item.id}
                style={{
                  background: '#fff',
                  borderRadius: 12,
                  border: isExpanded ? '1.5px solid #0d9488' : '1px solid #e2e8f0',
                  boxShadow: isExpanded ? '0 4px 14px rgba(13, 148, 136, 0.12)' : '0 1px 4px rgba(0,0,0,0.02)',
                  overflow: 'hidden',
                  transition: 'all 0.2s ease-in-out'
                }}
              >
                {/* HÀNG RÚT GỌN (COMPACT SUMMARY ROW) */}
                <div
                  onClick={() => toggleExpand(item.id)}
                  style={{
                    padding: '12px 18px',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    cursor: 'pointer',
                    background: isExpanded ? '#f0fdfa' : '#fff',
                    userSelect: 'none'
                  }}
                >
                  {/* Mã đơn & Trạng thái */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 220 }}>
                    <span style={{ fontSize: 14, fontWeight: 800, color: '#0f172a' }}>
                      {item.prescription_code || `MĐT-${item.id}`}
                    </span>
                    <span style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      padding: '3px 8px',
                      borderRadius: 12,
                      fontSize: 11,
                      fontWeight: 800,
                      background: '#dcfce7',
                      color: '#15803d',
                      border: '1px solid #86efac'
                    }}>
                      <CheckCircle size={12} /> ĐÃ PHÁT THUỐC
                    </span>
                  </div>

                  {/* Thông tin Bệnh nhân */}
                  <div style={{ flex: 1, minWidth: 200, fontSize: 13 }}>
                    <div style={{ fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <User size={14} color="#0284c7" />
                      {item.patient_name || 'Bệnh nhân'}
                      <span style={{ fontWeight: 400, color: '#64748b', fontSize: 12 }}>
                        (#{item.patient_code || `BN-${item.patient}`})
                      </span>
                    </div>
                    <div style={{ color: '#64748b', fontSize: 12, marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 300 }}>
                      Chẩn đoán: {item.diagnosis || 'Khám lâm sàng'}
                    </div>
                  </div>

                  {/* Ngày giờ phát */}
                  <div style={{ fontSize: 12, color: '#475569', display: 'flex', alignItems: 'center', gap: 6, minWidth: 170 }}>
                    <Clock size={14} color="#0f766e" />
                    <span>{dispensedDateStr}</span>
                  </div>

                  {/* Nút thao tác: In & Xem chi tiết */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button
                      type="button"
                      onClick={(e) => handlePrint(item, e)}
                      title="In đơn thuốc"
                      style={{
                        background: '#fff',
                        border: '1px solid #cbd5e1',
                        color: '#334155',
                        padding: '6px 10px',
                        borderRadius: 6,
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4
                      }}
                    >
                      <Printer size={13} /> In đơn
                    </button>

                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); toggleExpand(item.id); }}
                      style={{
                        background: isExpanded ? '#0d9488' : '#f8fafc',
                        border: isExpanded ? '1px solid #0d9488' : '1px solid #cbd5e1',
                        color: isExpanded ? '#fff' : '#0f766e',
                        padding: '6px 12px',
                        borderRadius: 6,
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4
                      }}
                    >
                      {isExpanded ? (
                        <>Thu gọn <ChevronUp size={14} /></>
                      ) : (
                        <>Chi tiết <ChevronDown size={14} /></>
                      )}
                    </button>
                  </div>
                </div>

                {/* KHU VỰC CHI TIẾT (CHỈ HIỆN KHI BẤM VÀO DÒNG) */}
                {isExpanded && (
                  <div style={{
                    padding: '16px 20px',
                    borderTop: '1px solid #e2e8f0',
                    background: '#fafafa',
                    animation: 'fadeIn 0.2s ease-out'
                  }}>
                    {/* Hàng thông tin chi tiết Bác sĩ & Dược sĩ */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14, marginBottom: 14 }}>
                      <div style={{ background: '#fff', padding: 12, borderRadius: 8, border: '1px solid #e2e8f0' }}>
                        <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: 2 }}>
                          Bác sĩ chỉ định & Cơ sở khám
                        </div>
                        <div style={{ fontSize: 13.5, fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 6 }}>
                          <Stethoscope size={14} color="#059669" />
                          BS. {item.doctor_name || 'Sarah Jenkins'}
                        </div>
                        <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                          {item.clinic_name || 'BV ĐKQT MedTech Sài Gòn'}<br />
                          Chẩn đoán: <strong style={{ color: '#b91c1c' }}>{item.diagnosis || 'Chưa cập nhật'}</strong>
                        </div>
                      </div>

                      <div style={{ background: '#fff', padding: 12, borderRadius: 8, border: '1px solid #e2e8f0' }}>
                        <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: 2 }}>
                          Dược sĩ phụ trách cấp phát
                        </div>
                        <div style={{ fontSize: 13.5, fontWeight: 700, color: '#0f766e', display: 'flex', alignItems: 'center', gap: 6 }}>
                          <Pill size={14} color="#0f766e" />
                          {item.dispensed_by_name || 'DS. Lê Thị Mai'}
                        </div>
                        <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                          Kho Dược Bệnh Viện &bull; Đã xuất kho: {dispensedDateStr}
                          {item.pharmacist_notes && (
                            <div style={{ marginTop: 4, color: '#166534' }}>
                              <strong>Dược sĩ dặn:</strong> <em>"{item.pharmacist_notes}"</em>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Danh mục thuốc đã xuất kho */}
                    <div style={{ background: '#fff', borderRadius: 8, border: '1px solid #e2e8f0', overflow: 'hidden' }}>
                      <div style={{ padding: '8px 14px', background: '#f1f5f9', fontSize: 12, fontWeight: 700, color: '#475569', borderBottom: '1px solid #e2e8f0' }}>
                        Danh mục thuốc đã xuất kho:
                      </div>
                      <div style={{ padding: '10px 14px' }}>
                        {meds.length > 0 ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                            {meds.map((m, idx) => (
                              <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5, borderBottom: idx < meds.length - 1 ? '1px dashed #e2e8f0' : 'none', paddingBottom: 6 }}>
                                <div>
                                  <strong style={{ color: '#0f172a' }}>{idx + 1}. {m.name}</strong>
                                  <span style={{ color: '#64748b', marginLeft: 8 }}>({m.note})</span>
                                </div>
                                <div style={{ color: '#0284c7', fontWeight: 700 }}>
                                  {m.totalQuantity || '1 hộp'}
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div style={{ fontSize: 12, color: '#64748b' }}>{item.prescription}</div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      ) : (
        <div style={{
          background: '#fff',
          borderRadius: 12,
          border: '2px dashed #cbd5e1',
          padding: '40px 20px',
          textAlign: 'center',
          color: '#64748b'
        }}>
          <FileText size={36} color="#94a3b8" style={{ margin: '0 auto 8px auto' }} />
          <div style={{ fontSize: 15, fontWeight: 700, color: '#334155' }}>
            Không tìm thấy đơn thuốc nào
          </div>
          <div style={{ fontSize: 12.5, marginTop: 4 }}>
            {searchTerm ? 'Không tìm thấy đơn nào khớp với từ khóa tìm kiếm.' : 'Chưa có đơn thuốc nào trong lịch sử cấp phát.'}
          </div>
        </div>
      )}
    </div>
  )
}
