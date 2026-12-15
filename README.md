# THÀNH TRUNG+ — Video Gallery
Giao diện đăng nhập với nền phong cách điện ảnh, gallery hình ảnh và tải video.

## Render
- Build Command: `npm install`
- Start Command: `npm start`
- Environment:
  - `SITE_PASSWORD`: mã đăng nhập do bạn tự đặt
  - `SESSION_SECRET`: chuỗi bí mật ngẫu nhiên dài
  - `NODE_ENV`: `production`

## Cấu trúc
- `server.js`
- `package.json`
- `public/index.html`
- `public/uploads/` (tạo tự động)

## Lưu ý quan trọng
Render Free không cung cấp lưu trữ lâu dài cho tệp tải lên. Video có thể mất khi service khởi động lại hoặc deploy. Muốn lưu bền vững, cần gắn Persistent Disk vào service và đặt thư mục upload trên disk.
Mỗi video giới hạn 500 MB. Các hình ảnh gallery dùng ảnh từ Unsplash nên cần kết nối Internet để hiển thị.
