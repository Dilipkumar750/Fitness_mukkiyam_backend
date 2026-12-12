import { DietPlanModel } from '../models/index.js';
import { slugify } from '../models/BaseModel.js';

function normalizeMeals(meals) {
  if (!Array.isArray(meals)) return [];
  return meals
    .filter((m) => m && (m.slot || m.items))
    .map((m) => ({
      time: String(m.time || '8:00 AM').trim(),
      slot: String(m.slot || 'Meal').trim(),
      items: String(m.items || '').trim(),
      calories: String(m.calories || '').trim(),
      notes: String(m.notes || '').trim(),
    }));
}

function normalizeGuidelines(val) {
  if (Array.isArray(val)) return val.map((v) => String(v).trim()).filter(Boolean);
  if (typeof val === 'string') {
    return val
      .split('\n')
      .map((v) => v.trim())
      .filter(Boolean);
  }
  return [];
}

export async function listDietPlans(req, res) {
  const items = await DietPlanModel.findAll();
  return res.json({ success: true, data: items });
}

export async function createDietPlan(req, res) {
  const body = req.body || {};
  if (!body.title?.trim() || !body.goal?.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Title and goal are required.',
    });
  }

  const baseId = `dp-${slugify(body.title)}`;
  const existing = await DietPlanModel.findById(baseId);
  const id = existing ? `${baseId}-${Date.now().toString().slice(-4)}` : baseId;

  const created = await DietPlanModel.create({
    id,
    title: body.title.trim(),
    goal: body.goal.trim(),
    coachName: (body.coachName || 'Coach Ananya Sharma').trim(),
    dailyCalories: Number(body.dailyCalories) || 1800,
    macros: {
      protein: String(body.macros?.protein || '95g').trim(),
      carbs: String(body.macros?.carbs || '180g').trim(),
      fats: String(body.macros?.fats || '55g').trim(),
    },
    waterTarget: (body.waterTarget || '3.0 Liters / day').trim(),
    guidelines: normalizeGuidelines(body.guidelines),
    meals: normalizeMeals(body.meals),
  });

  return res.status(201).json({ success: true, data: created });
}

export async function updateDietPlan(req, res) {
  const body = req.body || {};
  const updates = {};
  for (const field of ['title', 'goal', 'coachName', 'waterTarget']) {
    if (body[field] !== undefined) updates[field] = String(body[field]).trim();
  }
  if (body.dailyCalories !== undefined) updates.dailyCalories = Number(body.dailyCalories) || 1800;
  if (body.macros) {
    updates.macros = {
      protein: String(body.macros.protein || '95g').trim(),
      carbs: String(body.macros.carbs || '180g').trim(),
      fats: String(body.macros.fats || '55g').trim(),
    };
  }
  if (body.guidelines !== undefined) updates.guidelines = normalizeGuidelines(body.guidelines);
  if (body.meals !== undefined) updates.meals = normalizeMeals(body.meals);

  const updated = await DietPlanModel.updateById(req.params.id, updates);
  if (!updated) {
    return res.status(404).json({ success: false, message: 'Diet plan not found.' });
  }
  return res.json({ success: true, data: updated });
}

export async function deleteDietPlan(req, res) {
  const removed = await DietPlanModel.deleteById(req.params.id);
  if (!removed) {
    return res.status(404).json({ success: false, message: 'Diet plan not found.' });
  }
  return res.json({ success: true, message: 'Diet plan deleted.' });
}
