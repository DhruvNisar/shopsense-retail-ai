import 'dotenv/config';
import { createApp } from './app.js';
import { initStorage } from './storage.js';

const PORT = Number(process.env.PORT) || 8080;

async function start() {
  await initStorage();
  const app = createApp();
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ShopSense server listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start ShopSense server:', err);
  process.exit(1);
});
