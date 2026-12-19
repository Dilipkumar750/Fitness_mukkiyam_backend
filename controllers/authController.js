import { UserModel } from '../models/index.js';
import {
  DEFAULT_ROLE_PERMISSIONS,
  STAFF_ROLES,
  signToken,
} from '../middleware/authMiddleware.js';
import { verifyPassword } from '../utils/security.js';

export async function loginAdmin(req, res) {
  const { email = '', password = '' } = req.body || {};
  const normalizedEmail = email.trim().toLowerCase();
  const expectedEmail = (process.env.ADMIN_EMAIL || 'admin@fitnessmukkiyam.com').toLowerCase();
  const expectedPassword = process.env.ADMIN_PASSWORD || 'Admin@123';

  if (!normalizedEmail || !password) {
    return res.status(400).json({
      success: false,
      message: 'Email and password are required.',
    });
  }

  // 1. Check built-in Super Admin credentials
  if (normalizedEmail === expectedEmail) {
    if (password !== expectedPassword) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const admin = {
      id: 'super-admin',
      email: expectedEmail,
      name: 'Studio Super Admin',
      role: 'admin',
      isSuperAdmin: true,
      isEnabled: true,
      permissions: DEFAULT_ROLE_PERMISSIONS.admin,
    };

    const token = signToken({
      id: admin.id,
      email: admin.email,
      name: admin.name,
      role: 'admin',
      isSuperAdmin: true,
    });

    return res.json({
      success: true,
      token,
      admin,
    });
  }

  // 2. Check created staff users (Manager, Trainer, Staff)
  const user = await UserModel.findOne((u) => (u.email || '').toLowerCase() === normalizedEmail);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return res.status(401).json({
      success: false,
      message: 'Invalid email or password.',
    });
  }

  if (user.isEnabled === false) {
    return res.status(403).json({
      success: false,
      code: 'ACCOUNT_DISABLED',
      message:
        'Your account is currently disabled by the Administrator. Please contact Super Admin to enable access.',
    });
  }

  const role = STAFF_ROLES.includes(user.role) ? user.role : 'staff';
  const permissions =
    Array.isArray(user.permissions) && user.permissions.length > 0
      ? user.permissions
      : DEFAULT_ROLE_PERMISSIONS[role];

  await UserModel.updateById(user.id, { lastLoginAt: new Date().toISOString() });

  const adminProfile = {
    id: user.id,
    email: user.email,
    name: user.name,
    phone: user.phone || '',
    role,
    specialty: user.specialty || '',
    isSuperAdmin: false,
    isEnabled: true,
    permissions,
  };

  const token = signToken({
    id: adminProfile.id,
    email: adminProfile.email,
    name: adminProfile.name,
    role,
    isSuperAdmin: false,
  });

  return res.json({
    success: true,
    token,
    admin: adminProfile,
  });
}

export function getAdminProfile(req, res) {
  return res.json({
    success: true,
    admin: req.admin,
  });
}
