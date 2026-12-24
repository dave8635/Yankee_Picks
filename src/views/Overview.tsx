import { useMemo, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, type Variants } from 'motion/react';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  CircleDollarSign,
  Package,
  PackagePlus,
  Plus,
  ReceiptText,
  TriangleAlert,
} from 'lucide-react';
import type { Order, Product, View } from '../types';
import { getStockState } from '../types';
import {
  boundsForRange,
  buildSeries,
  deltaPercent,
  orderTotal,
  paidOrders,
  revenueBetween,
  stockValue,
  type RangeKey,
} from '../lib/analytics';
import {
  cx,
  greeting,
  initials,
  longDate,
  money,
  number,
  relativeTime,
} from '../lib/format';
import {
  AnimatedNumber,
  PageHeader,
  ProductTile,
  StatusPill,
} from '../components/ui';

const RANGES: RangeKey[] = [7, 30, 90];

const barVariants: Variants = {
  hidden: { scaleY: 0, opacity: 0 },
  show: (index: number) => ({
    scaleY: 1,
    opacity: 1,
    transition: {
      duration: 0.6,
      ease: [0.16, 1, 0.3, 1],
      delay: 0.18 + index * 0.018,
    },
  }),
};

function Trend({
  value,
  suffix,
  inline = false,
}: {
  value: number;
  suffix: string;
  inline?: boolean;
}) {
  const direction = value > 0.0005 ? 'up' : value < -0.0005 ? 'down' : 'flat';
  const Icon = direction === 'up' ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cx('trend', `trend-${direction}`, inline && 'trend-inline')}>
      {direction !== 'flat' ? <Icon size={14} strokeWidth={2.4} /> : null}
      {Math.abs(value * 100).toFixed(1)}% <span>{suffix}</span>
    </span>
  );
}

export function Overview({
  products,
  orders,
  onNewSale,
  onOpenProduct,
  onOpenOrder,
  onNavigate,
}: {
  products: Product[];
  orders: Order[];
  onNewSale: () => void;
  onOpenProduct: (id: string) => void;
  onOpenOrder: (id: string) => void;
  onNavigate: (view: View) => void;
}) {
  const [range, setRange] = useState<RangeKey>(30);
  const [hovered, setHovered] = useState<number | null>(null);

  const metrics = useMemo(() => {
    const bounds = boundsForRange(range);
    const revenue = revenueBetween(orders, bounds.start, bounds.end);
    const previousRevenue = revenueBetween(
      orders,
      bounds.previousStart,
      bounds.previousEnd,
    );
    const paid = paidOrders(orders);
    const currentOrders = paid.filter((order) => {
      const time = new Date(order.date).getTime();
      return (
        time >= bounds.start.getTime() && time <= bounds.end.getTime()
      );
    });
    const previousOrders = paid.filter((order) => {
      const time = new Date(order.date).getTime();
      return (
        time >= bounds.previousStart.getTime() &&
        time < bounds.previousEnd.getTime()
      );
    });
    const average = currentOrders.length ? revenue / currentOrders.length : 0;
    const previousAverage = previousOrders.length
      ? previousRevenue / previousOrders.length
      : 0;
    return {
      revenue,
      revenueDelta: deltaPercent(revenue, previousRevenue),
      orderCount: currentOrders.length,
      orderDelta: deltaPercent(currentOrders.length, previousOrders.length),
      average,
      averageDelta: deltaPercent(average, previousAverage),
      series: buildSeries(orders, range),
    };
  }, [orders, range]);

  const attention = products
    .filter((product) => getStockState(product) !== 'healthy')
    .sort(
      (a, b) =>
        a.stock / Math.max(a.reorderPoint, 1) - b.stock / Math.max(b.reorderPoint, 1),
    );
  const outCount = products.filter((product) => product.stock <= 0).length;
  const unitsOnHand = products.reduce((sum, product) => sum + product.stock, 0);
  const retailValue = stockValue(products, 'price');
  const watchlist = attention.slice(0, 4);
  const recentOrders = orders.slice(0, 5);

  const maxValue = Math.max(...metrics.series.map((bucket) => bucket.value), 1);
  const peakIndex = metrics.series.reduce(
    (best, bucket, index) => (bucket.value >= metrics.series[best].value ? index : best),
    0,
  );
  const activeBar = hovered ?? peakIndex;
  const lastIndex = metrics.series.length - 1;
  const midIndex = Math.floor(metrics.series.length / 2);
  const showXLabel = (index: number) =>
    metrics.series.length <= 7 ||
    index === 0 ||
    index === midIndex ||
    index === lastIndex;

  return (
    <>
      <PageHeader
        eyebrow={
          <>
            <span className="live-dot" />
            {longDate()}
            <span className="eyebrow-sep">/</span>
            Store pulse
          </>
        }
        title={
          <>
            {greeting()}, <em>Alex.</em>
          </>
        }
        description="What is moving at Yankee Picks today — stock, sales and what needs a second look."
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

      <section className="hero-grid" aria-label="Sales and stock summary">
        <motion.article
          className="revenue-card"
          initial={{ opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="revenue-orbit" aria-hidden="true" />
          <div className="revenue-top">
            <div>
              <span className="kicker">Net revenue</span>
              <p>Paid orders across every channel</p>
            </div>
            <div className="segmented" role="group" aria-label="Revenue time range">
              {RANGES.map((option) => {
                const active = range === option;
                return (
                  <button
                    key={option}
                    type="button"
                    className={cx('segmented-btn', active && 'active')}
                    onClick={() => {
                      setRange(option);
                      setHovered(null);
                    }}
                    aria-pressed={active}
                  >
                    {active ? (
                      <motion.span
                        layoutId="range-active"
                        className="segmented-pill"
                        transition={{ type: 'spring', stiffness: 520, damping: 40 }}
                      />
                    ) : null}
                    <span>{option}D</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="revenue-figure">
            <AnimatedNumber
              className="revenue-amount"
              value={metrics.revenue}
              format={(value) => money(value, true)}
            />
            <div className="revenue-compare">
              <span
                className={cx(
                  'delta-pill',
                  metrics.revenueDelta >= 0 ? 'positive' : 'negative',
                )}
              >
                {metrics.revenueDelta >= 0 ? (
                  <ArrowUpRight size={15} strokeWidth={2.4} />
                ) : (
                  <ArrowDownRight size={15} strokeWidth={2.4} />
                )}
                {Math.abs(metrics.revenueDelta * 100).toFixed(1)}%
              </span>
              <span>vs prior {range} days</span>
            </div>
          </div>

          <div className="chart" onMouseLeave={() => setHovered(null)}>
            <div className="chart-plot">
              <div className="chart-grid" aria-hidden="true" />
              <AnimatePresence>
                {hovered !== null ? (
                  <motion.div
                    className="chart-tip"
                    style={{
                      left: `clamp(64px, ${((hovered + 0.5) / metrics.series.length) * 100}%, calc(100% - 64px))`,
                      x: '-50%',
                    }}
                    initial={{ opacity: 0, y: 6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.96 }}
                    transition={{ duration: 0.14 }}
                  >
                    <small>{metrics.series[hovered].fullLabel}</small>
                    <strong>{money(metrics.series[hovered].value, true)}</strong>
                  </motion.div>
                ) : null}
              </AnimatePresence>
              <div
                className="bars"
                key={range}
                data-count={metrics.series.length}
              >
                {metrics.series.map((bucket, index) => {
                  const height =
                    bucket.value > 0
                      ? Math.max(5, (bucket.value / maxValue) * 100)
                      : 2;
                  const active = index === activeBar;
                  return (
                    <div
                      key={`${range}-${index}`}
                      className="bar-col"
                      onMouseEnter={() => setHovered(index)}
                    >
                      <motion.div
                        className={cx(
                          'bar',
                          active && 'bar-active',
                          bucket.value === 0 && 'bar-zero',
                          hovered !== null && !active && 'bar-dim',
                        )}
                        style={{ height: `${height}%` }}
                        custom={index}
                        variants={barVariants}
                        initial="hidden"
                        animate="show"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="chart-x" aria-hidden="true">
              {metrics.series.map((bucket, index) => (
                <span key={`${range}-x-${index}`}>
                  {showXLabel(index) ? bucket.label : ''}
                </span>
              ))}
            </div>
            <p className="sr-only">
              Revenue chart for the last {range} days. Highest bucket:{' '}
              {money(metrics.series[peakIndex].value)} on{' '}
              {metrics.series[peakIndex].fullLabel}.
            </p>
          </div>
        </motion.article>

        <div className="stat-grid">
          <StatCard
            index={0}
            icon={<ReceiptText size={19} />}
            accent="#B77A1F"
            soft="#F6E8CF"
            value={metrics.orderCount}
            format={(value) => number(Math.round(value))}
            label="Paid orders"
            foot={
              <Trend
                value={metrics.orderDelta}
                suffix={`vs prior ${range} days`}
              />
            }
          />
          <StatCard
            index={1}
            icon={<Boxes size={19} />}
            accent="#2F7562"
            soft="#D9E8E1"
            value={retailValue}
            format={(value) => money(value)}
            delay={0.12}
            label="Stock value at retail"
            tag="On hand"
            foot={
              <>
                {number(unitsOnHand)} units across {products.length} products
              </>
            }
          />
          <StatCard
            index={2}
            icon={<TriangleAlert size={19} />}
            accent="#C9562B"
            soft="#F4E1D6"
            value={attention.length}
            format={(value) => number(Math.round(value))}
            delay={0.18}
            label="Needs restocking"
            tag="Action"
            tone="warn"
            foot={
              <>
                {outCount} out of stock · {attention.length - outCount} running low
              </>
            }
          />
          <StatCard
            index={3}
            icon={<CircleDollarSign size={19} />}
            accent="#55657E"
            soft="#DFE4ED"
            value={metrics.average}
            format={(value) => money(value)}
            delay={0.24}
            label="Average order"
            foot={
              <Trend
                value={metrics.averageDelta}
                suffix={`vs prior ${range} days`}
              />
            }
          />
        </div>
      </section>

      <section className="overview-lower">
        <motion.article
          className="card list-card"
          initial={{ opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.28, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="section-head">
            <div>
              <h2>Stock watchlist</h2>
              <p>Products at or below their reorder point.</p>
            </div>
            <span
              className={cx(
                'count-pill',
                attention.length > 0 ? 'count-pill-warn' : 'count-pill-ok',
              )}
            >
              {attention.length > 0
                ? `${attention.length} to restock`
                : 'All clear'}
            </span>
          </div>

          <div className="watch-list">
            {watchlist.map((product, index) => {
              const state = getStockState(product);
              const pct = Math.min(
                100,
                Math.round(
                  (product.stock / Math.max(product.reorderPoint * 2, 1)) * 100,
                ),
              );
              return (
                <motion.button
                  key={product.id}
                  type="button"
                  className="watch-row"
                  onClick={() => onOpenProduct(product.id)}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    delay: 0.38 + index * 0.065,
                    duration: 0.45,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                >
                  <ProductTile category={product.category} />
                  <span className="watch-main">
                    <strong>{product.name}</strong>
                    <small>
                      {state === 'out'
                        ? 'Out of stock'
                        : `${product.stock} left in stock`}{' '}
                      · reorder at {product.reorderPoint}
                    </small>
                    <span className="stock-meter" aria-hidden="true">
                      <motion.span
                        className={`stock-meter-fill stock-meter-${state}`}
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={{
                          delay: 0.55 + index * 0.07,
                          duration: 0.8,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                      />
                      <i />
                    </span>
                  </span>
                  <span className="restock-tag">
                    <PackagePlus size={15} />
                    Restock
                  </span>
                </motion.button>
              );
            })}
            {watchlist.length === 0 ? (
              <div className="mini-empty">
                <span className="mini-empty-icon">
                  <Package size={20} />
                </span>
                <strong>Everything is stocked.</strong>
                <p>No product is below its reorder point right now.</p>
              </div>
            ) : null}
          </div>
          {attention.length > watchlist.length ? (
            <button
              type="button"
              className="card-foot-link"
              onClick={() => onNavigate('inventory')}
            >
              View all {attention.length} items to restock
              <ArrowRight size={15} />
            </button>
          ) : null}
        </motion.article>

        <motion.article
          className="card list-card"
          initial={{ opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.36, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="section-head">
            <div>
              <h2>Recent sales</h2>
              <p>The latest orders across your counter and online shop.</p>
            </div>
            <button
              type="button"
              className="text-link"
              onClick={() => onNavigate('sales')}
            >
              All sales
              <ArrowRight size={14} />
            </button>
          </div>

          <div className="order-list">
            {recentOrders.map((order, index) => {
              const total = orderTotal(order);
              return (
                <motion.button
                  key={order.id}
                  type="button"
                  className="order-row"
                  onClick={() => onOpenOrder(order.id)}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    delay: 0.44 + index * 0.06,
                    duration: 0.45,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                >
                  <span className="avatar">{initials(order.customer)}</span>
                  <span className="order-main">
                    <strong>{order.customer}</strong>
                    <small>
                      {order.number} · {relativeTime(order.date)} · {order.channel}
                    </small>
                  </span>
                  <span className="order-side">
                    <strong>{money(total)}</strong>
                    <StatusPill status={order.status} />
                  </span>
                </motion.button>
              );
            })}
            {recentOrders.length === 0 ? (
              <div className="mini-empty">
                <strong>No sales yet.</strong>
                <p>Record your first sale and it will appear here.</p>
              </div>
            ) : null}
          </div>
          <div className="receipt-edge" aria-hidden="true" />
        </motion.article>
      </section>
    </>
  );
}

function StatCard({
  icon,
  accent,
  soft,
  value,
  format,
  label,
  tag,
  foot,
  delay = 0.06,
  tone,
}: {
  index: number;
  icon: ReactNode;
  accent: string;
  soft: string;
  value: number;
  format: (value: number) => string;
  label: string;
  tag?: string;
  foot: ReactNode;
  delay?: number;
  tone?: 'warn';
}) {
  return (
    <motion.article
      className="stat-card card"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="stat-top">
        <span
          className="stat-icon"
          style={{ color: accent, backgroundColor: soft }}
        >
          {icon}
        </span>
        {tag ? (
          <span className={cx('stat-tag', tone === 'warn' && 'stat-tag-warn')}>
            {tag}
          </span>
        ) : null}
      </div>
      <AnimatedNumber
        className="stat-value"
        value={value}
        format={format}
        delay={delay + 0.12}
      />
      <div className="stat-label">{label}</div>
      <div className="stat-foot">{foot}</div>
    </motion.article>
  );
}
