import {
  useDeferredValue,
  useMemo,
  useState,
  type ComponentType,
} from 'react';
import {
  AnimatePresence,
  LayoutGroup,
  motion,
} from 'motion/react';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Globe,
  MapPin,
  Plus,
  ReceiptText,
  Search,
  Store,
  Truck,
  X,
} from 'lucide-react';
import type { Channel, Order, OrderStatus } from '../types';
import {
  boundsForRange,
  deltaPercent,
  orderTotal,
  orderUnits,
  paidOrders,
  revenueBetween,
} from '../lib/analytics';
import {
  cx,
  initials,
  money,
  number,
  relativeTime,
  shortDate,
} from '../lib/format';
import { AnimatedNumber, PageHeader, StatusPill } from '../components/ui';

type StatusFilter = 'all' | OrderStatus;

const STATUS_TABS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All orders' },
  { value: 'Paid', label: 'Paid' },
  { value: 'Pending', label: 'Pending' },
  { value: 'Refunded', label: 'Refunded' },
];

const CHANNEL_ICONS: Record<Channel, ComponentType<{ size?: number }>> = {
  Online: Globe,
  'In store': Store,
  Market: MapPin,
  Wholesale: Truck,
};

const PAGE_SIZE = 8;

export function Sales({
  orders,
  onNewSale,
  onOpenOrder,
}: {
  orders: Order[];
  onNewSale: () => void;
  onOpenOrder: (id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [page, setPage] = useState(1);
  const deferredQuery = useDeferredValue(query);

  const summary = useMemo(() => {
    const bounds = boundsForRange(30);
    const revenue = revenueBetween(orders, bounds.start, bounds.end);
    const previousRevenue = revenueBetween(
      orders,
      bounds.previousStart,
      bounds.previousEnd,
    );
    const paidInRange = paidOrders(orders).filter((order) => {
      const time = new Date(order.date).getTime();
      return time >= bounds.start.getTime() && time <= bounds.end.getTime();
    });
    const pending = orders.filter((order) => order.status === 'Pending');
    return {
      revenue,
      revenueDelta: deltaPercent(revenue, previousRevenue),
      paidCount: paidInRange.length,
      pendingTotal: pending.reduce((sum, order) => sum + orderTotal(order), 0),
      pendingCount: pending.length,
      average: paidInRange.length ? revenue / paidInRange.length : 0,
    };
  }, [orders]);

  const counts = useMemo(() => {
    const result: Record<StatusFilter, number> = {
      all: orders.length,
      Paid: 0,
      Pending: 0,
      Refunded: 0,
    };
    for (const order of orders) result[order.status] += 1;
    return result;
  }, [orders]);

  const filtered = useMemo(() => {
    const term = deferredQuery.trim().toLowerCase();
    return orders
      .filter((order) => {
        const matchesStatus = status === 'all' || order.status === status;
        const matchesTerm =
          !term ||
          `${order.number} ${order.customer} ${order.channel}`
            .toLowerCase()
            .includes(term);
        return matchesStatus && matchesTerm;
      })
      .sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
      );
  }, [orders, status, deferredQuery]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);

  const clearFilters = () => {
    setQuery('');
    setStatus('all');
    setPage(1);
  };

  return (
    <>
      <PageHeader
        eyebrow={
          <>
            Sales ledger
            <span className="eyebrow-sep">/</span>
            {orders.length} orders on record
          </>
        }
        title={
          <>
            Sales, <em>settled.</em>
          </>
        }
        description="Every order, payment and channel in one running ledger. Open a sale to see its lines or update its status."
        actions={
          <motion.button
            type="button"
            className="btn btn-primary"
            onClick={onNewSale}
            whileTap={{ scale: 0.96 }}
            whileHover={{ y: -2 }}
            transition={{ type: 'spring', stiffness: 500, damping: 28 }}
          >
            <Plus size={18} strokeWidth={2.3} />
            New sale
          </motion.button>
        }
      />

      <motion.section
        className="sales-summary card"
        aria-label="Sales summary for the last 30 days"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className="summary-cell summary-cell-main">
          <small>Net revenue · 30 days</small>
          <strong>
            <AnimatedNumber
              value={summary.revenue}
              format={(value) => money(value)}
              delay={0.12}
            />
          </strong>
          <span
            className={cx(
              'summary-foot',
              summary.revenueDelta >= 0 ? 'good' : 'bad',
            )}
          >
            {summary.revenueDelta >= 0 ? '▲' : '▼'}{' '}
            {Math.abs(summary.revenueDelta * 100).toFixed(1)}% vs prior 30 days
          </span>
        </div>
        <div className="summary-cell">
          <small>Paid orders · 30 days</small>
          <strong>
            <AnimatedNumber
              value={summary.paidCount}
              format={(value) => number(Math.round(value))}
              delay={0.2}
            />
          </strong>
          <span className="summary-foot">
            {money(summary.average)} average order
          </span>
        </div>
        <div className="summary-cell">
          <small>Awaiting payment</small>
          <strong>
            <AnimatedNumber
              value={summary.pendingTotal}
              format={(value) => money(value)}
              delay={0.28}
            />
          </strong>
          <span className="summary-foot">
            {summary.pendingCount === 0
              ? 'Nothing outstanding'
              : `Across ${summary.pendingCount} pending ${
                  summary.pendingCount === 1 ? 'order' : 'orders'
                }`}
          </span>
        </div>
      </motion.section>

      <motion.div
        className="sales-controls"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
      >
        <LayoutGroup id="sales-status-tabs">
          <div className="chips" role="tablist" aria-label="Filter orders by status">
            {STATUS_TABS.map((tab) => {
              const active = status === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={cx('chip', active && 'active')}
                  onClick={() => {
                    setStatus(tab.value);
                    setPage(1);
                  }}
                >
                  {active ? (
                    <motion.span
                      layoutId="sales-tab-active"
                      className="chip-active"
                      transition={{ type: 'spring', stiffness: 520, damping: 40 }}
                    />
                  ) : null}
                  <span className="chip-label">{tab.label}</span>
                  <span className="chip-count">{counts[tab.value]}</span>
                </button>
              );
            })}
          </div>
        </LayoutGroup>

        <div className="field-search field-search-card">
          <Search size={16} aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder="Search order or customer"
            aria-label="Search orders"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setPage(1);
              }}
              aria-label="Clear order search"
            >
              <X size={14} />
            </button>
          ) : null}
        </div>
      </motion.div>

      <motion.section
        className="card table-card"
        aria-label="Orders"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, delay: 0.22, ease: [0.16, 1, 0.3, 1] }}
      >
        {visible.length > 0 ? (
          <>
            <div className="table-scroll">
              <div className="table-inner sales-table-inner">
                <div className="table-row sales-row table-head" aria-hidden="true">
                  <span>Order</span>
                  <span>Date</span>
                  <span>Customer</span>
                  <span>Channel</span>
                  <span>Items</span>
                  <span>Total</span>
                  <span>Status</span>
                  <span />
                </div>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={`${safePage}-${status}-${deferredQuery.trim().toLowerCase()}`}
                    className="table-body"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  >
                    {visible.map((order, index) => {
                      const ChannelIcon = CHANNEL_ICONS[order.channel];
                      return (
                        <motion.button
                          key={order.id}
                          type="button"
                          className="table-row sales-row sales-data"
                          onClick={() => onOpenOrder(order.id)}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            duration: 0.35,
                            delay: index * 0.035,
                            ease: [0.16, 1, 0.3, 1],
                          }}
                        >
                          <span className="cell-order">
                            <strong>{order.number}</strong>
                            <small>{shortDate(order.date)}</small>
                          </span>
                          <span className="cell-date">{relativeTime(order.date)}</span>
                          <span className="cell-customer">
                            <span className="avatar avatar-sm">
                              {initials(order.customer)}
                            </span>
                            <strong>{order.customer}</strong>
                          </span>
                          <span className="cell-channel">
                            <ChannelIcon size={15} />
                            {order.channel}
                          </span>
                          <span className="cell-items">
                            {orderUnits(order)} {orderUnits(order) === 1 ? 'item' : 'items'}
                          </span>
                          <span className="cell-total">{money(orderTotal(order))}</span>
                          <span className="cell-status">
                            <StatusPill status={order.status} />
                          </span>
                          <ArrowUpRight
                            size={17}
                            className="row-arrow"
                            aria-hidden="true"
                          />
                        </motion.button>
                      );
                    })}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>

            <div className="table-footer sales-footer">
              <span>
                Showing {start + 1}–{Math.min(start + PAGE_SIZE, filtered.length)} of{' '}
                {filtered.length} orders
              </span>
              {totalPages > 1 ? (
                <div className="pager">
                  <motion.button
                    type="button"
                    className="pager-btn"
                    onClick={() => setPage(Math.max(1, safePage - 1))}
                    disabled={safePage === 1}
                    aria-label="Previous page"
                    whileTap={{ scale: 0.92 }}
                  >
                    <ChevronLeft size={16} />
                  </motion.button>
                  <span className="pager-label">
                    Page <strong>{safePage}</strong> of {totalPages}
                  </span>
                  <motion.button
                    type="button"
                    className="pager-btn"
                    onClick={() => setPage(Math.min(totalPages, safePage + 1))}
                    disabled={safePage === totalPages}
                    aria-label="Next page"
                    whileTap={{ scale: 0.92 }}
                  >
                    <ChevronRight size={16} />
                  </motion.button>
                </div>
              ) : null}
            </div>
          </>
        ) : (
          <div className="empty-state">
            <motion.span
              className="empty-art"
              initial={{ scale: 0.8, opacity: 0, rotate: -8 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 20 }}
            >
              <ReceiptText size={34} strokeWidth={1.5} />
            </motion.span>
            <h3>No orders match those filters.</h3>
            <p>Try another status or clear the search to see the full ledger.</p>
            <button type="button" className="btn btn-dark" onClick={clearFilters}>
              Clear filters
            </button>
          </div>
        )}
      </motion.section>

    </>
  );
}
