import { Router } from 'express';
import { eq, isNull, desc, asc } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  products,
  productUnits,
  productCategories,
  rawMaterials,
  stockMovements,
  services,
  servicePrices,
  materialRecipes,
} from '../../db/schema.ts';
import { requireAuth, requireRole, type AuthRequest } from '../middleware/auth.ts';

const router = Router();

// --- CATEGORIES ---
router.get('/categories', requireAuth, async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(productCategories)
      .where(isNull(productCategories.deletedAt))
      .orderBy(asc(productCategories.name));
    res.json({ categories: rows });
  } catch (error) {
    res.status(500).json({ error: 'Gagal memuat kategori produk.' });
  }
});

router.post('/categories', requireAuth, requireRole(['ADMIN']), async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    if (!name) return res.status(400).json({ error: 'Nama kategori wajib diisi.' });
    const created = await db.insert(productCategories).values({ name }).returning();
    res.status(201).json({ category: created[0] });
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Gagal menambah kategori.' });
  }
});

// --- ATK PRODUCTS & MULTI-UNIT ---
router.get('/products', requireAuth, async (_req, res) => {
  try {
    const [allProds, allUnits, allCats] = await Promise.all([
      db.select().from(products).where(isNull(products.deletedAt)).orderBy(asc(products.name)),
      db.select().from(productUnits).orderBy(asc(productUnits.conversionFactor)),
      db.select().from(productCategories).where(isNull(productCategories.deletedAt)),
    ]);

    const catMap = new Map(allCats.map((c) => [c.id, c.name]));
    const unitMap = new Map<string, typeof allUnits>();
    for (const u of allUnits) {
      const arr = unitMap.get(u.productId) || [];
      arr.push(u);
      unitMap.set(u.productId, arr);
    }

    const enriched = allProds.map((p) => ({
      ...p,
      categoryName: p.categoryId ? catMap.get(p.categoryId) || '-' : '-',
      units: unitMap.get(p.id) || [],
    }));
    res.json({ products: enriched });
  } catch (error) {
    res.status(500).json({ error: 'Gagal memuat data produk ATK.' });
  }
});

router.post('/products', requireAuth, requireRole(['ADMIN']), async (req: AuthRequest, res) => {
  try {
    const user = req.appUser!;
    const {
      categoryId,
      supplierId,
      code,
      barcode,
      name,
      baseUnit,
      costPrice,
      sellPrice,
      stockQty = 0,
      minStock = 5,
      units = [],
    } = req.body;

    if (!code || !name || !baseUnit) {
      return res.status(400).json({ error: 'Kode, nama produk, dan satuan dasar wajib diisi.' });
    }

    const created = await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(products)
        .values({
          categoryId: categoryId ? Number(categoryId) : null,
          supplierId: supplierId || null,
          code: String(code).trim(),
          barcode: barcode ? String(barcode).trim() : null,
          name: String(name).trim(),
          baseUnit: String(baseUnit).trim(),
          costPrice: String(Number(costPrice || 0)),
          sellPrice: String(Number(sellPrice || 0)),
          stockQty: String(Number(stockQty || 0)),
          minStock: String(Number(minStock || 5)),
        })
        .returning();

      const prod = inserted[0];

      // Always create base unit row if custom units don't include factor 1
      const hasBaseUnit = units.some((u: any) => Number(u.conversionFactor) === 1);
      const unitRows = hasBaseUnit
        ? units
        : [
            {
              unitName: baseUnit,
              conversionFactor: 1,
              sellPrice: Number(sellPrice || 0),
              barcode: barcode || null,
              isDefaultSale: true,
            },
            ...units,
          ];

      for (const u of unitRows) {
        if (!u.unitName) continue;
        await tx.insert(productUnits).values({
          productId: prod.id,
          unitName: String(u.unitName).trim(),
          conversionFactor: String(Math.max(0.0001, Number(u.conversionFactor || 1))),
          sellPrice: String(Number(u.sellPrice || 0)),
          barcode: u.barcode ? String(u.barcode).trim() : null,
          isDefaultSale: Boolean(u.isDefaultSale),
        });
      }

      if (Number(stockQty) > 0) {
        await tx.insert(stockMovements).values({
          itemType: 'PRODUCT',
          productId: prod.id,
          movementType: 'ADJUSTMENT',
          qtyChange: String(Number(stockQty)),
          stockAfter: String(Number(stockQty)),
          referenceType: 'MANUAL',
          notes: 'Stok awal produk baru',
          createdBy: user.id,
        });
      }

      return prod;
    });

    res.status(201).json({ product: created });
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Gagal menambah produk ATK.' });
  }
});

router.put('/products/:id', requireAuth, requireRole(['ADMIN']), async (req, res) => {
  try {
    const prodId = String(req.params.id);
    const {
      categoryId,
      supplierId,
      code,
      barcode,
      name,
      baseUnit,
      costPrice,
      sellPrice,
      minStock,
      units,
    } = req.body;

    const updated = await db.transaction(async (tx) => {
      const rows = await tx
        .update(products)
        .set({
          categoryId: categoryId ? Number(categoryId) : null,
          supplierId: supplierId || null,
          code: String(code).trim(),
          barcode: barcode ? String(barcode).trim() : null,
          name: String(name).trim(),
          baseUnit: String(baseUnit).trim(),
          costPrice: String(Number(costPrice || 0)),
          sellPrice: String(Number(sellPrice || 0)),
          minStock: String(Number(minStock || 5)),
          updatedAt: new Date(),
        })
        .where(eq(products.id, prodId))
        .returning();

      if (rows.length === 0) throw new Error('Produk tidak ditemukan.');

      if (Array.isArray(units)) {
        await tx.delete(productUnits).where(eq(productUnits.productId, prodId));
        for (const u of units) {
          if (!u.unitName) continue;
          await tx.insert(productUnits).values({
            productId: prodId,
            unitName: String(u.unitName).trim(),
            conversionFactor: String(Math.max(0.0001, Number(u.conversionFactor || 1))),
            sellPrice: String(Number(u.sellPrice || 0)),
            barcode: u.barcode ? String(u.barcode).trim() : null,
            isDefaultSale: Boolean(u.isDefaultSale),
          });
        }
      }
      return rows[0];
    });

    res.json({ product: updated });
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Gagal memperbarui produk.' });
  }
});

router.post('/products/:id/adjust-stock', requireAuth, requireRole(['ADMIN']), async (req: AuthRequest, res) => {
  try {
    const user = req.appUser!;
    const prodId = String(req.params.id);
    const { qtyChange, notes } = req.body;
    const delta = Number(qtyChange || 0);
    if (delta === 0) return res.status(400).json({ error: 'Perubahan stok tidak boleh 0.' });

    const result = await db.transaction(async (tx) => {
      const rows = await tx.select().from(products).where(eq(products.id, prodId)).for('update');
      if (rows.length === 0) throw new Error('Produk tidak ditemukan.');
      const nextStock = Math.max(0, Number(rows[0].stockQty) + delta);
      await tx
        .update(products)
        .set({ stockQty: String(nextStock), updatedAt: new Date() })
        .where(eq(products.id, prodId));

      await tx.insert(stockMovements).values({
        itemType: 'PRODUCT',
        productId: prodId,
        movementType: 'ADJUSTMENT',
        qtyChange: String(delta),
        stockAfter: String(nextStock),
        referenceType: 'MANUAL',
        notes: notes || 'Penyesuaian stok manual',
        createdBy: user.id,
      });

      return { stockAfter: nextStock };
    });

    res.json(result);
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Gagal menyesuaikan stok.' });
  }
});

router.delete('/products/:id', requireAuth, requireRole(['ADMIN']), async (req, res) => {
  try {
    await db
      .update(products)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(eq(products.id, String(req.params.id)));
    res.json({ deleted: true });
  } catch (error) {
    res.status(500).json({ error: 'Gagal menghapus produk.' });
  }
});

// --- RAW MATERIALS (BAHAN BAKU PERCETAKAN) ---
router.get('/raw-materials', requireAuth, async (_req, res) => {
  try {
    const [materials, movements] = await Promise.all([
      db.select().from(rawMaterials).where(isNull(rawMaterials.deletedAt)).orderBy(asc(rawMaterials.name)),
      db.select().from(stockMovements).orderBy(desc(stockMovements.createdAt)).limit(100),
    ]);
    res.json({ rawMaterials: materials, movements });
  } catch (error) {
    res.status(500).json({ error: 'Gagal memuat data bahan baku.' });
  }
});

router.post('/raw-materials', requireAuth, requireRole(['ADMIN']), async (req: AuthRequest, res) => {
  try {
    const user = req.appUser!;
    const { code, name, unit, costPerUnit, stockQty = 0, minStock = 10, supplierId } = req.body;
    if (!code || !name || !unit) {
      return res.status(400).json({ error: 'Kode, nama bahan, dan satuan wajib diisi.' });
    }
    const created = await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(rawMaterials)
        .values({
          supplierId: supplierId || null,
          code: String(code).trim(),
          name: String(name).trim(),
          unit: String(unit).trim(),
          costPerUnit: String(Number(costPerUnit || 0)),
          stockQty: String(Number(stockQty || 0)),
          minStock: String(Number(minStock || 10)),
        })
        .returning();
      if (Number(stockQty) > 0) {
        await tx.insert(stockMovements).values({
          itemType: 'RAW_MATERIAL',
          rawMaterialId: inserted[0].id,
          movementType: 'ADJUSTMENT',
          qtyChange: String(Number(stockQty)),
          stockAfter: String(Number(stockQty)),
          referenceType: 'MANUAL',
          notes: 'Stok awal bahan baku',
          createdBy: user.id,
        });
      }
      return inserted[0];
    });
    res.status(201).json({ rawMaterial: created });
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Gagal menambah bahan baku.' });
  }
});

router.post('/raw-materials/:id/adjust', requireAuth, requireRole(['ADMIN', 'PRODUCTION']), async (req: AuthRequest, res) => {
  try {
    const user = req.appUser!;
    const matId = String(req.params.id);
    const { qtyChange, movementType = 'ADJUSTMENT', notes } = req.body;
    const delta = Number(qtyChange || 0);
    if (delta === 0) return res.status(400).json({ error: 'Jumlah perubahan tidak boleh 0.' });

    const result = await db.transaction(async (tx) => {
      const rows = await tx.select().from(rawMaterials).where(eq(rawMaterials.id, matId)).for('update');
      if (rows.length === 0) throw new Error('Bahan baku tidak ditemukan.');
      const nextStock = Number(rows[0].stockQty) + delta;
      if (nextStock < 0) throw new Error('Stok bahan baku tidak boleh negatif.');

      await tx
        .update(rawMaterials)
        .set({ stockQty: String(nextStock), updatedAt: new Date() })
        .where(eq(rawMaterials.id, matId));

      await tx.insert(stockMovements).values({
        itemType: 'RAW_MATERIAL',
        rawMaterialId: matId,
        movementType,
        qtyChange: String(delta),
        stockAfter: String(nextStock),
        referenceType: 'MANUAL',
        notes: notes || 'Penyesuaian bahan baku',
        createdBy: user.id,
      });

      return { stockAfter: nextStock };
    });

    res.json(result);
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Gagal menyesuaikan stok bahan baku.' });
  }
});

router.delete('/raw-materials/:id', requireAuth, requireRole(['ADMIN']), async (req, res) => {
  try {
    await db
      .update(rawMaterials)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(eq(rawMaterials.id, String(req.params.id)));
    res.json({ deleted: true });
  } catch (error) {
    res.status(500).json({ error: 'Gagal menghapus bahan baku.' });
  }
});

// --- SERVICES, TIERS & BOM RECIPES ---
router.get('/services', requireAuth, async (_req, res) => {
  try {
    const [allServices, allTiers, allRecipes, allRaw] = await Promise.all([
      db.select().from(services).where(isNull(services.deletedAt)).orderBy(asc(services.code)),
      db.select().from(servicePrices).orderBy(asc(servicePrices.minQty)),
      db.select().from(materialRecipes),
      db.select().from(rawMaterials).where(isNull(rawMaterials.deletedAt)),
    ]);

    const rawMap = new Map(allRaw.map((r) => [r.id, r]));
    const tiersMap = new Map<string, typeof allTiers>();
    for (const t of allTiers) {
      const arr = tiersMap.get(t.serviceId) || [];
      arr.push(t);
      tiersMap.set(t.serviceId, arr);
    }

    const recipeMap = new Map<string, any[]>();
    for (const rec of allRecipes) {
      const arr = recipeMap.get(rec.serviceId) || [];
      const mat = rawMap.get(rec.rawMaterialId);
      arr.push({
        ...rec,
        materialName: mat?.name || '-',
        materialUnit: mat?.unit || '-',
      });
      recipeMap.set(rec.serviceId, arr);
    }

    const enriched = allServices.map((s) => ({
      ...s,
      tiers: tiersMap.get(s.id) || [],
      recipes: recipeMap.get(s.id) || [],
    }));
    res.json({ services: enriched });
  } catch (error) {
    res.status(500).json({ error: 'Gagal memuat layanan percetakan.' });
  }
});

router.put('/services/:id', requireAuth, requireRole(['ADMIN']), async (req, res) => {
  try {
    const serviceId = String(req.params.id);
    const { basePrice, tiers, recipes } = req.body;

    await db.transaction(async (tx) => {
      if (basePrice !== undefined) {
        await tx
          .update(services)
          .set({ basePrice: String(Number(basePrice)), updatedAt: new Date() })
          .where(eq(services.id, serviceId));
      }

      if (Array.isArray(tiers)) {
        await tx.delete(servicePrices).where(eq(servicePrices.serviceId, serviceId));
        for (const t of tiers) {
          await tx.insert(servicePrices).values({
            serviceId,
            tierName: t.tierName,
            minQty: String(Number(t.minQty)),
            maxQty: t.maxQty !== null && t.maxQty !== '' ? String(Number(t.maxQty)) : null,
            pricePerUnit: String(Number(t.pricePerUnit)),
          });
        }
      }

      if (Array.isArray(recipes)) {
        await tx.delete(materialRecipes).where(eq(materialRecipes.serviceId, serviceId));
        for (const r of recipes) {
          if (!r.rawMaterialId) continue;
          await tx.insert(materialRecipes).values({
            serviceId,
            rawMaterialId: r.rawMaterialId,
            qtyPerUnit: String(Number(r.qtyPerUnit || 1)),
            wasteTolerancePct: String(Number(r.wasteTolerancePct || 0)),
          });
        }
      }
    });

    res.json({ updated: true });
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Gagal memperbarui pengaturan jasa cetak.' });
  }
});

export default router;
