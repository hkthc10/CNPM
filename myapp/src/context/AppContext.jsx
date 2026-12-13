import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { callGraphQL } from '../api';

// eslint-disable-next-line react-refresh/only-export-components
export const AppContext = createContext();

// eslint-disable-next-line react-refresh/only-export-components
export function useApp() {
  return useContext(AppContext);
}

const CART_KEY = 'techshop_cart_v1';
const FAVORITES_KEY = 'techshop_favorites_v1';
const COMPARE_KEY = 'techshop_compare_v1';
const RECENT_KEY = 'techshop_recent_v1';
const MAX_COMPARE = 3;
const MAX_RECENT = 6;

function scopedKey(baseKey, userId) {
  return `${baseKey}_${userId || 'guest'}`;
}

function readJson(baseKey, userId, fallback = []) {
  try {
    const raw = localStorage.getItem(scopedKey(baseKey, userId));
    const parsed = raw ? JSON.parse(raw) : fallback;
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(baseKey, userId, val) {
  try {
    localStorage.setItem(scopedKey(baseKey, userId), JSON.stringify(val));
  } catch {
    // Bỏ qua nếu đầy bộ nhớ
  }
}

export function AppProvider({ children }) {
  const [theme, setThemeState] = useState(() => {
    const saved = localStorage.getItem('theme');
    return saved === 'light' || saved === 'dark' ? saved : 'dark';
  });

  const [user, setUserState] = useState(() => {
    const token = sessionStorage.getItem('token');
    if (!token) {
      sessionStorage.removeItem('User');
      return null;
    }
    const savedUser = sessionStorage.getItem('User');
    try {
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });
  const [loadingUser, setLoadingUser] = useState(() => Boolean(sessionStorage.getItem('token')));

  const userScope = user?.id || 'guest';
  const [cart, setCart] = useState(() => readJson(CART_KEY, userScope, []));
  const [favorites, setFavorites] = useState(() => readJson(FAVORITES_KEY, userScope, []).map(String));
  const [compareIds, setCompareIds] = useState(() =>
    readJson(COMPARE_KEY, userScope, []).map(String).slice(0, MAX_COMPARE)
  );
  const [recentIds, setRecentIds] = useState(() =>
    readJson(RECENT_KEY, userScope, []).map(String).slice(0, MAX_RECENT)
  );
  const [toasts, setToasts] = useState([]);

  const userScopeRef = useRef(userScope);
  const cartRef = useRef(cart);
  const favoritesRef = useRef(favorites);
  const compareRef = useRef(compareIds);
  const recentRef = useRef(recentIds);

  useEffect(() => {
    userScopeRef.current = userScope;
  }, [userScope]);

  useEffect(() => {
    cartRef.current = cart;
  }, [cart]);

  useEffect(() => {
    favoritesRef.current = favorites;
  }, [favorites]);

  useEffect(() => {
    compareRef.current = compareIds;
  }, [compareIds]);

  useEffect(() => {
    recentRef.current = recentIds;
  }, [recentIds]);

  const loadScopedLists = useCallback((nextUserId) => {
    const scope = nextUserId || 'guest';
    userScopeRef.current = scope;
    const nextCart = readJson(CART_KEY, scope, []);
    const nextFavorites = readJson(FAVORITES_KEY, scope, []).map(String);
    const nextCompare = readJson(COMPARE_KEY, scope, []).map(String).slice(0, MAX_COMPARE);
    const nextRecent = readJson(RECENT_KEY, scope, []).map(String).slice(0, MAX_RECENT);

    cartRef.current = nextCart;
    favoritesRef.current = nextFavorites;
    compareRef.current = nextCompare;
    recentRef.current = nextRecent;

    setCart(nextCart);
    setFavorites(nextFavorites);
    setCompareIds(nextCompare);
    setRecentIds(nextRecent);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  // --- Giỏ hàng (Cart - yêu cầu đăng nhập) ---
  const addToCart = useCallback(
    (product, quantity = 1, selectedColor = '') => {
      if (!user) {
        showToast('Vui lòng đăng nhập để thêm sản phẩm vào giỏ hàng', 'warning');
        return false;
      }
      if (!product || !product.id) return false;
      const maxStock = Number(product.stock ?? 99);
      if (maxStock <= 0) {
        showToast('Sản phẩm hiện đã hết hàng', 'warning');
        return false;
      }
      const strId = String(product.id);
      const color = String(selectedColor || product.color || '').trim();
      const cartKey = `${strId}::${color}`;
      const currentCart = cartRef.current;
      const existing = currentCart.find((c) => `${c.productId}::${c.color || ''}` === cartKey);
      const nextQty = Math.min(maxStock, (existing?.quantity || 0) + Math.max(1, Number(quantity) || 1));
      const next = existing
        ? currentCart.map((c) => (`${c.productId}::${c.color || ''}` === cartKey ? { ...c, quantity: nextQty } : c))
        : [
            ...currentCart,
            {
              productId: strId,
              name: product.name,
              color,
              price: Number(product.price || 0),
              image: product.image || product.src || '',
              stock: maxStock,
              quantity: nextQty,
            },
          ];
      cartRef.current = next;
      setCart(next);
      writeJson(CART_KEY, userScopeRef.current, next);
      showToast(
        `Đã thêm "${product.name}"${color ? ` (${color})` : ''} vào giỏ hàng`,
        'success'
      );
      return true;
    },
    [user, showToast]
  );

  const updateCartQuantity = useCallback((productId, quantity, color = '') => {
    const cartKey = `${String(productId)}::${color || ''}`;
    const qty = Math.max(1, Number(quantity) || 1);
    const next = cartRef.current.map((c) => {
      if (`${c.productId}::${c.color || ''}` !== cartKey) return c;
      const maxStock = Number(c.stock ?? 99);
      return { ...c, quantity: Math.min(maxStock, qty) };
    });
    cartRef.current = next;
    setCart(next);
    writeJson(CART_KEY, userScopeRef.current, next);
  }, []);

  const removeFromCart = useCallback(
    (productId, color = '') => {
      const cartKey = `${String(productId)}::${color || ''}`;
      const next = cartRef.current.filter((c) => `${c.productId}::${c.color || ''}` !== cartKey);
      cartRef.current = next;
      setCart(next);
      writeJson(CART_KEY, userScopeRef.current, next);
      showToast('Đã xóa sản phẩm khỏi giỏ hàng', 'secondary');
    },
    [showToast]
  );

  const clearCart = useCallback(() => {
    cartRef.current = [];
    setCart([]);
    localStorage.removeItem(scopedKey(CART_KEY, userScopeRef.current));
  }, []);

  const cartCount = cart.reduce((sum, item) => sum + Number(item.quantity || 0), 0);

  // --- Yêu thích, So sánh, Vừa xem ---
  const addRecentlyViewed = useCallback((id) => {
    if (!id) return;
    const strId = String(id);
    const next = [strId, ...recentRef.current.filter((x) => x !== strId)].slice(0, MAX_RECENT);
    recentRef.current = next;
    setRecentIds(next);
    writeJson(RECENT_KEY, userScopeRef.current, next);
  }, []);

  const toggleFavorite = useCallback(
    (id) => {
      if (!user) {
        showToast('Vui lòng đăng nhập để lưu sản phẩm yêu thích', 'warning');
        return false;
      }
      const strId = String(id);
      const currentFavs = favoritesRef.current;
      const exists = currentFavs.includes(strId);
      const next = exists ? currentFavs.filter((x) => x !== strId) : [...currentFavs, strId];
      favoritesRef.current = next;
      setFavorites(next);
      writeJson(FAVORITES_KEY, userScopeRef.current, next);
      showToast(
        exists ? 'Đã bỏ khỏi danh sách yêu thích' : 'Đã lưu vào danh sách yêu thích',
        exists ? 'secondary' : 'success'
      );
      return true;
    },
    [user, showToast]
  );

  const isFavorite = useCallback((id) => favorites.includes(String(id)), [favorites]);

  const toggleCompare = useCallback(
    (id) => {
      const strId = String(id);
      const currentCompare = compareRef.current;
      if (currentCompare.includes(strId)) {
        const next = currentCompare.filter((x) => x !== strId);
        compareRef.current = next;
        setCompareIds(next);
        writeJson(COMPARE_KEY, userScopeRef.current, next);
        showToast('Đã gỡ khỏi danh sách so sánh', 'secondary');
        return;
      }
      if (currentCompare.length >= MAX_COMPARE) {
        showToast(`Chỉ có thể so sánh tối đa ${MAX_COMPARE} sản phẩm cùng lúc.`, 'warning');
        return;
      }
      const next = [...currentCompare, strId];
      compareRef.current = next;
      setCompareIds(next);
      writeJson(COMPARE_KEY, userScopeRef.current, next);
      showToast(`Đã thêm vào bảng so sánh (${next.length}/${MAX_COMPARE})`, 'primary');
    },
    [showToast]
  );

  const clearCompare = useCallback(() => {
    compareRef.current = [];
    setCompareIds([]);
    localStorage.removeItem(scopedKey(COMPARE_KEY, userScopeRef.current));
    showToast('Đã xóa toàn bộ danh sách so sánh', 'secondary');
  }, [showToast]);

  const isCompared = useCallback((id) => compareIds.includes(String(id)), [compareIds]);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      localStorage.setItem('theme', next);
      document.documentElement.setAttribute('data-bs-theme', next);
      return next;
    });
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-bs-theme', theme);
  }, [theme]);

  const setUser = useCallback(
    (userData) => {
      setUserState(userData);
      if (userData) {
        sessionStorage.setItem('User', JSON.stringify(userData));
      } else {
        sessionStorage.removeItem('User');
      }
      loadScopedLists(userData?.id || 'guest');
    },
    [loadScopedLists]
  );

  const logout = useCallback(async () => {
    const token = sessionStorage.getItem('token');
    if (token) {
      try {
        await callGraphQL(`mutation { signout }`);
      } catch {
        // Bỏ qua
      }
    }
    sessionStorage.removeItem('token');
    setUser(null);
    showToast('Đã đăng xuất tài khoản', 'info');
  }, [setUser, showToast]);

  const refreshUser = useCallback(async () => {
    const token = sessionStorage.getItem('token');
    if (!token) return null;
    try {
      const data = await callGraphQL(`query { me { id name email phone address rank roleName balance } }`);
      if (data.me) {
        setUser(data.me);
        return data.me;
      }
    } catch {
      // Giữ trạng thái hiện tại nếu lỗi tạm thời
    }
    return null;
  }, [setUser]);

  useEffect(() => {
    const token = sessionStorage.getItem('token');
    if (!token) return;
    let cancelled = false;
    (async () => {
      try {
        const data = await callGraphQL(`query { me { id name email phone address rank roleName balance } }`);
        if (cancelled) return;
        if (data.me) {
          setUser(data.me);
        } else {
          sessionStorage.removeItem('token');
          setUser(null);
        }
      } catch {
        if (!cancelled) {
          sessionStorage.removeItem('token');
          setUser(null);
        }
      } finally {
        if (!cancelled) setLoadingUser(false);
      }
    })();
    return () => { cancelled = true; };
  }, [setUser]);

  return (
    <AppContext.Provider
      value={{
        user,
        setUser,
        refreshUser,
        loadingUser,
        logout,
        theme,
        toggleTheme,
        cart,
        cartCount,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        favorites,
        toggleFavorite,
        isFavorite,
        compareIds,
        toggleCompare,
        clearCompare,
        isCompared,
        recentIds,
        addRecentlyViewed,
        toasts,
        showToast,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}
