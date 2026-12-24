import {
  useEffect,
  useMemo,
  useState,
  type ComponentType,
  type FormEvent,
} from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  ChevronDown,
  Clock3,
  Globe,
  MapPin,
  Minus,
  Plus,
  Store,
  TriangleAlert,
  Truck,
  X,
} from 'lucide-react';
import type { Channel, Product, SaleInput } from '../types';
import { cx, money, uid } from '../lib/format';
import { AnimatedNumber, Modal, OverlayCloseButton, ProductTile } from './ui';

const CHANNELS: {
  value: Channel;
  icon: ComponentType<{ size?: number }>;
}[] = [
  { value: 'In store', icon: Store },
  { value: 'Online', icon: Globe },
  { value: 'Market', icon: MapPin },
  { value: 'Wholesale', icon: Truck },
];

interface SaleLine {
  key: string;
  productId: string;
  qty: number;
}

export function NewSaleModal({
  products,
  onClose,
  onCreate,
}: {
  products: Product[];
  onClose: () => void;
  onCreate: (input: SaleInput) => void;
}) {
  const [customer, setCustomer] = useState('');
  const [channel, setChannel] = useState<Channel>('In store');
  const [status, setStatus] = useState<'Paid' | 'Pending'>('Paid');
  const [lines, setLines] = useState<SaleLine[]>([
    { key: uid(), productId: '', qty: 1 },
  ]);
  const [errors, setErrors] = useState<{ customer?: string; lines?: string }>({});
  const [openPicker, setOpenPicker] = useState<string | null>(null);

  useEffect(() => {
    if (!openPicker) return;
    // Wait for the list to open, then bring it into view above the footer.
    const timer = window.setTimeout(() => {
      document
        .querySelector('.line-picker')
        ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, 260);
    return () => window.clearTimeout(timer);
  }, [openPicker]);

  const productMap = useMemo(
    () => new Map(products.map((product) => [product.id, product])),
    [products],
  );
  const availableProducts = useMemo(
    () => products.filter((product) => product.stock > 0),
    [products],
  );
  const selectedIds = new Set(
    lines.map((line) => line.productId).filter(Boolean),
  );

  const subtotal = lines.reduce((sum, line) => {
    const product = productMap.get(line.productId);
    return product ? sum + product.price * line.qty : sum;
  }, 0);

  const clearError = (field: 'customer' | 'lines') => {
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  };

  const updateLine = (key: string, patch: Partial<SaleLine>) => {
    setLines((previous) =>
      previous.map((line) => (line.key === key ? { ...line, ...patch } : line)),
    );
    clearError('lines');
  };

  const changeQty = (line: SaleLine, nextQty: number) => {
    const product = productMap.get(line.productId);
    const ceiling = product?.stock ?? 1;
    const safe = Math.max(1, Math.min(ceiling, Math.round(nextQty || 1)));
    updateLine(line.key, { qty: safe });
  };

  const addLine = () => {
    if (lines.length >= availableProducts.length) return;
    const key = uid();
    setLines((previous) => [...previous, { key, productId: '', qty: 1 }]);
    setOpenPicker(key);
    clearError('lines');
  };

  const removeLine = (key: string) => {
    setLines((previous) =>
      previous.length === 1 ? previous : previous.filter((line) => line.key !== key),
    );
    setOpenPicker((current) => (current === key ? null : current));
    clearError('lines');
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const nextErrors: { customer?: string; lines?: string } = {};
    const cleanCustomer = customer.trim();

    if (!cleanCustomer) nextErrors.customer = 'Add a customer name for this sale.';

    if (lines.length === 0 || lines.some((line) => !line.productId)) {
      nextErrors.lines = 'Choose a product for every line, or remove the empty line.';
    } else {
      for (const line of lines) {
        const product = productMap.get(line.productId);
        if (!product) {
          nextErrors.lines = 'One of these products is no longer available.';
          break;
        }
        if (line.qty < 1 || line.qty > product.stock) {
          nextErrors.lines =
            product.stock > 0
              ? `${product.name} only has ${product.stock} in stock.`
              : `${product.name} is out of stock.`;
          break;
        }
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onCreate({
      customer: cleanCustomer,
      channel,
      status,
      lines: lines.map((line) => ({ productId: line.productId, qty: line.qty })),
    });
  };

  const nothingInStock = availableProducts.length === 0;
  const canAddLine =
    !nothingInStock && lines.length < availableProducts.length;

  return (
    <Modal onClose={onClose} label="Record a new sale" wide>
      <form className="modal-form" onSubmit={handleSubmit} noValidate>
        <div className="modal-head">
          <div>
            <div className="eyebrow">
              Sales ledger <span className="eyebrow-sep">/</span> New order
            </div>
            <h2>Record a sale</h2>
            <p>Stock leaves the shelf the moment you save.</p>
          </div>
          <OverlayCloseButton onClick={onClose} />
        </div>

        <div className="modal-body">
          {nothingInStock ? (
            <div className="form-notice" role="alert">
              <TriangleAlert size={18} />
              <div>
                <strong>Everything is out of stock.</strong>
                <p>
                  Add units to a product in Inventory before you record a sale.
                </p>
              </div>
            </div>
          ) : null}

          <div className={errors.customer ? 'field has-error' : 'field'}>
            <label htmlFor="sale-customer">Customer</label>
            <input
              id="sale-customer"
              type="text"
              value={customer}
              onChange={(event) => {
                setCustomer(event.target.value);
                clearError('customer');
              }}
              placeholder="e.g. Maya Thompson"
              autoComplete="off"
              autoFocus
              aria-invalid={Boolean(errors.customer)}
              aria-describedby={errors.customer ? 'sale-customer-error' : undefined}
            />
            {errors.customer ? (
              <motion.span
                id="sale-customer-error"
                className="field-error"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
              >
                {errors.customer}
              </motion.span>
            ) : null}
          </div>

          <div className="form-grid-2 sale-grid">
            <fieldset className="choice-field">
              <legend>Sales channel</legend>
              <div className="choice-grid" role="radiogroup" aria-label="Sales channel">
                {CHANNELS.map((option) => {
                  const Icon = option.icon;
                  const active = channel === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={cx('choice-btn', active && 'active')}
                      onClick={() => setChannel(option.value)}
                    >
                      <Icon size={16} />
                      {option.value}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="choice-field">
              <legend>Payment</legend>
              <div
                className="choice-grid choice-grid-2"
                role="radiogroup"
                aria-label="Payment status"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={status === 'Paid'}
                  className={cx('choice-btn', status === 'Paid' && 'active')}
                  onClick={() => setStatus('Paid')}
                >
                  <Check size={16} />
                  Paid now
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={status === 'Pending'}
                  className={cx('choice-btn', status === 'Pending' && 'active')}
                  onClick={() => setStatus('Pending')}
                >
                  <Clock3 size={16} />
                  Pay later
                </button>
              </div>
            </fieldset>
          </div>

          <div className="sale-items">
            <div className="sale-items-head">
              <div>
                <h3>Items</h3>
                <p>Pick products and set a quantity up to the stock on hand.</p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={addLine}
                disabled={!canAddLine}
              >
                <Plus size={15} />
                Add item
              </button>
            </div>

            <div className="line-head" aria-hidden="true">
              <span>Product</span>
              <span>Qty</span>
              <span>Line total</span>
              <span />
            </div>

            <div className="line-list">
              <AnimatePresence initial={false}>
                {lines.map((line, index) => {
                  const product = productMap.get(line.productId);
                  const lineTotal = product ? product.price * line.qty : 0;
                  const pickerOpen = openPicker === line.key;
                  return (
                    <motion.div
                      key={line.key}
                      className="line-row"
                      initial={{ opacity: 0, height: 0, y: -6 }}
                      animate={{ opacity: 1, height: 'auto', y: 0 }}
                      exit={{ opacity: 0, height: 0, y: -6 }}
                      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                    >
                      <div className="line-inner">
                        <div className="line-product">
                          <button
                            type="button"
                            className={cx(
                              'line-product-btn',
                              pickerOpen && 'is-open',
                              !product && 'is-empty',
                            )}
                            onClick={() =>
                              setOpenPicker(pickerOpen ? null : line.key)
                            }
                            aria-haspopup="listbox"
                            aria-expanded={pickerOpen}
                            aria-label={
                              product
                                ? `Product for line ${index + 1}: ${product.name}. Change product.`
                                : `Choose product for line ${index + 1}`
                            }
                            disabled={nothingInStock}
                          >
                            <span className="line-product-value">
                              {product
                                ? product.name
                                : nothingInStock
                                  ? 'No products in stock'
                                  : 'Choose a product…'}
                            </span>
                            {product ? (
                              <small>{product.stock} in stock</small>
                            ) : null}
                            <ChevronDown size={15} aria-hidden="true" />
                          </button>
                        </div>

                        <div className="qty-stepper">
                          <button
                            type="button"
                            onClick={() => changeQty(line, line.qty - 1)}
                            disabled={!product || line.qty <= 1}
                            aria-label={`Decrease quantity for line ${index + 1}`}
                          >
                            <Minus size={14} />
                          </button>
                          <input
                            type="number"
                            inputMode="numeric"
                            min="1"
                            max={product?.stock ?? 1}
                            value={line.qty}
                            onChange={(event) =>
                              changeQty(line, Number(event.target.value))
                            }
                            disabled={!product}
                            aria-label={`Quantity for line ${index + 1}`}
                          />
                          <button
                            type="button"
                            onClick={() => changeQty(line, line.qty + 1)}
                            disabled={!product || line.qty >= product.stock}
                            aria-label={`Increase quantity for line ${index + 1}`}
                          >
                            <Plus size={14} />
                          </button>
                        </div>

                        <span className={cx('line-total', !product && 'is-empty')}>
                          {product ? money(lineTotal, true) : '—'}
                        </span>

                        <button
                          type="button"
                          className="line-remove"
                          onClick={() => removeLine(line.key)}
                          disabled={lines.length === 1}
                          aria-label={`Remove line ${index + 1}`}
                        >
                          <X size={16} />
                        </button>
                      </div>

                      <AnimatePresence initial={false}>
                        {pickerOpen ? (
                          <motion.div
                            className="line-picker"
                            role="listbox"
                            aria-label={`Products for line ${index + 1}`}
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                          >
                            <div className="line-picker-inner">
                              {products.map((item) => {
                                const soldOut = item.stock <= 0;
                                const alreadyPicked =
                                  selectedIds.has(item.id) && item.id !== line.productId;
                                const selected = item.id === line.productId;
                                return (
                                  <button
                                    key={item.id}
                                    type="button"
                                    role="option"
                                    aria-selected={selected}
                                    className={cx(
                                      'line-picker-item',
                                      selected && 'is-selected',
                                    )}
                                    disabled={soldOut || alreadyPicked}
                                    onClick={() => {
                                      updateLine(line.key, {
                                        productId: item.id,
                                        qty: 1,
                                      });
                                      setOpenPicker(null);
                                    }}
                                  >
                                    <ProductTile category={item.category} size="sm" />
                                    <span className="line-picker-copy">
                                      <strong>{item.name}</strong>
                                      <small>
                                        {item.sku} ·{' '}
                                        {soldOut
                                          ? 'Out of stock'
                                          : alreadyPicked
                                            ? 'Already on this sale'
                                            : `${item.stock} in stock`}
                                      </small>
                                    </span>
                                    <span className="line-picker-price">
                                      {money(item.price, true)}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </motion.div>
                        ) : null}
                      </AnimatePresence>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>

            {errors.lines ? (
              <motion.p
                className="field-error sale-lines-error"
                role="alert"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
              >
                {errors.lines}
              </motion.p>
            ) : null}
          </div>
        </div>

        <div className="sale-foot">
          <div className="sale-total">
            <small>Total due</small>
            <strong>
              <AnimatedNumber
                value={subtotal}
                format={(value) => money(value, true)}
                duration={0.35}
              />
            </strong>
          </div>
          <div className="sale-foot-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <motion.button
              type="submit"
              className="btn btn-primary"
              disabled={nothingInStock}
              whileTap={{ scale: 0.96 }}
            >
              <Check size={17} />
              Record {status === 'Paid' ? 'paid sale' : 'sale'}
            </motion.button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
