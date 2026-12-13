import { Link, useNavigate } from 'react-router-dom';
import { useContext, useRef, useState } from 'react';
import { callGraphQL } from '../api';
import { AppContext } from '../context/AppContext';

export default function Signin() {
  const [tt, setTT] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const { setUser, theme, toggleTheme, showToast } = useContext(AppContext);
  const navigate = useNavigate();

  const ttRef = useRef(null);
  const passwordRef = useRef(null);

  const clearError = (field) => {
    setErrors((prev) => (prev[field] ? { ...prev, [field]: false } : prev));
  };

  const handleSignin = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!tt.trim()) nextErrors.tt = true;
    if (!password) nextErrors.password = true;

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      if (nextErrors.tt) {
        ttRef.current?.focus();
        showToast('Vui lòng nhập tên hoặc email', 'warning');
      } else {
        passwordRef.current?.focus();
        showToast('Vui lòng nhập mật khẩu', 'warning');
      }
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const sign = await callGraphQL(
        `
          mutation($tt: String!, $password: String!) {
            signin(tt: $tt, password: $password)
          }
        `,
        { tt: tt.trim(), password }
      );

      sessionStorage.setItem('token', sign.signin);

      const data = await callGraphQL(`
        query {
          me {
            id
            name
            email
            phone
            address
            rank
            roleName
            balance
          }
        }
      `);

      if (!data.me) {
        throw new Error('Không thể tải thông tin tài khoản');
      }

      setUser(data.me);
      showToast('Đăng nhập thành công!', 'success');
      navigate('/');
    } catch (error) {
      sessionStorage.removeItem('token');
      setErrors({ tt: true, password: true });
      ttRef.current?.focus();
      showToast(error.message, 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container min-vh-100 d-flex flex-column justify-content-center align-items-center py-4">
      <div className="w-100" style={{ maxWidth: 420 }}>
        <div className="d-flex justify-content-between align-items-center mb-3">
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm"
            onClick={() => navigate('/')}
          >
            ← Trang chủ
          </button>
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm"
            onClick={toggleTheme}
          >
            {theme === 'dark' ? '☀ Light' : '☾ Dark'}
          </button>
        </div>

        <div className="card bg-body-tertiary border-secondary-subtle shadow">
          <div className="card-body p-4">
            <div className="text-center mb-4">
              <h3 className="fw-bold mb-0">Đăng nhập TechShop</h3>
            </div>

            <form onSubmit={handleSignin} noValidate>
              <div className="mb-3">
                <label htmlFor="signin-tt" className="form-label">
                  Tên hoặc Email
                </label>
                <input
                  ref={ttRef}
                  type="text"
                  className={`form-control ${errors.tt ? 'is-invalid' : ''}`}
                  id="signin-tt"
                  placeholder="Nhập tên hoặc email..."
                  value={tt}
                  onChange={(e) => {
                    setTT(e.target.value);
                    clearError('tt');
                  }}
                  autoComplete="username"
                />
              </div>

              <div className="mb-4">
                <label htmlFor="signin-password" className="form-label">
                  Mật khẩu
                </label>
                <div className="input-group">
                  <input
                    ref={passwordRef}
                    type={showPassword ? 'text' : 'password'}
                    className={`form-control ${errors.password ? 'is-invalid' : ''}`}
                    id="signin-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      clearError('password');
                    }}
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setShowPassword((prev) => !prev)}
                    title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {showPassword ? 'Ẩn' : 'Hiện'}
                  </button>
                </div>
              </div>

              <button type="submit" className="btn btn-primary w-100" disabled={submitting}>
                {submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
              </button>
            </form>

            <hr className="my-4" />
            <p className="text-center text-secondary small mb-0">
              Chưa có tài khoản?{' '}
              <Link to="/signup" className="text-decoration-none fw-semibold">
                Đăng ký ngay
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
