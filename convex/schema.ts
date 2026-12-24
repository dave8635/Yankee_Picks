import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import {
  channelValidator,
  orderLineValidator,
  productInputValidator,
  statusValidator,
} from "./validators";

export default defineSchema({
  products: defineTable(productInputValidator).index("by_sku", ["sku"]),
  batches: defineTable({
    productId: v.id("products"),
    qty: v.number(),
    unitCost: v.number(),
    receivedAt: v.number(),
  }).index("by_product_received", ["productId", "receivedAt"]),
  orders: defineTable({
    number: v.string(),
    customer: v.string(),
    channel: channelValidator,
    status: statusValidator,
    date: v.string(),
    lines: v.array(orderLineValidator),
  }).index("by_date", ["date"]),
});
