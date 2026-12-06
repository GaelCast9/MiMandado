import { useState, useMemo, useRef } from 'react';
import { Plus, Sparkles } from 'lucide-react';

const COMMON_UNITS = ['pza', 'kg', 'g', 'L', 'ml', 'paquete', 'caja', 'lata', 'manojo', 'bolsa'];

export function QuickAddBar({ categories, catalog, onAddItem }) {
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState('pza');
  const [categoryId, setCategoryId] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedCatalogId, setSelectedCatalogId] = useState(null);
  const [estimatedPrice, setEstimatedPrice] = useState(null);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const inputRef = useRef(null);

  const effectiveCategoryId = categoryId || (categories[0]?.id ? String(categories[0].id) : '');

  const suggestions = useMemo(() => {
    const q = name.trim().toLowerCase();
    if (!q) return [];
    return catalog
      .filter((p) => p.name.toLowerCase().includes(q))
      .slice(0, 6);
  }, [name, catalog]);

  const handleSelectSuggestion = (prod) => {
    setName(prod.name);
    setCategoryId(String(prod.category_id));
    setUnit(prod.default_unit || 'pza');
    setSelectedCatalogId(prod.id);
    setEstimatedPrice(prod.estimated_price ?? null);
    setShowSuggestions(false);
    inputRef.current?.focus();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName || !effectiveCategoryId) return;

    const numQty = Number(quantity);
    onAddItem({
      name: cleanName,
      category_id: Number(effectiveCategoryId),
      catalog_product_id: selectedCatalogId,
      quantity: Number.isFinite(numQty) && numQty > 0 ? numQty : 1,
      unit: unit.trim() || 'pza',
      notes: notes.trim(),
      estimated_price: estimatedPrice,
    });

    setName('');
    setQuantity('1');
    setNotes('');
    setSelectedCatalogId(null);
    setEstimatedPrice(null);
    setShowSuggestions(false);
    inputRef.current?.focus();
  };

  return (
    <form className="quick-add-card" onSubmit={handleSubmit}>
      <div className="quick-add-main">
        <div className="autocomplete-wrap">
          <input
            ref={inputRef}
            type="text"
            className="input-primary quick-add-input"
            placeholder="Agregar producto (ej. Aguacate, Leche, Tortillas)…"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setSelectedCatalogId(null);
              setShowSuggestions(true);
            }}
            onFocus={() => setShowSuggestions(true)}
            onBlur={() => setTimeout(() => setShowSuggestions(false), 160)}
            autoComplete="off"
          />

          {showSuggestions && suggestions.length > 0 && (
            <ul className="suggestions-dropdown" role="listbox">
              {suggestions.map((prod) => (
                <li key={prod.id}>
                  <button
                    type="button"
                    className="suggestion-item"
                    onMouseDown={() => handleSelectSuggestion(prod)}
                  >
                    <span className="suggestion-left">
                      <span>{prod.category_icon || '🛒'}</span>
                      <span>
                        <strong>{prod.name}</strong>
                        <small>{prod.category_name}</small>
                      </span>
                    </span>
                    <span className="suggestion-meta">
                      {prod.default_unit}
                      {prod.estimated_price ? ` · $${Number(prod.estimated_price).toFixed(0)}` : ''}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="quick-add-controls">
          <input
            type="number"
            min="0.1"
            step="any"
            className="input-compact qty-input"
            aria-label="Cantidad"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />

          <select
            className="input-compact unit-select"
            aria-label="Unidad"
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
          >
            {COMMON_UNITS.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>

          <select
            className="input-compact cat-select"
            aria-label="Categoría"
            value={effectiveCategoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.icon} {cat.name}
              </option>
            ))}
          </select>

          <button
            type="submit"
            className="btn btn-primary btn-add"
            disabled={!name.trim() || !effectiveCategoryId}
          >
            <Plus size={18} />
            <span>Agregar</span>
          </button>
        </div>
      </div>

      <div className="quick-add-footer">
        <button
          type="button"
          className="link-subtle"
          onClick={() => setShowMore((v) => !v)}
        >
          <Sparkles size={14} />
          {showMore ? 'Ocultar nota opcional' : 'Agregar nota (marca, madurez, etc.)'}
        </button>

        {showMore && (
          <input
            type="text"
            className="input-compact note-input"
            placeholder="Nota rápida (ej. deslactosada, maduros para hoy)…"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={255}
          />
        )}
      </div>
    </form>
  );
}
