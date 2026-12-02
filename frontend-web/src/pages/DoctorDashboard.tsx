import { useState, useEffect, useRef, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../contexts/AuthContext'
import { appointmentAPI } from '../services/api'
import { useRealtimeSync } from '../utils/realtime'
import {
  Calendar, Users, Brain, AlertTriangle,
  Clock, Video, ChevronRight,
  Eye, X, RefreshCw, FileText, CheckCircle2,
  Printer, Activity, Stethoscope, Pill
} from 'lucide-react'

interface ScheduleItem {
  id: number
  patient_id?: number
  time: string
  date?: string
  period: string
  name: string
  age: number
  gender: string
  blood_type?: string
  patient_history?: string
  code: string
  type: string
  notes?: string
  status: 'completed' | 'in_progress' | 'waiting' | 'emergency' | 'confirmed'
  is_past?: boolean
  is_emergency?: boolean
  is_emergency_today?: boolean
  isVideo?: boolean
  doctor?: string
  doctor_specialization?: string
  clinic_name?: string
  medical_record?: {
    id: number
    diagnosis: string
    symptoms: string
    prescription: string
    notes: string
    follow_up_date?: string
  } | null
}

interface AIResultItem {
  id: number
  code: string
  patient: string
  age: number
  finding: string
  prob: number
  secondary?: string
  secProb?: number
}

export default function DoctorDashboard() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const navigate = useNavigate()
  const scheduleRef = useRef<HTMLDivElement>(null)

  const [loading, setLoading] = useState(true)

  const [stats, setStats] = useState({
    total_appointments: 0,
    waiting: 0,
    ai_review: 0,
    urgent: 0,
  })

  const [schedule, setSchedule] = useState<ScheduleItem[]>([])
  const [aiResults, setAiResults] = useState<AIResultItem[]>([])
  const [canReviewAI, setCanReviewAI] = useState<boolean>(false)

  // State for detail modal ca khám
  const [selectedAppointment, setSelectedAppointment] = useState<ScheduleItem | null>(null)

  // Load real data from backend
  const loadDashboardData = async (silent = false) => {
    try {
      if (!silent) setLoading(true)
      const res = await appointmentAPI.getDashboard()
      const data = res.data.data
      if (data) {
        if (data.stats) setStats(data.stats)
        if (data.schedule) setSchedule(data.schedule)
        if (data.ai_results) setAiResults(data.ai_results)

        if (data.can_review_ai !== undefined) {
          setCanReviewAI(Boolean(data.can_review_ai))
        } else {
          const isRad = user?.role === 'ADMIN' || (
            user?.role === 'DOCTOR' && Boolean(
              (user as any)?.doctor_profile?.specialization &&
              /chẩn đoán hình ảnh|radiology|imaging|cdha/i.test((user as any).doctor_profile.specialization)
            )
          )
          setCanReviewAI(isRad)
        }
      }
    } catch (err) {
      console.error('Failed to load dashboard data:', err)
    } finally {
      if (!silent) setLoading(false)
    }
  }

  useEffect(() => {
    loadDashboardData(false)
  }, [])

  // Auto-update silently every 3s and immediately on any mutation
  useRealtimeSync(() => {
    loadDashboardData(true)
  }, 3000)

  // Handle Stat Card Click
  const handleStatClick = (type: 'total' | 'waiting' | 'ai_review') => {
    if (type === 'total' || type === 'waiting') {
      scheduleRef.current?.scrollIntoView({ behavior: 'smooth' })
    } else if (type === 'ai_review') {
      navigate('/xray')
    }
  }

  // Tách 2 danh sách lịch:
  // 1. Lịch làm việc hôm nay: các ca chưa kết thúc, chưa qua giờ
  const todaySchedule = useMemo(() => {
    return schedule
      .filter(item => !item.is_past && item.status !== 'completed')
      .sort((a, b) => (a.time || '').localeCompare(b.time || ''))
  }, [schedule])

  // 2. Lịch khám đã kết thúc: các ca đã qua giờ hoặc status === 'completed'
  const pastSchedule = useMemo(() => {
    return schedule
      .filter(item => item.is_past || item.status === 'completed')
      .sort((a, b) => {
        const dateComp = (b.date || '').localeCompare(a.date || '')
        if (dateComp !== 0) return dateComp
        return (b.time || '').localeCompare(a.time || '')
      })
  }, [schedule])

  const statusBadge = (itemOrStatus: ScheduleItem | string) => {
    const status = typeof itemOrStatus === 'object' ? itemOrStatus.status : itemOrStatus
    const isPast = typeof itemOrStatus === 'object' ? Boolean(itemOrStatus.is_past || itemOrStatus.status === 'completed') : itemOrStatus === 'completed'

    if (isPast || status === 'completed') {
      return <span className="badge badge-neutral"><span className="badge-dot" />ĐÃ KẾT THÚC</span>
    }
    if (status === 'in_progress') {
      return <span className="badge badge-primary"><span className="badge-dot" />ĐANG KHÁM</span>
    }
    if (status === 'waiting') {
      return <span className="badge badge-warning"><span className="badge-dot" />ĐANG CHỜ KHÁM</span>
    }
    if (status === 'confirmed') {
      return <span className="badge badge-primary"><span className="badge-dot" />SẮP TỚI</span>
    }
    return <span className="badge badge-neutral"><span className="badge-dot" />ĐÃ KẾT THÚC</span>
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      {/* Top Interactive Stat Cards: 3 cột nếu có quyền duyệt AI, 2 cột nếu không có quyền */}
      <div className={`grid ${canReviewAI ? 'grid-cols-3' : 'grid-cols-2'}`}>
        {/* Total Appointments Card */}
        <div
          className="stat-card"
          onClick={() => handleStatClick('total')}
          style={{ cursor: 'pointer', transition: 'transform 0.15s ease, box-shadow 0.15s ease' }}
          title={t('actions.view_all')}
        >
          <div className="flex items-center justify-between">
            <span className="stat-card-label">{t('dashboard.total_appointments')}</span>
            <Calendar size={18} color="var(--color-primary)" />
          </div>
          <div className="stat-card-value">
            {stats.total_appointments}
            <span style={{ fontSize: 'var(--text-sm)', fontWeight: 'var(--font-normal)', marginLeft: '4px' }}>ca</span>
          </div>
          <div style={{ fontSize: '11px', color: 'var(--color-primary)', marginTop: 4, display: 'flex', alignItems: 'center', gap: 2 }}>
            <span>Xem lịch khám</span> <ChevronRight size={12} />
          </div>
        </div>

        {/* Waiting Card */}
        <div
          className="stat-card"
          onClick={() => handleStatClick('waiting')}
          style={{ cursor: 'pointer', transition: 'transform 0.15s ease, box-shadow 0.15s ease' }}
          title={t('dashboard.waiting')}
        >
          <div className="flex items-center justify-between">
            <span className="stat-card-label">{t('dashboard.waiting')}</span>
            <Users size={18} color="var(--color-warning)" />
          </div>
          <div className="stat-card-value" style={{ color: 'var(--color-warning)' }}>
            {stats.waiting}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--color-warning)', marginTop: 4, display: 'flex', alignItems: 'center', gap: 2 }}>
            <span>Lọc ca chờ khám</span> <ChevronRight size={12} />
          </div>
        </div>

        {/* AI Review Card — Chỉ hiển thị khi Bác sĩ / Admin có quyền duyệt AI chẩn đoán */}
        {canReviewAI && (
          <div
            className="stat-card"
            onClick={() => handleStatClick('ai_review')}
            style={{
              cursor: 'pointer',
              borderLeft: '3px solid var(--color-secondary)',
              transition: 'transform 0.15s ease, box-shadow 0.15s ease'
            }}
            title="Nhấn để chuyển sang trang Duyệt X-quang AI"
          >
            <div className="flex items-center justify-between">
              <span className="stat-card-label">Cần duyệt kết quả chẩn đoán bằng AI</span>
              <Brain size={18} color="var(--color-secondary)" />
            </div>
            <div className="stat-card-value" style={{ color: 'var(--color-secondary)' }}>
              {stats.ai_review}
            </div>
            <div style={{ fontSize: '11px', color: 'var(--color-secondary)', marginTop: 4, display: 'flex', alignItems: 'center', gap: 2, fontWeight: 'var(--font-semibold)' }}>
              <span>Duyệt X-quang ngay</span> <ChevronRight size={12} />
            </div>
          </div>
        )}
      </div>

      {/* Main Grid: Full width nếu không có quyền AI, 2 cột nếu có quyền duyệt AI */}
      <div style={{ display: 'grid', gridTemplateColumns: canReviewAI ? '1fr 380px' : '1fr', gap: 'var(--space-4)', alignItems: 'start' }}>
        {/* Left Column: Chứa 2 khối Lịch làm việc hôm nay & Lịch khám đã kết thúc */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          {/* KHỐI 1: Lịch làm việc hôm nay */}
          <div className="card" ref={scheduleRef}>
            <div className="card-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                <Clock size={18} /> {t('dashboard.today_schedule')} ({todaySchedule.length} ca khám)
              </h3>

              <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                <button
                  className="btn btn-ghost btn-sm btn-icon"
                  onClick={() => loadDashboardData(false)}
                  title="Làm mới dữ liệu từ Database"
                >
                  <RefreshCw size={14} className={loading ? 'loading-spinner' : ''} />
                </button>
              </div>
            </div>

            <div className="card-body" style={{ padding: todaySchedule.length === 0 ? 'var(--space-8)' : 0 }}>
              {todaySchedule.length === 0 ? (
                <div style={{ textAlign: 'center', color: 'var(--color-text-secondary)' }}>
                  <Clock size={36} style={{ margin: '0 auto var(--space-2)', color: 'var(--color-text-tertiary)', opacity: 0.6 }} />
                  <p style={{ margin: 0, fontSize: 'var(--text-sm)' }}>
                    Hiện tại không có ca khám nào sắp tới trong ngày hôm nay.
                  </p>
                </div>
              ) : (
                todaySchedule.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => setSelectedAppointment(item)}
                    style={{
                      display: 'flex', alignItems: 'flex-start', gap: 'var(--space-4)',
                      padding: 'var(--space-4) var(--space-5)',
                      borderBottom: '1px solid var(--color-border)',
                      cursor: 'pointer',
                      transition: 'background 0.15s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = 'var(--color-surface-hover)'
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = 'transparent'
                    }}
                    title="Nhấn để xem chi tiết ca khám"
                  >
                    <div style={{ textAlign: 'center', minWidth: 56 }}>
                      <div style={{
                        fontSize: 'var(--text-md)',
                        fontWeight: 'var(--font-bold)',
                        fontVariantNumeric: 'tabular-nums',
                        color: 'var(--color-primary)'
                      }}>
                        {item.time}
                      </div>
                      <div style={{
                        fontSize: 'var(--text-xs)',
                        color: 'var(--color-text-tertiary)'
                      }}>
                        {item.period}
                      </div>
                    </div>

                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 'var(--font-semibold)', display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span>{item.name}</span>
                        <span style={{ color: 'var(--color-text-secondary)', fontWeight: 'var(--font-normal)' }}>({item.gender}, {item.age} {t('common.age_unit')})</span>
                      </div>
                      <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)', marginTop: 2 }}>
                        <span className="font-mono" style={{ color: 'var(--color-primary)', marginRight: 8 }}>{item.code}</span>
                        {item.type}
                      </div>
                      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-tertiary)', marginTop: 2 }}>
                        {item.doctor} • {item.clinic_name || 'Phòng khám Đa khoa Quốc tế MedTech'}
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--color-primary)', marginTop: 4, display: 'flex', alignItems: 'center', gap: 2 }}>
                        <span>Xem chi tiết hồ sơ</span> <ChevronRight size={12} />
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                      {statusBadge(item)}
                      {item.isVideo && (
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={(e) => {
                            e.stopPropagation()
                            navigate('/telehealth')
                          }}
                          title="Vào phòng khám video trực tuyến"
                        >
                          <Video size={14} /> {t('dashboard.enter_room')}
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            {todaySchedule.length > 0 && (
              <div className="card-footer" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)' }}>
                  Tổng cộng: {todaySchedule.length} ca khám sắp tới trong ngày
                </span>
              </div>
            )}
          </div>

          {/* KHỐI 2: Lịch khám đã kết thúc (Bảng dữ liệu tương tự Lịch sử khám của Bệnh nhân) */}
          <div className="card">
            <div className="card-header">
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                <FileText size={18} /> Lịch khám đã kết thúc ({pastSchedule.length} ca)
              </h3>
            </div>
            <div className="card-body" style={{ padding: 0, overflowX: 'auto' }}>
              {pastSchedule.length === 0 ? (
                <div style={{ padding: 'var(--space-6)', textAlign: 'center', color: 'var(--color-text-tertiary)' }}>
                  Chưa có ca khám nào đã kết thúc.
                </div>
              ) : (
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Thời gian khám</th>
                      <th>Bệnh nhân</th>
                      <th>Nội dung / Chẩn đoán</th>
                      <th>Bác sĩ &amp; Cơ sở</th>
                      <th>Trạng thái</th>
                      <th style={{ textAlign: 'right' }}>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pastSchedule.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <div style={{ fontWeight: 'var(--font-semibold)', fontVariantNumeric: 'tabular-nums' }}>
                            {item.date || '2026-11-30'}
                          </div>
                          <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-tertiary)' }}>
                            {item.time} ({item.period})
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 'var(--font-semibold)' }}>{item.name}</div>
                          <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-tertiary)' }}>
                            {item.gender}, {item.age} {t('common.age_unit')} • <span className="font-mono">{item.code}</span>
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 'var(--font-medium)' }}>
                            {item.medical_record?.diagnosis || item.type}
                          </div>
                          {item.notes && (
                            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-tertiary)', marginTop: 2 }}>
                              {item.notes}
                            </div>
                          )}
                        </td>
                        <td>
                          <div style={{ fontWeight: 'var(--font-semibold)' }}>{item.doctor}</div>
                          <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-tertiary)' }}>
                            {item.doctor_specialization || 'Chuyên khoa'} • {item.clinic_name || 'Phòng khám Đa khoa Quốc tế MedTech'}
                          </div>
                        </td>
                        <td>
                          <span className="badge badge-neutral">
                            <span className="badge-dot" /> ĐÃ KẾT THÚC
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            className="btn btn-ghost btn-sm"
                            onClick={() => setSelectedAppointment(item)}
                            title="Xem chi tiết bệnh án và đơn thuốc"
                          >
                            Xem chi tiết
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
            <div className="card-footer" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)' }}>
                Hiển thị {pastSchedule.length} ca khám đã hoàn thành kết luận
              </span>
            </div>
          </div>
        </div>

        {/* Right Column: Chỉ hiển thị khối Cần duyệt kết quả chẩn đoán bằng AI cho Bác sĩ / Admin có thẩm quyền */}
        {canReviewAI && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            {/* AI Results Pending Review */}
            <div className="card">
              <div className="card-header">
                <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                  <Brain size={16} /> Cần duyệt kết quả chẩn đoán bằng AI
                </h3>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => navigate('/xray')}
                >
                  Duyệt ngay <ChevronRight size={14} />
                </button>
              </div>
              <div className="card-body" style={{ padding: 0 }}>
                {aiResults.length === 0 ? (
                  <div style={{ padding: 'var(--space-6)', textAlign: 'center', color: 'var(--color-text-tertiary)', fontSize: 'var(--text-sm)' }}>
                    Tất cả kết quả X-quang đã được duyệt xong.
                  </div>
                ) : (
                  aiResults.map((r) => (
                    <div key={r.id} style={{
                      padding: 'var(--space-3) var(--space-4)',
                      borderBottom: '1px solid var(--color-border)',
                    }}>
                      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-tertiary)' }}>
                        Ca <span className="font-mono">{r.code}</span> • {r.patient} ({r.age}t)
                      </div>
                      <div className="flex items-center justify-between" style={{ marginTop: 4 }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 'var(--text-sm)' }}>
                          <span style={{ width: 8, height: 8, borderRadius: '50%', background: r.prob > 60 ? 'var(--color-emergency)' : 'var(--color-warning)' }} />
                          {r.finding}
                        </span>
                        <strong className="tabular-nums" style={{ color: r.prob > 60 ? 'var(--color-emergency)' : 'var(--color-warning)' }}>
                          {r.prob}%
                        </strong>
                      </div>
                      <button
                        className="btn btn-primary btn-sm"
                        style={{ width: '100%', marginTop: 8 }}
                        onClick={() => navigate('/xray', { state: { selectedCase: r } })}
                      >
                        <Eye size={14} /> Xem & Ký số duyệt
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* MODAL 1: Appointment Detail Modal (Shows completed exam results & prescriptions) */}
      {selectedAppointment && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1050,
            padding: 'var(--space-4)',
            backdropFilter: 'blur(3px)',
          }}
          onClick={() => setSelectedAppointment(null)}
        >
          <div
            style={{
              backgroundColor: 'var(--color-surface)',
              borderRadius: 'var(--radius-lg)',
              width: '100%',
              maxWidth: '750px',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: 'var(--shadow-xl)',
              overflow: 'hidden',
              border: '1px solid var(--color-border)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div style={{
              padding: 'var(--space-4) var(--space-5)',
              borderBottom: '1px solid var(--color-border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: 'var(--color-bg)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                <div style={{
                  width: 36, height: 36, borderRadius: 'var(--radius-md)',
                  background: 'var(--color-primary-light)',
                  color: 'var(--color-primary)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>
                  <FileText size={20} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: 'var(--text-lg)', fontWeight: 'var(--font-bold)', display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                    Chi tiết ca khám: <span className="font-mono" style={{ color: 'var(--color-primary)' }}>{selectedAppointment.code}</span>
                  </h3>
                  <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)' }}>
                    Thời gian khám: {selectedAppointment.time} ({selectedAppointment.period}) • {selectedAppointment.clinic_name || 'Phòng khám Đa khoa Quốc tế MedTech'}
                  </span>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                {statusBadge(selectedAppointment)}
                <button
                  className="btn btn-ghost btn-sm btn-icon"
                  onClick={() => setSelectedAppointment(null)}
                  title="Đóng cửa sổ"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div style={{ padding: 'var(--space-5)', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              {/* Patient Profile Card */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, 1fr)',
                gap: 'var(--space-3)',
                padding: 'var(--space-4)',
                background: 'var(--color-bg)',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--color-border)'
              }}>
                <div>
                  <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-tertiary)', textTransform: 'uppercase' }}>Họ và tên bệnh nhân</div>
                  <div style={{ fontWeight: 'var(--font-bold)', fontSize: 'var(--text-md)', color: 'var(--color-text-primary)' }}>{selectedAppointment.name}</div>
                </div>
                <div>
                  <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-tertiary)', textTransform: 'uppercase' }}>Tuổi và Giới tính</div>
                  <div style={{ fontWeight: 'var(--font-semibold)' }}>{selectedAppointment.age} tuổi • {selectedAppointment.gender}</div>
                </div>
                <div>
                  <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-tertiary)', textTransform: 'uppercase' }}>Bác sĩ phụ trách</div>
                  <div style={{ fontWeight: 'var(--font-semibold)', color: 'var(--color-primary)' }}>{selectedAppointment.doctor || 'BS. Sarah Jenkins'}</div>
                </div>
                <div>
                  <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-tertiary)', textTransform: 'uppercase' }}>Hình thức khám</div>
                  <div style={{ fontWeight: 'var(--font-semibold)' }}>
                    {selectedAppointment.isVideo ? 'Khám từ xa Telehealth' : 'Khám trực tiếp tại viện'}
                  </div>
                </div>
              </div>

              {/* Reason for Visit */}
              <div>
                <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-tertiary)', textTransform: 'uppercase', marginBottom: 4 }}>
                  Lý do khám và Triệu chứng ban đầu
                </div>
                <div style={{
                  padding: 'var(--space-3) var(--space-4)',
                  background: 'var(--color-surface)',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-md)',
                  fontSize: 'var(--text-sm)',
                  fontWeight: 'var(--font-medium)'
                }}>
                  {selectedAppointment.type}
                </div>
              </div>

              {/* Completed Clinical Examination Results & Prescription from Real Database MedicalRecord */}
              {(selectedAppointment.status === 'completed' || selectedAppointment.medical_record) ? (
                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 'var(--space-4)',
                  padding: 'var(--space-4)',
                  background: 'var(--color-surface)',
                  borderRadius: 'var(--radius-lg)',
                  border: '2px solid var(--color-success)',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--color-border)', paddingBottom: 'var(--space-2)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', color: 'var(--color-success)', fontWeight: 'var(--font-bold)', fontSize: 'var(--text-md)' }}>
                      <CheckCircle2 size={18} />
                      <span>KẾT QUẢ KHÁM LÂM SÀNG VÀ CHẨN ĐOÁN XÁC ĐỊNH (DATABASE)</span>
                    </div>
                    <span className="badge badge-success" style={{ fontSize: '11px' }}>
                      HỒ SƠ #{selectedAppointment.medical_record?.id || selectedAppointment.id}
                    </span>
                  </div>

                  {/* Clinical Notes & Vitals from DB */}
                  {selectedAppointment.medical_record?.notes && (
                    <div>
                      <div style={{ fontSize: 'var(--text-xs)', fontWeight: 'var(--font-semibold)', color: 'var(--color-text-secondary)', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
                        <Activity size={14} color="var(--color-primary)" /> GHI CHÚ SINH HIỆU VÀ KHÁM LÂM SÀNG
                      </div>
                      <div style={{ padding: 'var(--space-3)', background: 'var(--color-bg)', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)', fontSize: 'var(--text-sm)' }}>
                        {selectedAppointment.medical_record.notes}
                      </div>
                    </div>
                  )}

                  {/* Diagnosis & Symptoms from DB */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                    <div style={{ fontSize: 'var(--text-xs)', fontWeight: 'var(--font-semibold)', color: 'var(--color-text-secondary)', display: 'flex', alignItems: 'center', gap: 4 }}>
                      <Stethoscope size={14} color="var(--color-secondary)" /> CHẨN ĐOÁN XÁC ĐỊNH (ICD-10) VÀ TRIỆU CHỨNG
                    </div>
                    <div style={{ padding: 'var(--space-3)', background: 'var(--color-bg)', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)' }}>
                      <div style={{ fontWeight: 'var(--font-bold)', fontSize: 'var(--text-sm)', color: 'var(--color-primary)', marginBottom: 6 }}>
                        {selectedAppointment.medical_record?.diagnosis || 'Chưa cập nhật mã ICD-10'}
                      </div>
                      <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
                        <strong>Triệu chứng ghi nhận:</strong> {selectedAppointment.medical_record?.symptoms || selectedAppointment.notes || selectedAppointment.type}
                      </p>
                    </div>
                  </div>

                  {/* Prescribed Medications from DB */}
                  {selectedAppointment.medical_record?.prescription && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                      <div style={{ fontSize: 'var(--text-xs)', fontWeight: 'var(--font-semibold)', color: 'var(--color-text-secondary)', display: 'flex', alignItems: 'center', gap: 4 }}>
                        <Pill size={14} color="var(--color-primary)" /> ĐƠN THUỐC ĐIỀU TRỊ NGOẠI TRÚ
                      </div>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--text-sm)', background: 'var(--color-bg)', borderRadius: 'var(--radius-md)', overflow: 'hidden', border: '1px solid var(--color-border)' }}>
                        <thead>
                          <tr style={{ background: 'var(--color-surface)', borderBottom: '1px solid var(--color-border)', textAlign: 'left' }}>
                            <th style={{ padding: '8px 12px', width: 40 }}>STT</th>
                            <th style={{ padding: '8px 12px' }}>Tên thuốc và Hàm lượng</th>
                            <th style={{ padding: '8px 12px' }}>Liều dùng và Cách dùng</th>
                            <th style={{ padding: '8px 12px', textAlign: 'right', width: 100 }}>Thời gian</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedAppointment.medical_record.prescription.split('\n').filter(Boolean).map((line, idx) => {
                            const parts = line.split('|').map(s => s.trim())
                            return (
                              <tr key={idx} style={{ borderBottom: '1px solid var(--color-border)' }}>
                                <td style={{ padding: '8px 12px', color: 'var(--color-text-tertiary)' }}>{idx + 1}</td>
                                <td style={{ padding: '8px 12px' }}><strong>{parts[0] || line}</strong></td>
                                <td style={{ padding: '8px 12px', color: 'var(--color-text-secondary)' }}>{parts[1] || 'Theo chỉ định'}</td>
                                <td style={{ padding: '8px 12px', textAlign: 'right' }}><span className="font-mono">{parts[2] || ''}</span></td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                      {selectedAppointment.medical_record.follow_up_date && (
                        <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-tertiary)', fontStyle: 'italic', marginTop: 4 }}>
                          Ngày hẹn tái khám: <strong>{selectedAppointment.medical_record.follow_up_date}</strong>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                /* For in_progress, waiting, emergency */
                <div style={{
                  padding: 'var(--space-4)',
                  background: selectedAppointment.status === 'emergency' ? 'var(--color-emergency-bg)' : 'var(--color-bg)',
                  borderRadius: 'var(--radius-md)',
                  border: `1px solid ${selectedAppointment.status === 'emergency' ? 'var(--color-emergency)' : 'var(--color-border)'}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 'var(--space-3)'
                }}>
                  <div style={{ fontWeight: 'var(--font-bold)', color: selectedAppointment.status === 'emergency' ? 'var(--color-emergency)' : 'var(--color-text-primary)', fontSize: 'var(--text-sm)', display: 'flex', alignItems: 'center', gap: 6 }}>
                    {selectedAppointment.status === 'emergency' && <AlertTriangle size={18} />}
                    <span>TRẠNG THÁI HIỆN TẠI VÀ CHỈ ĐỊNH XỬ TRÍ</span>
                  </div>
                  <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
                    {selectedAppointment.status === 'emergency'
                      ? 'Bệnh nhân có biểu hiện đau thắt ngực cấp tính, cần được bác sĩ chuyên khoa thăm khám và xử trí cấp cứu ưu tiên ngay lập tức!'
                      : (selectedAppointment.isVideo
                        ? 'Ca khám trực tuyến Telehealth đã sẵn sàng. Phòng hội chẩn video WebRTC bảo mật đang mở để tiếp nhận người bệnh.'
                        : 'Bệnh nhân đã điểm danh tại cơ sở y tế và đang có mặt tại phòng chờ khám bệnh.')}
                  </p>
                  <div style={{ display: 'flex', gap: 'var(--space-2)', marginTop: 4 }}>
                    {selectedAppointment.isVideo && (
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => { setSelectedAppointment(null); navigate('/telehealth') }}
                      >
                        <Video size={14} /> Vào phòng khám Video ngay
                      </button>
                    )}
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => { setSelectedAppointment(null); navigate('/xray') }}
                    >
                      <Brain size={14} /> Chỉ định chụp X-quang chẩn đoán
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div style={{
              padding: 'var(--space-3) var(--space-5)',
              borderTop: '1px solid var(--color-border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: 'var(--color-bg)'
            }}>
              <div>
                {selectedAppointment.status === 'completed' && (
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => window.print()}
                    style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                  >
                    <Printer size={14} /> In bệnh án và Đơn thuốc
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                {selectedAppointment.status === 'completed' && (
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => { setSelectedAppointment(null); navigate('/records') }}
                  >
                    Xem hồ sơ bệnh án đầy đủ
                  </button>
                )}
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => setSelectedAppointment(null)}
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
