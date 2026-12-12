import { InquiryModel } from '../models/index.js';

export async function listInquiries(req, res) {
  const items = await InquiryModel.findAll();
  return res.json({ success: true, data: items });
}

export async function createInquiry(req, res) {
  const { name, phone, email, program, goal, message } = req.body || {};
  if (!name?.trim() || !phone?.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Name and phone number are required.',
    });
  }

  const created = await InquiryModel.create(
    {
      name: name.trim(),
      phone: phone.trim(),
      email: (email || '').trim(),
      program: (program || goal || 'Weight Loss Program').trim(),
      message: (message || '').trim(),
      status: 'new',
    },
    { prepend: true }
  );

  return res.status(201).json({ success: true, data: created });
}

export async function updateInquiryStatus(req, res) {
  const { status } = req.body || {};
  const allowed = ['new', 'contacted', 'enrolled'];
  const nextStatus = allowed.includes(status) ? status : 'contacted';

  const updated = await InquiryModel.updateById(req.params.id, { status: nextStatus });
  if (!updated) {
    return res.status(404).json({ success: false, message: 'Inquiry not found.' });
  }
  return res.json({ success: true, data: updated });
}

export async function deleteInquiry(req, res) {
  const removed = await InquiryModel.deleteById(req.params.id);
  if (!removed) {
    return res.status(404).json({ success: false, message: 'Inquiry not found.' });
  }
  return res.json({ success: true, data: removed });
}
