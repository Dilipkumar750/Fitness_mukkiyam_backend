import { BlogModel } from '../models/index.js';
import { slugify } from '../models/BaseModel.js';

const normalizeTakeaways = (val) => {
  if (Array.isArray(val)) return val.map((v) => String(v).trim()).filter(Boolean);
  if (typeof val === 'string') {
    return val
      .split('\n')
      .map((v) => v.trim())
      .filter(Boolean);
  }
  return [];
};

const normalizeSections = (sections) => {
  if (!Array.isArray(sections)) return [];
  return sections
    .filter((s) => s && (s.heading || s.body))
    .map((s) => ({
      heading: String(s.heading || '').trim(),
      body: String(s.body || '').trim(),
    }));
};

export async function listBlogs(req, res) {
  const { category, includeDrafts } = req.query;
  const items = await BlogModel.findAll((post) => {
    if (includeDrafts !== 'true' && post.status === 'draft') return false;
    if (category && category !== 'All Articles' && post.category !== category) return false;
    return true;
  });
  return res.json({ success: true, data: items });
}

export async function getBlogBySlugOrId(req, res) {
  const key = req.params.idOrSlug;
  const post = await BlogModel.findOne((p) => p.id === key || p.slug === key);
  if (!post) {
    return res.status(404).json({ success: false, message: 'Blog article not found.' });
  }
  return res.json({ success: true, data: post });
}

export async function createBlog(req, res) {
  const body = req.body || {};
  if (!body.title?.trim() || !body.excerpt?.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Title and excerpt are required.',
    });
  }

  const baseSlug = slugify(body.slug || body.title) || `post-${Date.now()}`;
  const slugConflict = await BlogModel.findOne((p) => p.slug === baseSlug);
  const slug = slugConflict ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

  const formattedDate =
    body.date?.trim() ||
    new Date().toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });

  const created = await BlogModel.create(
    {
      slug,
      category: (body.category || 'Training Science').trim(),
      title: body.title.trim(),
      excerpt: body.excerpt.trim(),
      author: (body.author || 'Coach Karthik Raja').trim(),
      date: formattedDate,
      readTime: (body.readTime || '5 min read').trim(),
      image: (body.image || '/src/assets/images/program_hiit_strength_1796481094490.jpg').trim(),
      relatedPlan: (body.relatedPlan || '4-Week Home Ignition').trim(),
      status: body.status === 'draft' ? 'draft' : 'published',
      keyTakeaways: normalizeTakeaways(body.keyTakeaways),
      sections: normalizeSections(body.sections),
    },
    { prepend: true }
  );

  return res.status(201).json({ success: true, data: created });
}

export async function updateBlog(req, res) {
  const { id } = req.params;
  const body = req.body || {};
  const existing = await BlogModel.findOne((p) => p.id === id || p.slug === id);
  if (!existing) {
    return res.status(404).json({ success: false, message: 'Blog article not found.' });
  }

  const updates = {};
  const scalarFields = [
    'category',
    'title',
    'excerpt',
    'author',
    'date',
    'readTime',
    'image',
    'relatedPlan',
  ];
  for (const field of scalarFields) {
    if (body[field] !== undefined) updates[field] = String(body[field]).trim();
  }
  if (body.slug !== undefined && body.slug.trim()) {
    updates.slug = slugify(body.slug);
  }
  if (body.status !== undefined) {
    updates.status = body.status === 'draft' ? 'draft' : 'published';
  }
  if (body.keyTakeaways !== undefined) {
    updates.keyTakeaways = normalizeTakeaways(body.keyTakeaways);
  }
  if (body.sections !== undefined) {
    updates.sections = normalizeSections(body.sections);
  }

  const updated = await BlogModel.updateById(existing.id, updates);
  return res.json({ success: true, data: updated });
}

export async function deleteBlog(req, res) {
  const existing = await BlogModel.findOne(
    (p) => p.id === req.params.id || p.slug === req.params.id
  );
  if (!existing) {
    return res.status(404).json({ success: false, message: 'Blog article not found.' });
  }
  const removed = await BlogModel.deleteById(existing.id);
  return res.json({ success: true, data: removed, message: 'Blog article deleted.' });
}
