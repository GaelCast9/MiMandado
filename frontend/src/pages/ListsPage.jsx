import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Plus,
  Search,
  Trash2,
  RefreshCw,
  BookOpen,
  X,
  CheckCheck,
  FolderPlus,
  ShoppingCart,
} from 'lucide-react';
import { Layout } from '../components/Layout.jsx';
import { QuickAddBar } from '../components/QuickAddBar.jsx';
import { CategoryGroup } from '../components/CategoryGroup.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useOffline } from '../context/OfflineContext.jsx';
import { loadSnapshot, saveSnapshot, loadQueue } from '../offline/db.js';
import { enqueueOperation, flushSyncQueue } from '../offline/syncEngine.js';

const FALLBACK_CATEGORIES = [
  { id: 1, name: 'General', icon: '🛒', color: '#16a34a', aisle_order: 1, active: true },
];

function newClientId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `cid-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function ListsPage() {
  const { user } = useAuth();
  const {
    isOnline,
    pendingCount,
    setPendingCount,
    isSyncing,
    setIsSyncing,
    lastSyncedAt,
    setLastSyncedAt,
    addToast,
  } = useOffline();

  const [lists, setLists] = useState([]);
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [selectedListCid, setSelectedListCid] = useState('');
  const [ready, setReady] = useState(false);

  // Filtros y vistas auxiliares
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'pending' | 'purchased'
  const [searchQuery, setSearchQuery] = useState('');
  const [showCatalogModal, setShowCatalogModal] = useState(false);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [showNewListModal, setShowNewListModal] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [newListDesc, setNewListDesc] = useState('');
  const [editingItem, setEditingItem] = useState(null);

  const syncingRef = useRef(false);

  const applySnapshot = useCallback((snap) => {
    if (!snap) return;
    const nextLists = snap.lists || [];
    setLists(nextLists);
    setItems(snap.items || []);
    setCategories(snap.categories?.length ? snap.categories : FALLBACK_CATEGORIES);
    setCatalog(snap.catalog || []);
    if (snap.syncedAt) setLastSyncedAt(snap.syncedAt);

    setSelectedListCid((prev) => {
      if (prev && nextLists.some((l) => l.client_id === prev)) return prev;
      return nextLists[0]?.client_id || '';
    });
  }, [setLastSyncedAt]);

  const persistLocalState = useCallback(
    async (nextLists, nextItems) => {
      if (!user?.id) return;
      await saveSnapshot(user.id, {
        lists: nextLists,
        items: nextItems,
        categories,
        catalog,
        syncedAt: lastSyncedAt,
      });
    },
    [user?.id, categories, catalog, lastSyncedAt]
  );

  const syncWithServer = useCallback(
    async ({ silent = false } = {}) => {
      if (!user?.id || !isOnline || syncingRef.current) return;
      syncingRef.current = true;
      setIsSyncing(true);
      try {
        const result = await flushSyncQueue(user.id);
        applySnapshot(result.snapshot);
        setPendingCount(result.remaining);
        if (!silent && result.applied > 0) {
          addToast(
            `Sincronizado con el servidor (${result.applied} ${result.applied === 1 ? 'cambio' : 'cambios'}).`,
            'success'
          );
        }
      } catch (err) {
        if (!silent && !err.isNetworkError) {
          addToast(err.message || 'No se pudo sincronizar.', 'error');
        }
      } finally {
        syncingRef.current = false;
        setIsSyncing(false);
      }
    },
    [user?.id, isOnline, applySnapshot, setIsSyncing, setPendingCount, addToast]
  );

  // Carga inicial instantanea desde IndexedDB + sincronizacion si hay senal
  useEffect(() => {
    let active = true;
    async function hydrate() {
      if (!user?.id) return;
      const [cachedSnap, cachedQueue] = await Promise.all([
        loadSnapshot(user.id),
        loadQueue(user.id),
      ]);
      if (!active) return;

      if (cachedSnap) {
        applySnapshot(cachedSnap);
      }
      setPendingCount(cachedQueue.length);
      setReady(true);

      if (isOnline) {
        await syncWithServer({ silent: true });
      }
    }
    hydrate();
    return () => {
      active = false;
    };
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-sincronizar cuando regresa la senal
  useEffect(() => {
    if (isOnline && ready) {
      syncWithServer({ silent: pendingCount === 0 });
    }
  }, [isOnline]); // eslint-disable-line react-hooks/exhaustive-deps

  const commitOperation = useCallback(
    async (op, nextLists, nextItems) => {
      setLists(nextLists);
      setItems(nextItems);
      await persistLocalState(nextLists, nextItems);

      if (!user?.id) return;
      const updatedQueue = await enqueueOperation(user.id, op);
      setPendingCount(updatedQueue.length);

      if (isOnline) {
        syncWithServer({ silent: true });
      }
    },
    [user?.id, persistLocalState, setPendingCount, isOnline, syncWithServer]
  );

  const activeList = useMemo(
    () => lists.find((l) => l.client_id === selectedListCid) || lists[0] || null,
    [lists, selectedListCid]
  );

  const currentListItems = useMemo(() => {
    if (!activeList) return [];
    return items.filter((item) => item.list_client_id === activeList.client_id);
  }, [items, activeList]);

  const stats = useMemo(() => {
    const total = currentListItems.length;
    const purchased = currentListItems.filter((i) => i.is_purchased).length;
    const pending = total - purchased;
    const estimatedTotal = currentListItems.reduce(
      (sum, item) => sum + (item.estimated_price ? Number(item.estimated_price) * Number(item.quantity) : 0),
      0
    );
    const percent = total > 0 ? Math.round((purchased / total) * 100) : 0;
    return { total, purchased, pending, estimatedTotal, percent };
  }, [currentListItems]);

  const groupedCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = currentListItems.filter((item) => {
      if (filterMode === 'pending' && item.is_purchased) return false;
      if (filterMode === 'purchased' && !item.is_purchased) return false;
      if (q && !item.name.toLowerCase().includes(q) && !(item.notes || '').toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    const catById = new Map(categories.map((c) => [Number(c.id), c]));
    const groupsMap = new Map();

    for (const item of filtered) {
      const catId = Number(item.category_id);
      const cat = catById.get(catId) || {
        id: catId,
        name: 'Otros',
        icon: '🛒',
        color: '#64748b',
        aisle_order: 999,
      };
      if (!groupsMap.has(cat.id)) {
        groupsMap.set(cat.id, { category: cat, items: [] });
      }
      groupsMap.get(cat.id).items.push(item);
    }

    const groups = Array.from(groupsMap.values());
    groups.sort(
      (a, b) =>
        (a.category.aisle_order ?? 999) - (b.category.aisle_order ?? 999) ||
        a.category.name.localeCompare(b.category.name)
    );

    for (const g of groups) {
      g.items.sort((a, b) => Number(a.is_purchased) - Number(b.is_purchased));
    }

    return groups;
  }, [currentListItems, categories, filterMode, searchQuery]);

  // --- Acciones offline-first ---
  const handleCreateList = async (e) => {
    e.preventDefault();
    const cleanName = newListName.trim();
    if (!cleanName) return;

    const cid = newClientId();
    const newList = {
      id: null,
      client_id: cid,
      user_id: user.id,
      name: cleanName,
      description: newListDesc.trim(),
      is_archived: false,
      created_at: new Date().toISOString(),
    };

    const nextLists = [...lists, newList];
    setSelectedListCid(cid);
    setNewListName('');
    setNewListDesc('');
    setShowNewListModal(false);

    await commitOperation(
      {
        type: 'UPSERT_LIST',
        client_id: cid,
        payload: { name: cleanName, description: newList.description, is_archived: false },
      },
      nextLists,
      items
    );
    addToast(`Lista "${cleanName}" creada.`, 'success');
  };

  const handleDeleteList = async (listToDelete) => {
    if (lists.length <= 1) {
      addToast('Debes conservar al menos una lista activa.', 'warning');
      return;
    }
    if (!window.confirm(`¿Eliminar la lista "${listToDelete.name}" y todos sus productos?`)) {
      return;
    }

    const nextLists = lists.filter((l) => l.client_id !== listToDelete.client_id);
    const nextItems = items.filter((i) => i.list_client_id !== listToDelete.client_id);
    if (selectedListCid === listToDelete.client_id) {
      setSelectedListCid(nextLists[0]?.client_id || '');
    }

    await commitOperation(
      { type: 'DELETE_LIST', client_id: listToDelete.client_id },
      nextLists,
      nextItems
    );
    addToast(`Lista "${listToDelete.name}" eliminada.`, 'info');
  };

  const handleAddItem = async (data) => {
    let targetList = activeList;
    let nextLists = lists;

    // Si por alguna razon no hay lista aun, crea una automaticamente
    if (!targetList) {
      const listCid = newClientId();
      targetList = {
        id: null,
        client_id: listCid,
        user_id: user.id,
        name: 'Mi Lista del Súper',
        description: '',
        is_archived: false,
      };
      nextLists = [targetList];
      setSelectedListCid(listCid);
      await enqueueOperation(user.id, {
        type: 'UPSERT_LIST',
        client_id: listCid,
        payload: { name: targetList.name, description: '', is_archived: false },
      });
    }

    const cid = newClientId();
    const newItem = {
      id: null,
      client_id: cid,
      list_id: targetList.id,
      list_client_id: targetList.client_id,
      category_id: Number(data.category_id),
      catalog_product_id: data.catalog_product_id ?? null,
      name: data.name,
      quantity: Number(data.quantity) || 1,
      unit: data.unit || 'pza',
      notes: data.notes || '',
      estimated_price: data.estimated_price ?? null,
      is_purchased: false,
      created_at: new Date().toISOString(),
    };

    const nextItems = [newItem, ...items];
    await commitOperation(
      {
        type: 'UPSERT_ITEM',
        client_id: cid,
        list_client_id: targetList.client_id,
        payload: {
          category_id: newItem.category_id,
          catalog_product_id: newItem.catalog_product_id,
          name: newItem.name,
          quantity: newItem.quantity,
          unit: newItem.unit,
          notes: newItem.notes,
          estimated_price: newItem.estimated_price,
          is_purchased: false,
        },
      },
      nextLists,
      nextItems
    );
  };

  const handleToggleItem = async (item) => {
    const toggled = !item.is_purchased;
    const nextItems = items.map((it) =>
      it.client_id === item.client_id
        ? { ...it, is_purchased: toggled, purchased_at: toggled ? new Date().toISOString() : null }
        : it
    );

    await commitOperation(
      {
        type: 'UPSERT_ITEM',
        client_id: item.client_id,
        list_client_id: item.list_client_id,
        payload: {
          category_id: Number(item.category_id),
          catalog_product_id: item.catalog_product_id ?? null,
          name: item.name,
          quantity: Number(item.quantity),
          unit: item.unit,
          notes: item.notes || '',
          estimated_price: item.estimated_price ?? null,
          is_purchased: toggled,
        },
      },
      lists,
      nextItems
    );
  };

  const handleSaveEditItem = async (e) => {
    e.preventDefault();
    if (!editingItem || !editingItem.name.trim()) return;

    const updatedItem = {
      ...editingItem,
      name: editingItem.name.trim(),
      category_id: Number(editingItem.category_id),
      quantity: Number(editingItem.quantity) > 0 ? Number(editingItem.quantity) : 1,
      unit: editingItem.unit.trim() || 'pza',
      notes: (editingItem.notes || '').trim(),
      estimated_price:
        editingItem.estimated_price === '' || editingItem.estimated_price === null
          ? null
          : Number(editingItem.estimated_price),
    };

    const nextItems = items.map((it) =>
      it.client_id === updatedItem.client_id ? updatedItem : it
    );
    setEditingItem(null);

    await commitOperation(
      {
        type: 'UPSERT_ITEM',
        client_id: updatedItem.client_id,
        list_client_id: updatedItem.list_client_id,
        payload: {
          category_id: updatedItem.category_id,
          catalog_product_id: updatedItem.catalog_product_id ?? null,
          name: updatedItem.name,
          quantity: updatedItem.quantity,
          unit: updatedItem.unit,
          notes: updatedItem.notes,
          estimated_price: updatedItem.estimated_price,
          is_purchased: Boolean(updatedItem.is_purchased),
        },
      },
      lists,
      nextItems
    );
    addToast('Producto actualizado.', 'success');
  };

  const handleDeleteItem = async (item) => {
    const nextItems = items.filter((it) => it.client_id !== item.client_id);
    await commitOperation({ type: 'DELETE_ITEM', client_id: item.client_id }, lists, nextItems);
  };

  const handleClearPurchased = async () => {
    if (!activeList || stats.purchased === 0) return;
    const nextItems = items.filter(
      (it) => !(it.list_client_id === activeList.client_id && it.is_purchased)
    );
    await commitOperation(
      { type: 'CLEAR_PURCHASED', list_client_id: activeList.client_id },
      lists,
      nextItems
    );
    addToast('Productos comprados retirados de la lista.', 'info');
  };

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    if (!q) return catalog;
    return catalog.filter(
      (p) =>
        p.name.toLowerCase().includes(q) || (p.category_name || '').toLowerCase().includes(q)
    );
  }, [catalog, catalogSearch]);

  return (
    <Layout onSyncNow={() => syncWithServer({ silent: false })}>
      <div className="page-container">
        {/* Barra superior de listas */}
        <section className="lists-switcher-bar">
          <div className="list-pills" role="tablist" aria-label="Mis listas de súper">
            {lists.map((list) => {
              const count = items.filter(
                (i) => i.list_client_id === list.client_id && !i.is_purchased
              ).length;
              const isActive = activeList?.client_id === list.client_id;
              return (
                <button
                  key={list.client_id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`list-pill ${isActive ? 'active' : ''}`}
                  onClick={() => setSelectedListCid(list.client_id)}
                >
                  <span>{list.name}</span>
                  <span className="pill-badge">{count}</span>
                </button>
              );
            })}

            <button
              type="button"
              className="list-pill list-pill-new"
              onClick={() => setShowNewListModal(true)}
            >
              <FolderPlus size={15} />
              <span>Nueva lista</span>
            </button>
          </div>

          <div className="list-bar-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setShowCatalogModal(true)}
            >
              <BookOpen size={15} />
              <span>Catálogo rápido</span>
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => syncWithServer({ silent: false })}
              disabled={!isOnline || isSyncing}
              title={
                lastSyncedAt
                  ? `Última sincronización: ${new Date(lastSyncedAt).toLocaleTimeString()}`
                  : 'Sincronizar ahora'
              }
            >
              <RefreshCw size={15} className={isSyncing ? 'spin' : ''} />
              <span className="hide-xs">{isSyncing ? 'Sincronizando…' : 'Sincronizar'}</span>
            </button>
          </div>
        </section>

        {/* Tarjeta resumen de progreso */}
        {activeList && (
          <section className="summary-card">
            <div className="summary-top">
              <div>
                <h1 className="summary-title">{activeList.name}</h1>
                {activeList.description && (
                  <p className="summary-desc">{activeList.description}</p>
                )}
              </div>

              <div className="summary-right">
                {stats.estimatedTotal > 0 && (
                  <div className="estimate-chip">
                    <small>Estimado</small>
                    <strong>${stats.estimatedTotal.toFixed(2)}</strong>
                  </div>
                )}
                {lists.length > 1 && (
                  <button
                    type="button"
                    className="btn-row-action danger"
                    onClick={() => handleDeleteList(activeList)}
                    title="Eliminar esta lista"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            </div>

            <div className="progress-wrap">
              <div className="progress-labels">
                <span>
                  <strong>{stats.purchased}</strong> de <strong>{stats.total}</strong> comprados
                </span>
                <span>{stats.percent}%</span>
              </div>
              <div className="progress-track" aria-hidden="true">
                <div className="progress-fill" style={{ width: `${stats.percent}%` }} />
              </div>
            </div>
          </section>
        )}

        {/* Barra rapida para agregar productos */}
        <QuickAddBar
          categories={categories}
          catalog={catalog}
          onAddItem={handleAddItem}
        />

        {/* Filtros y busqueda */}
        <section className="toolbar-row">
          <div className="filter-group" role="group" aria-label="Filtrar productos">
            <button
              type="button"
              className={`filter-chip ${filterMode === 'all' ? 'active' : ''}`}
              onClick={() => setFilterMode('all')}
            >
              Todos ({stats.total})
            </button>
            <button
              type="button"
              className={`filter-chip ${filterMode === 'pending' ? 'active' : ''}`}
              onClick={() => setFilterMode('pending')}
            >
              Pendientes ({stats.pending})
            </button>
            <button
              type="button"
              className={`filter-chip ${filterMode === 'purchased' ? 'active' : ''}`}
              onClick={() => setFilterMode('purchased')}
            >
              Comprados ({stats.purchased})
            </button>
          </div>

          <div className="toolbar-right">
            <div className="search-box">
              <Search size={15} />
              <input
                type="search"
                placeholder="Buscar en esta lista…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            {stats.purchased > 0 && (
              <button
                type="button"
                className="btn btn-outline-danger btn-sm"
                onClick={handleClearPurchased}
              >
                <CheckCheck size={15} />
                <span>Limpiar comprados</span>
              </button>
            )}
          </div>
        </section>

        {/* Productos agrupados por categoria */}
        {!ready ? (
          <div className="empty-card">
            <div className="spinner" />
            <p>Cargando tu lista…</p>
          </div>
        ) : groupedCategories.length === 0 ? (
          <div className="empty-card">
            <ShoppingCart size={42} className="empty-icon" />
            <h3>
              {currentListItems.length === 0
                ? 'Tu lista está vacía'
                : 'No hay productos con ese filtro'}
            </h3>
            <p>
              {currentListItems.length === 0
                ? 'Escribe un producto arriba o abre el Catálogo rápido para agregar en un toque.'
                : 'Prueba cambiar el filtro o borrar la búsqueda.'}
            </p>
            {currentListItems.length === 0 && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setShowCatalogModal(true)}
              >
                <BookOpen size={16} />
                <span>Explorar catálogo rápido</span>
              </button>
            )}
          </div>
        ) : (
          <div className="categories-grid">
            {groupedCategories.map(({ category, items: groupItems }) => (
              <CategoryGroup
                key={category.id}
                category={category}
                items={groupItems}
                onToggleItem={handleToggleItem}
                onDeleteItem={handleDeleteItem}
                onEditItem={(item) => setEditingItem({ ...item })}
              />
            ))}
          </div>
        )}
      </div>

      {/* Modal: Nueva lista */}
      {showNewListModal && (
        <div className="modal-backdrop" onClick={() => setShowNewListModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Nueva lista de súper</h2>
              <button
                type="button"
                className="btn-icon-ghost"
                onClick={() => setShowNewListModal(false)}
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateList} className="modal-form">
              <div className="field">
                <label htmlFor="new-list-name">Nombre de la lista</label>
                <input
                  id="new-list-name"
                  type="text"
                  className="input-primary"
                  placeholder="Ej. Carnita asada, Despensa quincenal…"
                  value={newListName}
                  onChange={(e) => setNewListName(e.target.value)}
                  required
                  autoFocus
                />
              </div>
              <div className="field">
                <label htmlFor="new-list-desc">Descripción (opcional)</label>
                <input
                  id="new-list-desc"
                  type="text"
                  className="input-primary"
                  placeholder="Ej. Para el sábado con amigos"
                  value={newListDesc}
                  onChange={(e) => setNewListDesc(e.target.value)}
                />
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setShowNewListModal(false)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  Crear lista
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Editar producto */}
      {editingItem && (
        <div className="modal-backdrop" onClick={() => setEditingItem(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Editar producto</h2>
              <button
                type="button"
                className="btn-icon-ghost"
                onClick={() => setEditingItem(null)}
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveEditItem} className="modal-form">
              <div className="field">
                <label>Producto</label>
                <input
                  type="text"
                  className="input-primary"
                  value={editingItem.name}
                  onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                  required
                />
              </div>
              <div className="form-row-2">
                <div className="field">
                  <label>Cantidad</label>
                  <input
                    type="number"
                    min="0.1"
                    step="any"
                    className="input-primary"
                    value={editingItem.quantity}
                    onChange={(e) => setEditingItem({ ...editingItem, quantity: e.target.value })}
                    required
                  />
                </div>
                <div className="field">
                  <label>Unidad</label>
                  <input
                    type="text"
                    className="input-primary"
                    value={editingItem.unit}
                    onChange={(e) => setEditingItem({ ...editingItem, unit: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div className="form-row-2">
                <div className="field">
                  <label>Categoría</label>
                  <select
                    className="input-primary"
                    value={editingItem.category_id}
                    onChange={(e) =>
                      setEditingItem({ ...editingItem, category_id: Number(e.target.value) })
                    }
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.icon} {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Precio unitario ($)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    className="input-primary"
                    placeholder="Opcional"
                    value={editingItem.estimated_price ?? ''}
                    onChange={(e) =>
                      setEditingItem({ ...editingItem, estimated_price: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="field">
                <label>Nota</label>
                <input
                  type="text"
                  className="input-primary"
                  placeholder="Marca preferida, detalles…"
                  value={editingItem.notes || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, notes: e.target.value })}
                />
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setEditingItem(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  Guardar cambios
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Catalogo rapido (1 clic para agregar) */}
      {showCatalogModal && (
        <div className="modal-backdrop" onClick={() => setShowCatalogModal(false)}>
          <div className="modal-card modal-lg" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2>Catálogo rápido</h2>
                <p className="modal-sub">
                  Toca cualquier producto para agregarlo directo a <strong>{activeList?.name}</strong> (funciona offline).
                </p>
              </div>
              <button
                type="button"
                className="btn-icon-ghost"
                onClick={() => setShowCatalogModal(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="search-box modal-search">
              <Search size={16} />
              <input
                type="search"
                placeholder="Filtrar por producto o categoría…"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                autoFocus
              />
            </div>

            <div className="catalog-quick-grid">
              {filteredCatalog.map((prod) => (
                <button
                  key={prod.id}
                  type="button"
                  className="catalog-chip"
                  onClick={() => {
                    handleAddItem({
                      name: prod.name,
                      category_id: prod.category_id,
                      catalog_product_id: prod.id,
                      quantity: 1,
                      unit: prod.default_unit || 'pza',
                      notes: '',
                      estimated_price: prod.estimated_price ?? null,
                    });
                    addToast(`"${prod.name}" agregado.`, 'success');
                  }}
                >
                  <span className="catalog-chip-emoji">{prod.category_icon || '🛒'}</span>
                  <div className="catalog-chip-text">
                    <strong>{prod.name}</strong>
                    <small>
                      {prod.category_name} · {prod.default_unit}
                      {prod.estimated_price ? ` · $${Number(prod.estimated_price).toFixed(0)}` : ''}
                    </small>
                  </div>
                  <span className="catalog-chip-plus">
                    <Plus size={16} />
                  </span>
                </button>
              ))}
              {filteredCatalog.length === 0 && (
                <p className="muted-center">No se encontraron productos en el catálogo.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
