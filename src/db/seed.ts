import { count } from 'drizzle-orm';
import { db } from './index.ts';
import {
  settings,
  suppliers,
  customers,
  productCategories,
  products,
  productUnits,
  rawMaterials,
  services,
  servicePrices,
  materialRecipes,
  atkSales,
  atkSaleItems,
  printingOrders,
  printingOrderItems,
  orderStatusHistory,
  payments,
  expenses,
} from './schema.ts';
import { getJakartaDateKey } from '../lib/formatters.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureSeedData(creatorUserId: string, creatorName: string) {
  if (seedPromise) return seedPromise;
  seedPromise = runSeedIfEmpty(creatorUserId, creatorName).finally(() => {
    seedPromise = null;
  });
  return seedPromise;
}

async function runSeedIfEmpty(creatorUserId: string, creatorName: string) {
  const existingServices = await db.select({ total: count() }).from(services);
  if (Number(existingServices[0]?.total ?? 0) > 0) {
    return;
  }

  await db.transaction(async (tx) => {
    // 1. Store Settings
    await tx
      .insert(settings)
      .values([
        {
          key: 'store_profile',
          value: {
            name: 'CAHAYA MEDIA',
            tagline: 'Toko Alat Tulis Kantor & Percetakan Digital',
            address: 'KRAJAN – KEPANJEN',
            hours: '08.00–19.00 WIB',
            phone: '0812-3456-7890',
            receiptFooter: 'Terima kasih telah mempercayakan kebutuhan cetak dan ATK Anda kepada CAHAYA MEDIA.',
          },
        },
        {
          key: 'printer_config',
          value: {
            defaultPaper: '80mm',
            autoPrint: false,
            usbBluetoothReady: true,
          },
        },
        {
          key: 'payment_methods',
          value: ['TUNAI', 'TRANSFER', 'QRIS'],
        },
      ])
      .onConflictDoNothing();

    // 2. Suppliers
    const insertedSuppliers = await tx
      .insert(suppliers)
      .values([
        {
          name: 'PT Sumber Kertas Malang',
          phone: '0341-555123',
          address: 'Jl. Soekarno Hatta, Malang',
          notes: 'Supplier utama kertas HVS, art paper, & bahan flexi',
        },
        {
          name: 'Distributor ATK Jaya Kepanjen',
          phone: '0813-5555-9999',
          address: 'Kepanjen, Kab. Malang',
          notes: 'Alat tulis sekolah & perlengkapan kantor grosir',
        },
      ])
      .returning();
    const supKertas = insertedSuppliers[0];
    const supAtk = insertedSuppliers[1];

    // 3. Customers
    const insertedCustomers = await tx
      .insert(customers)
      .values([
        { name: 'Pelanggan Umum', whatsapp: '-', address: 'Krajan – Kepanjen' },
        { name: 'SMKN 1 Kepanjen', whatsapp: '081234000111', address: 'Jl. Raya Kepanjen' },
        { name: 'Toko Berkah Tani', whatsapp: '085645000222', address: 'Pasar Kepanjen' },
        { name: 'Panitia Acara Desa Krajan', whatsapp: '082133000444', address: 'Krajan – Kepanjen' },
      ])
      .returning();
    const custUmum = insertedCustomers[0];
    const custSmk = insertedCustomers[1];
    const custBerkah = insertedCustomers[2];

    // 4. Product Categories
    const insertedCats = await tx
      .insert(productCategories)
      .values([
        { name: 'Alat Tulis' },
        { name: 'Kertas & Buku' },
        { name: 'Map & Amplop' },
        { name: 'Perlengkapan Kantor' },
      ])
      .returning();
    const catAlatTulis = insertedCats[0];
    const catKertas = insertedCats[1];
    const catMap = insertedCats[2];
    const catKantor = insertedCats[3];

    // 5. ATK Products & Multi-Unit Conversion
    const insertedProducts = await tx
      .insert(products)
      .values([
        {
          categoryId: catAlatTulis.id,
          supplierId: supAtk.id,
          code: 'ATK-001',
          barcode: '899000100001',
          name: 'Pulpen Standard AE7 Hitam',
          baseUnit: 'biji',
          costPrice: '1800',
          sellPrice: '2500',
          stockQty: '240',
          minStock: '24',
        },
        {
          categoryId: catAlatTulis.id,
          supplierId: supAtk.id,
          code: 'ATK-002',
          barcode: '899000100002',
          name: 'Pensil Faber-Castell 2B',
          baseUnit: 'biji',
          costPrice: '3500',
          sellPrice: '5000',
          stockQty: '120',
          minStock: '12',
        },
        {
          categoryId: catKertas.id,
          supplierId: supKertas.id,
          code: 'ATK-003',
          barcode: '899000100003',
          name: 'Buku Tulis Sinar Dunia 38 Lbr',
          baseUnit: 'pcs',
          costPrice: '2800',
          sellPrice: '4000',
          stockQty: '150',
          minStock: '20',
        },
        {
          categoryId: catKertas.id,
          supplierId: supKertas.id,
          code: 'ATK-004',
          barcode: '899000100004',
          name: 'Kertas HVS A4 75gr Sidu',
          baseUnit: 'lembar',
          costPrice: '90',
          sellPrice: '200',
          stockQty: '5000',
          minStock: '500',
        },
        {
          categoryId: catMap.id,
          supplierId: supAtk.id,
          code: 'ATK-005',
          barcode: '899000100005',
          name: 'Map Kertas Biola Folio',
          baseUnit: 'pcs',
          costPrice: '800',
          sellPrice: '1500',
          stockQty: '80',
          minStock: '15',
        },
        {
          categoryId: catAlatTulis.id,
          supplierId: supAtk.id,
          code: 'ATK-006',
          barcode: '899000100006',
          name: 'Spidol Snowman Permanent Hitam',
          baseUnit: 'pcs',
          costPrice: '6000',
          sellPrice: '8500',
          stockQty: '8',
          minStock: '10',
        },
        {
          categoryId: catAlatTulis.id,
          supplierId: supAtk.id,
          code: 'ATK-007',
          barcode: '899000100007',
          name: 'Penghapus Faber-Castell Kecil',
          baseUnit: 'biji',
          costPrice: '1500',
          sellPrice: '2500',
          stockQty: '60',
          minStock: '12',
        },
        {
          categoryId: catKantor.id,
          supplierId: supAtk.id,
          code: 'ATK-008',
          barcode: '899000100008',
          name: 'Penggaris Plastik Butterfly 30cm',
          baseUnit: 'pcs',
          costPrice: '2000',
          sellPrice: '3500',
          stockQty: '40',
          minStock: '10',
        },
        {
          categoryId: catMap.id,
          supplierId: supAtk.id,
          code: 'ATK-009',
          barcode: '899000100009',
          name: 'Amplop Putih Polos Jaya 90',
          baseUnit: 'lembar',
          costPrice: '250',
          sellPrice: '500',
          stockQty: '400',
          minStock: '100',
        },
      ])
      .returning();

    const pPulpen = insertedProducts[0];
    const pBuku = insertedProducts[2];
    const pHvs = insertedProducts[3];
    const pAmplop = insertedProducts[8];

    await tx.insert(productUnits).values([
      { productId: pPulpen.id, unitName: 'biji', conversionFactor: '1', sellPrice: '2500', barcode: '899000100001', isDefaultSale: true },
      { productId: pPulpen.id, unitName: 'pak', conversionFactor: '12', sellPrice: '27000', barcode: '899000100011', isDefaultSale: false },
      { productId: pPulpen.id, unitName: 'dus', conversionFactor: '144', sellPrice: '300000', barcode: '899000100144', isDefaultSale: false },
      { productId: pBuku.id, unitName: 'pcs', conversionFactor: '1', sellPrice: '4000', barcode: '899000100003', isDefaultSale: true },
      { productId: pBuku.id, unitName: 'pak', conversionFactor: '10', sellPrice: '36000', barcode: '899000100030', isDefaultSale: false },
      { productId: pHvs.id, unitName: 'lembar', conversionFactor: '1', sellPrice: '200', barcode: null, isDefaultSale: false },
      { productId: pHvs.id, unitName: 'rim', conversionFactor: '500', sellPrice: '52000', barcode: '899000100004', isDefaultSale: true },
      { productId: pAmplop.id, unitName: 'lembar', conversionFactor: '1', sellPrice: '500', barcode: null, isDefaultSale: true },
      { productId: pAmplop.id, unitName: 'pak', conversionFactor: '100', sellPrice: '32000', barcode: '899000100009', isDefaultSale: false },
    ]);

    // 6. Raw Materials (Bahan Baku Percetakan)
    const insertedRaw = await tx
      .insert(rawMaterials)
      .values([
        { supplierId: supKertas.id, code: 'BHN-001', name: 'Kertas HVS A4 75gr (Produksi)', unit: 'lembar', costPerUnit: '90', stockQty: '10000', minStock: '1000' },
        { supplierId: supKertas.id, code: 'BHN-002', name: 'Bahan Banner Flexi 280gr', unit: 'm2', costPerUnit: '9500', stockQty: '150', minStock: '25' },
        { supplierId: supKertas.id, code: 'BHN-003', name: 'Plastik Laminating A4/F4', unit: 'lembar', costPerUnit: '750', stockQty: '45', minStock: '50' },
        { supplierId: supKertas.id, code: 'BHN-004', name: 'Kawat Spiral Jilid', unit: 'pcs', costPerUnit: '2500', stockQty: '100', minStock: '15' },
        { supplierId: supKertas.id, code: 'BHN-005', name: 'Kertas Art Paper 150gr (Brosur)', unit: 'lembar', costPerUnit: '450', stockQty: '2000', minStock: '200' },
        { supplierId: supKertas.id, code: 'BHN-006', name: 'Lakban Jilid Hitam', unit: 'pcs', costPerUnit: '1200', stockQty: '80', minStock: '10' },
        { supplierId: supKertas.id, code: 'BHN-007', name: 'Tinta & Toner Mesin Cetak', unit: 'ml', costPerUnit: '450', stockQty: '2500', minStock: '300' },
      ])
      .returning();

    const rHvs = insertedRaw[0];
    const rFlexi = insertedRaw[1];
    const rLam = insertedRaw[2];
    const rSpiral = insertedRaw[3];
    const rArtPaper = insertedRaw[4];
    const rLakban = insertedRaw[5];

    // 7. 12 Layanan Percetakan & Add-ons
    const insertedServices = await tx
      .insert(services)
      .values([
        { code: 'SRV-FC', name: 'Fotokopi', pricingType: 'TIERED_QTY', basePrice: '300', unitLabel: 'lembar', isAddon: false },
        { code: 'SRV-PBW', name: 'Print Hitam Putih', pricingType: 'TIERED_QTY', basePrice: '500', unitLabel: 'lembar', isAddon: false },
        { code: 'SRV-PCLR', name: 'Print Warna', pricingType: 'TIERED_QTY', basePrice: '1500', unitLabel: 'lembar', isAddon: false },
        { code: 'SRV-BNR', name: 'Cetak Banner / Spanduk', pricingType: 'AREA_M2', basePrice: '25000', unitLabel: 'm2', isAddon: false },
        { code: 'SRV-BRS', name: 'Cetak Brosur', pricingType: 'CUSTOM', basePrice: '650', unitLabel: 'lembar', isAddon: false },
        { code: 'SRV-UND', name: 'Cetak Undangan', pricingType: 'CUSTOM', basePrice: '2500', unitLabel: 'pcs', isAddon: false },
        { code: 'SRV-LAM', name: 'Laminating', pricingType: 'FIXED', basePrice: '4000', unitLabel: 'lembar', isAddon: true },
        { code: 'SRV-JLK', name: 'Jilid Lakban', pricingType: 'FIXED', basePrice: '5000', unitLabel: 'buku', isAddon: true },
        { code: 'SRV-JSP', name: 'Jilid Spiral', pricingType: 'FIXED', basePrice: '12000', unitLabel: 'buku', isAddon: true },
        { code: 'SRV-PTG', name: 'Potong Kertas', pricingType: 'FIXED', basePrice: '5000', unitLabel: 'rim', isAddon: true },
        { code: 'SRV-DSN', name: 'Desain Grafis', pricingType: 'CUSTOM', basePrice: '25000', unitLabel: 'paket', isAddon: true },
        { code: 'SRV-CST', name: 'Layanan Cetak Custom', pricingType: 'CUSTOM', basePrice: '0', unitLabel: 'pcs', isAddon: false },
      ])
      .returning();

    const sFc = insertedServices[0];
    const sPbw = insertedServices[1];
    const sPclr = insertedServices[2];
    const sBnr = insertedServices[3];
    const sBrs = insertedServices[4];
    const sLam = insertedServices[6];
    const sJlk = insertedServices[7];
    const sJsp = insertedServices[8];

    // Tiered Pricing
    await tx.insert(servicePrices).values([
      { serviceId: sFc.id, tierName: '1–10 lembar', minQty: '1', maxQty: '10', pricePerUnit: '300' },
      { serviceId: sFc.id, tierName: '11–50 lembar', minQty: '11', maxQty: '50', pricePerUnit: '250' },
      { serviceId: sFc.id, tierName: '51–100 lembar', minQty: '51', maxQty: '100', pricePerUnit: '200' },
      { serviceId: sFc.id, tierName: '> 100 lembar', minQty: '101', maxQty: null, pricePerUnit: '175' },

      { serviceId: sPbw.id, tierName: '1–10 lembar', minQty: '1', maxQty: '10', pricePerUnit: '500' },
      { serviceId: sPbw.id, tierName: '11–50 lembar', minQty: '11', maxQty: '50', pricePerUnit: '400' },
      { serviceId: sPbw.id, tierName: '51–100 lembar', minQty: '51', maxQty: '100', pricePerUnit: '350' },
      { serviceId: sPbw.id, tierName: '> 100 lembar', minQty: '101', maxQty: null, pricePerUnit: '300' },

      { serviceId: sPclr.id, tierName: '1–10 lembar', minQty: '1', maxQty: '10', pricePerUnit: '1500' },
      { serviceId: sPclr.id, tierName: '11–50 lembar', minQty: '11', maxQty: '50', pricePerUnit: '1250' },
      { serviceId: sPclr.id, tierName: '51–100 lembar', minQty: '51', maxQty: '100', pricePerUnit: '1000' },
      { serviceId: sPclr.id, tierName: '> 100 lembar', minQty: '101', maxQty: null, pricePerUnit: '850' },
    ]);

    // BOM Recipes
    await tx.insert(materialRecipes).values([
      { serviceId: sFc.id, rawMaterialId: rHvs.id, qtyPerUnit: '1', wasteTolerancePct: '2' },
      { serviceId: sPbw.id, rawMaterialId: rHvs.id, qtyPerUnit: '1', wasteTolerancePct: '1' },
      { serviceId: sPclr.id, rawMaterialId: rHvs.id, qtyPerUnit: '1', wasteTolerancePct: '1' },
      { serviceId: sBnr.id, rawMaterialId: rFlexi.id, qtyPerUnit: '1', wasteTolerancePct: '5' },
      { serviceId: sBrs.id, rawMaterialId: rArtPaper.id, qtyPerUnit: '1', wasteTolerancePct: '3' },
      { serviceId: sLam.id, rawMaterialId: rLam.id, qtyPerUnit: '1', wasteTolerancePct: '0' },
      { serviceId: sJlk.id, rawMaterialId: rLakban.id, qtyPerUnit: '1', wasteTolerancePct: '0' },
      { serviceId: sJsp.id, rawMaterialId: rSpiral.id, qtyPerUnit: '1', wasteTolerancePct: '0' },
    ]);

    // 8. Seed initial demonstration activity (1 ATK Sale, 2 Printing Orders, 1 Expense)
    const todayCompact = getJakartaDateKey().replace(/-/g, '');
    const todayDate = getJakartaDateKey();

    const demoSale = await tx
      .insert(atkSales)
      .values({
        invoiceNo: `ATK-${todayCompact}-0001`,
        customerId: custUmum.id,
        customerName: custUmum.name,
        cashierId: creatorUserId,
        cashierName: creatorName,
        subtotal: '104000',
        discountAmount: '0',
        totalAmount: '104000',
        paidAmount: '110000',
        changeAmount: '6000',
        paymentMethod: 'TUNAI',
        paymentStatus: 'LUNAS',
      })
      .returning();

    await tx.insert(atkSaleItems).values({
      atkSaleId: demoSale[0].id,
      productId: pHvs.id,
      productName: pHvs.name,
      unitName: 'rim',
      qty: '2',
      baseQtyDeducted: '1000',
      unitPrice: '52000',
      discountAmount: '0',
      hppTotal: '90000',
      subtotal: '104000',
    });

    await tx.insert(payments).values({
      receiptNo: `PAY-${todayCompact}-0001`,
      sourceType: 'ATK_SALE',
      atkSaleId: demoSale[0].id,
      paymentType: 'FULL',
      paymentMethod: 'TUNAI',
      amount: '104000',
      tenderedAmount: '110000',
      changeAmount: '6000',
      status: 'VALID',
      receivedBy: creatorUserId,
      receivedByName: creatorName,
      notes: 'Pembelian Kertas HVS 2 Rim',
    });

    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const demoOrders = await tx
      .insert(printingOrders)
      .values([
        {
          orderNo: `ORD-${todayCompact}-0001`,
          customerId: custBerkah.id,
          customerName: custBerkah.name,
          customerWhatsapp: custBerkah.whatsapp,
          createdBy: creatorUserId,
          dueDate: tomorrow,
          productionStatus: 'PROSES_CETAK',
          paymentStatus: 'DP',
          subtotal: '175000',
          discountAmount: '0',
          totalAmount: '175000',
          paidAmount: '100000',
          remainingAmount: '75000',
          notes: 'Spanduk Promo Toko ukuran 3x2 meter + mata ayam',
        },
        {
          orderNo: `ORD-${todayCompact}-0002`,
          customerId: custSmk.id,
          customerName: custSmk.name,
          customerWhatsapp: custSmk.whatsapp,
          createdBy: creatorUserId,
          dueDate: new Date(),
          productionStatus: 'SIAP_DIAMBIL',
          paymentStatus: 'LUNAS',
          subtotal: '140000',
          discountAmount: '0',
          totalAmount: '140000',
          paidAmount: '140000',
          remainingAmount: '0',
          notes: 'Fotokopi modul 800 lembar',
        },
      ])
      .returning();

    await tx.insert(printingOrderItems).values([
      {
        printingOrderId: demoOrders[0].id,
        serviceId: sBnr.id,
        itemCategory: 'SERVICE',
        serviceName: 'Cetak Banner / Spanduk',
        printSize: '300 x 200 cm (6 m2)',
        materialType: 'Flexi China 280gr',
        qty: '1',
        widthM: '3',
        heightM: '2',
        designSpecs: 'Warna dominan biru & kuning, finishing mata ayam tiap sudut',
        designFileUrl: 'spanduk-berkah-tani-final.cdr',
        unitPrice: '150000',
        designFee: '25000',
        finishingFee: '0',
        discountAmount: '0',
        hppTotal: '59850',
        subtotal: '175000',
      },
      {
        printingOrderId: demoOrders[1].id,
        serviceId: sFc.id,
        itemCategory: 'SERVICE',
        serviceName: 'Fotokopi (> 100 lembar)',
        printSize: 'A4 Bolak-Balik',
        materialType: 'HVS A4 75gr',
        qty: '800',
        unitPrice: '175',
        designFee: '0',
        finishingFee: '0',
        discountAmount: '0',
        hppTotal: '73440',
        subtotal: '140000',
      },
    ]);

    await tx.insert(orderStatusHistory).values([
      {
        printingOrderId: demoOrders[0].id,
        fromStatus: null,
        toStatus: 'PESANAN_MASUK',
        changedBy: creatorUserId,
        changedByName: creatorName,
        notes: 'Pesanan masuk',
      },
      {
        printingOrderId: demoOrders[0].id,
        fromStatus: 'PESANAN_MASUK',
        toStatus: 'PROSES_CETAK',
        changedBy: creatorUserId,
        changedByName: creatorName,
        notes: 'File siap cetak',
      },
      {
        printingOrderId: demoOrders[1].id,
        fromStatus: null,
        toStatus: 'SIAP_DIAMBIL',
        changedBy: creatorUserId,
        changedByName: creatorName,
        notes: 'Selesai fotokopi & packing',
      },
    ]);

    await tx.insert(payments).values([
      {
        receiptNo: `PAY-${todayCompact}-0002`,
        sourceType: 'PRINTING_ORDER',
        printingOrderId: demoOrders[0].id,
        paymentType: 'DP',
        paymentMethod: 'TRANSFER',
        amount: '100000',
        tenderedAmount: '100000',
        changeAmount: '0',
        status: 'VALID',
        receivedBy: creatorUserId,
        receivedByName: creatorName,
        notes: `DP ${demoOrders[0].orderNo}`,
      },
      {
        receiptNo: `PAY-${todayCompact}-0003`,
        sourceType: 'PRINTING_ORDER',
        printingOrderId: demoOrders[1].id,
        paymentType: 'FULL',
        paymentMethod: 'QRIS',
        amount: '140000',
        tenderedAmount: '140000',
        changeAmount: '0',
        status: 'VALID',
        receivedBy: creatorUserId,
        receivedByName: creatorName,
        notes: `Lunas ${demoOrders[1].orderNo}`,
      },
    ]);

    await tx.insert(expenses).values({
      expenseDate: todayDate,
      category: 'Listrik',
      description: 'Token listrik operasional toko Krajan – Kepanjen',
      amount: '50000',
      paymentMethod: 'TUNAI',
      createdBy: creatorUserId,
    });
  });
}
