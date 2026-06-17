require('dotenv').config();
const express = require('express');
const cors = require('cors');

const paymentsRouter = require('./routes/payments');
const webhookRouter  = require('./routes/webhook');
const refundsRouter  = require('./routes/refunds');

const app = express();

const allowedOrigins = (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
app.use(cors({
  origin: allowedOrigins.length ? allowedOrigins : true,
}));

// Webhook route needs the RAW body for signature verification —
// must be registered BEFORE express.json() and only for this exact path.
app.use('/webhook/razorpay', express.raw({ type: 'application/json' }));
app.use('/webhook', webhookRouter);

// Everything else uses normal JSON parsing.
app.use(express.json());
app.use('/api', paymentsRouter);
app.use('/api', refundsRouter);

app.get('/health', (req, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`TAXILA School payment backend running on port ${PORT} (${process.env.NODE_ENV || 'development'})`);
});
