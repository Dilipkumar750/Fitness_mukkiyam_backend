import crypto from 'crypto';
import {
  DietPlanModel,
  MemberModel,
  PaymentModel,
  PricingModel,
  WorkoutPlanModel,
} from '../models/index.js';
import { inferDurationDays, parseInrPrice } from '../utils/security.js';
import { sanitizeMember } from './memberAuthController.js';

const SANDBOX_SECRET = 'fm_razorpay_sandbox_verify_secret_2026';

function getRazorpayCredentials() {
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  if (keyId && keySecret) {
    const gatewayMode = keyId.startsWith('rzp_live_') ? 'live' : 'test';
    return { mode: 'live', gatewayMode, keyId, keySecret };
  }
  return {
    mode: 'sandbox',
    gatewayMode: 'sandbox',
    keyId: 'rzp_test_sandbox',
    keySecret: SANDBOX_SECRET,
  };
}

export async function getPaymentGatewayConfig(req, res) {
  const { mode, gatewayMode } = getRazorpayCredentials();
  return res.json({
    success: true,
    data: {
      gateway: 'razorpay',
      mode,
      gatewayMode,
      keyConfigured: mode === 'live',
    },
  });
}

export async function createPaymentOrder(req, res) {
  try {
    const { packageId, method } = req.body || {};
    if (!packageId) {
      return res.status(400).json({ success: false, message: 'Training package ID is required.' });
    }

    const [member, pkg] = await Promise.all([
      MemberModel.findById(req.member.id),
      PricingModel.findById(packageId),
    ]);

    if (!member) {
      return res.status(404).json({ success: false, message: 'Member account not found.' });
    }
    if (!pkg) {
      return res.status(404).json({ success: false, message: 'Selected package not found.' });
    }

    const amountInr = Number(pkg.amountInr) || parseInrPrice(pkg.price);
    if (!Number.isFinite(amountInr) || amountInr <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid training package amount.' });
    }

    const durationDays = Number(pkg.durationDays) || inferDurationDays(pkg.duration);
    const amountPaise = Math.max(100, Math.round(amountInr * 100));
    const { mode, gatewayMode, keyId, keySecret } = getRazorpayCredentials();

    let orderId = `order_fm_${crypto.randomBytes(6).toString('hex')}`;

    if (mode === 'live') {
      const authToken = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      let rzpRes;
      try {
        rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: amountPaise,
            currency: 'INR',
            receipt: `fm_${member.id}_${Date.now()}`.slice(0, 40),
            notes: {
              memberId: member.id,
              packageId: pkg.id,
              packageName: pkg.name,
            },
          }),
        });
      } catch (networkErr) {
        return res.status(502).json({
          success: false,
          message: `Unable to reach Razorpay order API: ${networkErr.message}`,
        });
      }

      const rzpOrder = await rzpRes.json().catch(() => ({}));
      if (!rzpRes.ok || !rzpOrder.id) {
        return res.status(502).json({
          success: false,
          message: rzpOrder.error?.description || 'Failed to initiate Razorpay order.',
        });
      }
      orderId = rzpOrder.id;
    }

    const paymentRecord = await PaymentModel.create(
      {
        memberId: member.id,
        memberName: member.name,
        memberEmail: member.email,
        packageId: pkg.id,
        packageName: pkg.name,
        durationDays,
        amount: amountInr,
        currency: 'INR',
        gateway: 'razorpay',
        gatewayMode,
        method: (method || 'UPI / Card').trim(),
        orderId,
        paymentId: null,
        signatureVerified: false,
        status: 'pending',
      },
      { prepend: true }
    );

    // In sandbox mode, provide a deterministic checkout token so client simulation can complete signed verification
    const sandboxDemoPaymentId =
      mode === 'sandbox' ? `pay_fm_${crypto.randomBytes(6).toString('hex')}` : null;
    const sandboxDemoSignature =
      mode === 'sandbox'
        ? crypto
            .createHmac('sha256', keySecret)
            .update(`${orderId}|${sandboxDemoPaymentId}`)
            .digest('hex')
        : null;

    return res.status(201).json({
      success: true,
      data: {
        mode,
        gatewayMode,
        keyId,
        orderId,
        amount: amountPaise,
        amountInr,
        currency: 'INR',
        packageName: pkg.name,
        duration: pkg.duration,
        durationDays,
        paymentRecordId: paymentRecord.id,
        sandboxDemoPaymentId,
        sandboxDemoSignature,
        prefill: {
          name: member.name,
          email: member.email,
          contact: member.phone,
        },
      },
    });
  } catch (err) {
    console.error('[Payments] createPaymentOrder error:', err);
    return res.status(500).json({
      success: false,
      message: err.message || 'Unable to create payment order.',
    });
  }
}

export async function verifyAndActivatePayment(req, res) {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, method } = req.body || {};

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({
        success: false,
        message: 'Payment verification details (order ID, payment ID, signature) are required.',
      });
    }

    const paymentRecord = await PaymentModel.findOne(
      (p) => p.orderId === razorpay_order_id && p.memberId === req.member.id
    );
    if (!paymentRecord) {
      return res.status(404).json({ success: false, message: 'Payment order not found.' });
    }

    if (paymentRecord.status === 'paid' && paymentRecord.signatureVerified) {
      const existingMember = await MemberModel.findById(req.member.id);
      return res.json({
        success: true,
        message: 'Payment already verified and membership is active.',
        data: {
          payment: paymentRecord,
          member: sanitizeMember(existingMember),
        },
      });
    }

    const { mode, keyId, keySecret } = getRazorpayCredentials();
    const expectedSignature = crypto
      .createHmac('sha256', keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    const sigBuf = Buffer.from(String(razorpay_signature));
    const expBuf = Buffer.from(expectedSignature);
    const valid = sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);

    if (!valid) {
      await PaymentModel.updateById(paymentRecord.id, {
        status: 'failed',
        failureReason: 'Invalid cryptographic payment signature',
        signatureVerified: false,
      });
      return res.status(400).json({
        success: false,
        message: 'Payment signature verification failed. Membership was not activated.',
      });
    }

    let resolvedMethod = (method || paymentRecord.method || 'UPI').trim();
    if (mode === 'live') {
      try {
        const authToken = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
        const payRes = await fetch(`https://api.razorpay.com/v1/payments/${razorpay_payment_id}`, {
          headers: { Authorization: `Basic ${authToken}` },
        });
        if (payRes.ok) {
          const payInfo = await payRes.json().catch(() => null);
          if (payInfo?.method) {
            resolvedMethod = String(payInfo.method).toUpperCase();
          }
        }
      } catch {
        // Non-fatal: HMAC signature verification already succeeded
      }
    }

    const paidAt = new Date().toISOString();
    const updatedPayment = await PaymentModel.updateById(paymentRecord.id, {
      paymentId: razorpay_payment_id,
      signatureVerified: true,
      status: 'paid',
      method: resolvedMethod,
      paidAt,
    });

    // Automatically activate or renew fixed-duration membership
    const [member, pkg, allWorkouts, allDiets] = await Promise.all([
      MemberModel.findById(req.member.id),
      PricingModel.findById(paymentRecord.packageId),
      WorkoutPlanModel.findAll(),
      DietPlanModel.findAll(),
    ]);
    const durationDays = Number(paymentRecord.durationDays) || Number(pkg?.durationDays) || 30;

    const now = new Date();
    const currentEnd =
      member?.membership?.status === 'active' && member?.membership?.endDate
        ? new Date(member.membership.endDate)
        : null;
    const isRenewalExtension = currentEnd && currentEnd.getTime() > now.getTime();
    const startDate = isRenewalExtension ? member.membership.startDate : now.toISOString();
    const baseDate = isRenewalExtension ? currentEnd : now;
    const endDate = new Date(baseDate.getTime() + durationDays * 24 * 60 * 60 * 1000).toISOString();

    // Auto-assign starter workout & diet plans if member doesn't have any assigned yet
    let nextWorkoutIds = Array.isArray(member?.assignedWorkoutPlanIds)
      ? [...member.assignedWorkoutPlanIds]
      : [];
    if (nextWorkoutIds.length === 0 && allWorkouts.length > 0) {
      nextWorkoutIds = [allWorkouts[0].id];
    }

    let nextDietIds = Array.isArray(member?.assignedDietPlanIds)
      ? [...member.assignedDietPlanIds]
      : [];
    const pkgCategory = (pkg?.category || '').toLowerCase();
    if (
      nextDietIds.length === 0 &&
      allDiets.length > 0 &&
      ['transformation', 'family', 'personal'].includes(pkgCategory)
    ) {
      nextDietIds = [allDiets[0].id];
    }

    const existingPackages = Array.isArray(member?.purchasedPackages)
      ? [...member.purchasedPackages]
      : [];
    existingPackages.unshift({
      packageId: paymentRecord.packageId,
      packageName: paymentRecord.packageName,
      category: pkg?.category || 'workout',
      amountPaid: paymentRecord.amount,
      durationDays,
      purchasedAt: paidAt,
      expiresAt: endDate,
      paymentId: razorpay_payment_id,
      orderId: razorpay_order_id,
    });

    const updatedMember = await MemberModel.updateById(req.member.id, {
      membership: {
        packageId: paymentRecord.packageId,
        packageName: paymentRecord.packageName,
        category: pkg?.category || 'workout',
        amountPaid: paymentRecord.amount,
        status: 'active',
        startDate,
        endDate,
        durationDays: isRenewalExtension
          ? (Number(member.membership?.durationDays) || 0) + durationDays
          : durationDays,
      },
      assignedWorkoutPlanIds: nextWorkoutIds,
      assignedDietPlanIds: nextDietIds,
      purchasedPackages: existingPackages,
    });

    return res.json({
      success: true,
      message: isRenewalExtension
        ? 'Payment verified! Membership renewed and extended.'
        : 'Payment verified! Membership activated automatically.',
      data: {
        payment: updatedPayment,
        member: sanitizeMember(updatedMember),
      },
    });
  } catch (err) {
    console.error('[Payments] verifyAndActivatePayment error:', err);
    return res.status(500).json({
      success: false,
      message: err.message || 'Payment verification encountered a server error.',
    });
  }
}

export async function recordPaymentFailure(req, res) {
  const { orderId, reason, method } = req.body || {};
  if (!orderId) {
    return res.status(400).json({ success: false, message: 'Order ID is required.' });
  }

  const paymentRecord = await PaymentModel.findOne(
    (p) => p.orderId === orderId && p.memberId === req.member.id
  );
  if (!paymentRecord) {
    return res.status(404).json({ success: false, message: 'Payment order not found.' });
  }

  const updated = await PaymentModel.updateById(paymentRecord.id, {
    status: 'failed',
    method: (method || paymentRecord.method || 'Card').trim(),
    failureReason: (reason || 'Payment declined or cancelled by user.').trim(),
    signatureVerified: false,
  });

  return res.json({
    success: true,
    data: updated,
    message: 'Payment failure recorded.',
  });
}

export async function getMyPayments(req, res) {
  const payments = await PaymentModel.findAll((p) => p.memberId === req.member.id);
  payments.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return res.json({ success: true, data: payments });
}

export async function listAllPaymentsAdmin(req, res) {
  const [payments, members] = await Promise.all([
    PaymentModel.findAll(),
    MemberModel.findAll(),
  ]);

  payments.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const paid = payments.filter((p) => p.status === 'paid');
  const failed = payments.filter((p) => p.status === 'failed');
  const pending = payments.filter((p) => p.status === 'pending');

  const totalRevenue = paid.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const revenueByPackage = paid.reduce((acc, p) => {
    const key = p.packageName || 'Unknown';
    if (!acc[key]) acc[key] = { packageName: key, count: 0, revenue: 0 };
    acc[key].count += 1;
    acc[key].revenue += Number(p.amount) || 0;
    return acc;
  }, {});

  const activeMemberships = members.filter((m) => m.membership?.status === 'active').length;
  const expiredMemberships = members.filter((m) => m.membership?.status === 'expired').length;

  return res.json({
    success: true,
    data: {
      payments,
      summary: {
        totalRevenue,
        paidCount: paid.length,
        failedCount: failed.length,
        pendingCount: pending.length,
        activeMemberships,
        expiredMemberships,
        totalMembers: members.length,
        revenueByPackage: Object.values(revenueByPackage),
      },
    },
  });
}

export async function deletePaymentAdmin(req, res) {
  const removed = await PaymentModel.deleteById(req.params.id);
  if (!removed) {
    return res.status(404).json({ success: false, message: 'Payment record not found.' });
  }
  return res.json({ success: true, message: 'Payment record deleted.' });
}
