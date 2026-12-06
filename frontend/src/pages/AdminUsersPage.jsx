import { useState, useEffect, useCallback } from 'react';
import { Plus, Edit3, Trash2, X, Users, ShieldCheck, User, WifiOff } from 'lucide-react';
import { Layout } from '../components/Layout.jsx';
import { apiRequest } from '../config/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useOffline } from '../context/OfflineContext.jsx';

const EMPTY_FORM = {
  name: '',
  email: '',
  password: '',
  role: 'USER',
  active: true,
};

export function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const { isOnline, addToast } = useOffline();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/api/users');
      setUsers(res.data || []);
    } catch (err) {
      addToast(err.message || 'No se pudieron cargar los usuarios.', 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    if (isOnline) fetchUsers();
    else setLoading(false);
  }, [isOnline, fetchUsers]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (u) => {
    setEditingId(u.id);
    setForm({
      name: u.name,
      email: u.email,
      password: '',
      role: u.role,
      active: Boolean(u.active),
    });
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        role: form.role,
        active: form.active,
      };
      if (form.password.trim()) {
        payload.password = form.password;
      }

      if (editingId) {
        await apiRequest(`/api/users/${editingId}`, { method: 'PUT', body: payload });
        addToast('Usuario actualizado.', 'success');
      } else {
        await apiRequest('/api/users', { method: 'POST', body: payload });
        addToast('Usuario creado.', 'success');
      }
      setModalOpen(false);
      fetchUsers();
    } catch (err) {
      setError(err.message || 'Error al guardar usuario.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (u) => {
    try {
      await apiRequest(`/api/users/${u.id}`, {
        method: 'PUT',
        body: { active: !u.active },
      });
      addToast(u.active ? 'Cuenta desactivada.' : 'Cuenta activada.', 'info');
      fetchUsers();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDelete = async (u) => {
    if (!window.confirm(`¿Eliminar permanentemente a "${u.name}" (${u.email}) y sus listas?`)) return;
    try {
      await apiRequest(`/api/users/${u.id}`, { method: 'DELETE' });
      addToast('Usuario eliminado.', 'success');
      fetchUsers();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <Layout>
      <div className="page-container">
        <div className="admin-header">
          <div>
            <span className="admin-kicker">Panel SuperAdmin</span>
            <h1>
              <Users size={24} /> Usuarios y Roles
            </h1>
            <p className="admin-subtitle">
              Controla accesos, roles del sistema (SUPERADMIN / USER) y el estado de cada cuenta.
            </p>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            onClick={openCreate}
            disabled={!isOnline}
          >
            <Plus size={18} />
            <span>Nuevo usuario</span>
          </button>
        </div>

        {!isOnline ? (
          <div className="empty-card">
            <WifiOff size={36} className="empty-icon" />
            <h3>Requiere conexión a internet</h3>
            <p>La gestión de usuarios requiere comunicación segura con el servidor.</p>
          </div>
        ) : loading ? (
          <div className="empty-card">
            <div className="spinner" />
            <p>Cargando usuarios…</p>
          </div>
        ) : (
          <div className="table-card">
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Nombre</th>
                    <th>Correo</th>
                    <th>Rol</th>
                    <th>Listas</th>
                    <th>Estado</th>
                    <th className="text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => {
                    const isMe = u.id === currentUser?.id;
                    return (
                      <tr key={u.id} className={!u.active ? 'row-inactive' : ''}>
                        <td>
                          <strong>{u.name}</strong>
                          {isMe && <span className="you-pill">Tú</span>}
                        </td>
                        <td>{u.email}</td>
                        <td>
                          <span className={`role-badge ${u.role === 'SUPERADMIN' ? 'admin' : 'user'}`}>
                            {u.role === 'SUPERADMIN' ? <ShieldCheck size={13} /> : <User size={13} />}
                            {u.role}
                          </span>
                        </td>
                        <td>{u.lists_count ?? 0}</td>
                        <td>
                          <button
                            type="button"
                            className={`status-pill ${u.active ? 'active' : 'inactive'}`}
                            disabled={isMe}
                            onClick={() => handleToggleActive(u)}
                          >
                            {u.active ? 'Activo' : 'Inactivo'}
                          </button>
                        </td>
                        <td className="text-right">
                          <div className="row-actions-inline">
                            <button
                              type="button"
                              className="btn-row-action"
                              onClick={() => openEdit(u)}
                              title="Editar"
                            >
                              <Edit3 size={16} />
                            </button>
                            {!isMe && (
                              <button
                                type="button"
                                className="btn-row-action danger"
                                onClick={() => handleDelete(u)}
                                title="Eliminar"
                              >
                                <Trash2 size={16} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{editingId ? 'Editar usuario' : 'Crear usuario'}</h2>
              <button type="button" className="btn-icon-ghost" onClick={() => setModalOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="modal-form">
              <div className="field">
                <label>Nombre completo</label>
                <input
                  type="text"
                  className="input-primary"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                  minLength={2}
                />
              </div>

              <div className="field">
                <label>Correo electrónico</label>
                <input
                  type="email"
                  className="input-primary"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required
                />
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label>Rol</label>
                  <select
                    className="input-primary"
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                    disabled={editingId === currentUser?.id}
                  >
                    <option value="USER">USER (Comprador)</option>
                    <option value="SUPERADMIN">SUPERADMIN</option>
                  </select>
                </div>

                <div className="field">
                  <label>{editingId ? 'Nueva contraseña (opcional)' : 'Contraseña'}</label>
                  <input
                    type="password"
                    className="input-primary"
                    placeholder={editingId ? 'Dejar vacío para no cambiar' : 'Mín. 6 caracteres'}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    required={!editingId}
                    minLength={editingId ? 0 : 6}
                  />
                </div>
              </div>

              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={form.active}
                  disabled={editingId === currentUser?.id}
                  onChange={(e) => setForm({ ...form, active: e.target.checked })}
                />
                <span>Cuenta activa</span>
              </label>

              {error && <div className="alert alert-error">{error}</div>}

              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setModalOpen(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Guardando…' : editingId ? 'Actualizar' : 'Crear usuario'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
