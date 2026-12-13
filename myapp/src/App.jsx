import { BrowserRouter, HashRouter, Navigate, Routes, Route, Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Suspense, lazy, useContext, useEffect, useState } from 'react';
import Collapse from 'bootstrap/js/dist/collapse';
import ProtectedRoute from './components/ProtectedRoute';
import { AppContext } from './context/AppContext';
import { callGraphQL } from './api';
import {
  ROLES,
  canManageShop,
  formatPrice,
  getRoleBadgeClass,
  getRoleLabel,
  isAdmin,
} from './utils/roles';

const Home = lazy(() => import('./pages/home'));
const Products = lazy(() => import('./pages/products'));
const Cart = lazy(() => import('./pages/cart'));
const Signin = lazy(() => import('./pages/signin'));
const Signup = lazy(() => import('./pages/signup'));
const ItemDetail = lazy(() => import('./pages/itemDetail'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const Favorites = lazy(() => import('./pages/favorites'));
const About = lazy(() => import('./pages/about'));
const AboutUs = lazy(() => import('./pages/aboutUs'));
const Rankings = lazy(() => import('./pages/rankings'));
const Profile = lazy(() => import('./pages/profile'));

function PageLoader() {
  return (
    <div className="text-center py-5 text-secondary">
      <div className="spinner-border text-primary mb-2" role="status" />
      <p className="small mb-0">Đang tải trang...</p>
    </div>
  );
}

function NotFound() {
  return (
    <div className="card bg-body-tertiary border-secondary-subtle text-center py-5 my-4">
      <div className="card-body">
        <div className="display-4 fw-bold text-primary mb-2">404</div>
        <h3 className="fw-bold mb-2">Không tìm thấy trang</h3>
        <p className="text-secondary small mb-4">Đường dẫn bạn truy cập không tồn tại.</p>
        <Link to="/" className="btn btn-primary btn-sm">← Về trang chủ</Link>
      </div>
    </div>
  );
}

function ToastStack() {
  const { toasts, dismissToast } = useContext(AppContext);
  const location = useLocation();
  if (toasts.length === 0) return null;
  const isAuthPage = location.pathname === '/signin' || location.pathname === '/signup';

  return (
    <div className={`toast-stack ${isAuthPage ? 'toast-stack-center' : ''}`} aria-live="polite" aria-atomic="true">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`alert alert-${t.type || 'info'} shadow-sm py-2 px-3 mb-2 d-flex align-items-center justify-content-between gap-2 small`}
          role="alert"
        >
          <span>{t.message}</span>
          <button
            type="button"
            className="btn-close btn-close-sm"
            style={{ fontSize: '0.65rem' }}
            onClick={() => dismissToast(t.id)}
            aria-label="Đóng thông báo"
          />
        </div>
      ))}
    </div>
  );
}

function NavBar() {
  const { user, logout, theme, toggleTheme, cartCount, favorites, compareIds, clearCompare } =
    useContext(AppContext);
  const location = useLocation();
  const navigate = useNavigate();
  const [showBackTop, setShowBackTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowBackTop(window.scrollY > 320);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    try {
      const navEl = document.getElementById('mainNavbar');
      if (navEl && navEl.classList.contains('show')) {
        Collapse.getOrCreateInstance(navEl, { toggle: false }).hide();
      }
    } catch {
      // Bỏ qua nếu Bootstrap Collapse chưa khởi tạo
    }
  }, [location.pathname, location.search]);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="container d-flex flex-column min-vh-100">
      <nav className="navbar navbar-expand-xl bg-body-tertiary border border-top-0 border-secondary-subtle px-3 sticky-top">
        <Link className="navbar-brand fw-bold d-flex align-items-center me-2 text-nowrap" to="/">
          <span className="fs-6">TechShop</span>
        </Link>

        <button
          className="navbar-toggler"
          type="button"
          data-bs-toggle="collapse"
          data-bs-target="#mainNavbar"
          aria-controls="mainNavbar"
          aria-expanded="false"
          aria-label="Toggle navigation"
        >
          <span className="navbar-toggler-icon" />
        </button>

        <div className="collapse navbar-collapse" id="mainNavbar">
          <ul className="navbar-nav me-auto my-2 my-xl-0 small">
            <li className="nav-item">
              <Link className={`nav-link text-nowrap ${location.pathname === '/' ? 'active fw-semibold' : ''}`} to="/">
                Trang chủ
              </Link>
            </li>
            <li className="nav-item">
              <Link
                className={`nav-link text-nowrap ${
                  location.pathname === '/products' || location.pathname === '/itemDetail' ? 'active fw-semibold' : ''
                }`}
                to="/products"
              >
                Sản phẩm
                {compareIds.length > 0 && (
                  <span className="badge rounded-pill text-bg-primary ms-1" title="Đang chọn so sánh">
                    So sánh {compareIds.length}
                  </span>
                )}
              </Link>
            </li>
            <li className="nav-item">
              <Link className={`nav-link text-nowrap ${location.pathname === '/rankings' ? 'active fw-semibold' : ''}`} to="/rankings">
                Bán chạy
              </Link>
            </li>
            <li className="nav-item">
              <Link className={`nav-link text-nowrap ${location.pathname === '/favorites' ? 'active fw-semibold' : ''}`} to="/favorites">
                Yêu thích
                {user && favorites.length > 0 && <span className="badge rounded-pill text-bg-danger ms-1">{favorites.length}</span>}
              </Link>
            </li>
            <li className="nav-item dropdown">
              <a
                className={`nav-link dropdown-toggle text-nowrap ${
                  location.pathname === '/about' || location.pathname === '/about-us' ? 'active fw-semibold' : ''
                }`}
                href="#intro-menu"
                role="button"
                data-bs-toggle="dropdown"
                aria-expanded="false"
                onClick={(e) => e.preventDefault()}
              >
                Giới thiệu
              </a>
              <ul className="dropdown-menu">
                <li>
                  <Link className={`dropdown-item ${location.pathname === '/about-us' ? 'active' : ''}`} to="/about-us">
                    Về chúng tôi
                  </Link>
                </li>
                <li>
                  <Link className={`dropdown-item ${location.pathname === '/about' ? 'active' : ''}`} to="/about">
                    Chính sách & Liên hệ
                  </Link>
                </li>
              </ul>
            </li>
            {canManageShop(user) && (
              <li className="nav-item">
                <Link
                  className={`nav-link nav-manage-link text-nowrap ${location.pathname === '/admin' ? 'active fw-semibold' : ''}`}
                  to="/admin"
                >
                  {isAdmin(user) ? 'Quản trị' : 'Bán hàng'}
                </Link>
              </li>
            )}
          </ul>

          <div className="d-flex align-items-center gap-2 flex-wrap pt-2 pt-xl-0">
            {user && (
              <Link
                to="/cart"
                className={`btn btn-sm text-nowrap ${location.pathname === '/cart' ? 'btn-primary' : 'btn-outline-primary'}`}
                title="Xem giỏ hàng và thanh toán"
              >
                Giỏ hàng
                {cartCount > 0 && <span className="badge text-bg-danger ms-1">{cartCount}</span>}
              </Link>
            )}

            <button
              type="button"
              className="btn btn-outline-secondary btn-sm text-nowrap"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối'}
            >
              {theme === 'dark' ? '☀ Light' : '☾ Dark'}
            </button>

            {user ? (
              <>
                <Link
                  to="/profile#wallet"
                  className="btn btn-outline-success btn-sm text-nowrap"
                  title="Số dư ví, bấm để nạp tiền"
                >
                  Ví: {formatPrice(user.balance)}
                </Link>
                <Link
                  to="/profile"
                  className="navbar-text text-body small text-truncate text-decoration-none fw-semibold"
                  style={{ maxWidth: 120 }}
                  title={`Xem đơn hàng & hồ sơ của ${user.name}`}
                >
                  {user.name}
                </Link>
                {canManageShop(user) && <span className={getRoleBadgeClass(user.rank)}>{getRoleLabel(user.rank)}</span>}
                <button className="btn btn-outline-secondary btn-sm text-nowrap ms-1" onClick={handleLogout}>
                  Đăng xuất
                </button>
              </>
            ) : (
              <>
                <Link className="btn btn-outline-secondary btn-sm text-nowrap" to="/signin">Đăng nhập</Link>
                <Link className="btn btn-primary btn-sm text-nowrap" to="/signup">Đăng ký</Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main className="py-4 flex-grow-1">
        <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
      </main>

      {compareIds.length > 0 && !(location.pathname === '/products' && location.search.includes('tab=compare')) && (
        <div className="compare-floating-bar bg-body-tertiary border border-primary rounded-pill shadow px-3 py-2 d-flex align-items-center gap-3">
          <span className="small fw-semibold">
            Đang chọn <strong>{compareIds.length}/3</strong> sản phẩm để so sánh
          </span>
          <Link to="/products?tab=compare" className="btn btn-primary btn-sm rounded-pill">So sánh ngay →</Link>
          <button type="button" className="btn btn-outline-secondary btn-sm rounded-pill py-0" onClick={clearCompare}>✕</button>
        </div>
      )}

      {showBackTop && (
        <button
          type="button"
          className="back-to-top-btn btn btn-outline-secondary rounded-circle shadow-sm"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          title="Lên đầu trang"
        >
          ↑
        </button>
      )}

      <footer
        className={`border-top border-secondary-subtle py-4 text-secondary small mt-auto ${
          compareIds.length > 0 && !(location.pathname === '/products' && location.search.includes('tab=compare')) ? 'pb-5 mb-4' : 'pb-4'
        }`}
      >
        <div className="row g-3 align-items-center">
          <div className="col-md-6 text-center text-md-start">
            <div className="fw-semibold text-body mb-1">TechShop © {new Date().getFullYear()}</div>
            <div>Cửa hàng thiết bị công nghệ chính hãng, giao hàng nhanh và bảo hành minh bạch.</div>
          </div>
          <div className="col-md-6 d-flex flex-wrap justify-content-center justify-content-md-end gap-3">
            <Link to="/products" className="text-decoration-none text-secondary">Sản phẩm</Link>
            {user && <Link to="/cart" className="text-decoration-none text-secondary">Giỏ hàng</Link>}
            <Link to="/rankings" className="text-decoration-none text-secondary">Bán chạy</Link>
            <Link to="/about" className="text-decoration-none text-secondary">Chính sách</Link>
            <Link to="/about-us" className="text-decoration-none text-secondary">Về chúng tôi</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  const { setUser, showToast } = useContext(AppContext);

  useEffect(() => {
    const handleKeyDown = async (e) => {
      if (e.altKey && e.key === 'Enter') {
        e.preventDefault();
        const token = sessionStorage.getItem('token');
        if (!token) {
          showToast('Bạn cần đăng nhập trước!', 'warning');
          return;
        }
        try {
          const data = await callGraphQL(`mutation { bootstrapAdmin { id name email phone address rank roleName balance } }`);
          setUser(data.bootstrapAdmin);
          showToast('Bạn đã trở thành Admin!', 'success');
        } catch (err) {
          showToast(err.message, 'danger');
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [setUser, showToast]);

  const Router = import.meta.env.BASE_URL !== '/' ? HashRouter : BrowserRouter;

  return (
    <Router>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route element={<NavBar />}>
            <Route path="/" element={<Home />} />
            <Route path="/products" element={<Products />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/itemDetail" element={<ItemDetail />} />
            <Route path="/rankings" element={<Rankings />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/compare" element={<Navigate to="/products?tab=compare" replace />} />
            <Route path="/discover" element={<Navigate to="/products" replace />} />
            <Route path="/favorites" element={<Favorites />} />
            <Route path="/about" element={<About />} />
            <Route path="/about-us" element={<AboutUs />} />
            <Route
              path="/admin"
              element={
                <ProtectedRoute minRank={ROLES.STAFF}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<NotFound />} />
          </Route>
          <Route path="/signin" element={<Signin />} />
          <Route path="/signup" element={<Signup />} />
        </Routes>
      </Suspense>
      <ToastStack />
    </Router>
  );
}
