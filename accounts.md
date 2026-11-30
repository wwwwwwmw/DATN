# DANH SÁCH TÀI KHOẢN HỆ THỐNG MEDTECH AI (CHUẨN HÓA THEO ROLE - RBAC)

Hệ thống MedTech AI áp dụng mô hình phân quyền **Role-Based Access Control (RBAC)** nghiêm ngặt. Mọi quyền hạn truy cập API, điều hướng giao diện (Routing), hiển thị thanh điều hướng (Sidebar), và nghiệp vụ xử lý dữ liệu đều được xác định **dựa trên thuộc tính `role` của người dùng**, hoàn toàn không phụ thuộc vào email hay tên định danh.

---

### ⭐ 4 TÀI KHOẢN TIÊU CHUẨN ĐẠI DIỆN 4 VAI TRÒ (DÙNG ĐĂNG NHẬP 1-CHẠM TRÊN WEB)
*(Tại màn hình Đăng nhập `http://localhost:5173/login`, bạn chỉ cần click nút Vai trò tương ứng để tự động điền)*

| STT | Vai trò hệ thống (`user.role`) | Họ và tên hiển thị | Email đăng nhập | Mật khẩu chung | Phạm vi quyền hạn & Chức năng khả dụng |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **1** | 🛡️ **`ADMIN`** (Quản trị viên) | **Hệ Thống Quản Trị Viên** | **`admin@medtech.vn`** | **`Medtech@2026`** | Toàn quyền quản trị: Phân quyền tài khoản (`/settings`), quản lý danh mục bệnh viện (`/admin/clinics`), quản lý bác sĩ & lịch trực (`/admin/doctor-schedules`), xem toàn bộ EMR và Audit Log hệ thống. |
| **2** | 🩺 **`DOCTOR`** (Bác sĩ) | **BS. Nguyễn Minh Anh** | **`bs_minhanh@medtech.vn`** | **`Medtech@2026`** | Khám bệnh lâm sàng: Dashboard bác sĩ (`/`), phòng khám từ xa Telehealth (`/telehealth`), phân tích ảnh X-quang phổi AI DenseNet-121 (`/xray`), bệnh án điện tử EMR & kê đơn thuốc ký số HMAC (`/records`), tra cứu AI y khoa (`/chat`). |
| **3** | 💊 **`PHARMACIST`** (Dược sĩ) | **DS. Lê Thị Mai** | **`duocsi@medtech.vn`** | **`Medtech@2026`** | Quản lý dược & cấp phát: Cổng Dược (`/pharmacy`), quét mã/nhập mã đơn `MĐT-...`, thẩm định chữ ký số HMAC-SHA256 chống giả mạo, in đơn thuốc Mẫu 01/ĐT (Thông tư 26/2025/TT-BYT), xác nhận đã cấp phát thuốc cho người bệnh. |
| **4** | 👤 **`PATIENT`** (Bệnh nhân) | **Nguyễn Văn An** | **`an.nguyen@gmail.com`** | **`Medtech@2026`** | Dịch vụ người bệnh: Đặt lịch khám thông minh GPS (`/booking`), Chatbot AI sơ vấn triệu chứng (`/chat`), tham gia phòng khám Telehealth (`/telehealth`), tra cứu hồ sơ bệnh án EMR cá nhân (`/records`), tìm kiếm phòng khám (`/map`). |

---

### 1. NGUYÊN TẮC PHÂN QUYỀN THEO ROLE TRONG MÃ NGUỒN (RBAC ARCHITECTURE)

1. **Điều hướng sau khi Đăng nhập (`App.tsx` - `DashboardRedirect`)**:
   - `user.role === 'PHARMACIST'` $\longrightarrow$ Chuyển thẳng vào Cổng Dược & Cấp phát thuốc (`/pharmacy`).
   - `user.role === 'DOCTOR' || user.role === 'ADMIN'` $\longrightarrow$ Chuyển vào Dashboard Quản lý Bác sĩ / Toàn viện (`/`).
   - `user.role === 'PATIENT'` $\longrightarrow$ Chuyển vào Cổng dịch vụ Bệnh nhân (`/`).
2. **Thanh Menu Điều hướng (`Sidebar.tsx`)**:
   - `PHARMACIST`: Chỉ hiển thị Cổng Dược (`/pharmacy`), Tra cứu bệnh án (`/records`), Chatbot AI (`/chat`), Bản đồ (`/map`).
   - `PATIENT`: Chỉ hiển thị Đặt lịch khám (`/booking`), Chatbot sơ vấn (`/chat`), Khám Telehealth (`/telehealth`), Hồ sơ bệnh án của tôi (`/records`), Bản đồ (`/map`). *(Ẩn hoàn toàn tính năng Bác sĩ đọc X-quang và Cổng Dược)*.
   - `DOCTOR`: Hiển thị Khám từ xa (`/telehealth`), Phân tích X-quang AI (`/xray`), Bệnh án EMR & Kê đơn (`/records`), Chatbot chuyên môn (`/chat`), Bản đồ (`/map`). *(Ẩn tính năng Đặt lịch khám của bệnh nhân)*.
   - `ADMIN`: Hiển thị đầy đủ menu lâm sàng và menu hệ thống (`/settings`, `/admin/clinics`, `/admin/doctor-schedules`).
3. **Phân quyền Backend API (`backend-api/apps/.../permissions.py` & `views.py`)**:
   - Dược sĩ cố tình gửi request PUT/PATCH chỉnh sửa bệnh án EMR $\longrightarrow$ Backend từ chối với mã lỗi `HTTP 403 Forbidden`.
   - Bệnh nhân chỉ được đọc bệnh án của chính mình (`patient_id == request.user.id`).
   - Bác sĩ chỉ được kê đơn và chỉnh sửa ca khám mà mình phụ trách.

---

### 2. DANH SÁCH TOÀN BỘ 36 TÀI KHOẢN TRONG DATABASE THEO ROLE

#### A. Quản trị viên (ADMIN) — 4 Tài khoản
| STT | Email đăng nhập | Họ và tên | Username | Mật khẩu | Ghi chú |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **1** | **`admin@medtech.vn`** | **Hệ Thống Quản Trị Viên** | `admin_medtech` | **`Medtech@2026`** | **Tài khoản Admin chuẩn hệ thống** |
| 2 | `anhle111222333444@gmail.com` | Admin MedTech | `admin` | `admin123` | Tài khoản Admin gắn email thực tế nhận OTP |
| 3 | `ADMIN@gmail.com` | Tổng Quản Trị Viên | `ADMIN` | `123456` | Tài khoản superuser dự phòng |
| 4 | `admin1@gmail.com` | Kỹ Thuật 1 Quản Trị Viên | `admin1` | `123456` | Tài khoản kỹ thuật viên |

#### B. Bác sĩ chuyên khoa (DOCTOR) — 15 Bác sĩ
| STT | Email đăng nhập | Họ và tên | Chuyên khoa | Mật khẩu | Bệnh viện / Cơ sở |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **1** | **`bs_minhanh@medtech.vn`** | **BS. Nguyễn Minh Anh** | **Chẩn đoán hình ảnh & Nội tổng quát** | **`Medtech@2026`** | **Bệnh viện ĐKQT MedTech Sài Gòn (Tài khoản chuẩn)** |
| 2 | `anhle081004@gmail.com` | BS. Sarah Jenkins | Nội Tim mạch | `doctor123` | Bác sĩ gắn email thực tế nhận OTP |
| 3 | `marc.lindqvist@medtech.ai` | BS. Marc Lindqvist | Chẩn đoán hình ảnh (X-quang) | `MedTech2026!` | Bệnh viện ĐKQT Vinmec Central Park |
| 4 | `bs.phuong.cdha@medtech.vn` | BS. Nguyễn Hoàng Phương | Chẩn đoán hình ảnh (X-quang) | `doctor123` | Bệnh viện Chợ Rẫy |
| 5 | `bs.khanh.cdha@medtech.vn` | BS. Trần Thị Mai Khanh | Chẩn đoán hình ảnh (X-quang) | `doctor123` | BV Đại học Y Dược TP.HCM |
| 6 | `marcus.vance@medtech.ai` | BS. Marcus Vance | Nội Thần kinh | `MedTech2026!` | Bệnh viện Chợ Rẫy |
| 7 | `tran.quoc.toan@medtech.ai` | BS. Quoc Toan Tran | Cơ xương khớp | `MedTech2026!` | BV Đại học Y Dược TP.HCM |
| 8 | `tranvanb@medtech.vn` | BS. Văn B Trần | Tiêu hóa - Gan mật | `doctor123` | Bệnh viện ĐKQT MedTech Sài Gòn |
| 9 | `bs.ngoc.tieuhoa@medtech.vn` | BS. Bảo Ngọc Trần | Tiêu hóa - Gan mật | `doctor123` | Bệnh viện Chợ Rẫy |
| 10 | `phamthie@medtech.vn` | BS. Thị Hoa Phạm | Đa khoa & Nội Tổng quát | `doctor123` | Bệnh viện ĐKQT MedTech Sài Gòn |
| 11 | `bs.nam.dakhoa@medtech.vn` | BS. Nam Nguyễn Hoàng | Đa khoa & Nội Tổng quát | `doctor123` | Bệnh viện ĐKQT MedTech Sài Gòn |
| 12 | `levand@medtech.vn` | BS. Dũng Văn Lê | Tai Mũi Họng & Hô hấp | `doctor123` | Bệnh viện ĐKQT MedTech Sài Gòn |
| 13 | `nguyenthic@medtech.vn` | BS. Cẩm Thị Nguyễn | Da liễu | `doctor123` | Bệnh viện ĐKQT MedTech Sài Gòn |
| 14 | `bs.khai.mat@medtech.vn` | BS. Khải Phạm Quang | Mắt | `doctor123` | BV Đại học Y Dược TP.HCM |
| 15 | `bs.tuyet.nhi@medtech.vn` | BS. Tuyết Lê Thị Minh | Nhi khoa | `doctor123` | Bệnh viện ĐKQT MedTech Sài Gòn |

#### C. Dược sĩ cấp phát thuốc (PHARMACIST) — 1 Dược sĩ
| STT | Email đăng nhập | Họ và tên | Username | Mật khẩu | Đơn vị & Chuyên trách |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **1** | **`duocsi@medtech.vn`** | **DS. Lê Thị Mai** | `duocsi_mai` | **`Medtech@2026`** | **Kho Dược & Nhà thuốc Bệnh viện MedTech — Cổng Dược `/pharmacy`** |

#### D. Bệnh nhân (PATIENT) — 16 Bệnh nhân
| STT | Email đăng nhập | Họ và tên | Username | Mật khẩu | Ghi chú ca bệnh |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **1** | **`an.nguyen@gmail.com`** | **Nguyễn Văn An** | `an_nguyen` | **`Medtech@2026`** | **Tài khoản Bệnh nhân chuẩn hệ thống** |
| 2 | `1150080125@sv.hcmunre.edu.vn` | Nguyễn Văn An | `user_test_email` | `patient123` | Bệnh nhân gắn email sinh viên thực tế nhận OTP |
| 3 | `lethimai@medtech.ai` | Lê Thị Mai | `lethimai` | `MedTech2026!` | Bệnh nhân khám từ xa Telehealth |
| 4 | `nguyenvanan@medtech.ai` | Văn An Nguyễn | `nguyenvanan` | `patient123` | Bệnh nhân tim mạch ngoại trú |
| 5 | `quocbao@medtech.vn` | Đỗ Quốc Bảo | `quocbao` | `patient123` | Đặt lịch khám chuyên khoa Tim mạch |
| 6 | `thilan@medtech.vn` | Hoàng Thị Lan | `thilan` | `patient123` | Bệnh nhân khám Telehealth |
| 7 | `quanghuy@medtech.vn` | Ngô Quang Huy | `quanghuy` | `patient123` | Bệnh nhân khám Tai Mũi Họng |
| 8 | `ducminh@medtech.vn` | Phạm Đức Minh | `ducminh` | `patient123` | Bệnh nhân tái khám mạch vành |
| 9 | `hoanglong@medtech.vn` | Lê Hoàng Long | `hoanglong` | `patient123` | Ca cấp cứu có đơn thuốc ngoại trú |
| 10 | `thihuong@medtech.vn` | Vũ Thị Hương | `thihuong` | `patient123` | Bệnh nhân theo dõi tăng huyết áp |
| 11 | `robert.miller@medtech.vn` | Robert Miller | `robert.miller` | `patient123` | Bệnh nhân phân tích X-quang phổi AI |
| 12 | `vanhung@medtech.vn` | Bùi Văn Hùng | `vanhung` | `patient123` | Bệnh nhân tràn dịch màng phổi |
| 13 | `johndoe3@example.com` | Doe John | `johndoe3` | `Password123!` | Tài khoản test API ngoại trú |
| 14 | `testdemo@medtech.ai` | Văn Demo Nguyễn | `testdemo` | `patient123` | Tài khoản test đăng ký mới |
| 15 | `nguyenvana@gmail.com` | Văn Anh Nguyễn | `bn_nguyenvana` | `patient123` | Tài khoản bệnh nhân mẫu ban đầu |
| 16 | `tranthib@gmail.com` | Thị Bích Trần | `bn_tranthib` | `patient123` | Tài khoản bệnh nhân mẫu ban đầu |

---

### 3. TÀI KHOẢN GẮN EMAIL THỰC TẾ (DÙNG ĐỂ THỬ NGHIỆM GỬI OTP GMAIL)
Khi bạn cần kiểm thử tính năng **Quên mật khẩu** hoặc **Đổi thông tin cá nhân cần mã OTP gửi về hộp thư thật**, bạn có thể đăng nhập bằng 3 tài khoản đã được liên kết với hộp thư Gmail của bạn:
- **Admin**: `anhle111222333444@gmail.com` / `admin123`
- **Bác sĩ**: `anhle081004@gmail.com` / `doctor123`
- **Bệnh nhân**: `1150080125@sv.hcmunre.edu.vn` / `patient123`
