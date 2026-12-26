import {
  MemberModel,
  WorkoutPlanModel,
  DietPlanModel,
  PaymentModel,
  ProgressLogModel,
  WorkoutLogModel,
} from '../models/index.js';
import { signToken } from '../middleware/authMiddleware.js';
import { hashPassword, verifyPassword } from '../utils/security.js';

export function computeMembershipState(membership = {}) {
  const m = { ...membership };
  if (!m.status) m.status = 'pending';

  let daysRemaining = 0;
  if (m.endDate) {
    const diffMs = new Date(m.endDate).getTime() - Date.now();
    daysRemaining = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
    if (m.status === 'active' && diffMs <= 0) {
      m.status = 'expired';
    }
  }

  return {
    ...m,
    daysRemaining,
  };
}

export function sanitizeMember(member) {
  if (!member) return null;
  const copy = { ...member };
  delete copy.passwordHash;
  copy.membership = computeMembershipState(copy.membership);
  if (!Array.isArray(copy.purchasedPackages)) {
    copy.purchasedPackages = copy.membership?.packageId
      ? [
          {
            packageId: copy.membership.packageId,
            packageName: copy.membership.packageName,
            category: copy.membership.category || 'workout',
            amountPaid: copy.membership.amountPaid || 0,
            durationDays: copy.membership.durationDays || 30,
            purchasedAt: copy.membership.startDate || copy.createdAt,
            expiresAt: copy.membership.endDate,
          },
        ]
      : [];
  }
  return copy;
}

export async function registerMember(req, res) {
  const { name, email, phone, password, city, fitnessGoal } = req.body || {};

  if (!name?.trim() || !email?.trim() || !phone?.trim() || !password || password.length < 6) {
    return res.status(400).json({
      success: false,
      message: 'Name, email, phone, and a password (min 6 characters) are required.',
    });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = await MemberModel.findOne(
    (m) => (m.email || '').toLowerCase() === normalizedEmail
  );
  if (existing) {
    return res.status(409).json({
      success: false,
      message: 'An account with this email already exists. Please sign in.',
    });
  }

  const created = await MemberModel.create({
    name: name.trim(),
    email: normalizedEmail,
    phone: phone.trim(),
    passwordHash: hashPassword(password),
    city: (city || '').trim(),
    age: null,
    gender: '',
    heightCm: null,
    weightKg: null,
    targetWeightKg: null,
    fitnessGoal: (fitnessGoal || 'Weight Loss & HIIT').trim(),
    medicalNotes: '',
    assignedTrainer: 'Coach Ananya Sharma',
    membership: {
      packageId: null,
      packageName: 'No Active Package',
      category: '',
      amountPaid: 0,
      status: 'pending',
      startDate: null,
      endDate: null,
      durationDays: 0,
    },
    assignedWorkoutPlanIds: [],
    assignedDietPlanIds: [],
  });

  const safeMember = sanitizeMember(created);
  const token = signToken({
    id: safeMember.id,
    email: safeMember.email,
    name: safeMember.name,
    role: 'member',
  });

  return res.status(201).json({
    success: true,
    token,
    member: safeMember,
  });
}

export async function loginMember(req, res) {
  const { email = '', identifier = '', password = '' } = req.body || {};
  const rawLogin = String(email || identifier || '').trim();
  const normalizedEmail = rawLogin.toLowerCase();
  const loginDigits = rawLogin.replace(/\D/g, '');

  if (!rawLogin || !password) {
    return res.status(400).json({
      success: false,
      message: 'Email (or phone number) and password are required.',
    });
  }

  const member = await MemberModel.findOne((m) => {
    const memberEmail = (m.email || '').trim().toLowerCase();
    if (memberEmail && memberEmail === normalizedEmail) return true;
    if (loginDigits.length >= 10) {
      const memberDigits = String(m.phone || '').replace(/\D/g, '');
      if (memberDigits && (memberDigits === loginDigits || memberDigits.endsWith(loginDigits))) {
        return true;
      }
    }
    return false;
  });

  if (!member || !verifyPassword(String(password), member.passwordHash)) {
    return res.status(401).json({
      success: false,
      message: 'Invalid email or password.',
    });
  }

  const safeMember = sanitizeMember(member);
  const token = signToken({
    id: safeMember.id,
    email: safeMember.email,
    name: safeMember.name,
    role: 'member',
  });

  return res.json({
    success: true,
    token,
    member: safeMember,
  });
}

export async function getMyDashboardData(req, res) {
  const member = await MemberModel.findById(req.member.id);
  if (!member) {
    return res.status(404).json({ success: false, message: 'Member account not found.' });
  }

  const [allWorkouts, allDiets, payments, progressLogs, workoutLogs] = await Promise.all([
    WorkoutPlanModel.findAll(),
    DietPlanModel.findAll(),
    PaymentModel.findAll((p) => p.memberId === member.id),
    ProgressLogModel.findAll((l) => l.memberId === member.id),
    WorkoutLogModel.findAll((w) => w.memberId === member.id),
  ]);

  const workoutIds = new Set(member.assignedWorkoutPlanIds || []);
  const dietIds = new Set(member.assignedDietPlanIds || []);

  const assignedWorkouts = allWorkouts.filter((w) => workoutIds.has(w.id));
  const assignedDiets = allDiets.filter((d) => dietIds.has(d.id));

  progressLogs.sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt));
  workoutLogs.sort(
    (a, b) => new Date(b.completedDate || b.createdAt) - new Date(a.completedDate || a.createdAt)
  );
  payments.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  return res.json({
    success: true,
    data: {
      member: sanitizeMember(member),
      workoutPlans: assignedWorkouts,
      dietPlans: assignedDiets,
      payments,
      progressLogs,
      workoutLogs,
    },
  });
}

export async function updateMyProfile(req, res) {
  const body = req.body || {};
  const updates = {};

  const editableFields = [
    'name',
    'phone',
    'city',
    'gender',
    'fitnessGoal',
    'medicalNotes',
    'preferredBatchId',
  ];
  for (const field of editableFields) {
    if (body[field] !== undefined) updates[field] = String(body[field]).trim();
  }

  const numericFields = ['age', 'heightCm', 'weightKg', 'targetWeightKg'];
  for (const field of numericFields) {
    if (body[field] !== undefined && body[field] !== '') {
      updates[field] = Number(body[field]);
    }
  }

  if (body.newPassword && body.newPassword.length >= 6) {
    updates.passwordHash = hashPassword(body.newPassword);
  }

  const updated = await MemberModel.updateById(req.member.id, updates);
  if (!updated) {
    return res.status(404).json({ success: false, message: 'Member not found.' });
  }

  return res.json({
    success: true,
    member: sanitizeMember(updated),
  });
}

export async function addMyProgressLog(req, res) {
  const { date, weightKg, waistCm, bodyFatPct, energyLevel, notes } = req.body || {};
  if (weightKg === undefined || weightKg === '' || Number.isNaN(Number(weightKg))) {
    return res.status(400).json({
      success: false,
      message: 'Valid weight (kg) is required.',
    });
  }

  const created = await ProgressLogModel.create(
    {
      memberId: req.member.id,
      date: date || new Date().toISOString().slice(0, 10),
      weightKg: Number(weightKg),
      waistCm: waistCm !== undefined && waistCm !== '' ? Number(waistCm) : null,
      bodyFatPct: bodyFatPct !== undefined && bodyFatPct !== '' ? Number(bodyFatPct) : null,
      energyLevel: (energyLevel || 'Good').trim(),
      notes: (notes || '').trim(),
    },
    { prepend: true }
  );

  await MemberModel.updateById(req.member.id, { weightKg: Number(weightKg) });

  return res.status(201).json({ success: true, data: created });
}

export async function addMyWorkoutLog(req, res) {
  const {
    workoutPlanId,
    workoutTitle,
    day,
    sessionTitle,
    completedDate,
    status,
    durationMins,
    caloriesBurned,
    notes,
  } = req.body || {};

  if (!workoutTitle?.trim() || !sessionTitle?.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Workout title and session title are required.',
    });
  }

  const created = await WorkoutLogModel.create(
    {
      memberId: req.member.id,
      workoutPlanId: workoutPlanId || '',
      workoutTitle: workoutTitle.trim(),
      day: (day || 'Today').trim(),
      sessionTitle: sessionTitle.trim(),
      completedDate: completedDate || new Date().toISOString().slice(0, 10),
      status: status === 'skipped' ? 'skipped' : 'completed',
      durationMins: Number(durationMins) || 45,
      caloriesBurned: Number(caloriesBurned) || 400,
      notes: (notes || '').trim(),
    },
    { prepend: true }
  );

  return res.status(201).json({ success: true, data: created });
}

export async function deleteMyProgressLog(req, res) {
  const existing = await ProgressLogModel.findById(req.params.id);
  if (!existing || existing.memberId !== req.member.id) {
    return res.status(404).json({ success: false, message: 'Progress log not found.' });
  }
  await ProgressLogModel.deleteById(existing.id);
  return res.json({ success: true, message: 'Progress log removed.' });
}

export async function deleteMyWorkoutLog(req, res) {
  const existing = await WorkoutLogModel.findById(req.params.id);
  if (!existing || existing.memberId !== req.member.id) {
    return res.status(404).json({ success: false, message: 'Workout log not found.' });
  }
  await WorkoutLogModel.deleteById(existing.id);
  return res.json({ success: true, message: 'Workout log removed.' });
}
