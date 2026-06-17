const Razorpay = require('razorpay');

const { RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, NODE_ENV } = process.env;

if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
  throw new Error('RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET missing — copy .env.example to .env and fill them in.');
}

if (RAZORPAY_KEY_ID.startsWith('rzp_live_') && NODE_ENV !== 'production') {
  console.warn('\n⚠️  WARNING: LIVE Razorpay key is being used outside production (NODE_ENV=' + NODE_ENV + ').');
  console.warn('   Use rzp_test_ keys for local development to avoid real charges.\n');
}

const razorpay = new Razorpay({
  key_id: RAZORPAY_KEY_ID,
  key_secret: RAZORPAY_KEY_SECRET,
});

module.exports = razorpay;
