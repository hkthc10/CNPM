# TechShop - Website Bán hàng Công nghệ Trực tuyến (Đồ án CNPM)

Hệ thống thương mại điện tử bán thiết bị công nghệ gồm:
- `graphql-csdl/` - Backend GraphQL (**Apollo Server 5 + `node:sqlite` 8 bảng + JWT + `scrypt`**)
- `myapp/` - Frontend (**React 19 + Vite + Bootstrap 5**, Dark/Light Mode, Giỏ hàng, Ví điện tử, Thanh toán, So sánh sản phẩm, Phân quyền đa vai trò & Bảng điều khiển Quản trị)

## 1. Cài đặt & Chạy cục bộ

```bash
# Terminal 1 — Backend GraphQL (mặc định cổng 4000)
cd D:\CNPM\graphql-csdl
npm install
npm start

# Terminal 2 — Frontend Vite (cổng 5173)
cd D:\CNPM\myapp
npm install
npm run dev
```

### Kiểm thử, Lint & Build
```bash
# Kiểm thử tự động Backend API & SQLite migration
cd D:\CNPM\graphql-csdl
npm test

# Kiểm tra ESLint & Build sản xuất Frontend
cd D:\CNPM\myapp
npm run lint
npm run build
```

## 2. Tài khoản trải nghiệm đa vai trò (mật khẩu chung: `123456`)

Hệ thống hỗ trợ nhiều tài khoản cho mỗi vai trò và đăng nhập độc lập trên từng tab trình duyệt thông qua `sessionStorage`:

| Vai trò | `CapDo` | Tài khoản 1 | Tài khoản 2 |
| --- | --- | --- | --- |
| **Admin** (`ADMIN`) | `2` | `admin@techshop.vn` (`Quản trị viên`) | `admin2@techshop.vn` (`Quản trị viên 2`) |
| **Nhân viên** (`STAFF`) | `1` | `staff@techshop.vn` (`Nhân viên bán hàng`) | `staff2@techshop.vn` (`Nhân viên kho & đơn`) |
| **Khách hàng** (`CUSTOMER`) | `0` | `khach@techshop.vn` (`Nguyễn Minh Anh`) | `khach2@techshop.vn` (`Trần Minh Quân`) |

> Lưu ý: Có thể nhấn `Alt + Enter` khi đang đăng nhập để kích hoạt nâng quyền Admin (`bootstrapAdmin`).

## 3. Các tính năng chính

- **Đăng nhập đa tab (`sessionStorage`) & dữ liệu riêng theo tài khoản**: Có thể đăng nhập nhiều tài khoản khác nhau (Customer / Staff / Admin) đồng thời trên các tab trình duyệt. Giỏ hàng, danh sách yêu thích, bảng so sánh và lịch sử xem gần đây được tách riêng theo từng tài khoản.
- **Thông tin giao hàng mặc định**: Khách hàng có thể cập nhật số điện thoại & địa chỉ mặc định ngay ở Bước 2 sau khi đăng ký (`/signup`) hoặc trong trang Hồ sơ (`/profile`), tự động điền vào biểu mẫu thanh toán tại `/cart`.
- **Giỏ hàng, Thanh toán, Ví TechShop & Mã giảm giá**: Hiển thị danh sách mã giảm giá (`GIAM10`, `TECH500K`, `FREESHIP`) kèm thanh tìm kiếm mã, hỗ trợ **Ví TechShop** (nạp tiền qua ngân hàng/MoMo/VNPay, tự động trừ số dư khi mua hàng, hoàn tiền khi hủy đơn và lưu lịch sử giao dịch trong `LICH_SU_VI`) cùng cập nhật tồn kho nguyên tử trong SQLite.
- **Cửa hàng & So sánh sản phẩm (`/products?tab=compare`)**: Tìm kiếm, lọc theo danh mục, thương hiệu, khoảng giá, sắp xếp, chuyển đổi chế độ Lưới/Danh sách và so sánh tối đa 3 sản phẩm theo thông số kỹ thuật.
- **Chọn màu sắc sản phẩm**: Hiển thị bảng màu trên thẻ sản phẩm, bộ chọn màu tại `/itemDetail`, lưu theo màu trong giỏ hàng và chi tiết đơn hàng.
- **Phân quyền & Quản trị (`/admin`)**:
  - **Khách hàng (`0`)**: Mua hàng, quản lý giỏ hàng, lưu yêu thích, gửi đánh giá, xem và hủy đơn hàng ở trạng thái `Chờ xác nhận`.
  - **Nhân viên (`1`)**: Thêm/sửa sản phẩm (kèm nén ảnh tải lên), xử lý trạng thái đơn hàng.
  - **Admin (`2`)**: Toàn quyền CRUD tài khoản ở mọi vai trò (tạo mới, chỉnh sửa thông tin/mật khẩu, đổi vai trò, xóa tài khoản với bảo vệ không tự xóa/hạ quyền chính mình hoặc Admin cuối cùng), xóa sản phẩm/đơn hàng/đánh giá, xử lý liên hệ B2B và bản tin.
