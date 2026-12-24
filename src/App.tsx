import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { Check } from 'lucide-react';
import type {
  Order,
  OrderLine,
  Product,
  SaleInput,
  ToastItem,
  View,
} from './types';
import { getStockState } from './types';
import { createSeedOrders, seedProducts } from './data/seed';
import { orderTotal, orderUnits } from './lib/analytics';
import { money, number, uid } from './lib/format';
import { usePersistentState } from './lib/usePersistentState';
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

type ProductPanelState =
  | { mode: 'add' }
  | { mode: 'edit'; id: string }
  | null;

function readViewFromHash(): View {
  const hash = window.location.hash.replace('#', '') as View;
  return VIEWS.includes(hash) ? hash : 'overview';
}

export default function App() {
  const [products, setProducts] = usePersistentState<Product[]>(
    'yankee-picks.products.v1',
    seedProducts,
  );
  const [orders, setOrders] = usePersistentState<Order[]>(
    'yankee-picks.orders.v1',
    createSeedOrders,
  );
  const [view, setView] = useState<View>(() => readViewFromHash());
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [productPanel, setProductPanel] = useState<ProductPanelState>(null);
  const [saleOpen, setSaleOpen] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastCounter = useRef(0);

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

  const saveProduct = (product: Product, mode: 'add' | 'edit') => {
    const previous =
      mode === 'edit' ? products.find((item) => item.id === product.id) : undefined;
    setProducts((current) =>
      mode === 'add'
        ? [product, ...current]
        : current.map((item) => (item.id === product.id ? product : item)),
    );
    setProductPanel(null);
    if (mode === 'add') {
      pushToast(`${product.name} added to inventory.`);
    } else if (previous && previous.stock !== product.stock) {
      pushToast(`${product.name} saved. Stock is now ${number(product.stock)} units.`);
    } else {
      pushToast(`Changes to ${product.name} saved.`);
    }
  };

  const createSale = (input: SaleInput) => {
    const lines: OrderLine[] = [];
    for (const selection of input.lines) {
      const product = products.find((item) => item.id === selection.productId);
      if (!product) continue;
      lines.push({
        productId: product.id,
        name: product.name,
        sku: product.sku,
        category: product.category,
        qty: selection.qty,
        unitPrice: product.price,
      });
    }
    if (lines.length === 0) return;

    const highest = orders.reduce((max, order) => {
      const value = Number(order.number.replace(/\D/g, ''));
      return Number.isFinite(value) ? Math.max(max, value) : max;
    }, 1000);
    const order: Order = {
      id: uid(),
      number: `YP-${highest + 1}`,
      customer: input.customer,
      channel: input.channel,
      status: input.status,
      date: new Date().toISOString(),
      lines,
    };

    setOrders((current) => [order, ...current]);
    setProducts((current) =>
      current.map((product) => {
        const match = input.lines.find((line) => line.productId === product.id);
        return match
          ? { ...product, stock: Math.max(0, product.stock - match.qty) }
          : product;
      }),
    );
    setSaleOpen(false);
    pushToast(`Sale ${order.number} recorded for ${money(orderTotal(order))}.`);
  };

  const markPaid = (id: string) => {
    const order = orders.find((item) => item.id === id);
    if (!order || order.status !== 'Pending') return;
    setOrders((current) =>
      current.map((item) =>
        item.id === id ? { ...item, status: 'Paid' } : item,
      ),
    );
    pushToast(`${order.number} marked as paid. ${money(orderTotal(order))} collected.`);
  };

  const refundOrder = (id: string) => {
    const order = orders.find((item) => item.id === id);
    if (!order || order.status === 'Refunded') return;
    setOrders((current) =>
      current.map((item) =>
        item.id === id ? { ...item, status: 'Refunded' } : item,
      ),
    );
    setProducts((current) =>
      current.map((product) => {
        const line = order.lines.find((item) => item.productId === product.id);
        return line ? { ...product, stock: product.stock + line.qty } : product;
      }),
    );
    const units = orderUnits(order);
    pushToast(
      `${order.number} refunded. ${units} ${units === 1 ? 'unit' : 'units'} returned to stock.`,
    );
  };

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
