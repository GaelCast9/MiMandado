import { useState, useEffect, useCallback } from 'react';
import { Plus, Edit3, Trash2, X, Tags, WifiOff } from 'lucide-react';
import { Layout } from '../components/Layout.jsx';
import { apiRequest } from '../config/api.js';
import { useOffline } from '../context/OfflineContext.jsx';

const EMOJI_PRESETS = ['🥬', '🥖', '🥩', '🥛', '🥫', '🧃', '🧼', '🧴', '❄️', '🐾', '🍪', '🌶️', '🍎', '🛒'];
const COLOR_PRESETS = ['#16a34a', '#d97706', '#dc2626', '#2563eb', '#ca8a04', '#0891b2', '#7c3aed', '#db2777', '#0f766e'];

const EMPTY_FORM = {
  name: '',
  icon: '🛒',
  color: '#16a34a',
  aisle_order: 10,
  active: true,
};

export function AdminCategoriesPage() {
  const { isOnline, addToast } = useOffline();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const fetchCategories = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/api/categories?includeInactive=true');
      setCategories(res.data || []);
    } catch (err) {
      addToast(err.message || 'No se pudieron cargar las categorías.', 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    if (isOnline) fetchCategories();
    else setLoading(false);
  }, [isOnline, fetchCategories]);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, aisle_order: categories.length + 1 });
    setError('');
    setModalOpen(true);
  };

  const openEdit = (cat) => {
    setEditingId(cat.id);
    setForm({
      name: cat.name,
      icon: cat.icon,
      color: cat.color,
      aisle_order: cat.aisle_order,
      active: Boolean(cat.active),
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
        ...form,
        aisle_order: Number(form.aisle_order) || 10,
      };
      if (editingId) {
        await apiRequest(`/api/categories/${editingId}`, { method: 'PUT', body: payload });
        addToast('Categoría actualizada.', 'success');
      } else {
        await apiRequest('/api/categories', { method: 'POST', body: payload });
        addToast('Categoría creada.', 'success');
      }
      setModalOpen(false);
      fetchCategories();
    } catch (err) {
      setError(err.message || 'Error al guardar categoría.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (cat) => {
    try {
      await apiRequest(`/api/categories/${cat.id}`, {
        method: 'PUT',
        body: { active: !cat.active },
      });
      addToast(cat.active ? 'Categoría desactivada.' : 'Categoría activada.', 'info');
      fetchCategories();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDelete = async (cat) => {
    if (!window.confirm(`¿Eliminar la categoría "${cat.name}"?`)) return;
    try {
      await apiRequest(`/api/categories/${cat.id}`, { method: 'DELETE' });
      addToast('Categoría eliminada.', 'success');
      fetchCategories();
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
              <Tags size={24} /> Categorías y Pasillos
            </h1>
            <p className="admin-subtitle">
              Administra los pasillos disponibles para agrupar los productos en las listas de todos los usuarios.
            </p>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            onClick={openCreate}
            disabled={!isOnline}
          >
            <Plus size={18} />
            <span>Nueva categoría</span>
          </button>
        </div>

        {!isOnline ? (
          <div className="empty-card">
            <WifiOff size={36} className="empty-icon" />
            <h3>Requiere conexión a internet</h3>
            <p>La administración de catálogos globales necesita conexión con el servidor.</p>
          </div>
        ) : loading ? (
          <div className="empty-card">
            <div className="spinner" />
            <p>Cargando categorías…</p>
          </div>
        ) : (
          <div className="table-card">
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Pasillo</th>
                    <th>Categoría</th>
                    <th>Color</th>
                    <th>Productos</th>
                    <th>Estado</th>
                    <th className="text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((cat) => (
                    <tr key={cat.id} className={!cat.active ? 'row-inactive' : ''}>
                      <td>
                        <span className="order-badge">#{cat.aisle_order}</span>
                      </td>
                      <td>
                        <div className="cell-title">
                          <span className="cell-emoji">{cat.icon}</span>
                          <strong>{cat.name}</strong>
                        </div>
                      </td>
                      <td>
                        <span className="color-dot" style={{ backgroundColor: cat.color }} />
                        <code className="code-mini">{cat.color}</code>
                      </td>
                      <td>{cat.products_count ?? 0}</td>
                      <td>
                        <button
                          type="button"
                          className={`status-pill ${cat.active ? 'active' : 'inactive'}`}
                          onClick={() => handleToggleActive(cat)}
                        >
                          {cat.active ? 'Activa' : 'Inactiva'}
                        </button>
                      </td>
                      <td className="text-right">
                        <div className="row-actions-inline">
                          <button
                            type="button"
                            className="btn-row-action"
                            onClick={() => openEdit(cat)}
                            title="Editar"
                          >
                            <Edit3 size={16} />
                          </button>
                          <button
                            type="button"
                            className="btn-row-action danger"
                            onClick={() => handleDelete(cat)}
                            title="Eliminar"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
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
              <h2>{editingId ? 'Editar categoría' : 'Nueva categoría'}</h2>
              <button type="button" className="btn-icon-ghost" onClick={() => setModalOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="modal-form">
              <div className="field">
                <label>Nombre</label>
                <input
                  type="text"
                  className="input-primary"
                  placeholder="Ej. Congelados, Mascotas…"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                  minLength={2}
                />
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label>Orden de pasillo</label>
                  <input
                    type="number"
                    min="1"
                    max="999"
                    className="input-primary"
                    value={form.aisle_order}
                    onChange={(e) => setForm({ ...form, aisle_order: e.target.value })}
                    required
                  />
                </div>
                <div className="field">
                  <label>Icono (emoji)</label>
                  <input
                    type="text"
                    className="input-primary"
                    value={form.icon}
                    onChange={(e) => setForm({ ...form, icon: e.target.value })}
                    maxLength={8}
                    required
                  />
                </div>
              </div>

              <div className="preset-row">
                {EMOJI_PRESETS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    className={`emoji-pick ${form.icon === em ? 'selected' : ''}`}
                    onClick={() => setForm({ ...form, icon: em })}
                  >
                    {em}
                  </button>
                ))}
              </div>

              <div className="field">
                <label>Color identificador</label>
                <div className="color-picker-row">
                  {COLOR_PRESETS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`color-swatch ${form.color === c ? 'selected' : ''}`}
                      style={{ backgroundColor: c }}
                      onClick={() => setForm({ ...form, color: c })}
                      aria-label={`Color ${c}`}
                    />
                  ))}
                  <input
                    type="color"
                    value={form.color}
                    onChange={(e) => setForm({ ...form, color: e.target.value })}
                    className="color-input-native"
                  />
                </div>
              </div>

              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => setForm({ ...form, active: e.target.checked })}
                />
                <span>Categoría activa y visible para usuarios</span>
              </label>

              {error && <div className="alert alert-error">{error}</div>}

              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setModalOpen(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Guardando…' : editingId ? 'Actualizar' : 'Crear categoría'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
