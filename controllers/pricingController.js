import { PricingModel } from '../models/index.js';
import { slugify } from '../models/BaseModel.js';
import { inferDurationDays, parseInrPrice } from '../utils/security.js';

const normalizeFeatures = (features) => {
  if (Array.isArray(features)) {
    return features.map((f) => String(f).trim()).filter(Boolean);
  }
  if (typeof features === 'string') {
    return features
      .split('\n')
      .map((f) => f.trim())
      .filter(Boolean);
  }
  return [];
};

export async function listPricing(req, res) {
  const { category } = req.query;
  const items = (
    await PricingModel.findAll((item) => {
      if (category && category !== 'all' && item.category !== category) return false;
      return true;
    })
  ).sort((a, b) => (a.order ?? 99) - (b.order ?? 99));

  return res.json({ success: true, data: items });
}

export async function createPricing(req, res) {
  const {
    category,
    name,
    duration,
    durationDays,
    amountInr,
    price,
    originalPrice,
    monthlyBreakdown,
    note,
    inverted,
    features,
    order,
  } = req.body || {};

  if (!name?.trim() || !duration?.trim() || !price?.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Plan name, duration, and price are required.',
    });
  }

  const baseId = slugify(`${category || 'workout'}-${name}`);
  const existing = await PricingModel.findById(baseId);
  const id = existing ? `${baseId}-${Date.now().toString().slice(-4)}` : baseId;
  const allPlans = await PricingModel.findAll();

  const created = await PricingModel.create({
    id,
    category: (category || 'workout').trim(),
    name: name.trim().toUpperCase(),
    duration: duration.trim(),
    durationDays: Number(durationDays) || inferDurationDays(duration),
    amountInr: Number(amountInr) || parseInrPrice(price),
    price: price.trim(),
    originalPrice: (originalPrice || '').trim(),
    monthlyBreakdown: (monthlyBreakdown || '').trim(),
    note: (note || '').trim(),
    inverted: Boolean(inverted),
    features: normalizeFeatures(features),
    order: Number(order) || allPlans.length + 1,
  });

  return res.status(201).json({ success: true, data: created });
}

export async function updatePricing(req, res) {
  const { id } = req.params;
  const body = req.body || {};

  const updates = {};
  if (body.category !== undefined) updates.category = String(body.category).trim();
  if (body.name !== undefined) updates.name = String(body.name).trim().toUpperCase();
  if (body.duration !== undefined) {
    updates.duration = String(body.duration).trim();
    if (body.durationDays === undefined) {
      updates.durationDays = inferDurationDays(updates.duration);
    }
  }
  if (body.durationDays !== undefined) updates.durationDays = Number(body.durationDays) || 30;
  if (body.price !== undefined) {
    updates.price = String(body.price).trim();
    if (body.amountInr === undefined) {
      updates.amountInr = parseInrPrice(updates.price);
    }
  }
  if (body.amountInr !== undefined) updates.amountInr = Number(body.amountInr) || 0;
  if (body.originalPrice !== undefined) updates.originalPrice = String(body.originalPrice).trim();
  if (body.monthlyBreakdown !== undefined)
    updates.monthlyBreakdown = String(body.monthlyBreakdown).trim();
  if (body.note !== undefined) updates.note = String(body.note).trim();
  if (body.inverted !== undefined) updates.inverted = Boolean(body.inverted);
  if (body.features !== undefined) updates.features = normalizeFeatures(body.features);
  if (body.order !== undefined) updates.order = Number(body.order) || 1;

  const updated = await PricingModel.updateById(id, updates);
  if (!updated) {
    return res.status(404).json({ success: false, message: 'Pricing plan not found.' });
  }
  return res.json({ success: true, data: updated });
}

export async function deletePricing(req, res) {
  const removed = await PricingModel.deleteById(req.params.id);
  if (!removed) {
    return res.status(404).json({ success: false, message: 'Pricing plan not found.' });
  }
  return res.json({ success: true, data: removed, message: 'Pricing plan deleted.' });
}
