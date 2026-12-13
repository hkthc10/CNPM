import { useContext, useRef, useState } from 'react';
import { callGraphQL } from '../api';
import { AppContext } from '../context/AppContext';
import { INQUIRY_TYPES } from '../utils/roles';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function About() {
  const { user, showToast } = useContext(AppContext);
  const [nameDraft, setNameDraft] = useState(null);
  const [emailDraft, setEmailDraft] = useState(null);
  const [organization, setOrganization] = useState('');
  const [type, setType] = useState(INQUIRY_TYPES[0]);
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  const nameRef = useRef(null);
  const emailRef = useRef(null);
  const messageRef = useRef(null);

  const name = nameDraft ?? user?.name ?? '';
  const email = emailDraft ?? user?.email ?? '';

  const clearError = (field) => {
    setErrors((prev) => (prev[field] ? { ...prev, [field]: false } : prev));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!name.trim()) nextErrors.name = true;
    if (!email.trim() || !EMAIL_RE.test(email.trim())) nextErrors.email = true;
    if (!message.trim()) nextErrors.message = true;

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      if (nextErrors.name) {
        nameRef.current?.focus();
        showToast('Vui lòng nhập họ và tên liên hệ', 'warning');
      } else if (nextErrors.email) {
        emailRef.current?.focus();
        showToast('Vui lòng nhập email liên hệ hợp lệ', 'warning');
      } else {
        messageRef.current?.focus();
        showToast('Vui lòng nhập nội dung chi tiết cần hỗ trợ', 'warning');
      }
      return;
    }

    setErrors({});
    setSubmitting(true);
    setSubmittedSuccess(false);
    try {
      await callGraphQL(
        `mutation SubmitInquiry($name: String!, $email: String!, $organization: String, $type: String!, $message: String!) {
          submitInquiry(name: $name, email: $email, organization: $organization, type: $type, message: $message) { id }
        }`,
        { name: name.trim(), email: email.trim(), organization: organization.trim(), type, message: message.trim() }
      );
      setSubmittedSuccess(true);
      showToast('Đã gửi yêu cầu hỗ trợ / báo giá thành công!', 'success');
      setNameDraft(null);
      setEmailDraft(null);
      setOrganization('');
      setMessage('');
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <section className="hero-banner p-4 mb-4 rounded-4 border border-secondary-subtle">
        <span className="badge text-bg-primary mb-2 px-3 py-2">Chính sách bán hàng</span>
        <h1 className="h3 fw-bold mb-2">Chính sách Giao hàng, Bảo hành & Liên hệ B2B</h1>
        <p className="text-secondary small mb-0" style={{ maxWidth: 700 }}>
          TechShop cam kết sản phẩm chính hãng 100%, giá bán minh bạch, hỗ trợ xuất hóa đơn VAT cho doanh nghiệp và chính sách đổi trả rõ ràng.
        </p>
      </section>

      <div className="row g-3 mb-4">
        <div className="col-md-6">
          <div className="card h-100 bg-body-tertiary border-secondary-subtle">
            <div className="card-body">
              <h3 className="h6 fw-bold mb-1">1. Giao hàng nhanh & Miễn phí vận chuyển</h3>
              <p className="text-secondary small mb-0">
                Miễn phí vận chuyển toàn quốc cho đơn hàng từ 5.000.000 ₫ hoặc khi nhập mã <code>FREESHIP</code>. Giao nội thành trong 2–4 giờ.
              </p>
            </div>
          </div>
        </div>
        <div className="col-md-6">
          <div className="card h-100 bg-body-tertiary border-secondary-subtle">
            <div className="card-body">
              <h3 className="h6 fw-bold mb-1">2. Thanh toán linh hoạt</h3>
              <p className="text-secondary small mb-0">
                Hỗ trợ thanh toán khi nhận hàng (COD) hoặc chuyển khoản ngân hàng qua mã QR, áp dụng mã giảm giá <code>GIAM10</code>, <code>TECH500K</code> và <code>FREESHIP</code> ngay tại giỏ hàng.
              </p>
            </div>
          </div>
        </div>
        <div className="col-md-6">
          <div className="card h-100 bg-body-tertiary border-secondary-subtle">
            <div className="card-body">
              <h3 className="h6 fw-bold mb-1">3. Bảo hành chính hãng & Đổi trả 15 ngày</h3>
              <p className="text-secondary small mb-0">
                Bảo hành 12 tháng theo tiêu chuẩn nhà sản xuất, hỗ trợ 1 đổi 1 trong 15 ngày đầu nếu có lỗi phần cứng.
              </p>
            </div>
          </div>
        </div>
        <div className="col-md-6">
          <div className="card h-100 bg-body-tertiary border-secondary-subtle">
            <div className="card-body">
              <h3 className="h6 fw-bold mb-1">4. Chiết khấu đơn hàng Doanh nghiệp (B2B)</h3>
              <p className="text-secondary small mb-0">
                Cung cấp báo giá cạnh tranh và xuất hóa đơn VAT đầy đủ cho trường học, công ty mua số lượng lớn.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="card bg-body-tertiary border-secondary-subtle">
        <div className="card-header fw-semibold">Gửi yêu cầu hỗ trợ / Báo giá doanh nghiệp</div>
        <div className="card-body p-4">
          {submittedSuccess && (
            <div className="alert alert-success">Đã ghi nhận yêu cầu của bạn! Nhân viên TechShop sẽ phản hồi sớm nhất.</div>
          )}
          <form onSubmit={handleSubmit} noValidate className="row g-3">
            <div className="col-md-6">
              <label className="form-label">Họ và tên *</label>
              <input
                ref={nameRef}
                type="text"
                className={`form-control ${errors.name ? 'is-invalid' : ''}`}
                value={name}
                onChange={(e) => { setNameDraft(e.target.value); clearError('name'); }}
                placeholder="Nguyễn Văn A"
              />
            </div>
            <div className="col-md-6">
              <label className="form-label">Email liên hệ *</label>
              <input
                ref={emailRef}
                type="email"
                className={`form-control ${errors.email ? 'is-invalid' : ''}`}
                value={email}
                onChange={(e) => { setEmailDraft(e.target.value); clearError('email'); }}
                placeholder="ban@company.vn"
              />
            </div>
            <div className="col-md-6">
              <label className="form-label">Công ty / Đơn vị (nếu có)</label>
              <input type="text" className="form-control" value={organization} onChange={(e) => setOrganization(e.target.value)} placeholder="Tên công ty..." />
            </div>
            <div className="col-md-6">
              <label className="form-label">Chủ đề liên hệ</label>
              <select className="form-select" value={type} onChange={(e) => setType(e.target.value)}>
                {INQUIRY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="col-12">
              <label className="form-label">Nội dung chi tiết *</label>
              <textarea
                ref={messageRef}
                className={`form-control ${errors.message ? 'is-invalid' : ''}`}
                rows={4}
                value={message}
                onChange={(e) => { setMessage(e.target.value); clearError('message'); }}
                placeholder="Mã đơn hàng cần hỗ trợ hoặc danh sách thiết bị cần báo giá..."
              />
            </div>
            <div className="col-12">
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Đang gửi...' : 'Gửi yêu cầu'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
