# MEDTECH AI — KẾ HOẠCH PHÁT TRIỂN & DỰ ĐỊNH TƯƠNG LAI (FUTURE ROADMAP)

> **Tài liệu Định hướng & Nâng cấp Sản phẩm Hệ thống Y tế Số MedTech AI**  
> *Được biên soạn phục vụ định hướng phát triển đồ án tốt nghiệp (DATN), mở rộng sản phẩm thực tế và hoàn thiện tiêu chuẩn y tế quốc gia.*

---

## 🎯 TỔNG QUAN HỆ THỐNG HIỆN TẠI

Hệ thống **MedTech AI** hiện đã hoàn thiện các trụ cột công nghệ cốt lõi:
1. **Khám bệnh từ xa WebRTC Telehealth**: Gọi Video/Thoại độ trễ thấp, phòng chat thời gian thực, cơ chế khóa bảo mật sau ca khám (gia hạn 30 phút).
2. **Kê đơn thuốc điện tử & Bệnh án thông minh**: Phân bổ liều uống Sáng - Trưa - Chiều - Tối, cảnh báo số lượng lớn, đối chiếu tự động tiền sử bệnh & dị ứng thuốc (Clinical Decision Support), mẫu in đơn thuốc chuẩn Thông tư 52/2017 & 04/2022/TT-BYT.
3. **Chẩn đoán hình ảnh X-quang phổi bằng AI Vision**: Heatmap Grad-CAM, phát hiện bệnh lý hô hấp.
4. **Trợ lý tư vấn y khoa RAG & LLM**: Hỏi đáp bệnh học, dược lý với cảnh báo y tế.
5. **Bản đồ Y tế GIS & Dẫn đường**: Định vị trạm y tế, tính mật độ giao thông và chỉ đường từng chặng.
6. **Hệ thống Quản trị Lịch trực & Bệnh viện**: Quản lý ca trực bác sĩ, thời gian biểu và phòng khám.

---

## 📋 DANH MỤC CÁC CHỨC NĂNG DỰ ĐỊNH BỔ SUNG TRONG TƯƠNG LAI

```mermaid
flowchart TD
    subgraph Phase1["Giai đoạn 1: Nghiệp vụ Y tế & Trải nghiệm"]
        A1["Chỉ số Sinh hiệu (Vital Signs Tracker)"]
        A2["Lịch sử Chat AI & Nhập giọng nói (Voice)"]
        A3["Toast Notifications & Dark Mode"]
    end

    subgraph Phase2["Giai đoạn 2: Tiếp đón, Viện phí & Quản trị"]
        B1["Bảng giá khám & Thanh toán QR / BHYT"]
        B2["Phiếu tiếp nhận E-Ticket & Mã QR Check-in"]
        B3["Trang Quản trị Người dùng (/admin/users)"]
        B4["Bọc phân quyền Route Guard Frontend"]
    end

    subgraph Phase3["Giai đoạn 3: PACS Nâng cao & Hệ sinh thái"]
        C1["Kho ảnh PACS X-quang theo Dòng thời gian"]
        C2["So sánh ảnh X-quang Trước - Sau (Slider View)"]
        C3["Gửi ảnh xét nghiệm qua Chat Telehealth"]
        C4["Tự động gửi SMS / Zalo ZNS nhắc lịch tái khám"]
    end

    Phase1 --> Phase2
    Phase2 --> Phase3
```

---

### PHẦN 1: NGHIỆP VỤ LÂM SÀNG & BỆNH ÁN ĐIỆN TỬ (CLINICAL & TELEHEALTH)

#### 1.1. Bảng Chỉ số Sinh hiệu (Vital Signs Tracker)
- **Mục tiêu**: Bệnh án chuẩn Bộ Y Tế bắt buộc phải có các chỉ số thể chất căn bản trước khi bác sĩ ra quyết định lâm sàng.
- **Nội dung triển khai**:
  - Tích hợp cụm nhập chỉ số sinh hiệu vào Popup Bệnh án & Sidebar Telehealth:
    - **Huyết áp tâm thu / tâm trương** (mmHg, ví dụ: `120/80`).
    - **Nhịp tim** (lần/phút, ví dụ: `75 bpm`).
    - **Thân nhiệt** (°C, ví dụ: `37.0°C`).
    - **Nồng độ oxy trong máu SpO2** (%, ví dụ: `98%`).
    - **Chiều cao (cm) & Cân nặng (kg)**: Hệ thống tự động tính toán chỉ số **BMI** (`Weight / (Height/100)^2`), tự gắn cọc phân loại (*Gầy / Bình thường / Thừa cân / Béo phì độ 1 - 2*).
  - Tự động in đầy đủ hàng chỉ số sinh hiệu lên phiếu đơn thuốc và bệnh án xuất ra file PDF.

#### 1.2. Đính kèm File & Ảnh xét nghiệm qua Khung Chat Telehealth
- **Mục tiêu**: Bệnh nhân khám từ xa có nhu cầu gửi ảnh vết thương, ảnh kết quả xét nghiệm máu/nước tiểu, ảnh đơn thuốc cũ cho bác sĩ hội chẩn.
- **Nội dung triển khai**:
  - Bổ sung nút bấm đính kèm ảnh (Image Upload) và tài liệu (.pdf) ở khung chat Telehealth.
  - Bác sĩ và bệnh nhân có thể phóng to xem ảnh ngay trong giao diện cuộc gọi mà không cần thoát phòng.

---

### PHẦN 2: TIẾP ĐÓN, ĐẶT LỊCH & QUẢN LÝ VIỆN PHÍ (SMART BOOKING & BILLING)

#### 2.1. Quản lý Viện phí & Hình thức Thanh toán (Billing & Payment)
- **Mục tiêu**: Minh bạch tài chính y tế và tích hợp quy trình thu phí dịch vụ như các nền tảng thương mại thực tế (Medpro, BookingCare, YouMed).
- **Nội dung triển khai**:
  - **Bảng giá khám**: Hiển thị đơn giá theo từng chuyên khoa hoặc theo học hàm bác sĩ (Khám Chuyên khoa: 150.000đ - 250.000đ, Khám Giáo sư/Tiến sĩ: 350.000đ).
  - **Chính sách BHYT**: Cho phép tích chọn *"Có thẻ Bảo hiểm Y tế"* -> Nhập mã số thẻ BHYT để được tính toán mức giảm trừ viện phí theo quy định.
  - **Phương thức thanh toán linh hoạt**:
    1. *Thanh toán trực tiếp*: Trả tiền mặt hoặc quẹt thẻ tại quầy tiếp đón khi tới bệnh viện.
    2. *Thanh toán chuyển khoản trực tuyến*: Tự động sinh mã VietQR (Napas 247) / MoMo mô phỏng kèm đúng cú pháp chuyển khoản `MEDTECH [Mã_ca_hẹn]`.

#### 2.2. Phiếu Hẹn Khám Điện tử (E-Ticket) & Mã QR Check-in Tự động
- **Mục tiêu**: Rút ngắn thời gian làm thủ tục tại quầy tiếp đón bệnh viện.
- **Nội dung triển khai**:
  - Sau khi đặt lịch thành công, hệ thống xuất **Phiếu tiếp nhận điện tử** chứa:
    - Thông tin ca khám, phòng khám, số thứ tự (STT).
    - **Mã QR Code tiếp nhận**: Bệnh nhân lưu về điện thoại, khi tới viện chỉ cần quét mã tại Kiosk hoặc máy quét của quầy tiếp đón để tự động chuyển trạng thái sang *Đã có mặt / Đang chờ khám*.

#### 2.3. Hủy lịch khám & Đổi giờ hẹn từ phía Bệnh nhân (Reschedule & Cancel)
- **Mục tiêu**: Tối ưu hóa tỷ lệ lấp đầy ca trực của bác sĩ, giảm thiểu tỷ lệ vắng mặt (No-show).
- **Nội dung triển khai**:
  - Bệnh nhân có thể bấm nút *"Hủy ca khám"* (bắt buộc nhập lý do hủy) hoặc *"Đổi lịch hẹn"* trước giờ khám tối thiểu 2 - 4 tiếng.
  - Tự động hoàn lại slot trống lên hệ thống để bệnh nhân khác có thể đặt lịch.

---

### PHẦN 3: TRỢ LÝ Y KHOA AI & CHẨN ĐOÁN HÌNH ẢNH NÂNG CAO

#### 3.1. Danh mục Lịch sử Hội thoại AI (Chat Sessions Sidebar)
- **Mục tiêu**: Người dùng có thể lưu trữ, xem lại và tiếp tục các cuộc tư vấn y tế trước đó giống giao diện ChatGPT/Claude.
- **Nội dung triển khai**:
  - Cột Sidebar bên trái lưu danh sách các phiên chat theo ngày (ví dụ: *"Tư vấn huyết áp cao - 12/11"*, *"Hỏi cách dùng thuốc Aspirin - 14/11"*).
  - Nút **`+ Cuộc trò chuyện mới`** để tạo phiên tư vấn độc lập.

#### 3.2. Nhập liệu Giọng nói Tiếng Việt (Voice-to-Text Speech Recognition)
- **Mục tiêu**: Hỗ trợ người cao tuổi, người khiếm thị hoặc bệnh nhân đang mệt mỏi có thể đặt câu hỏi mà không cần gõ bàn phím.
- **Nội dung triển khai**:
  - Kích hoạt nút Micro `<Mic />` ở khung nhập tin nhắn bằng Web Speech API (`webkitSpeechRecognition`).
  - Hỗ trợ giọng nói tiếng Việt chuẩn xác theo thời gian thực.

#### 3.3. Thẻ Hành động Đặt khám từ Chat AI (Chat-to-Booking Action Card)
- **Mục tiêu**: Chuyển đổi từ bước tư vấn sơ bộ sang hành động khám chữa bệnh thực tế.
- **Nội dung triển khai**:
  - Khi AI phân tích triệu chứng và nghi ngờ bệnh lý thuộc chuyên khoa cụ thể (ví dụ: Tim mạch, Thần kinh), hệ thống tự động chèn một thẻ tiện ích: **`[Đặt lịch khám chuyên khoa Tim mạch ngay]`**.
  - Nhấp vào sẽ tự động chuyển sang trang Smart Booking và điền sẵn chuyên khoa gợi ý.

#### 3.4. Kho Ảnh Chụp X-quang Dòng Thời gian (Patient PACS Timeline) & So sánh Trước - Sau
- **Mục tiêu**: Theo dõi tiến triển bệnh lý phổi qua từng đợt điều trị.
- **Nội dung triển khai**:
  - Lưu trữ bộ sưu tập toàn bộ ảnh chụp X-quang theo từng đợt của bệnh nhân.
  - Tính năng **So sánh Trước - Sau (Side-by-Side Comparison / Slider View)**: Kéo thanh trượt qua lại giữa 2 ảnh X-quang để thấy rõ độ co hẹp hoặc thuyên giảm của vùng tổn thương phổi sau đợt uống thuốc.

---

### PHẦN 4: HỆ THỐNG QUẢN TRỊ & BẢO MẬT (SYSTEM ADMINISTRATION & RBAC)

#### 4.1. Phân hệ Quản trị Người dùng Toàn diện (`/admin/users`)
- **Mục tiêu**: Cho phép Quản trị viên (Admin) kiểm soát toàn bộ cơ sở dữ liệu người dùng.
- **Nội dung triển khai**:
  - Bảng danh sách tài khoản toàn viện: Bác sĩ, Bệnh nhân, Nhân viên lễ tân, Kỹ thuật viên X-quang, Admin.
  - Bộ lọc: Lọc theo Vai trò (Role), Trạng thái (Hoạt động / Bị khóa), Ngày tạo.
  - Chức năng: Khóa tài khoản tạm thời, Mở khóa, Đặt lại mật khẩu, Phân quyền chuyên khoa.

#### 4.2. Bọc Phân quyền Tuyệt đối trên Giao diện Frontend (Role-based Protected Routes)
- **Mục tiêu**: Ngăn chặn người dùng vai trò Bệnh nhân tự ý gõ các đường dẫn quản trị như `/admin/clinics`, `/admin/doctor-schedules`.
- **Nội dung triển khai**:
  - Xây dựng component `AdminRoute` kiểm tra `user.role === 'ADMIN'`. Nếu không đủ thẩm quyền, tự động điều hướng về trang chủ kèm thông báo cảnh báo bảo mật.

#### 4.3. Báo cáo & Thống kê Hoạt động (Admin Analytics Dashboard)
- **Mục tiêu**: Cung cấp bức tranh tổng thể về hiệu suất khám chữa bệnh của cơ sở y tế.
- **Nội dung triển khai**:
  - Biểu đồ tăng trưởng số lượng ca khám Telehealth vs Khám trực tiếp.
  - Thống kê top 5 mã bệnh ICD-10 phổ biến nhất.
  - Đánh giá mức độ hài lòng của bệnh nhân sau ca khám.

---

### PHẦN 5: TRẢI NGHIỆM NGƯỜI DÙNG & TÍNH NĂNG TIỆN ÍCH (UI/UX POLISH)

#### 5.1. Chế độ Giao diện Tối / Sáng (Dark / Light Mode Toggle)
- **Mục tiêu**: Nâng cao tính chuyên nghiệp, phục vụ bác sĩ trực ca đêm trong điều kiện ánh sáng yếu.
- **Nội dung triển khai**:
  - Toggle nút mặt trời/mặt trăng trên thanh Header.
  - Tự động đồng bộ các biến CSS màu nền (`--color-surface`, `--color-bg-base`, `--color-text-primary`).

#### 5.2. Hệ thống Hộp Thông báo Nổi (Toast Notification System)
- **Mục tiêu**: Thay thế các hộp thoại `alert()` mặc định của trình duyệt vốn làm ngắt mạch trải nghiệm người dùng.
- **Nội dung triển khai**:
  - Thông báo nhẹ nhàng ở góc trên bên phải màn hình: Toast Thành công (xanh), Toast Lỗi (đỏ), Toast Cảnh báo (vàng) với hiệu ứng tự trượt biến mất sau 3 giây.

#### 5.3. Tích hợp Nhắc lịch Tái khám qua SMS / Zalo ZNS tự động
- **Mục tiêu**: Giúp bệnh nhân không quên lịch hẹn tái khám đã được ghi trong đơn thuốc.
- **Nội dung triển khai**:
  - Tự động kích hoạt thông báo nhắc nhở trước ngày tái khám 1 ngày qua Email, SMS hoặc tin nhắn Zalo Notification Service (ZNS).

---

## 📌 BẢNG TỔNG HỢP ƯU TIÊN TRIỂN KHAI

| STT | Tên chức năng | Độ ưu tiên | Thời gian dự kiến | Phù hợp giai đoạn |
| :-: | :--- | :-: | :-: | :-: |
| 1 | **Chỉ số Sinh hiệu (Vital Signs)** trong Bệnh án & Đơn thuốc | 🔴 P1 (Khẩn) | 1 - 2 ngày | Sau khi hoàn thiện Telehealth |
| 2 | **Quản trị Người dùng `/admin/users` & Chặn phân quyền** | 🔴 P1 (Khẩn) | 1 - 2 ngày | Hoàn thiện khung Quản trị |
| 3 | **Bảng giá viện phí, Tùy chọn BHYT & Thanh toán QR** | 🟡 P2 (Cao) | 2 - 3 ngày | Nâng cấp Booking |
| 4 | **Phiếu tiếp nhận điện tử kèm QR Check-in** | 🟡 P2 (Cao) | 1 ngày | Nâng cấp Booking |
| 5 | **Lịch sử phiên Chat AI & Voice-to-Text tiếng Việt** | 🟡 P2 (Cao) | 1 - 2 ngày | Nâng cấp Chat AI |
| 6 | **Toast Notifications & Dark Mode Toggle** | 🟢 P3 (Trung bình) | 1 ngày | Tinh chỉnh giao diện |
| 7 | **PACS Timeline & So sánh X-quang Slider View** | 🟢 P3 (Trung bình) | 2 - 3 ngày | Nâng cấp AI Vision |
| 8 | **Gửi file ảnh xét nghiệm trong phòng Chat Telehealth** | 🟢 P3 (Trung bình) | 1 ngày | Nâng cấp WebRTC |

---
*Tài liệu được lưu trữ trực tiếp trong thư mục dự án tại `d:\Documents\DATN\FUTURE_ROADMAP.md`.*
