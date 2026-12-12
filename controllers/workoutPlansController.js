import { WorkoutPlanModel } from '../models/index.js';
import { slugify } from '../models/BaseModel.js';

function normalizeSchedule(schedule) {
  if (!Array.isArray(schedule)) return [];
  return schedule
    .filter((d) => d && (d.day || d.title))
    .map((d) => ({
      day: String(d.day || 'Monday').trim(),
      title: String(d.title || 'Workout Session').trim(),
      focus: String(d.focus || '').trim(),
      duration: String(d.duration || '45 Mins').trim(),
      exercises: Array.isArray(d.exercises)
        ? d.exercises
            .filter((ex) => ex && ex.name)
            .map((ex) => ({
              name: String(ex.name || '').trim(),
              sets: String(ex.sets || '3').trim(),
              reps: String(ex.reps || '12 reps').trim(),
              rest: String(ex.rest || '45s').trim(),
              instructions: String(ex.instructions || '').trim(),
              image: String(
                ex.image || '/src/assets/images/program_hiit_strength_1796481094490.jpg'
              ).trim(),
              videoUrl: String(ex.videoUrl || '').trim(),
            }))
        : [],
    }));
}

export async function listWorkoutPlans(req, res) {
  const items = await WorkoutPlanModel.findAll();
  return res.json({ success: true, data: items });
}

export async function createWorkoutPlan(req, res) {
  const body = req.body || {};
  if (!body.title?.trim() || !body.goal?.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Title and goal are required.',
    });
  }

  const baseId = `wp-${slugify(body.title)}`;
  const existing = await WorkoutPlanModel.findById(baseId);
  const id = existing ? `${baseId}-${Date.now().toString().slice(-4)}` : baseId;

  const created = await WorkoutPlanModel.create({
    id,
    title: body.title.trim(),
    level: (body.level || 'Beginner–Intermediate').trim(),
    goal: body.goal.trim(),
    durationWeeks: Number(body.durationWeeks) || 4,
    coachName: (body.coachName || 'Coach Karthik Raja').trim(),
    description: (body.description || '').trim(),
    schedule: normalizeSchedule(body.schedule),
  });

  return res.status(201).json({ success: true, data: created });
}

export async function updateWorkoutPlan(req, res) {
  const body = req.body || {};
  const updates = {};
  for (const field of ['title', 'level', 'goal', 'coachName', 'description']) {
    if (body[field] !== undefined) updates[field] = String(body[field]).trim();
  }
  if (body.durationWeeks !== undefined) updates.durationWeeks = Number(body.durationWeeks) || 4;
  if (body.schedule !== undefined) updates.schedule = normalizeSchedule(body.schedule);

  const updated = await WorkoutPlanModel.updateById(req.params.id, updates);
  if (!updated) {
    return res.status(404).json({ success: false, message: 'Workout plan not found.' });
  }
  return res.json({ success: true, data: updated });
}

export async function deleteWorkoutPlan(req, res) {
  const removed = await WorkoutPlanModel.deleteById(req.params.id);
  if (!removed) {
    return res.status(404).json({ success: false, message: 'Workout plan not found.' });
  }
  return res.json({ success: true, message: 'Workout plan deleted.' });
}
