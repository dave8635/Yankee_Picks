import { ConvexError, v } from "convex/values";
import { env, mutation, query } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { createSeedOrders, seedProducts } from "./seedData";
import {
  batchInputValidator,
  productDetailsValidator,
  productInputValidator,
  saleInputValidator,
} from "./validators";

const MAX_SEED_ORDER_NUMBER = 1000;

function assertAccess(code: string) {
  if (!env.APP_ACCESS_CODE) {
    throw new ConvexError(
      "The access code is not set on the server yet. Set APP_ACCESS_CODE on the Convex deployment.",
    );
  }
  if (code !== env.APP_ACCESS_CODE) {
    throw new ConvexError(
      "That access code is not right. Check it with your store manager.",
    );
  }
}

function orderTotal(lines: { qty: number; unitPrice: number }[]) {
  return lines.reduce((sum, line) => sum + line.qty * line.unitPrice, 0);
}

export const getState = query({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    if (!env.APP_ACCESS_CODE || code !== env.APP_ACCESS_CODE) {
      return { authorized: false as const };
    }

    const productDocs = await ctx.db.query("products").collect();
    const batchDocs = await ctx.db.query("batches").collect();
    const orderDocs = await ctx.db
      .query("orders")
      .withIndex("by_date")
      .order("desc")
      .collect();

    const batchesByProduct = new Map<
      string,
      {
        id: string;
        productId: string;
        qty: number;
        unitCost: number;
        receivedAt: number;
      }[]
    >();
    for (const batch of batchDocs) {
      if (batch.qty <= 0) continue;
      const key = batch.productId as string;
      const list = batchesByProduct.get(key) ?? [];
      list.push({
        id: batch._id as string,
        productId: key,
        qty: batch.qty,
        unitCost: batch.unitCost,
        receivedAt: batch.receivedAt,
      });
      batchesByProduct.set(key, list);
    }
    for (const list of batchesByProduct.values()) {
      list.sort((a, b) => a.receivedAt - b.receivedAt);
    }

    const products = productDocs
      .map((doc) => ({
        id: doc._id as string,
        name: doc.name,
        sku: doc.sku,
        category: doc.category,
        price: doc.price,
        cost: doc.cost,
        stock: doc.stock,
        reorderPoint: doc.reorderPoint,
        batches: batchesByProduct.get(doc._id as string) ?? [],
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    const orders = orderDocs.map((doc) => ({
      id: doc._id as string,
      number: doc.number,
      customer: doc.customer,
      channel: doc.channel,
      status: doc.status,
      date: doc.date,
      lines: doc.lines.map((line) => ({
        productId: line.productId as string,
        name: line.name,
        sku: line.sku,
        category: line.category,
        qty: line.qty,
        unitPrice: line.unitPrice,
        lots: line.lots?.map((lot) => ({
          batchId: lot.batchId as string,
          qty: lot.qty,
          unitCost: lot.unitCost,
        })),
      })),
    }));

    return { authorized: true as const, products, orders };
  },
});

export const ensureData = mutation({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    assertAccess(code);

    const existing = await ctx.db.query("products").first();
    if (existing) return { seeded: false };

    const ids: Record<string, Id<"products">> = {};
    const now = Date.now();
    for (const product of seedProducts) {
      ids[product.key] = await ctx.db.insert("products", {
        name: product.name,
        sku: product.sku,
        category: product.category,
        price: product.price,
        cost: product.cost,
        stock: product.stock,
        reorderPoint: product.reorderPoint,
      });
      if (product.stock > 0) {
        await ctx.db.insert("batches", {
          productId: ids[product.key],
          qty: product.stock,
          unitCost: product.cost,
          receivedAt: now,
        });
      }
    }

    for (const order of createSeedOrders(ids)) {
      await ctx.db.insert("orders", order);
    }

    return { seeded: true };
  },
});

export const addProduct = mutation({
  args: { code: v.string(), product: productInputValidator },
  handler: async (ctx, { code, product }) => {
    assertAccess(code);

    const name = product.name.trim();
    if (!name) throw new ConvexError("Give this product a name.");
    const sku = product.sku.trim().toUpperCase();
    if (!sku) throw new ConvexError("Give this product a SKU.");
    if (!Number.isInteger(product.stock) || product.stock < 0) {
      throw new ConvexError("Use a whole number of zero or more for stock.");
    }
    if (!Number.isFinite(product.cost) || product.cost < 0) {
      throw new ConvexError("Enter a unit cost of zero or more.");
    }

    const clash = await ctx.db
      .query("products")
      .withIndex("by_sku", (q) => q.eq("sku", sku))
      .first();
    if (clash) throw new ConvexError("That SKU is already in use.");

    const id = await ctx.db.insert("products", { ...product, name, sku });
    if (product.stock > 0) {
      await ctx.db.insert("batches", {
        productId: id,
        qty: product.stock,
        unitCost: product.cost,
        receivedAt: Date.now(),
      });
    }
    return { id: id as string };
  },
});

export const updateProduct = mutation({
  args: {
    code: v.string(),
    id: v.string(),
    product: productDetailsValidator,
  },
  handler: async (ctx, { code, id, product }) => {
    assertAccess(code);

    const productId = ctx.db.normalizeId("products", id);
    if (!productId) throw new ConvexError("This product no longer exists.");
    const existing = await ctx.db.get("products", productId);
    if (!existing) throw new ConvexError("This product no longer exists.");

    const name = product.name.trim();
    if (!name) throw new ConvexError("Give this product a name.");
    const sku = product.sku.trim().toUpperCase();
    if (!sku) throw new ConvexError("Give this product a SKU.");
    if (!Number.isFinite(product.cost) || product.cost < 0) {
      throw new ConvexError("Enter a unit cost of zero or more.");
    }

    const clash = await ctx.db
      .query("products")
      .withIndex("by_sku", (q) => q.eq("sku", sku))
      .first();
    if (clash && clash._id !== productId) {
      throw new ConvexError("That SKU is already in use.");
    }

    await ctx.db.patch("products", productId, { ...product, name, sku });
    return { id: productId as string };
  },
});

export const receiveStock = mutation({
  args: { code: v.string(), batch: batchInputValidator },
  handler: async (ctx, { code, batch }) => {
    assertAccess(code);

    const productId = ctx.db.normalizeId("products", batch.productId);
    if (!productId) throw new ConvexError("This product no longer exists.");
    const product = await ctx.db.get("products", productId);
    if (!product) throw new ConvexError("This product no longer exists.");

    if (!Number.isInteger(batch.qty) || batch.qty < 1) {
      throw new ConvexError("Enter a whole quantity of one or more.");
    }
    if (!Number.isFinite(batch.unitCost) || batch.unitCost < 0) {
      throw new ConvexError("Enter a unit cost of zero or more.");
    }
    const receivedAt = batch.receivedAt ?? Date.now();
    if (!Number.isFinite(receivedAt)) {
      throw new ConvexError("Enter a valid date for this batch.");
    }

    await ctx.db.insert("batches", {
      productId,
      qty: batch.qty,
      unitCost: batch.unitCost,
      receivedAt,
    });
    const stock = product.stock + batch.qty;
    await ctx.db.patch("products", productId, {
      stock,
      cost: batch.unitCost,
    });

    return { name: product.name, stock, qty: batch.qty };
  },
});

export const backfillBatches = mutation({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    assertAccess(code);

    const products = await ctx.db.query("products").collect();
    let created = 0;
    for (const product of products) {
      const existing = await ctx.db
        .query("batches")
        .withIndex("by_product_received", (q) => q.eq("productId", product._id))
        .first();
      if (existing || product.stock <= 0) continue;
      await ctx.db.insert("batches", {
        productId: product._id,
        qty: product.stock,
        unitCost: product.cost,
        receivedAt: Date.now(),
      });
      created += 1;
    }
    return { created };
  },
});

export const createSale = mutation({
  args: { code: v.string(), input: saleInputValidator },
  handler: async (ctx, { code, input }) => {
    assertAccess(code);

    const customer = input.customer.trim();
    if (!customer) throw new ConvexError("Add a customer name for this sale.");

    const wanted = new Map<string, number>();
    for (const line of input.lines) {
      if (!Number.isInteger(line.qty) || line.qty < 1) {
        throw new ConvexError("Each item needs a whole quantity of one or more.");
      }
      wanted.set(line.productId, (wanted.get(line.productId) ?? 0) + line.qty);
    }
    if (wanted.size === 0) {
      throw new ConvexError("Add at least one item to this sale.");
    }

    const lines: {
      productId: Id<"products">;
      name: string;
      sku: string;
      category: "Apparel" | "Drinkware" | "Carry" | "Home" | "Outdoor" | "Stationery";
      qty: number;
      unitPrice: number;
      lots: { batchId: Id<"batches">; qty: number; unitCost: number }[];
    }[] = [];

    const stockAfter = new Map<Id<"products">, number>();

    for (const [rawId, qty] of wanted) {
      const productId = ctx.db.normalizeId("products", rawId);
      if (!productId) {
        throw new ConvexError("One of these products is no longer available.");
      }
      const product = await ctx.db.get("products", productId);
      if (!product) {
        throw new ConvexError("One of these products is no longer available.");
      }
      if (qty > product.stock) {
        throw new ConvexError(
          product.stock > 0
            ? `${product.name} only has ${product.stock} in stock.`
            : `${product.name} is out of stock.`,
        );
      }

      const batches = await ctx.db
        .query("batches")
        .withIndex("by_product_received", (q) => q.eq("productId", productId))
        .order("asc")
        .collect();

      // Safety net for products that were created before batches existed.
      if (
        batches.every((batch) => batch.qty <= 0) &&
        product.stock > 0
      ) {
        const batchId = await ctx.db.insert("batches", {
          productId,
          qty: product.stock,
          unitCost: product.cost,
          receivedAt: Date.now(),
        });
        batches.push({
          _id: batchId,
          _creationTime: Date.now(),
          productId,
          qty: product.stock,
          unitCost: product.cost,
          receivedAt: Date.now(),
        });
      }

      const available = batches.reduce(
        (sum, batch) => sum + Math.max(0, batch.qty),
        0,
      );
      if (qty > available) {
        throw new ConvexError(
          available > 0
            ? `${product.name} only has ${available} in stock.`
            : `${product.name} is out of stock.`,
        );
      }

      // FIFO: take units from the oldest batch first.
      const lots: { batchId: Id<"batches">; qty: number; unitCost: number }[] = [];
      let remaining = qty;
      for (const batch of batches) {
        if (remaining <= 0) break;
        if (batch.qty <= 0) continue;
        const take = Math.min(batch.qty, remaining);
        await ctx.db.patch("batches", batch._id, { qty: batch.qty - take });
        lots.push({ batchId: batch._id, qty: take, unitCost: batch.unitCost });
        remaining -= take;
      }

      lines.push({
        productId,
        name: product.name,
        sku: product.sku,
        category: product.category,
        qty,
        unitPrice: product.price,
        lots,
      });
      stockAfter.set(productId, product.stock - qty);
    }

    const orderDocs = await ctx.db.query("orders").collect();
    let highest = MAX_SEED_ORDER_NUMBER;
    for (const order of orderDocs) {
      const value = Number(order.number.replace(/\D/g, ""));
      if (Number.isFinite(value) && value > highest) highest = value;
    }
    const number = `YP-${highest + 1}`;

    const orderId = await ctx.db.insert("orders", {
      number,
      customer,
      channel: input.channel,
      status: input.status,
      date: new Date().toISOString(),
      lines,
    });

    for (const [productId, stock] of stockAfter) {
      await ctx.db.patch("products", productId, { stock: Math.max(0, stock) });
    }

    return {
      id: orderId as string,
      number,
      total: orderTotal(lines),
    };
  },
});

export const markPaid = mutation({
  args: { code: v.string(), id: v.string() },
  handler: async (ctx, { code, id }) => {
    assertAccess(code);

    const orderId = ctx.db.normalizeId("orders", id);
    if (!orderId) throw new ConvexError("This order no longer exists.");
    const order = await ctx.db.get("orders", orderId);
    if (!order) throw new ConvexError("This order no longer exists.");

    if (order.status === "Pending") {
      await ctx.db.patch("orders", orderId, { status: "Paid" });
    }

    return { number: order.number, total: orderTotal(order.lines) };
  },
});

export const refundOrder = mutation({
  args: { code: v.string(), id: v.string() },
  handler: async (ctx, { code, id }) => {
    assertAccess(code);

    const orderId = ctx.db.normalizeId("orders", id);
    if (!orderId) throw new ConvexError("This order no longer exists.");
    const order = await ctx.db.get("orders", orderId);
    if (!order) throw new ConvexError("This order no longer exists.");

    if (order.status === "Refunded") {
      return { number: order.number, units: 0 };
    }

    await ctx.db.patch("orders", orderId, { status: "Refunded" });

    for (const line of order.lines) {
      const product = await ctx.db.get("products", line.productId);
      if (!product) continue;

      // Put the units back into the batches the sale took them from.
      let restored = 0;
      for (const lot of line.lots ?? []) {
        const batch = await ctx.db.get("batches", lot.batchId);
        if (batch) {
          await ctx.db.patch("batches", batch._id, {
            qty: batch.qty + lot.qty,
          });
        } else {
          await ctx.db.insert("batches", {
            productId: line.productId,
            qty: lot.qty,
            unitCost: lot.unitCost,
            receivedAt: Date.now(),
          });
        }
        restored += lot.qty;
      }
      if (restored < line.qty) {
        await ctx.db.insert("batches", {
          productId: line.productId,
          qty: line.qty - restored,
          unitCost: product.cost,
          receivedAt: Date.now(),
        });
      }
      await ctx.db.patch("products", line.productId, {
        stock: product.stock + line.qty,
      });
    }

    const units = order.lines.reduce((sum, line) => sum + line.qty, 0);
    return { number: order.number, units };
  },
});
