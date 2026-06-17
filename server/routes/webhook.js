const express = require('express');
const crypto = require('crypto');
const db = require('../utils/db');

const router = express.Router();

function verifyWebhookSignature(rawBody, signature, secret) {
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  return expected === signature;
}

/**
 * POST /webhook/razorpay
 * Configure this URL in Razorpay Dashboard → Settings → Webhooks, subscribed
 * to: payment.captured, payment.failed, order.paid, refund.created.
 *
 * IMPORTANT: this route must receive the RAW request body (see index.js,
 * which mounts express.raw() only for this path) — the signature is computed
 * over the exact bytes Razorpay sent, not the re-serialized JSON.
 */
router.post('/razorpay', (req, res) => {
  const signature = req.headers['x-razorpay-signature'];
  const rawBody = req.body; // Buffer, thanks to express.raw() in index.js

  if (!signature || !verifyWebhookSignature(rawBody, signature, process.env.RAZORPAY_WEBHOOK_SECRET)) {
    console.warn('[webhook] invalid signature — rejecting');
    return res.status(400).send('Invalid signature');
  }

  // Respond fast — Razorpay retries if it doesn't get a quick 200.
  res.status(200).send('OK');

  let event;
  try {
    event = JSON.parse(rawBody.toString('utf8'));
  } catch (err) {
    console.error('[webhook] could not parse payload:', err);
    return;
  }

  db.prepare(`INSERT INTO webhook_events (event_type, payload) VALUES (?, ?)`)
    .run(event.event, JSON.stringify(event));

  processWebhookEvent(event).catch(err => {
    console.error('[webhook] processing error:', err);
  });
});

async function processWebhookEvent(event) {
  const entity = event.payload?.payment?.entity || event.payload?.refund?.entity;
  const orderId = entity?.order_id;

  switch (event.event) {
    case 'payment.captured':
    case 'order.paid':
      if (orderId) {
        db.prepare(`
          UPDATE orders SET status = 'captured', razorpay_payment_id = ?, updated_at = datetime('now')
          WHERE razorpay_order_id = ?
        `).run(entity?.id || null, orderId);
        console.log(`[webhook] order ${orderId} marked captured`);
      }
      break;

    case 'payment.failed':
      if (orderId) {
        db.prepare(`
          UPDATE orders SET status = 'failed', updated_at = datetime('now')
          WHERE razorpay_order_id = ?
        `).run(orderId);
        console.log(`[webhook] order ${orderId} marked failed`);
      }
      break;

    case 'refund.created':
      if (orderId) {
        db.prepare(`
          UPDATE orders SET status = 'refunded', updated_at = datetime('now')
          WHERE razorpay_order_id = ?
        `).run(orderId);
        console.log(`[webhook] order ${orderId} marked refunded`);
      }
      break;

    default:
      console.log(`[webhook] unhandled event type: ${event.event}`);
  }
}

module.exports = router;
