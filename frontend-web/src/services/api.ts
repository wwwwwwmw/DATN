import axios from 'axios'
import { emitDataChange } from '../utils/realtime'

const API_BASE_URL = import.meta.env.VITE_API_URL || ''

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Request interceptor: attach JWT token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Response interceptor: broadcast real-time sync on mutations & handle 401
api.interceptors.response.use(
  (response) => {
    const method = (response.config.method || '').toLowerCase()
    if (['post', 'put', 'patch', 'delete'].includes(method)) {
      const url = response.config.url || ''
      // Avoid feedback loop if it's purely WebRTC ICE candidate signaling
      const reqData = typeof response.config.data === 'string' ? response.config.data : ''
      if (!reqData.includes('webrtc_signal')) {
        emitDataChange(url)
      }
    }
    return response
  },
  async (error) => {
    if (error.response?.status === 401) {
      const refreshToken = localStorage.getItem('refresh_token')
      if (refreshToken) {
        try {
          const res = await axios.post(`${API_BASE_URL}/api/auth/token/refresh/`, {
            refresh: refreshToken,
          })
          localStorage.setItem('access_token', res.data.access)
          error.config.headers.Authorization = `Bearer ${res.data.access}`
          return api(error.config)
        } catch {
          localStorage.clear()
          window.location.href = '/'
        }
      }
    }
    return Promise.reject(error)
  }
)

// Auth
export const authAPI = {
  login: (email: string, password: string) =>
    api.post('/api/auth/login/', { email, password }),
  register: (data: any) =>
    api.post('/api/auth/register/', data),
  getProfile: () =>
    api.get('/api/auth/profile/'),
  updateProfile: (data: any) =>
    api.put('/api/auth/profile/', data),
  getDoctors: () =>
    api.get('/api/auth/doctors/'),
  sendOTP: () =>
    api.post('/api/auth/otp/send/'),
  verifyOTP: (code: string) =>
    api.post('/api/auth/otp/verify/', { code }),
  forgotPassword: (email: string) =>
    api.post('/api/auth/forgot-password/', { email }),
  changePassword: (data: { old_password: string; new_password: string; new_password_confirm: string }) =>
    api.post('/api/auth/change-password/', data),
  adminGetUsers: (params?: { role?: string; search?: string }) =>
    api.get('/api/auth/admin/users/', { params }),
  adminCreateUser: (data: any) =>
    api.post('/api/auth/admin/users/', data),
  adminUpdateUser: (id: number, data: any) =>
    api.put(`/api/auth/admin/users/${id}/`, data),
  adminDeleteUser: (id: number) =>
    api.delete(`/api/auth/admin/users/${id}/`),
  adminImportExcel: (formData: FormData) =>
    api.post('/api/auth/admin/import-excel/', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  adminExportTemplate: () =>
    api.get('/api/auth/admin/export-template/', { responseType: 'blob' }),
}


// Medical Records
export const medicalRecordAPI = {
  list: () => api.get('/api/medical-records/'),
  detail: (id: number) => api.get(`/api/medical-records/${id}/`),
  create: (data: any) => api.post('/api/medical-records/', data),
  update: (id: number, data: any) => api.patch(`/api/medical-records/${id}/`, data),
  checkInteractions: (prescription: string) => api.post('/api/medical-records/check-interactions/', { prescription }),
  
  // Dược sĩ (Pharmacist) APIs
  pharmacyPrescriptions: (params?: { status?: string; search?: string }) =>
    api.get('/api/medical-records/pharmacy/prescriptions/', { params }),
  verifyHMAC: (data: {
    record_id?: number
    prescription_code?: string
    signature?: string
    prescription?: string
    patient_id?: number
    doctor_id?: number
  }) => api.post('/api/medical-records/pharmacy/verify-hmac/', data),
  dispensePrescription: (id: number, data?: { pharmacist_notes?: string }) =>
    api.post(`/api/medical-records/pharmacy/prescriptions/${id}/dispense/`, data || {}),
}

// Clinics
export const clinicAPI = {
  list: (params?: { lat?: number; lng?: number; all?: boolean }) => api.get('/api/clinics/', { params }),
  nearby: (lat: number, lng: number, radius: number = 5000) =>
    api.get(`/api/clinics/nearby/?lat=${lat}&lng=${lng}&radius=${radius}`),
  detail: (id: number) => api.get(`/api/clinics/${id}/`),
  create: (data: any) => api.post('/api/clinics/create/', data),
  update: (id: number, data: any) => api.put(`/api/clinics/${id}/update/`, data),
  delete: (id: number) => api.delete(`/api/clinics/${id}/delete/`),
  toggleStatus: (id: number) => api.post(`/api/clinics/${id}/toggle-status/`),
}

// Doctor & Schedule Management (Admin)
export const doctorScheduleAPI = {
  // Doctor CRUD
  createDoctor: (data: any) => api.post('/api/auth/doctors/create/', data),
  updateDoctor: (id: number, data: any) => api.put(`/api/auth/doctors/${id}/`, data),
  deleteDoctor: (id: number) => api.delete(`/api/auth/doctors/${id}/delete/`),

  // Shifts / TimeSlots CRUD
  listTimeSlots: (params?: {
    doctor_id?: number | string
    clinic_id?: number | string
    date?: string
    month?: number | string
    year?: number | string
    future_only?: boolean
  }) => api.get('/api/appointments/time-slots/', { params }),
  createTimeSlot: (data: any) => api.post('/api/appointments/time-slots/create/', data),
  updateTimeSlot: (id: number, data: any) => api.put(`/api/appointments/time-slots/${id}/update/`, data),
  deleteTimeSlot: (id: number) => api.delete(`/api/appointments/time-slots/${id}/delete/`),
  bulkGenerateMonth: (data: {
    doctor_id: number
    clinic_id?: number
    month: number
    year: number
    weekdays: number[]
    shifts: Array<{ start_time: string; end_time: string; max_patients: number }>
  }) => api.post('/api/appointments/time-slots/bulk-month/', data),
  importExcel: (formData: FormData) =>
    api.post('/api/appointments/time-slots/import-excel/', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  exportTemplateUrl: '/templates/Mau_Ca_Truc_Bac_Si.xlsx',
}

// Appointments
export const appointmentAPI = {
  list: () => api.get('/api/appointments/'),
  detail: (id: number) => api.get(`/api/appointments/${id}/`),
  getDashboard: () => api.get('/api/appointments/dashboard/'),
  create: (data: any) => api.post('/api/appointments/create/', data),
  optimalSlots: (clinicId: number, date: string, patientLat?: number, patientLng?: number) => {
    let url = `/api/appointments/optimal-slots/?clinic_id=${clinicId}&date=${date}`
    if (patientLat && patientLng) {
      url += `&patient_lat=${patientLat}&patient_lng=${patientLng}`
    }
    return api.get(url)
  },
  updateStatus: (id: number, status: string, notes?: string) =>
    api.patch(`/api/appointments/${id}/status/`, notes ? { status, notes } : { status }),
  getTelehealthRoom: (id: number) =>
    api.get(`/api/appointments/${id}/telehealth-room/`),
  updateTelehealthRoom: (id: number, data: any) =>
    api.post(`/api/appointments/${id}/telehealth-room/`, data),
}

// X-ray
export const xrayAPI = {
  analyze: (formData: FormData) =>
    api.post('/api/xray/analyze/', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000,
    }),
  results: () => api.get('/api/xray/results/'),
  detail: (id: number) => api.get(`/api/xray/results/${id}/`),
  review: (id: number, data: { doctor_review: string; doctor_agrees_with_ai: boolean }) =>
    api.patch(`/api/xray/results/${id}/review/`, data),
}

// Chat
export const chatAPI = {
  send: (message: string, sessionId?: number) =>
    api.post('/api/chat/', { message, session_id: sessionId }, { timeout: 60000 }),
  sessions: () => api.get('/api/chat/sessions/'),
  sessionDetail: (id: number) => api.get(`/api/chat/sessions/${id}/`),
}

// Notifications
export const notificationAPI = {
  list: () => api.get('/api/notifications/'),
  markRead: (id: number) => api.patch(`/api/notifications/${id}/read/`),
  markAllRead: () => api.post('/api/notifications/read-all/'),
}

export default api
