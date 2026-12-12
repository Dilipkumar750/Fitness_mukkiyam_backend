import crypto from 'crypto';
import { isMongoConnected, readDB, writeDB } from '../config/db.js';
import { MongoModels } from './schemas.js';

export function slugify(text = '') {
  return String(text)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function stripMongoInternal(doc) {
  if (!doc) return null;
  const obj = { ...doc };
  delete obj._id;
  delete obj.__v;
  return obj;
}

export function createCollectionModel(collectionKey, idPrefix) {
  const getMongoModel = () => MongoModels[collectionKey];

  return {
    async findAll(filterFn = null) {
      if (isMongoConnected()) {
        const docs = await getMongoModel().find({}).lean();
        const cleaned = docs.map(stripMongoInternal);
        return filterFn ? cleaned.filter(filterFn) : cleaned;
      }

      const db = readDB();
      const items = db[collectionKey] || [];
      return filterFn ? items.filter(filterFn) : [...items];
    },

    async findById(id) {
      if (isMongoConnected()) {
        const doc = await getMongoModel().findOne({ id }).lean();
        return stripMongoInternal(doc);
      }

      const db = readDB();
      const items = db[collectionKey] || [];
      return items.find((item) => item.id === id) || null;
    },

    async findOne(predicate) {
      if (isMongoConnected()) {
        const docs = await getMongoModel().find({}).lean();
        const found = docs.map(stripMongoInternal).find(predicate);
        return found || null;
      }

      const db = readDB();
      const items = db[collectionKey] || [];
      return items.find(predicate) || null;
    },

    async create(payload, { prepend = false } = {}) {
      const now = new Date().toISOString();
      const generatedId =
        payload.id || `${idPrefix}-${crypto.randomBytes(4).toString('hex')}`;

      const record = {
        ...payload,
        id: generatedId,
        createdAt: payload.createdAt || now,
        updatedAt: now,
      };

      if (isMongoConnected()) {
        const doc = await getMongoModel().create(record);
        return stripMongoInternal(doc.toObject());
      }

      const db = readDB();
      const items = db[collectionKey] || [];
      const nextItems = prepend ? [record, ...items] : [...items, record];
      writeDB({ ...db, [collectionKey]: nextItems });
      return record;
    },

    async updateById(id, updates) {
      const nextUpdates = {
        ...updates,
        updatedAt: new Date().toISOString(),
      };
      delete nextUpdates.id;
      delete nextUpdates._id;

      if (isMongoConnected()) {
        const doc = await getMongoModel()
          .findOneAndUpdate({ id }, { $set: nextUpdates }, { returnDocument: 'after' })
          .lean();
        return stripMongoInternal(doc);
      }

      const db = readDB();
      const items = db[collectionKey] || [];
      const index = items.findIndex((item) => item.id === id);
      if (index === -1) return null;

      const updated = {
        ...items[index],
        ...nextUpdates,
        id: items[index].id,
      };

      const nextItems = [...items];
      nextItems[index] = updated;
      writeDB({ ...db, [collectionKey]: nextItems });
      return updated;
    },

    async deleteById(id) {
      if (isMongoConnected()) {
        const doc = await getMongoModel().findOneAndDelete({ id }).lean();
        return stripMongoInternal(doc);
      }

      const db = readDB();
      const items = db[collectionKey] || [];
      const index = items.findIndex((item) => item.id === id);
      if (index === -1) return null;

      const removed = items[index];
      const nextItems = items.filter((item) => item.id !== id);
      writeDB({ ...db, [collectionKey]: nextItems });
      return removed;
    },
  };
}
