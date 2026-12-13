import { useContext } from 'react';
import { Link } from 'react-router-dom';
import { AppContext } from '../context/AppContext';

export default function ProtectedRoute({ minRank, children }) {
  const { user, loadingUser } = useContext(AppContext);

  if (loadingUser) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-primary" role="status" />
        <p className="mt-3 text-secondary">Đang tải...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="card bg-body-tertiary border-secondary-subtle text-center p-4 mx-auto my-5" style={{ maxWidth: 460 }}>
        <div className="card-body">
          <h4 className="card-title mb-2">Yêu cầu đăng nhập</h4>
          <p className="text-secondary mb-4">Vui lòng đăng nhập để tiếp tục.</p>
          <div className="d-flex justify-content-center gap-2">
            <Link to="/signin" className="btn btn-primary">
              Đăng nhập
            </Link>
            <Link to="/" className="btn btn-outline-secondary">
              Về trang chủ
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (Number(user.rank ?? 0) < minRank) {
    return (
      <div className="card bg-body-tertiary border-danger-subtle text-center p-4 mx-auto my-5" style={{ maxWidth: 460 }}>
        <div className="card-body">
          <h4 className="card-title text-danger mb-2">403 — Không có quyền truy cập</h4>
          <p className="text-secondary mb-4">Bạn không có quyền truy cập trang này.</p>
          <Link to="/" className="btn btn-outline-secondary">
            ← Quay lại trang chủ
          </Link>
        </div>
      </div>
    );
  }

  return children;
}
