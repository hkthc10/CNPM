import { Link } from 'react-router-dom';

const TEAM_MEMBERS = [
  { id: 'A52483', name: 'Nguyễn Bảo Duy' },
  { id: 'A52306', name: 'Nguyễn Hoài Nam' },
  { id: 'A52275', name: 'Bùi Nhật Anh' },
  { id: 'A52451', name: 'Bùi Thái Thịnh' },
  { id: 'A52479', name: 'Tạ Đức Minh' },
  { id: 'A52299', name: 'Thân Thanh Tuấn' },
];

export default function AboutUs() {
  return (
    <div>
      <section className="hero-banner p-4 p-md-5 mb-4 rounded-4 border border-secondary-subtle">
        <span className="badge text-bg-primary mb-2 px-3 py-2">Về chúng tôi</span>
        <h1 className="h2 fw-bold mb-2">TechShop - Website Bán hàng Công nghệ</h1>
        <p className="text-secondary mb-0" style={{ maxWidth: 680 }}>
          Đồ án môn Công nghệ Phần mềm xây dựng hệ thống thương mại điện tử hoàn chỉnh: giỏ hàng, thanh toán, quản lý đơn hàng, tồn kho và thống kê doanh thu.
        </p>
      </section>

      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className="card h-100 bg-body-tertiary border-secondary-subtle">
            <div className="card-body">
              <div className="small text-secondary mb-1">Đơn vị</div>
              <div className="fw-bold">Trường Đại học Thăng Long</div>
              <div className="small text-secondary">Khoa Toán – Tin học</div>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="card h-100 bg-body-tertiary border-secondary-subtle">
            <div className="card-body">
              <div className="small text-secondary mb-1">Giảng viên hướng dẫn</div>
              <div className="fw-bold">Phạm Ngọc Bích</div>
              <div className="small text-secondary">Bộ môn Công nghệ Phần mềm</div>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="card h-100 bg-body-tertiary border-secondary-subtle">
            <div className="card-body">
              <div className="small text-secondary mb-1">Công nghệ sử dụng</div>
              <div className="fw-bold">React + Bootstrap 5</div>
              <div className="small text-secondary">Apollo GraphQL & SQLite</div>
            </div>
          </div>
        </div>
      </div>

      <section className="card bg-body-tertiary border-secondary-subtle mb-4">
        <div className="card-header fw-bold">
          Thành viên thực hiện ({TEAM_MEMBERS.length} sinh viên)
        </div>
        <div className="card-body">
          <div className="row g-3">
            {TEAM_MEMBERS.map((member) => (
              <div className="col-12 col-sm-6 col-lg-4" key={member.id}>
                <div className="p-3 rounded-3 bg-body-secondary border border-secondary-subtle d-flex align-items-center gap-3">
                  <span className="badge text-bg-primary px-2 py-2">{member.id}</span>
                  <div className="fw-semibold">{member.name}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="d-flex flex-wrap gap-2">
        <Link to="/products" className="btn btn-primary btn-sm">
          Xem danh mục sản phẩm
        </Link>
        <Link to="/about" className="btn btn-outline-secondary btn-sm">
          Chính sách & Liên hệ
        </Link>
      </div>
    </div>
  );
}
