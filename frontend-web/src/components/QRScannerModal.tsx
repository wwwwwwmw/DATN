import { useState, useRef, useEffect, useCallback } from 'react'
import jsQR from 'jsqr'
import { Camera, Upload, X, AlertCircle, ScanLine, FileImage } from 'lucide-react'

interface QRScannerModalProps {
  isOpen: boolean
  onClose: () => void
  onScanSuccess: (code: string) => void
}

export default function QRScannerModal({ isOpen, onClose, onScanSuccess }: QRScannerModalProps) {
  const [activeTab, setActiveTab] = useState<'camera' | 'file'>('camera')
  const [cameraError, setCameraError] = useState<string>('')
  const [fileError, setFileError] = useState<string>('')
  const [filePreview, setFilePreview] = useState<string | null>(null)
  const [isProcessingFile, setIsProcessingFile] = useState<boolean>(false)

  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const animationFrameId = useRef<number | null>(null)

  // Dừng stream camera khi đóng modal hoặc đổi tab
  const stopCamera = useCallback(() => {
    if (animationFrameId.current) {
      cancelAnimationFrame(animationFrameId.current)
      animationFrameId.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
  }, [])

  // Xử lý chuỗi mã QR giải mã được
  const handleDecodedText = useCallback((text: string) => {
    stopCamera()
    const trimmed = text.trim()
    // Nếu là JSON, thử parse lấy mã
    try {
      const obj = JSON.parse(trimmed)
      if (obj.code || obj.prescription_code) {
        onScanSuccess(obj.code || obj.prescription_code)
        onClose()
        return
      }
    } catch {
      // Không phải JSON, tiếp tục
    }

    // Nếu chứa pattern MĐT-... hoặc MDT-...
    const match = trimmed.match(/(?:MĐT|MDT)-[\w-]+/i)
    if (match) {
      onScanSuccess(match[0].toUpperCase())
    } else {
      onScanSuccess(trimmed)
    }
    onClose()
  }, [stopCamera, onScanSuccess, onClose])

  // Quét từng frame từ camera
  const scanFrame = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return
    const video = videoRef.current
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')

    if (video.readyState === video.HAVE_ENOUGH_DATA && ctx) {
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
      const qrCode = jsQR(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: 'dontInvert',
      })

      if (qrCode && qrCode.data) {
        handleDecodedText(qrCode.data)
        return
      }
    }

    animationFrameId.current = requestAnimationFrame(scanFrame)
  }, [handleDecodedText])

  // Khởi động Camera
  const startCamera = useCallback(async () => {
    setCameraError('')
    stopCamera()

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError('Trình duyệt của bạn không hỗ trợ truy cập Camera trực tiếp. Vui lòng sử dụng tính năng "Tải ảnh mã QR".')
        return
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } }
      })

      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        videoRef.current.setAttribute('playsinline', 'true')
        await videoRef.current.play()
        animationFrameId.current = requestAnimationFrame(scanFrame)
      }
    } catch (err: any) {
      console.error('Camera access error:', err)
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setCameraError('Bạn đã từ chối quyền truy cập Camera. Vui lòng cho phép Camera trong cài đặt trình duyệt hoặc chuyển sang tab "Tải ảnh mã QR".')
      } else {
        setCameraError('Không thể khởi động Camera: ' + (err.message || 'Lỗi thiết bị'))
      }
    }
  }, [stopCamera, scanFrame])

  // Quản lý lifecycle camera theo trạng thái modal
  useEffect(() => {
    if (isOpen && activeTab === 'camera') {
      startCamera()
    } else {
      stopCamera()
    }

    return () => {
      stopCamera()
    }
  }, [isOpen, activeTab, startCamera, stopCamera])

  // Xử lý khi tải file ảnh lên để giải mã QR
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setFileError('')
    setIsProcessingFile(true)

    const reader = new FileReader()
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string
      setFilePreview(dataUrl)

      const image = new Image()
      image.onload = () => {
        const canvas = document.createElement('canvas')
        const ctx = canvas.getContext('2d')
        canvas.width = image.width
        canvas.height = image.height

        if (ctx) {
          ctx.drawImage(image, 0, 0, image.width, image.height)
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
          const qrCode = jsQR(imageData.data, imageData.width, imageData.height)

          setIsProcessingFile(false)
          if (qrCode && qrCode.data) {
            handleDecodedText(qrCode.data)
          } else {
            setFileError('Không tìm thấy mã QR hợp lệ trong ảnh này. Vui lòng chọn ảnh chụp rõ nét, có độ tương phản tốt.')
          }
        } else {
          setIsProcessingFile(false)
          setFileError('Không thể xử lý hình ảnh trên trình duyệt.')
        }
      }
      image.onerror = () => {
        setIsProcessingFile(false)
        setFileError('Không thể tải tệp hình ảnh. Vui lòng thử lại.')
      }
      image.src = dataUrl
    }
    reader.readAsDataURL(file)
  }

  if (!isOpen) return null

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'rgba(15, 23, 42, 0.75)',
      backdropFilter: 'blur(4px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 9999,
      padding: 16
    }}>
      <div style={{
        background: '#fff',
        borderRadius: 16,
        width: '100%',
        maxWidth: 480,
        overflow: 'hidden',
        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.3)',
        border: '1px solid #e2e8f0',
        animation: 'fadeIn 0.2s ease-out'
      }}>
        {/* Header Modal */}
        <div style={{
          padding: '16px 20px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderBottom: '1px solid #e2e8f0',
          background: '#f8fafc'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ScanLine size={20} color="#0284c7" />
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#0f172a' }}>
              Quét mã QR Đơn thuốc
            </h3>
          </div>
          <button
            onClick={() => { stopCamera(); onClose(); }}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: '#64748b',
              padding: 4,
              borderRadius: 6
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Tab Selection */}
        <div style={{ display: 'flex', padding: '12px 20px', gap: 8, background: '#fff' }}>
          <button
            type="button"
            onClick={() => { setActiveTab('camera'); setFileError(''); }}
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              padding: '8px 12px',
              borderRadius: 8,
              border: activeTab === 'camera' ? '2px solid #0284c7' : '1px solid #cbd5e1',
              background: activeTab === 'camera' ? '#eff6ff' : '#fff',
              color: activeTab === 'camera' ? '#0369a1' : '#475569',
              fontWeight: 700,
              fontSize: 13,
              cursor: 'pointer'
            }}
          >
            <Camera size={16} /> Quét trực tiếp bằng Camera
          </button>
          <button
            type="button"
            onClick={() => { setActiveTab('file'); stopCamera(); }}
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              padding: '8px 12px',
              borderRadius: 8,
              border: activeTab === 'file' ? '2px solid #0284c7' : '1px solid #cbd5e1',
              background: activeTab === 'file' ? '#eff6ff' : '#fff',
              color: activeTab === 'file' ? '#0369a1' : '#475569',
              fontWeight: 700,
              fontSize: 13,
              cursor: 'pointer'
            }}
          >
            <Upload size={16} /> Tải ảnh mã QR lên
          </button>
        </div>

        {/* Modal Body */}
        <div style={{ padding: '0 20px 20px 20px' }}>
          {activeTab === 'camera' ? (
            <div>
              {cameraError ? (
                <div style={{
                  padding: 20,
                  borderRadius: 12,
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#991b1b',
                  fontSize: 13,
                  textAlign: 'center'
                }}>
                  <AlertCircle size={32} color="#dc2626" style={{ margin: '0 auto 8px auto' }} />
                  <div style={{ fontWeight: 600, marginBottom: 4 }}>Không thể mở Camera</div>
                  <div>{cameraError}</div>
                  <button
                    type="button"
                    onClick={startCamera}
                    style={{
                      marginTop: 12,
                      background: '#dc2626',
                      color: '#fff',
                      border: 'none',
                      padding: '6px 14px',
                      borderRadius: 6,
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    Thử lại
                  </button>
                </div>
              ) : (
                <div style={{
                  position: 'relative',
                  width: '100%',
                  height: 280,
                  background: '#000',
                  borderRadius: 12,
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  <video
                    ref={videoRef}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover'
                    }}
                  />
                  <canvas ref={canvasRef} style={{ display: 'none' }} />

                  {/* Khung ngắm quét QR (Target Viewfinder) */}
                  <div style={{
                    position: 'absolute',
                    width: 200,
                    height: 200,
                    border: '2px solid rgba(255,255,255,0.7)',
                    borderRadius: 12,
                    boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.45)',
                    pointerEvents: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}>
                    {/* Góc ngắm */}
                    <div style={{ position: 'absolute', top: -2, left: -2, width: 24, height: 24, borderTop: '4px solid #38bdf8', borderLeft: '4px solid #38bdf8', borderTopLeftRadius: 10 }} />
                    <div style={{ position: 'absolute', top: -2, right: -2, width: 24, height: 24, borderTop: '4px solid #38bdf8', borderRight: '4px solid #38bdf8', borderTopRightRadius: 10 }} />
                    <div style={{ position: 'absolute', bottom: -2, left: -2, width: 24, height: 24, borderBottom: '4px solid #38bdf8', borderLeft: '4px solid #38bdf8', borderBottomLeftRadius: 10 }} />
                    <div style={{ position: 'absolute', bottom: -2, right: -2, width: 24, height: 24, borderBottom: '4px solid #38bdf8', borderRight: '4px solid #38bdf8', borderBottomRightRadius: 10 }} />

                    {/* Tia quét Laser */}
                    <div style={{
                      width: '90%',
                      height: 2,
                      background: 'linear-gradient(90deg, transparent, #38bdf8, transparent)',
                      boxShadow: '0 0 8px #38bdf8',
                      animation: 'scanLaser 2s infinite ease-in-out'
                    }} />
                  </div>
                </div>
              )}
              <p style={{ textAlign: 'center', fontSize: 12, color: '#64748b', marginTop: 10, marginBottom: 0 }}>
                Hướng camera vào mã QR in trên Đơn thuốc của bệnh nhân để tự động quét.
              </p>
            </div>
          ) : (
            <div>
              {/* Khu vực tải ảnh lên */}
              <label style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                border: '2px dashed #0284c7',
                borderRadius: 12,
                padding: '30px 16px',
                background: '#f8fafc',
                cursor: 'pointer',
                transition: 'all 0.2s',
                textAlign: 'center'
              }}>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  style={{ display: 'none' }}
                />
                <FileImage size={40} color="#0284c7" style={{ marginBottom: 10 }} />
                <span style={{ fontSize: 14, fontWeight: 700, color: '#0f172a' }}>
                  Bấm để chọn file ảnh mã QR
                </span>
                <span style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                  Hỗ trợ định dạng PNG, JPG, JPEG từ điện thoại hoặc máy tính
                </span>
              </label>

              {isProcessingFile && (
                <div style={{ textAlign: 'center', marginTop: 12, fontSize: 13, color: '#0284c7', fontWeight: 600 }}>
                  Đang phân tích hình ảnh và nhận diện mã QR...
                </div>
              )}

              {fileError && (
                <div style={{
                  marginTop: 12,
                  padding: '10px 14px',
                  borderRadius: 8,
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#b91c1c',
                  fontSize: 12,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8
                }}>
                  <AlertCircle size={16} />
                  <span>{fileError}</span>
                </div>
              )}

              {filePreview && !fileError && !isProcessingFile && (
                <div style={{ textAlign: 'center', marginTop: 12 }}>
                  <img
                    src={filePreview}
                    alt="Preview"
                    style={{ maxHeight: 150, maxWidth: '100%', borderRadius: 8, border: '1px solid #cbd5e1' }}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <style>{`
        @keyframes scanLaser {
          0% { transform: translateY(-70px); opacity: 0.3; }
          50% { transform: translateY(70px); opacity: 1; }
          100% { transform: translateY(-70px); opacity: 0.3; }
        }
      `}</style>
    </div>
  )
}
