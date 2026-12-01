import { relations } from 'drizzle-orm';
import {
  pgTable,
  serial,
  uuid,
  varchar,
  text,
  boolean,
  integer,
  numeric,
  timestamp,
  date,
  jsonb,
  bigserial,
} from 'drizzle-orm/pg-core';

// 1. ROLES & USERS
export const roles = pgTable('roles', {
  id: serial('id').primaryKey(),
  code: varchar('code', { length: 30 }).notNull().unique(), // 'ADMIN' | 'CASHIER' | 'PRODUCTION'
  name: varchar('name', { length: 60 }).notNull(),
  description: text('description'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  uid: text('uid').unique(), // Firebase Auth UID (null until first Google login if pre-invited by email)
  email: varchar('email', { length: 160 }).notNull().unique(),
  fullName: varchar('full_name', { length: 120 }).notNull(),
  roleCode: varchar('role_code', { length: 30 }).notNull().default('CASHIER'),
  isActive: boolean('is_active').notNull().default(true),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const activityLogs = pgTable('activity_logs', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  userId: uuid('user_id').references(() => users.id),
  userName: varchar('user_name', { length: 120 }),
  action: varchar('action', { length: 80 }).notNull(),
  entityType: varchar('entity_type', { length: 50 }).notNull(),
  entityId: varchar('entity_id', { length: 80 }),
  details: jsonb('details'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// 2. SUPPLIERS & CUSTOMERS
export const suppliers = pgTable('suppliers', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 120 }).notNull(),
  phone: varchar('phone', { length: 40 }),
  address: text('address'),
  notes: text('notes'),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const customers = pgTable('customers', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 120 }).notNull(),
  whatsapp: varchar('whatsapp', { length: 40 }).notNull(),
  address: text('address'),
  notes: text('notes'),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// 3. PRODUCTS, CATEGORIES, & MULTI-UNIT CONVERSION
export const productCategories = pgTable('product_categories', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 80 }).notNull().unique(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const products = pgTable('products', {
  id: uuid('id').defaultRandom().primaryKey(),
  categoryId: integer('category_id').references(() => productCategories.id),
  supplierId: uuid('supplier_id').references(() => suppliers.id),
  code: varchar('code', { length: 50 }).notNull().unique(),
  barcode: varchar('barcode', { length: 80 }),
  name: varchar('name', { length: 150 }).notNull(),
  baseUnit: varchar('base_unit', { length: 30 }).notNull(),
  costPrice: numeric('cost_price', { precision: 14, scale: 2 }).notNull().default('0'),
  sellPrice: numeric('sell_price', { precision: 14, scale: 2 }).notNull().default('0'),
  stockQty: numeric('stock_qty', { precision: 14, scale: 4 }).notNull().default('0'),
  minStock: numeric('min_stock', { precision: 14, scale: 4 }).notNull().default('5'),
  isActive: boolean('is_active').notNull().default(true),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const productUnits = pgTable('product_units', {
  id: uuid('id').defaultRandom().primaryKey(),
  productId: uuid('product_id')
    .notNull()
    .references(() => products.id, { onDelete: 'cascade' }),
  unitName: varchar('unit_name', { length: 30 }).notNull(),
  conversionFactor: numeric('conversion_factor', { precision: 14, scale: 4 }).notNull(),
  sellPrice: numeric('sell_price', { precision: 14, scale: 2 }).notNull(),
  barcode: varchar('barcode', { length: 80 }),
  isDefaultSale: boolean('is_default_sale').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// 4. RAW MATERIALS (BAHAN BAKU PERCETAKAN)
export const rawMaterials = pgTable('raw_materials', {
  id: uuid('id').defaultRandom().primaryKey(),
  supplierId: uuid('supplier_id').references(() => suppliers.id),
  code: varchar('code', { length: 50 }).notNull().unique(),
  name: varchar('name', { length: 150 }).notNull(),
  unit: varchar('unit', { length: 30 }).notNull(),
  costPerUnit: numeric('cost_per_unit', { precision: 14, scale: 2 }).notNull().default('0'),
  stockQty: numeric('stock_qty', { precision: 14, scale: 4 }).notNull().default('0'),
  minStock: numeric('min_stock', { precision: 14, scale: 4 }).notNull().default('10'),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// 5. SERVICES, TIERED PRICING, & BOM RECIPES
export const services = pgTable('services', {
  id: uuid('id').defaultRandom().primaryKey(),
  code: varchar('code', { length: 50 }).notNull().unique(),
  name: varchar('name', { length: 120 }).notNull(),
  pricingType: varchar('pricing_type', { length: 30 }).notNull(), // 'AREA_M2' | 'TIERED_QTY' | 'FIXED' | 'CUSTOM'
  basePrice: numeric('base_price', { precision: 14, scale: 2 }).notNull().default('0'),
  unitLabel: varchar('unit_label', { length: 30 }).notNull().default('pcs'),
  isAddon: boolean('is_addon').notNull().default(false),
  isActive: boolean('is_active').notNull().default(true),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const servicePrices = pgTable('service_prices', {
  id: uuid('id').defaultRandom().primaryKey(),
  serviceId: uuid('service_id')
    .notNull()
    .references(() => services.id, { onDelete: 'cascade' }),
  tierName: varchar('tier_name', { length: 60 }).notNull(),
  minQty: numeric('min_qty', { precision: 14, scale: 4 }).notNull().default('1'),
  maxQty: numeric('max_qty', { precision: 14, scale: 4 }),
  pricePerUnit: numeric('price_per_unit', { precision: 14, scale: 2 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const materialRecipes = pgTable('material_recipes', {
  id: uuid('id').defaultRandom().primaryKey(),
  serviceId: uuid('service_id')
    .notNull()
    .references(() => services.id, { onDelete: 'cascade' }),
  rawMaterialId: uuid('raw_material_id')
    .notNull()
    .references(() => rawMaterials.id, { onDelete: 'cascade' }),
  qtyPerUnit: numeric('qty_per_unit', { precision: 14, scale: 4 }).notNull(),
  wasteTolerancePct: numeric('waste_tolerance_pct', { precision: 5, scale: 2 }).notNull().default('0'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// 6. SEPARATED SYSTEM A: TRANSAKSI ATK (RETAIL CEPAT)
export const atkSales = pgTable('atk_sales', {
  id: uuid('id').defaultRandom().primaryKey(),
  invoiceNo: varchar('invoice_no', { length: 40 }).notNull().unique(),
  idempotencyKey: varchar('idempotency_key', { length: 80 }).unique(),
  customerId: uuid('customer_id').references(() => customers.id),
  customerName: varchar('customer_name', { length: 120 }).notNull().default('Pelanggan Umum'),
  cashierId: uuid('cashier_id')
    .notNull()
    .references(() => users.id),
  cashierName: varchar('cashier_name', { length: 120 }).notNull(),
  saleDate: timestamp('sale_date', { withTimezone: true }).defaultNow().notNull(),
  subtotal: numeric('subtotal', { precision: 14, scale: 2 }).notNull(),
  discountAmount: numeric('discount_amount', { precision: 14, scale: 2 }).notNull().default('0'),
  totalAmount: numeric('total_amount', { precision: 14, scale: 2 }).notNull(),
  paidAmount: numeric('paid_amount', { precision: 14, scale: 2 }).notNull(),
  changeAmount: numeric('change_amount', { precision: 14, scale: 2 }).notNull().default('0'),
  paymentMethod: varchar('payment_method', { length: 30 }).notNull().default('TUNAI'),
  paymentStatus: varchar('payment_status', { length: 20 }).notNull().default('LUNAS'), // 'LUNAS' | 'VOID'
  isStockDeducted: boolean('is_stock_deducted').notNull().default(true),
  notes: text('notes'),
  voidReason: text('void_reason'),
  voidedBy: uuid('voided_by').references(() => users.id),
  voidedAt: timestamp('voided_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const atkSaleItems = pgTable('atk_sale_items', {
  id: uuid('id').defaultRandom().primaryKey(),
  atkSaleId: uuid('atk_sale_id')
    .notNull()
    .references(() => atkSales.id, { onDelete: 'cascade' }),
  productId: uuid('product_id')
    .notNull()
    .references(() => products.id),
  productUnitId: uuid('product_unit_id').references(() => productUnits.id),
  productName: varchar('product_name', { length: 150 }).notNull(),
  unitName: varchar('unit_name', { length: 30 }).notNull(),
  qty: numeric('qty', { precision: 14, scale: 4 }).notNull(),
  baseQtyDeducted: numeric('base_qty_deducted', { precision: 14, scale: 4 }).notNull(),
  unitPrice: numeric('unit_price', { precision: 14, scale: 2 }).notNull(),
  discountAmount: numeric('discount_amount', { precision: 14, scale: 2 }).notNull().default('0'),
  hppTotal: numeric('hpp_total', { precision: 14, scale: 2 }).notNull().default('0'),
  subtotal: numeric('subtotal', { precision: 14, scale: 2 }).notNull(),
});

// 7. SEPARATED SYSTEM B: PESANAN PERCETAKAN & PRODUKSI
export const printingOrders = pgTable('printing_orders', {
  id: uuid('id').defaultRandom().primaryKey(),
  orderNo: varchar('order_no', { length: 40 }).notNull().unique(),
  idempotencyKey: varchar('idempotency_key', { length: 80 }).unique(),
  customerId: uuid('customer_id').references(() => customers.id),
  customerName: varchar('customer_name', { length: 120 }).notNull(),
  customerWhatsapp: varchar('customer_whatsapp', { length: 40 }).notNull(),
  createdBy: uuid('created_by')
    .notNull()
    .references(() => users.id),
  orderDate: timestamp('order_date', { withTimezone: true }).defaultNow().notNull(),
  dueDate: timestamp('due_date', { withTimezone: true }).notNull(),
  productionStatus: varchar('production_status', { length: 30 }).notNull().default('PESANAN_MASUK'),
  paymentStatus: varchar('payment_status', { length: 20 }).notNull().default('BELUM_BAYAR'), // 'BELUM_BAYAR' | 'DP' | 'CICILAN' | 'LUNAS'
  subtotal: numeric('subtotal', { precision: 14, scale: 2 }).notNull(),
  discountAmount: numeric('discount_amount', { precision: 14, scale: 2 }).notNull().default('0'),
  totalAmount: numeric('total_amount', { precision: 14, scale: 2 }).notNull(),
  paidAmount: numeric('paid_amount', { precision: 14, scale: 2 }).notNull().default('0'),
  remainingAmount: numeric('remaining_amount', { precision: 14, scale: 2 }).notNull(),
  isStockDeducted: boolean('is_stock_deducted').notNull().default(true),
  notes: text('notes'),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const printingOrderItems = pgTable('printing_order_items', {
  id: uuid('id').defaultRandom().primaryKey(),
  printingOrderId: uuid('printing_order_id')
    .notNull()
    .references(() => printingOrders.id, { onDelete: 'cascade' }),
  serviceId: uuid('service_id').references(() => services.id),
  itemCategory: varchar('item_category', { length: 20 }).notNull().default('SERVICE'), // 'SERVICE' | 'ADDON'
  serviceName: varchar('service_name', { length: 150 }).notNull(),
  printSize: varchar('print_size', { length: 80 }),
  materialType: varchar('material_type', { length: 100 }),
  qty: numeric('qty', { precision: 14, scale: 4 }).notNull(),
  widthM: numeric('width_m', { precision: 10, scale: 4 }),
  heightM: numeric('height_m', { precision: 10, scale: 4 }),
  designSpecs: text('design_specs'),
  designFileUrl: text('design_file_url'),
  unitPrice: numeric('unit_price', { precision: 14, scale: 2 }).notNull(),
  designFee: numeric('design_fee', { precision: 14, scale: 2 }).notNull().default('0'),
  finishingFee: numeric('finishing_fee', { precision: 14, scale: 2 }).notNull().default('0'),
  discountAmount: numeric('discount_amount', { precision: 14, scale: 2 }).notNull().default('0'),
  hppTotal: numeric('hpp_total', { precision: 14, scale: 2 }).notNull().default('0'),
  subtotal: numeric('subtotal', { precision: 14, scale: 2 }).notNull(),
});

export const orderStatusHistory = pgTable('order_status_history', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  printingOrderId: uuid('printing_order_id')
    .notNull()
    .references(() => printingOrders.id, { onDelete: 'cascade' }),
  fromStatus: varchar('from_status', { length: 30 }),
  toStatus: varchar('to_status', { length: 30 }).notNull(),
  changedBy: uuid('changed_by')
    .notNull()
    .references(() => users.id),
  changedByName: varchar('changed_by_name', { length: 120 }),
  notes: text('notes'),
  changedAt: timestamp('changed_at', { withTimezone: true }).defaultNow().notNull(),
});

// 8. UNIFIED PAYMENT SYSTEM (SATU SISTEM PEMBAYARAN TERPADU)
export const payments = pgTable('payments', {
  id: uuid('id').defaultRandom().primaryKey(),
  receiptNo: varchar('receipt_no', { length: 40 }).notNull().unique(),
  sourceType: varchar('source_type', { length: 20 }).notNull(), // 'ATK_SALE' | 'PRINTING_ORDER'
  atkSaleId: uuid('atk_sale_id').references(() => atkSales.id),
  printingOrderId: uuid('printing_order_id').references(() => printingOrders.id),
  paymentType: varchar('payment_type', { length: 20 }).notNull(), // 'FULL' | 'DP' | 'CICILAN' | 'PELUNASAN'
  paymentMethod: varchar('payment_method', { length: 30 }).notNull(), // 'TUNAI' | 'TRANSFER' | 'QRIS'
  amount: numeric('amount', { precision: 14, scale: 2 }).notNull(),
  tenderedAmount: numeric('tendered_amount', { precision: 14, scale: 2 }),
  changeAmount: numeric('change_amount', { precision: 14, scale: 2 }).notNull().default('0'),
  status: varchar('status', { length: 20 }).notNull().default('VALID'), // 'VALID' | 'VOID'
  receivedBy: uuid('received_by')
    .notNull()
    .references(() => users.id),
  receivedByName: varchar('received_by_name', { length: 120 }),
  paymentDate: timestamp('payment_date', { withTimezone: true }).defaultNow().notNull(),
  notes: text('notes'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// 9. PURCHASES & STOCK MOVEMENTS
export const purchases = pgTable('purchases', {
  id: uuid('id').defaultRandom().primaryKey(),
  invoiceNo: varchar('invoice_no', { length: 60 }).notNull(),
  supplierId: uuid('supplier_id')
    .notNull()
    .references(() => suppliers.id),
  purchaseDate: date('purchase_date').notNull(),
  totalAmount: numeric('total_amount', { precision: 14, scale: 2 }).notNull(),
  paymentMethod: varchar('payment_method', { length: 30 }).notNull(),
  paymentStatus: varchar('payment_status', { length: 20 }).notNull().default('LUNAS'), // 'LUNAS' | 'HUTANG'
  notes: text('notes'),
  createdBy: uuid('created_by')
    .notNull()
    .references(() => users.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const purchaseItems = pgTable('purchase_items', {
  id: uuid('id').defaultRandom().primaryKey(),
  purchaseId: uuid('purchase_id')
    .notNull()
    .references(() => purchases.id, { onDelete: 'cascade' }),
  itemType: varchar('item_type', { length: 20 }).notNull(), // 'PRODUCT' | 'RAW_MATERIAL'
  productId: uuid('product_id').references(() => products.id),
  productUnitId: uuid('product_unit_id').references(() => productUnits.id),
  rawMaterialId: uuid('raw_material_id').references(() => rawMaterials.id),
  itemName: varchar('item_name', { length: 150 }).notNull(),
  unitName: varchar('unit_name', { length: 30 }).notNull(),
  qty: numeric('qty', { precision: 14, scale: 4 }).notNull(),
  baseQtyAdded: numeric('base_qty_added', { precision: 14, scale: 4 }).notNull(),
  buyPrice: numeric('buy_price', { precision: 14, scale: 2 }).notNull(),
  subtotal: numeric('subtotal', { precision: 14, scale: 2 }).notNull(),
});

export const stockMovements = pgTable('stock_movements', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  itemType: varchar('item_type', { length: 20 }).notNull(), // 'PRODUCT' | 'RAW_MATERIAL'
  productId: uuid('product_id').references(() => products.id),
  rawMaterialId: uuid('raw_material_id').references(() => rawMaterials.id),
  movementType: varchar('movement_type', { length: 30 }).notNull(), // 'PURCHASE_IN' | 'SALE_OUT' | 'ORDER_OUT' | 'ADJUSTMENT' | 'VOID_REVERSAL'
  qtyChange: numeric('qty_change', { precision: 14, scale: 4 }).notNull(),
  stockAfter: numeric('stock_after', { precision: 14, scale: 4 }).notNull(),
  referenceType: varchar('reference_type', { length: 30 }),
  referenceId: uuid('reference_id'),
  notes: text('notes'),
  createdBy: uuid('created_by').references(() => users.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// 10. EXPENSES & SETTINGS
export const expenses = pgTable('expenses', {
  id: uuid('id').defaultRandom().primaryKey(),
  expenseDate: date('expense_date').notNull(),
  category: varchar('category', { length: 60 }).notNull(),
  description: text('description').notNull(),
  amount: numeric('amount', { precision: 14, scale: 2 }).notNull(),
  paymentMethod: varchar('payment_method', { length: 30 }).notNull(),
  proofUrl: text('proof_url'),
  createdBy: uuid('created_by')
    .notNull()
    .references(() => users.id),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const settings = pgTable('settings', {
  key: varchar('key', { length: 80 }).primaryKey(),
  value: jsonb('value').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// RELATIONS
export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(productCategories, { fields: [products.categoryId], references: [productCategories.id] }),
  supplier: one(suppliers, { fields: [products.supplierId], references: [suppliers.id] }),
  units: many(productUnits),
}));

export const productUnitsRelations = relations(productUnits, ({ one }) => ({
  product: one(products, { fields: [productUnits.productId], references: [products.id] }),
}));

export const servicesRelations = relations(services, ({ many }) => ({
  tiers: many(servicePrices),
  recipes: many(materialRecipes),
}));

export const servicePricesRelations = relations(servicePrices, ({ one }) => ({
  service: one(services, { fields: [servicePrices.serviceId], references: [services.id] }),
}));

export const materialRecipesRelations = relations(materialRecipes, ({ one }) => ({
  service: one(services, { fields: [materialRecipes.serviceId], references: [services.id] }),
  rawMaterial: one(rawMaterials, { fields: [materialRecipes.rawMaterialId], references: [rawMaterials.id] }),
}));

export const atkSalesRelations = relations(atkSales, ({ many }) => ({
  items: many(atkSaleItems),
  payments: many(payments),
}));

export const atkSaleItemsRelations = relations(atkSaleItems, ({ one }) => ({
  sale: one(atkSales, { fields: [atkSaleItems.atkSaleId], references: [atkSales.id] }),
}));

export const printingOrdersRelations = relations(printingOrders, ({ many }) => ({
  items: many(printingOrderItems),
  history: many(orderStatusHistory),
  payments: many(payments),
}));

export const printingOrderItemsRelations = relations(printingOrderItems, ({ one }) => ({
  order: one(printingOrders, { fields: [printingOrderItems.printingOrderId], references: [printingOrders.id] }),
}));

export const orderStatusHistoryRelations = relations(orderStatusHistory, ({ one }) => ({
  order: one(printingOrders, { fields: [orderStatusHistory.printingOrderId], references: [printingOrders.id] }),
}));

export const purchasesRelations = relations(purchases, ({ one, many }) => ({
  supplier: one(suppliers, { fields: [purchases.supplierId], references: [suppliers.id] }),
  items: many(purchaseItems),
}));

export const purchaseItemsRelations = relations(purchaseItems, ({ one }) => ({
  purchase: one(purchases, { fields: [purchaseItems.purchaseId], references: [purchases.id] }),
}));
