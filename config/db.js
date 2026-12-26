import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import { SEED_DATA } from '../data/seedData.js';
import { MongoModels } from '../models/schemas.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

const resolveDbPath = () => {
  const configured = process.env.DB_PATH;
  if (configured) {
    return path.isAbsolute(configured)
      ? configured
      : path.resolve(__dirname, '..', configured);
  }
  if (isServerless) {
    return path.join(os.tmpdir(), 'fitness-mukkiyam-db.json');
  }
  return path.resolve(__dirname, '..', 'data', 'database.json');
};

let dbCache = null;
let mongoConnected = false;
let mongoSeeded = false;
let initPromise = null;
let lastMongoFailureAt = 0;
const MONGO_RETRY_COOLDOWN_MS = 60_000;

export function isMongoConnected() {
  return mongoConnected && mongoose.connection.readyState === 1;
}

function tryPersistJson(dbPath, data) {
  try {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tempPath = `${dbPath}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(tempPath, dbPath);
  } catch (err) {
    console.warn(`[DB] Unable to persist JSON file (${err.code || err.message}), keeping in-memory cache.`);
  }
}

function initJsonFallback() {
  if (dbCache) return dbCache;

  const dbPath = resolveDbPath();

  if (!fs.existsSync(dbPath)) {
    const initial = structuredClone(SEED_DATA);
    tryPersistJson(dbPath, initial);
    dbCache = initial;
    console.log(`[DB] Seeded local JSON datastore at ${dbPath}`);
    return dbCache;
  }

  try {
    const raw = fs.readFileSync(dbPath, 'utf-8');
    const parsed = JSON.parse(raw);
    let dirty = false;

    for (const key of Object.keys(SEED_DATA)) {
      if (!Array.isArray(parsed[key])) {
        parsed[key] = structuredClone(SEED_DATA[key]);
        dirty = true;
      }
    }

    if (dirty) {
      tryPersistJson(dbPath, parsed);
    }

    dbCache = parsed;
    console.log(`[DB] Connected to local JSON datastore at ${dbPath}`);
    return dbCache;
  } catch (err) {
    console.error('[DB] Failed to read JSON datastore, re-seeding:', err.message);
    const fallback = structuredClone(SEED_DATA);
    tryPersistJson(dbPath, fallback);
    dbCache = fallback;
    return dbCache;
  }
}

async function seedMongoCollectionsIfEmpty() {
  if (mongoSeeded) return;
  for (const [key, Model] of Object.entries(MongoModels)) {
    const seedItems = SEED_DATA[key];
    if (!Array.isArray(seedItems) || seedItems.length === 0) continue;
    const count = await Model.countDocuments();
    if (count === 0) {
      await Model.insertMany(seedItems, { ordered: false }).catch(() => {});
      console.log(`[MongoDB] Seeded ${seedItems.length} records in "${key}"`);
    }
  }
  mongoSeeded = true;
}

async function mergeFallbackRecordsToMongo() {
  if (!dbCache) return;
  const runtimeKeys = ['members', 'payments', 'inquiries', 'users', 'progressLogs', 'workoutLogs'];
  for (const key of runtimeKeys) {
    const Model = MongoModels[key];
    const items = dbCache[key];
    if (!Model || !Array.isArray(items) || items.length === 0) continue;
    for (const item of items) {
      if (!item?.id) continue;
      await Model.updateOne({ id: item.id }, { $setOnInsert: item }, { upsert: true }).catch(
        () => {}
      );
    }
  }
}

export async function initDB() {
  if (isMongoConnected()) {
    return { mode: 'mongodb' };
  }

  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;
    const canTryMongo =
      Boolean(mongoUri) &&
      (!lastMongoFailureAt || Date.now() - lastMongoFailureAt > MONGO_RETRY_COOLDOWN_MS);

    if (canTryMongo) {
      try {
        await mongoose.connect(mongoUri, {
          serverSelectionTimeoutMS: 5000,
        });
        mongoConnected = true;
        lastMongoFailureAt = 0;
        console.log(`[MongoDB] Connected to ${mongoose.connection.name}`);
        await seedMongoCollectionsIfEmpty();
        await mergeFallbackRecordsToMongo();
        return { mode: 'mongodb' };
      } catch (err) {
        mongoConnected = false;
        lastMongoFailureAt = Date.now();
        console.warn(
          `[MongoDB] Connection unavailable (${err.message}). Falling back to local JSON datastore.`
        );
      }
    }

    initJsonFallback();
    return { mode: 'json' };
  })();

  try {
    return await initPromise;
  } finally {
    initPromise = null;
  }
}

export function readDB() {
  if (!dbCache) {
    return initJsonFallback();
  }
  return dbCache;
}

export function writeDB(nextData) {
  const dbPath = resolveDbPath();
  dbCache = nextData;
  tryPersistJson(dbPath, nextData);
  return dbCache;
}

