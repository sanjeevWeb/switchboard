// import express from 'express';
// import { createServer } from 'node:http';
// import { config } from './config.js';

// const app = express();

// app.get('/healthz', (_req, res) => {
//   res.json({ ok: true });
// });

// // Everything else is yours.

// // A plain http server, so you can attach WebSockets to it.
// const server = createServer(app);
// server.listen(config.port, () => {
//   console.log(`server on http://localhost:${config.port}`);
// });



import express from 'express';
import { createServer } from 'node:http';

import { config } from './config.js';
import { getDb, pingMongo, closeMongo } from './db.js';
import { getRedis, pingRedis, closeRedis } from './redis.js';
import { ensureIndexes, seedWorkspaces } from './models/indexes.js';

const app = express();

// Readiness check: return success only when both dependencies respond.
app.get('/healthz', async (_req, res) => {
  try {
    await Promise.all([pingMongo(), pingRedis()]);
    res.status(200).json({ ok: true });
  } catch {
    res.status(503).json({ ok: false });
  }
});

// Attach WebSockets to this HTTP server later.
const server = createServer(app);

let isShuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (isShuttingDown) return;
  isShuttingDown = true;

  console.log(`${signal} received. Shutting down...`);

  server.close(async (error) => {
    if (error) {
      console.error('HTTP server shutdown error:', error);
    }

    const results = await Promise.allSettled([
      closeMongo(),
      closeRedis(),
    ]);

    for (const result of results) {
      if (result.status === 'rejected') {
        console.error('Dependency shutdown error:', result.reason);
      }
    }

    process.exitCode = error ? 1 : 0;
  });
}

process.once('SIGINT', () => {
  void shutdown('SIGINT');
});

process.once('SIGTERM', () => {
  void shutdown('SIGTERM');
});

// async function startServer(): Promise<void> {
//   // Do not accept traffic until required dependencies are available.
//   await Promise.all([
//     getDb(),
//     getRedis().ping(),
//   ]);

//   await new Promise<void>((resolve, reject) => {
//     server.once('error', reject);

//     server.listen(config.port, () => {
//       server.off('error', reject);
//       resolve();
//     });
//   });

//   console.log(`Server running on http://localhost:${config.port}`);
// }

async function startServer(): Promise<void> {
  const db = await getDb();

  await getRedis().ping();

  // Prepare the durable data model before accepting requests.
  await ensureIndexes(db);
  await seedWorkspaces(db);

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);

    server.listen(config.port, () => {
      server.off('error', reject);
      resolve();
    });
  });

  console.log(`Server running on http://localhost:${config.port}`);
}

startServer().catch(async (error: unknown) => {
  console.error('Server startup failed:', error);

  await Promise.allSettled([
    closeMongo(),
    closeRedis(),
  ]);

  process.exitCode = 1;
});
