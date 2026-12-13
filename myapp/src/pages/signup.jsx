import { Link, useNavigate } from 'react-router-dom';
import { useContext, useEffect, useRef, useState } from 'react';
import { callGraphQL } from '../api';
import { AppContext } from '../context/AppContext';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Signup() {
  const [step, setStep] = useState(1); // 1: Tạo tài khoản, 2: Thông tin giao hàng (không bắt buộc)
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const { setUser, theme, toggleTheme, showToast } = useContext(AppContext);
  const navigate = useNavigate();

  const nameRef = useRef(null);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const confirmPasswordRef = useRef(null);
  const phoneRef = useRef(null);

  useEffect(() => {
    if (step === 2) {
      phoneRef.current?.focus();
    }
  }, [step]);

  const clearError = (field) => {
    setErrors((prev) => (prev[field] ? { ...prev, [field]: false } : prev));
  };

  const handleSignup = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!name.trim()) nextErrors.name = true;
    if (!email.trim() || !EMAIL_RE.test(email.trim())) nextErrors.email = true;
    if (!password || password.length < 6) nextErrors.password = true;
    if (!confirmPassword || password !== confirmPassword) nextErrors.confirmPassword = true;

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      if (nextErrors.name) {
        nameRef.current?.focus();
        showToast('Vui lòng nhập họ và tên', 'warning');
      } else if (nextErrors.email) {
        emailRef.current?.focus();
        showToast(!email.trim() ? 'Vui lòng nhập địa chỉ email' : 'Địa chỉ email không hợp lệ', 'warning');
      } else if (nextErrors.password) {
        passwordRef.current?.focus();
        showToast(!password ? 'Vui lòng nhập mật khẩu' : 'Mật khẩu phải có ít nhất 6 ký tự', 'warning');
      } else {
        confirmPasswordRef.current?.focus();
        showToast(!confirmPassword ? 'Vui lòng nhập lại mật khẩu' : 'Mật khẩu nhập lại không khớp', 'warning');
      }
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      await callGraphQL(
        `mutation($name: String!, $email: String!, $password: String!) {
          signup(name: $name, email: $email, password: $password)
        }`,
        { name: name.trim(), email: email.trim(), password }
      );

      const sign = await callGraphQL(
        `mutation($tt: String!, $password: String!) {
          signin(tt: $tt, password: $password)
        }`,
        { tt: email.trim(), password }
      );
      sessionStorage.setItem('token', sign.signin);

      const data = await callGraphQL(`
        query {
          me { id name email phone address rank roleName balance }
        }
      `);

      setUser(data.me);
      showToast('Đăng ký thành công! Bạn có thể bổ sung địa chỉ giao hàng hoặc bỏ qua.', 'success');
      setStep(2);
    } catch (error) {
      const msg = (error.message || '').toLowerCase();
      if (msg.includes('email') && msg.includes('tên')) {
        setErrors({ name: true, email: true });
        nameRef.current?.focus();
      } else if (msg.includes('email')) {
        setErrors({ email: true });
        emailRef.current?.focus();
      } else if (msg.includes('mật khẩu')) {
        setErrors({ password: true });
        passwordRef.current?.focus();
      } else {
        setErrors({ name: true, email: true });
        nameRef.current?.focus();
      }
      showToast(error.message, 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveShipping = async (e) => {
    e.preventDefault();
    if (!phone.trim() && !address.trim()) {
      navigate('/');
      return;
    }
    setSubmitting(true);
    try {
      const data = await callGraphQL(
        `mutation UpdateProfile($name: String!, $phone: String, $address: String) {
          updateProfile(name: $name, phone: $phone, address: $address) {
            id name email phone address rank roleName balance
          }
        }`,
        { name: name.trim(), phone: phone.trim(), address: address.trim() }
      );
      if (data.updateProfile) setUser(data.updateProfile);
      showToast('Đã lưu thông tin giao hàng mặc định!', 'success');
      navigate('/');
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container min-vh-100 d-flex flex-column justify-content-center align-items-center py-4">
      <div className="w-100" style={{ maxWidth: 440 }}>
        <div className="d-flex justify-content-between align-items-center mb-3">
          <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => navigate('/')}>
            ← Trang chủ
          </button>
          <button type="button" className="btn btn-outline-secondary btn-sm" onClick={toggleTheme}>
            {theme === 'dark' ? '☀ Light' : '☾ Dark'}
          </button>
        </div>

        <div className="card bg-body-tertiary border-secondary-subtle shadow">
          <div className="card-body p-4">
            {step === 1 ? (
              <>
                <div className="text-center mb-4">
                  <h3 className="fw-bold mb-0">Đăng ký TechShop</h3>
                </div>

                <form onSubmit={handleSignup} noValidate>
                  <div className="mb-3">
                    <label htmlFor="signup-name" className="form-label">Họ và tên</label>
                    <input
                      ref={nameRef}
                      type="text"
                      className={`form-control ${errors.name ? 'is-invalid' : ''}`}
                      id="signup-name"
                      placeholder="Nguyễn Văn A"
                      value={name}
                      onChange={(e) => { setName(e.target.value); clearError('name'); }}
                      autoComplete="name"
                    />
                  </div>

                  <div className="mb-3">
                    <label htmlFor="signup-email" className="form-label">Email</label>
                    <input
                      ref={emailRef}
                      type="email"
                      className={`form-control ${errors.email ? 'is-invalid' : ''}`}
                      id="signup-email"
                      placeholder="ban@example.com"
                      value={email}
                      onChange={(e) => { setEmail(e.target.value); clearError('email'); }}
                      autoComplete="email"
                    />
                  </div>

                  <div className="mb-3">
                    <label htmlFor="signup-password" className="form-label">Mật khẩu (tối thiểu 6 ký tự)</label>
                    <input
                      ref={passwordRef}
                      type="password"
                      className={`form-control ${errors.password ? 'is-invalid' : ''}`}
                      id="signup-password"
                      placeholder="Tạo mật khẩu..."
                      value={password}
                      onChange={(e) => { setPassword(e.target.value); clearError('password'); }}
                      autoComplete="new-password"
                    />
                  </div>

                  <div className="mb-4">
                    <label htmlFor="signup-confirm" className="form-label">Nhập lại mật khẩu</label>
                    <input
                      ref={confirmPasswordRef}
                      type="password"
                      className={`form-control ${errors.confirmPassword ? 'is-invalid' : ''}`}
                      id="signup-confirm"
                      placeholder="Nhập lại mật khẩu..."
                      value={confirmPassword}
                      onChange={(e) => { setConfirmPassword(e.target.value); clearError('confirmPassword'); }}
                      autoComplete="new-password"
                    />
                  </div>

                  <button type="submit" className="btn btn-primary w-100" disabled={submitting}>
                    {submitting ? 'Đang tạo tài khoản...' : 'Đăng ký'}
                  </button>
                </form>

                <hr className="my-4" />
                <p className="text-center text-secondary small mb-0">
                  Đã có tài khoản?{' '}
                  <Link to="/signin" className="text-decoration-none fw-semibold">Đăng nhập</Link>
                </p>
              </>
            ) : (
              <>
                <div className="text-center mb-4">
                  <span className="badge text-bg-success fs-6 px-3 py-2 mb-2">✓ Bước 2/2</span>
                  <h4 className="fw-bold mb-0">Thông tin giao hàng mặc định</h4>
                </div>

                <form onSubmit={handleSaveShipping} noValidate>
                  <div className="mb-3">
                    <label htmlFor="ship-phone" className="form-label">Số điện thoại nhận hàng</label>
                    <input
                      ref={phoneRef}
                      type="tel"
                      className="form-control"
                      id="ship-phone"
                      placeholder="09xxxxxxxx"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      autoComplete="tel"
                    />
                  </div>

                  <div className="mb-4">
                    <label htmlFor="ship-address" className="form-label">Địa chỉ giao hàng mặc định</label>
                    <textarea
                      className="form-control"
                      id="ship-address"
                      rows={2}
                      placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành..."
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      autoComplete="street-address"
                    />
                  </div>

                  <div className="d-flex flex-column gap-2">
                    <button type="submit" className="btn btn-primary w-100" disabled={submitting}>
                      {submitting ? 'Đang lưu...' : 'Lưu & Bắt đầu mua sắm'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-secondary w-100"
                      onClick={() => navigate('/')}
                    >
                      Bỏ qua, điền sau
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
