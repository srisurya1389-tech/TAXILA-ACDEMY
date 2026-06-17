const express = require('express');
const crypto = require('crypto');
const razorpay = require('../utils/razorpay');
const db = require('../utils/db');

const router = express.Router();

const VALID_PURPOSES = {
  exam:     { amountRupees: 500, label: 'Entrance Exam Registration Fee' },
  parental: { amountRupees: 200, label: 'Parental Guidance Session Fee' },
};

/**
 * POST /api/create-order
 * body: { purpose: 'exam' | 'parental' }
 * The amount is looked up server-side from VALID_PURPOSES — never trust
 * an amount sent by the client, or anyone could pay ₹1 for a ₹500 fee.
 */
router.post('/create-order', async (req, res) => {
  try {
    const { purpose } = req.body || {};
    const def = VALID_PURPOSES[purpose];
    if (!def) {
      return res.status(400).json({ success: false, error: 'Invalid or missing purpose' });
    }

    const amountPaise = def.amountRupees * 100; // Razorpay requires paise

    const order = await razorpay.orders.create({
      amount: amountPaise,
      currency: 'INR',
      notes: { purpose, label: def.label },
    });

    db.prepare(`
      INSERT INTO orders (razorpay_order_id, amount, currency, purpose, status)
      VALUES (?, ?, ?, ?, 'created')
    `).run(order.id, amountPaise, order.currency, purpose);

    res.json({
      success: true,
      order_id: order.id,
      amount: amountPaise,
      currency: order.currency,
      key_id: process.env.RAZORPAY_KEY_ID,
    });
  } catch (err) {
    console.error('[create-order] error:', err);
    res.status(500).json({ success: false, error: 'Could not create order' });
  }
});

/**
 * POST /api/verify-payment
 * body: { razorpay_order_id, razorpay_payment_id, razorpay_signature }
 *
 * MANDATORY signature check — this is the only thing that proves the
 * payment response actually came from Razorpay and wasn't forged by
 * someone calling onSuccess() manually from the browser console.
 */
router.post('/verify-payment', (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ success: false, error: 'Missing payment fields' });
    }

    const body = razorpay_order_id + '|' + razorpay_payment_id;
    const expected = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(body)
      .digest('hex');

    if (expected !== razorpay_signature) {
      console.warn('[verify-payment] signature mismatch for order', razorpay_order_id);
      return res.status(400).json({ success: false, error: 'Invalid signature' });
    }

    db.prepare(`
      UPDATE orders
      SET razorpay_payment_id = ?, razorpay_signature = ?, status = 'captured', updated_at = datetime('now')
      WHERE razorpay_order_id = ?
    `).run(razorpay_payment_id, razorpay_signature, razorpay_order_id);

    res.json({ success: true });
  } catch (err) {
    console.error('[verify-payment] error:', err);
    res.status(500).json({ success: false, error: 'Verification failed' });
  }
});

/**
 * POST /api/register
 * Attaches student/parent registration details to an already-verified order.
 * Only allowed once the order's status is 'captured' — prevents attaching
 * personal data to an order nobody actually paid for.
 */
router.post('/register', (req, res) => {
  try {
    const {
      razorpay_order_id, studentName, parentName, phone, email,
      applyingClass, currentSchool, sessionDate,
    } = req.body || {};

    if (!razorpay_order_id) {
      return res.status(400).json({ success: false, error: 'Missing razorpay_order_id' });
    }

    const order = db.prepare(`SELECT status FROM orders WHERE razorpay_order_id = ?`).get(razorpay_order_id);
    if (!order) return res.status(404).json({ success: false, error: 'Order not found' });
    if (order.status !== 'captured') {
      return res.status(409).json({ success: false, error: 'Payment not verified for this order yet' });
    }

    db.prepare(`
      UPDATE orders
      SET student_name = ?, parent_name = ?, phone = ?, email = ?,
          applying_class = ?, current_school = ?, session_date = ?,
          updated_at = datetime('now')
      WHERE razorpay_order_id = ?
    `).run(studentName || null, parentName || null, phone || null, email || null,
           applyingClass || null, currentSchool || null, sessionDate || null,
           razorpay_order_id);

    res.json({ success: true });
  } catch (err) {
    console.error('[register] error:', err);
    res.status(500).json({ success: false, error: 'Could not save registration details' });
  }
});

/**
 * GET /api/order-status/:orderId
 * Fallback for the frontend to poll if the checkout popup's handler never
 * fires (e.g. user closed the tab right after paying) — the webhook will
 * have already updated the DB by the time this is checked.
 */
router.get('/order-status/:orderId', (req, res) => {
  const order = db.prepare(`SELECT status, razorpay_payment_id FROM orders WHERE razorpay_order_id = ?`).get(req.params.orderId);
  if (!order) return res.status(404).json({ success: false, error: 'Order not found' });
  res.json({ success: true, status: order.status, payment_id: order.razorpay_payment_id });
});

module.exports = router;
