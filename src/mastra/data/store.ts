export type Role = "buyer" | "approver" | "admin";

export interface User {
  id: string;
  companyId: string;
  name: string;
  role: Role;
  token: string;
}

export interface OrderLine {
  sku: string;
  name: string;
  qty: number;
  unitPrice: number;
}

export interface Order {
  number: string;
  companyId: string;
  placedBy: string;
  po: string;
  status: "pending_approval" | "processing" | "shipped" | "delivered" | "cancelled";
  placedAt: string;
  lines: OrderLine[];
  shipments: { carrier: string; tracking: string; shippedAt: string; eta: string }[];
}

export interface Company {
  id: string;
  name: string;
  creditLimit: number;
  creditUsed: number;
  paymentTerms: string;
  onHold: boolean;
}

export interface Product {
  sku: string;
  name: string;
  stock: number;
  price: Record<string, number>;
  restockEta?: string;
}

export const companies: Company[] = [
  { id: "c-100", name: "Harbor Mobile Retail", creditLimit: 50000, creditUsed: 41250.5, paymentTerms: "Net 30", onHold: false },
  { id: "c-200", name: "Summit Wireless Group", creditLimit: 20000, creditUsed: 20800, paymentTerms: "Net 15", onHold: true },
];

export const users: User[] = [
  { id: "u-1", companyId: "c-100", name: "Dana Buyer", role: "buyer", token: "demo-harbor-buyer" },
  { id: "u-2", companyId: "c-100", name: "Alex Approver", role: "approver", token: "demo-harbor-approver" },
  { id: "u-3", companyId: "c-200", name: "Sam Admin", role: "admin", token: "demo-summit-admin" },
];

export const products: Product[] = [
  { sku: "CASE-IP16-CLR", name: "Clear Case for Phone 16", stock: 1240, price: { "c-100": 6.4, "c-200": 6.9 } },
  { sku: "CHG-USBC-30W", name: "30W USB-C Wall Charger", stock: 0, price: { "c-100": 9.75, "c-200": 10.25 }, restockEta: "2026-12-22" },
  { sku: "SCR-GLASS-S25", name: "Tempered Glass for Galaxy S25", stock: 310, price: { "c-100": 3.1, "c-200": 3.35 } },
  { sku: "CBL-USBC-2M", name: "USB-C Cable 2m Braided", stock: 58, price: { "c-100": 4.2, "c-200": 4.5 } },
];

export const orders: Order[] = [
  {
    number: "SO-10421", companyId: "c-100", placedBy: "u-1", po: "HMR-7781", status: "shipped", placedAt: "2026-12-08",
    lines: [
      { sku: "CASE-IP16-CLR", name: "Clear Case for Phone 16", qty: 400, unitPrice: 6.4 },
      { sku: "SCR-GLASS-S25", name: "Tempered Glass for Galaxy S25", qty: 250, unitPrice: 3.1 },
    ],
    shipments: [
      { carrier: "UPS", tracking: "1Z999AA10123456784", shippedAt: "2026-12-10", eta: "2026-12-15" },
      { carrier: "UPS", tracking: "1Z999AA10123456791", shippedAt: "2026-12-11", eta: "2026-12-16" },
    ],
  },
  {
    number: "SO-10437", companyId: "c-100", placedBy: "u-1", po: "HMR-7790", status: "pending_approval", placedAt: "2026-12-12",
    lines: [{ sku: "CHG-USBC-30W", name: "30W USB-C Wall Charger", qty: 600, unitPrice: 9.75 }],
    shipments: [],
  },
  {
    number: "SO-10440", companyId: "c-100", placedBy: "u-2", po: "HMR-7795", status: "processing", placedAt: "2026-12-13",
    lines: [{ sku: "CBL-USBC-2M", name: "USB-C Cable 2m Braided", qty: 50, unitPrice: 4.2 }],
    shipments: [],
  },
  {
    number: "SO-20077", companyId: "c-200", placedBy: "u-3", po: "SWG-0412", status: "delivered", placedAt: "2026-12-01",
    lines: [{ sku: "CASE-IP16-CLR", name: "Clear Case for Phone 16", qty: 1000, unitPrice: 6.9 }],
    shipments: [{ carrier: "FedEx", tracking: "794698765432", shippedAt: "2026-12-03", eta: "2026-12-06" }],
  },
];

export const orderTotal = (o: Order) => Math.round(o.lines.reduce((s, l) => s + l.qty * l.unitPrice, 0) * 100) / 100;
