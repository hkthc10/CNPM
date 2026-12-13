import { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { callGraphQL } from '../api';
import Item from '../components/item';
import { AppContext } from '../context/AppContext';

export default function Favorites() {
  const { user, loadingUser, favorites, recentIds, showToast } = useContext(AppContext);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await callGraphQL(`
          query {
            products {
              id
              name
              image
              category
              brand
              price
              stock
              soldCount
              colors
              featured
              avgRating
              reviewCount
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
    return () => {
      cancelled = true;
    };
  }, [showToast]);

  const favProducts = products.filter((p) => favorites.includes(String(p.id)));
  const viewedProducts = recentIds
    .map((rid) => products.find((p) => String(p.id) === String(rid)))
    .filter(Boolean)
    .slice(0, 4);

  if (loadingUser || loading) {
    return (
      <div className="text-center py-5 text-secondary">
        <div className="spinner-border text-primary mb-3" role="status" />
        <p className="mb-0">Đang tải danh sách yêu thích...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="card bg-body-tertiary border-secondary-subtle text-center py-5">
        <div className="card-body">
          <h4 className="fw-bold mb-2">Vui lòng đăng nhập để xem sản phẩm Yêu thích</h4>
          <p className="text-secondary small mb-3">
            Đăng nhập để lưu và đồng bộ danh sách sản phẩm yêu thích của riêng bạn.
          </p>
          <div className="d-flex justify-content-center gap-2">
            <Link to="/signin" className="btn btn-primary btn-sm">Đăng nhập ngay</Link>
            <Link to="/signup" className="btn btn-outline-secondary btn-sm">Đăng ký tài khoản</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <h2 className="h3 fw-bold mb-0">Sản phẩm đã lưu ({favProducts.length})</h2>
        <Link to="/products?tab=compare" className="btn btn-outline-primary btn-sm">
          Đi tới bảng so sánh
        </Link>
      </div>

      {favProducts.length === 0 ? (
        <div className="card bg-body-tertiary border-secondary-subtle text-center py-5 mb-5">
          <div className="card-body">
            <h5 className="mb-3">Chưa có sản phẩm yêu thích</h5>
            <Link to="/products" className="btn btn-primary btn-sm">
              Xem danh mục sản phẩm →
            </Link>
          </div>
        </div>
      ) : (
        <div className="row row-cols-1 row-cols-sm-2 row-cols-md-3 row-cols-lg-4 g-4 mb-5">
          {favProducts.map((product) => (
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
      )}

      {/* Lịch sử vừa xem gần đây (chuyển từ Trang chủ sang) */}
      {viewedProducts.length > 0 && (
        <section>
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h3 className="h5 fw-bold mb-0">Bạn vừa xem gần đây</h3>
            <Link to="/products" className="text-decoration-none small fw-semibold">
              Xem thêm sản phẩm →
            </Link>
          </div>
          <div className="row row-cols-1 row-cols-sm-2 row-cols-lg-4 g-4">
            {viewedProducts.map((product) => (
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
