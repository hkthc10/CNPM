import { useContext, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { callGraphQL } from '../api';
import Item from '../components/item';
import { AppContext } from '../context/AppContext';
import defaultImg from '../assets/DefaultImg.png';
import {
  PRODUCT_CATEGORIES,
  canManageShop,
  formatImageSrc,
  formatPrice,
  parseColors,
  parseSpecs,
} from '../utils/roles';

const ITEMS_PER_PAGE = 8;

const PRICE_RANGES = [
  { id: 'all', label: 'Tất cả mức giá', min: 0, max: Infinity },
  { id: 'under-5m', label: 'Dưới 5 triệu', min: 0, max: 5_000_000 },
  { id: '5m-15m', label: '5 – 15 triệu', min: 5_000_000, max: 15_000_000 },
  { id: 'over-15m', label: 'Trên 15 triệu', min: 15_000_000, max: Infinity },
];

export default function Products() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') === 'compare' ? 'compare' : 'list';
  const search = searchParams.get('q') || '';
  const selectedCategory = searchParams.get('category') || 'Tất cả';
  const selectedBrand = searchParams.get('brand') || 'Tất cả';

  const [priceRange, setPriceRange] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [viewMode, setViewMode] = useState('grid');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedToAdd, setSelectedToAdd] = useState('');

  const navigate = useNavigate();
  const {
    user,
    compareIds,
    clearCompare,
    isFavorite,
    toggleFavorite,
    isCompared,
    toggleCompare,
    addToCart,
    showToast,
  } = useContext(AppContext);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await callGraphQL(`
          query {
            products {
              id name image description createdAt category brand price stock soldCount specs colors featured views avgRating reviewCount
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

  const brands = useMemo(() => {
    const set = new Set();
    products.forEach((p) => { if (p.brand?.trim()) set.add(p.brand.trim()); });
    return ['Tất cả', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'))];
  }, [products]);

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rangeObj = PRICE_RANGES.find((r) => r.id === priceRange) || PRICE_RANGES[0];

    const filtered = products.filter((p) => {
      if (selectedCategory !== 'Tất cả' && p.category !== selectedCategory) return false;
      if (selectedBrand !== 'Tất cả' && p.brand !== selectedBrand) return false;
      const price = Number(p.price || 0);
      if (priceRange !== 'all' && (price < rangeObj.min || price > rangeObj.max)) return false;
      if (!q) return true;
      return (
        (p.name || '').toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        (p.brand || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'sold':
          return (b.soldCount || 0) - (a.soldCount || 0);
        case 'rating':
          return (b.avgRating || 0) - (a.avgRating || 0) || (b.reviewCount || 0) - (a.reviewCount || 0);
        case 'price-asc':
          return (a.price || 0) - (b.price || 0);
        case 'price-desc':
          return (b.price || 0) - (a.price || 0);
        case 'name-asc':
          return (a.name || '').localeCompare(b.name || '', 'vi');
        case 'newest':
        default:
          return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
      }
    });
  }, [products, search, selectedCategory, selectedBrand, priceRange, sortBy]);

  // Dữ liệu cho tab So sánh bên trong trang Sản phẩm
  const comparedProducts = useMemo(
    () => compareIds.map((cid) => products.find((p) => String(p.id) === String(cid))).filter(Boolean),
    [compareIds, products]
  );
  const availableToCompare = useMemo(
    () => products.filter((p) => !compareIds.includes(String(p.id))),
    [products, compareIds]
  );
  const allSpecLabels = useMemo(() => {
    const labels = [];
    const seen = new Set();
    comparedProducts.forEach((p) => {
      parseSpecs(p.specs).forEach((s) => {
        if (!seen.has(s.label)) { seen.add(s.label); labels.push(s.label); }
      });
    });
    return labels;
  }, [comparedProducts]);
  const getSpecValue = (product, label) => {
    const found = parseSpecs(product.specs).find((s) => s.label === label);
    return found ? found.value : '—';
  };
  const positivePrices = comparedProducts.map((p) => Number(p.price || 0)).filter((v) => v > 0);
  const lowestPrice = positivePrices.length >= 2 ? Math.min(...positivePrices) : null;
  const ratings = comparedProducts.map((p) => Number(p.avgRating || 0)).filter((v) => v > 0);
  const highestRating = ratings.length >= 2 ? Math.max(...ratings) : null;

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedProducts = filteredAndSorted.slice((safePage - 1) * ITEMS_PER_PAGE, safePage * ITEMS_PER_PAGE);

  const switchTab = (tabName) => {
    const params = new URLSearchParams(searchParams);
    if (tabName === 'compare') params.set('tab', 'compare');
    else params.delete('tab');
    setSearchParams(params, { replace: true });
  };

  const syncUrlParams = (nextQ, nextCat, nextBrand) => {
    const params = new URLSearchParams(searchParams);
    if (nextQ) params.set('q', nextQ);
    else params.delete('q');
    if (nextCat && nextCat !== 'Tất cả') params.set('category', nextCat);
    else params.delete('category');
    if (nextBrand && nextBrand !== 'Tất cả') params.set('brand', nextBrand);
    else params.delete('brand');
    setSearchParams(params, { replace: true });
  };

  const handleResetFilters = () => {
    setPriceRange('all');
    setSortBy('newest');
    setCurrentPage(1);
    const params = new URLSearchParams(searchParams);
    params.delete('q');
    params.delete('category');
    params.delete('brand');
    setSearchParams(params, { replace: true });
  };

  const hasActiveFilter =
    Boolean(search.trim()) || selectedCategory !== 'Tất cả' || selectedBrand !== 'Tất cả' || priceRange !== 'all';
  const allCategories = ['Tất cả', ...PRODUCT_CATEGORIES];

  return (
    <div>
      {/* Tab chuyển đổi: Cửa hàng & So sánh sản phẩm */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <ul className="nav nav-pills gap-2">
          <li className="nav-item">
            <button
              type="button"
              className={`nav-link btn-sm ${
                activeTab === 'list' ? 'active' : 'bg-body-tertiary text-body border border-secondary-subtle'
              }`}
              onClick={() => switchTab('list')}
            >
              Danh sách sản phẩm ({filteredAndSorted.length})
            </button>
          </li>
          <li className="nav-item">
            <button
              type="button"
              className={`nav-link btn-sm ${
                activeTab === 'compare' ? 'active' : 'bg-body-tertiary text-body border border-secondary-subtle'
              }`}
              onClick={() => switchTab('compare')}
            >
              So sánh sản phẩm ({comparedProducts.length}/3)
            </button>
          </li>
        </ul>

        {canManageShop(user) && (
          <Link to="/admin" className="btn btn-primary btn-sm text-nowrap">+ Thêm sản phẩm</Link>
        )}
      </div>

      {activeTab === 'compare' ? (
        <div>
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
            <p className="text-secondary small mb-0">
              Đặt tối đa 3 sản phẩm cạnh nhau để đối chiếu giá bán, màu sắc, điểm đánh giá và thông số kỹ thuật.
            </p>
            <div className="d-flex flex-wrap gap-2">
              {comparedProducts.length < 3 && availableToCompare.length > 0 && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!selectedToAdd) return;
                    toggleCompare(selectedToAdd);
                    setSelectedToAdd('');
                  }}
                  className="d-flex gap-2"
                >
                  <select
                    className="form-select form-select-sm"
                    value={selectedToAdd}
                    onChange={(e) => setSelectedToAdd(e.target.value)}
                  >
                    <option value="">+ Chọn sản phẩm thêm vào...</option>
                    {availableToCompare.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                  <button type="submit" className="btn btn-primary btn-sm text-nowrap" disabled={!selectedToAdd}>
                    Thêm
                  </button>
                </form>
              )}
              {comparedProducts.length > 0 && (
                <button type="button" className="btn btn-outline-danger btn-sm" onClick={clearCompare}>
                  Xóa tất cả
                </button>
              )}
            </div>
          </div>

          {comparedProducts.length === 0 ? (
            <div className="card bg-body-tertiary border-secondary-subtle text-center py-5">
              <div className="card-body">
                <h5 className="mb-3">Chưa có sản phẩm nào trong bảng so sánh</h5>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => switchTab('list')}>
                  ← Quay lại danh sách sản phẩm
                </button>
              </div>
            </div>
          ) : (
            <div className="card bg-body-tertiary border-secondary-subtle overflow-hidden">
              <div className="table-responsive">
                <table className="table table-bordered align-middle mb-0">
                  <thead>
                    <tr>
                      <th className="align-middle" style={{ width: 180 }}>Tiêu chí</th>
                      {comparedProducts.map((p) => (
                        <th key={p.id} className="text-center" style={{ minWidth: 220 }}>
                          <div className="mb-2">
                            <img
                              src={formatImageSrc(p.image) || defaultImg}
                              alt={p.name}
                              className="rounded border border-secondary-subtle object-fit-cover"
                              style={{ width: 140, height: 105 }}
                            />
                          </div>
                          <Link to={`/itemDetail?id=${p.id}`} className="fw-bold text-decoration-none d-block mb-2">
                            {p.name}
                          </Link>
                          <button type="button" className="btn btn-outline-danger btn-sm py-0" onClick={() => toggleCompare(p.id)}>
                            Gỡ bỏ
                          </button>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <th className="text-secondary small">Giá bán</th>
                      {comparedProducts.map((p) => (
                        <td key={p.id} className="text-center fw-bold text-primary">
                          {formatPrice(p.price)}
                          {lowestPrice !== null && Number(p.price) === lowestPrice && (
                            <span className="badge text-bg-success ms-2">Giá tốt nhất</span>
                          )}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <th className="text-secondary small">Màu sắc</th>
                      {comparedProducts.map((p) => (
                        <td key={p.id} className="text-center small">{parseColors(p.colors).join(', ')}</td>
                      ))}
                    </tr>
                    <tr>
                      <th className="text-secondary small">Tồn kho / Đã bán</th>
                      {comparedProducts.map((p) => (
                        <td key={p.id} className="text-center small">Còn {p.stock} • Đã bán {p.soldCount}</td>
                      ))}
                    </tr>
                    <tr>
                      <th className="text-secondary small">Đánh giá</th>
                      {comparedProducts.map((p) => (
                        <td key={p.id} className="text-center text-warning fw-semibold">
                          ★ {p.avgRating > 0 ? p.avgRating.toFixed(1) : 'Mới'} ({p.reviewCount})
                          {highestRating !== null && Number(p.avgRating) === highestRating && (
                            <span className="badge text-bg-warning ms-2">Cao nhất</span>
                          )}
                        </td>
                      ))}
                    </tr>
                    {allSpecLabels.map((label) => (
                      <tr key={label}>
                        <th className="text-secondary small">{label}</th>
                        {comparedProducts.map((p) => (
                          <td key={p.id} className="text-center small">{getSpecValue(p, label)}</td>
                        ))}
                      </tr>
                    ))}
                    <tr>
                      <th className="text-secondary small">Mua hàng</th>
                      {comparedProducts.map((p) => (
                        <td key={p.id} className="text-center">
                          <div className="d-flex justify-content-center gap-2">
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={Number(p.stock) <= 0}
                              onClick={() => addToCart(p, 1, parseColors(p.colors)[0])}
                            >
                              {Number(p.stock) <= 0 ? 'Hết hàng' : 'Thêm giỏ'}
                            </button>
                            <Link to={`/itemDetail?id=${p.id}`} className="btn btn-outline-secondary btn-sm">
                              Chi tiết
                            </Link>
                          </div>
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
            <input
              type="search"
              className="form-control form-control-sm"
              style={{ width: 230 }}
              placeholder="Tìm tên, thương hiệu..."
              value={search}
              onChange={(e) => {
                setCurrentPage(1);
                syncUrlParams(e.target.value, selectedCategory, selectedBrand);
              }}
            />
            <select className="form-select form-select-sm w-auto" value={priceRange} onChange={(e) => { setPriceRange(e.target.value); setCurrentPage(1); }}>
              {PRICE_RANGES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
            </select>
            <select className="form-select form-select-sm w-auto" value={selectedBrand} onChange={(e) => { setCurrentPage(1); syncUrlParams(search, selectedCategory, e.target.value); }}>
              {brands.map((b) => <option key={b} value={b}>{b === 'Tất cả' ? 'Tất cả thương hiệu' : b}</option>)}
            </select>
            <select className="form-select form-select-sm w-auto" value={sortBy} onChange={(e) => { setSortBy(e.target.value); setCurrentPage(1); }}>
              <option value="newest">Mới nhất</option>
              <option value="sold">Bán chạy nhất</option>
              <option value="rating">Đánh giá cao nhất</option>
              <option value="price-asc">Giá thấp → cao</option>
              <option value="price-desc">Giá cao → thấp</option>
              <option value="name-asc">Tên A → Z</option>
            </select>

            <div className="btn-group btn-group-sm ms-auto" role="group" aria-label="Chế độ hiển thị">
              <button type="button" className={`btn ${viewMode === 'grid' ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => setViewMode('grid')} aria-label="Chế độ lưới" title="Chế độ lưới">▦</button>
              <button type="button" className={`btn ${viewMode === 'list' ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => setViewMode('list')} aria-label="Chế độ danh sách" title="Chế độ danh sách">☰</button>
            </div>
          </div>

          <div className="d-flex flex-wrap align-items-center gap-2 mb-4">
            {allCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`btn btn-sm rounded-pill ${selectedCategory === cat ? 'btn-primary' : 'btn-outline-secondary'}`}
                onClick={() => { setCurrentPage(1); syncUrlParams(search, cat, selectedBrand); }}
              >
                {cat}
              </button>
            ))}
            {hasActiveFilter && (
              <button type="button" className="btn btn-link btn-sm text-decoration-none text-danger ms-auto" onClick={handleResetFilters}>
                ✕ Xóa bộ lọc
              </button>
            )}
          </div>

          {loading ? (
            <div className="text-center py-5 text-secondary">
              <div className="spinner-border text-primary mb-3" role="status" />
              <p className="mb-0">Đang tải danh sách sản phẩm...</p>
            </div>
          ) : filteredAndSorted.length === 0 ? (
            <div className="card bg-body-tertiary border-secondary-subtle text-center py-5">
              <div className="card-body">
                <h5 className="mb-2">Không tìm thấy sản phẩm phù hợp</h5>
                <button type="button" className="btn btn-outline-primary btn-sm" onClick={handleResetFilters}>Xem tất cả sản phẩm</button>
              </div>
            </div>
          ) : (
            <>
              {viewMode === 'grid' ? (
                <div className="row row-cols-1 row-cols-sm-2 row-cols-md-3 row-cols-lg-4 g-4">
                  {paginatedProducts.map((product) => (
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
              ) : (
                <div className="d-flex flex-column gap-3">
                  {paginatedProducts.map((p) => {
                    const fav = isFavorite(p.id);
                    const cmp = isCompared(p.id);
                    return (
                      <div
                        key={p.id}
                        className="card bg-body-tertiary border-secondary-subtle overflow-hidden product-card"
                        onClick={() => navigate(`/itemDetail?id=${p.id}`)}
                      >
                        <div className="row g-0 align-items-center">
                          <div className="col-sm-4 col-md-3">
                            <div className="ratio ratio-4x3 bg-body-secondary">
                              <img src={formatImageSrc(p.image) || defaultImg} alt={p.name} className="w-100 h-100 object-fit-cover" />
                            </div>
                          </div>
                          <div className="col-sm-8 col-md-9">
                            <div className="card-body">
                              <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                                <span className="badge text-bg-secondary">{p.category}</span>
                                {p.brand && <span className="small text-secondary">{p.brand}</span>}
                                {p.featured && <span className="badge text-bg-warning">Bán chạy</span>}
                                {Number(p.stock) <= 0 && <span className="badge text-bg-danger">Hết hàng</span>}
                                <span className="small text-warning fw-semibold ms-auto">★ {p.avgRating > 0 ? p.avgRating.toFixed(1) : 'Mới'} ({p.reviewCount})</span>
                              </div>
                              <h5 className="fw-bold mb-1">{p.name}</h5>
                              <div className="fw-bold text-primary mb-2">{formatPrice(p.price)}</div>
                              <p className="text-secondary small text-clamp-2 mb-2">{p.description}</p>
                              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
                                <span className="small text-secondary">
                                  Màu: {parseColors(p.colors).join(', ')} • Đã bán {p.soldCount}
                                </span>
                                <div className="d-flex gap-2">
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    disabled={Number(p.stock) <= 0}
                                    onClick={(e) => { e.stopPropagation(); addToCart(p, 1, parseColors(p.colors)[0]); }}
                                  >
                                    {Number(p.stock) <= 0 ? 'Tạm hết hàng' : 'Thêm vào giỏ'}
                                  </button>
                                  <button
                                    type="button"
                                    className={`btn btn-sm ${fav ? 'btn-danger' : 'btn-outline-secondary'}`}
                                    onClick={(e) => { e.stopPropagation(); toggleFavorite(p.id); }}
                                  >
                                    {fav ? '♥' : '♡'}
                                  </button>
                                  <button
                                    type="button"
                                    className={`btn btn-sm ${cmp ? 'btn-primary' : 'btn-outline-secondary'}`}
                                    onClick={(e) => { e.stopPropagation(); toggleCompare(p.id); }}
                                  >
                                    {cmp ? '✓' : 'VS'}
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {totalPages > 1 && (
                <nav className="mt-4">
                  <ul className="pagination justify-content-center mb-0">
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                      <li key={page} className={`page-item ${page === safePage ? 'active' : ''}`}>
                        <button className="page-link" onClick={() => setCurrentPage(page)}>{page}</button>
                      </li>
                    ))}
                  </ul>
                </nav>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
