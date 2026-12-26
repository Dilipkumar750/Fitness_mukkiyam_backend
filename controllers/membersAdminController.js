import crypto from 'crypto';
import {
  MemberModel,
  PricingModel,
  ProgressLogModel,
  WorkoutLogModel,
  PaymentModel,
} from '../models/index.js';
import { hashPassword } from '../utils/security.js';
import { sanitizeMember } from './memberAuthController.js';

export async function listAllMembers(req, res) {
  const members = await MemberModel.findAll();
  const sanitized = members
    .map(sanitizeMember)
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  return res.json({ success: true, data: sanitized });
}

export async function getMemberDetail(req, res) {
  const member = await MemberModel.findById(req.params.id);
  if (!member) {
    return res.status(404).json({ success: false, message: 'Member not found.' });
  }

  const [progressLogs, workoutLogs, payments] = await Promise.all([
    ProgressLogModel.findAll((l) => l.memberId === member.id),
    WorkoutLogModel.findAll((w) => w.memberId === member.id),
    PaymentModel.findAll((p) => p.memberId === member.id),
  ]);

  progressLogs.sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt));
  workoutLogs.sort(
    (a, b) => new Date(b.completedDate || b.createdAt) - new Date(a.completedDate || a.createdAt)
  );
  payments.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  return res.json({
    success: true,
    data: {
      member: sanitizeMember(member),
      progressLogs,
      workoutLogs,
      payments,
    },
  });
}

export async function createMemberByAdmin(req, res) {
  const body = req.body || {};
  if (!body.name?.trim() || !body.email?.trim() || !body.phone?.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Name, email, and phone are required.',
    });
  }

  const normalizedEmail = body.email.trim().toLowerCase();
  const existing = await MemberModel.findOne(
    (m) => (m.email || '').toLowerCase() === normalizedEmail
  );
  if (existing) {
    return res.status(409).json({ success: false, message: 'Email already registered.' });
  }

  let membership = {
    packageId: null,
    packageName: 'No Active Package',
    category: '',
    amountPaid: 0,
    status: body.membershipStatus || 'pending',
    startDate: null,
    endDate: null,
    durationDays: 0,
  };

  if (body.packageId) {
    const pkg = await PricingModel.findById(body.packageId);
    if (pkg) {
      const days = Number(body.durationDays) || Number(pkg.durationDays) || 30;
      const start = new Date();
      const end = new Date(start.getTime() + days * 24 * 60 * 60 * 1000);
      membership = {
        packageId: pkg.id,
        packageName: pkg.name,
        category: pkg.category,
        amountPaid: pkg.amountInr || 0,
        status: body.membershipStatus || 'active',
        startDate: start.toISOString(),
        endDate: end.toISOString(),
        durationDays: days,
      };
    }
  }

  const rawPassword = body.password !== undefined ? String(body.password) : '';
  const passwordToHash =
    rawPassword.length >= 6 ? rawPassword : crypto.randomBytes(12).toString('hex');

  const created = await MemberModel.create(
    {
      name: body.name.trim(),
      email: normalizedEmail,
      phone: body.phone.trim(),
      passwordHash: hashPassword(passwordToHash),
      city: (body.city || '').trim(),
      fitnessGoal: (body.fitnessGoal || 'Fat Loss & Conditioning').trim(),
      assignedTrainer: (body.assignedTrainer || 'Coach Ananya Sharma').trim(),
      membership,
      assignedWorkoutPlanIds: Array.isArray(body.assignedWorkoutPlanIds)
        ? body.assignedWorkoutPlanIds
        : [],
      assignedDietPlanIds: Array.isArray(body.assignedDietPlanIds) ? body.assignedDietPlanIds : [],
    },
    { prepend: true }
  );

  return res.status(201).json({ success: true, data: sanitizeMember(created) });
}

export async function updateMemberByAdmin(req, res) {
  const existing = await MemberModel.findById(req.params.id);
  if (!existing) {
    return res.status(404).json({ success: false, message: 'Member not found.' });
  }

  const body = req.body || {};
  const updates = {};

  const scalarFields = [
    'name',
    'phone',
    'city',
    'fitnessGoal',
    'assignedTrainer',
    'medicalNotes',
    'gender',
  ];
  for (const field of scalarFields) {
    if (body[field] !== undefined) updates[field] = String(body[field]).trim();
  }

  if (Array.isArray(body.assignedWorkoutPlanIds)) {
    updates.assignedWorkoutPlanIds = body.assignedWorkoutPlanIds;
  }
  if (Array.isArray(body.assignedDietPlanIds)) {
    updates.assignedDietPlanIds = body.assignedDietPlanIds;
  }
  if (body.password && String(body.password).length >= 6) {
    updates.passwordHash = hashPassword(String(body.password));
  }

  if (body.membership) {
    const nextMembership = { ...(existing.membership || {}), ...body.membership };
    let resolvedPkg = null;

    if (body.membership.packageId) {
      resolvedPkg = await PricingModel.findById(body.membership.packageId);
      if (resolvedPkg && body.membership.packageId !== existing.membership?.packageId) {
        nextMembership.packageName = resolvedPkg.name;
        nextMembership.category = resolvedPkg.category;
        nextMembership.amountPaid = resolvedPkg.amountInr || nextMembership.amountPaid || 0;
        if (!body.membership.durationDays) {
          nextMembership.durationDays = resolvedPkg.durationDays || 30;
        }
      }
    }

    if (body.membership.extendDays && Number(body.membership.extendDays) > 0) {
      const extendBy = Number(body.membership.extendDays);
      const addMs = extendBy * 24 * 60 * 60 * 1000;
      const base =
        nextMembership.endDate && new Date(nextMembership.endDate).getTime() > Date.now()
          ? new Date(nextMembership.endDate)
          : new Date();
      nextMembership.endDate = new Date(base.getTime() + addMs).toISOString();
      if (!nextMembership.startDate) nextMembership.startDate = new Date().toISOString();
      nextMembership.durationDays = (Number(nextMembership.durationDays) || 0) + extendBy;
      nextMembership.status = 'active';
      delete nextMembership.extendDays;
    } else if (
      nextMembership.status === 'active' &&
      (!nextMembership.endDate ||
        new Date(nextMembership.endDate).getTime() <= Date.now() ||
        (body.membership.packageId && body.membership.packageId !== existing.membership?.packageId))
    ) {
      const pkgDays = Number(nextMembership.durationDays) || Number(resolvedPkg?.durationDays) || 30;
      const start = new Date();
      nextMembership.startDate = start.toISOString();
      nextMembership.endDate = new Date(
        start.getTime() + pkgDays * 24 * 60 * 60 * 1000
      ).toISOString();
      nextMembership.durationDays = pkgDays;
    }

    delete nextMembership.extendDays;
    updates.membership = nextMembership;
  }

  const updated = await MemberModel.updateById(existing.id, updates);
  return res.json({ success: true, data: sanitizeMember(updated) });
}

export async function deleteMemberByAdmin(req, res) {
  const removed = await MemberModel.deleteById(req.params.id);
  if (!removed) {
    return res.status(404).json({ success: false, message: 'Member not found.' });
  }
  return res.json({ success: true, message: 'Member deleted.' });
}
