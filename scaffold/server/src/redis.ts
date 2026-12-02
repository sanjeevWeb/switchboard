// import { Redis } from 'ioredis';
// import { config } from './config.js';

// let redis: Redis | undefined;

// // Connects on first use. Call from anywhere: const redis = getRedis();
// export function getRedis(): Redis {
//   if (!redis) redis = new Redis(config.redisUrl, { lazyConnect: false, maxRetriesPerRequest: 2 });
//   return redis;
// }



import { Redis } from 'ioredis';
import { config } from './config.js';

let redis: Redis | undefined;

// One shared Redis client per application process.
export function getRedis(): Redis {
  if (!redis) {
    redis = new Redis(config.redisUrl, {
      lazyConnect: false,
      maxRetriesPerRequest: 2,
    });

    redis.on('error', (error: Error) => {
      console.error('Redis connection error:', error.message);
    });
  }

  return redis;
}

export async function pingRedis(): Promise<void> {
  await getRedis().ping();
}

export async function closeRedis(): Promise<void> {
  const currentRedis = redis;
  redis = undefined;

  if (!currentRedis) return;

  if (currentRedis.status === 'ready') {
    await currentRedis.quit();
  } else {
    currentRedis.disconnect();
  }
}
