import { signToken } from '../middleware/authMiddleware.js';

export function loginAdmin(req, res) {
  const { email = '', password = '' } = req.body || {};
  const expectedEmail = (process.env.ADMIN_EMAIL || 'admin@fitnessmukkiyam.com').toLowerCase();
  const expectedPassword = process.env.ADMIN_PASSWORD || 'Admin@123';

  if (email.trim().toLowerCase() !== expectedEmail || password !== expectedPassword) {
    return res.status(401).json({
      success: false,
      message: 'Invalid email or password.',
    });
  }

  const admin = {
    email: expectedEmail,
    name: 'Studio Admin',
    role: 'admin',
  };

  const token = signToken(admin);
  return res.json({
    success: true,
    token,
    admin,
  });
}

export function getAdminProfile(req, res) {
  return res.json({
    success: true,
    admin: {
      email: req.admin.email,
      name: req.admin.name,
      role: req.admin.role,
    },
  });
}
