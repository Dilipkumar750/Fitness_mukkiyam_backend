import crypto from 'crypto';

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, originalHash] = storedHash.split(':');
  const candidate = crypto.scryptSync(String(password), salt, 64);
  const originalBuf = Buffer.from(originalHash, 'hex');
  if (candidate.length !== originalBuf.length) return false;
  return crypto.timingSafeEqual(candidate, originalBuf);
}

export function parseInrPrice(priceStr = '') {
  const digits = String(priceStr).replace(/[^0-9]/g, '');
  return Number(digits) || 0;
}

export function inferDurationDays(durationStr = '') {
  const lower = String(durationStr).toLowerCase();
  if (lower.includes('15 month') || lower.includes('1 year + 3')) return 450;
  if (lower.includes('12 month') || lower.includes('1 year')) return 365;
  if (lower.includes('6+2') || lower.includes('8 month')) return 240;
  if (lower.includes('6 month')) return 180;
  if (lower.includes('3+1') || lower.includes('4 month')) return 120;
  if (lower.includes('90 day') || lower.includes('3 month')) return 90;
  if (lower.includes('1 month')) return 30;
  const numMatch = lower.match(/(\d+)/);
  if (numMatch) {
    const num = Number(numMatch[1]);
    if (lower.includes('year')) return num * 365;
    if (lower.includes('month')) return num * 30;
    return num;
  }
  return 30;
}
