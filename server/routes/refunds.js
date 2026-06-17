const express = require('express');
const razorpay = require('../utils/razorpay');
const db = require('../utils/db');

const router = express.Router();

/**
 * POST /api/refund
 * body: { razorpay_payment_id, amount? (paise, optional = full refund) }
 * Admin-triggered refund — not exposed to the public site; call this
 * yourself (e.g. via Postman/curl) when you need to refund a registration.
 */
router.post('/refund', async (req, res) => {
  try {
    const { razorpay_payment_id, amount } = req.body || {};
    if (!razorpay_payment_id) {
      return res.status(400).json({ success: false, error: 'Missing razorpay_payment_id' });
    }

    const refund = await razorpay.payments.refund(razorpay_payment_id, amount ? { amount } : {});

    db.prepare(`
      UPDATE orders SET status = 'refunded', updated_at = datetime('now')
      WHERE razorpay_payment_id = ?
    `).run(razorpay_payment_id);

    res.json({ success: true, refund });
  } catch (err) {
    console.error('[refund] error:', err);
    res.status(500).json({ success: false, error: 'Refund failed' });
  }
});

module.exports = router;
