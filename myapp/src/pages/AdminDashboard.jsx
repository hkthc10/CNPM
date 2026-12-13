import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { callGraphQL, IS_DEMO_MODE } from '../api';
import { AppContext } from '../context/AppContext';
import AdminUsersTab from '../components/AdminUsersTab';
import defaultImg from '../assets/DefaultImg.png';
import {
  ORDER_STATUSES,
  PRODUCT_CATEGORIES,
  canDeleteProduct,
  canManageUsers,
  compressImageFile,
  formatDate,
  formatImageSrc,
  formatPrice,
  getOrderStatusBadge,
  getRoleBadgeClass,
  getRoleLabel,
} from '../utils/roles';

const ADMIN_PRODUCTS_PER_PAGE = 6;

export default function AdminDashboard() {
  const { user, setUser, showToast } = useContext(AppContext);
  const isUserAdmin = canManageUsers(user);
  const allowDeleteProduct = canDeleteProduct(user);
  const fileInputRef = useRef(null);

  const [activeTab, setActiveTab] = useState('orders');
  const [stats, setStats] = useState(null);

  // Đơn hàng
  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);

  // Sản phẩm
  const [products, setProducts] = useState([]);
  const [productSearch, setProductSearch] = useState('');
  const [productPage, setProductPage] = useState(1);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [productName, setProductName] = useState('');
  const [productCategory, setProductCategory] = useState('Laptop');
  const [productBrand, setProductBrand] = useState('');
  const [productPrice, setProductPrice] = useState('');
  const [productStock, setProductStock] = useState('20');
  const [productDesc, setProductDesc] = useState('');
  const [productSpecs, setProductSpecs] = useState('');
  const [productColors, setProductColors] = useState('Đen, Bạc, Xanh dương');
  const [productFeatured, setProductFeatured] = useState(false);
  const [productImageBase64, setProductImageBase64] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [savingProduct, setSavingProduct] = useState(false);

  // Người dùng, Liên hệ, Đánh giá
  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [inquiries, setInquiries] = useState([]);
  const [subscribers, setSubscribers] = useState([]);
  const [loadingPartners, setLoadingPartners] = useState(false);
  const [reviews, setReviews] = useState([]);
  const [loadingReviews, setLoadingReviews] = useState(false);

  const loadCoreData = useCallback(async () => {
    const data = await callGraphQL(`
      query {
        products {
          id name image description createdAt category brand price stock soldCount specs colors featured views avgRating reviewCount
        }
        orders {
          id orderCode customerName email phone address paymentMethod couponCode discountAmount shippingFee totalAmount note status createdAt
          items { id productName color unitPrice quantity lineTotal }
        }
        siteStats {
          totalProducts totalViews totalOrders totalSold totalRevenue totalReviews totalInquiries totalSubscribers avgRating
        }
      }
    `);
    return {
      products: data.products || [],
      orders: data.orders || [],
      stats: data.siteStats || null,
    };
  }, []);

  const fetchCore = useCallback(async () => {
    setLoadingProducts(true);
    setLoadingOrders(true);
    try {
      const res = await loadCoreData();
      setProducts(res.products);
      setOrders(res.orders);
      setStats(res.stats);
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      setLoadingProducts(false);
      setLoadingOrders(false);
    }
  }, [loadCoreData, showToast]);

  const loadUsersData = useCallback(async () => {
    const data = await callGraphQL(`query { users { id name email phone address rank roleName balance } }`);
    return data.users || [];
  }, []);

  const fetchUsers = useCallback(async () => {
    if (!isUserAdmin) return;
    setLoadingUsers(true);
    try {
      setUsers(await loadUsersData());
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      setLoadingUsers(false);
    }
  }, [isUserAdmin, loadUsersData, showToast]);

  const loadPartnersData = useCallback(async () => {
    const data = await callGraphQL(`
      query {
        inquiries { id name email organization type message status createdAt }
        subscribers { id email createdAt }
      }
    `);
    return { inquiries: data.inquiries || [], subscribers: data.subscribers || [] };
  }, []);

  const fetchPartners = useCallback(async () => {
    if (!isUserAdmin) return;
    setLoadingPartners(true);
    try {
      const res = await loadPartnersData();
      setInquiries(res.inquiries);
      setSubscribers(res.subscribers);
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      setLoadingPartners(false);
    }
  }, [isUserAdmin, loadPartnersData, showToast]);

  const loadReviewsData = useCallback(async () => {
    const data = await callGraphQL(`query { allReviews { id productId authorName rating comment createdAt } }`);
    return data.allReviews || [];
  }, []);

  const fetchReviews = useCallback(async () => {
    if (!isUserAdmin) return;
    setLoadingReviews(true);
    try {
      setReviews(await loadReviewsData());
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      setLoadingReviews(false);
    }
  }, [isUserAdmin, loadReviewsData, showToast]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await loadCoreData();
        if (!cancelled) {
          setProducts(res.products);
          setOrders(res.orders);
          setStats(res.stats);
        }
      } catch (err) {
        if (!cancelled) showToast(err.message, 'danger');
      } finally {
        if (!cancelled) {
          setLoadingProducts(false);
          setLoadingOrders(false);
        }
      }
    })();
    return () => { cancelled = true; };
  }, [loadCoreData, showToast]);

  useEffect(() => {
    if (activeTab !== 'users' || !isUserAdmin) return;
    let cancelled = false;
    (async () => {
      try {
        const list = await loadUsersData();
        if (!cancelled) setUsers(list);
      } catch (err) {
        if (!cancelled) showToast(err.message, 'danger');
      } finally {
        if (!cancelled) setLoadingUsers(false);
      }
    })();
    return () => { cancelled = true; };
  }, [activeTab, isUserAdmin, loadUsersData, showToast]);

  useEffect(() => {
    if (activeTab !== 'partners' || !isUserAdmin) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await loadPartnersData();
        if (!cancelled) {
          setInquiries(res.inquiries);
          setSubscribers(res.subscribers);
        }
      } catch (err) {
        if (!cancelled) showToast(err.message, 'danger');
      } finally {
        if (!cancelled) setLoadingPartners(false);
      }
    })();
    return () => { cancelled = true; };
  }, [activeTab, isUserAdmin, loadPartnersData, showToast]);

  useEffect(() => {
    if (activeTab !== 'reviews' || !isUserAdmin) return;
    let cancelled = false;
    (async () => {
      try {
        const list = await loadReviewsData();
        if (!cancelled) setReviews(list);
      } catch (err) {
        if (!cancelled) showToast(err.message, 'danger');
      } finally {
        if (!cancelled) setLoadingReviews(false);
      }
    })();
    return () => { cancelled = true; };
  }, [activeTab, isUserAdmin, loadReviewsData, showToast]);

  const resetProductForm = () => {
    setEditingId(null);
    setProductName('');
    setProductCategory('Laptop');
    setProductBrand('');
    setProductPrice('');
    setProductStock('20');
    setProductDesc('');
    setProductSpecs('');
    setProductColors('Đen, Bạc, Xanh dương');
    setProductFeatured(false);
    setProductImageBase64(null);
    setImagePreview('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleImageFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setImagePreview(compressed);
      setProductImageBase64(compressed.includes(',') ? compressed.split(',')[1] : compressed);
    } catch (err) {
      showToast(err.message || 'Không thể xử lý hình ảnh', 'danger');
    }
  };

  const handleStartEdit = (p) => {
    setEditingId(p.id);
    setProductName(p.name || '');
    setProductCategory(p.category || 'Khác');
    setProductBrand(p.brand || '');
    setProductPrice(p.price ? String(p.price) : '');
    setProductStock(String(p.stock ?? 20));
    setProductDesc(p.description || '');
    setProductSpecs(p.specs || '');
    setProductColors(p.colors || 'Đen, Bạc');
    setProductFeatured(Boolean(p.featured));
    setProductImageBase64(null);
    setImagePreview(formatImageSrc(p.image));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmitProduct = async (e) => {
    e.preventDefault();
    if (!productName.trim()) {
      showToast('Vui lòng nhập tên sản phẩm', 'warning');
      return;
    }
    setSavingProduct(true);
    try {
      const vars = {
        name: productName.trim(),
        image: productImageBase64,
        description: productDesc.trim(),
        category: productCategory,
        brand: productBrand.trim(),
        price: Number(productPrice) || 0,
        stock: Number(productStock) || 0,
        specs: productSpecs.trim(),
        colors: productColors.trim(),
        featured: productFeatured,
      };
      if (editingId) {
        await callGraphQL(
          `mutation EditProduct($id: ID!, $name: String!, $image: String, $description: String, $category: String, $brand: String, $price: Int, $stock: Int, $specs: String, $colors: String, $featured: Boolean) {
            editProduct(id: $id, name: $name, image: $image, description: $description, category: $category, brand: $brand, price: $price, stock: $stock, specs: $specs, colors: $colors, featured: $featured) { id }
          }`,
          { id: editingId, ...vars }
        );
        showToast('Cập nhật sản phẩm thành công!', 'success');
      } else {
        await callGraphQL(
          `mutation AddProduct($name: String!, $image: String, $description: String, $category: String, $brand: String, $price: Int, $stock: Int, $specs: String, $colors: String, $featured: Boolean) {
            addProduct(name: $name, image: $image, description: $description, category: $category, brand: $brand, price: $price, stock: $stock, specs: $specs, colors: $colors, featured: $featured) { id }
          }`,
          vars
        );
        showToast('Thêm sản phẩm thành công!', 'success');
      }
      resetProductForm();
      fetchCore();
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (p) => {
    if (!allowDeleteProduct) return;
    if (!window.confirm(`Xóa sản phẩm "${p.name}"?`)) return;
    try {
      await callGraphQL(`mutation DelProduct($id: ID!) { delProduct(id: $id) }`, { id: p.id });
      if (editingId === p.id) resetProductForm();
      showToast('Đã xóa sản phẩm!', 'info');
      fetchCore();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  };

  const handleChangeOrderStatus = async (order, nextStatus) => {
    try {
      await callGraphQL(
        `mutation UpdateOrder($id: ID!, $status: String!) { updateOrderStatus(id: $id, status: $status) }`,
        { id: order.id, status: nextStatus }
      );
      showToast(`Đơn ${order.orderCode} → ${nextStatus}`, 'success');
      fetchCore();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  };

  const handleDeleteOrder = async (order) => {
    if (!window.confirm(`Xóa vĩnh viễn đơn hàng ${order.orderCode}?`)) return;
    try {
      await callGraphQL(`mutation DelOrder($id: ID!) { delOrder(id: $id) }`, { id: order.id });
      showToast(`Đã xóa đơn hàng ${order.orderCode}`, 'info');
      fetchCore();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  };

  const handleToggleInquiryStatus = async (inq) => {
    const nextStatus = inq.status === 'Đã liên hệ' ? 'Mới' : 'Đã liên hệ';
    try {
      await callGraphQL(`mutation UpdateInquiry($id: ID!, $status: String!) { updateInquiryStatus(id: $id, status: $status) }`, { id: inq.id, status: nextStatus });
      showToast('Đã cập nhật trạng thái liên hệ!', 'success');
      fetchPartners();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  };

  const handleDeleteInquiry = async (inq) => {
    if (!window.confirm(`Xóa liên hệ của "${inq.name}"?`)) return;
    try {
      await callGraphQL(`mutation DelInquiry($id: ID!) { delInquiry(id: $id) }`, { id: inq.id });
      showToast('Đã xóa liên hệ!', 'info');
      fetchPartners();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  };

  const handleDeleteSubscriber = async (sub) => {
    if (!window.confirm(`Xóa email "${sub.email}"?`)) return;
    try {
      await callGraphQL(`mutation DelSubscriber($id: ID!) { delSubscriber(id: $id) }`, { id: sub.id });
      showToast('Đã xóa email bản tin!', 'info');
      fetchPartners();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  };

  const handleDeleteReview = async (rev) => {
    if (!window.confirm(`Xóa đánh giá của "${rev.authorName}"?`)) return;
    try {
      await callGraphQL(`mutation DelReview($id: ID!) { delReview(id: $id) }`, { id: rev.id });
      showToast('Đã xóa đánh giá!', 'info');
      fetchReviews();
      fetchCore();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  };

  const handleExportBackup = () => {
    const payload = { exportedAt: new Date().toISOString(), stats, products, orders };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `techshop-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Đã tải tệp sao lưu JSON!', 'success');
  };

  const handleResetDemoData = () => {
    if (!window.confirm('Khôi phục dữ liệu mẫu?')) return;
    [
      'techshop_demo_products_v1',
      'techshop_demo_users_v1',
      'techshop_demo_orders_v1',
      'techshop_demo_reviews_v1',
      'techshop_demo_inquiries_v1',
      'techshop_demo_subscribers_v1',
    ].forEach((k) => localStorage.removeItem(k));
    showToast('Đã khôi phục dữ liệu mẫu!', 'info');
    fetchCore();
    if (isUserAdmin) {
      fetchUsers();
      fetchPartners();
      fetchReviews();
    }
  };

  const filteredProducts = products.filter((p) => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (p.name || '').toLowerCase().includes(q) ||
      (p.brand || '').toLowerCase().includes(q) ||
      (p.category || '').toLowerCase().includes(q)
    );
  });

  const totalProductPages = Math.max(1, Math.ceil(filteredProducts.length / ADMIN_PRODUCTS_PER_PAGE));
  const safePage = Math.min(productPage, totalProductPages);
  const paginatedProducts = filteredProducts.slice(
    (safePage - 1) * ADMIN_PRODUCTS_PER_PAGE,
    safePage * ADMIN_PRODUCTS_PER_PAGE
  );

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <div className="d-flex align-items-center gap-2">
          <h2 className="h3 fw-bold mb-0">
            {isUserAdmin ? 'Quản trị Bán hàng & Doanh thu' : 'Quản lý Đơn hàng & Sản phẩm'}
          </h2>
          <span className={getRoleBadgeClass(user?.rank)}>{getRoleLabel(user?.rank)}</span>
        </div>
        <div className="d-flex flex-wrap gap-2">
          {IS_DEMO_MODE && isUserAdmin && (
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={handleResetDemoData}>
              ↻ Khôi phục dữ liệu mẫu
            </button>
          )}
          <button type="button" className="btn btn-outline-primary btn-sm" onClick={handleExportBackup}>
            ⬇ Sao lưu JSON
          </button>
        </div>
      </div>

      {stats && (
        <div className="row g-3 mb-4">
          <div className="col-12 col-md-4 col-lg-3">
            <div className="card bg-body-tertiary border-success border-opacity-50 text-center p-3 h-100">
              <div className="fs-5 fw-bold text-success">{formatPrice(stats.totalRevenue)}</div>
              <div className="small text-secondary">Doanh thu (đơn hợp lệ)</div>
            </div>
          </div>
          <div className="col-6 col-md-4 col-lg-2">
            <div className="card bg-body-tertiary border-secondary-subtle text-center p-3 h-100">
              <div className="fs-4 fw-bold text-primary">{stats.totalOrders}</div>
              <div className="small text-secondary">Đơn hàng</div>
            </div>
          </div>
          <div className="col-6 col-md-4 col-lg-2">
            <div className="card bg-body-tertiary border-secondary-subtle text-center p-3 h-100">
              <div className="fs-4 fw-bold text-info">{stats.totalSold}</div>
              <div className="small text-secondary">SP đã bán</div>
            </div>
          </div>
          <div className="col-6 col-md-6 col-lg-2">
            <div className="card bg-body-tertiary border-secondary-subtle text-center p-3 h-100">
              <div className="fs-4 fw-bold">{stats.totalProducts}</div>
              <div className="small text-secondary">Sản phẩm</div>
            </div>
          </div>
          <div className="col-6 col-md-6 col-lg-3">
            <div className="card bg-body-tertiary border-secondary-subtle text-center p-3 h-100">
              <div className="fs-4 fw-bold text-warning">
                {stats.totalReviews} <span className="text-secondary fs-6">({stats.avgRating > 0 ? `★ ${stats.avgRating}` : '—'})</span>
              </div>
              <div className="small text-secondary">Đánh giá khách hàng</div>
            </div>
          </div>
        </div>
      )}

      <ul className="nav nav-pills mb-4 gap-2">
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${activeTab === 'orders' ? 'active' : 'bg-body-tertiary text-body border border-secondary-subtle'}`}
            onClick={() => setActiveTab('orders')}
          >
            Đơn hàng ({orders.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${activeTab === 'products' ? 'active' : 'bg-body-tertiary text-body border border-secondary-subtle'}`}
            onClick={() => setActiveTab('products')}
          >
            Sản phẩm & Kho
          </button>
        </li>
        {isUserAdmin && (
          <>
            <li className="nav-item">
              <button
                type="button"
                className={`nav-link ${activeTab === 'users' ? 'active' : 'bg-body-tertiary text-body border border-secondary-subtle'}`}
                onClick={() => { setLoadingUsers(true); setActiveTab('users'); }}
              >
                Người dùng
              </button>
            </li>
            <li className="nav-item">
              <button
                type="button"
                className={`nav-link ${activeTab === 'partners' ? 'active' : 'bg-body-tertiary text-body border border-secondary-subtle'}`}
                onClick={() => { setLoadingPartners(true); setActiveTab('partners'); }}
              >
                Liên hệ & Bản tin
              </button>
            </li>
            <li className="nav-item">
              <button
                type="button"
                className={`nav-link ${activeTab === 'reviews' ? 'active' : 'bg-body-tertiary text-body border border-secondary-subtle'}`}
                onClick={() => { setLoadingReviews(true); setActiveTab('reviews'); }}
              >
                Kiểm duyệt Đánh giá
              </button>
            </li>
          </>
        )}
      </ul>

      {/* Tab Đơn hàng */}
      {activeTab === 'orders' && (
        <div className="card bg-body-tertiary border-secondary-subtle">
          <div className="card-header d-flex justify-content-between align-items-center">
            <span className="fw-semibold">Danh sách đơn hàng ({orders.length})</span>
            <button className="btn btn-outline-secondary btn-sm" onClick={fetchCore}>Làm mới</button>
          </div>
          {loadingOrders ? (
            <div className="p-4 text-center text-secondary">Đang tải...</div>
          ) : orders.length === 0 ? (
            <div className="p-4 text-center text-secondary">Chưa có đơn hàng nào.</div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0 small">
                <thead>
                  <tr>
                    <th>Mã đơn & Ngày</th>
                    <th>Khách hàng & Giao hàng</th>
                    <th>Sản phẩm đặt mua</th>
                    <th>Tổng tiền</th>
                    <th style={{ width: 170 }}>Trạng thái</th>
                    {isUserAdmin && <th className="text-end">Xóa</th>}
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td className="text-nowrap">
                        <div className="fw-bold">{o.orderCode}</div>
                        <div className="text-secondary">{formatDate(o.createdAt)}</div>
                        <span className={getOrderStatusBadge(o.status)}>{o.status}</span>
                      </td>
                      <td>
                        <div className="fw-semibold">{o.customerName} — {o.phone}</div>
                        <div className="text-secondary">{o.address}</div>
                        <div className="text-secondary">{o.paymentMethod}{o.note ? ` • ${o.note}` : ''}</div>
                      </td>
                      <td>
                        {o.items.map((it) => (
                          <div key={it.id}>
                            {it.productName}
                            {it.color ? <span className="text-secondary"> ({it.color})</span> : null}{' '}
                            <strong>× {it.quantity}</strong>
                          </div>
                        ))}
                        {o.couponCode && (
                          <span className="badge text-bg-success mt-1">
                            Mã {o.couponCode} (-{formatPrice(o.discountAmount)})
                          </span>
                        )}
                      </td>
                      <td className="fw-bold text-primary text-nowrap">{formatPrice(o.totalAmount)}</td>
                      <td>
                        <select
                          className="form-select form-select-sm"
                          value={o.status}
                          onChange={(e) => handleChangeOrderStatus(o, e.target.value)}
                        >
                          {ORDER_STATUSES.map((st) => (
                            <option key={st} value={st}>{st}</option>
                          ))}
                        </select>
                      </td>
                      {isUserAdmin && (
                        <td className="text-end">
                          <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => handleDeleteOrder(o)}>
                            Xóa
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab Sản phẩm & Kho */}
      {activeTab === 'products' && (
        <div className="row g-4">
          <div className="col-12 col-lg-4">
            <div className="card bg-body-tertiary border-secondary-subtle">
              <div className="card-header fw-semibold">{editingId ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm mới'}</div>
              <div className="card-body">
                <form onSubmit={handleSubmitProduct}>
                  <div className="mb-2">
                    <label className="form-label small">Tên sản phẩm *</label>
                    <input type="text" className="form-control form-control-sm" value={productName} onChange={(e) => setProductName(e.target.value)} required />
                  </div>
                  <div className="row g-2 mb-2">
                    <div className="col-6">
                      <label className="form-label small">Danh mục</label>
                      <select className="form-select form-select-sm" value={productCategory} onChange={(e) => setProductCategory(e.target.value)}>
                        {PRODUCT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                    <div className="col-6">
                      <label className="form-label small">Thương hiệu</label>
                      <input type="text" className="form-control form-control-sm" value={productBrand} onChange={(e) => setProductBrand(e.target.value)} />
                    </div>
                  </div>
                  <div className="row g-2 mb-2">
                    <div className="col-7">
                      <label className="form-label small">Giá bán (VNĐ)</label>
                      <input type="number" min="0" className="form-control form-control-sm" value={productPrice} onChange={(e) => setProductPrice(e.target.value)} />
                    </div>
                    <div className="col-5">
                      <label className="form-label small">Tồn kho</label>
                      <input type="number" min="0" className="form-control form-control-sm" value={productStock} onChange={(e) => setProductStock(e.target.value)} />
                    </div>
                  </div>
                  <div className="mb-2">
                    <label className="form-label small">Mô tả</label>
                    <textarea className="form-control form-control-sm" rows={2} value={productDesc} onChange={(e) => setProductDesc(e.target.value)} />
                  </div>
                  <div className="mb-2">
                    <label className="form-label small">Màu sắc (cách nhau dấu phẩy)</label>
                    <input type="text" className="form-control form-control-sm" value={productColors} onChange={(e) => setProductColors(e.target.value)} placeholder="VD: Đen, Bạc, Xanh dương" />
                  </div>
                  <div className="mb-2">
                    <label className="form-label small">Thông số kỹ thuật</label>
                    <textarea className="form-control form-control-sm" rows={3} value={productSpecs} onChange={(e) => setProductSpecs(e.target.value)} />
                  </div>
                  <div className="form-check mb-2">
                    <input id="admin-featured" type="checkbox" className="form-check-input" checked={productFeatured} onChange={(e) => setProductFeatured(e.target.checked)} />
                    <label htmlFor="admin-featured" className="form-check-label small">Gắn nhãn “Bán chạy / Nổi bật”</label>
                  </div>
                  <div className="mb-3">
                    <label className="form-label small">Hình ảnh</label>
                    <input ref={fileInputRef} type="file" accept="image/*" className="form-control form-control-sm" onChange={handleImageFileChange} />
                    {imagePreview && (
                      <div className="mt-2">
                        <img src={imagePreview} alt="Xem trước" className="rounded border border-secondary-subtle object-fit-cover" style={{ width: 72, height: 72 }} />
                      </div>
                    )}
                  </div>
                  <div className="d-flex gap-2">
                    <button type="submit" className="btn btn-primary btn-sm flex-grow-1" disabled={savingProduct}>
                      {savingProduct ? 'Đang lưu...' : editingId ? 'Lưu thay đổi' : '+ Thêm sản phẩm'}
                    </button>
                    {editingId && (
                      <button type="button" className="btn btn-outline-secondary btn-sm" onClick={resetProductForm}>Hủy</button>
                    )}
                  </div>
                </form>
              </div>
            </div>
          </div>

          <div className="col-12 col-lg-8">
            <div className="card bg-body-tertiary border-secondary-subtle">
              <div className="card-header fw-semibold d-flex flex-wrap justify-content-between align-items-center gap-2">
                <span>Kho sản phẩm ({filteredProducts.length})</span>
                <input
                  type="search"
                  className="form-control form-control-sm"
                  style={{ maxWidth: 240 }}
                  placeholder="Tìm tên, hãng, danh mục..."
                  value={productSearch}
                  onChange={(e) => { setProductSearch(e.target.value); setProductPage(1); }}
                />
              </div>
              {loadingProducts ? (
                <div className="p-4 text-center text-secondary">Đang tải...</div>
              ) : (
                <>
                  <div className="table-responsive">
                    <table className="table table-hover align-middle mb-0">
                      <thead>
                        <tr>
                          <th style={{ width: 58 }}>Ảnh</th>
                          <th>Sản phẩm</th>
                          <th>Giá bán</th>
                          <th className="text-center">Tồn / Đã bán</th>
                          <th className="text-end" style={{ width: allowDeleteProduct ? 185 : 130 }}>Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedProducts.map((p) => (
                          <tr key={p.id}>
                            <td><img src={formatImageSrc(p.image) || defaultImg} alt={p.name} className="rounded object-fit-cover border border-secondary-subtle" style={{ width: 46, height: 46 }} /></td>
                            <td>
                              <div className="fw-semibold">{p.name}</div>
                              <div className="small text-secondary">{p.category}{p.brand ? ` • ${p.brand}` : ''}</div>
                            </td>
                            <td className="small fw-semibold text-primary text-nowrap">{formatPrice(p.price)}</td>
                            <td className="small text-center text-nowrap">
                              <span className={p.stock <= 5 ? 'text-danger fw-bold' : ''}>{p.stock}</span> / {p.soldCount}
                            </td>
                            <td className="text-end">
                              <div className="d-inline-flex gap-2">
                                <Link to={`/itemDetail?id=${p.id}`} className="btn btn-outline-secondary btn-sm">Xem</Link>
                                <button className="btn btn-outline-warning btn-sm" onClick={() => handleStartEdit(p)}>Sửa</button>
                                {allowDeleteProduct && (
                                  <button className="btn btn-outline-danger btn-sm" onClick={() => handleDeleteProduct(p)}>Xóa</button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {totalProductPages > 1 && (
                    <div className="card-footer bg-transparent border-top border-secondary-subtle">
                      <ul className="pagination pagination-sm justify-content-center mb-0">
                        {Array.from({ length: totalProductPages }, (_, i) => i + 1).map((page) => (
                          <li key={page} className={`page-item ${page === safePage ? 'active' : ''}`}>
                            <button className="page-link" onClick={() => setProductPage(page)}>{page}</button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab Người dùng */}
      {activeTab === 'users' && isUserAdmin && (
        <AdminUsersTab
          users={users}
          loadingUsers={loadingUsers}
          currentUser={user}
          onRefresh={fetchUsers}
          onSyncCurrentUser={setUser}
          showToast={showToast}
        />
      )}

      {/* Tab Liên hệ & Bản tin */}
      {activeTab === 'partners' && isUserAdmin && (
        <div className="row g-4">
          <div className="col-12 col-lg-8">
            <div className="card bg-body-tertiary border-secondary-subtle">
              <div className="card-header d-flex justify-content-between align-items-center">
                <span className="fw-semibold">Yêu cầu hỗ trợ & Báo giá B2B ({inquiries.length})</span>
                <button className="btn btn-outline-secondary btn-sm" onClick={fetchPartners}>Làm mới</button>
              </div>
              {loadingPartners ? (
                <div className="p-4 text-center text-secondary">Đang tải...</div>
              ) : inquiries.length === 0 ? (
                <div className="p-4 text-center text-secondary">Chưa có liên hệ nào.</div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0 small">
                    <thead>
                      <tr>
                        <th>Khách hàng</th>
                        <th>Nội dung</th>
                        <th>Trạng thái</th>
                        <th className="text-end">Xử lý</th>
                      </tr>
                    </thead>
                    <tbody>
                      {inquiries.map((inq) => (
                        <tr key={inq.id}>
                          <td>
                            <div className="fw-semibold">{inq.name}</div>
                            <div className="text-secondary">{inq.organization || 'Cá nhân'}</div>
                            <div className="text-secondary">{inq.email}</div>
                          </td>
                          <td>
                            <span className="badge text-bg-info mb-1">{inq.type}</span>
                            <div>{inq.message}</div>
                          </td>
                          <td>
                            <span className={`badge ${inq.status === 'Đã liên hệ' ? 'text-bg-success' : 'text-bg-warning'}`}>{inq.status}</span>
                          </td>
                          <td className="text-end text-nowrap">
                            <div className="d-inline-flex gap-2">
                              <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => handleToggleInquiryStatus(inq)}>
                                {inq.status === 'Đã liên hệ' ? 'Đánh dấu Mới' : 'Đã liên hệ'}
                              </button>
                              <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => handleDeleteInquiry(inq)}>Xóa</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          <div className="col-12 col-lg-4">
            <div className="card bg-body-tertiary border-secondary-subtle">
              <div className="card-header fw-semibold">Đăng ký nhận ưu đãi ({subscribers.length})</div>
              {loadingPartners ? (
                <div className="p-4 text-center text-secondary">Đang tải...</div>
              ) : subscribers.length === 0 ? (
                <div className="p-4 text-center text-secondary small">Chưa có email đăng ký.</div>
              ) : (
                <ul className="list-group list-group-flush">
                  {subscribers.map((sub) => (
                    <li key={sub.id} className="list-group-item bg-transparent d-flex justify-content-between align-items-center small">
                      <span className="text-truncate">{sub.email}</span>
                      <div className="d-flex align-items-center gap-2 ms-2">
                        <span className="text-secondary text-nowrap">{formatDate(sub.createdAt)}</span>
                        <button type="button" className="btn btn-outline-danger btn-sm py-0 px-1" onClick={() => handleDeleteSubscriber(sub)}>✕</button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab Kiểm duyệt Đánh giá */}
      {activeTab === 'reviews' && isUserAdmin && (
        <div className="card bg-body-tertiary border-secondary-subtle">
          <div className="card-header d-flex justify-content-between align-items-center">
            <span className="fw-semibold">Kiểm duyệt đánh giá ({reviews.length})</span>
            <button className="btn btn-outline-secondary btn-sm" onClick={fetchReviews}>Làm mới</button>
          </div>
          {loadingReviews ? (
            <div className="p-4 text-center text-secondary">Đang tải...</div>
          ) : reviews.length === 0 ? (
            <div className="p-4 text-center text-secondary">Chưa có đánh giá nào.</div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0 small">
                <thead>
                  <tr>
                    <th>Sản phẩm</th>
                    <th>Khách hàng</th>
                    <th className="text-center">Điểm</th>
                    <th>Nội dung</th>
                    <th className="text-end">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {reviews.map((rev) => {
                    const prod = products.find((p) => String(p.id) === String(rev.productId));
                    return (
                      <tr key={rev.id}>
                        <td><Link to={`/itemDetail?id=${rev.productId}`} className="fw-semibold text-decoration-none">{prod ? prod.name : `Sản phẩm #${rev.productId}`}</Link></td>
                        <td className="fw-semibold">{rev.authorName}</td>
                        <td className="text-center text-warning text-nowrap">{'★'.repeat(rev.rating)}</td>
                        <td>{rev.comment}</td>
                        <td className="text-end">
                          <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => handleDeleteReview(rev)}>Xóa</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
