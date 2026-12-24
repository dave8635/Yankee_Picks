import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  LayoutDashboard,
  Package,
  ReceiptText,
  X,
} from 'lucide-react';
import type { View } from '../types';
import { cx } from '../lib/format';

const NAV_ITEMS: {
  id: View;
  label: string;
  icon: typeof LayoutDashboard;
  hint: string;
}[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, hint: 'Store pulse' },
  { id: 'inventory', label: 'Inventory', icon: Package, hint: 'Products and stock' },
  { id: 'sales', label: 'Sales', icon: ReceiptText, hint: 'Orders and payments' },
  { id: 'insights', label: 'Insights', icon: BarChart3, hint: 'Trends and reports' },
];

export function Sidebar({
  view,
  onNavigate,
  attentionCount,
  pendingCount,
  healthyCount,
  productCount,
  open,
  onClose,
}: {
  view: View;
  onNavigate: (view: View) => void;
  attentionCount: number;
  pendingCount: number;
  healthyCount: number;
  productCount: number;
  open: boolean;
  onClose: () => void;
}) {
  const healthyPct = productCount ? Math.round((healthyCount / productCount) * 100) : 0;

  return (
    <>
      <AnimatePresence>
        {open ? (
          <motion.button
            type="button"
            className="sidebar-scrim"
            aria-label="Close menu"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
        ) : null}
      </AnimatePresence>

      <aside className={cx('sidebar', open && 'sidebar-open')} aria-label="Main navigation">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <span>Y</span>
            <i />
          </div>
          <div className="brand-copy">
            <strong>Yankee Picks</strong>
            <span>Stock &amp; Sales</span>
          </div>
          <button
            type="button"
            className="sidebar-close"
            onClick={onClose}
            aria-label="Close menu"
          >
            <X size={19} />
          </button>
        </div>

        <div className="nav-label">Workspace</div>
        <nav className="nav-list">
          {NAV_ITEMS.map((item, index) => {
            const Icon = item.icon;
            const active = view === item.id;
            const badge =
              item.id === 'inventory'
                ? attentionCount > 0
                  ? `${attentionCount}`
                  : null
                : item.id === 'sales'
                  ? pendingCount > 0
                    ? `${pendingCount}`
                    : null
                  : null;
            return (
              <motion.button
                key={item.id}
                type="button"
                className={cx('nav-link', active && 'active')}
                onClick={() => onNavigate(item.id)}
                aria-current={active ? 'page' : undefined}
                initial={{ opacity: 0, x: -14 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.06 + index * 0.055, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              >
                {active ? (
                  <motion.span
                    layoutId="nav-active"
                    className="nav-pill"
                    transition={{ type: 'spring', stiffness: 480, damping: 38 }}
                  />
                ) : null}
                <Icon size={19} strokeWidth={1.9} className="nav-icon" />
                <span className="nav-text">{item.label}</span>
                {badge ? <span className="nav-badge">{badge}</span> : null}
              </motion.button>
            );
          })}
        </nav>

        <motion.div
          className="health-card"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.32, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="health-head">
            <span>Stock health</span>
            <strong>{healthyPct}%</strong>
          </div>
          <div className="health-bar" aria-hidden="true">
            <motion.span
              initial={{ width: 0 }}
              animate={{ width: `${healthyPct}%` }}
              transition={{ delay: 0.55, duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>
          <p>
            {healthyCount} of {productCount} products are above their reorder point.
          </p>
        </motion.div>

        <div className="sidebar-spacer" />

        <div className="sidebar-barcode" aria-hidden="true" />
        <div className="profile">
          <span className="avatar avatar-orange">AM</span>
          <span className="profile-copy">
            <strong>Alex Morgan</strong>
            <small>Store manager</small>
          </span>
        </div>
      </aside>
    </>
  );
}
