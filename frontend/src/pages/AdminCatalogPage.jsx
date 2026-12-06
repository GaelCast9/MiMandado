import { useState, useEffect, useCallback, useMemo } from 'react';
import { Plus, Edit3, Trash2, X, Package, Search, WifiOff } from 'lucide-react';
import { Layout } from '../components/Layout.jsx';
import { apiRequest } from '../config/api.js';
import { useOffline } from '../context/OfflineContext.jsx';

const UNITS = ['pza', 'kg', 'g', 'L', 'ml', 'paquete', 'caja', 'lata', 'manojo', 'bolsa'];

const EMPTY_FORM = {
  name: '',
  category_id: '',
  default_unit: 'pza',
  estimated_price: '',
  active: true,
};

export function AdminCatalogPage() {
  const { isOnline, addToast } = useOffline();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [prodRes, catRes] = await Promise.all([
        apiRequest('/api/catalog?includeInactive=true'),
        apiRequest('/api/categories?includeInactive=true'),
      ]);
      setProducts(prodRes.data || []);
      setCategories(catRes.data || []);
    } catch (err) {
      addToast(err.message || 'Error al cargar el catálogo.', 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    if (isOnline) loadData();
    else setLoading(false);
  }, [isOnline, loadData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (filterCat && String(p.category_id) !== filterCat) return false;
      if (q && !p.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [products, search, filterCat]);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      category_id: categories[0]?.id ? String(categories[0].id) : '',
    });
    setError('');
    setModalOpen(true);
  };

  const openEdit = (prod) => {
    setEditingId(prod.id);
    setForm({
      name: prod.name,
      category_id: String(prod.category_id),
      default_unit: prod.default_unit || 'pza',
      estimated_price: prod.estimated_price ?? '',
      active: Boolean(prod.active),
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
        category_id: Number(form.category_id),
        default_unit: form.default_unit,
        estimated_price: form.estimated_price === '' ? null : Number(form.estimated_price),
        active: form.active,
      };
      if (editingId) {
        await apiRequest(`/api/catalog/${editingId}`, { method: 'PUT', body: payload });
        addToast('Producto de catálogo actualizado.', 'success');
      } else {
        await apiRequest('/api/catalog', { method: 'POST', body: payload });
        addToast('Producto agregado al catálogo.', 'success');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      setError(err.message || 'No se pudo guardar el producto.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (prod) => {
    if (!window.confirm(`¿Eliminar "${prod.name}" del catálogo sugerido?`)) return;
    try {
      await apiRequest(`/api/catalog/${prod.id}`, { method: 'DELETE' });
      addToast('Producto eliminado del catálogo.', 'success');
      loadData();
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
              <Package size={24} /> Catálogo Maestro de Productos
            </h1>
            <p className="admin-subtitle">
              Alimenta los productos sugeridos que aparecen en el autocompletado y en el Catálogo rápido (disponibles offline).
            </p>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            onClick={openCreate}
            disabled={!isOnline || categories.length === 0}
          >
            <Plus size={18} />
            <span>Nuevo producto</span>
          </button>
        </div>

        {!isOnline ? (
          <div className="empty-card">
            <WifiOff size={36} className="empty-icon" />
            <h3>Requiere conexión a internet</h3>
            <p>Conéctate para administrar el catálogo maestro.</p>
          </div>
        ) : (
          <>
            <div className="toolbar-row">
              <div className="search-box">
                <Search size={15} />
                <input
                  type="search"
                  placeholder="Buscar producto…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <select
                className="input-compact"
                value={filterCat}
                onChange={(e) => setFilterCat(e.target.value)}
              >
                <option value="">Todas las categorías ({products.length})</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.icon} {c.name}
                  </option>
                ))}
              </select>
            </div>

            {loading ? (
              <div className="empty-card">
                <div className="spinner" />
                <p>Cargando catálogo…</p>
              </div>
            ) : (
              <div className="table-card">
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Producto</th>
                        <th>Categoría</th>
                        <th>Unidad</th>
                        <th>Precio aprox.</th>
                        <th>Estado</th>
                        <th className="text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((prod) => (
                        <tr key={prod.id} className={!prod.active ? 'row-inactive' : ''}>
                          <td>
                            <strong>{prod.name}</strong>
                          </td>
                          <td>
                            <span className="cat-pill">
                              {prod.category_icon} {prod.category_name}
                            </span>
                          </td>
                          <td>{prod.default_unit}</td>
                          <td>
                            {prod.estimated_price != null
                              ? `$${Number(prod.estimated_price).toFixed(2)}`
                              : '—'}
                          </td>
                          <td>
                            <span className={`status-pill ${prod.active ? 'active' : 'inactive'}`}>
                              {prod.active ? 'Activo' : 'Inactivo'}
                            </span>
                          </td>
                          <td className="text-right">
                            <div className="row-actions-inline">
                              <button
                                type="button"
                                className="btn-row-action"
                                onClick={() => openEdit(prod)}
                                title="Editar"
                              >
                                <Edit3 size={16} />
                              </button>
                              <button
                                type="button"
                                className="btn-row-action danger"
                                onClick={() => handleDelete(prod)}
                                title="Eliminar"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {filtered.length === 0 && (
                        <tr>
                          <td colSpan={6} className="muted-center">
                            No hay productos que coincidan con el filtro.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{editingId ? 'Editar producto' : 'Nuevo producto de catálogo'}</h2>
              <button type="button" className="btn-icon-ghost" onClick={() => setModalOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="modal-form">
              <div className="field">
                <label>Nombre del producto</label>
                <input
                  type="text"
                  className="input-primary"
                  placeholder="Ej. Queso panela 400g"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                  minLength={2}
                />
              </div>

              <div className="field">
                <label>Categoría</label>
                <select
                  className="input-primary"
                  value={form.category_id}
                  onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                  required
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.icon} {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label>Unidad sugerida</label>
                  <select
                    className="input-primary"
                    value={form.default_unit}
                    onChange={(e) => setForm({ ...form, default_unit: e.target.value })}
                  >
                    {UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Precio estimado ($)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    className="input-primary"
                    placeholder="Opcional"
                    value={form.estimated_price}
                    onChange={(e) => setForm({ ...form, estimated_price: e.target.value })}
                  />
                </div>
              </div>

              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => setForm({ ...form, active: e.target.checked })}
                />
                <span>Disponible en sugerencias</span>
              </label>

              {error && <div className="alert alert-error">{error}</div>}

              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setModalOpen(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Guardando…' : editingId ? 'Actualizar' : 'Agregar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
