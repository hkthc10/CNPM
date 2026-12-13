export const ROLES = {
  CUSTOMER: 0,
  STAFF: 1,
  ADMIN: 2,
};

export const PRODUCT_CATEGORIES = [
  'Laptop',
  'Điện thoại',
  'Máy tính bảng',
  'Tai nghe',
  'Màn hình',
  'Phụ kiện',
  'Thiết bị đeo',
  'Khác',
];

export const ORDER_STATUSES = ['Chờ xác nhận', 'Đang giao', 'Hoàn thành', 'Đã hủy'];

export const WALLET_PAYMENT_METHOD = 'Ví TechShop (Trừ số dư ngay)';

export const PAYMENT_METHODS = [
  WALLET_PAYMENT_METHOD,
  'COD (Thanh toán khi nhận hàng)',
  'Chuyển khoản ngân hàng (QR)',
];

export function isWalletPaymentMethod(method) {
  return String(method || '').toLowerCase().includes('ví');
}

export const TOPUP_PRESETS = [500000, 2000000, 10000000, 30000000, 50000000];

export const TOPUP_SOURCES = [
  { id: 'bank', label: 'Tài khoản ngân hàng' },
  { id: 'momo', label: 'Ví điện tử MoMo' },
  { id: 'vnpay', label: 'VNPay QR' },
];

export const SIMULATED_BANKS = [
  'Vietcombank (VCB)',
  'MB Bank (MB)',
  'Techcombank (TCB)',
  'BIDV',
  'VietinBank',
  'ACB',
  'TPBank',
];

export const INQUIRY_TYPES = [
  'Hỗ trợ đơn hàng & Bảo hành',
  'Báo giá đơn hàng doanh nghiệp (B2B)',
  'Hợp tác nguồn hàng / Đại lý',
  'Góp ý dịch vụ bán hàng',
];

export function getRoleLabel(rank) {
  switch (Number(rank)) {
    case ROLES.ADMIN:
      return 'Admin';
    case ROLES.STAFF:
      return 'Nhân viên';
    default:
      return 'Khách hàng';
  }
}

export function getRoleBadgeClass(rank) {
  switch (Number(rank)) {
    case ROLES.ADMIN:
      return 'badge text-bg-danger';
    case ROLES.STAFF:
      return 'badge text-bg-warning';
    default:
      return 'badge text-bg-secondary';
  }
}

export function getOrderStatusBadge(status) {
  switch (status) {
    case 'Hoàn thành':
      return 'badge text-bg-success';
    case 'Đang giao':
      return 'badge text-bg-info';
    case 'Đã hủy':
      return 'badge text-bg-danger';
    default:
      return 'badge text-bg-warning';
  }
}

export function isAdmin(user) {
  return Number(user?.rank) === ROLES.ADMIN;
}

export function canManageShop(user) {
  return Number(user?.rank) >= ROLES.STAFF;
}

export function canDeleteProduct(user) {
  return Number(user?.rank) === ROLES.ADMIN;
}

export function canManageUsers(user) {
  return Number(user?.rank) === ROLES.ADMIN;
}

export function formatImageSrc(src) {
  if (!src) return '';
  if (src.startsWith('/9j/')) return `data:image/jpeg;base64,${src}`;
  if (
    src.startsWith('data:') ||
    src.startsWith('http://') ||
    src.startsWith('https://') ||
    src.startsWith('/') ||
    src.startsWith('blob:')
  ) {
    return src;
  }
  return `data:image/png;base64,${src}`;
}

export function formatDate(dateValue) {
  if (!dateValue) return '';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function formatPrice(price) {
  const num = Number(price || 0);
  if (num <= 0) return '0 ₫';
  return `${num.toLocaleString('vi-VN')} ₫`;
}

export const AVAILABLE_COUPONS = [
  {
    code: 'GIAM10',
    title: 'Giảm 10% đơn hàng',
    description: 'Giảm 10% (tối đa 2.000.000 ₫) cho mọi đơn hàng',
    minSubtotal: 0,
  },
  {
    code: 'TECH500K',
    title: 'Giảm ngay 500.000 ₫',
    description: 'Áp dụng cho đơn hàng từ 10.000.000 ₫ trở lên',
    minSubtotal: 10_000_000,
  },
  {
    code: 'FREESHIP',
    title: 'Miễn phí vận chuyển',
    description: 'Giảm 100% phí giao hàng (30.000 ₫) cho mọi đơn hàng',
    minSubtotal: 0,
  },
];

export function parseColors(colorsText) {
  if (!colorsText || typeof colorsText !== 'string') return ['Đen', 'Bạc'];
  const list = colorsText
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return list.length > 0 ? list : ['Đen', 'Bạc'];
}

export function getColorHex(colorName) {
  const c = String(colorName || '').toLowerCase();
  if (c.includes('xanh lá') || c.includes('rêu')) return '#16a34a';
  if (c.includes('đen') || c.includes('graphite') || c.includes('đêm')) return '#1f2937';
  if (c.includes('trắng')) return '#f8fafc';
  if (c.includes('bạc') || c.includes('xám')) return '#94a3b8';
  if (c.includes('titan')) return '#a8a29e';
  if (c.includes('xanh dương') || c.includes('navy') || c.includes('xanh')) return '#2563eb';
  if (c.includes('tím')) return '#7c3aed';
  if (c.includes('vàng') || c.includes('gold')) return '#eab308';
  if (c.includes('cam')) return '#f97316';
  if (c.includes('đỏ') || c.includes('hồng')) return '#ef4444';
  return '#64748b';
}

export function compressImageFile(file, maxW = 900, quality = 0.82) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('Không có tệp hình ảnh'));
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = String(reader.result || '');
      if (!dataUrl) {
        reject(new Error('Không thể đọc tệp hình ảnh'));
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          const scale = img.width > maxW ? maxW / img.width : 1;
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(dataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch {
          resolve(dataUrl);
        }
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    };
    reader.onerror = () => reject(new Error('Lỗi khi đọc tệp hình ảnh'));
    reader.readAsDataURL(file);
  });
}

export function parseSpecs(specsText) {
  if (!specsText || typeof specsText !== 'string') return [];
  return specsText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const idx = line.indexOf(':');
      if (idx === -1) return { label: 'Thông số', value: line };
      return { label: line.slice(0, idx).trim(), value: line.slice(idx + 1).trim() };
    });
}
