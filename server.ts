import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';

import { requireAuth, type AuthRequest } from './src/server/middleware/auth.ts';
import { ensureSeedData } from './src/db/seed.ts';
import { db } from './src/db/index.ts';
import { settings } from './src/db/schema.ts';

import dashboardRoutes from './src/server/routes/dashboard.ts';
import atkSalesRoutes from './src/server/routes/atkSales.ts';
import printingOrdersRoutes from './src/server/routes/printingOrders.ts';
import paymentsRoutes from './src/server/routes/payments.ts';
import inventoryRoutes from './src/server/routes/inventory.ts';
import partnersRoutes from './src/server/routes/partners.ts';
import financeRoutes from './src/server/routes/finance.ts';
import settingsRoutes from './src/server/routes/settings.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '5mb' }));

  // Healthcheck
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'cahaya-media-pos' });
  });

  // Authenticated Bootstrap: Sync user, seed initial catalog if empty, and load store profile
  app.get('/api/bootstrap', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.appUser!;
      await ensureSeedData(user.id, user.fullName);

      const settingRows = await db.select().from(settings);
      const settingsMap: Record<string, any> = {};
      for (const s of settingRows) {
        settingsMap[s.key] = s.value;
      }

      res.json({
        user,
        settings: settingsMap,
      });
    } catch (error) {
      console.error('Bootstrap error:', error);
      res.status(500).json({ error: 'Gagal memuat konfigurasi awal toko.' });
    }
  });

  // Mount domain routes
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/atk-sales', atkSalesRoutes);
  app.use('/api/printing-orders', printingOrdersRoutes);
  app.use('/api/payments', paymentsRoutes);
  app.use('/api', inventoryRoutes);
  app.use('/api', partnersRoutes);
  app.use('/api', financeRoutes);
  app.use('/api/settings', settingsRoutes);

  // Vite dev middleware or static production build
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CAHAYA MEDIA server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
