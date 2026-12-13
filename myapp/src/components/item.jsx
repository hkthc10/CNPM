import { useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import defaultImg from '../assets/DefaultImg.png';
import { AppContext } from '../context/AppContext';
import { formatImageSrc, formatPrice, getColorHex, parseColors } from '../utils/roles';

export default function Item({
  id,
  src,
  name,
  category,
  brand,
  price,
  stock = 10,
  soldCount = 0,
  colors = '',
  featured,
  avgRating = 0,
  reviewCount = 0,
}) {
  const navigate = useNavigate();
  const { isFavorite, toggleFavorite, isCompared, toggleCompare, addToCart } = useContext(AppContext);
  const imgSrc = formatImageSrc(src) || defaultImg;
  const fav = isFavorite(id);
  const cmp = isCompared(id);
  const outOfStock = Number(stock) <= 0;
  const colorList = parseColors(colors);

  const handleAddCart = (e) => {
    e.stopPropagation();
    addToCart({ id, name, price, image: src, stock }, 1, colorList[0] || '');
  };

  return (
    <div
      className="card h-100 bg-body-tertiary border-secondary-subtle overflow-hidden product-card"
      onClick={() => navigate(`/itemDetail?id=${id}`)}
    >
      <div className="position-relative bg-body-secondary overflow-hidden">
        <div className="ratio ratio-4x3">
          <img src={imgSrc} alt={name || 'Sản phẩm'} className="w-100 h-100 object-fit-cover" loading="lazy" />
        </div>

        <div
          className="position-absolute top-0 start-0 p-2 d-flex flex-wrap gap-1"
          style={{ pointerEvents: 'none', zIndex: 2 }}
        >
          {category && <span className="badge text-bg-dark bg-opacity-75">{category}</span>}
          {featured && <span className="badge text-bg-warning">Bán chạy</span>}
          {outOfStock && <span className="badge text-bg-danger">Hết hàng</span>}
        </div>

        <div className="position-absolute top-0 end-0 p-2 d-flex gap-1" style={{ zIndex: 2 }}>
          <button
            type="button"
            className={`btn btn-sm px-2 py-1 lh-1 ${fav ? 'btn-danger' : 'btn-dark bg-opacity-75 text-white border-0'}`}
            onClick={(e) => { e.stopPropagation(); toggleFavorite(id); }}
            title={fav ? 'Bỏ khỏi yêu thích' : 'Lưu vào yêu thích'}
            aria-label="Yêu thích"
          >
            {fav ? '♥' : '♡'}
          </button>
          <button
            type="button"
            className={`btn btn-sm px-2 py-1 lh-1 ${cmp ? 'btn-primary' : 'btn-dark bg-opacity-75 text-white border-0'}`}
            onClick={(e) => { e.stopPropagation(); toggleCompare(id); }}
            title={cmp ? 'Bỏ khỏi so sánh' : 'Thêm vào so sánh'}
            aria-label="So sánh"
          >
            {cmp ? '✓' : 'VS'}
          </button>
        </div>
      </div>

      <div className="card-body d-flex flex-column py-3">
        <div className="d-flex justify-content-between align-items-center gap-2 mb-1">
          <span className="text-secondary small text-truncate">{brand || 'Chính hãng'}</span>
          <span className="small text-warning fw-semibold text-nowrap">
            ★ {avgRating > 0 ? avgRating.toFixed(1) : 'Mới'}
            {reviewCount > 0 ? ` (${reviewCount})` : ''}
          </span>
        </div>

        <h5 className="card-title fs-6 text-truncate mb-1" title={name}>
          {name}
        </h5>

        <div className="d-flex align-items-center gap-1 mb-2" title={`Màu sắc: ${colorList.join(', ')}`}>
          {colorList.slice(0, 4).map((col) => (
            <span
              key={col}
              className="rounded-circle border border-secondary-subtle d-inline-block"
              style={{ width: 12, height: 12, backgroundColor: getColorHex(col) }}
            />
          ))}
          <span className="text-secondary ms-1" style={{ fontSize: '0.72rem' }}>
            {colorList.length} màu
          </span>
        </div>

        <div className="d-flex justify-content-between align-items-center mb-2">
          <span className="fw-bold text-primary">{formatPrice(price)}</span>
          {soldCount > 0 && (
            <span className="text-secondary" style={{ fontSize: '0.75rem' }}>
              Đã bán {soldCount}
            </span>
          )}
        </div>

        <button
          type="button"
          className={`btn btn-sm w-100 mt-auto ${outOfStock ? 'btn-outline-secondary' : 'btn-outline-primary'}`}
          disabled={outOfStock}
          onClick={handleAddCart}
        >
          {outOfStock ? 'Tạm hết hàng' : 'Thêm vào giỏ'}
        </button>
      </div>
    </div>
  );
}
