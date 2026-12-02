// import { MongoClient, type Db } from 'mongodb';
// import { config } from './config.js';

// let client: MongoClient | undefined;

// // Connects on first use. Call from anywhere: const db = await getDb();
// export async function getDb(): Promise<Db> {
//   if (!client) {
//     client = new MongoClient(config.mongoUrl);
//     await client.connect();
//   }
//   return client.db();
// }



import { MongoClient, type Db } from 'mongodb';
import { config } from './config.js';

let client: MongoClient | undefined;
let dbPromise: Promise<Db> | undefined;

// Create only one MongoDB client, even when several requests arrive together.
export function getDb(): Promise<Db> {
  if (!dbPromise) {
    const newClient = new MongoClient(config.mongoUrl);
    client = newClient;

    dbPromise = newClient
      .connect()
      .then(() => newClient.db())
      .catch(async (error: unknown) => {
        // Allow a later call to retry after a failed connection.
        if (client === newClient) {
          client = undefined;
          dbPromise = undefined;
        }

        await newClient.close().catch(() => undefined);
        throw error;
      });
  }

  return dbPromise;
}

export async function pingMongo(): Promise<void> {
  const db = await getDb();
  await db.command({ ping: 1 });
}

export async function closeMongo(): Promise<void> {
  const currentClient = client;
  const pendingConnection = dbPromise;

  client = undefined;
  dbPromise = undefined;

  if (!currentClient) return;

  // Wait for an in-progress connection attempt before closing the client.
  if (pendingConnection) {
    await pendingConnection.catch(() => undefined);
  }

  await currentClient.close();
}
