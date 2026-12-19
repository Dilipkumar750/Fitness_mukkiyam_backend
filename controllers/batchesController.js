import { BatchModel, MemberModel } from '../models/index.js';
import { computeMembershipState } from './memberAuthController.js';

export async function listPublicBatches(req, res) {
  const { period, category, includeInactive } = req.query;
  const items = (
    await BatchModel.findAll((b) => {
      if (includeInactive !== 'true' && b.isActive === false) return false;
      if (period && period !== 'all' && b.period !== period) return false;
      if (category && category !== 'all' && b.category !== category) return false;
      return true;
    })
  )
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99))
    .map((b) => {
      const safe = { ...b };
      if (includeInactive !== 'true') {
        delete safe.meetingLink;
      }
      return safe;
    });

  return res.json({ success: true, data: items });
}

export async function listMemberBatches(req, res) {
  const member = await MemberModel.findById(req.member.id);
  const membership = computeMembershipState(member?.membership || {});
  const isActiveMember = membership.status === 'active';

  const items = (await BatchModel.findAll((b) => b.isActive !== false))
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99))
    .map((b) => ({
      ...b,
      meetingLink: isActiveMember ? b.meetingLink : null,
      locked: !isActiveMember,
    }));

  return res.json({
    success: true,
    data: {
      isActiveMember,
      preferredBatchId: member?.preferredBatchId || '',
      batches: items,
    },
  });
}

export async function createBatch(req, res) {
  const body = req.body || {};
  if (!body.name?.trim() || !body.time?.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Batch name and time slot are required.',
    });
  }

  const all = await BatchModel.findAll();
  const nextNum = all.length + 1;
  const created = await BatchModel.create({
    batch: (body.batch || `Batch #${nextNum}`).trim(),
    period: body.period === 'evening' ? 'evening' : 'morning',
    time: body.time.trim(),
    name: body.name.trim(),
    category: (body.category || 'hiit').trim(),
    coach: (body.coach || 'Coach Mamta B.').trim(),
    intensity: (body.intensity || 'Moderate').trim(),
    level: (body.level || 'All Levels').trim(),
    meetingLink: (body.meetingLink || 'https://zoom.us/j/918637488702').trim(),
    isActive: body.isActive !== false,
    order: Number(body.order) || nextNum,
  });

  return res.status(201).json({ success: true, data: created });
}

export async function updateBatch(req, res) {
  const body = req.body || {};
  const updates = {};
  for (const field of [
    'batch',
    'period',
    'time',
    'name',
    'category',
    'coach',
    'intensity',
    'level',
    'meetingLink',
  ]) {
    if (body[field] !== undefined) updates[field] = String(body[field]).trim();
  }
  if (body.isActive !== undefined) updates.isActive = Boolean(body.isActive);
  if (body.order !== undefined) updates.order = Number(body.order) || 1;

  const updated = await BatchModel.updateById(req.params.id, updates);
  if (!updated) {
    return res.status(404).json({ success: false, message: 'Live batch not found.' });
  }
  return res.json({ success: true, data: updated });
}

export async function deleteBatch(req, res) {
  const removed = await BatchModel.deleteById(req.params.id);
  if (!removed) {
    return res.status(404).json({ success: false, message: 'Live batch not found.' });
  }
  return res.json({ success: true, message: 'Live batch deleted.' });
}
