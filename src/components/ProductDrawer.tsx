import { useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import { Check, Minus, PackagePlus, Plus, Sparkles } from 'lucide-react';
import type { BatchInput, Category, Product } from '../types';
import { CATEGORIES } from '../data/seed';
import { money, number, uid } from '../lib/format';
import { Drawer, OverlayCloseButton } from './ui';

type FieldName = 'name' | 'sku' | 'price' | 'cost' | 'stock' | 'reorderPoint';
type Errors = Partial<Record<FieldName, string>>;

const SKU_PREFIX: Record<Category, string> = {
  Apparel: 'APP',
  Drinkware: 'DRK',
  Carry: 'CAR',
  Home: 'HOM',
  Outdoor: 'OUT',
  Stationery: 'STA',
};

function todayInput() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

function batchDateLabel(ms: number) {
  return new Date(ms).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function suggestedSku(
  category: Category,
  products: Product[],
  currentId?: string,
) {
  let highest = 0;
  for (const product of products) {
    const match = product.sku.match(/(\d+)\s*$/);
    if (match) highest = Math.max(highest, Number(match[1]));
  }
  let next = highest + 1;
  let candidate = `YP-${SKU_PREFIX[category]}-${String(next).padStart(2, '0')}`;
  while (
    products.some(
      (product) =>
        product.id !== currentId &&
        product.sku.toLowerCase() === candidate.toLowerCase(),
    )
  ) {
    next += 1;
    candidate = `YP-${SKU_PREFIX[category]}-${String(next).padStart(2, '0')}`;
  }
  return candidate;
}

export function ProductDrawer({
  mode,
  product,
  products,
  onClose,
  onSave,
  onReceiveStock,
}: {
  mode: 'add' | 'edit';
  product?: Product;
  products: Product[];
  onClose: () => void;
  onSave: (product: Product, mode: 'add' | 'edit') => void;
  onReceiveStock: (batch: BatchInput) => Promise<boolean>;
}) {
  const [name, setName] = useState(product?.name ?? '');
  const [sku, setSku] = useState(product?.sku ?? '');
  const [skuTouched, setSkuTouched] = useState(Boolean(product));
  const [category, setCategory] = useState<Category>(product?.category ?? 'Apparel');
  const [price, setPrice] = useState(product ? String(product.price) : '');
  const [cost, setCost] = useState(product ? String(product.cost) : '');
  const [stock, setStock] = useState(product ? String(product.stock) : '0');
  const [reorderPoint, setReorderPoint] = useState(
    product ? String(product.reorderPoint) : '10',
  );
  const [errors, setErrors] = useState<Errors>({});
  const [batchQty, setBatchQty] = useState('');
  const [batchCost, setBatchCost] = useState(product ? String(product.cost) : '');
  const [batchDate, setBatchDate] = useState(todayInput);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [savingBatch, setSavingBatch] = useState(false);

  const priceNumber = Number(price);
  const costNumber = Number(cost);
  const stockNumber = Number(stock);
  const validPrice = price.trim() !== '' && Number.isFinite(priceNumber) && priceNumber > 0;
  const validCost = cost.trim() !== '' && Number.isFinite(costNumber) && costNumber >= 0;
  const margin =
    validPrice && validCost && priceNumber > 0
      ? ((priceNumber - costNumber) / priceNumber) * 100
      : null;
  const onHand = mode === 'add' ? stockNumber : (product?.stock ?? 0);
  const stockValue =
    validPrice && Number.isFinite(onHand) && onHand > 0
      ? priceNumber * onHand
      : 0;
  const batches = product?.batches ?? [];
  const batchUnits = batches.reduce((sum, batch) => sum + batch.qty, 0);
  const averageBatchCost =
    batchUnits > 0
      ? batches.reduce((sum, batch) => sum + batch.qty * batch.unitCost, 0) /
        batchUnits
      : null;

  const clearError = (field: FieldName) => {
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  };

  const changeStock = (delta: number) => {
    const current = Number.isFinite(Number(stock)) ? Number(stock) : 0;
    setStock(String(Math.max(0, Math.round(current + delta))));
    clearError('stock');
  };

  const handleReceive = async () => {
    if (!product) return;
    const qtyNumber = Number(batchQty);
    const costValue = Number(batchCost);
    const receivedAt = new Date(`${batchDate}T12:00:00`).getTime();
    let message = '';
    if (batchQty.trim() === '' || !Number.isInteger(qtyNumber) || qtyNumber < 1) {
      message = 'Enter a whole quantity of one or more.';
    } else if (batchCost.trim() === '' || !Number.isFinite(costValue) || costValue < 0) {
      message = 'Enter a unit cost of zero or more.';
    } else if (!batchDate || !Number.isFinite(receivedAt)) {
      message = 'Enter a valid date.';
    }
    if (message) {
      setBatchError(message);
      return;
    }
    setBatchError(null);
    setSavingBatch(true);
    const ok = await onReceiveStock({
      productId: product.id,
      qty: qtyNumber,
      unitCost: Math.round(costValue * 100) / 100,
      receivedAt,
    });
    setSavingBatch(false);
    if (ok) setBatchQty('');
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const nextErrors: Errors = {};
    const cleanName = name.trim();
    const cleanSku = sku.trim().toUpperCase();
    const finalSku = cleanSku || suggestedSku(category, products, product?.id);

    if (!cleanName) nextErrors.name = 'Give this product a name.';
    if (cleanSku) {
      const clash = products.some(
        (item) =>
          item.id !== product?.id &&
          item.sku.toLowerCase() === cleanSku.toLowerCase(),
      );
      if (clash) nextErrors.sku = 'That SKU is already in use.';
    } else if (
      products.some(
        (item) =>
          item.id !== product?.id &&
          item.sku.toLowerCase() === finalSku.toLowerCase(),
      )
    ) {
      nextErrors.sku = 'That SKU is already in use.';
    }

    if (price.trim() === '' || !Number.isFinite(priceNumber) || priceNumber <= 0) {
      nextErrors.price = 'Enter a price above zero.';
    }
    if (cost.trim() === '' || !Number.isFinite(costNumber) || costNumber < 0) {
      nextErrors.cost = 'Enter a cost of zero or more.';
    }
    if (
      mode === 'add' &&
      (stock.trim() === '' ||
        !Number.isInteger(stockNumber) ||
        stockNumber < 0)
    ) {
      nextErrors.stock = 'Use a whole number of zero or more.';
    }
    const reorderNumber = Number(reorderPoint);
    if (
      reorderPoint.trim() === '' ||
      !Number.isInteger(reorderNumber) ||
      reorderNumber < 0
    ) {
      nextErrors.reorderPoint = 'Use a whole number of zero or more.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onSave(
      {
        id: product?.id ?? uid(),
        name: cleanName,
        sku: finalSku,
        category,
        price: Math.round(priceNumber * 100) / 100,
        cost: Math.round(costNumber * 100) / 100,
        stock: mode === 'add' ? stockNumber : (product?.stock ?? 0),
        reorderPoint: reorderNumber,
        batches: product?.batches ?? [],
      },
      mode,
    );
  };

  return (
    <Drawer
      onClose={onClose}
      label={mode === 'add' ? 'Add a product' : `Edit ${product?.name ?? 'product'}`}
    >
      <form className="drawer-form" onSubmit={handleSubmit} noValidate>
        <div className="drawer-head">
          <div>
            <div className="eyebrow">
              Inventory <span className="eyebrow-sep">/</span>{' '}
              {mode === 'add' ? 'New product' : 'Edit product'}
            </div>
            <h2>{mode === 'add' ? 'Add a product' : 'Edit product'}</h2>
            <p>
              {mode === 'add'
                ? 'A few details and it joins the ledger.'
                : 'Update details, pricing or receive a new stock batch.'}
            </p>
          </div>
          <OverlayCloseButton onClick={onClose} />
        </div>

        <div className="drawer-body">
          <div className={errors.name ? 'field has-error' : 'field'}>
            <label htmlFor="product-name">Product name</label>
            <input
              id="product-name"
              type="text"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                clearError('name');
              }}
              placeholder="e.g. Harbor Canvas Tote"
              autoFocus={mode === 'add'}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'product-name-error' : undefined}
            />
            {errors.name ? (
              <motion.span
                id="product-name-error"
                className="field-error"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
              >
                {errors.name}
              </motion.span>
            ) : null}
          </div>

          <div className="form-grid-2">
            <div className={errors.sku ? 'field has-error' : 'field'}>
              <label htmlFor="product-sku">SKU</label>
              <div className="input-combo">
                <input
                  id="product-sku"
                  type="text"
                  value={sku}
                  onChange={(event) => {
                    setSku(event.target.value.toUpperCase());
                    setSkuTouched(true);
                    clearError('sku');
                  }}
                  placeholder="Auto-generate"
                  aria-invalid={Boolean(errors.sku)}
                  aria-describedby={errors.sku ? 'product-sku-error' : undefined}
                />
                <button
                  type="button"
                  className="input-combo-btn"
                  onClick={() => {
                    setSku(suggestedSku(category, products, product?.id));
                    setSkuTouched(true);
                    clearError('sku');
                  }}
                  title="Generate a SKU from the category"
                >
                  <Sparkles size={14} />
                  Auto
                </button>
              </div>
              {errors.sku ? (
                <motion.span
                  id="product-sku-error"
                  className="field-error"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  {errors.sku}
                </motion.span>
              ) : (
                <span className="field-hint">
                  {skuTouched && sku
                    ? 'Must be unique across the catalog.'
                    : 'Leave blank to generate one.'}
                </span>
              )}
            </div>

            <div className="field">
              <label htmlFor="product-category">Category</label>
              <div className="select-wrap">
                <select
                  id="product-category"
                  value={category}
                  onChange={(event) => setCategory(event.target.value as Category)}
                >
                  {CATEGORIES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
                <span className="select-chevron" aria-hidden="true">
                  ▾
                </span>
              </div>
            </div>
          </div>

          <div className="form-grid-2">
            <div className={errors.price ? 'field has-error' : 'field'}>
              <label htmlFor="product-price">Retail price</label>
              <div className="money-input">
                <span aria-hidden="true">$</span>
                <input
                  id="product-price"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  value={price}
                  onChange={(event) => {
                    setPrice(event.target.value);
                    clearError('price');
                  }}
                  placeholder="0.00"
                  aria-invalid={Boolean(errors.price)}
                  aria-describedby={errors.price ? 'product-price-error' : undefined}
                />
              </div>
              {errors.price ? (
                <motion.span
                  id="product-price-error"
                  className="field-error"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  {errors.price}
                </motion.span>
              ) : null}
            </div>

            <div className={errors.cost ? 'field has-error' : 'field'}>
              <label htmlFor="product-cost">
                {mode === 'add' ? 'Unit cost' : 'Default unit cost'}
              </label>
              <div className="money-input">
                <span aria-hidden="true">$</span>
                <input
                  id="product-cost"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  value={cost}
                  onChange={(event) => {
                    setCost(event.target.value);
                    clearError('cost');
                  }}
                  placeholder="0.00"
                  aria-invalid={Boolean(errors.cost)}
                  aria-describedby={errors.cost ? 'product-cost-error' : undefined}
                />
              </div>
              {errors.cost ? (
                <motion.span
                  id="product-cost-error"
                  className="field-error"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  {errors.cost}
                </motion.span>
              ) : (
                <span className="field-hint">
                  {mode === 'add'
                    ? margin !== null
                      ? `${margin.toFixed(0)}% margin at this price`
                      : 'What one unit costs you.'
                    : 'Suggest this cost when you receive a new batch.'}
                </span>
              )}
            </div>
          </div>

          {mode === 'add' ? (
            <div className="stock-edit-block">
              <div className="stock-edit-main">
                <div className={errors.stock ? 'field has-error' : 'field'}>
                  <label htmlFor="product-stock">Opening stock</label>
                  <input
                    id="product-stock"
                    type="number"
                    inputMode="numeric"
                    min="0"
                    step="1"
                    value={stock}
                    onChange={(event) => {
                      setStock(event.target.value);
                      clearError('stock');
                    }}
                    aria-invalid={Boolean(errors.stock)}
                    aria-describedby={errors.stock ? 'product-stock-error' : undefined}
                  />
                  {errors.stock ? (
                    <motion.span
                      id="product-stock-error"
                      className="field-error"
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                    >
                      {errors.stock}
                    </motion.span>
                  ) : null}
                </div>
                <div className="stock-quick" aria-label="Quick stock adjustments">
                  <span>Quick add</span>
                  <div>
                    <button
                      type="button"
                      className="chip-btn"
                      onClick={() => changeStock(10)}
                    >
                      <Plus size={13} />
                      10
                    </button>
                    <button
                      type="button"
                      className="chip-btn"
                      onClick={() => changeStock(25)}
                    >
                      <Plus size={13} />
                      25
                    </button>
                    <button
                      type="button"
                      className="chip-btn"
                      onClick={() => changeStock(-1)}
                      aria-label="Remove one unit"
                    >
                      <Minus size={13} />
                      1
                    </button>
                  </div>
                </div>
              </div>
              <p className="field-hint stock-edit-hint">
                This first delivery becomes the opening batch. Add more batches
                later when you receive new stock.
              </p>
            </div>
          ) : (
            <section className="batch-panel" aria-label="Stock batches">
              <div className="batch-panel-head">
                <div>
                  <h3>Stock batches</h3>
                  <p>
                    Oldest batch sells first. Each delivery keeps its own cost.
                  </p>
                </div>
                <span className="batch-on-hand">
                  <strong>{number(product?.stock ?? 0)}</strong>
                  <small>{product?.stock === 1 ? 'unit on hand' : 'units on hand'}</small>
                </span>
              </div>

              {batches.length > 0 ? (
                <div className="batch-list">
                  {batches.map((batch, index) => (
                    <motion.div
                      key={batch.id}
                      className="batch-row"
                      layout
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                    >
                      <span className="batch-order">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span className="batch-main">
                        <strong>
                          {number(batch.qty)} {batch.qty === 1 ? 'unit' : 'units'} left
                        </strong>
                        <small>
                          Received {batchDateLabel(batch.receivedAt)} ·{' '}
                          {money(batch.unitCost, true)} each
                        </small>
                      </span>
                      {index === 0 ? <span className="batch-tag">Sells first</span> : null}
                    </motion.div>
                  ))}
                </div>
              ) : (
                <p className="batch-empty">
                  No units on hand. Receive a batch to add stock.
                </p>
              )}

              <div className="batch-receive">
                <div className="batch-receive-head">
                  <strong>Receive a new batch</strong>
                  <span>Add stock with the cost you paid for this delivery.</span>
                </div>
                <div className="batch-form-grid">
                  <div className="field">
                    <label htmlFor="batch-qty">Quantity</label>
                    <input
                      id="batch-qty"
                      type="number"
                      inputMode="numeric"
                      min="1"
                      step="1"
                      value={batchQty}
                      onChange={(event) => {
                        setBatchQty(event.target.value);
                        setBatchError(null);
                      }}
                      placeholder="e.g. 12"
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="batch-cost">Unit cost</label>
                    <div className="money-input">
                      <span aria-hidden="true">$</span>
                      <input
                        id="batch-cost"
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="0.01"
                        value={batchCost}
                        onChange={(event) => {
                          setBatchCost(event.target.value);
                          setBatchError(null);
                        }}
                        placeholder="0.00"
                      />
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="batch-date">Received</label>
                    <input
                      id="batch-date"
                      type="date"
                      value={batchDate}
                      onChange={(event) => {
                        setBatchDate(event.target.value);
                        setBatchError(null);
                      }}
                    />
                  </div>
                </div>
                {batchError ? (
                  <motion.p
                    className="field-error batch-error"
                    role="alert"
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    {batchError}
                  </motion.p>
                ) : null}
                <motion.button
                  type="button"
                  className="btn btn-dark btn-sm batch-add-btn"
                  onClick={handleReceive}
                  disabled={savingBatch}
                  whileTap={{ scale: 0.97 }}
                >
                  <PackagePlus size={15} />
                  {savingBatch ? 'Adding batch…' : 'Add batch to stock'}
                </motion.button>
              </div>
            </section>
          )}

          <div className={errors.reorderPoint ? 'field has-error' : 'field'}>
            <label htmlFor="product-reorder">Reorder point</label>
            <input
              id="product-reorder"
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              value={reorderPoint}
              onChange={(event) => {
                setReorderPoint(event.target.value);
                clearError('reorderPoint');
              }}
              aria-invalid={Boolean(errors.reorderPoint)}
              aria-describedby={
                errors.reorderPoint ? 'product-reorder-error' : 'product-reorder-hint'
              }
            />
            {errors.reorderPoint ? (
              <motion.span
                id="product-reorder-error"
                className="field-error"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
              >
                {errors.reorderPoint}
              </motion.span>
            ) : (
              <span id="product-reorder-hint" className="field-hint">
                You will see this product on the watchlist when stock falls to
                this number or below.
              </span>
            )}
          </div>

          <div className="form-preview">
            <span>
              <small>Stock value at retail</small>
              <strong>{money(stockValue)}</strong>
            </span>
            <i />
            {mode === 'add' ? (
              <span>
                <small>Margin per unit</small>
                <strong>{margin !== null ? `${margin.toFixed(0)}%` : '—'}</strong>
              </span>
            ) : (
              <span>
                <small>Avg cost on hand</small>
                <strong>
                  {averageBatchCost !== null ? money(averageBatchCost, true) : '—'}
                </strong>
              </span>
            )}
          </div>
        </div>

        <div className="drawer-foot">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <motion.button
            type="submit"
            className="btn btn-primary"
            whileTap={{ scale: 0.96 }}
          >
            {mode === 'add' ? <Plus size={17} /> : <Check size={17} />}
            {mode === 'add' ? 'Add to inventory' : 'Save changes'}
          </motion.button>
        </div>
      </form>
    </Drawer>
  );
}
