import { useContext, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { callGraphQL } from '../api';
import { AppContext } from '../context/AppContext';
import defaultImg from '../assets/DefaultImg.png';
import { formatImageSrc, formatPrice, parseColors } from '../utils/roles';

const RANK_BADGES = ['text-bg-warning', 'text-bg-secondary', 'text-bg-info'];

export default function Rankings() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [boardTab, setBoardTab] = useState('sold');
  const { isCompared, toggleCompare, addToCart, showToast } = useContext(AppContext);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await callGraphQL(`
          query {
            products {
              id name image category brand price stock soldCount colors views avgRating reviewCount featured
            }
          }
        `);
        if (!cancelled) setProducts(data.products || []);
      } catch (err) {
        if (!cancelled) showToast(err.message, 'danger');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [showToast]);

  const topSold = useMemo(
    () => [...products].sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0)).slice(0, 8),
    [products]
  );

  const topRated = useMemo(
    () =>
      [...products]
        .sort((a, b) => (b.avgRating || 0) - (a.avgRating || 0) || (b.soldCount || 0) - (a.soldCount || 0))
        .slice(0, 8),
    [products]
  );

  const categoryStats = useMemo(() => {
    const map = {};
    products.forEach((p) => {
      const cat = p.category || 'Khác';
      if (!map[cat]) map[cat] = { name: cat, count: 0, sold: 0 };
      map[cat].count += 1;
      map[cat].sold += Number(p.soldCount || 0);
    });
    return Object.values(map).sort((a, b) => b.sold - a.sold);
  }, [products]);

  const maxCatSold = Math.max(1, ...categoryStats.map((c) => c.sold));
  const displayedProducts = boardTab === 'sold' ? topSold : topRated;

  if (loading) {
    return (
      <div className="text-center py-5 text-secondary">
        <div className="spinner-border text-primary mb-3" role="status" />
        <p className="mb-0">Đang tổng hợp bảng xếp hạng...</p>
      </div>
    );
  }

  return (
    <div>
      <section className="hero-banner p-4 rounded-4 border border-secondary-subtle mb-4">
        <span className="badge text-bg-warning mb-2 px-3 py-2">Cập nhật liên tục</span>
        <h1 className="h2 fw-bold mb-2">Top Sản Phẩm Bán Chạy & Đánh Giá Cao</h1>
        <p className="text-secondary small mb-0">
          Thống kê trực tiếp từ doanh số thực tế và đánh giá của khách mua hàng tại TechShop.
        </p>
      </section>

      <div className="card bg-body-tertiary border-secondary-subtle mb-5">
        <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
          <span className="fw-bold">Bảng xếp hạng sản phẩm</span>
          <div className="btn-group btn-group-sm">
            <button type="button" className={`btn ${boardTab === 'sold' ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => setBoardTab('sold')}>
              Bán chạy nhất
            </button>
            <button type="button" className={`btn ${boardTab === 'rated' ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => setBoardTab('rated')}>
              ★ Đánh giá cao nhất
            </button>
          </div>
        </div>

        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead>
              <tr>
                <th style={{ width: 65 }} className="text-center">Hạng</th>
                <th>Sản phẩm</th>
                <th>Danh mục & Hãng</th>
                <th>Giá bán</th>
                <th className="text-center">Đã bán</th>
                <th className="text-center">Đánh giá</th>
                <th className="text-end">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {displayedProducts.map((p, idx) => (
                <tr key={p.id}>
                  <td className="text-center fw-bold">
                    {RANK_BADGES[idx] ? (
                      <span className={`badge ${RANK_BADGES[idx]}`}>#{idx + 1}</span>
                    ) : (
                      <span className="text-secondary small">#{idx + 1}</span>
                    )}
                  </td>
                  <td>
                    <div className="d-flex align-items-center gap-2">
                      <img src={formatImageSrc(p.image) || defaultImg} alt={p.name} className="rounded object-fit-cover border border-secondary-subtle" style={{ width: 46, height: 46 }} />
                      <Link to={`/itemDetail?id=${p.id}`} className="fw-semibold text-decoration-none">{p.name}</Link>
                    </div>
                  </td>
                  <td className="small">
                    <span className="badge text-bg-secondary me-1">{p.category}</span>
                    <span className="text-secondary">{p.brand}</span>
                  </td>
                  <td className="fw-semibold text-primary small text-nowrap">{formatPrice(p.price)}</td>
                  <td className="text-center small fw-semibold">{p.soldCount}</td>
                  <td className="text-center text-warning fw-semibold small text-nowrap">
                    ★ {p.avgRating > 0 ? p.avgRating.toFixed(1) : 'Mới'} ({p.reviewCount})
                  </td>
                  <td className="text-end text-nowrap">
                    <button
                      type="button"
                      className={`btn btn-sm me-2 ${isCompared(p.id) ? 'btn-primary' : 'btn-outline-secondary'}`}
                      onClick={() => toggleCompare(p.id)}
                    >
                      {isCompared(p.id) ? '✓ So sánh' : 'So sánh'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={Number(p.stock) <= 0}
                      onClick={() => addToCart(p, 1, parseColors(p.colors)[0])}
                    >
                      {Number(p.stock) <= 0 ? 'Hết hàng' : 'Mua'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card bg-body-tertiary border-secondary-subtle">
        <div className="card-header fw-bold">Doanh số theo Danh mục</div>
        <div className="card-body d-flex flex-column gap-3">
          {categoryStats.map((c) => {
            const pct = Math.round((c.sold / maxCatSold) * 100);
            return (
              <div key={c.name}>
                <div className="d-flex justify-content-between align-items-center small mb-1">
                  <Link to={`/products?category=${encodeURIComponent(c.name)}`} className="fw-semibold text-decoration-none">
                    {c.name} ({c.count} SP)
                  </Link>
                  <span className="text-secondary">Đã bán {c.sold} sản phẩm</span>
                </div>
                <div className="progress" style={{ height: 8 }}>
                  <div className="progress-bar bg-primary" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
