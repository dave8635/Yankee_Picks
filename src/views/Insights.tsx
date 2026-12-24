import { useMemo } from 'react';
import { motion } from 'motion/react';
import {
  ArrowUpRight,
  BarChart3,
  Package,
  Plus,
} from 'lucide-react';
import type { Channel, Order, Product } from '../types';
import { getStockState } from '../types';
import { CATEGORY_META } from '../data/seed';
import {
  boundsForRange,
  categoryRevenue,
  channelRevenue,
  productPerformance,
} from '../lib/analytics';
import {
  compactMoney,
  money,
  number,
  percent,
} from '../lib/format';
import {
  AnimatedNumber,
  PageHeader,
  ProductTile,
} from '../components/ui';

const CHANNEL_COLORS: Record<Channel, string> = {
  Online: '#E86335',
  'In store': '#2F7562',
  Market: '#D2A13C',
  Wholesale: '#7C8798',
};

const fadeUp = {
  initial: { opacity: 0, y: 22 },
  animate: { opacity: 1, y: 0 },
};

export function Insights({
  products,
  orders,
  onNewSale,
}: {
  products: Product[];
  orders: Order[];
  onNewSale: () => void;
}) {
  const data = useMemo(() => {
    const since = boundsForRange(30).start;
    const categories = categoryRevenue(orders, since);
    const channels = channelRevenue(orders, since);
    const performance = productPerformance(orders, since);
    const movers = products
      .map((product) => ({
        product,
        ...(performance.get(product.id) ?? { units: 0, revenue: 0 }),
      }))
      .filter((entry) => entry.units > 0)
      .sort((a, b) => b.units - a.units || b.revenue - a.revenue)
      .slice(0, 5);
    const stock = products.reduce(
      (acc, product) => {
        const state = getStockState(product);
        acc[state] += 1;
        acc.unitsByState[state] += product.stock;
        acc.units += product.stock;
        return acc;
      },
      {
        healthy: 0,
        low: 0,
        out: 0,
        units: 0,
        unitsByState: { healthy: 0, low: 0, out: 0 },
      },
    );
    return { categories, channels, movers, stock };
  }, [orders, products]);

  const categoryTotal = data.categories.reduce((sum, entry) => sum + entry.revenue, 0);
  const maxCategory = Math.max(...data.categories.map((entry) => entry.revenue), 1);
  const channelTotal = data.channels.reduce((sum, entry) => sum + entry.revenue, 0);
  const maxMover = Math.max(...data.movers.map((entry) => entry.units), 1);

  const RADIUS = 68;
  const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
  const GAP = 6;
  let cumulative = 0;
  const donutSegments = data.channels.map((entry) => {
    const share = channelTotal ? entry.revenue / channelTotal : 0;
    const length = Math.max(share * CIRCUMFERENCE - GAP, 0.5);
    const offset = cumulative * CIRCUMFERENCE;
    cumulative += share;
    return { ...entry, share, length, offset };
  });

  const stockTotal = Math.max(products.length, 1);
  const stockRows = [
    {
      key: 'healthy' as const,
      label: 'Healthy',
      color: '#2F7562',
      hint: 'Above reorder point',
    },
    {
      key: 'low' as const,
      label: 'Low stock',
      color: '#D2A13C',
      hint: 'At or below reorder point',
    },
    {
      key: 'out' as const,
      label: 'Out of stock',
      color: '#C84B2A',
      hint: 'Zero units on hand',
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow={
          <>
            Insights
            <span className="eyebrow-sep">/</span>
            Rolling 30-day view
          </>
        }
        title={
          <>
            Read the <em>pattern.</em>
          </>
        }
        description="A plain view of what sells, where it sells, and what is sitting on the shelf."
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

      <section className="insights-grid" aria-label="Business insights">
        <motion.article
          className="card insight-card insight-categories"
          {...fadeUp}
          transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="section-head">
            <div>
              <h2>Where the money comes from</h2>
              <p>Paid revenue by product category.</p>
            </div>
            <span className="count-pill">Last 30 days</span>
          </div>

          {data.categories.length > 0 ? (
            <div className="category-bars">
              {data.categories.map((entry, index) => {
                const meta = CATEGORY_META[entry.category];
                const share = categoryTotal ? entry.revenue / categoryTotal : 0;
                return (
                  <motion.div
                    key={entry.category}
                    className="category-bar-row"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      delay: 0.2 + index * 0.07,
                      duration: 0.4,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                  >
                    <div className="category-bar-head">
                      <span className="category-bar-name">
                        <span
                          className="cat-dot"
                          style={{ backgroundColor: meta.color }}
                        />
                        {entry.category}
                        <small>
                          {entry.units} {entry.units === 1 ? 'unit' : 'units'}
                        </small>
                      </span>
                      <span className="category-bar-value">
                        <strong>
                          <AnimatedNumber
                            value={entry.revenue}
                            format={(value) => money(value)}
                            delay={0.25 + index * 0.07}
                            duration={0.8}
                          />
                        </strong>
                        <small>{percent(share)}</small>
                      </span>
                    </div>
                    <span className="insight-track" aria-hidden="true">
                      <motion.span
                        style={{ backgroundColor: meta.color }}
                        initial={{ width: 0 }}
                        animate={{
                          width: `${Math.max((entry.revenue / maxCategory) * 100, 3)}%`,
                        }}
                        transition={{
                          delay: 0.3 + index * 0.07,
                          duration: 0.85,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                      />
                    </span>
                  </motion.div>
                );
              })}
            </div>
          ) : (
            <div className="mini-empty">
              <strong>No paid sales in the last 30 days.</strong>
              <p>Record a sale to see category performance here.</p>
            </div>
          )}
        </motion.article>

        <motion.article
          className="card insight-card insight-channels"
          {...fadeUp}
          transition={{ duration: 0.55, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="section-head">
            <div>
              <h2>Sales by channel</h2>
              <p>Where your paid orders come from.</p>
            </div>
          </div>

          {channelTotal > 0 ? (
            <div className="channel-layout">
              <div className="donut-wrap">
                <svg
                  viewBox="0 0 200 200"
                  className="donut"
                  role="img"
                  aria-label={`Paid revenue by channel: ${data.channels
                    .map((entry) => `${entry.channel} ${money(entry.revenue)}`)
                    .join(', ')}`}
                >
                  <circle
                    cx="100"
                    cy="100"
                    r={RADIUS}
                    fill="none"
                    stroke="#EAE5D9"
                    strokeWidth="24"
                  />
                  <g transform="rotate(-90 100 100)">
                    {donutSegments.map((segment, index) => (
                      <motion.circle
                        key={segment.channel}
                        cx="100"
                        cy="100"
                        r={RADIUS}
                        fill="none"
                        stroke={CHANNEL_COLORS[segment.channel]}
                        strokeWidth="24"
                        strokeLinecap="round"
                        strokeDashoffset={-segment.offset}
                        initial={{ strokeDasharray: `0 ${CIRCUMFERENCE}` }}
                        animate={{
                          strokeDasharray: `${segment.length} ${
                            CIRCUMFERENCE - segment.length
                          }`,
                        }}
                        transition={{
                          delay: 0.32 + index * 0.14,
                          duration: 0.9,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                      />
                    ))}
                  </g>
                </svg>
                <div className="donut-center">
                  <small>30-day sales</small>
                  <strong>
                    <AnimatedNumber
                      value={channelTotal}
                      format={(value) => compactMoney(value)}
                      delay={0.3}
                    />
                  </strong>
                </div>
              </div>

              <div className="channel-legend">
                {donutSegments.map((segment, index) => (
                  <motion.div
                    key={segment.channel}
                    className="legend-row"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.36 + index * 0.08, duration: 0.4 }}
                  >
                    <span
                      className="legend-dot"
                      style={{ backgroundColor: CHANNEL_COLORS[segment.channel] }}
                    />
                    <span className="legend-name">{segment.channel}</span>
                    <span className="legend-share">{percent(segment.share)}</span>
                    <strong className="legend-value">{money(segment.revenue)}</strong>
                  </motion.div>
                ))}
              </div>
            </div>
          ) : (
            <div className="mini-empty">
              <strong>No channel data yet.</strong>
              <p>Paid orders from the last 30 days will show up here.</p>
            </div>
          )}
        </motion.article>

        <motion.article
          className="card insight-card insight-movers"
          {...fadeUp}
          transition={{ duration: 0.55, delay: 0.24, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="section-head">
            <div>
              <h2>Fast movers</h2>
              <p>Your top products by units sold in the last 30 days.</p>
            </div>
            <span className="count-pill">
              <BarChart3 size={13} />
              By units
            </span>
          </div>

          {data.movers.length > 0 ? (
            <div className="movers-list">
              {data.movers.map((entry, index) => (
                <motion.div
                  key={entry.product.id}
                  className="mover-row"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    delay: 0.34 + index * 0.065,
                    duration: 0.42,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                >
                  <span className="mover-rank">0{index + 1}</span>
                  <ProductTile category={entry.product.category} />
                  <span className="mover-main">
                    <span className="mover-copy">
                      <strong>{entry.product.name}</strong>
                      <small>{entry.product.category}</small>
                    </span>
                    <span className="insight-track insight-track-thin" aria-hidden="true">
                      <motion.span
                        initial={{ width: 0 }}
                        animate={{
                          width: `${Math.max((entry.units / maxMover) * 100, 6)}%`,
                        }}
                        transition={{
                          delay: 0.46 + index * 0.06,
                          duration: 0.8,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                      />
                    </span>
                  </span>
                  <span className="mover-figures">
                    <strong>{number(entry.units)} sold</strong>
                    <small>{money(entry.revenue)}</small>
                  </span>
                </motion.div>
              ))}
            </div>
          ) : (
            <div className="mini-empty">
              <strong>No product sales yet.</strong>
              <p>Your best sellers will appear once orders are paid.</p>
            </div>
          )}
        </motion.article>

        <motion.article
          className="card insight-card insight-stock"
          {...fadeUp}
          transition={{ duration: 0.55, delay: 0.32, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="section-head">
            <div>
              <h2>Stock health</h2>
              <p>How your catalog is placed right now.</p>
            </div>
            <span className="count-pill">
              <Package size={13} />
              {number(data.stock.units)} units
            </span>
          </div>

          <div className="health-stack" aria-hidden="true">
            {stockRows.map((row, index) => {
              const count = data.stock[row.key];
              return count > 0 ? (
                <motion.span
                  key={row.key}
                  style={{ backgroundColor: row.color }}
                  initial={{ width: 0 }}
                  animate={{ width: `${(count / stockTotal) * 100}%` }}
                  transition={{
                    delay: 0.4 + index * 0.1,
                    duration: 0.9,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                />
              ) : null;
            })}
          </div>

          <div className="health-legend">
            {stockRows.map((row, index) => {
              const count = data.stock[row.key];
              return (
                <motion.div
                  key={row.key}
                  className="health-row"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.44 + index * 0.07, duration: 0.4 }}
                >
                  <span
                    className="health-dot"
                    style={{ backgroundColor: row.color }}
                  />
                  <span className="health-copy">
                    <strong>{row.label}</strong>
                    <small>{row.hint}</small>
                  </span>
                  <span className="health-figures">
                    <strong>{count}</strong>
                    <small>
                      {number(data.stock.unitsByState[row.key])} units
                    </small>
                  </span>
                </motion.div>
              );
            })}
          </div>

          <div className="health-note">
            <ArrowUpRight size={16} />
            <p>
              {data.stock.out > 0
                ? `${data.stock.out} ${
                    data.stock.out === 1 ? 'product is' : 'products are'
                  } out of stock. Restock those first to protect sales.`
                : 'Nothing is out of stock. Keep an eye on the low-stock items.'}
            </p>
          </div>
        </motion.article>
      </section>
    </>
  );
}
