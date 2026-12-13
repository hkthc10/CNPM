import { useMemo, useState } from 'react';
import { callGraphQL } from '../api';
import { ROLES, formatPrice, getRoleBadgeClass, getRoleLabel } from '../utils/roles';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function AdminUsersTab({
  users,
  loadingUsers,
  currentUser,
  onRefresh,
  onSyncCurrentUser,
  showToast,
}) {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [rankDrafts, setRankDrafts] = useState({});
  const [busyId, setBusyId] = useState(null);

  // Form tạo tài khoản mới
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    email: '',
    password: '',
    rank: ROLES.CUSTOMER,
    phone: '',
    address: '',
  });
  const [creating, setCreating] = useState(false);

  // Form chỉnh sửa tài khoản
  const [editingUser, setEditingUser] = useState(null);
  const [editForm, setEditForm] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    rank: ROLES.CUSTOMER,
    newPassword: '',
  });
  const [savingEdit, setSavingEdit] = useState(false);

  const counts = useMemo(() => {
    const admin = users.filter((u) => Number(u.rank) === ROLES.ADMIN).length;
    const staff = users.filter((u) => Number(u.rank) === ROLES.STAFF).length;
    const customer = users.filter((u) => Number(u.rank) === ROLES.CUSTOMER).length;
    return { total: users.length, admin, staff, customer };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'ALL' && Number(u.rank) !== Number(roleFilter)) return false;
      if (!q) return true;
      return (
        (u.name || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q) ||
        (u.address || '').toLowerCase().includes(q)
      );
    });
  }, [users, search, roleFilter]);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    const name = createForm.name.trim();
    const email = createForm.email.trim().toLowerCase();
    const password = createForm.password;
    if (!name) {
      showToast('Vui lòng nhập họ và tên', 'warning');
      return;
    }
    if (!EMAIL_RE.test(email)) {
      showToast('Địa chỉ email không hợp lệ', 'warning');
      return;
    }
    if (!password || password.length < 6) {
      showToast('Mật khẩu phải có ít nhất 6 ký tự', 'warning');
      return;
    }

    setCreating(true);
    try {
      const data = await callGraphQL(
        `mutation AdminCreateUser($name: String!, $email: String!, $password: String!, $rank: Int!, $phone: String, $address: String) {
          adminCreateUser(name: $name, email: $email, password: $password, rank: $rank, phone: $phone, address: $address) {
            id name email phone address rank roleName balance
          }
        }`,
        {
          name,
          email,
          password,
          rank: Number(createForm.rank),
          phone: createForm.phone.trim(),
          address: createForm.address.trim(),
        }
      );
      showToast(`Đã tạo tài khoản "${data.adminCreateUser?.name || name}" (${getRoleLabel(createForm.rank)})`, 'success');
      setCreateForm({ name: '', email: '', password: '', rank: ROLES.CUSTOMER, phone: '', address: '' });
      setShowCreateForm(false);
      await onRefresh();
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      setCreating(false);
    }
  };

  const handleStartEdit = (u) => {
    setEditingUser(u);
    setEditForm({
      name: u.name || '',
      email: u.email || '',
      phone: u.phone || '',
      address: u.address || '',
      rank: Number(u.rank ?? ROLES.CUSTOMER),
      newPassword: '',
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingUser) return;
    const name = editForm.name.trim();
    const email = editForm.email.trim().toLowerCase();
    if (!name) {
      showToast('Họ và tên không được để trống', 'warning');
      return;
    }
    if (!EMAIL_RE.test(email)) {
      showToast('Địa chỉ email không hợp lệ', 'warning');
      return;
    }
    if (editForm.newPassword && editForm.newPassword.length < 6) {
      showToast('Mật khẩu mới phải có ít nhất 6 ký tự', 'warning');
      return;
    }

    setSavingEdit(true);
    try {
      const data = await callGraphQL(
        `mutation AdminUpdateUser($id: Int!, $name: String!, $email: String!, $rank: Int!, $phone: String, $address: String, $newPassword: String) {
          adminUpdateUser(id: $id, name: $name, email: $email, rank: $rank, phone: $phone, address: $address, newPassword: $newPassword) {
            id name email phone address rank roleName balance
          }
        }`,
        {
          id: Number(editingUser.id),
          name,
          email,
          rank: Number(editForm.rank),
          phone: editForm.phone.trim(),
          address: editForm.address.trim(),
          newPassword: editForm.newPassword || null,
        }
      );
      const updated = data.adminUpdateUser;
      if (updated && updated.id === currentUser?.id) {
        onSyncCurrentUser(updated);
      }
      showToast(`Đã cập nhật tài khoản "${updated?.name || name}"`, 'success');
      setEditingUser(null);
      await onRefresh();
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleQuickRankSave = async (targetUser) => {
    const nextRank = Number(rankDrafts[targetUser.id] ?? targetUser.rank);
    setBusyId(targetUser.id);
    try {
      await callGraphQL(
        `mutation SetUserRank($identify: Identify!, $rank: Int!) { setUserRank(identify: $identify, rank: $rank) }`,
        { identify: { email: targetUser.email }, rank: nextRank }
      );
      showToast(`Đã cập nhật quyền "${getRoleLabel(nextRank)}" cho ${targetUser.name}`, 'success');
      await onRefresh();
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteUser = async (targetUser) => {
    if (!window.confirm(`Xóa vĩnh viễn tài khoản "${targetUser.name}" (${targetUser.email})?`)) return;
    setBusyId(targetUser.id);
    try {
      await callGraphQL(`mutation DeleteUser($id: Int!) { deleteUser(id: $id) }`, { id: Number(targetUser.id) });
      if (editingUser?.id === targetUser.id) setEditingUser(null);
      showToast(`Đã xóa tài khoản "${targetUser.name}"`, 'info');
      await onRefresh();
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      setBusyId(null);
    }
  };

  const editIsSelf = editingUser?.id === currentUser?.id;
  const editIsLastAdmin =
    Boolean(editingUser) && Number(editingUser.rank) === ROLES.ADMIN && counts.admin <= 1;

  return (
    <div className="d-flex flex-column gap-3">
      {/* Thống kê nhanh theo vai trò */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
        <div className="d-flex flex-wrap gap-2">
          <button
            type="button"
            className={`btn btn-sm ${roleFilter === 'ALL' ? 'btn-primary' : 'btn-outline-secondary'}`}
            onClick={() => setRoleFilter('ALL')}
          >
            Tổng: <strong>{counts.total}</strong>
          </button>
          <button
            type="button"
            className={`btn btn-sm ${roleFilter === String(ROLES.ADMIN) ? 'btn-danger' : 'btn-outline-danger'}`}
            onClick={() => setRoleFilter(String(ROLES.ADMIN))}
          >
            Admin: <strong>{counts.admin}</strong>
          </button>
          <button
            type="button"
            className={`btn btn-sm ${roleFilter === String(ROLES.STAFF) ? 'btn-warning' : 'btn-outline-warning'}`}
            onClick={() => setRoleFilter(String(ROLES.STAFF))}
          >
            Nhân viên: <strong>{counts.staff}</strong>
          </button>
          <button
            type="button"
            className={`btn btn-sm ${roleFilter === String(ROLES.CUSTOMER) ? 'btn-secondary' : 'btn-outline-secondary'}`}
            onClick={() => setRoleFilter(String(ROLES.CUSTOMER))}
          >
            Khách hàng: <strong>{counts.customer}</strong>
          </button>
        </div>

        <button
          type="button"
          className={`btn btn-sm ${showCreateForm ? 'btn-outline-secondary' : 'btn-primary'}`}
          onClick={() => setShowCreateForm((prev) => !prev)}
        >
          {showCreateForm ? '✕ Đóng form tạo' : '+ Tạo tài khoản mới'}
        </button>
      </div>

      {/* Form Tạo tài khoản mới */}
      {showCreateForm && (
        <div className="card bg-body-tertiary border-primary border-opacity-50">
          <div className="card-header fw-semibold d-flex justify-content-between align-items-center">
            <span>Tạo tài khoản mới (hỗ trợ mọi vai trò)</span>
            <button type="button" className="btn-close btn-sm" onClick={() => setShowCreateForm(false)} aria-label="Đóng" />
          </div>
          <div className="card-body">
            <form onSubmit={handleCreateUser} className="row g-3" noValidate>
              <div className="col-12 col-md-4">
                <label className="form-label small">Họ và tên *</label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="VD: Nguyễn Văn B"
                  value={createForm.name}
                  onChange={(e) => setCreateForm((p) => ({ ...p, name: e.target.value }))}
                  required
                />
              </div>
              <div className="col-12 col-md-4">
                <label className="form-label small">Email *</label>
                <input
                  type="email"
                  className="form-control form-control-sm"
                  placeholder="email@example.com"
                  value={createForm.email}
                  onChange={(e) => setCreateForm((p) => ({ ...p, email: e.target.value }))}
                  required
                />
              </div>
              <div className="col-12 col-md-4">
                <label className="form-label small">Mật khẩu (≥ 6 ký tự) *</label>
                <input
                  type="password"
                  className="form-control form-control-sm"
                  placeholder="Tối thiểu 6 ký tự"
                  value={createForm.password}
                  onChange={(e) => setCreateForm((p) => ({ ...p, password: e.target.value }))}
                  required
                />
              </div>
              <div className="col-12 col-md-3">
                <label className="form-label small">Vai trò *</label>
                <select
                  className="form-select form-select-sm"
                  value={createForm.rank}
                  onChange={(e) => setCreateForm((p) => ({ ...p, rank: Number(e.target.value) }))}
                >
                  <option value={ROLES.CUSTOMER}>Khách hàng (0)</option>
                  <option value={ROLES.STAFF}>Nhân viên (1)</option>
                  <option value={ROLES.ADMIN}>Admin (2)</option>
                </select>
              </div>
              <div className="col-12 col-md-3">
                <label className="form-label small">Số điện thoại</label>
                <input
                  type="tel"
                  className="form-control form-control-sm"
                  placeholder="09xxxxxxxx"
                  value={createForm.phone}
                  onChange={(e) => setCreateForm((p) => ({ ...p, phone: e.target.value }))}
                />
              </div>
              <div className="col-12 col-md-6">
                <label className="form-label small">Địa chỉ giao hàng mặc định</label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="Số nhà, đường, quận/huyện, tỉnh/thành..."
                  value={createForm.address}
                  onChange={(e) => setCreateForm((p) => ({ ...p, address: e.target.value }))}
                />
              </div>
              <div className="col-12 d-flex justify-content-end gap-2">
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  onClick={() => setShowCreateForm(false)}
                >
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={creating}>
                  {creating ? 'Đang tạo...' : 'Tạo tài khoản'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Form Chỉnh sửa tài khoản */}
      {editingUser && (
        <div className="card bg-body-tertiary border-warning border-opacity-75">
          <div className="card-header fw-semibold d-flex justify-content-between align-items-center">
            <span>
              Chỉnh sửa tài khoản: <strong>{editingUser.name}</strong>
              {editIsSelf && <span className="badge text-bg-info ms-2">Bạn</span>}
            </span>
            <button type="button" className="btn-close btn-sm" onClick={() => setEditingUser(null)} aria-label="Đóng" />
          </div>
          <div className="card-body">
            <form onSubmit={handleSaveEdit} className="row g-3" noValidate>
              <div className="col-12 col-md-4">
                <label className="form-label small">Họ và tên *</label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  value={editForm.name}
                  onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))}
                  required
                />
              </div>
              <div className="col-12 col-md-4">
                <label className="form-label small">Email *</label>
                <input
                  type="email"
                  className="form-control form-control-sm"
                  value={editForm.email}
                  onChange={(e) => setEditForm((p) => ({ ...p, email: e.target.value }))}
                  required
                />
              </div>
              <div className="col-12 col-md-4">
                <label className="form-label small">Vai trò</label>
                <select
                  className="form-select form-select-sm"
                  value={editForm.rank}
                  disabled={editIsSelf || editIsLastAdmin}
                  onChange={(e) => setEditForm((p) => ({ ...p, rank: Number(e.target.value) }))}
                >
                  <option value={ROLES.CUSTOMER}>Khách hàng (0)</option>
                  <option value={ROLES.STAFF}>Nhân viên (1)</option>
                  <option value={ROLES.ADMIN}>Admin (2)</option>
                </select>
                {(editIsSelf || editIsLastAdmin) && (
                  <div className="form-text text-warning small">
                    {editIsSelf
                      ? 'Không thể tự hạ quyền Admin của chính mình.'
                      : 'Không thể hạ quyền Admin cuối cùng của hệ thống.'}
                  </div>
                )}
              </div>
              <div className="col-12 col-md-4">
                <label className="form-label small">Số điện thoại</label>
                <input
                  type="tel"
                  className="form-control form-control-sm"
                  value={editForm.phone}
                  onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))}
                />
              </div>
              <div className="col-12 col-md-4">
                <label className="form-label small">Địa chỉ</label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  value={editForm.address}
                  onChange={(e) => setEditForm((p) => ({ ...p, address: e.target.value }))}
                />
              </div>
              <div className="col-12 col-md-4">
                <label className="form-label small">Mật khẩu mới (bỏ trống nếu giữ nguyên)</label>
                <input
                  type="password"
                  className="form-control form-control-sm"
                  placeholder="≥ 6 ký tự nếu đổi..."
                  value={editForm.newPassword}
                  onChange={(e) => setEditForm((p) => ({ ...p, newPassword: e.target.value }))}
                />
              </div>
              <div className="col-12 d-flex justify-content-end gap-2">
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setEditingUser(null)}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-warning btn-sm" disabled={savingEdit}>
                  {savingEdit ? 'Đang lưu...' : 'Lưu thông tin'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bảng danh sách tài khoản */}
      <div className="card bg-body-tertiary border-secondary-subtle">
        <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
          <span className="fw-semibold">
            Danh sách tài khoản ({filteredUsers.length}
            {filteredUsers.length !== users.length ? ` / ${users.length}` : ''})
          </span>
          <div className="d-flex flex-wrap align-items-center gap-2">
            <input
              type="search"
              className="form-control form-control-sm"
              style={{ width: 220 }}
              placeholder="Tìm tên, email, SĐT, địa chỉ..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="form-select form-select-sm"
              style={{ width: 145 }}
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              aria-label="Lọc theo vai trò"
            >
              <option value="ALL">Tất cả vai trò</option>
              <option value={String(ROLES.ADMIN)}>Admin</option>
              <option value={String(ROLES.STAFF)}>Nhân viên</option>
              <option value={String(ROLES.CUSTOMER)}>Khách hàng</option>
            </select>
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={onRefresh}>
              Làm mới
            </button>
          </div>
        </div>

        {loadingUsers ? (
          <div className="p-4 text-center text-secondary">Đang tải...</div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-4 text-center text-secondary small">Không có tài khoản nào khớp bộ lọc.</div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0 small">
              <thead>
                <tr>
                  <th style={{ width: 52 }}>#</th>
                  <th>Họ tên</th>
                  <th>Email</th>
                  <th>SĐT &amp; Địa chỉ</th>
                  <th className="text-end">Số dư ví</th>
                  <th>Vai trò</th>
                  <th style={{ width: 220 }}>Phân quyền nhanh</th>
                  <th className="text-end" style={{ width: 130 }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u, idx) => {
                  const isSelf = u.id === currentUser?.id;
                  const isLastAdmin = Number(u.rank) === ROLES.ADMIN && counts.admin <= 1;
                  const lockRoleOrDelete = isSelf || isLastAdmin;
                  const draftRank = rankDrafts[u.id] ?? u.rank;
                  const roleHint = isSelf
                    ? 'Không thể tự hạ quyền hoặc tự xóa tài khoản đang đăng nhập'
                    : isLastAdmin
                      ? 'Không thể hạ quyền hoặc xóa Admin cuối cùng của hệ thống'
                      : '';

                  return (
                    <tr key={u.id}>
                      <td className="text-secondary">{idx + 1}</td>
                      <td className="fw-semibold">
                        <span>{u.name}</span>
                        {isSelf && <span className="badge text-bg-info ms-1">Bạn</span>}
                      </td>
                      <td className="text-secondary">{u.email}</td>
                      <td>
                        {u.phone || u.address ? (
                          <div>
                            {u.phone && <div>{u.phone}</div>}
                            {u.address && <div className="text-secondary">{u.address}</div>}
                          </div>
                        ) : (
                          <span className="text-secondary">—</span>
                        )}
                      </td>
                      <td className="text-end fw-semibold text-success text-nowrap">
                        {formatPrice(u.balance)}
                      </td>
                      <td>
                        <span className={getRoleBadgeClass(u.rank)}>{getRoleLabel(u.rank)}</span>
                      </td>
                      <td>
                        <div className="d-flex align-items-center gap-1" title={roleHint}>
                          <select
                            className="form-select form-select-sm"
                            value={draftRank}
                            disabled={lockRoleOrDelete || busyId === u.id}
                            onChange={(e) =>
                              setRankDrafts((prev) => ({ ...prev, [u.id]: Number(e.target.value) }))
                            }
                          >
                            <option value={ROLES.CUSTOMER}>Khách hàng</option>
                            <option value={ROLES.STAFF}>Nhân viên</option>
                            <option value={ROLES.ADMIN}>Admin</option>
                          </select>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm text-nowrap"
                            disabled={lockRoleOrDelete || Number(draftRank) === Number(u.rank) || busyId === u.id}
                            onClick={() => handleQuickRankSave(u)}
                          >
                            Lưu quyền
                          </button>
                        </div>
                      </td>
                      <td className="text-end text-nowrap">
                        <div className="d-inline-flex gap-1">
                          <button
                            type="button"
                            className="btn btn-outline-warning btn-sm"
                            onClick={() => handleStartEdit(u)}
                          >
                            Sửa
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline-danger btn-sm"
                            disabled={lockRoleOrDelete || busyId === u.id}
                            title={roleHint || 'Xóa tài khoản'}
                            onClick={() => handleDeleteUser(u)}
                          >
                            Xóa
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
