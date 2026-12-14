import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import { companies, orders, orderTotal, products } from "../data/store";
import { denied, requireRole, sessionUser } from "./session";

const orderSummary = (o: (typeof orders)[number]) => ({
  number: o.number,
  po: o.po,
  status: o.status,
  placedAt: o.placedAt,
  total: orderTotal(o),
  items: o.lines.length,
});

export const searchOrders = createTool({
  id: "search-orders",
  description:
    "List the signed-in customer's own orders. Optional filters: status, PO number, SKU. Never returns other companies' orders.",
  inputSchema: z.object({
    status: z.enum(["pending_approval", "processing", "shipped", "delivered", "cancelled"]).optional(),
    po: z.string().optional(),
    sku: z.string().optional(),
  }),
  execute: async ({ status, po, sku }, { requestContext }) => {
    try {
      const user = sessionUser(requestContext);
      const rows = orders
        .filter((o) => o.companyId === user.companyId)
        .filter((o) => !status || o.status === status)
        .filter((o) => !po || o.po.toLowerCase() === po.toLowerCase())
        .filter((o) => !sku || o.lines.some((l) => l.sku.toLowerCase() === sku.toLowerCase()));
      return { ok: true as const, orders: rows.map(orderSummary) };
    } catch (e) {
      return denied(e);
    }
  },
});

export const getOrder = createTool({
  id: "get-order",
  description: "Get one order with its lines and shipments, by order number. Only the signed-in customer's company.",
  inputSchema: z.object({ orderNumber: z.string() }),
  execute: async ({ orderNumber }, { requestContext }) => {
    try {
      const user = sessionUser(requestContext);
      const o = orders.find((x) => x.number.toLowerCase() === orderNumber.toLowerCase());
      if (!o || o.companyId !== user.companyId) {
        return { ok: false as const, error: `No order ${orderNumber} on your account.` };
      }
      return { ok: true as const, order: { ...orderSummary(o), lines: o.lines, shipments: o.shipments } };
    } catch (e) {
      return denied(e);
    }
  },
});

export const trackShipments = createTool({
  id: "track-shipments",
  description: "Carrier, tracking numbers and ETA for an order. Only the signed-in customer's company.",
  inputSchema: z.object({ orderNumber: z.string() }),
  execute: async ({ orderNumber }, { requestContext }) => {
    try {
      const user = sessionUser(requestContext);
      const o = orders.find((x) => x.number.toLowerCase() === orderNumber.toLowerCase());
      if (!o || o.companyId !== user.companyId) {
        return { ok: false as const, error: `No order ${orderNumber} on your account.` };
      }
      return { ok: true as const, status: o.status, shipments: o.shipments };
    } catch (e) {
      return denied(e);
    }
  },
});

export const creditStatus = createTool({
  id: "credit-status",
  description: "Credit limit, used and available credit, payment terms and hold status. Approvers and admins only.",
  inputSchema: z.object({}),
  execute: async (_input, { requestContext }) => {
    try {
      const user = sessionUser(requestContext);
      requireRole(user, ["approver", "admin"]);
      const c = companies.find((x) => x.id === user.companyId)!;
      const available = Math.round((c.creditLimit - c.creditUsed) * 100) / 100;
      return {
        ok: true as const,
        company: c.name,
        creditLimit: c.creditLimit,
        creditUsed: c.creditUsed,
        available,
        paymentTerms: c.paymentTerms,
        onHold: c.onHold,
      };
    } catch (e) {
      return denied(e);
    }
  },
});

export const pendingApprovals = createTool({
  id: "pending-approvals",
  description: "Orders waiting for approval in the signed-in company, with whether credit covers each. Approvers and admins only.",
  inputSchema: z.object({}),
  execute: async (_input, { requestContext }) => {
    try {
      const user = sessionUser(requestContext);
      requireRole(user, ["approver", "admin"]);
      const c = companies.find((x) => x.id === user.companyId)!;
      let available = c.creditLimit - c.creditUsed;
      const rows = orders
        .filter((o) => o.companyId === user.companyId && o.status === "pending_approval")
        .map((o) => {
          const total = orderTotal(o);
          const fits = !c.onHold && total <= available;
          if (fits) available -= total;
          return { ...orderSummary(o), creditCovers: fits };
        });
      return { ok: true as const, onHold: c.onHold, orders: rows };
    } catch (e) {
      return denied(e);
    }
  },
});

export const productAvailability = createTool({
  id: "product-availability",
  description:
    "Stock, the signed-in customer's own contract price, and restock date for products, by SKU or name search.",
  inputSchema: z.object({ query: z.string().min(2) }),
  execute: async ({ query }, { requestContext }) => {
    try {
      const user = sessionUser(requestContext);
      const q = query.toLowerCase();
      const rows = products
        .filter((p) => p.sku.toLowerCase() === q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
        .slice(0, 5)
        .map((p) => ({
          sku: p.sku,
          name: p.name,
          inStock: p.stock > 0,
          stock: p.stock,
          yourPrice: p.price[user.companyId],
          restockEta: p.stock > 0 ? undefined : p.restockEta,
        }));
      return { ok: true as const, products: rows };
    } catch (e) {
      return denied(e);
    }
  },
});

export const orderDeskTools = { searchOrders, getOrder, trackShipments, creditStatus, pendingApprovals, productAvailability };
