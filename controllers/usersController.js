import { UserModel } from '../models/index.js';
import {
  ALL_ADMIN_SECTIONS,
  DEFAULT_ROLE_PERMISSIONS,
  STAFF_ROLES,
} from '../middleware/authMiddleware.js';
import { hashPassword } from '../utils/security.js';

function sanitizeUser(user) {
  if (!user) return null;
  const copy = { ...user };
  delete copy.passwordHash;
  const role = STAFF_ROLES.includes(copy.role) ? copy.role : 'staff';
  copy.role = role;
  copy.isEnabled = copy.isEnabled !== false;
  copy.permissions =
    Array.isArray(copy.permissions) && copy.permissions.length > 0
      ? copy.permissions
      : DEFAULT_ROLE_PERMISSIONS[role];
  return copy;
}

function normalizePermissions(permissions, role) {
  if (!Array.isArray(permissions)) {
    return DEFAULT_ROLE_PERMISSIONS[role] || DEFAULT_ROLE_PERMISSIONS.staff;
  }
  const filtered = permissions.filter((p) => ALL_ADMIN_SECTIONS.includes(p));
  if (!filtered.includes('dashboard')) {
    filtered.unshift('dashboard');
  }
  return [...new Set(filtered)];
}

export async function listUsers(req, res) {
  const users = await UserModel.findAll();
  const sanitized = users
    .map(sanitizeUser)
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

  return res.json({
    success: true,
    data: sanitized,
    meta: {
      roles: STAFF_ROLES,
      sections: ALL_ADMIN_SECTIONS,
      defaultRolePermissions: DEFAULT_ROLE_PERMISSIONS,
    },
  });
}

export async function createUser(req, res) {
  const { name, email, phone, password, role, specialty, isEnabled, permissions } = req.body || {};

  if (!name?.trim() || !email?.trim() || !password || password.length < 6) {
    return res.status(400).json({
      success: false,
      message: 'Name, email, and a password (minimum 6 characters) are required.',
    });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const superAdminEmail = (process.env.ADMIN_EMAIL || 'admin@fitnessmukkiyam.com').toLowerCase();
  if (normalizedEmail === superAdminEmail) {
    return res.status(409).json({
      success: false,
      message: 'This email is reserved for the Super Admin account.',
    });
  }

  const existing = await UserModel.findOne(
    (u) => (u.email || '').toLowerCase() === normalizedEmail
  );
  if (existing) {
    return res.status(409).json({
      success: false,
      message: 'A staff user with this email already exists.',
    });
  }

  const validRole = STAFF_ROLES.includes(role) ? role : 'trainer';

  const created = await UserModel.create(
    {
      name: name.trim(),
      email: normalizedEmail,
      phone: (phone || '').trim(),
      role: validRole,
      specialty: (specialty || '').trim(),
      isEnabled: isEnabled !== false,
      permissions: normalizePermissions(permissions, validRole),
      passwordHash: hashPassword(password),
      lastLoginAt: null,
    },
    { prepend: true }
  );

  return res.status(201).json({
    success: true,
    data: sanitizeUser(created),
    message: `${validRole.toUpperCase()} account created.`,
  });
}

export async function updateUser(req, res) {
  const existing = await UserModel.findById(req.params.id);
  if (!existing) {
    return res.status(404).json({ success: false, message: 'User not found.' });
  }

  const body = req.body || {};
  const updates = {};

  if (body.name !== undefined) updates.name = String(body.name).trim();
  if (body.phone !== undefined) updates.phone = String(body.phone).trim();
  if (body.specialty !== undefined) updates.specialty = String(body.specialty).trim();

  if (body.email !== undefined) {
    const normalizedEmail = String(body.email).trim().toLowerCase();
    const superAdminEmail = (process.env.ADMIN_EMAIL || 'admin@fitnessmukkiyam.com').toLowerCase();
    if (normalizedEmail === superAdminEmail) {
      return res.status(409).json({
        success: false,
        message: 'This email is reserved for the Super Admin account.',
      });
    }
    const conflict = await UserModel.findOne(
      (u) => u.id !== existing.id && (u.email || '').toLowerCase() === normalizedEmail
    );
    if (conflict) {
      return res.status(409).json({
        success: false,
        message: 'Another user already uses this email address.',
      });
    }
    updates.email = normalizedEmail;
  }

  const nextRole =
    body.role !== undefined && STAFF_ROLES.includes(body.role) ? body.role : existing.role;
  if (body.role !== undefined && STAFF_ROLES.includes(body.role)) {
    updates.role = nextRole;
  }

  if (body.isEnabled !== undefined) {
    updates.isEnabled = Boolean(body.isEnabled);
  }

  if (body.permissions !== undefined) {
    updates.permissions = normalizePermissions(body.permissions, nextRole);
  }

  if (body.password && String(body.password).length >= 6) {
    updates.passwordHash = hashPassword(body.password);
  }

  const updated = await UserModel.updateById(existing.id, updates);
  return res.json({
    success: true,
    data: sanitizeUser(updated),
    message: 'User updated successfully.',
  });
}

export async function toggleUserStatus(req, res) {
  const existing = await UserModel.findById(req.params.id);
  if (!existing) {
    return res.status(404).json({ success: false, message: 'User not found.' });
  }

  const nextEnabled =
    req.body?.isEnabled !== undefined ? Boolean(req.body.isEnabled) : existing.isEnabled === false;

  const updated = await UserModel.updateById(existing.id, { isEnabled: nextEnabled });
  return res.json({
    success: true,
    data: sanitizeUser(updated),
    message: nextEnabled ? 'User account enabled.' : 'User account disabled.',
  });
}

export async function deleteUser(req, res) {
  const removed = await UserModel.deleteById(req.params.id);
  if (!removed) {
    return res.status(404).json({ success: false, message: 'User not found.' });
  }
  return res.json({
    success: true,
    message: 'User account deleted.',
  });
}
