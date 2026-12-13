import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { callGraphQL } from '../api';
import { AppContext } from '../context/AppContext';
import {
  SIMULATED_BANKS,
  TOPUP_PRESETS,
  TOPUP_SOURCES,
  formatDate,
  formatPrice,
  getOrderStatusBadge,
  getRoleBadgeClass,
  getRoleLabel,
  isWalletPaymentMethod,
} from '../utils/roles';

export default function Profile() {
  const { user, setUser, refreshUser, loadingUser, cartCount, favorites, showToast } = useContext(AppContext);
  const [products, setProducts] = useState([]);
  const [allReviews, setAllReviews] = useState([]);
  const [myOrders, setMyOrders] = useState([]);
  const [walletTxs, setWalletTxs] = useState([]);
  const [loading, setLoading] = useState(true);

  // Nạp tiền ví TechShop (mô phỏng)
  const [topUpAmount, setTopUpAmount] = useState('10000000');
  const [topUpSource, setTopUpSource] = useState('bank');
  const [bankName, setBankName] = useState(SIMULATED_BANKS[0]);
  const [accountNumber, setAccountNumber] = useState('');
  const [toppingUp, setToppingUp] = useState(false);

  const [displayNameDraft, setDisplayNameDraft] = useState(null);
  const [phoneDraft, setPhoneDraft] = useState(null);
  const [addressDraft, setAddressDraft] = useState(null);
  const displayName = displayNameDraft ?? user?.name ?? '';
  const phone = phoneDraft ?? user?.phone ?? '';
  const address = addressDraft ?? user?.address ?? '';
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [savingProfile, setSavingProfile] = useState(false);

  const nameRef = useRef(null);
  const currentPasswordRef = useRef(null);
  const newPasswordRef = useRef(null);
  const confirmNewPasswordRef = useRef(null);

  const clearError = (field) => {
    setErrors((prev) => (prev[field] ? { ...prev, [field]: false } : prev));
  };

  const fetchData = async (hasUser) => {
    try {
      const data = await callGraphQL(`
        query {
          products { id name }
          allReviews { id productId authorName rating comment createdAt }
          ${
            hasUser
              ? `myOrders { id orderCode totalAmount paymentMethod status createdAt items { id productName color quantity lineTotal } }
                 myWalletTransactions { id type amount balanceAfter description method createdAt }`
              : ''
          }
        }
      `);
      setProducts(data.products || []);
      setAllReviews(data.allReviews || []);
      setMyOrders(data.myOrders || []);
      setWalletTxs(data.myWalletTransactions || []);
    } catch {
      // Bỏ qua
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await callGraphQL(`
          query {
            products { id name }
            allReviews { id productId authorName rating comment createdAt }
            ${
              user
                ? `myOrders { id orderCode totalAmount paymentMethod status createdAt items { id productName color quantity lineTotal } }
                   myWalletTransactions { id type amount balanceAfter description method createdAt }`
                : ''
            }
          }
        `);
        if (!cancelled) {
          setProducts(data.products || []);
          setAllReviews(data.allReviews || []);
          setMyOrders(data.myOrders || []);
          setWalletTxs(data.myWalletTransactions || []);
        }
      } catch {
        // Bỏ qua
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [user]);

  const handleTopUp = async (e) => {
    e.preventDefault();
    const numeric = Math.round(Number(String(topUpAmount || '').replace(/[^\d]/g, '')));
    if (!Number.isFinite(numeric) || numeric < 10000) {
      showToast('Số tiền nạp tối thiểu là 10.000 ₫', 'warning');
      return;
    }
    if (numeric > 500000000) {
      showToast('Số tiền nạp mỗi lần tối đa 500.000.000 ₫', 'warning');
      return;
    }
    const sourceObj = TOPUP_SOURCES.find((s) => s.id === topUpSource) || TOPUP_SOURCES[0];
    setToppingUp(true);
    try {
      const data = await callGraphQL(
        `mutation TopUpWallet($amount: Int!, $method: String, $bankName: String, $accountNumber: String) {
          topUpWallet(amount: $amount, method: $method, bankName: $bankName, accountNumber: $accountNumber) {
            id name email phone address rank roleName balance
          }
        }`,
        {
          amount: numeric,
          method: sourceObj.label,
          bankName: topUpSource === 'bank' ? bankName : sourceObj.label,
          accountNumber: topUpSource === 'bank' ? accountNumber.trim() : '',
        }
      );
      if (data.topUpWallet) setUser(data.topUpWallet);
      await fetchData(true);
      showToast(`Nạp thành công ${formatPrice(numeric)} vào Ví TechShop!`, 'success');
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      setToppingUp(false);
    }
  };

  const myReviews = useMemo(() => {
    if (!user) return [];
    return allReviews.filter((r) => (r.authorName || '').toLowerCase() === (user.name || '').toLowerCase());
  }, [allReviews, user]);

  const handleCancelOrder = async (order) => {
    const refunded = isWalletPaymentMethod(order.paymentMethod);
    const confirmMsg = refunded
      ? `Bạn có chắc chắn muốn hủy đơn hàng ${order.orderCode}? Số tiền ${formatPrice(order.totalAmount)} sẽ được hoàn lại vào Ví TechShop.`
      : `Bạn có chắc chắn muốn hủy đơn hàng ${order.orderCode}?`;
    if (!window.confirm(confirmMsg)) return;
    try {
      await callGraphQL(`mutation CancelOrder($id: ID!) { cancelMyOrder(id: $id) }`, { id: order.id });
      if (refunded) {
        await refreshUser();
        showToast(`Đã hủy đơn ${order.orderCode} và hoàn ${formatPrice(order.totalAmount)} vào Ví TechShop!`, 'success');
      } else {
        showToast(`Đã hủy đơn hàng ${order.orderCode}`, 'info');
      }
      fetchData(Boolean(user));
    } catch (err) {
      showToast(err.message, 'danger');
    }
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!displayName.trim()) nextErrors.displayName = true;
    if (newPassword) {
      if (newPassword.length < 6) nextErrors.newPassword = true;
      if (newPassword !== confirmNewPassword) nextErrors.confirmNewPassword = true;
      if (!currentPassword) nextErrors.currentPassword = true;
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      if (nextErrors.displayName) {
        nameRef.current?.focus();
        showToast('Tên hiển thị không được để trống', 'warning');
      } else if (nextErrors.currentPassword) {
        currentPasswordRef.current?.focus();
        showToast('Vui lòng nhập mật khẩu hiện tại', 'warning');
      } else if (nextErrors.newPassword) {
        newPasswordRef.current?.focus();
        showToast('Mật khẩu mới phải ≥ 6 ký tự', 'warning');
      } else {
        confirmNewPasswordRef.current?.focus();
        showToast('Mật khẩu mới nhập lại không khớp', 'warning');
      }
      return;
    }

    setErrors({});
    setSavingProfile(true);
    try {
      const data = await callGraphQL(
        `mutation UpdateProfile($name: String!, $phone: String, $address: String, $currentPassword: String, $newPassword: String) {
          updateProfile(name: $name, phone: $phone, address: $address, currentPassword: $currentPassword, newPassword: $newPassword) {
            id name email phone address rank roleName balance
          }
        }`,
        {
          name: displayName.trim(),
          phone: phone.trim(),
          address: address.trim(),
          currentPassword: currentPassword || null,
          newPassword: newPassword || null,
        }
      );
      if (data.updateProfile) setUser(data.updateProfile);
      setDisplayNameDraft(null);
      setPhoneDraft(null);
      setAddressDraft(null);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      await fetchData(true);
      showToast('Đã lưu thông tin giao hàng & tài khoản!', 'success');
    } catch (err) {
      const msg = (err.message || '').toLowerCase();
      if (msg.includes('mật khẩu hiện tại')) {
        setErrors({ currentPassword: true });
        currentPasswordRef.current?.focus();
      } else if (msg.includes('tên')) {
        setErrors({ displayName: true });
        nameRef.current?.focus();
      }
      showToast(err.message, 'danger');
    } finally {
      setSavingProfile(false);
    }
  };

  if (loadingUser) {
    return (
      <div className="text-center py-5 text-secondary">
        <div className="spinner-border text-primary mb-2" role="status" />
        <p className="small mb-0">Đang tải thông tin tài khoản...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="card bg-body-tertiary border-secondary-subtle text-center py-5">
        <div className="card-body">
          <h4 className="fw-bold mb-2">Bạn chưa đăng nhập</h4>
          <p className="text-secondary small mb-3">Đăng nhập để theo dõi lịch sử đơn hàng và quản lý tài khoản.</p>
          <Link to="/signin" className="btn btn-primary btn-sm">Đăng nhập ngay</Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="card bg-body-tertiary border-secondary-subtle mb-4">
        <div className="card-body p-4">
          <div className="row align-items-center g-3">
            <div className="col-md-7">
              <div className="d-flex align-items-center gap-2">
                <span className="badge text-bg-primary fs-6 px-3 py-2">{user.name?.slice(0, 1).toUpperCase() || 'U'}</span>
                <div>
                  <h2 className="h4 fw-bold mb-0">{user.name}</h2>
                  <div className="text-secondary small">{user.email}</div>
                </div>
                <span className={`${getRoleBadgeClass(user.rank)} ms-2`}>{getRoleLabel(user.rank)}</span>
              </div>
            </div>
            <div className="col-md-5">
              <div className="row g-2 text-center">
                <div className="col-4">
                  <div className="p-2 rounded bg-body-secondary">
                    <div className="fw-bold fs-5 text-success">{myOrders.length}</div>
                    <div className="small text-secondary">Đơn hàng</div>
                  </div>
                </div>
                <div className="col-4">
                  <Link to="/cart" className="d-block p-2 rounded bg-body-secondary text-decoration-none">
                    <div className="fw-bold fs-5 text-primary">{cartCount}</div>
                    <div className="small text-secondary">Giỏ hàng</div>
                  </Link>
                </div>
                <div className="col-4">
                  <Link to="/favorites" className="d-block p-2 rounded bg-body-secondary text-decoration-none">
                    <div className="fw-bold fs-5 text-danger">{favorites.length}</div>
                    <div className="small text-secondary">Yêu thích</div>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Ví TechShop & Nạp tiền (Mô phỏng) */}
      <div id="wallet" className="card bg-body-tertiary border-success border-opacity-50 mb-4">
        <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
          <span className="fw-bold">Ví TechShop &amp; Nạp tiền</span>
          <span className="badge text-bg-success fs-6">Số dư: {formatPrice(user.balance)}</span>
        </div>
        <div className="card-body">
          <div className="row g-4">
            <div className="col-lg-5">
              <form onSubmit={handleTopUp} className="d-flex flex-column gap-3" noValidate>
                <div>
                  <label className="form-label small fw-semibold">Chọn nhanh mệnh giá nạp</label>
                  <div className="d-flex flex-wrap gap-2">
                    {TOPUP_PRESETS.map((val) => {
                      const active = Number(topUpAmount) === val;
                      return (
                        <button
                          key={val}
                          type="button"
                          className={`btn btn-sm ${active ? 'btn-success' : 'btn-outline-success'}`}
                          onClick={() => setTopUpAmount(String(val))}
                        >
                          +{formatPrice(val)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="form-label small fw-semibold">Số tiền muốn nạp (VNĐ)</label>
                  <input
                    type="number"
                    min={10000}
                    max={500000000}
                    step={10000}
                    className="form-control form-control-sm"
                    value={topUpAmount}
                    onChange={(e) => setTopUpAmount(e.target.value)}
                    placeholder="VD: 10000000"
                  />
                </div>

                <div>
                  <label className="form-label small fw-semibold">Nguồn tiền</label>
                  <select
                    className="form-select form-select-sm"
                    value={topUpSource}
                    onChange={(e) => setTopUpSource(e.target.value)}
                  >
                    {TOPUP_SOURCES.map((s) => (
                      <option key={s.id} value={s.id}>{s.label}</option>
                    ))}
                  </select>
                </div>

                {topUpSource === 'bank' && (
                  <div className="row g-2">
                    <div className="col-sm-6">
                      <label className="form-label small">Ngân hàng</label>
                      <select
                        className="form-select form-select-sm"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                      >
                        {SIMULATED_BANKS.map((b) => (
                          <option key={b} value={b}>{b}</option>
                        ))}
                      </select>
                    </div>
                    <div className="col-sm-6">
                      <label className="form-label small">Số tài khoản (không bắt buộc)</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="VD: 190368889999"
                        value={accountNumber}
                        onChange={(e) => setAccountNumber(e.target.value)}
                      />
                    </div>
                  </div>
                )}

                <button type="submit" className="btn btn-success btn-sm fw-semibold" disabled={toppingUp}>
                  {toppingUp
                    ? 'Đang xử lý nạp tiền...'
                    : `Nạp tiền ngay (${formatPrice(Number(topUpAmount) || 0)})`}
                </button>
              </form>
            </div>

            <div className="col-lg-7">
              <div className="fw-semibold small mb-2">Lịch sử giao dịch ví ({walletTxs.length})</div>
              {walletTxs.length === 0 ? (
                <div className="p-4 rounded bg-body-secondary text-center text-secondary small">
                  Chưa có giao dịch ví nào.
                </div>
              ) : (
                <div className="table-responsive" style={{ maxHeight: 280, overflowY: 'auto' }}>
                  <table className="table table-sm table-hover align-middle mb-0 small">
                    <thead>
                      <tr>
                        <th>Loại</th>
                        <th>Nội dung</th>
                        <th className="text-end">Biến động</th>
                        <th className="text-end">Số dư sau</th>
                      </tr>
                    </thead>
                    <tbody>
                      {walletTxs.map((tx) => {
                        const isPositive = Number(tx.amount) >= 0;
                        const badgeClass =
                          tx.type === 'Nạp tiền'
                            ? 'text-bg-success'
                            : tx.type === 'Hoàn tiền'
                              ? 'text-bg-info'
                              : 'text-bg-danger';
                        return (
                          <tr key={tx.id}>
                            <td className="text-nowrap">
                              <span className={`badge ${badgeClass}`}>{tx.type}</span>
                              <div className="text-secondary" style={{ fontSize: '0.72rem' }}>
                                {formatDate(tx.createdAt)}
                              </div>
                            </td>
                            <td>{tx.description}</td>
                            <td
                              className={`text-end fw-semibold text-nowrap ${
                                isPositive ? 'text-success' : 'text-danger'
                              }`}
                            >
                              {isPositive ? '+' : '-'}
                              {formatPrice(Math.abs(Number(tx.amount)))}
                            </td>
                            <td className="text-end text-nowrap text-secondary">
                              {formatPrice(tx.balanceAfter)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Lịch sử đơn hàng */}
      <div className="card bg-body-tertiary border-secondary-subtle mb-4">
        <div className="card-header fw-bold">Lịch sử đơn hàng của bạn ({myOrders.length})</div>
        <div className="card-body">
          {loading ? (
            <div className="text-secondary small">Đang tải...</div>
          ) : myOrders.length === 0 ? (
            <div className="text-center py-3">
              <p className="text-secondary small mb-2">Bạn chưa có đơn hàng nào.</p>
              <Link to="/products" className="btn btn-outline-primary btn-sm">Mua sắm ngay →</Link>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0 small">
                <thead>
                  <tr>
                    <th>Mã đơn</th>
                    <th>Sản phẩm</th>
                    <th>Tổng tiền</th>
                    <th>Trạng thái</th>
                    <th className="text-end">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {myOrders.map((o) => (
                    <tr key={o.id}>
                      <td>
                        <div className="fw-bold">{o.orderCode}</div>
                        <div className="text-secondary">{formatDate(o.createdAt)}</div>
                      </td>
                      <td>
                        {o.items.map((it) => (
                          <div key={it.id}>
                            {it.productName}
                            {it.color ? <span className="text-secondary"> ({it.color})</span> : null}{' '}
                            <strong>× {it.quantity}</strong>
                          </div>
                        ))}
                        <div className="text-secondary">{o.paymentMethod}</div>
                      </td>
                      <td className="fw-bold text-primary text-nowrap">{formatPrice(o.totalAmount)}</td>
                      <td><span className={getOrderStatusBadge(o.status)}>{o.status}</span></td>
                      <td className="text-end">
                        {o.status === 'Chờ xác nhận' ? (
                          <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => handleCancelOrder(o)}>
                            Hủy đơn
                          </button>
                        ) : (
                          <span className="text-secondary">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <div className="row g-4">
        <div className="col-lg-5">
          <div className="card bg-body-tertiary border-secondary-subtle h-100">
            <div className="card-header fw-bold">Thông tin giao hàng & Tài khoản</div>
            <div className="card-body">
              <form onSubmit={handleUpdateProfile} className="d-flex flex-column gap-3" noValidate>
                <div>
                  <label className="form-label small">Họ và tên</label>
                  <input
                    ref={nameRef}
                    type="text"
                    className={`form-control form-control-sm ${errors.displayName ? 'is-invalid' : ''}`}
                    value={displayName}
                    onChange={(e) => { setDisplayNameDraft(e.target.value); clearError('displayName'); }}
                    required
                  />
                </div>
                <div>
                  <label className="form-label small">Số điện thoại nhận hàng</label>
                  <input type="tel" className="form-control form-control-sm" value={phone} onChange={(e) => setPhoneDraft(e.target.value)} placeholder="09xxxxxxxx" />
                </div>
                <div>
                  <label className="form-label small">Địa chỉ giao hàng mặc định</label>
                  <textarea className="form-control form-control-sm" rows={2} value={address} onChange={(e) => setAddressDraft(e.target.value)} placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành..." />
                </div>
                <hr className="my-1" />
                <div className="small text-secondary">Đổi mật khẩu (bỏ trống nếu không đổi):</div>
                <div>
                  <label className="form-label small">Mật khẩu hiện tại</label>
                  <input
                    ref={currentPasswordRef}
                    type="password"
                    className={`form-control form-control-sm ${errors.currentPassword ? 'is-invalid' : ''}`}
                    value={currentPassword}
                    onChange={(e) => { setCurrentPassword(e.target.value); clearError('currentPassword'); }}
                    autoComplete="current-password"
                  />
                </div>
                <div>
                  <label className="form-label small">Mật khẩu mới (≥ 6 ký tự)</label>
                  <input
                    ref={newPasswordRef}
                    type="password"
                    className={`form-control form-control-sm ${errors.newPassword ? 'is-invalid' : ''}`}
                    value={newPassword}
                    onChange={(e) => { setNewPassword(e.target.value); clearError('newPassword'); }}
                    autoComplete="new-password"
                  />
                </div>
                <div>
                  <label className="form-label small">Nhập lại mật khẩu mới</label>
                  <input
                    ref={confirmNewPasswordRef}
                    type="password"
                    className={`form-control form-control-sm ${errors.confirmNewPassword ? 'is-invalid' : ''}`}
                    value={confirmNewPassword}
                    onChange={(e) => { setConfirmNewPassword(e.target.value); clearError('confirmNewPassword'); }}
                    autoComplete="new-password"
                  />
                </div>
                <button type="submit" className="btn btn-primary btn-sm" disabled={savingProfile}>
                  {savingProfile ? 'Đang lưu...' : 'Lưu thay đổi'}
                </button>
              </form>
            </div>
          </div>
        </div>

        <div className="col-lg-7">
          <div className="card bg-body-tertiary border-secondary-subtle h-100">
            <div className="card-header fw-bold">★ Đánh giá bạn đã đóng góp ({myReviews.length})</div>
            <div className="card-body">
              {loading ? (
                <div className="text-secondary small">Đang tải...</div>
              ) : myReviews.length === 0 ? (
                <div className="text-center py-4">
                  <p className="text-secondary small mb-3">Bạn chưa viết đánh giá nào.</p>
                  <Link to="/products" className="btn btn-outline-primary btn-sm">Khám phá sản phẩm →</Link>
                </div>
              ) : (
                <div className="d-flex flex-column gap-2">
                  {myReviews.map((rev) => {
                    const prod = products.find((p) => String(p.id) === String(rev.productId));
                    return (
                      <div key={rev.id} className="p-3 rounded bg-body-secondary border border-secondary-subtle">
                        <div className="d-flex justify-content-between align-items-center mb-1">
                          <Link to={`/itemDetail?id=${rev.productId}`} className="fw-semibold text-decoration-none small">
                            {prod ? prod.name : `Sản phẩm #${rev.productId}`}
                          </Link>
                          <span className="text-warning small">{'★'.repeat(rev.rating)} • {formatDate(rev.createdAt)}</span>
                        </div>
                        <p className="small mb-0">{rev.comment}</p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
