import { TrainingPlanModel } from '../models/index.js';
import { slugify } from '../models/BaseModel.js';

const normalizeList = (val) => {
  if (Array.isArray(val)) return val.map((v) => String(v).trim()).filter(Boolean);
  if (typeof val === 'string') {
    return val
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean);
  }
  return [];
};

const normalizePhases = (phases) => {
  if (!Array.isArray(phases)) return [];
  return phases
    .filter((p) => p && (p.week || p.focus))
    .map((p) => ({
      week: String(p.week || '').trim(),
      focus: String(p.focus || '').trim(),
      target: String(p.target || '').trim(),
      workRest: {
        Beginner: String(p.workRest?.Beginner || '30s / 30s').trim(),
        Intermediate: String(p.workRest?.Intermediate || '40s / 20s').trim(),
        Advanced: String(p.workRest?.Advanced || '50s / 10s').trim(),
      },
    }));
};

const normalizeSampleBlocks = (blocks) => {
  if (!Array.isArray(blocks)) return [];
  return blocks
    .filter((b) => b && (b.time || b.block))
    .map((b) => ({
      time: String(b.time || '').trim(),
      block: String(b.block || '').trim(),
      detail: String(b.detail || '').trim(),
    }));
};

export async function listTrainingPlans(req, res) {
  const items = await TrainingPlanModel.findAll();
  return res.json({ success: true, data: items });
}

export async function createTrainingPlan(req, res) {
  const body = req.body || {};
  if (!body.title?.trim() || !body.goal?.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Title and goal are required.',
    });
  }

  const baseId = slugify(body.title) || `plan-${Date.now()}`;
  const existing = await TrainingPlanModel.findById(baseId);
  const id = existing ? `${baseId}-${Date.now().toString().slice(-4)}` : baseId;

  const existingList = await TrainingPlanModel.findAll();
  const existingCount = existingList.length + 1;
  const created = await TrainingPlanModel.create({
    id,
    code: (body.code || `PLAN ${String(existingCount).padStart(2, '0')}`).trim().toUpperCase(),
    title: body.title.trim(),
    subtitle: (body.subtitle || '').trim(),
    goal: body.goal.trim(),
    duration: (body.duration || '4 Weeks').trim(),
    frequency: (body.frequency || '5 Days / Week').trim(),
    sessionLength: (body.sessionLength || '45 Mins').trim(),
    equipment: (body.equipment || 'Exercise Mat Only').trim(),
    calories: (body.calories || '350–450 kcal / session').trim(),
    coachLead: (body.coachLead || 'Coach Karthik R.').trim(),
    image: (body.image || '/src/assets/images/program_hiit_strength_1796481094490.jpg').trim(),
    phases: normalizePhases(body.phases),
    sampleBlocks: normalizeSampleBlocks(body.sampleBlocks),
    recommendedBatches: normalizeList(body.recommendedBatches),
  });

  return res.status(201).json({ success: true, data: created });
}

export async function updateTrainingPlan(req, res) {
  const { id } = req.params;
  const body = req.body || {};

  const updates = {};
  const scalarFields = [
    'code',
    'title',
    'subtitle',
    'goal',
    'duration',
    'frequency',
    'sessionLength',
    'equipment',
    'calories',
    'coachLead',
    'image',
  ];
  for (const field of scalarFields) {
    if (body[field] !== undefined) {
      updates[field] = String(body[field]).trim();
    }
  }
  if (body.phases !== undefined) updates.phases = normalizePhases(body.phases);
  if (body.sampleBlocks !== undefined) updates.sampleBlocks = normalizeSampleBlocks(body.sampleBlocks);
  if (body.recommendedBatches !== undefined)
    updates.recommendedBatches = normalizeList(body.recommendedBatches);

  const updated = await TrainingPlanModel.updateById(id, updates);
  if (!updated) {
    return res.status(404).json({ success: false, message: 'Training plan not found.' });
  }
  return res.json({ success: true, data: updated });
}

export async function deleteTrainingPlan(req, res) {
  const removed = await TrainingPlanModel.deleteById(req.params.id);
  if (!removed) {
    return res.status(404).json({ success: false, message: 'Training plan not found.' });
  }
  return res.json({ success: true, data: removed, message: 'Training plan deleted.' });
}
