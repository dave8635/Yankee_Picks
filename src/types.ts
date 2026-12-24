export type View = 'overview' | 'inventory' | 'sales' | 'insights';

export type Category =
  | 'Apparel'
  | 'Drinkware'
  | 'Carry'
  | 'Home'
  | 'Outdoor'
  | 'Stationery';

export type Channel = 'Online' | 'In store' | 'Market' | 'Wholesale';

export type OrderStatus = 'Paid' | 'Pending' | 'Refunded';

export interface Batch {
  id: string;
  productId: string;
  qty: number;
  unitCost: number;
  receivedAt: number;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  category: Category;
  price: number;
  cost: number;
  stock: number;
  reorderPoint: number;
  batches: Batch[];
}

export interface OrderLot {
  batchId: string;
  qty: number;
  unitCost: number;
}

export interface OrderLine {
  productId: string;
  name: string;
  sku: string;
  category: Category;
  qty: number;
  unitPrice: number;
  lots?: OrderLot[];
}

export interface BatchInput {
  productId: string;
  qty: number;
  unitCost: number;
  receivedAt?: number;
}

export interface Order {
  id: string;
  number: string;
  customer: string;
  channel: Channel;
  status: OrderStatus;
  date: string;
  lines: OrderLine[];
}

export interface SaleInput {
  customer: string;
  channel: Channel;
  status: 'Paid' | 'Pending';
  lines: { productId: string; qty: number }[];
}

export interface ToastItem {
  id: number;
  message: string;
}

export type StockState = 'healthy' | 'low' | 'out';

export function getStockState(product: Product): StockState {
  if (product.stock <= 0) return 'out';
  if (product.stock <= product.reorderPoint) return 'low';
  return 'healthy';
}
