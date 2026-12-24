import { v } from "convex/values";

export const categoryValidator = v.union(
  v.literal("Apparel"),
  v.literal("Drinkware"),
  v.literal("Carry"),
  v.literal("Home"),
  v.literal("Outdoor"),
  v.literal("Stationery"),
);

export const channelValidator = v.union(
  v.literal("Online"),
  v.literal("In store"),
  v.literal("Market"),
  v.literal("Wholesale"),
);

export const statusValidator = v.union(
  v.literal("Paid"),
  v.literal("Pending"),
  v.literal("Refunded"),
);

export const productInputValidator = v.object({
  name: v.string(),
  sku: v.string(),
  category: categoryValidator,
  price: v.number(),
  cost: v.number(),
  stock: v.number(),
  reorderPoint: v.number(),
});

export const orderLineValidator = v.object({
  productId: v.id("products"),
  name: v.string(),
  sku: v.string(),
  category: categoryValidator,
  qty: v.number(),
  unitPrice: v.number(),
});

export const saleInputValidator = v.object({
  customer: v.string(),
  channel: channelValidator,
  status: v.union(v.literal("Paid"), v.literal("Pending")),
  lines: v.array(
    v.object({
      productId: v.string(),
      qty: v.number(),
    }),
  ),
});
