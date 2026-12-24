import {
  useEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from 'react';
import { animate, motion, useReducedMotion } from 'motion/react';
import {
  Coffee,
  Flame,
  Mountain,
  NotebookPen,
  Package,
  Shirt,
  ShoppingBag,
  X,
} from 'lucide-react';
import { CATEGORY_META } from '../data/seed';
import type { Category, OrderStatus, StockState } from '../types';
import { cx } from '../lib/format';

const CATEGORY_ICONS: Record<Category, typeof Package> = {
  Apparel: Shirt,
  Drinkware: Coffee,
  Carry: ShoppingBag,
  Home: Flame,
  Outdoor: Mountain,
  Stationery: NotebookPen,
};

export function ProductTile({
  category,
  size = 'md',
}: {
  category: Category;
  size?: 'sm' | 'md' | 'lg';
}) {
  const meta = CATEGORY_META[category];
  const Icon = CATEGORY_ICONS[category];
  const style = {
    '--tone': meta.color,
    '--tint': meta.pair,
  } as CSSProperties;
  return (
    <span className={cx('product-tile', `product-tile-${size}`)} style={style} aria-hidden="true">
      <Icon strokeWidth={1.8} />
    </span>
  );
}

export function StatusPill({ status }: { status: OrderStatus }) {
  return (
    <span className={cx('pill', `pill-${status.toLowerCase()}`)}>
      <span className="pill-dot" />
      {status}
    </span>
  );
}

const STOCK_LABELS: Record<StockState, string> = {
  healthy: 'In stock',
  low: 'Low stock',
  out: 'Out of stock',
};

export function StockPill({ state }: { state: StockState }) {
  return (
    <span className={cx('pill', `pill-stock-${state}`)}>
      <span className="pill-dot" />
      {STOCK_LABELS[state]}
    </span>
  );
}

export function AnimatedNumber({
  value,
  format,
  duration = 0.95,
  delay = 0,
  className,
}: {
  value: number;
  format: (value: number) => string;
  duration?: number;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const current = useRef(0);
  const formatRef = useRef(format);
  const reduced = useReducedMotion();
  formatRef.current = format;

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const from = current.current;
    if (reduced) {
      current.current = value;
      node.textContent = formatRef.current(value);
      return;
    }
    const controls = animate(from, value, {
      duration,
      delay,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => {
        current.current = latest;
        node.textContent = formatRef.current(latest);
      },
      onComplete: () => {
        current.current = value;
        node.textContent = formatRef.current(value);
      },
    });
    return () => controls.stop();
  }, [value, duration, delay, reduced]);

  return (
    <span ref={ref} className={className}>
      {format(value)}
    </span>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: ReactNode;
  title: ReactNode;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <header className="page-head">
      <motion.div
        className="page-head-copy"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </motion.div>
      {actions ? (
        <motion.div
          className="page-actions"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
        >
          {actions}
        </motion.div>
      ) : null}
    </header>
  );
}

function useOverlayBehavior(
  onClose: () => void,
  panelRef: RefObject<HTMLDivElement | null>,
) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => {
      const panel = panelRef.current;
      if (panel && !panel.contains(document.activeElement)) panel.focus();
    }, 40);

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeRef.current();
        return;
      }
      if (event.key !== 'Tab' || !panelRef.current) return;
      const focusable = panelRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (!panelRef.current.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
        return;
      }
      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKey);
    };
  }, [panelRef]);

  return panelRef;
}

export function Modal({
  onClose,
  label,
  children,
  wide = false,
}: {
  onClose: () => void;
  label: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  useOverlayBehavior(onClose, panelRef);

  return (
    <motion.div
      className="overlay overlay-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.18 } }}
      transition={{ duration: 0.22 }}
    >
      <div className="overlay-backdrop" onClick={onClose} aria-hidden="true" />
      <motion.div
        ref={panelRef}
        className={cx('modal-panel', wide && 'modal-wide')}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        initial={{ opacity: 0, y: 28, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 14, scale: 0.97, transition: { duration: 0.18 } }}
        transition={{ type: 'spring', stiffness: 340, damping: 30, mass: 0.85 }}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

export function Drawer({
  onClose,
  label,
  children,
}: {
  onClose: () => void;
  label: string;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  useOverlayBehavior(onClose, panelRef);

  return (
    <motion.div
      className="overlay overlay-drawer"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.24 } }}
      transition={{ duration: 0.22 }}
    >
      <div className="overlay-backdrop" onClick={onClose} aria-hidden="true" />
      <motion.div
        ref={panelRef}
        className="drawer-panel"
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        initial={{ x: '104%' }}
        animate={{ x: 0 }}
        exit={{ x: '104%', transition: { duration: 0.28, ease: [0.4, 0, 1, 1] } }}
        transition={{ type: 'spring', stiffness: 310, damping: 34, mass: 0.9 }}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

export function OverlayCloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="icon-btn overlay-close" onClick={onClick} aria-label="Close panel">
      <X size={19} />
    </button>
  );
}
