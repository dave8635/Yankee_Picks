import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useMutation, useQuery } from 'convex/react';
import { Check } from 'lucide-react';
import { api } from '../convex/_generated/api';
import type { BatchInput, Order, Product, SaleInput, ToastItem, View } from './types';
import { getStockState } from './types';
import { money, number } from './lib/format';
import { errorText } from './lib/errors';
import { LockScreen, LoadingScreen } from './components/AccessScreens';
import { Sidebar } from './components/Sidebar';
import { Topbar } from './components/Topbar';
import { ProductDrawer } from './components/ProductDrawer';
import { NewSaleModal } from './components/NewSaleModal';
import { OrderDrawer } from './components/OrderDrawer';
import { Overview } from './views/Overview';
import { Inventory } from './views/Inventory';
import { Sales } from './views/Sales';
import { Insights } from './views/Insights';

const VIEWS: View[] = ['overview', 'inventory', 'sales', 'insights'];
const ACCESS_KEY = 'yankee-picks.access.v1';
const NO_PRODUCTS: Product[] = [];
const NO_ORDERS: Order[] = [];

type ProductPanelState =
  | { mode: 'add' }
  | { mode: 'edit'; id: string }
  | null;

function readViewFromHash(): View {
  const hash = window.location.hash.replace('#', '') as View;
  return VIEWS.includes(hash) ? hash : 'overview';
}

function readStoredCode(): string | null {
  try {
    return window.localStorage.getItem(ACCESS_KEY);
  } catch {
    return null;
  }
}

function storeCode(code: string | null) {
  try {
    if (code === null) window.localStorage.removeItem(ACCESS_KEY);
    else window.localStorage.setItem(ACCESS_KEY, code);
  } catch {
    // Storage can be blocked in private mode. The code still works for this tab.
  }
}

export default function App() {
  const [code, setCode] = useState<string | null>(() => readStoredCode());
  const [lockNotice, setLockNotice] = useState<string | null>(null);
  const ensureData = useMutation(api.shop.ensureData);

  const unlock = useCallback(
    async (entered: string) => {
      await ensureData({ code: entered });
      storeCode(entered);
      setLockNotice(null);
      setCode(entered);
    },
    [ensureData],
  );

  const lock = useCallback((notice: string) => {
    storeCode(null);
    setLockNotice(notice);
    setCode(null);
  }, []);

  if (!code) {
    return <LockScreen onSubmit={unlock} notice={lockNotice} />;
  }

  return <Workspace code={code} onLock={lock} />;
}

function Workspace({
  code,
  onLock,
}: {
  code: string;
  onLock: (notice: string) => void;
}) {
  const state = useQuery(api.shop.getState, { code });
  const addProductMutation = useMutation(api.shop.addProduct);
  const updateProductMutation = useMutation(api.shop.updateProduct);
  const receiveStockMutation = useMutation(api.shop.receiveStock);
  const createSaleMutation = useMutation(api.shop.createSale);
  const markPaidMutation = useMutation(api.shop.markPaid);
  const refundOrderMutation = useMutation(api.shop.refundOrder);

  const [view, setView] = useState<View>(() => readViewFromHash());
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [productPanel, setProductPanel] = useState<ProductPanelState>(null);
  const [saleOpen, setSaleOpen] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastCounter = useRef(0);

  const products: Product[] = state && state.authorized ? state.products : NO_PRODUCTS;
  const orders: Order[] = state && state.authorized ? state.orders : NO_ORDERS;

  useEffect(() => {
    if (state && !state.authorized) {
      onLock('The access code changed. Enter the new code from your store manager.');
    }
  }, [state, onLock]);

  useEffect(() => {
    const sync = () => setView(readViewFromHash());
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  const pushToast = useCallback((message: string) => {
    toastCounter.current += 1;
    const id = Date.now() + toastCounter.current;
    setToasts((previous) => [...previous.slice(-2), { id, message }]);
    window.setTimeout(() => {
      setToasts((previous) => previous.filter((toast) => toast.id !== id));
    }, 3800);
  }, []);

  const navigate = useCallback((next: View) => {
    setSidebarOpen(false);
    setView((current) => {
      if (current !== next) {
        window.history.pushState({ view: next }, '', `#${next}`);
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
      return next;
    });
  }, []);

  const openProduct = useCallback(
    (id: string) => {
      if (!products.some((product) => product.id === id)) return;
      navigate('inventory');
      setProductPanel({ mode: 'edit', id });
    },
    [navigate, products],
  );

  const openOrder = useCallback(
    (id: string) => {
      if (!orders.some((order) => order.id === id)) return;
      navigate('sales');
      setOrderId(id);
    },
    [navigate, orders],
  );

  const saveProduct = async (product: Product, mode: 'add' | 'edit') => {
    const previous =
      mode === 'edit' ? products.find((item) => item.id === product.id) : undefined;
    const details = {
      name: product.name,
      sku: product.sku,
      category: product.category,
      price: product.price,
      cost: product.cost,
      reorderPoint: product.reorderPoint,
    };
    try {
      if (mode === 'add') {
        await addProductMutation({
          code,
          product: { ...details, stock: product.stock },
        });
      } else {
        await updateProductMutation({ code, id: product.id, product: details });
      }
    } catch (error) {
      pushToast(errorText(error, 'Could not save. Check your connection and try again.'));
      return;
    }
    setProductPanel(null);
    if (mode === 'add') {
      pushToast(
        product.stock > 0
          ? `${product.name} added to inventory with an opening batch of ${number(product.stock)} units.`
          : `${product.name} added to inventory.`,
      );
    } else if (previous) {
      pushToast(`Changes to ${product.name} saved.`);
    }
  };

  const receiveStock = async (batch: BatchInput) => {
    try {
      const result = await receiveStockMutation({ code, batch });
      pushToast(
        `${number(result.qty)} ${result.qty === 1 ? 'unit' : 'units'} received for ${result.name}. Stock is now ${number(result.stock)}.`,
      );
      return true;
    } catch (error) {
      pushToast(errorText(error, 'Could not add the batch. Check your connection and try again.'));
      return false;
    }
  };

  const createSale = async (input: SaleInput) => {
    try {
      const result = await createSaleMutation({ code, input });
      setSaleOpen(false);
      pushToast(`Sale ${result.number} recorded for ${money(result.total)}.`);
    } catch (error) {
      pushToast(errorText(error, 'Could not record the sale. Check your connection and try again.'));
    }
  };

  const markPaid = async (id: string) => {
    const order = orders.find((item) => item.id === id);
    if (!order || order.status !== 'Pending') return;
    try {
      const result = await markPaidMutation({ code, id });
      pushToast(`${result.number} marked as paid. ${money(result.total)} collected.`);
    } catch (error) {
      pushToast(errorText(error, 'Could not update the order. Check your connection and try again.'));
    }
  };

  const refundOrder = async (id: string) => {
    const order = orders.find((item) => item.id === id);
    if (!order || order.status === 'Refunded') return;
    try {
      const result = await refundOrderMutation({ code, id });
      pushToast(
        `${result.number} refunded. ${result.units} ${result.units === 1 ? 'unit' : 'units'} returned to stock.`,
      );
    } catch (error) {
      pushToast(errorText(error, 'Could not refund the order. Check your connection and try again.'));
    }
  };

  if (!state || !state.authorized) {
    return <LoadingScreen />;
  }

  const attentionCount = products.filter(
    (product) => getStockState(product) !== 'healthy',
  ).length;
  const healthyCount = products.length - attentionCount;
  const pendingCount = orders.filter((order) => order.status === 'Pending').length;
  const editingProduct =
    productPanel?.mode === 'edit'
      ? products.find((product) => product.id === productPanel.id)
      : undefined;
  const selectedOrder = orderId
    ? orders.find((order) => order.id === orderId)
    : undefined;

  return (
    <MotionConfig reducedMotion="user">
      <div className="app-shell">
        <Sidebar
          view={view}
          onNavigate={navigate}
          attentionCount={attentionCount}
          pendingCount={pendingCount}
          healthyCount={healthyCount}
          productCount={products.length}
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />

        <div className="main-shell">
          <Topbar
            view={view}
            products={products}
            orders={orders}
            onMenu={() => setSidebarOpen(true)}
            onOpenProduct={openProduct}
            onOpenOrder={openOrder}
          />

          <main className="main-content" id="main">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={view}
                className="view-frame"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{
                  duration: 0.34,
                  ease: [0.16, 1, 0.3, 1],
                }}
              >
                {view === 'overview' ? (
                  <Overview
                    products={products}
                    orders={orders}
                    onNewSale={() => setSaleOpen(true)}
                    onOpenProduct={openProduct}
                    onOpenOrder={openOrder}
                    onNavigate={navigate}
                  />
                ) : null}
                {view === 'inventory' ? (
                  <Inventory
                    products={products}
                    onAdd={() => setProductPanel({ mode: 'add' })}
                    onEdit={(id) => setProductPanel({ mode: 'edit', id })}
                  />
                ) : null}
                {view === 'sales' ? (
                  <Sales
                    orders={orders}
                    onNewSale={() => setSaleOpen(true)}
                    onOpenOrder={openOrder}
                  />
                ) : null}
                {view === 'insights' ? (
                  <Insights
                    products={products}
                    orders={orders}
                    onNewSale={() => setSaleOpen(true)}
                  />
                ) : null}
              </motion.div>
            </AnimatePresence>
          </main>

          <footer className="site-foot">
            <span>Yankee Picks Supply &amp; Sales Co.</span>
            <span>Counted by hand. Kept in order.</span>
          </footer>
        </div>

        <AnimatePresence>
          {productPanel && (productPanel.mode === 'add' || editingProduct) ? (
            <ProductDrawer
              key={productPanel.mode === 'edit' ? productPanel.id : 'new-product'}
              mode={productPanel.mode}
              product={editingProduct}
              products={products}
              onClose={() => setProductPanel(null)}
              onSave={saveProduct}
              onReceiveStock={receiveStock}
            />
          ) : null}
        </AnimatePresence>

        <AnimatePresence>
          {saleOpen ? (
            <NewSaleModal
              key="new-sale"
              products={products}
              onClose={() => setSaleOpen(false)}
              onCreate={createSale}
            />
          ) : null}
        </AnimatePresence>

        <AnimatePresence>
          {selectedOrder ? (
            <OrderDrawer
              key={selectedOrder.id}
              order={selectedOrder}
              onClose={() => setOrderId(null)}
              onMarkPaid={markPaid}
              onRefund={refundOrder}
            />
          ) : null}
        </AnimatePresence>

        <div className="toast-stack" aria-live="polite">
          <AnimatePresence initial={false}>
            {toasts.map((toast) => (
              <motion.div
                key={toast.id}
                className="toast"
                layout
                initial={{ opacity: 0, y: 18, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: 24, scale: 0.95 }}
                transition={{ type: 'spring', stiffness: 480, damping: 34 }}
              >
                <span className="toast-check">
                  <Check size={13} strokeWidth={3} />
                </span>
                {toast.message}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

      </div>
    </MotionConfig>
  );
}
