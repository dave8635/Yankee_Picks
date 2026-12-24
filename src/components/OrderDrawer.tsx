import { useEffect, useState, type ComponentType } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Globe,
  MapPin,
  RotateCcw,
  Store,
  Truck,
} from 'lucide-react';
import type { Channel, Order } from '../types';
import { orderTotal, orderUnits } from '../lib/analytics';
import {
  avatarColor,
  dateTime,
  initials,
  money,
} from '../lib/format';
import {
  Drawer,
  OverlayCloseButton,
  ProductTile,
  StatusPill,
} from './ui';

const CHANNEL_ICONS: Record<Channel, ComponentType<{ size?: number }>> = {
  Online: Globe,
  'In store': Store,
  Market: MapPin,
  Wholesale: Truck,
};

const STATUS_NOTES: Record<Order['status'], string> = {
  Paid: 'Payment received in full. This order counts toward net revenue.',
  Pending: 'Payment is still open. This order counts toward revenue once it is paid.',
  Refunded: 'This order was refunded and is left out of net revenue.',
};

export function OrderDrawer({
  order,
  onClose,
  onMarkPaid,
  onRefund,
}: {
  order: Order;
  onClose: () => void;
  onMarkPaid: (id: string) => void;
  onRefund: (id: string) => void;
}) {
  const [confirmingRefund, setConfirmingRefund] = useState(false);
  const total = orderTotal(order);
  const units = orderUnits(order);
  const hasCost = order.lines.some((line) => (line.lots?.length ?? 0) > 0);
  const goodsCost = order.lines.reduce(
    (sum, line) =>
      sum +
      (line.lots?.reduce((inner, lot) => inner + lot.qty * lot.unitCost, 0) ?? 0),
    0,
  );
  const profit = total - goodsCost;
  const ChannelIcon = CHANNEL_ICONS[order.channel];
  const avatar = avatarColor(order.customer);

  useEffect(() => {
    setConfirmingRefund(false);
  }, [order.id]);

  const footerKey = confirmingRefund
    ? 'confirm'
    : order.status === 'Refunded'
      ? 'settled'
      : 'actions';

  return (
    <Drawer onClose={onClose} label={`Order ${order.number}`}>
      <div className="drawer-form">
        <div className="drawer-head order-head">
          <div>
            <div className="eyebrow">
              Sales ledger <span className="eyebrow-sep">/</span> Order
            </div>
            <h2>{order.number}</h2>
            <p>{dateTime(order.date)}</p>
          </div>
          <OverlayCloseButton onClick={onClose} />
        </div>

        <div className="drawer-body order-body">
          <div className="order-status-row">
            <StatusPill status={order.status} />
            <span>{STATUS_NOTES[order.status]}</span>
          </div>

          <div className="order-customer-card">
            <span
              className="avatar avatar-lg"
              style={{ backgroundColor: avatar.bg, color: avatar.fg }}
            >
              {initials(order.customer)}
            </span>
            <span className="order-customer-copy">
              <small>Customer</small>
              <strong>{order.customer}</strong>
              <span>
                <ChannelIcon size={14} />
                {order.channel} · {units} {units === 1 ? 'unit' : 'units'}
              </span>
            </span>
          </div>

          <section className="order-section" aria-label="Order items">
            <div className="order-section-head">
              <h3>Items</h3>
              <span>
                {order.lines.length} {order.lines.length === 1 ? 'line' : 'lines'}
              </span>
            </div>
            <div className="receipt-lines">
              {order.lines.map((line) => (
                <div className="receipt-line" key={`${order.id}-${line.productId}-${line.unitPrice}`}>
                  <ProductTile category={line.category} />
                  <span className="receipt-line-main">
                    <strong>{line.name}</strong>
                    <small>
                      {line.qty} × {money(line.unitPrice, true)}
                    </small>
                  </span>
                  <strong className="receipt-line-total">
                    {money(line.qty * line.unitPrice, true)}
                  </strong>
                </div>
              ))}
            </div>
          </section>

          <div className="order-totals">
            <div>
              <span>Subtotal</span>
              <span>{money(total, true)}</span>
            </div>
            <div>
              <span>Shipping &amp; tax</span>
              <span>Included</span>
            </div>
            {hasCost ? (
              <>
                <div>
                  <span>Cost of goods (FIFO)</span>
                  <span>{money(goodsCost, true)}</span>
                </div>
                <div>
                  <span>Gross profit</span>
                  <span>{money(profit, true)}</span>
                </div>
              </>
            ) : null}
            <div className="order-total-row">
              <span>Total</span>
              <strong>{money(total, true)}</strong>
            </div>
          </div>

          <p className="order-note">
            {order.status === 'Refunded'
              ? 'Items from refunds made in this workspace return to stock.'
              : 'Stock was reduced by these units when the sale was recorded.'}
          </p>
        </div>

        <div className="drawer-foot order-actions">
          <AnimatePresence mode="wait" initial={false}>
            {footerKey === 'confirm' ? (
              <motion.div
                key="confirm"
                className="refund-confirm"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
              >
                <p>
                  {order.status === 'Pending' ? (
                    <>
                      <strong>Cancel this {money(total, true)} order?</strong> The
                      items go back into stock and the order is marked as refunded.
                    </>
                  ) : (
                    <>
                      <strong>Refund {money(total, true)}?</strong> The items go
                      back into stock and this order leaves net revenue.
                    </>
                  )}
                </p>
                <div className="refund-confirm-actions">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => setConfirmingRefund(false)}
                  >
                    Keep order
                  </button>
                  <motion.button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => {
                      setConfirmingRefund(false);
                      onRefund(order.id);
                    }}
                    whileTap={{ scale: 0.96 }}
                  >
                    <RotateCcw size={16} />
                    Confirm refund
                  </motion.button>
                </div>
              </motion.div>
            ) : footerKey === 'settled' ? (
              <motion.div
                key="settled"
                className="order-settled"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
              >
                <span>
                  <Check size={16} />
                </span>
                Refund complete — nothing left to collect.
              </motion.div>
            ) : (
              <motion.div
                key="actions"
                className="order-action-row"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
              >
                {order.status === 'Pending' ? (
                  <motion.button
                    type="button"
                    className="btn btn-primary order-primary-action"
                    onClick={() => onMarkPaid(order.id)}
                    whileTap={{ scale: 0.97 }}
                  >
                    <Check size={17} />
                    Mark as paid
                  </motion.button>
                ) : null}
                <motion.button
                  type="button"
                  className={
                    order.status === 'Pending'
                      ? 'btn btn-ghost'
                      : 'btn btn-ghost order-primary-action'
                  }
                  onClick={() => setConfirmingRefund(true)}
                  whileTap={{ scale: 0.97 }}
                >
                  <RotateCcw size={16} />
                  {order.status === 'Pending' ? 'Cancel order' : 'Refund order'}
                </motion.button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </Drawer>
  );
}
