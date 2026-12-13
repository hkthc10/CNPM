import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { ApolloServer } from '@apollo/server';
import { startStandaloneServer } from '@apollo/server/standalone';
import { GraphQLError } from 'graphql';
import jwt from 'jsonwebtoken';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim().replace(/^["']|["']$/g, '');
    if (key && process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

const SECRET = process.env.JWT_SECRET || 'techshop_cnpm_secret';
const PORT =
  process.env.PORT !== undefined && process.env.PORT !== ''
    ? Number(process.env.PORT)
    : 4000;
const DB_FILE = process.env.DB_FILE
  ? path.resolve(__dirname, process.env.DB_FILE)
  : path.join(__dirname, 'database.db');

const SHIPPING_FEE = 30000;
const FREE_SHIP_THRESHOLD = 5000000;
const blacklist = new Set();

export const ROLES = {
  CUSTOMER: 0,
  STAFF: 1,
  ADMIN: 2,
};

const ROLE_NAMES = {
  [ROLES.CUSTOMER]: 'Khách hàng',
  [ROLES.STAFF]: 'Nhân viên',
  [ROLES.ADMIN]: 'Admin',
};

const getRoleName = (rank) => ROLE_NAMES[rank] || 'Khách hàng';
const genToken = (user) => jwt.sign({ id: user.id }, SECRET, { expiresIn: '7d' });

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const hashPassword = (password) => {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 32).toString('hex');
  return `scrypt$${salt}$${hash}`;
};

const verifyPassword = (password, stored) => {
  if (!stored) return false;
  if (stored.startsWith('scrypt$')) {
    const [, salt, hash] = stored.split('$');
    if (!salt || !hash) return false;
    const derived = crypto.scryptSync(password, salt, 32);
    const storedBuf = Buffer.from(hash, 'hex');
    return derived.length === storedBuf.length && crypto.timingSafeEqual(derived, storedBuf);
  }
  return password === stored;
};

const db = new DatabaseSync(DB_FILE);
db.exec(`
  CREATE TABLE IF NOT EXISTS NGUOI_DUNG (
    ID INTEGER PRIMARY KEY AUTOINCREMENT,
    HoTen TEXT NOT NULL UNIQUE,
    Email TEXT NOT NULL UNIQUE,
    MatKhau TEXT NOT NULL,
    CapDo INTEGER NOT NULL DEFAULT 0,
    SoDienThoai TEXT DEFAULT '',
    DiaChi TEXT DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS SAN_PHAM (
    ID INTEGER PRIMARY KEY AUTOINCREMENT,
    TenSP TEXT NOT NULL,
    HinhAnh BLOB,
    MoTa TEXT DEFAULT '',
    NgayDang TEXT NOT NULL DEFAULT (datetime('now')),
    DanhMuc TEXT NOT NULL DEFAULT 'Khác',
    ThuongHieu TEXT DEFAULT '',
    GiaBan INTEGER NOT NULL DEFAULT 0,
    SoLuongTon INTEGER NOT NULL DEFAULT 20,
    DaBan INTEGER NOT NULL DEFAULT 0,
    ThongSo TEXT DEFAULT '',
    MauSac TEXT DEFAULT 'Đen, Bạc',
    NoiBat INTEGER NOT NULL DEFAULT 0,
    LuotXem INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS DON_HANG (
    ID INTEGER PRIMARY KEY AUTOINCREMENT,
    MaDon TEXT NOT NULL UNIQUE,
    KhachHangID INTEGER,
    HoTen TEXT NOT NULL,
    Email TEXT NOT NULL,
    SoDienThoai TEXT NOT NULL,
    DiaChi TEXT NOT NULL,
    PhuongThucTT TEXT NOT NULL DEFAULT 'COD',
    MaGiamGia TEXT DEFAULT '',
    GiamGia INTEGER NOT NULL DEFAULT 0,
    PhiVanChuyen INTEGER NOT NULL DEFAULT 0,
    TongTien INTEGER NOT NULL DEFAULT 0,
    GhiChu TEXT DEFAULT '',
    TrangThai TEXT NOT NULL DEFAULT 'Chờ xác nhận',
    NgayTao TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS CHI_TIET_DON_HANG (
    ID INTEGER PRIMARY KEY AUTOINCREMENT,
    DonHangID INTEGER NOT NULL,
    SanPhamID INTEGER NOT NULL,
    TenSP TEXT NOT NULL,
    MauSac TEXT DEFAULT '',
    DonGia INTEGER NOT NULL,
    SoLuong INTEGER NOT NULL,
    ThanhTien INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS DANH_GIA (
    ID INTEGER PRIMARY KEY AUTOINCREMENT,
    SanPhamID INTEGER NOT NULL,
    NguoiDanhGia TEXT NOT NULL,
    SoSao INTEGER NOT NULL DEFAULT 5,
    NoiDung TEXT NOT NULL,
    NgayTao TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS LIEN_HE (
    ID INTEGER PRIMARY KEY AUTOINCREMENT,
    HoTen TEXT NOT NULL,
    Email TEXT NOT NULL,
    ToChuc TEXT DEFAULT '',
    LoaiLienHe TEXT NOT NULL,
    NoiDung TEXT NOT NULL,
    TrangThai TEXT NOT NULL DEFAULT 'Mới',
    NgayTao TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS BAN_TIN (
    ID INTEGER PRIMARY KEY AUTOINCREMENT,
    Email TEXT NOT NULL UNIQUE,
    NgayDangKy TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

// Tự động bổ sung cột mới nếu database.db đã tạo từ trước
const ensureColumn = (table, col, def) => {
  const cols = new Set(db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name));
  if (!cols.has(col)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
};
ensureColumn('NGUOI_DUNG', 'SoDienThoai', "TEXT DEFAULT ''");
ensureColumn('NGUOI_DUNG', 'DiaChi', "TEXT DEFAULT ''");
ensureColumn('NGUOI_DUNG', 'SoDu', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('SAN_PHAM', 'MauSac', "TEXT DEFAULT 'Đen, Bạc'");
ensureColumn('CHI_TIET_DON_HANG', 'MauSac', "TEXT DEFAULT ''");

db.exec(`
  CREATE TABLE IF NOT EXISTS LICH_SU_VI (
    ID INTEGER PRIMARY KEY AUTOINCREMENT,
    NguoiDungID INTEGER NOT NULL,
    Loai TEXT NOT NULL,
    SoTien INTEGER NOT NULL,
    SoDuSau INTEGER NOT NULL,
    MoTa TEXT DEFAULT '',
    PhuongThuc TEXT DEFAULT '',
    NgayTao TEXT NOT NULL,
    FOREIGN KEY (NguoiDungID) REFERENCES NGUOI_DUNG(ID) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_lich_su_vi_user ON LICH_SU_VI(NguoiDungID, NgayTao DESC);
`);

// Chuyển danh mục cũ 'Âm thanh' sang 'Tai nghe' nếu đã tồn tại trong CSDL
db.prepare("UPDATE SAN_PHAM SET DanhMuc = 'Tai nghe' WHERE DanhMuc = 'Âm thanh'").run();

// Gán màu mặc định đa dạng cho sản phẩm có sẵn nếu chưa đặt
const defaultColorsByCat = {
  Laptop: 'Xám không gian, Bạc, Xanh đêm',
  'Điện thoại': 'Titan Tự Nhiên, Titan Đen, Titan Trắng',
  'Tai nghe': 'Đen nhám, Bạc, Xanh Navy',
  'Màn hình': 'Đen, Bạc',
  'Phụ kiện': 'Đen Graphite, Xám nhạt, Trắng',
  'Thiết bị đeo': 'Đen, Xanh dương, Cam',
  'Máy tính bảng': 'Xám không gian, Xanh dương, Tím, Vàng',
};
for (const [cat, colStr] of Object.entries(defaultColorsByCat)) {
  db.prepare("UPDATE SAN_PHAM SET MauSac = ? WHERE DanhMuc = ? AND (MauSac IS NULL OR MauSac = '' OR MauSac = 'Đen, Bạc')").run(colStr, cat);
}

const toBuffer = (base64Str) => {
  if (!base64Str) return null;
  if (base64Str.startsWith('data:image/svg+xml')) return Buffer.from(base64Str, 'utf8');
  const cleaned = base64Str.includes(',') ? base64Str.split(',')[1] : base64Str;
  return Buffer.from(cleaned, 'base64');
};

const makeSeedSvg = (title, subtitle, c1, c2) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs>
    <rect width="800" height="600" fill="url(#g)"/>
    <text x="50%" y="46%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-size="38" font-weight="700">${title}</text>
    <text x="50%" y="57%" dominant-baseline="middle" text-anchor="middle" fill="#e2e8f0" font-family="system-ui,sans-serif" font-size="22">${subtitle}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
};

const SEEDED_DEMO_ACCOUNTS = [
  {
    name: 'Quản trị viên',
    email: 'admin@techshop.vn',
    rank: ROLES.ADMIN,
    phone: '',
    address: '',
  },
  {
    name: 'Quản trị viên 2',
    email: 'admin2@techshop.vn',
    rank: ROLES.ADMIN,
    phone: '',
    address: '',
  },
  {
    name: 'Nhân viên bán hàng',
    email: 'staff@techshop.vn',
    rank: ROLES.STAFF,
    phone: '',
    address: '',
  },
  {
    name: 'Nhân viên kho & đơn',
    email: 'staff2@techshop.vn',
    rank: ROLES.STAFF,
    phone: '',
    address: '',
  },
  {
    name: 'Nguyễn Minh Anh',
    email: 'khach@techshop.vn',
    rank: ROLES.CUSTOMER,
    phone: '',
    address: '',
  },
  {
    name: 'Trần Minh Quân',
    email: 'khach2@techshop.vn',
    rank: ROLES.CUSTOMER,
    phone: '0901234567',
    address: '88 Giải Phóng, Hai Bà Trưng, Hà Nội',
  },
];

const runInTransaction = (fn) => {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore rollback errors if transaction already closed
    }
    throw err;
  }
};

const seedDatabaseIfEmpty = () => {
  const userCount = db.prepare('SELECT COUNT(*) AS c FROM NGUOI_DUNG').get().c;
  const prodCount = db.prepare('SELECT COUNT(*) AS c FROM SAN_PHAM').get().c;

  if (userCount === 0 && prodCount === 0) {
    const insUser = db.prepare(
      'INSERT INTO NGUOI_DUNG (HoTen, Email, MatKhau, CapDo, SoDienThoai, DiaChi) VALUES (?, ?, ?, ?, ?, ?)'
    );
    for (const acc of SEEDED_DEMO_ACCOUNTS) {
      insUser.run(acc.name, acc.email, hashPassword('123456'), acc.rank, acc.phone, acc.address);
    }
  }

  if (prodCount === 0) {
    const now = Date.now();
    const sampleProducts = [
      {
        name: 'MacBook Air M3 13 inch 16GB/512GB',
        category: 'Laptop',
        brand: 'Apple',
        price: 29990000,
        stock: 15,
        soldCount: 28,
        description:
          'Thiết kế nhôm nguyên khối siêu mỏng nhẹ chỉ 1.24 kg, chip Apple M3 mượt mà cho học tập, lập trình và sáng tạo nội dung. Bảo hành chính hãng 12 tháng.',
        specs:
          'Màn hình: 13.6 inch Liquid Retina\nCPU: Apple M3 8 nhân\nRAM / SSD: 16GB / 512GB\nPin: Lên đến 18 giờ\nBảo hành: 12 tháng chính hãng',
        featured: 1,
        views: 315,
        image: makeSeedSvg('MacBook Air M3', 'Apple • Laptop', '#1d4ed8', '#0f172a'),
      },
      {
        name: 'iPhone 16 Pro 256GB Titan Tự Nhiên',
        category: 'Điện thoại',
        brand: 'Apple',
        price: 28990000,
        stock: 22,
        soldCount: 35,
        description:
          'Khung viền Titan bền nhẹ, chip A18 Pro hiệu năng đỉnh cao cùng cụm camera 48MP quay video 4K 120fps. Giao nhanh toàn quốc.',
        specs:
          'Màn hình: 6.3 inch Super Retina XDR 120Hz\nChip: Apple A18 Pro\nCamera: 48MP Fusion + Tele 5x\nBộ nhớ: 256GB\nBảo hành: 12 tháng VN/A',
        featured: 1,
        views: 290,
        image: makeSeedSvg('iPhone 16 Pro', 'Apple • Điện thoại', '#334155', '#0f172a'),
      },
      {
        name: 'Sony WH-1000XM5 Wireless ANC',
        category: 'Tai nghe',
        brand: 'Sony',
        price: 7490000,
        stock: 18,
        soldCount: 42,
        description:
          'Tai nghe chụp tai chống ồn chủ động hàng đầu với 8 micro, chất âm Hi-Res và thời lượng pin 30 giờ, tặng kèm hộp đựng chống sốc.',
        specs:
          'Chống ồn: ANC 8 micro\nKết nối: Bluetooth 5.2 đa điểm\nPin: 30 giờ (sạc nhanh 3 phút dùng 3 giờ)\nTrọng lượng: 250g',
        featured: 0,
        views: 240,
        image: makeSeedSvg('Sony WH-1000XM5', 'Sony • Tai nghe', '#0369a1', '#1e293b'),
      },
      {
        name: 'Dell UltraSharp U2723QE 27 inch 4K',
        category: 'Màn hình',
        brand: 'Dell',
        price: 13490000,
        stock: 12,
        soldCount: 19,
        description:
          'Tấm nền IPS Black độ tương phản 2000:1, độ phủ màu 98% DCI-P3, tích hợp Hub USB-C sạc ngược 90W cho laptop.',
        specs:
          'Kích thước: 27 inch IPS Black\nĐộ phân giải: 4K UHD (3840x2160)\nMàu sắc: 98% DCI-P3, 100% sRGB\nCổng: USB-C 90W, HDMI, DP, LAN',
        featured: 0,
        views: 185,
        image: makeSeedSvg('Dell U2723QE 4K', 'Dell • Màn hình', '#0f766e', '#0f172a'),
      },
      {
        name: 'Logitech MX Master 3S Silent',
        category: 'Phụ kiện',
        brand: 'Logitech',
        price: 2390000,
        stock: 35,
        soldCount: 64,
        description:
          'Chuột công thái học êm ái với con lăn MagSpeed siêu nhanh, cảm biến 8000 DPI hoạt động trên mặt kính.',
        specs:
          'Cảm biến: Darkfield 8000 DPI\nKết nối: Bluetooth + Logi Bolt (3 thiết bị)\nPin: Lên đến 70 ngày (USB-C)\nPhím bấm: Quiet Clicks giảm 90% tiếng ồn',
        featured: 0,
        views: 210,
        image: makeSeedSvg('MX Master 3S', 'Logitech • Phụ kiện', '#4338ca', '#1e1b4b'),
      },
      {
        name: 'Garmin Forerunner 265 AMOLED',
        category: 'Thiết bị đeo',
        brand: 'Garmin',
        price: 11290000,
        stock: 14,
        soldCount: 16,
        description:
          'Đồng hồ GPS chạy bộ màn hình AMOLED sắc nét, phân tích mức độ sẵn sàng tập luyện và đo nhịp tim liên tục.',
        specs:
          'Màn hình: 1.3 inch AMOLED\nGPS: Đa băng tần SatIQ\nKháng nước: 5ATM\nPin: Lên đến 13 ngày',
        featured: 0,
        views: 152,
        image: makeSeedSvg('Forerunner 265', 'Garmin • Thiết bị đeo', '#b45309', '#1c1917'),
      },
      {
        name: 'iPad Air M2 11 inch Wi-Fi 128GB',
        category: 'Máy tính bảng',
        brand: 'Apple',
        price: 16490000,
        stock: 20,
        soldCount: 23,
        description:
          'Hiệu năng mạnh mẽ với chip Apple M2, màn hình Liquid Retina sắc nét, hỗ trợ Apple Pencil Pro cho ghi chú và học tập.',
        specs:
          'Màn hình: 11 inch Liquid Retina\nChip: Apple M2\nBộ nhớ: 128GB\nKết nối: Wi-Fi 6E, USB-C',
        featured: 0,
        views: 176,
        image: makeSeedSvg('iPad Air M2 11"', 'Apple • Máy tính bảng', '#7c3aed', '#1e1b4b'),
      },
      {
        name: 'Bàn phím cơ Keychron K2 Pro Wireless',
        category: 'Phụ kiện',
        brand: 'Keychron',
        price: 2590000,
        stock: 26,
        soldCount: 49,
        description:
          'Bàn phím cơ layout 75% hỗ trợ QMK/VIA, keycap PBT Double-shot, hot-swap và kết nối không dây Bluetooth cho macOS & Windows.',
        specs:
          'Layout: 75% (84 phím)\nSwitch: Keychron K Pro Red/Brown (Hot-swap)\nKết nối: Bluetooth 5.1 + USB-C\nPin: 4000mAh',
        featured: 0,
        views: 198,
        image: makeSeedSvg('Keychron K2 Pro', 'Keychron • Phụ kiện', '#be123c', '#1f2937'),
      },
    ];

    const insProd = db.prepare(
      `INSERT INTO SAN_PHAM
       (TenSP, HinhAnh, MoTa, NgayDang, DanhMuc, ThuongHieu, GiaBan, SoLuongTon, DaBan, ThongSo, MauSac, NoiBat, LuotXem)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const insRev = db.prepare(
      'INSERT INTO DANH_GIA (SanPhamID, NguoiDanhGia, SoSao, NoiDung, NgayTao) VALUES (?, ?, ?, ?, ?)'
    );

    const reviewSamples = [
      'Đóng gói cẩn thận, giao hàng nhanh đúng hẹn, sản phẩm chính hãng nguyên seal.',
      'Dùng rất mượt, nhân viên tư vấn nhiệt tình, giá bán cạnh tranh.',
      'Chất lượng hoàn thiện tốt, đúng mô tả và có đầy đủ phiếu bảo hành.',
      'Rất hài lòng với trải nghiệm mua hàng tại TechShop, sẽ tiếp tục ủng hộ.',
    ];

    const seededProducts = [];
    sampleProducts.forEach((p, idx) => {
      const createdAt = new Date(now - idx * 86400000).toISOString();
      const colors = defaultColorsByCat[p.category] || 'Đen, Bạc';
      const res = insProd.run(
        p.name,
        toBuffer(p.image),
        p.description,
        createdAt,
        p.category,
        p.brand,
        p.price,
        p.stock,
        p.soldCount,
        p.specs,
        colors,
        p.featured,
        p.views
      );
      const pid = Number(res.lastInsertRowid);
      seededProducts.push({ id: pid, name: p.name, price: p.price });
      insRev.run(pid, 'Nguyễn Minh Anh', idx % 3 === 0 ? 5 : 4, reviewSamples[idx % reviewSamples.length], createdAt);
    });

    // Seed 2 đơn hàng mẫu để Dashboard Doanh thu có dữ liệu ngay
    const khachRow = db
      .prepare("SELECT ID FROM NGUOI_DUNG WHERE LOWER(Email) = 'khach@techshop.vn'")
      .get();
    const khachId = khachRow ? Number(khachRow.ID) : null;

    const insOrder = db.prepare(
      `INSERT INTO DON_HANG
       (MaDon, KhachHangID, HoTen, Email, SoDienThoai, DiaChi, PhuongThucTT, MaGiamGia, GiamGia, PhiVanChuyen, TongTien, GhiChu, TrangThai, NgayTao)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const insOrderItem = db.prepare(
      `INSERT INTO CHI_TIET_DON_HANG (DonHangID, SanPhamID, TenSP, MauSac, DonGia, SoLuong, ThanhTien)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );

    const p0 = seededProducts[0];
    const p4 = seededProducts[4];
    const order1Total = p0.price + p4.price;
    const o1 = insOrder.run(
      'DH-2026-001',
      khachId,
      'Nguyễn Minh Anh',
      'khach@techshop.vn',
      '0987654321',
      'Số 15 Nghiêm Xuân Yêm, Hoàng Mai, Hà Nội',
      'Chuyển khoản QR',
      '',
      0,
      0,
      order1Total,
      'Giao giờ hành chính',
      'Hoàn thành',
      new Date(now - 2 * 86400000).toISOString()
    );
    insOrderItem.run(Number(o1.lastInsertRowid), p0.id, p0.name, 'Xám không gian', p0.price, 1, p0.price);
    insOrderItem.run(Number(o1.lastInsertRowid), p4.id, p4.name, 'Đen Graphite', p4.price, 1, p4.price);

    const p2 = seededProducts[2];
    const o2 = insOrder.run(
      'DH-2026-002',
      null,
      'Trần Hoàng Nam',
      'nam.tran@gmail.com',
      '0912345678',
      '120 Nguyễn Trãi, Thanh Xuân, Hà Nội',
      'COD',
      'GIAM10',
      Math.round(p2.price * 0.1),
      0,
      p2.price - Math.round(p2.price * 0.1),
      'Gọi trước khi giao 15 phút',
      'Chờ xác nhận',
      new Date(now - 43200000).toISOString()
    );
    insOrderItem.run(Number(o2.lastInsertRowid), p2.id, p2.name, 'Đen nhám', p2.price, 1, p2.price);
  }

  const inqCount = db.prepare('SELECT COUNT(*) AS c FROM LIEN_HE').get().c;
  if (inqCount === 0) {
    db.prepare(
      `INSERT INTO LIEN_HE (HoTen, Email, ToChuc, LoaiLienHe, NoiDung, TrangThai, NgayTao)
       VALUES (?, ?, ?, ?, ?, 'Mới', ?)`
    ).run(
      'Lê Quốc Huy',
      'b2b@doanhnghiep.vn',
      'Công ty Phần mềm ABC',
      'Báo giá đơn hàng doanh nghiệp (B2B)',
      'Cần báo giá 10 màn hình Dell U2723QE và 10 chuột Logitech MX Master 3S xuất hóa đơn VAT.',
      new Date().toISOString()
    );
  }

  const subCount = db.prepare('SELECT COUNT(*) AS c FROM BAN_TIN').get().c;
  if (subCount === 0) {
    const insSub = db.prepare('INSERT INTO BAN_TIN (Email, NgayDangKy) VALUES (?, ?)');
    insSub.run('khachhang1@techshop.vn', new Date().toISOString());
    insSub.run('khachhang2@techshop.vn', new Date().toISOString());
  }
};

const migrateDatabase = () => {
  const userVersion = Number(db.prepare('PRAGMA user_version').get()?.user_version || 0);
  if (userVersion < 1) {
    runInTransaction(() => {
      const checkUser = db.prepare(
        'SELECT ID FROM NGUOI_DUNG WHERE LOWER(Email) = LOWER(?) OR LOWER(HoTen) = LOWER(?)'
      );
      const insUser = db.prepare(
        'INSERT INTO NGUOI_DUNG (HoTen, Email, MatKhau, CapDo, SoDienThoai, DiaChi) VALUES (?, ?, ?, ?, ?, ?)'
      );
      for (const acc of SEEDED_DEMO_ACCOUNTS) {
        if (!checkUser.get(acc.email, acc.name)) {
          insUser.run(acc.name, acc.email, hashPassword('123456'), acc.rank, acc.phone, acc.address);
        }
      }
      db.exec('PRAGMA user_version = 1');
    });
  }
};

seedDatabaseIfEmpty();
migrateDatabase();

const getReviewSummary = (productId) => {
  const row = db
    .prepare(
      'SELECT COUNT(*) AS count, COALESCE(AVG(SoSao), 0) AS avg FROM DANH_GIA WHERE SanPhamID = ?'
    )
    .get(Number(productId));
  return {
    reviewCount: Number(row?.count || 0),
    avgRating: row?.count ? Math.round(Number(row.avg) * 10) / 10 : 0,
  };
};

const formatProduct = (row) => {
  if (!row) return null;
  let imageStr = '';
  if (row.image) {
    const buf = Buffer.from(row.image);
    const utf8 = buf.toString('utf8');
    imageStr = utf8.startsWith('data:') ? utf8 : buf.toString('base64');
  }
  const { reviewCount, avgRating } = getReviewSummary(row.id);
  return {
    id: row.id,
    name: row.name,
    image: imageStr,
    description: row.description || '',
    createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : null,
    category: row.category || 'Khác',
    brand: row.brand || '',
    price: Number(row.price || 0),
    stock: Number(row.stock ?? 0),
    soldCount: Number(row.soldCount || 0),
    specs: row.specs || '',
    colors: row.colors || 'Đen, Bạc',
    featured: Boolean(row.featured),
    views: Number(row.views || 0),
    avgRating,
    reviewCount,
  };
};

const formatUser = (row) => {
  if (!row) return null;
  const rank = Number(row.rank ?? 0);
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone || '',
    address: row.address || '',
    rank,
    roleName: getRoleName(rank),
    balance: Number(row.balance || 0),
  };
};

const USER_SELECT =
  'SELECT ID AS id, HoTen AS name, Email AS email, SoDienThoai AS phone, DiaChi AS address, CapDo AS rank, SoDu AS balance FROM NGUOI_DUNG';

const isWalletPayment = (method) => String(method || '').toLowerCase().includes('ví');

const formatVnd = (amount) => `${Number(amount || 0).toLocaleString('vi-VN')} ₫`;

const getOrderItems = (orderId) => {
  return db
    .prepare(
      `SELECT ID AS id, SanPhamID AS productId, TenSP AS productName, MauSac AS color,
              DonGia AS unitPrice, SoLuong AS quantity, ThanhTien AS lineTotal
       FROM CHI_TIET_DON_HANG WHERE DonHangID = ?`
    )
    .all(Number(orderId));
};

const formatOrder = (row) => {
  if (!row) return null;
  return {
    ...row,
    items: getOrderItems(row.id),
  };
};

const PRODUCT_SELECT = `
  SELECT ID AS id, TenSP AS name, HinhAnh AS image, MoTa AS description, NgayDang AS createdAt,
         DanhMuc AS category, ThuongHieu AS brand, GiaBan AS price, SoLuongTon AS stock,
         DaBan AS soldCount, ThongSo AS specs, MauSac AS colors, NoiBat AS featured, LuotXem AS views
  FROM SAN_PHAM
`;

const ORDER_SELECT = `
  SELECT ID AS id, MaDon AS orderCode, KhachHangID AS userId, HoTen AS customerName,
         Email AS email, SoDienThoai AS phone, DiaChi AS address, PhuongThucTT AS paymentMethod,
         MaGiamGia AS couponCode, GiamGia AS discountAmount, PhiVanChuyen AS shippingFee,
         TongTien AS totalAmount, GhiChu AS note, TrangThai AS status, NgayTao AS createdAt
  FROM DON_HANG
`;

const requireAuth = (ctx) => {
  if (!ctx.user) {
    throw new GraphQLError('Bạn cần đăng nhập để thực hiện chức năng này', {
      extensions: { code: 'UNAUTHENTICATED' },
    });
  }
  return ctx.user;
};

const requireMinRank = (ctx, minRank, action = 'thực hiện chức năng này') => {
  const user = requireAuth(ctx);
  if (user.rank < minRank) {
    throw new GraphQLError(
      `Bạn không có quyền ${action}. Yêu cầu vai trò tối thiểu: ${getRoleName(minRank)}.`,
      { extensions: { code: 'FORBIDDEN' } }
    );
  }
  return user;
};

const typeDefs = `#graphql
  input Identify @oneOf {
    name: String
    email: String
  }

  input OrderItemInput {
    productId: ID!
    quantity: Int!
    color: String
  }

  type User {
    id: Int!
    name: String!
    email: String!
    phone: String!
    address: String!
    rank: Int!
    roleName: String!
    balance: Int!
  }

  type WalletTransaction {
    id: ID!
    userId: Int!
    type: String!
    amount: Int!
    balanceAfter: Int!
    description: String!
    method: String!
    createdAt: String!
  }

  type Product {
    id: ID!
    name: String!
    image: String
    description: String
    createdAt: String
    category: String!
    brand: String!
    price: Int!
    stock: Int!
    soldCount: Int!
    specs: String!
    colors: String!
    featured: Boolean!
    views: Int!
    avgRating: Float!
    reviewCount: Int!
  }

  type OrderItem {
    id: ID!
    productId: ID!
    productName: String!
    color: String!
    unitPrice: Int!
    quantity: Int!
    lineTotal: Int!
  }

  type Order {
    id: ID!
    orderCode: String!
    userId: Int
    customerName: String!
    email: String!
    phone: String!
    address: String!
    paymentMethod: String!
    couponCode: String!
    discountAmount: Int!
    shippingFee: Int!
    totalAmount: Int!
    note: String!
    status: String!
    createdAt: String!
    items: [OrderItem!]!
  }

  type Review {
    id: ID!
    productId: ID!
    authorName: String!
    rating: Int!
    comment: String!
    createdAt: String!
  }

  type Inquiry {
    id: ID!
    name: String!
    email: String!
    organization: String!
    type: String!
    message: String!
    status: String!
    createdAt: String!
  }

  type Subscriber {
    id: ID!
    email: String!
    createdAt: String!
  }

  type SiteStats {
    totalProducts: Int!
    totalViews: Int!
    totalOrders: Int!
    totalSold: Int!
    totalRevenue: Int!
    totalReviews: Int!
    totalInquiries: Int!
    totalSubscribers: Int!
    avgRating: Float!
  }

  type Query {
    me: User
    products: [Product!]!
    product(id: ID!): Product
    orders: [Order!]!
    myOrders: [Order!]!
    myWalletTransactions: [WalletTransaction!]!
    reviews(productId: ID!): [Review!]!
    allReviews: [Review!]!
    users: [User!]!
    inquiries: [Inquiry!]!
    subscribers: [Subscriber!]!
    siteStats: SiteStats!
  }

  type Mutation {
    signup(name: String!, email: String!, password: String!): String!
    signin(tt: String!, password: String!): String!
    signout: Boolean!
    updateProfile(name: String!, phone: String, address: String, currentPassword: String, newPassword: String): User!
    topUpWallet(amount: Int!, method: String, bankName: String, accountNumber: String): User!
    bootstrapAdmin: User!
    adminCreateUser(
      name: String!
      email: String!
      password: String!
      rank: Int!
      phone: String
      address: String
    ): User!
    adminUpdateUser(
      id: Int!
      name: String!
      email: String!
      rank: Int!
      phone: String
      address: String
      newPassword: String
    ): User!
    setUserRank(identify: Identify!, rank: Int!): Boolean!
    deleteUser(id: Int!): Boolean!
    addProduct(
      name: String!
      image: String
      description: String
      category: String
      brand: String
      price: Int
      stock: Int
      specs: String
      colors: String
      featured: Boolean
    ): Product!
    editProduct(
      id: ID!
      name: String!
      image: String
      description: String
      category: String
      brand: String
      price: Int
      stock: Int
      specs: String
      colors: String
      featured: Boolean
    ): Product!
    delProduct(id: ID!): Boolean!
    recordProductView(id: ID!): Int!
    createOrder(
      customerName: String!
      email: String!
      phone: String!
      address: String!
      paymentMethod: String!
      couponCode: String
      note: String
      items: [OrderItemInput!]!
    ): Order!
    updateOrderStatus(id: ID!, status: String!): Boolean!
    cancelMyOrder(id: ID!): Boolean!
    delOrder(id: ID!): Boolean!
    addReview(productId: ID!, rating: Int!, comment: String!): Review!
    delReview(id: ID!): Boolean!
    submitInquiry(
      name: String!
      email: String!
      organization: String
      type: String!
      message: String!
    ): Inquiry!
    updateInquiryStatus(id: ID!, status: String!): Boolean!
    delInquiry(id: ID!): Boolean!
    subscribeNewsletter(email: String!): String!
    delSubscriber(id: ID!): Boolean!
  }
`;

const resolvers = {
  Query: {
    me: (_, __, ctx) => ctx.user || null,

    products: () => {
      const rows = db.prepare(`${PRODUCT_SELECT} ORDER BY NgayDang DESC, ID DESC`).all();
      return rows.map(formatProduct);
    },

    product: (_, { id }) => {
      const row = db.prepare(`${PRODUCT_SELECT} WHERE ID = ?`).get(Number(id));
      return formatProduct(row);
    },

    orders: (_, __, ctx) => {
      requireMinRank(ctx, ROLES.STAFF, 'xem danh sách đơn hàng');
      const rows = db.prepare(`${ORDER_SELECT} ORDER BY NgayTao DESC, ID DESC`).all();
      return rows.map(formatOrder);
    },

    myOrders: (_, __, ctx) => {
      const currentUser = requireAuth(ctx);
      const rows = db
        .prepare(
          `${ORDER_SELECT} WHERE KhachHangID = ? OR LOWER(Email) = LOWER(?) ORDER BY NgayTao DESC, ID DESC`
        )
        .all(currentUser.id, currentUser.email);
      return rows.map(formatOrder);
    },

    myWalletTransactions: (_, __, ctx) => {
      const currentUser = requireAuth(ctx);
      return db
        .prepare(
          `SELECT ID AS id, NguoiDungID AS userId, Loai AS type, SoTien AS amount,
                  SoDuSau AS balanceAfter, MoTa AS description, PhuongThuc AS method, NgayTao AS createdAt
           FROM LICH_SU_VI
           WHERE NguoiDungID = ?
           ORDER BY NgayTao DESC, ID DESC
           LIMIT 50`
        )
        .all(currentUser.id)
        .map((r) => ({
          ...r,
          id: String(r.id),
          userId: Number(r.userId),
          amount: Number(r.amount || 0),
          balanceAfter: Number(r.balanceAfter || 0),
        }));
    },

    reviews: (_, { productId }) => {
      return db
        .prepare(
          `SELECT ID AS id, SanPhamID AS productId, NguoiDanhGia AS authorName,
                  SoSao AS rating, NoiDung AS comment, NgayTao AS createdAt
           FROM DANH_GIA WHERE SanPhamID = ? ORDER BY NgayTao DESC, ID DESC`
        )
        .all(Number(productId));
    },

    allReviews: () => {
      return db
        .prepare(
          `SELECT ID AS id, SanPhamID AS productId, NguoiDanhGia AS authorName,
                  SoSao AS rating, NoiDung AS comment, NgayTao AS createdAt
           FROM DANH_GIA ORDER BY NgayTao DESC, ID DESC`
        )
        .all();
    },

    users: (_, __, ctx) => {
      requireMinRank(ctx, ROLES.ADMIN, 'xem danh sách người dùng');
      const rows = db
        .prepare(`${USER_SELECT} ORDER BY CapDo DESC, ID ASC`)
        .all();
      return rows.map(formatUser);
    },

    inquiries: (_, __, ctx) => {
      requireMinRank(ctx, ROLES.ADMIN, 'xem danh sách liên hệ');
      return db
        .prepare(
          `SELECT ID AS id, HoTen AS name, Email AS email, ToChuc AS organization,
                  LoaiLienHe AS type, NoiDung AS message, TrangThai AS status, NgayTao AS createdAt
           FROM LIEN_HE ORDER BY NgayTao DESC, ID DESC`
        )
        .all();
    },

    subscribers: (_, __, ctx) => {
      requireMinRank(ctx, ROLES.ADMIN, 'xem danh sách bản tin');
      return db
        .prepare(
          `SELECT ID AS id, Email AS email, NgayDangKy AS createdAt
           FROM BAN_TIN ORDER BY NgayDangKy DESC, ID DESC`
        )
        .all();
    },

    siteStats: () => {
      const p = db
        .prepare(
          'SELECT COUNT(*) AS totalProducts, COALESCE(SUM(LuotXem), 0) AS totalViews, COALESCE(SUM(DaBan), 0) AS totalSold FROM SAN_PHAM'
        )
        .get();
      const o = db
        .prepare(
          "SELECT COUNT(*) AS totalOrders, COALESCE(SUM(CASE WHEN TrangThai <> 'Đã hủy' THEN TongTien ELSE 0 END), 0) AS totalRevenue FROM DON_HANG"
        )
        .get();
      const r = db
        .prepare('SELECT COUNT(*) AS totalReviews, COALESCE(AVG(SoSao), 0) AS avgRating FROM DANH_GIA')
        .get();
      const i = db.prepare('SELECT COUNT(*) AS totalInquiries FROM LIEN_HE').get();
      const s = db.prepare('SELECT COUNT(*) AS totalSubscribers FROM BAN_TIN').get();
      return {
        totalProducts: Number(p?.totalProducts || 0),
        totalViews: Number(p?.totalViews || 0),
        totalOrders: Number(o?.totalOrders || 0),
        totalSold: Number(p?.totalSold || 0),
        totalRevenue: Number(o?.totalRevenue || 0),
        totalReviews: Number(r?.totalReviews || 0),
        totalInquiries: Number(i?.totalInquiries || 0),
        totalSubscribers: Number(s?.totalSubscribers || 0),
        avgRating: r?.totalReviews ? Math.round(Number(r.avgRating) * 10) / 10 : 0,
      };
    },
  },

  Mutation: {
    signup: (_, { name, email, password }) => {
      const trimmedName = (name || '').trim();
      const normalizedEmail = (email || '').trim().toLowerCase();
      if (!trimmedName || !normalizedEmail || !password) {
        throw new GraphQLError('Vui lòng điền đầy đủ họ tên, email và mật khẩu');
      }
      if (!EMAIL_RE.test(normalizedEmail)) {
        throw new GraphQLError('Địa chỉ email không hợp lệ');
      }
      if (password.length < 6) {
        throw new GraphQLError('Mật khẩu phải có ít nhất 6 ký tự');
      }
      const existing = db
        .prepare('SELECT ID FROM NGUOI_DUNG WHERE LOWER(HoTen) = LOWER(?) OR LOWER(Email) = LOWER(?)')
        .get(trimmedName, normalizedEmail);
      if (existing) {
        throw new GraphQLError('Tên hoặc Email đã được sử dụng');
      }
      db.prepare(
        'INSERT INTO NGUOI_DUNG (HoTen, Email, MatKhau, CapDo) VALUES (?, ?, ?, ?)'
      ).run(trimmedName, normalizedEmail, hashPassword(password), ROLES.CUSTOMER);
      return 'Đăng ký thành công!';
    },

    signin: (_, { tt, password }) => {
      const identifier = (tt || '').trim();
      const user = db
        .prepare(
          `SELECT ID AS id, HoTen AS name, Email AS email, MatKhau AS password, CapDo AS rank
           FROM NGUOI_DUNG WHERE LOWER(HoTen) = LOWER(?) OR LOWER(Email) = LOWER(?)`
        )
        .get(identifier, identifier);
      if (!user || !verifyPassword(password || '', user.password)) {
        throw new GraphQLError('Sai thông tin đăng nhập');
      }
      return genToken(user);
    },

    signout: (_, __, ctx) => {
      if (!ctx.token) throw new GraphQLError('Chưa đăng nhập');
      blacklist.add(ctx.token);
      return true;
    },

    updateProfile: (_, { name, phone, address, currentPassword, newPassword }, ctx) => {
      const currentUser = requireAuth(ctx);
      const trimmedName = (name || '').trim();
      if (!trimmedName) throw new GraphQLError('Tên hiển thị không được để trống');
      const dup = db
        .prepare('SELECT ID FROM NGUOI_DUNG WHERE LOWER(HoTen) = LOWER(?) AND ID <> ?')
        .get(trimmedName, currentUser.id);
      if (dup) throw new GraphQLError('Tên hiển thị này đã được sử dụng');

      const nextPhone = phone !== undefined && phone !== null ? phone.trim() : currentUser.phone || '';
      const nextAddress = address !== undefined && address !== null ? address.trim() : currentUser.address || '';

      if (newPassword) {
        if (newPassword.length < 6) throw new GraphQLError('Mật khẩu mới phải có ít nhất 6 ký tự');
        const row = db.prepare('SELECT MatKhau AS password FROM NGUOI_DUNG WHERE ID = ?').get(currentUser.id);
        if (!currentPassword || !verifyPassword(currentPassword, row?.password)) {
          throw new GraphQLError('Mật khẩu hiện tại không đúng');
        }
      }

      runInTransaction(() => {
        if (newPassword) {
          db.prepare('UPDATE NGUOI_DUNG SET HoTen = ?, SoDienThoai = ?, DiaChi = ?, MatKhau = ? WHERE ID = ?').run(
            trimmedName,
            nextPhone,
            nextAddress,
            hashPassword(newPassword),
            currentUser.id
          );
        } else {
          db.prepare('UPDATE NGUOI_DUNG SET HoTen = ?, SoDienThoai = ?, DiaChi = ? WHERE ID = ?').run(
            trimmedName,
            nextPhone,
            nextAddress,
            currentUser.id
          );
        }

        if (trimmedName !== currentUser.name) {
          db.prepare('UPDATE DANH_GIA SET NguoiDanhGia = ? WHERE NguoiDanhGia = ?').run(
            trimmedName,
            currentUser.name
          );
        }
      });

      const updated = db
        .prepare(`${USER_SELECT} WHERE ID = ?`)
        .get(currentUser.id);
      return formatUser(updated);
    },

    topUpWallet: (_, { amount, method, bankName, accountNumber }, ctx) => {
      const currentUser = requireAuth(ctx);
      const numAmount = Math.round(Number(amount || 0));
      if (!Number.isFinite(numAmount) || numAmount < 10000) {
        throw new GraphQLError('Số tiền nạp tối thiểu là 10.000 ₫');
      }
      if (numAmount > 500000000) {
        throw new GraphQLError('Số tiền nạp mỗi lần tối đa 500.000.000 ₫');
      }
      const safeMethod = (method || 'Ngân hàng nội địa').trim();
      const safeBank = (bankName || '').trim();
      const cleanAcc = (accountNumber || '').replace(/\s+/g, '').trim();
      const maskedAcc = cleanAcc.length >= 4 ? `****${cleanAcc.slice(-4)}` : cleanAcc;
      const sourceLabel = [safeBank || safeMethod, maskedAcc ? `TK ${maskedAcc}` : '']
        .filter(Boolean)
        .join(' - ');
      const description = `Nạp tiền vào ví (${sourceLabel || 'Mô phỏng nhanh'})`;
      const createdAt = new Date().toISOString();

      const updatedRow = runInTransaction(() => {
        db.prepare('UPDATE NGUOI_DUNG SET SoDu = SoDu + ? WHERE ID = ?').run(numAmount, currentUser.id);
        const row = db.prepare(`${USER_SELECT} WHERE ID = ?`).get(currentUser.id);
        const balanceAfter = Number(row?.balance || 0);
        db.prepare(
          `INSERT INTO LICH_SU_VI (NguoiDungID, Loai, SoTien, SoDuSau, MoTa, PhuongThuc, NgayTao)
           VALUES (?, 'Nạp tiền', ?, ?, ?, ?, ?)`
        ).run(currentUser.id, numAmount, balanceAfter, description, safeBank || safeMethod, createdAt);
        return row;
      });

      return formatUser(updatedRow);
    },

    bootstrapAdmin: (_, __, ctx) => {
      const currentUser = requireAuth(ctx);
      db.prepare('UPDATE NGUOI_DUNG SET CapDo = ? WHERE ID = ?').run(ROLES.ADMIN, currentUser.id);
      const updated = db
        .prepare(`${USER_SELECT} WHERE ID = ?`)
        .get(currentUser.id);
      return formatUser(updated);
    },

    adminCreateUser: (_, { name, email, password, rank, phone, address }, ctx) => {
      requireMinRank(ctx, ROLES.ADMIN, 'tạo tài khoản người dùng');
      const trimmedName = (name || '').trim();
      const normalizedEmail = (email || '').trim().toLowerCase();
      if (!trimmedName || !normalizedEmail || !password) {
        throw new GraphQLError('Vui lòng điền đầy đủ họ tên, email và mật khẩu');
      }
      if (!EMAIL_RE.test(normalizedEmail)) {
        throw new GraphQLError('Địa chỉ email không hợp lệ');
      }
      if (password.length < 6) {
        throw new GraphQLError('Mật khẩu phải có ít nhất 6 ký tự');
      }
      if (![ROLES.CUSTOMER, ROLES.STAFF, ROLES.ADMIN].includes(rank)) {
        throw new GraphQLError('Cấp độ phân quyền không hợp lệ (0, 1, 2)');
      }
      const existing = db
        .prepare('SELECT ID FROM NGUOI_DUNG WHERE LOWER(HoTen) = LOWER(?) OR LOWER(Email) = LOWER(?)')
        .get(trimmedName, normalizedEmail);
      if (existing) {
        throw new GraphQLError('Tên hoặc Email đã được sử dụng');
      }
      const res = db
        .prepare(
          'INSERT INTO NGUOI_DUNG (HoTen, Email, MatKhau, CapDo, SoDienThoai, DiaChi) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .run(
          trimmedName,
          normalizedEmail,
          hashPassword(password),
          rank,
          (phone || '').trim(),
          (address || '').trim()
        );
      const created = db
        .prepare(`${USER_SELECT} WHERE ID = ?`)
        .get(Number(res.lastInsertRowid));
      return formatUser(created);
    },

    adminUpdateUser: (_, { id, name, email, rank, phone, address, newPassword }, ctx) => {
      const currentUser = requireMinRank(ctx, ROLES.ADMIN, 'cập nhật tài khoản người dùng');
      const target = db
        .prepare(`${USER_SELECT} WHERE ID = ?`)
        .get(id);
      if (!target) {
        throw new GraphQLError('Không tìm thấy người dùng');
      }
      const trimmedName = (name || '').trim();
      const normalizedEmail = (email || '').trim().toLowerCase();
      if (!trimmedName) {
        throw new GraphQLError('Tên hiển thị không được để trống');
      }
      if (!EMAIL_RE.test(normalizedEmail)) {
        throw new GraphQLError('Địa chỉ email không hợp lệ');
      }
      if (![ROLES.CUSTOMER, ROLES.STAFF, ROLES.ADMIN].includes(rank)) {
        throw new GraphQLError('Cấp độ phân quyền không hợp lệ (0, 1, 2)');
      }
      if (newPassword !== undefined && newPassword !== null && newPassword !== '' && newPassword.length < 6) {
        throw new GraphQLError('Mật khẩu mới phải có ít nhất 6 ký tự');
      }
      const dup = db
        .prepare('SELECT ID FROM NGUOI_DUNG WHERE (LOWER(HoTen) = LOWER(?) OR LOWER(Email) = LOWER(?)) AND ID <> ?')
        .get(trimmedName, normalizedEmail, id);
      if (dup) {
        throw new GraphQLError('Tên hoặc Email đã được sử dụng');
      }
      if (id === currentUser.id && rank < ROLES.ADMIN) {
        throw new GraphQLError('Bạn không thể tự hạ quyền Admin của chính mình');
      }
      if (Number(target.rank) === ROLES.ADMIN && rank < ROLES.ADMIN) {
        const adminCount = db
          .prepare('SELECT COUNT(*) AS c FROM NGUOI_DUNG WHERE CapDo = ?')
          .get(ROLES.ADMIN).c;
        if (Number(adminCount) <= 1) {
          throw new GraphQLError('Không thể hạ quyền Admin cuối cùng của hệ thống');
        }
      }

      const nextPhone = phone !== undefined && phone !== null ? phone.trim() : target.phone || '';
      const nextAddress = address !== undefined && address !== null ? address.trim() : target.address || '';

      runInTransaction(() => {
        if (newPassword) {
          db.prepare(
            'UPDATE NGUOI_DUNG SET HoTen = ?, Email = ?, CapDo = ?, SoDienThoai = ?, DiaChi = ?, MatKhau = ? WHERE ID = ?'
          ).run(trimmedName, normalizedEmail, rank, nextPhone, nextAddress, hashPassword(newPassword), id);
        } else {
          db.prepare(
            'UPDATE NGUOI_DUNG SET HoTen = ?, Email = ?, CapDo = ?, SoDienThoai = ?, DiaChi = ? WHERE ID = ?'
          ).run(trimmedName, normalizedEmail, rank, nextPhone, nextAddress, id);
        }

        if (trimmedName !== target.name) {
          db.prepare('UPDATE DANH_GIA SET NguoiDanhGia = ? WHERE NguoiDanhGia = ?').run(
            trimmedName,
            target.name
          );
        }
      });

      const updated = db
        .prepare(`${USER_SELECT} WHERE ID = ?`)
        .get(id);
      return formatUser(updated);
    },

    setUserRank: (_, { identify, rank }, ctx) => {
      const currentUser = requireMinRank(ctx, ROLES.ADMIN, 'phân quyền người dùng');
      if (![ROLES.CUSTOMER, ROLES.STAFF, ROLES.ADMIN].includes(rank)) {
        throw new GraphQLError('Cấp độ phân quyền không hợp lệ (0, 1, 2)');
      }
      const target = db
        .prepare('SELECT ID AS id, CapDo AS rank FROM NGUOI_DUNG WHERE LOWER(HoTen) = LOWER(?) OR LOWER(Email) = LOWER(?)')
        .get(identify.name ? identify.name.trim() : null, identify.email ? identify.email.trim() : null);
      if (!target) throw new GraphQLError('Không tìm thấy người dùng');
      if (target.id === currentUser.id && rank < ROLES.ADMIN) {
        throw new GraphQLError('Bạn không thể tự hạ quyền Admin của chính mình');
      }
      if (Number(target.rank) === ROLES.ADMIN && rank < ROLES.ADMIN) {
        const adminCount = db
          .prepare('SELECT COUNT(*) AS c FROM NGUOI_DUNG WHERE CapDo = ?')
          .get(ROLES.ADMIN).c;
        if (Number(adminCount) <= 1) {
          throw new GraphQLError('Không thể hạ quyền Admin cuối cùng của hệ thống');
        }
      }
      return db.prepare('UPDATE NGUOI_DUNG SET CapDo = ? WHERE ID = ?').run(rank, target.id).changes > 0;
    },

    deleteUser: (_, { id }, ctx) => {
      const currentUser = requireMinRank(ctx, ROLES.ADMIN, 'xóa người dùng');
      const target = db
        .prepare('SELECT ID AS id, CapDo AS rank FROM NGUOI_DUNG WHERE ID = ?')
        .get(id);
      if (!target) {
        throw new GraphQLError('Không tìm thấy người dùng');
      }
      if (id === currentUser.id) {
        throw new GraphQLError('Không thể tự xóa tài khoản của chính mình');
      }
      if (Number(target.rank) === ROLES.ADMIN) {
        const adminCount = db
          .prepare('SELECT COUNT(*) AS c FROM NGUOI_DUNG WHERE CapDo = ?')
          .get(ROLES.ADMIN).c;
        if (Number(adminCount) <= 1) {
          throw new GraphQLError('Không thể xóa Admin cuối cùng của hệ thống');
        }
      }
      return db.prepare('DELETE FROM NGUOI_DUNG WHERE ID = ?').run(id).changes > 0;
    },

    addProduct: (_, { name, image, description, category, brand, price, stock, specs, colors, featured }, ctx) => {
      requireMinRank(ctx, ROLES.STAFF, 'thêm sản phẩm');
      if (!name?.trim()) throw new GraphQLError('Tên sản phẩm không được để trống');
      const createdAt = new Date().toISOString();
      const res = db
        .prepare(
          `INSERT INTO SAN_PHAM
           (TenSP, HinhAnh, MoTa, NgayDang, DanhMuc, ThuongHieu, GiaBan, SoLuongTon, ThongSo, MauSac, NoiBat)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          name.trim(),
          toBuffer(image),
          description || '',
          createdAt,
          (category || 'Khác').trim(),
          (brand || '').trim(),
          Math.max(0, Number(price || 0)),
          Math.max(0, Number(stock ?? 20)),
          (specs || '').trim(),
          (colors || 'Đen, Bạc').trim(),
          featured ? 1 : 0
        );
      return formatProduct(db.prepare(`${PRODUCT_SELECT} WHERE ID = ?`).get(Number(res.lastInsertRowid)));
    },

    editProduct: (_, { id, name, image, description, category, brand, price, stock, specs, colors, featured }, ctx) => {
      requireMinRank(ctx, ROLES.STAFF, 'chỉnh sửa sản phẩm');
      if (!name?.trim()) throw new GraphQLError('Tên sản phẩm không được để trống');
      const numId = Number(id);
      const existing = db.prepare(`${PRODUCT_SELECT} WHERE ID = ?`).get(numId);
      if (!existing) throw new GraphQLError('Không tìm thấy sản phẩm');

      const nextCat = category !== undefined && category !== null ? category.trim() : existing.category;
      const nextBrand = brand !== undefined && brand !== null ? brand.trim() : existing.brand;
      const nextPrice = price !== undefined && price !== null ? Math.max(0, Number(price)) : existing.price;
      const nextStock = stock !== undefined && stock !== null ? Math.max(0, Number(stock)) : existing.stock;
      const nextSpecs = specs !== undefined && specs !== null ? specs.trim() : existing.specs;
      const nextColors = colors !== undefined && colors !== null ? colors.trim() : existing.colors || 'Đen, Bạc';
      const nextFeatured = featured !== undefined && featured !== null ? (featured ? 1 : 0) : existing.featured;

      if (image !== undefined && image !== null) {
        db.prepare(
          `UPDATE SAN_PHAM
           SET TenSP = ?, HinhAnh = ?, MoTa = ?, DanhMuc = ?, ThuongHieu = ?, GiaBan = ?,
               SoLuongTon = ?, ThongSo = ?, MauSac = ?, NoiBat = ?
           WHERE ID = ?`
        ).run(name.trim(), toBuffer(image), description || '', nextCat, nextBrand, nextPrice, nextStock, nextSpecs, nextColors, nextFeatured, numId);
      } else {
        db.prepare(
          `UPDATE SAN_PHAM
           SET TenSP = ?, MoTa = ?, DanhMuc = ?, ThuongHieu = ?, GiaBan = ?,
               SoLuongTon = ?, ThongSo = ?, MauSac = ?, NoiBat = ?
           WHERE ID = ?`
        ).run(name.trim(), description || '', nextCat, nextBrand, nextPrice, nextStock, nextSpecs, nextColors, nextFeatured, numId);
      }
      return formatProduct(db.prepare(`${PRODUCT_SELECT} WHERE ID = ?`).get(numId));
    },

    delProduct: (_, { id }, ctx) => {
      requireMinRank(ctx, ROLES.ADMIN, 'xóa sản phẩm');
      db.prepare('DELETE FROM DANH_GIA WHERE SanPhamID = ?').run(Number(id));
      return db.prepare('DELETE FROM SAN_PHAM WHERE ID = ?').run(Number(id)).changes > 0;
    },

    recordProductView: (_, { id }) => {
      const numId = Number(id);
      db.prepare('UPDATE SAN_PHAM SET LuotXem = LuotXem + 1 WHERE ID = ?').run(numId);
      const row = db.prepare('SELECT LuotXem AS views FROM SAN_PHAM WHERE ID = ?').get(numId);
      return Number(row?.views || 0);
    },

    createOrder: (_, { customerName, email, phone, address, paymentMethod, couponCode, note, items }, ctx) => {
      const currentUser = requireAuth(ctx);
      const trimmedName = (customerName || '').trim();
      const normalizedEmail = (email || '').trim().toLowerCase();
      const trimmedPhone = (phone || '').trim();
      const trimmedAddress = (address || '').trim();

      if (!trimmedName || !EMAIL_RE.test(normalizedEmail) || !trimmedPhone || !trimmedAddress) {
        throw new GraphQLError('Vui lòng nhập đầy đủ họ tên, email hợp lệ, số điện thoại và địa chỉ giao hàng');
      }
      if (!Array.isArray(items) || items.length === 0) {
        throw new GraphQLError('Giỏ hàng đang trống');
      }

      const normalizedInputs = [];
      const requestedQtyByProduct = new Map();

      for (const reqItem of items) {
        const pid = Number(reqItem.productId);
        if (!Number.isInteger(pid) || pid < 1) {
          throw new GraphQLError('Mã sản phẩm không hợp lệ');
        }
        const qty = Number(reqItem.quantity);
        if (!Number.isInteger(qty) || qty < 1) {
          throw new GraphQLError('Số lượng sản phẩm phải là số nguyên dương');
        }
        normalizedInputs.push({
          productId: pid,
          quantity: qty,
          color: (reqItem.color || '').trim(),
        });
        requestedQtyByProduct.set(pid, (requestedQtyByProduct.get(pid) || 0) + qty);
      }

      const code = (couponCode || '').trim().toUpperCase();
      if (code && !['GIAM10', 'TECH500K', 'FREESHIP'].includes(code)) {
        throw new GraphQLError('Mã giảm giá không hợp lệ');
      }

      const orderId = runInTransaction(() => {
        const productMap = new Map();
        const getProdStmt = db.prepare('SELECT ID, TenSP, GiaBan, SoLuongTon FROM SAN_PHAM WHERE ID = ?');

        for (const [pid, totalQty] of requestedQtyByProduct.entries()) {
          const prod = getProdStmt.get(pid);
          if (!prod) throw new GraphQLError(`Sản phẩm #${pid} không tồn tại`);
          if (Number(prod.SoLuongTon) < totalQty) {
            throw new GraphQLError(`Sản phẩm "${prod.TenSP}" chỉ còn ${prod.SoLuongTon} sản phẩm trong kho`);
          }
          productMap.set(pid, prod);
        }

        const resolvedItems = [];
        let subtotal = 0;

        for (const reqItem of normalizedInputs) {
          const prod = productMap.get(reqItem.productId);
          const lineTotal = Number(prod.GiaBan) * reqItem.quantity;
          subtotal += lineTotal;
          resolvedItems.push({
            productId: reqItem.productId,
            productName: prod.TenSP,
            color: reqItem.color,
            unitPrice: Number(prod.GiaBan),
            quantity: reqItem.quantity,
            lineTotal,
          });
        }

        let discountAmount = 0;
        let shippingFee = subtotal >= FREE_SHIP_THRESHOLD ? 0 : SHIPPING_FEE;

        if (code === 'GIAM10') {
          discountAmount = Math.min(2000000, Math.round(subtotal * 0.1));
        } else if (code === 'TECH500K') {
          if (subtotal < 10000000) {
            throw new GraphQLError('Mã giảm giá TECH500K chỉ áp dụng cho đơn hàng từ 10.000.000đ');
          }
          discountAmount = 500000;
        } else if (code === 'FREESHIP') {
          shippingFee = 0;
        }

        const totalAmount = Math.max(0, subtotal - discountAmount + shippingFee);
        const safePaymentMethod = (paymentMethod || 'COD').trim();
        const createdAt = new Date().toISOString();

        const checkOrderCode = db.prepare('SELECT 1 FROM DON_HANG WHERE MaDon = ?');
        const year = new Date().getFullYear();
        let orderCode = '';
        for (let attempt = 0; attempt < 20; attempt += 1) {
          const candidate = `DH-${year}-${String(Math.floor(1000 + Math.random() * 9000))}`;
          if (!checkOrderCode.get(candidate)) {
            orderCode = candidate;
            break;
          }
        }
        if (!orderCode) {
          orderCode = `DH-${year}-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
        }

        if (isWalletPayment(safePaymentMethod) && totalAmount > 0) {
          const userWallet = db.prepare('SELECT SoDu FROM NGUOI_DUNG WHERE ID = ?').get(currentUser.id);
          const currentBalance = Number(userWallet?.SoDu || 0);
          if (currentBalance < totalAmount) {
            throw new GraphQLError(
              `Số dư ví TechShop không đủ (hiện có ${formatVnd(currentBalance)}, cần ${formatVnd(totalAmount)}). Vui lòng nạp thêm tiền vào ví.`
            );
          }
          const nextBalance = currentBalance - totalAmount;
          db.prepare('UPDATE NGUOI_DUNG SET SoDu = ? WHERE ID = ?').run(nextBalance, currentUser.id);
          db.prepare(
            `INSERT INTO LICH_SU_VI (NguoiDungID, Loai, SoTien, SoDuSau, MoTa, PhuongThuc, NgayTao)
             VALUES (?, 'Thanh toán đơn hàng', ?, ?, ?, ?, ?)`
          ).run(
            currentUser.id,
            -totalAmount,
            nextBalance,
            `Thanh toán đơn hàng ${orderCode}`,
            safePaymentMethod,
            createdAt
          );
        }

        const res = db
          .prepare(
            `INSERT INTO DON_HANG
             (MaDon, KhachHangID, HoTen, Email, SoDienThoai, DiaChi, PhuongThucTT, MaGiamGia, GiamGia, PhiVanChuyen, TongTien, GhiChu, TrangThai, NgayTao)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Chờ xác nhận', ?)`
          )
          .run(
            orderCode,
            currentUser.id,
            trimmedName,
            normalizedEmail,
            trimmedPhone,
            trimmedAddress,
            safePaymentMethod,
            code,
            discountAmount,
            shippingFee,
            totalAmount,
            (note || '').trim(),
            createdAt
          );

        const newOrderId = Number(res.lastInsertRowid);
        const insItem = db.prepare(
          'INSERT INTO CHI_TIET_DON_HANG (DonHangID, SanPhamID, TenSP, MauSac, DonGia, SoLuong, ThanhTien) VALUES (?, ?, ?, ?, ?, ?, ?)'
        );
        const updStock = db.prepare(
          'UPDATE SAN_PHAM SET SoLuongTon = MAX(0, SoLuongTon - ?), DaBan = DaBan + ? WHERE ID = ?'
        );

        for (const it of resolvedItems) {
          insItem.run(newOrderId, it.productId, it.productName, it.color || '', it.unitPrice, it.quantity, it.lineTotal);
          updStock.run(it.quantity, it.quantity, it.productId);
        }

        return newOrderId;
      });

      return formatOrder(db.prepare(`${ORDER_SELECT} WHERE ID = ?`).get(orderId));
    },

    updateOrderStatus: (_, { id, status }, ctx) => {
      requireMinRank(ctx, ROLES.STAFF, 'cập nhật trạng thái đơn hàng');
      const allowedStatuses = ['Chờ xác nhận', 'Đang giao', 'Hoàn thành', 'Đã hủy'];
      if (!allowedStatuses.includes(status)) {
        throw new GraphQLError('Trạng thái đơn hàng không hợp lệ');
      }
      const numId = Number(id);

      return runInTransaction(() => {
        const existing = db
          .prepare('SELECT ID, MaDon, KhachHangID, PhuongThucTT, TongTien, TrangThai FROM DON_HANG WHERE ID = ?')
          .get(numId);
        if (!existing) throw new GraphQLError('Không tìm thấy đơn hàng');

        if (existing.TrangThai !== 'Đã hủy' && status === 'Đã hủy') {
          const items = getOrderItems(numId);
          const restoreStock = db.prepare(
            'UPDATE SAN_PHAM SET SoLuongTon = SoLuongTon + ?, DaBan = MAX(0, DaBan - ?) WHERE ID = ?'
          );
          for (const it of items) {
            restoreStock.run(it.quantity, it.quantity, Number(it.productId));
          }
          if (isWalletPayment(existing.PhuongThucTT) && existing.KhachHangID && Number(existing.TongTien) > 0) {
            const owner = db.prepare('SELECT SoDu FROM NGUOI_DUNG WHERE ID = ?').get(existing.KhachHangID);
            if (owner) {
              const refund = Number(existing.TongTien);
              const nextBalance = Number(owner.SoDu || 0) + refund;
              db.prepare('UPDATE NGUOI_DUNG SET SoDu = ? WHERE ID = ?').run(nextBalance, existing.KhachHangID);
              db.prepare(
                `INSERT INTO LICH_SU_VI (NguoiDungID, Loai, SoTien, SoDuSau, MoTa, PhuongThuc, NgayTao)
                 VALUES (?, 'Hoàn tiền', ?, ?, ?, ?, ?)`
              ).run(
                existing.KhachHangID,
                refund,
                nextBalance,
                `Hoàn tiền hủy đơn ${existing.MaDon}`,
                existing.PhuongThucTT,
                new Date().toISOString()
              );
            }
          }
        } else if (existing.TrangThai === 'Đã hủy' && status !== 'Đã hủy') {
          const items = getOrderItems(numId);
          const qtyByProd = new Map();
          for (const it of items) {
            const pid = Number(it.productId);
            qtyByProd.set(pid, (qtyByProd.get(pid) || 0) + Number(it.quantity));
          }
          const getProdStmt = db.prepare('SELECT ID, TenSP, SoLuongTon FROM SAN_PHAM WHERE ID = ?');
          for (const [pid, totalQty] of qtyByProd.entries()) {
            const prod = getProdStmt.get(pid);
            if (!prod) {
              throw new GraphQLError(`Sản phẩm #${pid} không còn tồn tại để khôi phục đơn hàng`);
            }
            if (Number(prod.SoLuongTon) < totalQty) {
              throw new GraphQLError(
                `Sản phẩm "${prod.TenSP}" chỉ còn ${prod.SoLuongTon} trong kho, không đủ để khôi phục đơn hàng`
              );
            }
          }
          if (isWalletPayment(existing.PhuongThucTT) && existing.KhachHangID && Number(existing.TongTien) > 0) {
            const owner = db.prepare('SELECT SoDu FROM NGUOI_DUNG WHERE ID = ?').get(existing.KhachHangID);
            const charge = Number(existing.TongTien);
            if (!owner || Number(owner.SoDu || 0) < charge) {
              throw new GraphQLError(
                `Số dư ví khách hàng không đủ (${formatVnd(owner?.SoDu || 0)}) để khôi phục đơn thanh toán bằng ví`
              );
            }
            const nextBalance = Number(owner.SoDu || 0) - charge;
            db.prepare('UPDATE NGUOI_DUNG SET SoDu = ? WHERE ID = ?').run(nextBalance, existing.KhachHangID);
            db.prepare(
              `INSERT INTO LICH_SU_VI (NguoiDungID, Loai, SoTien, SoDuSau, MoTa, PhuongThuc, NgayTao)
               VALUES (?, 'Thanh toán đơn hàng', ?, ?, ?, ?, ?)`
            ).run(
              existing.KhachHangID,
              -charge,
              nextBalance,
              `Khôi phục đơn hàng ${existing.MaDon}`,
              existing.PhuongThucTT,
              new Date().toISOString()
            );
          }
          const deductStock = db.prepare(
            'UPDATE SAN_PHAM SET SoLuongTon = MAX(0, SoLuongTon - ?), DaBan = DaBan + ? WHERE ID = ?'
          );
          for (const it of items) {
            deductStock.run(it.quantity, it.quantity, Number(it.productId));
          }
        }

        return db.prepare('UPDATE DON_HANG SET TrangThai = ? WHERE ID = ?').run(status, numId).changes > 0;
      });
    },

    cancelMyOrder: (_, { id }, ctx) => {
      const currentUser = requireAuth(ctx);
      const numId = Number(id);
      return runInTransaction(() => {
        const order = db
          .prepare('SELECT ID, MaDon, KhachHangID, Email, PhuongThucTT, TongTien, TrangThai FROM DON_HANG WHERE ID = ?')
          .get(numId);
        if (!order) throw new GraphQLError('Không tìm thấy đơn hàng');
        const isOwner =
          order.KhachHangID === currentUser.id ||
          (order.Email || '').toLowerCase() === currentUser.email.toLowerCase();
        if (!isOwner && currentUser.rank < ROLES.STAFF) {
          throw new GraphQLError('Bạn không có quyền hủy đơn hàng này');
        }
        if (order.TrangThai !== 'Chờ xác nhận') {
          throw new GraphQLError('Chỉ có thể hủy đơn khi đang ở trạng thái Chờ xác nhận');
        }
        const items = getOrderItems(numId);
        const restoreStock = db.prepare(
          'UPDATE SAN_PHAM SET SoLuongTon = SoLuongTon + ?, DaBan = MAX(0, DaBan - ?) WHERE ID = ?'
        );
        for (const it of items) {
          restoreStock.run(it.quantity, it.quantity, Number(it.productId));
        }
        if (isWalletPayment(order.PhuongThucTT) && order.KhachHangID && Number(order.TongTien) > 0) {
          const owner = db.prepare('SELECT SoDu FROM NGUOI_DUNG WHERE ID = ?').get(order.KhachHangID);
          if (owner) {
            const refund = Number(order.TongTien);
            const nextBalance = Number(owner.SoDu || 0) + refund;
            db.prepare('UPDATE NGUOI_DUNG SET SoDu = ? WHERE ID = ?').run(nextBalance, order.KhachHangID);
            db.prepare(
              `INSERT INTO LICH_SU_VI (NguoiDungID, Loai, SoTien, SoDuSau, MoTa, PhuongThuc, NgayTao)
               VALUES (?, 'Hoàn tiền', ?, ?, ?, ?, ?)`
            ).run(
              order.KhachHangID,
              refund,
              nextBalance,
              `Hoàn tiền hủy đơn ${order.MaDon}`,
              order.PhuongThucTT,
              new Date().toISOString()
            );
          }
        }
        return db.prepare("UPDATE DON_HANG SET TrangThai = 'Đã hủy' WHERE ID = ?").run(numId).changes > 0;
      });
    },

    delOrder: (_, { id }, ctx) => {
      requireMinRank(ctx, ROLES.ADMIN, 'xóa đơn hàng');
      db.prepare('DELETE FROM CHI_TIET_DON_HANG WHERE DonHangID = ?').run(Number(id));
      return db.prepare('DELETE FROM DON_HANG WHERE ID = ?').run(Number(id)).changes > 0;
    },

    addReview: (_, { productId, rating, comment }, ctx) => {
      const currentUser = requireAuth(ctx);
      const numProductId = Number(productId);
      if (!db.prepare('SELECT ID FROM SAN_PHAM WHERE ID = ?').get(numProductId)) {
        throw new GraphQLError('Sản phẩm không tồn tại');
      }
      const safeRating = Math.min(5, Math.max(1, Math.round(Number(rating) || 5)));
      const trimmedComment = (comment || '').trim();
      if (!trimmedComment) throw new GraphQLError('Vui lòng nhập nội dung đánh giá');
      const createdAt = new Date().toISOString();
      const res = db
        .prepare('INSERT INTO DANH_GIA (SanPhamID, NguoiDanhGia, SoSao, NoiDung, NgayTao) VALUES (?, ?, ?, ?, ?)')
        .run(numProductId, currentUser.name, safeRating, trimmedComment, createdAt);
      return {
        id: String(res.lastInsertRowid),
        productId: String(productId),
        authorName: currentUser.name,
        rating: safeRating,
        comment: trimmedComment,
        createdAt,
      };
    },

    delReview: (_, { id }, ctx) => {
      requireMinRank(ctx, ROLES.ADMIN, 'xóa đánh giá');
      return db.prepare('DELETE FROM DANH_GIA WHERE ID = ?').run(Number(id)).changes > 0;
    },

    submitInquiry: (_, { name, email, organization, type, message }) => {
      if (!name?.trim() || !EMAIL_RE.test((email || '').trim()) || !message?.trim()) {
        throw new GraphQLError('Vui lòng điền đầy đủ họ tên, email hợp lệ và nội dung');
      }
      const createdAt = new Date().toISOString();
      const res = db
        .prepare(
          `INSERT INTO LIEN_HE (HoTen, Email, ToChuc, LoaiLienHe, NoiDung, TrangThai, NgayTao)
           VALUES (?, ?, ?, ?, ?, 'Mới', ?)`
        )
        .run(
          name.trim(),
          email.trim().toLowerCase(),
          (organization || '').trim(),
          (type || 'Hỗ trợ đơn hàng & Bảo hành').trim(),
          message.trim(),
          createdAt
        );
      return {
        id: String(res.lastInsertRowid),
        name: name.trim(),
        email: email.trim().toLowerCase(),
        organization: (organization || '').trim(),
        type: (type || 'Hỗ trợ đơn hàng & Bảo hành').trim(),
        message: message.trim(),
        status: 'Mới',
        createdAt,
      };
    },

    updateInquiryStatus: (_, { id, status }, ctx) => {
      requireMinRank(ctx, ROLES.ADMIN, 'cập nhật trạng thái liên hệ');
      if (!['Mới', 'Đã liên hệ'].includes(status)) {
        throw new GraphQLError('Trạng thái liên hệ không hợp lệ');
      }
      return db.prepare('UPDATE LIEN_HE SET TrangThai = ? WHERE ID = ?').run(status, Number(id)).changes > 0;
    },

    delInquiry: (_, { id }, ctx) => {
      requireMinRank(ctx, ROLES.ADMIN, 'xóa liên hệ');
      return db.prepare('DELETE FROM LIEN_HE WHERE ID = ?').run(Number(id)).changes > 0;
    },

    subscribeNewsletter: (_, { email }) => {
      const trimmed = (email || '').trim().toLowerCase();
      if (!EMAIL_RE.test(trimmed)) throw new GraphQLError('Vui lòng nhập địa chỉ email hợp lệ');
      if (db.prepare('SELECT ID FROM BAN_TIN WHERE Email = ?').get(trimmed)) {
        return 'Email này đã đăng ký nhận mã giảm giá trước đó!';
      }
      db.prepare('INSERT INTO BAN_TIN (Email, NgayDangKy) VALUES (?, ?)').run(trimmed, new Date().toISOString());
      return 'Đăng ký nhận ưu đãi thành công! Dùng mã GIAM10 khi thanh toán.';
    },

    delSubscriber: (_, { id }, ctx) => {
      requireMinRank(ctx, ROLES.ADMIN, 'xóa email bản tin');
      return db.prepare('DELETE FROM BAN_TIN WHERE ID = ?').run(Number(id)).changes > 0;
    },
  },
};

const server = new ApolloServer({ typeDefs, resolvers });
const { url } = await startStandaloneServer(server, {
  listen: { port: PORT },
  context: async ({ req }) => {
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
    if (!token || blacklist.has(token)) return {};
    try {
      const { id } = jwt.verify(token, SECRET);
      const row = db
        .prepare(`${USER_SELECT} WHERE ID = ?`)
        .get(Number(id));
      const user = formatUser(row);
      if (!user) return {};
      return { user, userId: user.id, token };
    } catch {
      return {};
    }
  },
});

console.log(`TechShop GraphQL Server chạy tại: ${url}`);
console.log(`CSDL SQLite: ${DB_FILE}`);
