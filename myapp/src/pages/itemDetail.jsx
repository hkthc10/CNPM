import { useContext, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { callGraphQL } from '../api';
import { AppContext } from '../context/AppContext';
import Item from '../components/item';
import defaultImg from '../assets/DefaultImg.png';
import {
  PRODUCT_CATEGORIES,
  canDeleteProduct,
  canManageShop,
  compressImageFile,
  formatDate,
  formatImageSrc,
  formatPrice,
  getColorHex,
  isAdmin,
  parseColors,
  parseSpecs,
} from '../utils/roles';

export default function ItemDetail() {
  const [searchParams] = useSearchParams();
  const id = searchParams.get('id');
  const navigate = useNavigate();
  const { user, isFavorite, toggleFavorite, isCompared, toggleCompare, addToCart, addRecentlyViewed, showToast } =
    useContext(AppContext);

  const [item, setItem] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [otherProducts, setOtherProducts] = useState([]);
  const [loadedId, setLoadedId] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [selectedColor, setSelectedColor] = useState('');
  const loading = Boolean(id) && String(loadedId) !== String(id);

  // Chỉnh sửa nhanh
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editCategory, setEditCategory] = useState('Khác');
  const [editBrand, setEditBrand] = useState('');
  const [editPrice, setEditPrice] = useState(0);
  const [editStock, setEditStock] = useState(20);
  const [editSpecs, setEditSpecs] = useState('');
  const [editColors, setEditColors] = useState('Đen, Bạc');
  const [editFeatured, setEditFeatured] = useState(false);
  const [editImage, setEditImage] = useState(null);
  const [saving, setSaving] = useState(false);

  // Đánh giá
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const allowEdit = canManageShop(user);
  const allowDelete = canDeleteProduct(user);

  const populateEditFields = (p) => {
    setEditName(p.name || '');
    setEditDesc(p.description || '');
    setEditCategory(p.category || 'Khác');
    setEditBrand(p.brand || '');
    setEditPrice(p.price || 0);
    setEditStock(p.stock ?? 20);
    setEditSpecs(p.specs || '');
    setEditColors(p.colors || 'Đen, Bạc');
    setEditFeatured(Boolean(p.featured));
    setEditImage(null);
  };

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    addRecentlyViewed(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    (async () => {
      try {
        await callGraphQL(`mutation RecordView($id: ID!) { recordProductView(id: $id) }`, { id }).catch(() => {});
        const data = await callGraphQL(
          `query($id: ID!) {
            product(id: $id) {
              id name image description createdAt category brand price stock soldCount specs colors featured views avgRating reviewCount
            }
            reviews(productId: $id) {
              id authorName rating comment createdAt
            }
            products {
              id name image category brand price stock soldCount colors featured avgRating reviewCount
            }
          }`,
          { id }
        );
        if (cancelled) return;
        setIsEditing(false);
        setQuantity(1);
        if (data.product) {
          setItem(data.product);
          populateEditFields(data.product);
          setSelectedColor(parseColors(data.product.colors)[0] || '');
        } else {
          setItem(null);
        }
        setReviews(data.reviews || []);
        const currentCat = data.product?.category || '';
        const allOthers = (data.products || []).filter((p) => String(p.id) !== String(id));
        setOtherProducts(
          [
            ...allOthers.filter((p) => p.category === currentCat),
            ...allOthers.filter((p) => p.category !== currentCat),
          ].slice(0, 4)
        );
      } catch (err) {
        if (!cancelled) showToast(err.message, 'danger');
      } finally {
        if (!cancelled) setLoadedId(id);
      }
    })();
    return () => { cancelled = true; };
  }, [id, addRecentlyViewed, showToast]);

  const handleEditImageChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setEditImage(compressed);
    } catch (err) {
      showToast(err?.message || 'Không thể xử lý hình ảnh đã chọn', 'danger');
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editName.trim()) {
      showToast('Tên sản phẩm không được để trống', 'warning');
      return;
    }
    setSaving(true);
    try {
      const data = await callGraphQL(
        `mutation EditProduct($id: ID!, $name: String!, $image: String, $description: String, $category: String, $brand: String, $price: Int, $stock: Int, $specs: String, $colors: String, $featured: Boolean) {
          editProduct(id: $id, name: $name, image: $image, description: $description, category: $category, brand: $brand, price: $price, stock: $stock, specs: $specs, colors: $colors, featured: $featured) {
            id name image description createdAt category brand price stock soldCount specs colors featured views avgRating reviewCount
          }
        }`,
        {
          id,
          name: editName.trim(),
          image: editImage,
          description: editDesc.trim(),
          category: editCategory,
          brand: editBrand.trim(),
          price: Math.max(0, Number(editPrice) || 0),
          stock: Math.max(0, Number(editStock) || 0),
          specs: editSpecs.trim(),
          colors: editColors.trim(),
          featured: editFeatured,
        }
      );
      setItem(data.editProduct);
      setSelectedColor(parseColors(data.editProduct.colors)[0] || '');
      setEditImage(null);
      setIsEditing(false);
      showToast('Đã cập nhật thông tin sản phẩm!', 'success');
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Xóa sản phẩm "${item?.name}"?`)) return;
    try {
      await callGraphQL(`mutation DelProduct($id: ID!) { delProduct(id: $id) }`, { id });
      showToast('Đã xóa sản phẩm!', 'success');
      navigate('/products');
    } catch (err) {
      showToast(err.message, 'danger');
    }
  };

  const handleAddReview = async (e) => {
    e.preventDefault();
    if (!user) {
      showToast('Vui lòng đăng nhập để gửi đánh giá', 'warning');
      return;
    }
    if (!reviewComment.trim()) {
      showToast('Vui lòng nhập nội dung đánh giá', 'warning');
      return;
    }
    setSubmittingReview(true);
    try {
      const data = await callGraphQL(
        `mutation AddReview($productId: ID!, $rating: Int!, $comment: String!) {
          addReview(productId: $productId, rating: $rating, comment: $comment) {
            id authorName rating comment createdAt
          }
        }`,
        { productId: id, rating: reviewRating, comment: reviewComment.trim() }
      );
      const nextReviews = [data.addReview, ...reviews];
      setReviews(nextReviews);
      const avg = Math.round((nextReviews.reduce((s, r) => s + Number(r.rating), 0) / nextReviews.length) * 10) / 10;
      setItem((prev) => (prev ? { ...prev, avgRating: avg, reviewCount: nextReviews.length } : prev));
      setReviewComment('');
      showToast('Cảm ơn bạn đã gửi đánh giá!', 'success');
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleDeleteReview = async (reviewId) => {
    if (!window.confirm('Xóa đánh giá này?')) return;
    try {
      await callGraphQL(`mutation DelReview($id: ID!) { delReview(id: $id) }`, { id: reviewId });
      const nextReviews = reviews.filter((r) => String(r.id) !== String(reviewId));
      setReviews(nextReviews);
      const avg = nextReviews.length
        ? Math.round((nextReviews.reduce((s, r) => s + Number(r.rating), 0) / nextReviews.length) * 10) / 10
        : 0;
      setItem((prev) => (prev ? { ...prev, avgRating: avg, reviewCount: nextReviews.length } : prev));
      showToast('Đã xóa đánh giá!', 'info');
    } catch (err) {
      showToast(err.message, 'danger');
    }
  };

  if (loading) {
    return (
      <div className="text-center py-5 text-secondary">
        <div className="spinner-border text-primary mb-3" role="status" />
        <p className="mb-0">Đang tải thông tin sản phẩm...</p>
      </div>
    );
  }

  if (!item) {
    return (
      <div className="card bg-body-tertiary border-secondary-subtle text-center py-5">
        <div className="card-body">
          <p className="text-danger fs-5 mb-3">Không tìm thấy sản phẩm.</p>
          <button className="btn btn-outline-secondary btn-sm" onClick={() => navigate('/products')}>← Quay lại cửa hàng</button>
        </div>
      </div>
    );
  }

  const specsList = parseSpecs(item.specs);
  const fav = isFavorite(item.id);
  const cmp = isCompared(item.id);
  const outOfStock = Number(item.stock) <= 0;

  return (
    <div>
      <nav aria-label="breadcrumb" className="mb-4">
        <ol className="breadcrumb mb-0 small">
          <li className="breadcrumb-item"><Link to="/" className="text-decoration-none">Trang chủ</Link></li>
          <li className="breadcrumb-item"><Link to="/products" className="text-decoration-none">Sản phẩm</Link></li>
          <li className="breadcrumb-item active" aria-current="page">{item.name}</li>
        </ol>
      </nav>

      <div className="card bg-body-tertiary border-secondary-subtle mb-4">
        <div className="card-body p-4">
          <div className="row g-4 align-items-start">
            <div className="col-12 col-md-5">
              <div className="ratio ratio-4x3 rounded-3 overflow-hidden bg-body-secondary border border-secondary-subtle">
                <img
                  src={formatImageSrc((isEditing && editImage) || item.image) || defaultImg}
                  alt={item.name}
                  className="w-100 h-100 object-fit-cover"
                />
              </div>
              <div className="d-flex justify-content-between align-items-center text-secondary small mt-2 px-1">
                <span>Đã bán {item.soldCount} • {item.views} lượt xem</span>
                <span>★ {item.avgRating > 0 ? item.avgRating.toFixed(1) : 'Chưa có'} ({item.reviewCount})</span>
              </div>
            </div>

            <div className="col-12 col-md-7">
              {isEditing ? (
                <form onSubmit={handleSaveEdit}>
                  <h4 className="fw-bold mb-3">Chỉnh sửa sản phẩm</h4>
                  <div className="row g-2 mb-3">
                    <div className="col-md-6">
                      <label className="form-label small">Tên sản phẩm</label>
                      <input type="text" className="form-control form-control-sm" value={editName} onChange={(e) => setEditName(e.target.value)} required />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label small">Danh mục</label>
                      <select className="form-select form-select-sm" value={editCategory} onChange={(e) => setEditCategory(e.target.value)}>
                        {PRODUCT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                    <div className="col-md-4">
                      <label className="form-label small">Thương hiệu</label>
                      <input type="text" className="form-control form-control-sm" value={editBrand} onChange={(e) => setEditBrand(e.target.value)} />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label small">Giá bán (VNĐ)</label>
                      <input type="number" min="0" className="form-control form-control-sm" value={editPrice} onChange={(e) => setEditPrice(e.target.value)} />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label small">Tồn kho</label>
                      <input type="number" min="0" className="form-control form-control-sm" value={editStock} onChange={(e) => setEditStock(e.target.value)} />
                    </div>
                  </div>
                  <div className="mb-2">
                    <label className="form-label small">Đổi hình ảnh</label>
                    <input type="file" accept="image/*" className="form-control form-control-sm" onChange={handleEditImageChange} />
                  </div>
                  <div className="mb-2">
                    <label className="form-label small">Mô tả</label>
                    <textarea className="form-control form-control-sm" rows={3} value={editDesc} onChange={(e) => setEditDesc(e.target.value)} />
                  </div>
                  <div className="mb-2">
                    <label className="form-label small">Màu sắc (phân cách bằng dấu phẩy)</label>
                    <input type="text" className="form-control form-control-sm" value={editColors} onChange={(e) => setEditColors(e.target.value)} placeholder="VD: Đen, Bạc, Xanh dương" />
                  </div>
                  <div className="mb-2">
                    <label className="form-label small">Thông số kỹ thuật</label>
                    <textarea className="form-control form-control-sm" rows={3} value={editSpecs} onChange={(e) => setEditSpecs(e.target.value)} />
                  </div>
                  <div className="form-check mb-3">
                    <input id="edit-featured" type="checkbox" className="form-check-input" checked={editFeatured} onChange={(e) => setEditFeatured(e.target.checked)} />
                    <label htmlFor="edit-featured" className="form-check-label small">Sản phẩm nổi bật / Bán chạy</label>
                  </div>
                  <div className="d-flex gap-2">
                    <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu thay đổi'}</button>
                    <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => { setIsEditing(false); populateEditFields(item); }}>Hủy</button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
                    <span className="badge text-bg-secondary">{item.category}</span>
                    {item.brand && <span className="badge text-bg-info">{item.brand}</span>}
                    <span className={`badge ${outOfStock ? 'text-bg-danger' : 'text-bg-success'}`}>
                      {outOfStock ? 'Tạm hết hàng' : `Còn ${item.stock} sản phẩm`}
                    </span>
                  </div>

                  <h1 className="h2 fw-bold mb-2">{item.name}</h1>
                  <div className="fs-3 fw-bold text-primary mb-3">{formatPrice(item.price)}</div>

                  <p className="mb-4 text-body lh-lg" style={{ whiteSpace: 'pre-line' }}>
                    {item.description || 'Sản phẩm chính hãng bảo hành đầy đủ.'}
                  </p>

                  {/* Chọn màu sắc */}
                  <div className="mb-3">
                    <div className="small fw-semibold mb-2">
                      Màu sắc: <span className="text-primary">{selectedColor || parseColors(item.colors)[0]}</span>
                    </div>
                    <div className="d-flex flex-wrap gap-2">
                      {parseColors(item.colors).map((col) => {
                        const active = (selectedColor || parseColors(item.colors)[0]) === col;
                        return (
                          <button
                            key={col}
                            type="button"
                            className={`btn btn-sm d-inline-flex align-items-center gap-2 ${
                              active ? 'btn-primary' : 'btn-outline-secondary'
                            }`}
                            onClick={() => setSelectedColor(col)}
                          >
                            <span
                              className="rounded-circle border border-light d-inline-block"
                              style={{ width: 12, height: 12, backgroundColor: getColorHex(col) }}
                            />
                            <span>{col}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {!outOfStock && (
                    <div className="d-flex align-items-center gap-3 mb-3">
                      <span className="small fw-semibold">Số lượng:</span>
                      <div className="input-group input-group-sm" style={{ width: 115 }}>
                        <button
                          type="button"
                          className="btn btn-outline-secondary"
                          disabled={quantity <= 1}
                          onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        >
                          −
                        </button>
                        <input type="text" className="form-control text-center" value={quantity} readOnly />
                        <button
                          type="button"
                          className="btn btn-outline-secondary"
                          disabled={quantity >= item.stock}
                          onClick={() => setQuantity((q) => Math.min(item.stock, q + 1))}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="d-flex flex-wrap gap-2 mb-3">
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={outOfStock}
                      onClick={() => {
                        const color = selectedColor || parseColors(item.colors)[0];
                        if (!user) {
                          addToCart(item, quantity, color);
                          navigate('/signin');
                          return;
                        }
                        if (addToCart(item, quantity, color)) {
                          navigate('/cart');
                        }
                      }}
                    >
                      Mua ngay
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-primary"
                      disabled={outOfStock}
                      onClick={() => addToCart(item, quantity, selectedColor || parseColors(item.colors)[0])}
                    >
                      Thêm vào giỏ hàng
                    </button>
                    <button
                      type="button"
                      className={`btn ${fav ? 'btn-danger' : 'btn-outline-danger'}`}
                      onClick={() => toggleFavorite(item.id)}
                    >
                      {fav ? '♥ Đã lưu' : '♡ Yêu thích'}
                    </button>
                    <button
                      type="button"
                      className={`btn ${cmp ? 'btn-secondary' : 'btn-outline-secondary'}`}
                      onClick={() => toggleCompare(item.id)}
                    >
                      {cmp ? '✓ Đã chọn so sánh' : 'So sánh'}
                    </button>
                    {cmp && (
                      <Link to="/products?tab=compare" className="btn btn-outline-info btn-sm d-inline-flex align-items-center">
                        Xem bảng so sánh →
                      </Link>
                    )}
                  </div>

                  {(allowEdit || allowDelete) && (
                    <div className="d-flex flex-wrap gap-2 pt-3 border-top border-secondary-subtle">
                      {allowEdit && (
                        <button className="btn btn-outline-warning btn-sm" onClick={() => setIsEditing(true)}>Chỉnh sửa</button>
                      )}
                      {allowDelete && (
                        <button className="btn btn-outline-danger btn-sm" onClick={handleDelete}>Xóa sản phẩm</button>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {specsList.length > 0 && (
        <div className="card bg-body-tertiary border-secondary-subtle mb-4">
          <div className="card-header fw-semibold">Thông số kỹ thuật</div>
          <div className="table-responsive">
            <table className="table table-hover mb-0">
              <tbody>
                {specsList.map((spec, idx) => (
                  <tr key={idx}>
                    <th className="text-secondary fw-semibold" style={{ width: '32%' }}>{spec.label}</th>
                    <td>{spec.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Đánh giá */}
      <div className="card bg-body-tertiary border-secondary-subtle mb-5">
        <div className="card-header d-flex justify-content-between align-items-center">
          <span className="fw-semibold">Đánh giá từ khách mua hàng ({reviews.length})</span>
          <span className="text-warning fw-semibold small">★ {item.avgRating > 0 ? `${item.avgRating.toFixed(1)} / 5` : 'Chưa có'}</span>
        </div>
        <div className="card-body">
          {user ? (
            <form onSubmit={handleAddReview} className="mb-4 pb-4 border-bottom border-secondary-subtle">
              <div className="row g-3">
                <div className="col-12">
                  <label className="form-label small d-block">Chấm điểm với tư cách <strong>{user.name}</strong></label>
                  <div className="d-flex gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button key={star} type="button" className={`btn btn-sm ${star <= reviewRating ? 'btn-warning' : 'btn-outline-secondary'}`} onClick={() => setReviewRating(star)}>
                        ★ {star}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="col-12">
                  <textarea className="form-control form-control-sm" rows={2} placeholder="Chia sẻ trải nghiệm sử dụng sản phẩm..." value={reviewComment} onChange={(e) => setReviewComment(e.target.value)} required />
                </div>
                <div className="col-12">
                  <button type="submit" className="btn btn-primary btn-sm" disabled={submittingReview}>{submittingReview ? 'Đang gửi...' : 'Gửi đánh giá'}</button>
                </div>
              </div>
            </form>
          ) : (
            <div className="alert alert-secondary d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
              <span className="small">Vui lòng đăng nhập để gửi đánh giá sản phẩm.</span>
              <Link to="/signin" className="btn btn-primary btn-sm">Đăng nhập</Link>
            </div>
          )}

          {reviews.length === 0 ? (
            <p className="text-secondary small mb-0 text-center py-2">Chưa có đánh giá nào.</p>
          ) : (
            <div className="d-flex flex-column gap-3">
              {reviews.map((rev) => (
                <div key={rev.id} className="p-3 rounded-3 bg-body-secondary border border-secondary-subtle">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <div className="d-flex align-items-center gap-2">
                      <strong className="small">{rev.authorName}</strong>
                      <span className="text-warning small">{'★'.repeat(rev.rating)}</span>
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      <span className="text-secondary" style={{ fontSize: '0.78rem' }}>{formatDate(rev.createdAt)}</span>
                      {isAdmin(user) && (
                        <button type="button" className="btn btn-outline-danger btn-sm py-0 px-2" onClick={() => handleDeleteReview(rev.id)}>Xóa</button>
                      )}
                    </div>
                  </div>
                  <p className="mb-0 small">{rev.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {otherProducts.length > 0 && (
        <section>
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h2 className="h5 fw-bold mb-0">Sản phẩm liên quan</h2>
            <Link to="/products" className="text-decoration-none small fw-semibold">Xem tất cả →</Link>
          </div>
          <div className="row row-cols-1 row-cols-sm-2 row-cols-lg-4 g-4">
            {otherProducts.map((p) => (
              <div className="col" key={p.id}>
                <Item id={p.id} src={p.image} name={p.name} category={p.category} brand={p.brand} price={p.price} stock={p.stock} soldCount={p.soldCount} colors={p.colors} featured={p.featured} avgRating={p.avgRating} reviewCount={p.reviewCount} />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
