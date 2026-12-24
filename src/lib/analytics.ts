import type { Category, Channel, Order, Product } from '../types';

export type RangeKey = 7 | 30 | 90;

export interface SeriesBucket {
  label: string;
  fullLabel: string;
  value: number;
}

export const startOfDay = (date: Date) => {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
};

export const addDays = (date: Date, amount: number) => {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + amount);
  return copy;
};

export const orderTotal = (order: Order) =>
  order.lines.reduce((sum, line) => sum + line.qty * line.unitPrice, 0);

export const orderUnits = (order: Order) =>
  order.lines.reduce((sum, line) => sum + line.qty, 0);

export const paidOrders = (orders: Order[]) =>
  orders.filter((order) => order.status === 'Paid');

export function revenueBetween(orders: Order[], start: Date, end: Date) {
  const from = start.getTime();
  const to = end.getTime();
  return paidOrders(orders).reduce((sum, order) => {
    const time = new Date(order.date).getTime();
    if (time >= from && time < to) return sum + orderTotal(order);
    return sum;
  }, 0);
}

export function boundsForRange(days: RangeKey, now = new Date()) {
  const span = days === 90 ? 90 : days - 1;
  const start = startOfDay(addDays(now, -span));
  const length = now.getTime() - start.getTime();
  const previousStart = new Date(start.getTime() - length);
  return { start, end: now, previousStart, previousEnd: start };
}

export function buildSeries(orders: Order[], days: RangeKey): SeriesBucket[] {
  const now = new Date();
  const paid = paidOrders(orders);
  const buckets: { start: Date; end: Date; label: string; fullLabel: string }[] =
    [];

  if (days === 90) {
    const start = startOfDay(addDays(now, -90));
    for (let week = 0; week < 13; week += 1) {
      const bucketStart = addDays(start, week * 7);
      const bucketEnd = addDays(bucketStart, 7);
      buckets.push({
        start: bucketStart,
        end: bucketEnd,
        label: bucketStart.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        }),
        fullLabel: `Week of ${bucketStart.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        })}`,
      });
    }
  } else {
    const start = startOfDay(addDays(now, -(days - 1)));
    for (let day = 0; day < days; day += 1) {
      const bucketStart = addDays(start, day);
      const bucketEnd = addDays(bucketStart, 1);
      buckets.push({
        start: bucketStart,
        end: bucketEnd,
        label:
          days === 7
            ? bucketStart.toLocaleDateString('en-US', { weekday: 'short' })
            : bucketStart.toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
              }),
        fullLabel: bucketStart.toLocaleDateString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
        }),
      });
    }
  }

  return buckets.map((bucket) => {
    const from = bucket.start.getTime();
    const to = bucket.end.getTime();
    const value = paid.reduce((sum, order) => {
      const time = new Date(order.date).getTime();
      return time >= from && time < to ? sum + orderTotal(order) : sum;
    }, 0);
    return { label: bucket.label, fullLabel: bucket.fullLabel, value };
  });
}

export function deltaPercent(current: number, previous: number) {
  if (previous <= 0) return current > 0 ? 1 : 0;
  return (current - previous) / previous;
}

export function stockValue(products: Product[], basis: 'price' | 'cost') {
  return products.reduce(
    (sum, product) => sum + product.stock * (basis === 'price' ? product.price : product.cost),
    0,
  );
}

export function categoryRevenue(orders: Order[], since?: Date) {
  const totals = new Map<Category, { revenue: number; units: number }>();
  const from = since?.getTime() ?? 0;
  for (const order of paidOrders(orders)) {
    if (new Date(order.date).getTime() < from) continue;
    for (const line of order.lines) {
      const entry = totals.get(line.category) ?? { revenue: 0, units: 0 };
      entry.revenue += line.qty * line.unitPrice;
      entry.units += line.qty;
      totals.set(line.category, entry);
    }
  }
  return [...totals.entries()]
    .map(([category, value]) => ({ category, ...value }))
    .sort((a, b) => b.revenue - a.revenue);
}

export function channelRevenue(orders: Order[], since?: Date) {
  const totals = new Map<Channel, number>();
  const from = since?.getTime() ?? 0;
  for (const order of paidOrders(orders)) {
    if (new Date(order.date).getTime() < from) continue;
    totals.set(order.channel, (totals.get(order.channel) ?? 0) + orderTotal(order));
  }
  const order: Channel[] = ['Online', 'In store', 'Market', 'Wholesale'];
  return order
    .map((channel) => ({ channel, revenue: totals.get(channel) ?? 0 }))
    .filter((entry) => entry.revenue > 0);
}

export function productPerformance(orders: Order[], since?: Date) {
  const totals = new Map<string, { units: number; revenue: number }>();
  const from = since?.getTime() ?? 0;
  for (const order of paidOrders(orders)) {
    if (new Date(order.date).getTime() < from) continue;
    for (const line of order.lines) {
      const entry = totals.get(line.productId) ?? { units: 0, revenue: 0 };
      entry.units += line.qty;
      entry.revenue += line.qty * line.unitPrice;
      totals.set(line.productId, entry);
    }
  }
  return totals;
}
