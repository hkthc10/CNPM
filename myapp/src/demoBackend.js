import { ORDER_STATUSES, ROLES, getRoleLabel } from './utils/roles.js';

const USERS_KEY = 'techshop_demo_users_v1';
const PRODUCTS_KEY = 'techshop_demo_products_v1';
const ORDERS_KEY = 'techshop_demo_orders_v1';
const REVIEWS_KEY = 'techshop_demo_reviews_v1';
const INQUIRIES_KEY = 'techshop_demo_inquiries_v1';
const SUBSCRIBERS_KEY = 'techshop_demo_subscribers_v1';
const WALLET_TX_KEY = 'techshop_demo_wallet_tx_v1';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_RANKS = [ROLES.CUSTOMER, ROLES.STAFF, ROLES.ADMIN];
const VALID_INQUIRY_STATUSES = ['Mới', 'Đã liên hệ'];

function makeSvg(title, subtitle, c1, c2) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs>
    <rect width="800" height="600" fill="url(#g)"/>
    <text x="50%" y="46%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-size="38" font-weight="700">${title}</text>
    <text x="50%" y="57%" dominant-baseline="middle" text-anchor="middle" fill="#e2e8f0" font-family="system-ui,sans-serif" font-size="22">${subtitle}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const now = Date.now();
const DEFAULT_USERS = [
  { id: 1, name: 'Quản trị viên', email: 'admin@techshop.vn', password: '123456', rank: ROLES.ADMIN, phone: '', address: '', balance: 50000000 },
  { id: 2, name: 'Nhân viên bán hàng', email: 'staff@techshop.vn', password: '123456', rank: ROLES.STAFF, phone: '', address: '', balance: 10000000 },
  { id: 3, name: 'Nguyễn Minh Anh', email: 'khach@techshop.vn', password: '123456', rank: ROLES.CUSTOMER, phone: '0987654321', address: 'Số 15 Nghiêm Xuân Yêm, Hoàng Mai, Hà Nội', balance: 20000000 },
  { id: 4, name: 'Quản trị viên 2', email: 'admin2@techshop.vn', password: '123456', rank: ROLES.ADMIN, phone: '', address: '', balance: 50000000 },
  { id: 5, name: 'Nhân viên kho & đơn', email: 'staff2@techshop.vn', password: '123456', rank: ROLES.STAFF, phone: '', address: '', balance: 10000000 },
  { id: 6, name: 'Trần Minh Quân', email: 'khach2@techshop.vn', password: '123456', rank: ROLES.CUSTOMER, phone: '0901234567', address: '88 Giải Phóng, Hai Bà Trưng, Hà Nội', balance: 5000000 },
];

const DEFAULT_PRODUCTS = [
  {
    id: '1', name: 'MacBook Air M3 13 inch 16GB/512GB', category: 'Laptop', brand: 'Apple',
    price: 29990000, stock: 15, soldCount: 28, featured: true, views: 315,
    colors: 'Xám không gian, Bạc, Xanh đêm',
    description: 'Thiết kế nhôm nguyên khối siêu mỏng nhẹ chỉ 1.24 kg, chip Apple M3 mượt mà cho học tập, lập trình và sáng tạo nội dung. Bảo hành chính hãng 12 tháng.',
    specs: 'Màn hình: 13.6 inch Liquid Retina\nCPU: Apple M3 8 nhân\nRAM / SSD: 16GB / 512GB\nPin: Lên đến 18 giờ\nBảo hành: 12 tháng chính hãng',
    image: makeSvg('MacBook Air M3', 'Apple • Laptop', '#1d4ed8', '#0f172a'),
    createdAt: new Date(now).toISOString(),
  },
  {
    id: '2', name: 'iPhone 16 Pro 256GB Titan Tự Nhiên', category: 'Điện thoại', brand: 'Apple',
    price: 28990000, stock: 22, soldCount: 35, featured: true, views: 290,
    colors: 'Titan Tự Nhiên, Titan Đen, Titan Trắng',
    description: 'Khung viền Titan bền nhẹ, chip A18 Pro hiệu năng đỉnh cao cùng cụm camera 48MP quay video 4K 120fps. Giao nhanh toàn quốc.',
    specs: 'Màn hình: 6.3 inch Super Retina XDR 120Hz\nChip: Apple A18 Pro\nCamera: 48MP Fusion + Tele 5x\nBộ nhớ: 256GB\nBảo hành: 12 tháng VN/A',
    image: makeSvg('iPhone 16 Pro', 'Apple • Điện thoại', '#334155', '#0f172a'),
    createdAt: new Date(now - 86400000).toISOString(),
  },
  {
    id: '3', name: 'Sony WH-1000XM5 Wireless ANC', category: 'Tai nghe', brand: 'Sony',
    price: 7490000, stock: 18, soldCount: 42, featured: false, views: 240,
    colors: 'Đen nhám, Bạc, Xanh Navy',
    description: 'Tai nghe chụp tai chống ồn chủ động hàng đầu với 8 micro, chất âm Hi-Res và thời lượng pin 30 giờ, tặng kèm hộp đựng chống sốc.',
    specs: 'Chống ồn: ANC 8 micro\nKết nối: Bluetooth 5.2 đa điểm\nPin: 30 giờ (sạc nhanh 3 phút dùng 3 giờ)\nTrọng lượng: 250g',
    image: makeSvg('Sony WH-1000XM5', 'Sony • Tai nghe', '#0369a1', '#1e293b'),
    createdAt: new Date(now - 2 * 86400000).toISOString(),
  },
  {
    id: '4', name: 'Dell UltraSharp U2723QE 27 inch 4K', category: 'Màn hình', brand: 'Dell',
    price: 13490000, stock: 12, soldCount: 19, featured: false, views: 185,
    colors: 'Đen, Bạc',
    description: 'Tấm nền IPS Black độ tương phản 2000:1, độ phủ màu 98% DCI-P3, tích hợp Hub USB-C sạc ngược 90W cho laptop.',
    specs: 'Kích thước: 27 inch IPS Black\nĐộ phân giải: 4K UHD (3840x2160)\nMàu sắc: 98% DCI-P3, 100% sRGB\nCổng: USB-C 90W, HDMI, DP, LAN',
    image: makeSvg('Dell U2723QE 4K', 'Dell • Màn hình', '#0f766e', '#0f172a'),
    createdAt: new Date(now - 3 * 86400000).toISOString(),
  },
  {
    id: '5', name: 'Logitech MX Master 3S Silent', category: 'Phụ kiện', brand: 'Logitech',
    price: 2390000, stock: 35, soldCount: 64, featured: false, views: 210,
    colors: 'Đen Graphite, Xám nhạt, Trắng',
    description: 'Chuột công thái học êm ái với con lăn MagSpeed siêu nhanh, cảm biến 8000 DPI hoạt động trên mặt kính.',
    specs: 'Cảm biến: Darkfield 8000 DPI\nKết nối: Bluetooth + Logi Bolt (3 thiết bị)\nPin: Lên đến 70 ngày (USB-C)\nPhím bấm: Quiet Clicks giảm 90% tiếng ồn',
    image: makeSvg('MX Master 3S', 'Logitech • Phụ kiện', '#4338ca', '#1e1b4b'),
    createdAt: new Date(now - 4 * 86400000).toISOString(),
  },
  {
    id: '6', name: 'Garmin Forerunner 265 AMOLED', category: 'Thiết bị đeo', brand: 'Garmin',
    price: 11290000, stock: 14, soldCount: 16, featured: false, views: 152,
    colors: 'Đen, Xanh dương, Cam',
    description: 'Đồng hồ GPS chạy bộ màn hình AMOLED sắc nét, phân tích mức độ sẵn sàng tập luyện và đo nhịp tim liên tục.',
    specs: 'Màn hình: 1.3 inch AMOLED\nGPS: Đa băng tần SatIQ\nKháng nước: 5ATM\nPin: Lên đến 13 ngày',
    image: makeSvg('Forerunner 265', 'Garmin • Thiết bị đeo', '#b45309', '#1c1917'),
    createdAt: new Date(now - 5 * 86400000).toISOString(),
  },
  {
    id: '7', name: 'iPad Air M2 11 inch Wi-Fi 128GB', category: 'Máy tính bảng', brand: 'Apple',
    price: 16490000, stock: 20, soldCount: 23, featured: false, views: 176,
    colors: 'Xám không gian, Xanh dương, Tím, Vàng',
    description: 'Hiệu năng mạnh mẽ với chip Apple M2, màn hình Liquid Retina sắc nét, hỗ trợ Apple Pencil Pro cho ghi chú và học tập.',
    specs: 'Màn hình: 11 inch Liquid Retina\nChip: Apple M2\nBộ nhớ: 128GB\nKết nối: Wi-Fi 6E, USB-C',
    image: makeSvg('iPad Air M2 11"', 'Apple • Máy tính bảng', '#7c3aed', '#1e1b4b'),
    createdAt: new Date(now - 6 * 86400000).toISOString(),
  },
  {
    id: '8', name: 'Bàn phím cơ Keychron K2 Pro Wireless', category: 'Phụ kiện', brand: 'Keychron',
    price: 2590000, stock: 26, soldCount: 49, featured: false, views: 198,
    colors: 'Đen Graphite, Xám nhạt, Trắng',
    description: 'Bàn phím cơ layout 75% hỗ trợ QMK/VIA, keycap PBT Double-shot, hot-swap và kết nối không dây Bluetooth cho macOS & Windows.',
    specs: 'Layout: 75% (84 phím)\nSwitch: Keychron K Pro Red/Brown (Hot-swap)\nKết nối: Bluetooth 5.1 + USB-C\nPin: 4000mAh',
    image: makeSvg('Keychron K2 Pro', 'Keychron • Phụ kiện', '#be123c', '#1f2937'),
    createdAt: new Date(now - 7 * 86400000).toISOString(),
  },
];

const DEFAULT_ORDERS = [
  {
    id: '1', orderCode: 'DH-2026-001', userId: 3, customerName: 'Nguyễn Minh Anh',
    email: 'khach@techshop.vn', phone: '0987654321', address: 'Số 15 Nghiêm Xuân Yêm, Hoàng Mai, Hà Nội',
    paymentMethod: 'Chuyển khoản ngân hàng (QR)', couponCode: '', discountAmount: 0, shippingFee: 0,
    totalAmount: 32380000, note: 'Giao giờ hành chính', status: 'Hoàn thành',
    createdAt: new Date(now - 2 * 86400000).toISOString(),
    items: [
      { id: '1', productId: '1', productName: 'MacBook Air M3 13 inch 16GB/512GB', color: 'Xám không gian', unitPrice: 29990000, quantity: 1, lineTotal: 29990000 },
      { id: '2', productId: '5', productName: 'Logitech MX Master 3S Silent', color: 'Đen Graphite', unitPrice: 2390000, quantity: 1, lineTotal: 2390000 },
    ],
  },
  {
    id: '2', orderCode: 'DH-2026-002', userId: null, customerName: 'Trần Hoàng Nam',
    email: 'nam.tran@gmail.com', phone: '0912345678', address: '120 Nguyễn Trãi, Thanh Xuân, Hà Nội',
    paymentMethod: 'COD (Thanh toán khi nhận hàng)', couponCode: 'GIAM10', discountAmount: 749000, shippingFee: 0,
    totalAmount: 6741000, note: 'Gọi trước khi giao 15 phút', status: 'Chờ xác nhận',
    createdAt: new Date(now - 43200000).toISOString(),
    items: [
      { id: '3', productId: '3', productName: 'Sony WH-1000XM5 Wireless ANC', color: 'Đen nhám', unitPrice: 7490000, quantity: 1, lineTotal: 7490000 },
    ],
  },
];

const DEFAULT_REVIEWS = [
  { id: '1', productId: '1', authorName: 'Nguyễn Minh Anh', rating: 5, comment: 'Đóng gói cẩn thận, giao hàng nhanh đúng hẹn, sản phẩm chính hãng nguyên seal.', createdAt: new Date(now - 86400000).toISOString() },
  { id: '2', productId: '2', authorName: 'Nguyễn Minh Anh', rating: 4, comment: 'Dùng rất mượt, nhân viên tư vấn nhiệt tình, giá bán cạnh tranh.', createdAt: new Date(now - 2 * 86400000).toISOString() },
  { id: '3', productId: '3', authorName: 'Nguyễn Minh Anh', rating: 4, comment: 'Chất lượng hoàn thiện tốt, đúng mô tả và có đầy đủ phiếu bảo hành.', createdAt: new Date(now - 3 * 86400000).toISOString() },
  { id: '4', productId: '4', authorName: 'Nguyễn Minh Anh', rating: 5, comment: 'Rất hài lòng với trải nghiệm mua hàng tại TechShop, sẽ tiếp tục ủng hộ.', createdAt: new Date(now - 4 * 86400000).toISOString() },
  { id: '5', productId: '5', authorName: 'Nguyễn Minh Anh', rating: 4, comment: 'Chuột êm, pin lâu, kết nối nhanh nhiều thiết bị.', createdAt: new Date(now - 5 * 86400000).toISOString() },
  { id: '6', productId: '6', authorName: 'Nguyễn Minh Anh', rating: 4, comment: 'GPS bắt sóng nhanh, màn hình AMOLED sáng rõ.', createdAt: new Date(now - 6 * 86400000).toISOString() },
  { id: '7', productId: '7', authorName: 'Nguyễn Minh Anh', rating: 5, comment: 'iPad Air M2 học tập và ghi chú rất mượt.', createdAt: new Date(now - 7 * 86400000).toISOString() },
  { id: '8', productId: '8', authorName: 'Nguyễn Minh Anh', rating: 4, comment: 'Cảm giác gõ đầm tay, kết nối Bluetooth ổn định.', createdAt: new Date(now - 8 * 86400000).toISOString() },
];

const DEFAULT_INQUIRIES = [
  { id: '1', name: 'Lê Quốc Huy', email: 'b2b@doanhnghiep.vn', organization: 'Công ty Phần mềm ABC', type: 'Báo giá đơn hàng doanh nghiệp (B2B)', message: 'Cần báo giá 10 màn hình Dell U2723QE.', status: 'Mới', createdAt: new Date(now - 86400000).toISOString() },
];

const DEFAULT_SUBSCRIBERS = [
  { id: '1', email: 'khachhang1@techshop.vn', createdAt: new Date(now - 86400000).toISOString() },
  { id: '2', email: 'khachhang2@techshop.vn', createdAt: new Date(now - 86400000).toISOString() },
];

function loadList(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch { /* fallback */ }
  localStorage.setItem(key, JSON.stringify(fallback));
  return JSON.parse(JSON.stringify(fallback));
}

function saveList(key, list) {
  localStorage.setItem(key, JSON.stringify(list));
}

function formatUser(u) {
  return u
    ? {
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone || '',
        address: u.address || '',
        rank: Number(u.rank ?? 0),
        roleName: getRoleLabel(u.rank),
        balance: Number(u.balance || 0),
      }
    : null;
}

function isWalletPayment(method) {
  return String(method || '').toLowerCase().includes('ví');
}

function enrichProduct(p, reviews) {
  if (!p) return null;
  const rel = reviews.filter((r) => String(r.productId) === String(p.id));
  const avgRating = rel.length
    ? Math.round((rel.reduce((s, r) => s + Number(r.rating), 0) / rel.length) * 10) / 10
    : 0;
  return { ...p, colors: p.colors || 'Đen, Bạc', avgRating, reviewCount: rel.length };
}

function getCurrentUser(users) {
  const token = sessionStorage.getItem('token') || '';
  if (!token.startsWith('demo-token-')) return null;
  return users.find((u) => u.id === Number(token.replace('demo-token-', ''))) || null;
}

function requireAuth(users) {
  const u = getCurrentUser(users);
  if (!u) throw new Error('Bạn cần đăng nhập để thực hiện chức năng này');
  return u;
}

function requireMinRank(users, minRank, action = 'thực hiện chức năng này') {
  const u = requireAuth(users);
  if (Number(u.rank) < minRank) {
    throw new Error(`Bạn không có quyền ${action}. Yêu cầu vai trò tối thiểu: ${getRoleLabel(minRank)}.`);
  }
  return u;
}

function syncReviewAuthorName(reviews, oldName, newName) {
  if (!oldName || !newName || oldName === newName) return false;
  let changed = false;
  for (const rev of reviews) {
    if ((rev.authorName || '') === oldName) {
      rev.authorName = newName;
      changed = true;
    }
  }
  return changed;
}

function generateUniqueOrderCode(orders) {
  const existing = new Set(orders.map((o) => o.orderCode));
  const year = new Date().getFullYear();
  for (let i = 0; i < 20; i += 1) {
    const candidate = `DH-${year}-${Math.floor(1000 + Math.random() * 9000)}`;
    if (!existing.has(candidate)) return candidate;
  }
  return `DH-${year}-${Date.now().toString().slice(-6)}`;
}

export async function callDemoGraphQL(query, variables = {}) {
  const q = String(query || '').trim();
  const isMutation = /^\s*mutation\b/i.test(q);
  const users = loadList(USERS_KEY, DEFAULT_USERS);
  const products = loadList(PRODUCTS_KEY, DEFAULT_PRODUCTS);
  const orders = loadList(ORDERS_KEY, DEFAULT_ORDERS);
  const reviews = loadList(REVIEWS_KEY, DEFAULT_REVIEWS);
  const inquiries = loadList(INQUIRIES_KEY, DEFAULT_INQUIRIES);
  const subscribers = loadList(SUBSCRIBERS_KEY, DEFAULT_SUBSCRIBERS);
  const walletTxs = loadList(WALLET_TX_KEY, []);

  if (isMutation) {
    if (/\bsignup\s*\(/.test(q)) {
      const name = String(variables.name || '').trim();
      const email = String(variables.email || '').trim().toLowerCase();
      const password = String(variables.password || '');
      if (!name || !email || !password) {
        throw new Error('Vui lòng điền đầy đủ họ tên, email và mật khẩu');
      }
      if (!EMAIL_RE.test(email)) {
        throw new Error('Địa chỉ email không hợp lệ');
      }
      if (password.length < 6) {
        throw new Error('Mật khẩu phải có ít nhất 6 ký tự');
      }
      if (users.some((u) => u.name.toLowerCase() === name.toLowerCase() || u.email.toLowerCase() === email)) {
        throw new Error('Tên hoặc Email đã được sử dụng');
      }
      const nextId = users.reduce((m, u) => Math.max(m, Number(u.id) || 0), 0) + 1;
      users.push({ id: nextId, name, email, password, rank: ROLES.CUSTOMER, phone: '', address: '', balance: 0 });
      saveList(USERS_KEY, users);
      return { signup: 'Đăng ký thành công!' };
    }

    if (/\btopUpWallet\s*\(/.test(q)) {
      const cur = requireAuth(users);
      const numAmount = Math.round(Number(variables.amount || 0));
      if (!Number.isFinite(numAmount) || numAmount < 10000) {
        throw new Error('Số tiền nạp tối thiểu là 10.000 ₫');
      }
      if (numAmount > 500000000) {
        throw new Error('Số tiền nạp mỗi lần tối đa 500.000.000 ₫');
      }
      const safeMethod = String(variables.method || 'Ngân hàng nội địa').trim();
      const safeBank = String(variables.bankName || '').trim();
      const cleanAcc = String(variables.accountNumber || '').replace(/\s+/g, '').trim();
      const maskedAcc = cleanAcc.length >= 4 ? `****${cleanAcc.slice(-4)}` : cleanAcc;
      const sourceLabel = [safeBank || safeMethod, maskedAcc ? `TK ${maskedAcc}` : ''].filter(Boolean).join(' - ');
      cur.balance = Number(cur.balance || 0) + numAmount;
      walletTxs.unshift({
        id: String(Date.now()),
        userId: cur.id,
        type: 'Nạp tiền',
        amount: numAmount,
        balanceAfter: cur.balance,
        description: `Nạp tiền vào ví (${sourceLabel || 'Mô phỏng nhanh'})`,
        method: safeBank || safeMethod,
        createdAt: new Date().toISOString(),
      });
      saveList(USERS_KEY, users);
      saveList(WALLET_TX_KEY, walletTxs);
      return { topUpWallet: formatUser(cur) };
    }

    if (/\bsignin\s*\(/.test(q)) {
      const tt = String(variables.tt || '').trim().toLowerCase();
      const found = users.find(
        (u) => (u.name.toLowerCase() === tt || u.email.toLowerCase() === tt) && u.password === variables.password
      );
      if (!found) throw new Error('Sai thông tin đăng nhập');
      return { signin: `demo-token-${found.id}` };
    }

    if (/\bsignout\b/.test(q)) return { signout: true };

    if (/\bupdateProfile\s*\(/.test(q)) {
      const cur = requireAuth(users);
      const trimmedName = String(variables.name || '').trim();
      if (!trimmedName) throw new Error('Tên hiển thị không được để trống');
      if (users.some((u) => u.id !== cur.id && u.name.toLowerCase() === trimmedName.toLowerCase())) {
        throw new Error('Tên hiển thị này đã được sử dụng');
      }
      const oldName = cur.name;
      cur.name = trimmedName;
      if (variables.phone !== undefined && variables.phone !== null) cur.phone = String(variables.phone).trim();
      if (variables.address !== undefined && variables.address !== null) cur.address = String(variables.address).trim();
      if (variables.newPassword) {
        if (String(variables.newPassword).length < 6) {
          throw new Error('Mật khẩu mới phải có ít nhất 6 ký tự');
        }
        if (variables.currentPassword !== cur.password) {
          throw new Error('Mật khẩu hiện tại không đúng');
        }
        cur.password = String(variables.newPassword);
      }
      if (syncReviewAuthorName(reviews, oldName, cur.name)) {
        saveList(REVIEWS_KEY, reviews);
      }
      saveList(USERS_KEY, users);
      return { updateProfile: formatUser(cur) };
    }

    if (/\bbootstrapAdmin\b/.test(q)) {
      const cur = requireAuth(users);
      cur.rank = ROLES.ADMIN;
      saveList(USERS_KEY, users);
      return { bootstrapAdmin: formatUser(cur) };
    }

    if (/\badminCreateUser\s*\(/.test(q)) {
      requireMinRank(users, ROLES.ADMIN, 'tạo tài khoản');
      const name = String(variables.name || '').trim();
      const email = String(variables.email || '').trim().toLowerCase();
      const password = String(variables.password || '');
      const rank = Number(variables.rank);
      if (!name) throw new Error('Họ và tên không được để trống');
      if (!EMAIL_RE.test(email)) throw new Error('Địa chỉ email không hợp lệ');
      if (password.length < 6) throw new Error('Mật khẩu phải có ít nhất 6 ký tự');
      if (!VALID_RANKS.includes(rank)) throw new Error('Cấp độ phân quyền không hợp lệ (0, 1, 2)');
      if (users.some((u) => u.name.toLowerCase() === name.toLowerCase() || u.email.toLowerCase() === email)) {
        throw new Error('Tên hoặc Email đã được sử dụng');
      }
      const nextId = users.reduce((m, u) => Math.max(m, Number(u.id) || 0), 0) + 1;
      const newUser = {
        id: nextId,
        name,
        email,
        password,
        rank,
        phone: String(variables.phone || '').trim(),
        address: String(variables.address || '').trim(),
      };
      users.push(newUser);
      saveList(USERS_KEY, users);
      return { adminCreateUser: formatUser(newUser) };
    }

    if (/\badminUpdateUser\s*\(/.test(q)) {
      const cur = requireMinRank(users, ROLES.ADMIN, 'cập nhật tài khoản');
      const target = users.find((u) => Number(u.id) === Number(variables.id));
      if (!target) throw new Error('Không tìm thấy người dùng');

      const name = String(variables.name || '').trim();
      const email = String(variables.email || '').trim().toLowerCase();
      const rank = Number(variables.rank);
      if (!name) throw new Error('Họ và tên không được để trống');
      if (!EMAIL_RE.test(email)) throw new Error('Địa chỉ email không hợp lệ');
      if (!VALID_RANKS.includes(rank)) throw new Error('Cấp độ phân quyền không hợp lệ (0, 1, 2)');

      const newPassword = variables.newPassword ? String(variables.newPassword) : '';
      if (newPassword && newPassword.length < 6) {
        throw new Error('Mật khẩu mới phải có ít nhất 6 ký tự');
      }
      if (
        users.some(
          (u) => u.id !== target.id && (u.name.toLowerCase() === name.toLowerCase() || u.email.toLowerCase() === email)
        )
      ) {
        throw new Error('Tên hoặc Email đã được sử dụng');
      }
      if (target.id === cur.id && rank < ROLES.ADMIN) {
        throw new Error('Bạn không thể tự hạ quyền Admin của chính mình');
      }
      if (Number(target.rank) === ROLES.ADMIN && rank < ROLES.ADMIN) {
        const adminCount = users.filter((u) => Number(u.rank) === ROLES.ADMIN).length;
        if (adminCount <= 1) {
          throw new Error('Không thể hạ quyền Admin cuối cùng của hệ thống');
        }
      }

      const oldName = target.name;
      target.name = name;
      target.email = email;
      target.rank = rank;
      if (variables.phone !== undefined && variables.phone !== null) {
        target.phone = String(variables.phone).trim();
      }
      if (variables.address !== undefined && variables.address !== null) {
        target.address = String(variables.address).trim();
      }
      if (newPassword) {
        target.password = newPassword;
      }
      if (syncReviewAuthorName(reviews, oldName, target.name)) {
        saveList(REVIEWS_KEY, reviews);
      }
      saveList(USERS_KEY, users);
      return { adminUpdateUser: formatUser(target) };
    }

    if (/\bsetUserRank\s*\(/.test(q)) {
      const cur = requireMinRank(users, ROLES.ADMIN, 'phân quyền người dùng');
      const rank = Number(variables.rank);
      if (!VALID_RANKS.includes(rank)) {
        throw new Error('Cấp độ phân quyền không hợp lệ (0, 1, 2)');
      }
      const idEmail = String(variables.identify?.email || '').trim().toLowerCase();
      const idName = String(variables.identify?.name || '').trim().toLowerCase();
      const target = users.find(
        (u) => (idEmail && u.email.toLowerCase() === idEmail) || (idName && u.name.toLowerCase() === idName)
      );
      if (!target) throw new Error('Không tìm thấy người dùng');
      if (target.id === cur.id && rank < ROLES.ADMIN) {
        throw new Error('Bạn không thể tự hạ quyền Admin của chính mình');
      }
      if (Number(target.rank) === ROLES.ADMIN && rank < ROLES.ADMIN) {
        const adminCount = users.filter((u) => Number(u.rank) === ROLES.ADMIN).length;
        if (adminCount <= 1) {
          throw new Error('Không thể hạ quyền Admin cuối cùng của hệ thống');
        }
      }
      target.rank = rank;
      saveList(USERS_KEY, users);
      return { setUserRank: true };
    }

    if (/\bdeleteUser\s*\(/.test(q)) {
      const cur = requireMinRank(users, ROLES.ADMIN, 'xóa người dùng');
      const targetId = Number(variables.id);
      const target = users.find((u) => u.id === targetId);
      if (!target) throw new Error('Không tìm thấy người dùng');
      if (target.id === cur.id) throw new Error('Không thể tự xóa tài khoản của chính mình');
      if (Number(target.rank) === ROLES.ADMIN) {
        const adminCount = users.filter((u) => Number(u.rank) === ROLES.ADMIN).length;
        if (adminCount <= 1) {
          throw new Error('Không thể xóa Admin cuối cùng của hệ thống');
        }
      }
      saveList(USERS_KEY, users.filter((u) => u.id !== targetId));
      return { deleteUser: true };
    }

    if (/\baddProduct\s*\(/.test(q)) {
      requireMinRank(users, ROLES.STAFF, 'thêm sản phẩm');
      const name = String(variables.name || '').trim();
      if (!name) throw new Error('Tên sản phẩm không được để trống');
      const item = {
        id: String(products.reduce((m, p) => Math.max(m, Number(p.id) || 0), 0) + 1),
        name,
        image: variables.image || '',
        description: variables.description || '',
        category: String(variables.category || 'Khác').trim(),
        brand: String(variables.brand || '').trim(),
        price: Math.max(0, Number(variables.price || 0)),
        stock: Math.max(0, Number(variables.stock ?? 20)),
        soldCount: 0,
        specs: String(variables.specs || '').trim(),
        colors: String(variables.colors || 'Đen, Bạc').trim(),
        featured: Boolean(variables.featured),
        views: 0,
        createdAt: new Date().toISOString(),
      };
      products.unshift(item);
      saveList(PRODUCTS_KEY, products);
      return { addProduct: enrichProduct(item, reviews) };
    }

    if (/\beditProduct\s*\(/.test(q)) {
      requireMinRank(users, ROLES.STAFF, 'chỉnh sửa sản phẩm');
      const name = String(variables.name || '').trim();
      if (!name) throw new Error('Tên sản phẩm không được để trống');
      const t = products.find((p) => String(p.id) === String(variables.id));
      if (!t) throw new Error('Không tìm thấy sản phẩm');
      t.name = name;
      t.description = variables.description || '';
      if (variables.image !== undefined && variables.image !== null) t.image = variables.image;
      if (variables.category !== undefined && variables.category !== null) t.category = String(variables.category).trim();
      if (variables.brand !== undefined && variables.brand !== null) t.brand = String(variables.brand).trim();
      if (variables.price !== undefined && variables.price !== null) t.price = Math.max(0, Number(variables.price));
      if (variables.stock !== undefined && variables.stock !== null) t.stock = Math.max(0, Number(variables.stock));
      if (variables.specs !== undefined && variables.specs !== null) t.specs = String(variables.specs).trim();
      if (variables.colors !== undefined && variables.colors !== null) t.colors = String(variables.colors).trim();
      if (variables.featured !== undefined && variables.featured !== null) t.featured = Boolean(variables.featured);
      saveList(PRODUCTS_KEY, products);
      return { editProduct: enrichProduct(t, reviews) };
    }

    if (/\bdelProduct\s*\(/.test(q)) {
      requireMinRank(users, ROLES.ADMIN, 'xóa sản phẩm');
      const pid = String(variables.id);
      const nextProducts = products.filter((p) => String(p.id) !== pid);
      if (nextProducts.length === products.length) return { delProduct: false };
      saveList(PRODUCTS_KEY, nextProducts);
      saveList(REVIEWS_KEY, reviews.filter((r) => String(r.productId) !== pid));
      return { delProduct: true };
    }

    if (/\brecordProductView\s*\(/.test(q)) {
      const t = products.find((p) => String(p.id) === String(variables.id));
      if (t) {
        t.views = Number(t.views || 0) + 1;
        saveList(PRODUCTS_KEY, products);
        return { recordProductView: t.views };
      }
      return { recordProductView: 0 };
    }

    if (/\bcreateOrder\s*\(/.test(q)) {
      const cur = requireAuth(users);
      const customerName = String(variables.customerName || '').trim();
      const email = String(variables.email || '').trim().toLowerCase();
      const phone = String(variables.phone || '').trim();
      const address = String(variables.address || '').trim();
      if (!customerName || !EMAIL_RE.test(email) || !phone || !address) {
        throw new Error('Vui lòng nhập đầy đủ họ tên, email hợp lệ, số điện thoại và địa chỉ giao hàng');
      }

      const reqItems = Array.isArray(variables.items) ? variables.items : [];
      if (reqItems.length === 0) throw new Error('Giỏ hàng đang trống');

      // Validate all quantities and aggregate stock requirements per productId (for multi-color line items)
      const requestedQtyByProduct = new Map();
      const resolvedItems = [];
      let subtotal = 0;

      for (let idx = 0; idx < reqItems.length; idx += 1) {
        const it = reqItems[idx];
        const qty = Number(it?.quantity);
        if (!Number.isInteger(qty) || qty < 1) {
          throw new Error('Số lượng sản phẩm phải là số nguyên dương');
        }
        const p = products.find((x) => String(x.id) === String(it.productId));
        if (!p) throw new Error(`Sản phẩm #${it?.productId} không tồn tại`);

        const totalForProduct = (requestedQtyByProduct.get(String(p.id)) || 0) + qty;
        if (Number(p.stock) < totalForProduct) {
          throw new Error(`Sản phẩm "${p.name}" chỉ còn ${p.stock} sản phẩm trong kho`);
        }
        requestedQtyByProduct.set(String(p.id), totalForProduct);

        const lineTotal = Number(p.price) * qty;
        subtotal += lineTotal;
        resolvedItems.push({
          id: String(Date.now()) + '-' + String(idx + 1),
          productId: String(p.id),
          productName: p.name,
          color: String(it.color || '').trim(),
          unitPrice: Number(p.price),
          quantity: qty,
          lineTotal,
        });
      }

      const code = String(variables.couponCode || '').trim().toUpperCase();
      let discountAmount = 0;
      let shippingFee = subtotal >= 5000000 ? 0 : 30000;

      if (code) {
        if (code === 'GIAM10') {
          discountAmount = Math.min(2000000, Math.round(subtotal * 0.1));
        } else if (code === 'TECH500K') {
          if (subtotal < 10000000) {
            throw new Error('Mã TECH500K chỉ áp dụng cho đơn hàng từ 10.000.000 ₫ trở lên');
          }
          discountAmount = 500000;
        } else if (code === 'FREESHIP') {
          shippingFee = 0;
        } else {
          throw new Error(`Mã giảm giá "${code}" không hợp lệ`);
        }
      }

      const totalAmount = Math.max(0, subtotal - discountAmount + shippingFee);
      const safePaymentMethod = String(variables.paymentMethod || 'COD').trim();
      const orderCode = generateUniqueOrderCode(orders);
      const createdAt = new Date().toISOString();

      if (isWalletPayment(safePaymentMethod) && totalAmount > 0) {
        const curBalance = Number(cur.balance || 0);
        if (curBalance < totalAmount) {
          throw new Error(
            `Số dư ví TechShop không đủ (hiện có ${curBalance.toLocaleString('vi-VN')} ₫, cần ${totalAmount.toLocaleString('vi-VN')} ₫). Vui lòng nạp thêm tiền vào ví.`
          );
        }
        cur.balance = curBalance - totalAmount;
        walletTxs.unshift({
          id: String(Date.now()),
          userId: cur.id,
          type: 'Thanh toán đơn hàng',
          amount: -totalAmount,
          balanceAfter: cur.balance,
          description: `Thanh toán đơn hàng ${orderCode}`,
          method: safePaymentMethod,
          createdAt,
        });
        saveList(USERS_KEY, users);
        saveList(WALLET_TX_KEY, walletTxs);
      }

      // Deduct stock after all validations succeed
      for (const [pid, totalQty] of requestedQtyByProduct.entries()) {
        const p = products.find((x) => String(x.id) === pid);
        if (p) {
          p.stock = Math.max(0, Number(p.stock) - totalQty);
          p.soldCount = Number(p.soldCount || 0) + totalQty;
        }
      }

      const order = {
        id: String(orders.reduce((m, o) => Math.max(m, Number(o.id) || 0), 0) + 1),
        orderCode,
        userId: cur.id,
        customerName,
        email,
        phone,
        address,
        paymentMethod: safePaymentMethod,
        couponCode: code,
        discountAmount,
        shippingFee,
        totalAmount,
        note: String(variables.note || '').trim(),
        status: 'Chờ xác nhận',
        createdAt,
        items: resolvedItems,
      };
      orders.unshift(order);
      saveList(ORDERS_KEY, orders);
      saveList(PRODUCTS_KEY, products);
      return { createOrder: order };
    }

    if (/\bupdateOrderStatus\s*\(/.test(q)) {
      requireMinRank(users, ROLES.STAFF, 'cập nhật trạng thái đơn hàng');
      const nextStatus = String(variables.status || '').trim();
      if (!ORDER_STATUSES.includes(nextStatus)) {
        throw new Error('Trạng thái đơn hàng không hợp lệ');
      }
      const o = orders.find((x) => String(x.id) === String(variables.id));
      if (!o) throw new Error('Không tìm thấy đơn hàng');

      if (o.status !== 'Đã hủy' && nextStatus === 'Đã hủy') {
        for (const it of o.items || []) {
          const p = products.find((x) => String(x.id) === String(it.productId));
          if (p) {
            p.stock = Number(p.stock || 0) + Number(it.quantity || 0);
            p.soldCount = Math.max(0, Number(p.soldCount || 0) - Number(it.quantity || 0));
          }
        }
        if (isWalletPayment(o.paymentMethod) && o.userId && Number(o.totalAmount) > 0) {
          const owner = users.find((u) => u.id === o.userId);
          if (owner) {
            owner.balance = Number(owner.balance || 0) + Number(o.totalAmount);
            walletTxs.unshift({
              id: String(Date.now()),
              userId: owner.id,
              type: 'Hoàn tiền',
              amount: Number(o.totalAmount),
              balanceAfter: owner.balance,
              description: `Hoàn tiền hủy đơn ${o.orderCode}`,
              method: o.paymentMethod,
              createdAt: new Date().toISOString(),
            });
            saveList(USERS_KEY, users);
            saveList(WALLET_TX_KEY, walletTxs);
          }
        }
        saveList(PRODUCTS_KEY, products);
      } else if (o.status === 'Đã hủy' && nextStatus !== 'Đã hủy') {
        const neededByProduct = new Map();
        for (const it of o.items || []) {
          const pid = String(it.productId);
          neededByProduct.set(pid, (neededByProduct.get(pid) || 0) + Number(it.quantity || 0));
        }
        for (const [pid, qtyNeeded] of neededByProduct.entries()) {
          const p = products.find((x) => String(x.id) === pid);
          if (!p || Number(p.stock) < qtyNeeded) {
            throw new Error(`Không đủ tồn kho để khôi phục đơn hàng "${o.orderCode}"`);
          }
        }
        for (const [pid, qtyNeeded] of neededByProduct.entries()) {
          const p = products.find((x) => String(x.id) === pid);
          if (p) {
            p.stock = Math.max(0, Number(p.stock) - qtyNeeded);
            p.soldCount = Number(p.soldCount || 0) + qtyNeeded;
          }
        }
        saveList(PRODUCTS_KEY, products);
      }

      o.status = nextStatus;
      saveList(ORDERS_KEY, orders);
      return { updateOrderStatus: true };
    }

    if (/\bcancelMyOrder\s*\(/.test(q)) {
      const cur = requireAuth(users);
      const o = orders.find((x) => String(x.id) === String(variables.id));
      if (!o) throw new Error('Không tìm thấy đơn hàng');
      const isOwner = o.userId === cur.id || (o.email || '').toLowerCase() === cur.email.toLowerCase();
      if (!isOwner && Number(cur.rank) < ROLES.STAFF) {
        throw new Error('Bạn không có quyền hủy đơn hàng này');
      }
      if (o.status !== 'Chờ xác nhận') {
        throw new Error('Chỉ có thể hủy đơn khi đang ở trạng thái Chờ xác nhận');
      }
      for (const it of o.items || []) {
        const p = products.find((x) => String(x.id) === String(it.productId));
        if (p) {
          p.stock = Number(p.stock || 0) + Number(it.quantity || 0);
          p.soldCount = Math.max(0, Number(p.soldCount || 0) - Number(it.quantity || 0));
        }
      }
      if (isWalletPayment(o.paymentMethod) && o.userId && Number(o.totalAmount) > 0) {
        const owner = users.find((u) => u.id === o.userId);
        if (owner) {
          owner.balance = Number(owner.balance || 0) + Number(o.totalAmount);
          walletTxs.unshift({
            id: String(Date.now()),
            userId: owner.id,
            type: 'Hoàn tiền',
            amount: Number(o.totalAmount),
            balanceAfter: owner.balance,
            description: `Hoàn tiền hủy đơn ${o.orderCode}`,
            method: o.paymentMethod,
            createdAt: new Date().toISOString(),
          });
          saveList(USERS_KEY, users);
          saveList(WALLET_TX_KEY, walletTxs);
        }
      }
      o.status = 'Đã hủy';
      saveList(PRODUCTS_KEY, products);
      saveList(ORDERS_KEY, orders);
      return { cancelMyOrder: true };
    }

    if (/\bdelOrder\s*\(/.test(q)) {
      requireMinRank(users, ROLES.ADMIN, 'xóa đơn hàng');
      saveList(ORDERS_KEY, orders.filter((x) => String(x.id) !== String(variables.id)));
      return { delOrder: true };
    }

    if (/\baddReview\s*\(/.test(q)) {
      const cur = requireAuth(users);
      const pid = String(variables.productId);
      if (!products.some((p) => String(p.id) === pid)) {
        throw new Error('Sản phẩm không tồn tại');
      }
      const comment = String(variables.comment || '').trim();
      if (!comment) throw new Error('Vui lòng nhập nội dung đánh giá');
      const rating = Math.min(5, Math.max(1, Math.round(Number(variables.rating) || 5)));
      const item = {
        id: String(Date.now()),
        productId: pid,
        authorName: cur.name,
        rating,
        comment,
        createdAt: new Date().toISOString(),
      };
      reviews.unshift(item);
      saveList(REVIEWS_KEY, reviews);
      return { addReview: item };
    }

    if (/\bdelReview\s*\(/.test(q)) {
      requireMinRank(users, ROLES.ADMIN, 'xóa đánh giá');
      saveList(REVIEWS_KEY, reviews.filter((r) => String(r.id) !== String(variables.id)));
      return { delReview: true };
    }

    if (/\bsubmitInquiry\s*\(/.test(q)) {
      const name = String(variables.name || '').trim();
      const email = String(variables.email || '').trim().toLowerCase();
      const message = String(variables.message || '').trim();
      if (!name || !EMAIL_RE.test(email) || !message) {
        throw new Error('Vui lòng điền đầy đủ họ tên, email hợp lệ và nội dung');
      }
      const item = {
        id: String(Date.now()),
        name,
        email,
        organization: String(variables.organization || '').trim(),
        type: String(variables.type || 'Hỗ trợ đơn hàng & Bảo hành').trim(),
        message,
        status: 'Mới',
        createdAt: new Date().toISOString(),
      };
      inquiries.unshift(item);
      saveList(INQUIRIES_KEY, inquiries);
      return { submitInquiry: item };
    }

    if (/\bupdateInquiryStatus\s*\(/.test(q)) {
      requireMinRank(users, ROLES.ADMIN, 'cập nhật trạng thái liên hệ');
      const nextStatus = String(variables.status || '').trim();
      if (!VALID_INQUIRY_STATUSES.includes(nextStatus)) {
        throw new Error('Trạng thái liên hệ không hợp lệ');
      }
      const t = inquiries.find((i) => String(i.id) === String(variables.id));
      if (t) {
        t.status = nextStatus;
        saveList(INQUIRIES_KEY, inquiries);
      }
      return { updateInquiryStatus: Boolean(t) };
    }

    if (/\bdelInquiry\s*\(/.test(q)) {
      requireMinRank(users, ROLES.ADMIN, 'xóa liên hệ');
      saveList(INQUIRIES_KEY, inquiries.filter((i) => String(i.id) !== String(variables.id)));
      return { delInquiry: true };
    }

    if (/\bsubscribeNewsletter\s*\(/.test(q)) {
      const email = String(variables.email || '').trim().toLowerCase();
      if (!EMAIL_RE.test(email)) throw new Error('Vui lòng nhập địa chỉ email hợp lệ');
      if (subscribers.some((s) => s.email === email)) {
        return { subscribeNewsletter: 'Email này đã đăng ký nhận mã giảm giá trước đó!' };
      }
      subscribers.unshift({ id: String(Date.now()), email, createdAt: new Date().toISOString() });
      saveList(SUBSCRIBERS_KEY, subscribers);
      return { subscribeNewsletter: 'Đăng ký nhận ưu đãi thành công! Dùng mã GIAM10 khi thanh toán.' };
    }

    if (/\bdelSubscriber\s*\(/.test(q)) {
      requireMinRank(users, ROLES.ADMIN, 'xóa bản tin');
      saveList(SUBSCRIBERS_KEY, subscribers.filter((s) => String(s.id) !== String(variables.id)));
      return { delSubscriber: true };
    }

    throw new Error('Thao tác chưa được hỗ trợ ở chế độ Demo');
  }

  const result = {};
  if (/\bme\s*\{/.test(q)) result.me = formatUser(getCurrentUser(users));
  if (/\bproduct\s*\(/.test(q)) result.product = enrichProduct(products.find((p) => String(p.id) === String(variables.id)), reviews);
  if (/\bproducts\s*\{/.test(q)) result.products = products.map((p) => enrichProduct(p, reviews));
  if (/\borders\s*\{/.test(q)) {
    requireMinRank(users, ROLES.STAFF, 'xem danh sách đơn hàng');
    result.orders = orders;
  }
  if (/\bmyOrders\s*\{/.test(q)) {
    const cur = requireAuth(users);
    result.myOrders = orders.filter((o) => o.userId === cur.id || o.email.toLowerCase() === cur.email.toLowerCase());
  }
  if (/\bmyWalletTransactions\s*\{/.test(q)) {
    const cur = requireAuth(users);
    result.myWalletTransactions = walletTxs.filter((t) => t.userId === cur.id).slice(0, 50);
  }
  if (/\breviews\s*\(/.test(q)) result.reviews = reviews.filter((r) => String(r.productId) === String(variables.productId));
  if (/\ballReviews\s*\{/.test(q)) result.allReviews = reviews;
  if (/\busers\s*\{/.test(q)) {
    requireMinRank(users, ROLES.ADMIN, 'xem danh sách người dùng');
    result.users = [...users]
      .sort((a, b) => Number(b.rank) - Number(a.rank) || Number(a.id) - Number(b.id))
      .map(formatUser);
  }
  if (/\binquiries\s*\{/.test(q)) {
    requireMinRank(users, ROLES.ADMIN, 'xem danh sách liên hệ');
    result.inquiries = inquiries;
  }
  if (/\bsubscribers\s*\{/.test(q)) {
    requireMinRank(users, ROLES.ADMIN, 'xem danh sách bản tin');
    result.subscribers = subscribers;
  }
  if (/\bsiteStats\s*\{/.test(q)) {
    const totalReviews = reviews.length;
    const avgRating = totalReviews ? Math.round((reviews.reduce((s, r) => s + Number(r.rating), 0) / totalReviews) * 10) / 10 : 0;
    result.siteStats = {
      totalProducts: products.length,
      totalViews: products.reduce((s, p) => s + Number(p.views || 0), 0),
      totalOrders: orders.length,
      totalSold: products.reduce((s, p) => s + Number(p.soldCount || 0), 0),
      totalRevenue: orders.filter((o) => o.status !== 'Đã hủy').reduce((s, o) => s + Number(o.totalAmount || 0), 0),
      totalReviews,
      totalInquiries: inquiries.length,
      totalSubscribers: subscribers.length,
      avgRating,
    };
  }
  return result;
}
