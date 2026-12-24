import { useDeferredValue, useMemo, useState } from 'react';
import {
  AnimatePresence,
  LayoutGroup,
  motion,
} from 'motion/react';
import {
  ArrowUpDown,
  ArrowUpRight,
  ChevronDown,
  PackageSearch,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { Category, Product } from '../types';
import { getStockState, type StockState } from '../types';
import { CATEGORIES, CATEGORY_META } from '../data/seed';
import { cx, money, number } from '../lib/format';
import { PageHeader, ProductTile, StockPill } from '../components/ui';

type SortKey = 'name' | 'stock-asc' | 'price-desc' | 'value-desc';
type StatusFilter = 'all' | StockState;
type CategoryFilter = 'All' | Category;

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'name', label: 'Name A–Z' },
  { value: 'stock-asc', label: 'Stock: low to high' },
  { value: 'value-desc', label: 'Value: high to low' },
  { value: 'price-desc', label: 'Price: high to low' },
];

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All stock levels' },
  { value: 'healthy', label: 'Healthy' },
  { value: 'low', label: 'Low stock' },
  { value: 'out', label: 'Out of stock' },
];

export function Inventory({
  products,
  onAdd,
  onEdit,
}: {
  products: Product[];
  onAdd: () => void;
  onEdit: (id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('All');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [sort, setSort] = useState<SortKey>('name');
  const deferredQuery = useDeferredValue(query);

  const counts = useMemo(() => {
    const map: Record<string, number> = { All: products.length };
    for (const item of CATEGORIES) map[item] = 0;
    for (const product of products) map[product.category] += 1;
    return map;
  }, [products]);

  const filtered = useMemo(() => {
    const term = deferredQuery.trim().toLowerCase();
    const list = products.filter((product) => {
      const matchesTerm =
        !term ||
        `${product.name} ${product.sku} ${product.category}`
          .toLowerCase()
          .includes(term);
      const matchesCategory = category === 'All' || product.category === category;
      const matchesStatus = status === 'all' || getStockState(product) === status;
      return matchesTerm && matchesCategory && matchesStatus;
    });

    return [...list].sort((a, b) => {
      switch (sort) {
        case 'stock-asc':
          return a.stock - b.stock || a.name.localeCompare(b.name);
        case 'price-desc':
          return b.price - a.price || a.name.localeCompare(b.name);
        case 'value-desc':
          return b.price * b.stock - a.price * a.stock || a.name.localeCompare(b.name);
        default:
          return a.name.localeCompare(b.name);
      }
    });
  }, [products, deferredQuery, category, status, sort]);

  const filtersActive =
    query.trim() !== '' || category !== 'All' || status !== 'all';

  const clearFilters = () => {
    setQuery('');
    setCategory('All');
    setStatus('all');
  };

  const totalUnits = products.reduce((sum, product) => sum + product.stock, 0);
  const totalValue = products.reduce(
    (sum, product) => sum + product.price * product.stock,
    0,
  );

  return (
    <>
      <PageHeader
        eyebrow={
          <>
            Catalog
            <span className="eyebrow-sep">/</span>
            {products.length} products · {number(totalUnits)} units
          </>
        }
        title={
          <>
            Inventory, <em>in order.</em>
          </>
        }
        description="Count it, find it, restock it. Every product and stock level sits in one clear ledger."
        actions={
          <motion.button
            type="button"
            className="btn btn-primary"
            onClick={onAdd}
            whileTap={{ scale: 0.96 }}
            whileHover={{ y: -2 }}
            transition={{ type: 'spring', stiffness: 500, damping: 28 }}
          >
            <Plus size={18} strokeWidth={2.3} />
            Add product
          </motion.button>
        }
      />

      <motion.section
        className="inventory-summary"
        aria-label="Inventory totals"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
      >
        <span>
          <small>Retail value</small>
          <strong>{money(totalValue)}</strong>
        </span>
        <i />
        <span>
          <small>Units on hand</small>
          <strong>{number(totalUnits)}</strong>
        </span>
        <i />
        <span>
          <small>Average unit price</small>
          <strong>
            {money(
              products.reduce((sum, product) => sum + product.price, 0) /
                Math.max(products.length, 1),
            )}
          </strong>
        </span>
      </motion.section>

      <motion.div
        className="toolbar card"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className="field-search">
          <Search size={17} aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter by name or SKU"
            aria-label="Filter products"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear product filter"
            >
              <X size={14} />
            </button>
          ) : null}
        </div>

        <div className="toolbar-divider" aria-hidden="true" />

        <label className="field-select">
          <SlidersHorizontal size={16} aria-hidden="true" />
          <span className="sr-only">Stock status</span>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value as StatusFilter)}
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <ChevronDown size={15} aria-hidden="true" />
        </label>

        <label className="field-select">
          <ArrowUpDown size={16} aria-hidden="true" />
          <span className="sr-only">Sort products</span>
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as SortKey)}
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <ChevronDown size={15} aria-hidden="true" />
        </label>
      </motion.div>

      <motion.div
        className="category-row"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
      >
        <LayoutGroup id="category-chips">
          <div className="chips" role="tablist" aria-label="Filter by category">
            {(['All', ...CATEGORIES] as CategoryFilter[]).map((item) => {
              const active = category === item;
              return (
                <button
                  key={item}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={cx('chip', active && 'active')}
                  onClick={() => setCategory(item)}
                >
                  {active ? (
                    <motion.span
                      layoutId="category-chip-active"
                      className="chip-active"
                      transition={{ type: 'spring', stiffness: 520, damping: 40 }}
                    />
                  ) : null}
                  <span className="chip-label">{item}</span>
                  <span className="chip-count">{counts[item] ?? 0}</span>
                </button>
              );
            })}
          </div>
        </LayoutGroup>
        <span className="result-count" aria-live="polite">
          Showing {filtered.length} of {products.length}
        </span>
      </motion.div>

      <motion.section
        className="card table-card"
        aria-label="Products"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, delay: 0.24, ease: [0.16, 1, 0.3, 1] }}
      >
        {filtered.length > 0 ? (
          <div className="table-scroll">
            <div className="table-inner">
              <div className="table-row table-head" aria-hidden="true">
                <span>Product</span>
                <span>Category</span>
                <span>Stock level</span>
                <span>Unit price</span>
                <span>Retail value</span>
                <span>Status</span>
                <span />
              </div>
              <div className="table-body">
                <AnimatePresence mode="popLayout">
                  {filtered.map((product, index) => {
                    const state = getStockState(product);
                    const meta = CATEGORY_META[product.category];
                    const pct = Math.min(
                      100,
                      Math.round(
                        (product.stock / Math.max(product.reorderPoint * 2, 1)) * 100,
                      ),
                    );
                    return (
                      <motion.div
                        key={product.id}
                        layout="position"
                        role="button"
                        tabIndex={0}
                        className="table-row table-data"
                        onClick={() => onEdit(product.id)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            onEdit(product.id);
                          }
                        }}
                        aria-label={`${product.name}, ${product.sku}, ${product.stock} in stock. Open product.`}
                        initial={{ opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -14, scale: 0.985 }}
                        transition={{
                          duration: 0.38,
                          delay: Math.min(index, 9) * 0.035,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                      >
                        <div className="cell-product">
                          <ProductTile category={product.category} />
                          <span>
                            <strong>{product.name}</strong>
                            <small>{product.sku}</small>
                          </span>
                        </div>
                        <div className="cell-category">
                          <span
                            className="cat-dot"
                            style={{ backgroundColor: meta.color }}
                          />
                          {product.category}
                        </div>
                        <div className="cell-stock">
                          <div className="stock-cell-top">
                            <strong>{number(product.stock)}</strong>
                            <small>units</small>
                          </div>
                          <span className="stock-meter stock-meter-table" aria-hidden="true">
                            <motion.span
                              className={`stock-meter-fill stock-meter-${state}`}
                              initial={{ width: 0 }}
                              animate={{ width: `${pct}%` }}
                              transition={{
                                delay: 0.25 + Math.min(index, 9) * 0.04,
                                duration: 0.7,
                                ease: [0.16, 1, 0.3, 1],
                              }}
                            />
                            <i />
                          </span>
                        </div>
                        <div className="cell-price">{money(product.price)}</div>
                        <div className="cell-value">
                          {money(product.price * product.stock)}
                        </div>
                        <div className="cell-status">
                          <StockPill state={state} />
                        </div>
                        <ArrowUpRight size={17} className="row-arrow" aria-hidden="true" />
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            </div>
          </div>
        ) : (
          <div className="empty-state">
            <motion.span
              className="empty-art"
              initial={{ scale: 0.8, opacity: 0, rotate: -8 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 20 }}
            >
              <PackageSearch size={34} strokeWidth={1.5} />
            </motion.span>
            <h3>No products match those filters.</h3>
            <p>Try a different search, category or stock level.</p>
            <button type="button" className="btn btn-dark" onClick={clearFilters}>
              Clear filters
            </button>
          </div>
        )}

        {filtered.length > 0 ? (
          <div className="table-footer">
            <span>
              {filtersActive
                ? `${filtered.length} matching products`
                : `All ${products.length} products`}
            </span>
            <span className="table-footer-hint">
              Select a row to edit details or receive new stock
            </span>
          </div>
        ) : null}
      </motion.section>
    </>
  );
}
