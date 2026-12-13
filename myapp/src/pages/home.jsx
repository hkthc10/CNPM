import { useContext, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { callGraphQL } from '../api';
import Item from '../components/item';
import defaultImg from '../assets/DefaultImg.png';
import { AppContext } from '../context/AppContext';
import { formatImageSrc, formatPrice, parseColors } from '../utils/roles';

export default function Home() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const { user, addToCart } = useContext(AppContext);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await callGraphQL(`
          query {
            products {
              id name image description category brand price stock soldCount colors featured avgRating reviewCount
            }
          }
        `);
        if (!cancelled) {
          setProducts(data.products || []);
          setLoadError('');
        }
      } catch {
        if (!cancelled) {
          setLoadError('Không thể kết nối tới máy chủ TechShop (cổng 4000).');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const handleQuickSearch = (e) => {
    e.preventDefault();
    const trimmed = query.trim();
    navigate(trimmed ? `/products?q=${encodeURIComponent(trimmed)}` : '/products');
  };

  const spotlight = products.find((p) => p.featured) || products[0] || null;
  const recentProducts = products
    .filter((p) => !spotlight || String(p.id) !== String(spotlight.id))
    .slice(0, 4);

  return (
    <div>
      <section className="hero-banner p-4 p-md-5 mb-5 rounded-4 bg-body-tertiary border border-secondary-subtle">
        <div className="row align-items-center g-4">
          <div className="col-lg-8">
            <h1 className="h2 fw-bold mb-2">
              Mua sắm thiết bị công nghệ chính hãng
            </h1>
            <p className="text-secondary mb-4">
              Giá bán minh bạch, bảo hành chính hãng 12 tháng, miễn phí giao hàng từ 5 triệu. Nhập mã <code>GIAM10</code> giảm ngay 10%.
            </p>

            <form onSubmit={handleQuickSearch} className="d-flex flex-column flex-sm-row gap-2">
              <input
                type="search"
                className="form-control flex-grow-1"
                style={{ minWidth: 0 }}
                placeholder="Tìm MacBook, iPhone, tai nghe, màn hình..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <button type="submit" className="btn btn-primary px-4 text-nowrap">
                Tìm kiếm
              </button>
              <Link to="/products" className="btn btn-outline-secondary text-nowrap">
                Xem cửa hàng
              </Link>
            </form>
          </div>
          <div className="col-lg-4 d-none d-lg-flex justify-content-end gap-2">
            {user && (
              <Link to="/cart" className="btn btn-outline-primary btn-sm px-3 py-2">
                Giỏ hàng
              </Link>
            )}
            <Link to="/rankings" className="btn btn-outline-secondary btn-sm px-3 py-2">
              Bán chạy
            </Link>
          </div>
        </div>
      </section>

      {loading && (
        <div className="text-center py-5 text-secondary">
          <div className="spinner-border text-primary mb-2" role="status" />
          <p className="small mb-0">Đang tải sản phẩm...</p>
        </div>
      )}

      {!loading && loadError && (
        <div className="alert alert-warning mb-4" role="alert">{loadError}</div>
      )}

      {!loading && spotlight && (
        <section className="mb-5">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h2 className="h5 fw-bold mb-0">Sản phẩm nổi bật</h2>
          </div>

          <div className="card bg-body-tertiary border-secondary-subtle overflow-hidden">
            <div className="row g-0 align-items-center">
              <div className="col-md-4">
                <div className="ratio ratio-4x3 bg-body-secondary">
                  <img
                    src={formatImageSrc(spotlight.image) || defaultImg}
                    alt={spotlight.name}
                    className="w-100 h-100 object-fit-cover"
                  />
                </div>
              </div>
              <div className="col-md-8">
                <div className="card-body p-4">
                  <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
                    <span className="badge text-bg-secondary">{spotlight.category}</span>
                    {spotlight.brand && <span className="text-secondary small">{spotlight.brand}</span>}
                    {spotlight.featured && <span className="badge text-bg-warning">Bán chạy</span>}
                    {Number(spotlight.stock) <= 0 && <span className="badge text-bg-danger">Hết hàng</span>}
                    <span className="small text-secondary ms-auto">Đã bán {spotlight.soldCount}</span>
                  </div>

                  <h3 className="h4 fw-bold mb-1">{spotlight.name}</h3>
                  <div className="fs-5 fw-bold text-primary mb-2">{formatPrice(spotlight.price)}</div>

                  <p className="card-text text-secondary small text-clamp-2 mb-3">
                    {spotlight.description || 'Sản phẩm chính hãng bảo hành đầy đủ.'}
                  </p>

                  <div className="d-flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={Number(spotlight.stock) <= 0}
                      onClick={() => {
                        const defaultColor = parseColors(spotlight.colors)[0];
                        if (!user) {
                          addToCart(spotlight, 1, defaultColor);
                          navigate('/signin');
                          return;
                        }
                        if (addToCart(spotlight, 1, defaultColor)) {
                          navigate('/cart');
                        }
                      }}
                    >
                      Mua ngay
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-primary btn-sm"
                      disabled={Number(spotlight.stock) <= 0}
                      onClick={() => addToCart(spotlight, 1, parseColors(spotlight.colors)[0])}
                    >
                      {Number(spotlight.stock) <= 0 ? 'Tạm hết hàng' : 'Thêm vào giỏ'}
                    </button>
                    <Link to={`/itemDetail?id=${spotlight.id}`} className="btn btn-outline-secondary btn-sm">
                      Xem chi tiết →
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {!loading && recentProducts.length > 0 && (
        <section className="mb-3">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h2 className="h5 fw-bold mb-0">Sản phẩm mới về</h2>
            <Link to="/products" className="text-decoration-none fw-semibold small">
              Xem tất cả →
            </Link>
          </div>
          <div className="row row-cols-1 row-cols-sm-2 row-cols-lg-4 g-4">
            {recentProducts.map((product) => (
              <div className="col" key={product.id}>
                <Item
                  id={product.id}
                  src={product.image}
                  name={product.name}
                  category={product.category}
                  brand={product.brand}
                  price={product.price}
                  stock={product.stock}
                  soldCount={product.soldCount}
                  colors={product.colors}
                  featured={product.featured}
                  avgRating={product.avgRating}
                  reviewCount={product.reviewCount}
                />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
