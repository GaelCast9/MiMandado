import { useState } from 'react';
import { Check, ChevronDown, ChevronRight, Trash2, Edit3 } from 'lucide-react';

export function CategoryGroup({
  category,
  items,
  onToggleItem,
  onDeleteItem,
  onEditItem,
}) {
  const [collapsed, setCollapsed] = useState(false);

  const pendingCount = items.filter((i) => !i.is_purchased).length;
  const boughtCount = items.length - pendingCount;
  const allDone = items.length > 0 && pendingCount === 0;

  return (
    <section
      className={`category-card ${allDone ? 'category-completed' : ''}`}
      style={{ '--cat-color': category.color || '#16a34a' }}
    >
      <button
        type="button"
        className="category-header"
        onClick={() => setCollapsed((c) => !c)}
        aria-expanded={!collapsed}
      >
        <div className="category-title-wrap">
          <span className="category-emoji" aria-hidden="true">
            {category.icon || '🛒'}
          </span>
          <div>
            <h3 className="category-name">{category.name}</h3>
            <span className="category-sub">
              {allDone
                ? `Completado (${boughtCount}/${items.length})`
                : `${pendingCount} ${pendingCount === 1 ? 'pendiente' : 'pendientes'}${boughtCount > 0 ? ` · ${boughtCount} en carrito` : ''}`}
            </span>
          </div>
        </div>

        <div className="category-header-right">
          <span className={`cat-count-badge ${allDone ? 'done' : ''}`}>
            {boughtCount}/{items.length}
          </span>
          {collapsed ? <ChevronRight size={18} /> : <ChevronDown size={18} />}
        </div>
      </button>

      {!collapsed && (
        <ul className="item-list">
          {items.map((item) => (
            <li
              key={item.client_id}
              className={`item-row ${item.is_purchased ? 'purchased' : ''}`}
            >
              <button
                type="button"
                className="item-check-area"
                onClick={() => onToggleItem(item)}
                aria-pressed={item.is_purchased}
                aria-label={
                  item.is_purchased
                    ? `Desmarcar ${item.name} como comprado`
                    : `Marcar ${item.name} como comprado`
                }
              >
                <span className={`check-circle ${item.is_purchased ? 'checked' : ''}`}>
                  {item.is_purchased && <Check size={14} strokeWidth={3} />}
                </span>

                <div className="item-info">
                  <div className="item-name-line">
                    <span className="item-name">{item.name}</span>
                    <span className="item-qty-pill">
                      {Number(item.quantity)} {item.unit}
                    </span>
                    {item.estimated_price ? (
                      <span className="item-price-tag">
                        ~${(Number(item.estimated_price) * Number(item.quantity)).toFixed(0)}
                      </span>
                    ) : null}
                  </div>
                  {item.notes && <p className="item-notes">{item.notes}</p>}
                </div>
              </button>

              <div className="item-actions">
                <button
                  type="button"
                  className="btn-row-action"
                  onClick={() => onEditItem(item)}
                  aria-label={`Editar ${item.name}`}
                  title="Editar"
                >
                  <Edit3 size={15} />
                </button>
                <button
                  type="button"
                  className="btn-row-action danger"
                  onClick={() => onDeleteItem(item)}
                  aria-label={`Eliminar ${item.name}`}
                  title="Eliminar"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
