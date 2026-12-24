import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  CornerDownLeft,
  Menu,
  Search,
  X,
} from 'lucide-react';
import type { Order, Product, View } from '../types';
import { getStockState } from '../types';
import { orderTotal } from '../lib/analytics';
import { initials, money, relativeTime, shortDate } from '../lib/format';
import { ProductTile } from './ui';

const VIEW_LABELS: Record<View, string> = {
  overview: 'Overview',
  inventory: 'Inventory',
  sales: 'Sales',
  insights: 'Insights',
};

export function Topbar({
  view,
  products,
  orders,
  onMenu,
  onOpenProduct,
  onOpenOrder,
}: {
  view: View;
  products: Product[];
  orders: Order[];
  onMenu: () => void;
  onOpenProduct: (id: string) => void;
  onOpenOrder: (id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (event.key === '/' && !typing) {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    const handlePointer = (event: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener('keydown', handleKey);
    document.addEventListener('pointerdown', handlePointer);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('pointerdown', handlePointer);
    };
  }, []);

  const term = query.trim().toLowerCase();
  const productResults = useMemo(() => {
    if (!term) {
      return [...products]
        .sort((a, b) => a.stock / Math.max(a.reorderPoint, 1) - b.stock / Math.max(b.reorderPoint, 1))
        .slice(0, 3);
    }
    return products
      .filter((product) =>
        `${product.name} ${product.sku} ${product.category}`.toLowerCase().includes(term),
      )
      .slice(0, 4);
  }, [products, term]);

  const orderResults = useMemo(() => {
    const pool = term
      ? orders.filter((order) =>
          `${order.number} ${order.customer} ${order.channel}`.toLowerCase().includes(term),
        )
      : orders;
    return pool.slice(0, term ? 3 : 2);
  }, [orders, term]);

  const open = focused;
  const hasResults = productResults.length > 0 || orderResults.length > 0;
  const close = () => {
    setFocused(false);
    inputRef.current?.blur();
  };

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <div className="topbar-left">
          <button
            type="button"
            className="icon-btn menu-btn"
            onClick={onMenu}
            aria-label="Open menu"
          >
            <Menu size={20} />
          </button>
          <div className="breadcrumb" aria-label="Breadcrumb">
            <span>Yankee Picks</span>
            <i>/</i>
            <strong>{VIEW_LABELS[view]}</strong>
          </div>
        </div>

        <div className="topbar-right">
          <div className="sync-note">
            <span className="sync-dot" />
            Saved on this device
          </div>
          <div className="search-wrap" ref={wrapRef}>
            <Search size={17} className="search-icon" aria-hidden="true" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onFocus={() => setFocused(true)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  if (query) setQuery('');
                  else close();
                }
                if (event.key === 'Enter' && hasResults) {
                  if (productResults[0]) onOpenProduct(productResults[0].id);
                  else if (orderResults[0]) onOpenOrder(orderResults[0].id);
                  setQuery('');
                  close();
                }
              }}
              placeholder="Search…"
              aria-label="Search products, SKUs and orders"
              role="combobox"
              aria-expanded={open}
              aria-controls="global-search-results"
              autoComplete="off"
            />
            {query ? (
              <button
                type="button"
                className="search-clear"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            ) : (
              <kbd>/</kbd>
            )}

            <AnimatePresence>
              {open ? (
                <motion.div
                  id="global-search-results"
                  className="search-panel"
                  role="listbox"
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.98 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                >
                  {!hasResults ? (
                    <div className="search-empty">
                      <strong>Nothing found for “{query.trim()}”.</strong>
                      <span>Try a product name, SKU, order number or customer.</span>
                    </div>
                  ) : (
                    <>
                      {productResults.length > 0 ? (
                        <div className="search-group">
                          <div className="search-group-label">
                            {term ? 'Products' : 'Needs attention'}
                          </div>
                          {productResults.map((product) => {
                            const state = getStockState(product);
                            return (
                              <button
                                key={product.id}
                                type="button"
                                role="option"
                                aria-selected="false"
                                className="search-result"
                                onClick={() => {
                                  onOpenProduct(product.id);
                                  setQuery('');
                                  close();
                                }}
                              >
                                <ProductTile category={product.category} size="sm" />
                                <span className="search-result-copy">
                                  <strong>{product.name}</strong>
                                  <small>
                                    {product.sku} · {product.stock} in stock
                                  </small>
                                </span>
                                <span className={`search-meta search-meta-${state}`}>
                                  {state === 'healthy' ? money(product.price) : state === 'out' ? 'Out' : 'Low'}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      ) : null}

                      {orderResults.length > 0 ? (
                        <div className="search-group">
                          <div className="search-group-label">
                            {term ? 'Orders' : 'Recent orders'}
                            <span>
                              <CornerDownLeft size={11} /> open first result
                            </span>
                          </div>
                          {orderResults.map((order) => (
                            <button
                              key={order.id}
                              type="button"
                              role="option"
                              aria-selected="false"
                              className="search-result"
                              onClick={() => {
                                onOpenOrder(order.id);
                                setQuery('');
                                close();
                              }}
                            >
                              <span className="avatar avatar-sm">{initials(order.customer)}</span>
                              <span className="search-result-copy">
                                <strong>{order.customer}</strong>
                                <small>
                                  {order.number} · {term ? shortDate(order.date) : relativeTime(order.date)}
                                </small>
                              </span>
                              <span className="search-meta">{money(orderTotal(order))}</span>
                              <ArrowUpRight size={15} className="search-arrow" />
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </>
                  )}
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </header>
  );
}

