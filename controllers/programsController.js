import { ProgramModel } from '../models/index.js';
import { slugify } from '../models/BaseModel.js';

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

export async function listPrograms(req, res) {
  const { category, includeInactive } = req.query;
  const items = (
    await ProgramModel.findAll((item) => {
      if (includeInactive !== 'true' && item.isActive === false) return false;
      if (category && category !== 'all' && item.category !== category) return false;
      return true;
    })
  ).sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  return res.json({ success: true, data: items });
}

export async function createProgram(req, res) {
  const { title, headline, desc, category, intensity, duration, image, features, isActive, order } =
    req.body || {};

  if (!title?.trim() || !headline?.trim() || !desc?.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Title, headline, and description are required.',
    });
  }

  const baseId = slugify(title) || `prog-${Date.now()}`;
  const existing = await ProgramModel.findById(baseId);
  const id = existing ? `${baseId}-${Date.now().toString().slice(-4)}` : baseId;
  const allPrograms = await ProgramModel.findAll();

  const created = await ProgramModel.create({
    id,
    title: title.trim(),
    headline: headline.trim(),
    desc: desc.trim(),
    category: (category || 'burn').trim(),
    intensity: (intensity || 'Moderate').trim(),
    duration: (duration || '45 Mins').trim(),
    image: (image || '/src/assets/images/program_hiit_strength_1796481094490.jpg').trim(),
    features: normalizeFeatures(features),
    isActive: isActive !== false,
    order: Number(order) || allPrograms.length + 1,
  });

  return res.status(201).json({ success: true, data: created });
}

export async function updateProgram(req, res) {
  const { id } = req.params;
  const body = req.body || {};

  const updates = {};
  if (body.title !== undefined) updates.title = String(body.title).trim();
  if (body.headline !== undefined) updates.headline = String(body.headline).trim();
  if (body.desc !== undefined) updates.desc = String(body.desc).trim();
  if (body.category !== undefined) updates.category = String(body.category).trim();
  if (body.intensity !== undefined) updates.intensity = String(body.intensity).trim();
  if (body.duration !== undefined) updates.duration = String(body.duration).trim();
  if (body.image !== undefined) updates.image = String(body.image).trim();
  if (body.features !== undefined) updates.features = normalizeFeatures(body.features);
  if (body.isActive !== undefined) updates.isActive = Boolean(body.isActive);
  if (body.order !== undefined) updates.order = Number(body.order) || 1;

  const updated = await ProgramModel.updateById(id, updates);
  if (!updated) {
    return res.status(404).json({ success: false, message: 'Program not found.' });
  }
  return res.json({ success: true, data: updated });
}

export async function deleteProgram(req, res) {
  const removed = await ProgramModel.deleteById(req.params.id);
  if (!removed) {
    return res.status(404).json({ success: false, message: 'Program not found.' });
  }
  return res.json({ success: true, data: removed, message: 'Program deleted.' });
}
