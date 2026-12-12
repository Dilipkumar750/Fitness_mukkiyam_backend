import { ReviewModel } from '../models/index.js';

export async function listReviews(req, res) {
  const { category, includeHidden } = req.query;
  const items = await ReviewModel.findAll((rev) => {
    if (includeHidden !== 'true' && rev.status === 'hidden') return false;
    if (category && category !== 'All Reviews' && category !== 'All' && rev.category !== category) {
      return false;
    }
    return true;
  });
  return res.json({ success: true, data: items });
}

export async function createReview(req, res) {
  const { name, city, category, outcome, time, rating, text, status, featured } = req.body || {};

  if (!name?.trim() || !city?.trim() || !text?.trim() || text.trim().length < 10) {
    return res.status(400).json({
      success: false,
      message: 'Name, city, and review text (at least 10 characters) are required.',
    });
  }

  const parsedRating = Math.min(5, Math.max(1, Number(rating) || 5));

  const created = await ReviewModel.create(
    {
      name: name.trim(),
      city: city.trim(),
      category: (category || 'Fat Loss & Nutrition').trim(),
      outcome: (outcome || 'Verified Member').trim(),
      time: (time || 'Just now').trim(),
      rating: parsedRating,
      text: text.trim(),
      status: status === 'hidden' ? 'hidden' : 'published',
      featured: Boolean(featured),
    },
    { prepend: true }
  );

  return res.status(201).json({ success: true, data: created });
}

export async function updateReview(req, res) {
  const { id } = req.params;
  const body = req.body || {};

  const updates = {};
  if (body.name !== undefined) updates.name = String(body.name).trim();
  if (body.city !== undefined) updates.city = String(body.city).trim();
  if (body.category !== undefined) updates.category = String(body.category).trim();
  if (body.outcome !== undefined) updates.outcome = String(body.outcome).trim();
  if (body.time !== undefined) updates.time = String(body.time).trim();
  if (body.rating !== undefined) updates.rating = Math.min(5, Math.max(1, Number(body.rating) || 5));
  if (body.text !== undefined) updates.text = String(body.text).trim();
  if (body.status !== undefined) updates.status = body.status === 'hidden' ? 'hidden' : 'published';
  if (body.featured !== undefined) updates.featured = Boolean(body.featured);

  const updated = await ReviewModel.updateById(id, updates);
  if (!updated) {
    return res.status(404).json({ success: false, message: 'Review not found.' });
  }
  return res.json({ success: true, data: updated });
}

export async function deleteReview(req, res) {
  const removed = await ReviewModel.deleteById(req.params.id);
  if (!removed) {
    return res.status(404).json({ success: false, message: 'Review not found.' });
  }
  return res.json({ success: true, data: removed, message: 'Review deleted.' });
}
