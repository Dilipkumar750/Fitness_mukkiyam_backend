import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import { SEED_DATA } from '../data/seedData.js';
import { MongoModels } from '../models/schemas.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const resolveDbPath = () => {
  const configured = process.env.DB_PATH || './data/database.json';
  return path.isAbsolute(configured)
    ? configured
    : path.resolve(__dirname, '..', configured);
};

let dbCache = null;
let mongoConnected = false;

export function isMongoConnected() {
  return mongoConnected && mongoose.connection.readyState === 1;
}

function initJsonFallback() {
  const dbPath = resolveDbPath();
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  if (!fs.existsSync(dbPath)) {
    const initial = structuredClone(SEED_DATA);
    fs.writeFileSync(dbPath, JSON.stringify(initial, null, 2), 'utf-8');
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
      fs.writeFileSync(dbPath, JSON.stringify(parsed, null, 2), 'utf-8');
    }

    dbCache = parsed;
    console.log(`[DB] Connected to local JSON datastore at ${dbPath}`);
    return dbCache;
  } catch (err) {
    console.error('[DB] Failed to read JSON datastore, re-seeding:', err.message);
    const fallback = structuredClone(SEED_DATA);
    fs.writeFileSync(dbPath, JSON.stringify(fallback, null, 2), 'utf-8');
    dbCache = fallback;
    return dbCache;
  }
}

async function seedMongoCollectionsIfEmpty() {
  for (const [key, Model] of Object.entries(MongoModels)) {
    const seedItems = SEED_DATA[key];
    if (!Array.isArray(seedItems) || seedItems.length === 0) continue;
    const count = await Model.countDocuments();
    if (count === 0) {
      await Model.insertMany(seedItems, { ordered: false }).catch(() => {});
      console.log(`[MongoDB] Seeded ${seedItems.length} records in "${key}"`);
    }
  }
}

export async function initDB() {
  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;

  if (mongoUri) {
    try {
      await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 6000,
      });
      mongoConnected = true;
      console.log(`[MongoDB] Connected to ${mongoose.connection.name}`);
      await seedMongoCollectionsIfEmpty();
      return { mode: 'mongodb' };
    } catch (err) {
      mongoConnected = false;
      console.warn(
        `[MongoDB] Connection unavailable (${err.message}). Falling back to local JSON datastore.`
      );
    }
  }

  initJsonFallback();
  return { mode: 'json' };
}

export function readDB() {
  if (!dbCache) {
    return initJsonFallback();
  }
  return dbCache;
}

export function writeDB(nextData) {
  const dbPath = resolveDbPath();
  const tempPath = `${dbPath}.tmp`;
  dbCache = nextData;
  fs.writeFileSync(tempPath, JSON.stringify(nextData, null, 2), 'utf-8');
  fs.renameSync(tempPath, dbPath);
  return dbCache;
}

