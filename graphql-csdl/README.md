# TechShop - Backend GraphQL (`graphql-csdl`)

Backend bán hàng trực tuyến sử dụng **Apollo Server 5 + SQLite tích hợp sẵn (`node:sqlite`) + JWT (`expiresIn: 7d`) + `node:crypto` (`scrypt`)**.

## Cài đặt & Khởi chạy

```bash
cd graphql-csdl
npm install
npm start
```

## Kiểm thử tự động

```bash
cd graphql-csdl
npm test
```

## Cơ sở dữ liệu & Migration

- Tự động khởi tạo **8 bảng SQLite**: `NGUOI_DUNG`, `SAN_PHAM`, `DON_HANG`, `CHI_TIET_DON_HANG`, `DANH_GIA`, `LIEN_HE`, `BAN_TIN`, `LICH_SU_VI`.
- Migration không phá hủy dữ liệu theo `PRAGMA user_version` (giữ nguyên toàn bộ dữ liệu hiện có, bổ sung tài khoản demo còn thiếu cho mỗi vai trò khi `user_version < 1`).
- Nạp sẵn **8 sản phẩm công nghệ** (kèm màu sắc, tồn kho, lượt bán), đơn hàng mẫu và **6 tài khoản demo** (2 tài khoản mỗi vai trò, mật khẩu chung `123456`):
  - **Admin (`CapDo = 2`)**: `admin@techshop.vn`, `admin2@techshop.vn`
  - **Nhân viên (`CapDo = 1`)**: `staff@techshop.vn`, `staff2@techshop.vn`
  - **Khách hàng (`CapDo = 0`)**: `khach@techshop.vn`, `khach2@techshop.vn`
- Hỗ trợ nhiều Admin cùng tồn tại, `bootstrapAdmin`, và bộ mutation quản trị tài khoản (`adminCreateUser`, `adminUpdateUser`, `setUserRank`, `deleteUser`) kèm bảo vệ không tự hạ quyền / tự xóa và không xóa / hạ quyền Admin cuối cùng.
