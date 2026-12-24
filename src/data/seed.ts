import type {
  Category,
  Channel,
  Order,
  OrderLine,
  OrderStatus,
  Product,
} from '../types';

export const CATEGORIES: Category[] = [
  'Apparel',
  'Drinkware',
  'Carry',
  'Home',
  'Outdoor',
  'Stationery',
];

export const CATEGORY_META: Record<Category, { color: string; pair: string }> = {
  Apparel: { color: '#C9562B', pair: '#F4E1D6' },
  Drinkware: { color: '#B77A1F', pair: '#F6E8CF' },
  Carry: { color: '#2F7562', pair: '#D9E8E1' },
  Home: { color: '#9C4637', pair: '#F1DCD7' },
  Outdoor: { color: '#5D7C3E', pair: '#E3EAD6' },
  Stationery: { color: '#55657E', pair: '#DFE4ED' },
};

export const seedProducts: Product[] = [
  {
    id: 'p-tote',
    name: 'Harbor Canvas Tote',
    sku: 'YP-CAR-01',
    category: 'Carry',
    price: 68,
    cost: 27,
    stock: 34,
    reorderPoint: 12,
  },
  {
    id: 'p-mug',
    name: 'Northfield Stoneware Mug',
    sku: 'YP-DRK-02',
    category: 'Drinkware',
    price: 32,
    cost: 11,
    stock: 8,
    reorderPoint: 14,
  },
  {
    id: 'p-cap',
    name: 'Pine Ridge Camp Cap',
    sku: 'YP-APP-03',
    category: 'Apparel',
    price: 38,
    cost: 14,
    stock: 41,
    reorderPoint: 12,
  },
  {
    id: 'p-candle',
    name: 'Cedar & Smoke Candle',
    sku: 'YP-HOM-04',
    category: 'Home',
    price: 26,
    cost: 8.5,
    stock: 63,
    reorderPoint: 18,
  },
  {
    id: 'p-beanie',
    name: 'Ridgeway Merino Beanie',
    sku: 'YP-APP-05',
    category: 'Apparel',
    price: 42,
    cost: 16,
    stock: 5,
    reorderPoint: 12,
  },
  {
    id: 'p-flask',
    name: 'Trailhead Flask 20oz',
    sku: 'YP-OUT-06',
    category: 'Outdoor',
    price: 54,
    cost: 22,
    stock: 0,
    reorderPoint: 8,
  },
  {
    id: 'p-notes',
    name: 'Field Notes Trio',
    sku: 'YP-STA-07',
    category: 'Stationery',
    price: 18,
    cost: 5.5,
    stock: 87,
    reorderPoint: 25,
  },
  {
    id: 'p-shirt',
    name: 'Orchard Chambray Shirt',
    sku: 'YP-APP-08',
    category: 'Apparel',
    price: 88,
    cost: 34,
    stock: 19,
    reorderPoint: 8,
  },
  {
    id: 'p-skillet',
    name: 'Hearth Cast Iron Skillet',
    sku: 'YP-HOM-09',
    category: 'Home',
    price: 74,
    cost: 29,
    stock: 12,
    reorderPoint: 6,
  },
  {
    id: 'p-drybag',
    name: 'Breakwater Dry Bag',
    sku: 'YP-OUT-10',
    category: 'Outdoor',
    price: 46,
    cost: 18,
    stock: 7,
    reorderPoint: 10,
  },
  {
    id: 'p-carafe',
    name: 'Cold Brew Carafe',
    sku: 'YP-DRK-11',
    category: 'Drinkware',
    price: 58,
    cost: 21,
    stock: 24,
    reorderPoint: 8,
  },
  {
    id: 'p-socks',
    name: 'Summit Wool Socks',
    sku: 'YP-APP-12',
    category: 'Apparel',
    price: 22,
    cost: 7.5,
    stock: 54,
    reorderPoint: 20,
  },
];

const CUSTOMERS = [
  'Maya Thompson',
  'Jonah Reed',
  'Priya Nair',
  'Elliot Carter',
  'Sofia Alvarez',
  'Noah Whitfield',
  'Clara Bennett',
  'Marcus Lee',
  'Hannah Okafor',
  'Theo Lindqvist',
  'Ruby Castellano',
  'Sam Porter',
  'Nora Fitzgerald',
  'Isaac Romero',
  'Lena Hoffmann',
  'Dylan Brooks',
  'Ava Sinclair',
  'Owen Gallagher',
];

const CHANNEL_WEIGHTS: [Channel, number][] = [
  ['Online', 0.44],
  ['In store', 0.32],
  ['Market', 0.15],
  ['Wholesale', 0.09],
];

function mulberry32(seed: number) {
  let value = seed;
  return () => {
    value += 0x6d2b79f5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function weightedChannel(roll: number): Channel {
  let total = 0;
  for (const [channel, weight] of CHANNEL_WEIGHTS) {
    total += weight;
    if (roll <= total) return channel;
  }
  return 'Online';
}

function startOfDay(date: Date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function addDays(date: Date, amount: number) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + amount);
  return copy;
}

export function createSeedOrders(): Order[] {
  const rng = mulberry32(20261223);
  const now = new Date();
  const drafts: Omit<Order, 'number'>[] = [];

  for (let i = 0; i < 250; i += 1) {
    const daysAgo = Math.floor(Math.pow(rng(), 1.08) * 210);
    const date = startOfDay(addDays(now, -daysAgo));
    if (daysAgo === 0) {
      date.setTime(now.getTime() - rng() * 5 * 60 * 60 * 1000);
      if (date.getTime() > now.getTime()) date.setTime(now.getTime());
    } else {
      date.setHours(9 + Math.floor(rng() * 10), Math.floor(rng() * 60), 0, 0);
    }

    const channel = weightedChannel(rng());
    const lineCount = rng() < 0.5 ? 1 : rng() < 0.86 ? 2 : 3;
    const pool = [...seedProducts];
    const lines: OrderLine[] = [];

    for (let l = 0; l < lineCount; l += 1) {
      const pick = Math.floor(rng() * pool.length);
      const [product] = pool.splice(pick, 1);
      const qty =
        channel === 'Wholesale'
          ? 2 + Math.floor(rng() * 4)
          : rng() < 0.7
            ? 1
            : 2;
      lines.push({
        productId: product.id,
        name: product.name,
        sku: product.sku,
        category: product.category,
        qty,
        unitPrice: product.price,
      });
    }

    const statusRoll = rng();
    const status: OrderStatus =
      statusRoll > 0.965 ? 'Refunded' : statusRoll > 0.9 ? 'Pending' : 'Paid';
    const customer = CUSTOMERS[Math.floor(rng() * CUSTOMERS.length)];

    drafts.push({
      id: `ord-seed-${i + 1}`,
      customer,
      channel,
      status,
      date: date.toISOString(),
      lines,
    });
  }

  drafts.sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
  );

  return drafts
    .map((draft, index) => ({
      ...draft,
      number: `YP-${1001 + index}`,
    }))
    .reverse();
}
