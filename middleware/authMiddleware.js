import crypto from 'crypto';
import { UserModel } from '../models/index.js';

const getSecret = () => process.env.JWT_SECRET || 'fitness_mukkiyam_studio_secret_key_2026';

export const STAFF_ROLES = ['manager', 'trainer', 'staff'];

export const ALL_ADMIN_SECTIONS = [
  'dashboard',
  'members',
  'batches',
  'workout-plans',
  'diet-plans',
  'payments',
  'programs',
  'pricing',
  'training-plans',
  'reviews',
  'blogs',
];

export const DEFAULT_ROLE_PERMISSIONS = {
  admin: [...ALL_ADMIN_SECTIONS, 'users'],
  manager: [...ALL_ADMIN_SECTIONS],
  trainer: ['dashboard', 'members', 'batches', 'workout-plans', 'diet-plans', 'training-plans'],
  staff: ['dashboard', 'members', 'batches', 'reviews', 'blogs'],
};

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf-8');
}

export function signToken(payload, expiresInSeconds = 60 * 60 * 24 * 7) {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
  const body = base64UrlEncode(JSON.stringify({ ...payload, exp }));
  const signature = crypto
    .createHmac('sha256', getSecret())
    .update(`${header}.${body}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `${header}.${body}.${signature}`;
}

export function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [header, body, signature] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSecret())
    .update(`${header}.${body}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(base64UrlDecode(body));
    if (decoded.exp && decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

function extractToken(req) {
  const authHeader = req.headers.authorization || '';
  return authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
}

export async function requireAdmin(req, res, next) {
  const payload = verifyToken(extractToken(req));
  if (!payload) {
    return res.status(401).json({
      success: false,
      message: 'Unauthorized. Please sign in to the Admin Panel.',
    });
  }

  // Built-in Super Admin
  if (payload.role === 'admin' && payload.isSuperAdmin) {
    req.admin = {
      id: 'super-admin',
      email: payload.email,
      name: payload.name || 'Studio Admin',
      role: 'admin',
      isSuperAdmin: true,
      isEnabled: true,
      permissions: DEFAULT_ROLE_PERMISSIONS.admin,
    };
    return next();
  }

  // Created Manager / Trainer / Staff account — verify live enabled status from DB
  if (STAFF_ROLES.includes(payload.role) && payload.id) {
    try {
      const user = await UserModel.findById(payload.id);
      if (!user) {
        return res.status(401).json({
          success: false,
          message: 'Account no longer exists. Please contact the Administrator.',
        });
      }
      if (user.isEnabled === false) {
        return res.status(403).json({
          success: false,
          code: 'ACCOUNT_DISABLED',
          message: 'Your account has been disabled by the Admin. Access denied.',
        });
      }
      const role = STAFF_ROLES.includes(user.role) ? user.role : 'staff';
      const permissions =
        Array.isArray(user.permissions) && user.permissions.length > 0
          ? user.permissions
          : DEFAULT_ROLE_PERMISSIONS[role];

      req.admin = {
        id: user.id,
        email: user.email,
        name: user.name,
        role,
        specialty: user.specialty || '',
        isSuperAdmin: false,
        isEnabled: true,
        permissions,
      };
      return next();
    } catch (err) {
      return next(err);
    }
  }

  return res.status(401).json({
    success: false,
    message: 'Unauthorized. Please sign in to the Admin Panel.',
  });
}

export function requireSuperAdmin(req, res, next) {
  if (!req.admin || req.admin.role !== 'admin' || !req.admin.isSuperAdmin) {
    return res.status(403).json({
      success: false,
      message: 'Forbidden. Only the Super Admin can manage User Creation.',
    });
  }
  return next();
}

export function requireSection(sectionKey) {
  return (req, res, next) => {
    if (!req.admin) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized. Please sign in.',
      });
    }
    if (req.admin.isSuperAdmin || req.admin.role === 'admin') {
      return next();
    }
    const allowed = Array.isArray(req.admin.permissions) ? req.admin.permissions : [];
    if (!allowed.includes(sectionKey)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Your ${req.admin.role} role does not have permission for "${sectionKey}".`,
      });
    }
    return next();
  };
}

export function requireMember(req, res, next) {
  const payload = verifyToken(extractToken(req));
  if (!payload || payload.role !== 'member' || !payload.id) {
    return res.status(401).json({
      success: false,
      message: 'Unauthorized. Please sign in to your Member account.',
    });
  }
  req.member = payload;
  next();
}
