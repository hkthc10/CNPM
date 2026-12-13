import { useContext, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { callGraphQL } from '../api';
import { AppContext } from '../context/AppContext';
import defaultImg from '../assets/DefaultImg.png';
import {
  AVAILABLE_COUPONS,
  PAYMENT_METHODS,
  formatImageSrc,
  formatPrice,
  getColorHex,
  isWalletPaymentMethod,
} from '../utils/roles';

const SHIPPING_FEE = 30000;
const FREE_SHIP_THRESHOLD = 5000000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Cart() {
  const { user, setUser, refreshUser, loadingUser, cart, updateCartQuantity, removeFromCart, clearCart, showToast } =
    useContext(AppContext);

  const [nameDraft, setNameDraft] = useState(null);
  const [emailDraft, setEmailDraft] = useState(null);
  const [phoneDraft, setPhoneDraft] = useState(null);
  const [addressDraft, setAddressDraft] = useState(null);

  // Tự động điền thông tin từ hồ sơ người dùng khi đã đăng nhập
  const customerName = nameDraft ?? user?.name ?? '';
  const email = emailDraft ?? user?.email ?? '';
  const phone = phoneDraft ?? user?.phone ?? '';
  const address = addressDraft ?? user?.address ?? '';

  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_METHODS[0]);
  const [note, setNote] = useState('');
  const [couponSearch, setCouponSearch] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [quickToppingUp, setQuickToppingUp] = useState(false);
  const [placedOrder, setPlacedOrder] = useState(null);

  const nameRef = useRef(null);
  const emailRef = useRef(null);
  const phoneRef = useRef(null);
  const addressRef = useRef(null);

  const subtotal = cart.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1), 0);

  const activeCouponObj = AVAILABLE_COUPONS.find((c) => c.code === appliedCoupon) || null;
  const effectiveCoupon =
    activeCouponObj && subtotal >= activeCouponObj.minSubtotal ? activeCouponObj.code : '';

  let discountAmount = 0;
  if (effectiveCoupon === 'GIAM10') {
    discountAmount = Math.min(2000000, Math.round(subtotal * 0.1));
  } else if (effectiveCoupon === 'TECH500K') {
    discountAmount = 500000;
  }

  const shippingFee =
    subtotal === 0 || effectiveCoupon === 'FREESHIP' || subtotal >= FREE_SHIP_THRESHOLD
      ? 0
      : SHIPPING_FEE;
  const totalAmount = Math.max(0, subtotal - discountAmount + shippingFee);
  const payingWithWallet = isWalletPaymentMethod(paymentMethod);
  const walletBalance = Number(user?.balance || 0);
  const walletShortfall = Math.max(0, totalAmount - walletBalance);
  const quickTopUpAmount = walletShortfall > 0 ? Math.max(10000, Math.ceil(walletShortfall / 10000) * 10000) : 0;

  const handleQuickTopUp = async () => {
    if (quickTopUpAmount < 10000) return;
    setQuickToppingUp(true);
    try {
      const data = await callGraphQL(
        `mutation TopUpWallet($amount: Int!, $method: String, $bankName: String) {
          topUpWallet(amount: $amount, method: $method, bankName: $bankName) {
            id name email phone address rank roleName balance
          }
        }`,
        {
          amount: quickTopUpAmount,
          method: 'Nạp nhanh tại giỏ hàng',
          bankName: 'Vietcombank (VCB)',
        }
      );
      if (data.topUpWallet) setUser(data.topUpWallet);
      showToast(`Đã nạp nhanh ${formatPrice(quickTopUpAmount)} vào ví TechShop!`, 'success');
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      setQuickToppingUp(false);
    }
  };

  const syncCouponForSubtotal = (nextSubtotal) => {
    if (!appliedCoupon) return;
    const couponObj = AVAILABLE_COUPONS.find((c) => c.code === appliedCoupon);
    if (!couponObj || nextSubtotal < couponObj.minSubtotal) {
      setAppliedCoupon('');
      if (nextSubtotal > 0 && couponObj) {
        showToast(
          `Mã ${couponObj.code} đã được gỡ vì đơn hàng dưới ${formatPrice(couponObj.minSubtotal)}`,
          'warning'
        );
      }
    }
  };

  const handleUpdateQty = (item, nextQty) => {
    updateCartQuantity(item.productId, nextQty, item.color);
    const clampedQty = Math.min(Number(item.stock ?? 99), Math.max(1, Number(nextQty) || 1));
    const itemKey = `${String(item.productId)}::${item.color || ''}`;
    const nextSubtotal = cart.reduce((sum, c) => {
      const qty = `${c.productId}::${c.color || ''}` === itemKey ? clampedQty : Number(c.quantity || 1);
      return sum + Number(c.price || 0) * qty;
    }, 0);
    syncCouponForSubtotal(nextSubtotal);
  };

  const handleRemoveItem = (item) => {
    removeFromCart(item.productId, item.color);
    const itemKey = `${String(item.productId)}::${item.color || ''}`;
    const nextSubtotal = cart.reduce((sum, c) => {
      if (`${c.productId}::${c.color || ''}` === itemKey) return sum;
      return sum + Number(c.price || 0) * Number(c.quantity || 1);
    }, 0);
    syncCouponForSubtotal(nextSubtotal);
  };

  const handleClearCart = () => {
    clearCart();
    setAppliedCoupon('');
  };

  const filteredCoupons = AVAILABLE_COUPONS.filter((c) => {
    const q = couponSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      c.code.toLowerCase().includes(q) ||
      c.title.toLowerCase().includes(q) ||
      c.description.toLowerCase().includes(q)
    );
  });

  const handleToggleCoupon = (coupon) => {
    if (effectiveCoupon === coupon.code) {
      setAppliedCoupon('');
      showToast(`Đã bỏ mã ${coupon.code}`, 'secondary');
      return;
    }
    if (subtotal < coupon.minSubtotal) {
      showToast(`Mã ${coupon.code} chỉ áp dụng cho đơn từ ${formatPrice(coupon.minSubtotal)}`, 'warning');
      return;
    }
    setAppliedCoupon(coupon.code);
    showToast(`Đã áp dụng mã ${coupon.code} (${coupon.title})!`, 'success');
  };

  const clearError = (field) => {
    setErrors((prev) => (prev[field] ? { ...prev, [field]: false } : prev));
  };

  const handleCheckout = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!customerName.trim()) nextErrors.customerName = true;
    if (!email.trim() || !EMAIL_RE.test(email.trim())) nextErrors.email = true;
    if (!phone.trim() || phone.trim().length < 9) nextErrors.phone = true;
    if (!address.trim()) nextErrors.address = true;

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      if (nextErrors.customerName) {
        nameRef.current?.focus();
        showToast('Vui lòng nhập họ tên người nhận', 'warning');
      } else if (nextErrors.email) {
        emailRef.current?.focus();
        showToast('Vui lòng nhập email hợp lệ', 'warning');
      } else if (nextErrors.phone) {
        phoneRef.current?.focus();
        showToast('Vui lòng nhập số điện thoại hợp lệ (≥ 9 số)', 'warning');
      } else {
        addressRef.current?.focus();
        showToast('Vui lòng nhập địa chỉ giao hàng', 'warning');
      }
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const data = await callGraphQL(
        `mutation CreateOrder(
          $customerName: String!, $email: String!, $phone: String!, $address: String!,
          $paymentMethod: String!, $couponCode: String, $note: String, $items: [OrderItemInput!]!
        ) {
          createOrder(
            customerName: $customerName, email: $email, phone: $phone, address: $address,
            paymentMethod: $paymentMethod, couponCode: $couponCode, note: $note, items: $items
          ) {
            id orderCode customerName email phone address paymentMethod
            couponCode discountAmount shippingFee totalAmount status createdAt
            items { id productName color unitPrice quantity lineTotal }
          }
        }`,
        {
          customerName: customerName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          address: address.trim(),
          paymentMethod,
          couponCode: effectiveCoupon,
          note: note.trim(),
          items: cart.map((c) => ({
            productId: c.productId,
            quantity: Number(c.quantity),
            color: c.color || '',
          })),
        }
      );

      setPlacedOrder(data.createOrder);
      setAppliedCoupon('');
      setNote('');
      clearCart();
      if (payingWithWallet) {
        await refreshUser();
      }
      showToast(
        payingWithWallet
          ? `Đặt hàng & trừ ${formatPrice(data.createOrder.totalAmount)} từ ví thành công! Mã đơn: ${data.createOrder.orderCode}`
          : `Đặt hàng thành công! Mã đơn: ${data.createOrder.orderCode}`,
        'success'
      );
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingUser) {
    return (
      <div className="text-center py-5 text-secondary">
        <div className="spinner-border text-primary mb-2" role="status" />
        <p className="small mb-0">Đang kiểm tra tài khoản...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="card bg-body-tertiary border-secondary-subtle text-center py-5">
        <div className="card-body">
          <h4 className="fw-bold mb-3">Vui lòng đăng nhập để sử dụng Giỏ hàng</h4>
          <div className="d-flex justify-content-center gap-2">
            <Link to="/signin" className="btn btn-primary btn-sm">Đăng nhập ngay</Link>
            <Link to="/signup" className="btn btn-outline-secondary btn-sm">Đăng ký tài khoản</Link>
          </div>
        </div>
      </div>
    );
  }

  if (placedOrder && cart.length === 0) {
    return (
      <div className="card bg-body-tertiary border-success shadow-sm mx-auto" style={{ maxWidth: 680 }}>
        <div className="card-body p-4 text-center">
          <div className="display-5 text-success mb-2">✓</div>
          <h2 className="h4 fw-bold mb-1">Đặt hàng thành công!</h2>
          <p className="text-secondary small mb-3">
            Mã đơn hàng của bạn là <strong className="text-body">{placedOrder.orderCode}</strong>.
          </p>

          <div className="text-start bg-body-secondary rounded-3 p-3 small mb-4">
            <div className="mb-1"><strong>Người nhận:</strong> {placedOrder.customerName} — {placedOrder.phone}</div>
            <div className="mb-1"><strong>Địa chỉ:</strong> {placedOrder.address}</div>
            <div className="mb-2"><strong>Thanh toán:</strong> {placedOrder.paymentMethod}</div>
            <hr className="my-2" />
            {placedOrder.items.map((it) => (
              <div key={it.id} className="d-flex justify-content-between mb-1">
                <span>
                  {it.productName}
                  {it.color ? ` (${it.color})` : ''} × {it.quantity}
                </span>
                <span className="fw-semibold">{formatPrice(it.lineTotal)}</span>
              </div>
            ))}
            {placedOrder.discountAmount > 0 && (
              <div className="d-flex justify-content-between text-success">
                <span>Giảm giá ({placedOrder.couponCode})</span>
                <span>-{formatPrice(placedOrder.discountAmount)}</span>
              </div>
            )}
            <div className="d-flex justify-content-between text-secondary">
              <span>Phí vận chuyển</span>
              <span>{placedOrder.shippingFee === 0 ? 'Miễn phí' : formatPrice(placedOrder.shippingFee)}</span>
            </div>
            <hr className="my-2" />
            <div className="d-flex justify-content-between fs-6 fw-bold text-primary">
              <span>Tổng thanh toán</span>
              <span>{formatPrice(placedOrder.totalAmount)}</span>
            </div>
          </div>

          <div className="d-flex flex-wrap justify-content-center gap-2">
            {user && <Link to="/profile" className="btn btn-primary btn-sm">Xem lịch sử đơn hàng</Link>}
            <Link to="/products" className="btn btn-outline-primary btn-sm">Tiếp tục mua sắm</Link>
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              onClick={() => setPlacedOrder(null)}
            >
              Tiếp tục đặt đơn
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <h2 className="h3 fw-bold mb-0">Giỏ hàng & Thanh toán ({cart.length})</h2>
        {cart.length > 0 && (
          <button type="button" className="btn btn-outline-danger btn-sm" onClick={handleClearCart}>
            Xóa giỏ hàng
          </button>
        )}
      </div>

      {cart.length === 0 ? (
        <div className="card bg-body-tertiary border-secondary-subtle text-center py-5">
          <div className="card-body">
            <h5 className="mb-3">Giỏ hàng của bạn đang trống</h5>
            <Link to="/products" className="btn btn-primary btn-sm">Khám phá sản phẩm →</Link>
          </div>
        </div>
      ) : (
        <div className="row g-4">
          <div className="col-lg-7">
            {/* Danh sách sản phẩm trong giỏ */}
            <div className="card bg-body-tertiary border-secondary-subtle mb-3">
              <div className="card-header fw-semibold">Sản phẩm đã chọn</div>
              <div className="list-group list-group-flush">
                {cart.map((item) => (
                  <div
                    key={`${item.productId}::${item.color || ''}`}
                    className="list-group-item bg-transparent d-flex flex-wrap align-items-center gap-3 py-3"
                  >
                    <img
                      src={formatImageSrc(item.image) || defaultImg}
                      alt={item.name}
                      className="rounded border border-secondary-subtle object-fit-cover"
                      style={{ width: 72, height: 54 }}
                    />
                    <div className="flex-grow-1" style={{ minWidth: 160 }}>
                      <Link to={`/itemDetail?id=${item.productId}`} className="fw-semibold text-decoration-none d-block">
                        {item.name}
                      </Link>
                      {item.color && (
                        <div className="d-flex align-items-center gap-1 small text-secondary mb-1">
                          <span
                            className="rounded-circle border border-secondary-subtle d-inline-block"
                            style={{ width: 11, height: 11, backgroundColor: getColorHex(item.color) }}
                          />
                          <span>Màu: {item.color}</span>
                        </div>
                      )}
                      <div className="small text-primary fw-semibold">{formatPrice(item.price)}</div>
                    </div>
                    <div className="input-group input-group-sm" style={{ width: 108 }}>
                      <button
                        type="button"
                        className="btn btn-outline-secondary"
                        onClick={() => handleUpdateQty(item, item.quantity - 1)}
                        disabled={item.quantity <= 1}
                      >
                        −
                      </button>
                      <input type="text" className="form-control text-center" value={item.quantity} readOnly />
                      <button
                        type="button"
                        className="btn btn-outline-secondary"
                        disabled={item.quantity >= Number(item.stock ?? 99)}
                        onClick={() => handleUpdateQty(item, item.quantity + 1)}
                      >
                        +
                      </button>
                    </div>
                    <div className="fw-bold text-end text-nowrap" style={{ minWidth: 110 }}>
                      {formatPrice(item.price * item.quantity)}
                    </div>
                    <button
                      type="button"
                      className="btn btn-outline-danger btn-sm py-0 px-2"
                      onClick={() => handleRemoveItem(item)}
                      title="Xóa sản phẩm"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Danh sách mã giảm giá hiện có + ô tìm mã */}
            <div className="card bg-body-tertiary border-secondary-subtle">
              <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
                <span className="fw-semibold">Mã giảm giá hiện có ({filteredCoupons.length})</span>
                <input
                  type="search"
                  className="form-control form-control-sm"
                  style={{ maxWidth: 220 }}
                  placeholder="Tìm mã giảm giá..."
                  value={couponSearch}
                  onChange={(e) => setCouponSearch(e.target.value)}
                />
              </div>
              <div className="card-body d-flex flex-column gap-2">
                {filteredCoupons.length === 0 ? (
                  <div className="text-secondary small text-center py-2">
                    Không tìm thấy mã giảm giá phù hợp với từ khóa “{couponSearch}”.
                  </div>
                ) : (
                  filteredCoupons.map((coupon) => {
                    const isApplied = effectiveCoupon === coupon.code;
                    const eligible = subtotal >= coupon.minSubtotal;
                    return (
                      <div
                        key={coupon.code}
                        className={`p-3 rounded-3 border d-flex flex-wrap justify-content-between align-items-center gap-2 ${
                          isApplied
                            ? 'border-success bg-success bg-opacity-10'
                            : 'border-secondary-subtle bg-body-secondary'
                        }`}
                      >
                        <div>
                          <div className="d-flex align-items-center gap-2 mb-1">
                            <span className="badge text-bg-primary">{coupon.code}</span>
                            <strong className="small">{coupon.title}</strong>
                          </div>
                          <div className="small text-secondary">{coupon.description}</div>
                        </div>
                        <button
                          type="button"
                          className={`btn btn-sm text-nowrap ${
                            isApplied
                              ? 'btn-success'
                              : eligible
                              ? 'btn-outline-primary'
                              : 'btn-outline-secondary'
                          }`}
                          disabled={!isApplied && !eligible}
                          onClick={() => handleToggleCoupon(coupon)}
                        >
                          {isApplied ? '✓ Đang áp dụng' : eligible ? 'Áp dụng' : 'Chưa đủ điều kiện'}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Form thông tin giao hàng (tự điền từ hồ sơ) */}
          <div className="col-lg-5">
            <div className="card bg-body-tertiary border-secondary-subtle">
              <div className="card-header d-flex justify-content-between align-items-center">
                <span className="fw-bold">Thông tin giao hàng & Thanh toán</span>
                {user && (
                  <Link to="/profile" className="small text-decoration-none">
                    Sửa mặc định
                  </Link>
                )}
              </div>
              <div className="card-body">
                <form onSubmit={handleCheckout} noValidate className="d-flex flex-column gap-3">
                  <div>
                    <label className="form-label small">Họ và tên người nhận *</label>
                    <input
                      ref={nameRef}
                      type="text"
                      className={`form-control form-control-sm ${errors.customerName ? 'is-invalid' : ''}`}
                      value={customerName}
                      onChange={(e) => { setNameDraft(e.target.value); clearError('customerName'); }}
                      placeholder="Nguyễn Văn A"
                    />
                  </div>
                  <div className="row g-2">
                    <div className="col-md-6">
                      <label className="form-label small">Email *</label>
                      <input
                        ref={emailRef}
                        type="email"
                        className={`form-control form-control-sm ${errors.email ? 'is-invalid' : ''}`}
                        value={email}
                        onChange={(e) => { setEmailDraft(e.target.value); clearError('email'); }}
                        placeholder="ban@example.com"
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label small">Số điện thoại *</label>
                      <input
                        ref={phoneRef}
                        type="tel"
                        className={`form-control form-control-sm ${errors.phone ? 'is-invalid' : ''}`}
                        value={phone}
                        onChange={(e) => { setPhoneDraft(e.target.value); clearError('phone'); }}
                        placeholder="09xxxxxxxx"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="form-label small">Địa chỉ nhận hàng *</label>
                    <input
                      ref={addressRef}
                      type="text"
                      className={`form-control form-control-sm ${errors.address ? 'is-invalid' : ''}`}
                      value={address}
                      onChange={(e) => { setAddressDraft(e.target.value); clearError('address'); }}
                      placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành..."
                    />
                  </div>
                  <div>
                    <label className="form-label small">Phương thức thanh toán</label>
                    <select className="form-select form-select-sm" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                      {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
                    </select>
                    {payingWithWallet && (
                      <div
                        className={`mt-2 p-2 rounded border small ${
                          walletShortfall > 0
                            ? 'border-warning bg-warning bg-opacity-10'
                            : 'border-success bg-success bg-opacity-10'
                        }`}
                      >
                        <div className="d-flex justify-content-between align-items-center">
                          <span>Số dư ví TechShop:</span>
                          <strong className={walletShortfall > 0 ? 'text-warning' : 'text-success'}>
                            {formatPrice(walletBalance)}
                          </strong>
                        </div>
                        {walletShortfall > 0 ? (
                          <div className="mt-2">
                            <div className="text-warning mb-2">
                              Còn thiếu <strong>{formatPrice(walletShortfall)}</strong> để thanh toán đơn này.
                            </div>
                            <div className="d-flex flex-wrap gap-2">
                              <button
                                type="button"
                                className="btn btn-success btn-sm"
                                disabled={quickToppingUp}
                                onClick={handleQuickTopUp}
                              >
                                {quickToppingUp
                                  ? 'Đang nạp...'
                                  : `+ Nạp nhanh ${formatPrice(quickTopUpAmount)}`}
                              </button>
                              <Link to="/profile#wallet" className="btn btn-outline-secondary btn-sm">
                                Vào ví chọn ngân hàng
                              </Link>
                            </div>
                          </div>
                        ) : (
                          <div className="text-success mt-1">
                            ✓ Đủ số dư, sau khi đặt hàng còn lại{' '}
                            <strong>{formatPrice(walletBalance - totalAmount)}</strong>.
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="form-label small">Ghi chú đơn hàng</label>
                    <textarea className="form-control form-control-sm" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Giao giờ hành chính, gọi trước khi giao..." />
                  </div>

                  <div className="p-3 rounded bg-body-secondary small">
                    <div className="d-flex justify-content-between mb-1">
                      <span className="text-secondary">Tạm tính</span>
                      <span>{formatPrice(subtotal)}</span>
                    </div>
                    {discountAmount > 0 && (
                      <div className="d-flex justify-content-between text-success mb-1">
                        <span>Giảm giá ({effectiveCoupon})</span>
                        <span>-{formatPrice(discountAmount)}</span>
                      </div>
                    )}
                    <div className="d-flex justify-content-between mb-2">
                      <span className="text-secondary">Phí vận chuyển</span>
                      <span>{shippingFee === 0 ? 'Miễn phí' : formatPrice(shippingFee)}</span>
                    </div>
                    <hr className="my-2" />
                    <div className="d-flex justify-content-between fs-6 fw-bold text-primary">
                      <span>Tổng thanh toán</span>
                      <span>{formatPrice(totalAmount)}</span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="btn btn-primary w-100 fw-semibold"
                    disabled={submitting || (payingWithWallet && walletShortfall > 0)}
                  >
                    {submitting
                      ? 'Đang xử lý đơn hàng...'
                      : payingWithWallet && walletShortfall > 0
                        ? 'Số dư ví chưa đủ, hãy nạp thêm ở trên'
                        : payingWithWallet
                          ? `Thanh toán bằng ví (${formatPrice(totalAmount)})`
                          : `Đặt hàng ngay (${formatPrice(totalAmount)})`}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
