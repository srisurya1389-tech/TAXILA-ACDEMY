/* ============================================================
   TAXILA SCHOOL — PAYMENT & WHATSAPP AUTOMATION
   Razorpay Integration + WhatsApp Business API
   ============================================================ */

/* ============================================================
   CONFIGURATION
   ============================================================ */
const TAXILA_CONFIG = {
  // Deployed backend URL (see /server) — fill this in once you deploy it.
  // Leave as-is for local dev if you run the backend on the same origin.
  api: {
    baseUrl: 'http://localhost:4001',
  },

  // WhatsApp Business API (Meta Cloud API)
  whatsapp: {
    accessToken:     'YOUR_WHATSAPP_ACCESS_TOKEN',   // From Meta Developer Console
    phoneNumberId:   'YOUR_PHONE_NUMBER_ID',          // WhatsApp Business phone number ID
    groupId:         'YOUR_GROUP_ID',                  // WhatsApp group ID (phone number of recipient)
    apiVersion:      'v18.0',
    apiUrl:          'https://graph.facebook.com',
  },

  // School Info
  school: {
    name:    'TAXILA SCHOOL',
    phone:   '+91 79897 70033',
    email:   'admissions@taxilaschool.edu.in',
    address: '123, Education Colony, Hyderabad, Telangana - 500001',
  }
};

/* ============================================================
   RAZORPAY PAYMENT GATEWAY
   ============================================================ */
const RazorpayGateway = {

  /**
   * Creates an order on our backend (which talks to Razorpay's Orders API).
   * The backend looks up the amount server-side from `purpose` — we never
   * send an amount from the client, so it can't be tampered with.
   */
  async createOrder(purpose) {
    const res = await fetch(`${TAXILA_CONFIG.api.baseUrl}/api/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ purpose })
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Could not create order');
    return data;
  },

  /**
   * Sends the Razorpay Checkout response to our backend for mandatory
   * HMAC-SHA256 signature verification. Never trust a payment as "done"
   * based on the client-side handler alone.
   */
  async verifyPayment(payload) {
    const res = await fetch(`${TAXILA_CONFIG.api.baseUrl}/api/verify-payment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  /**
   * Creates an order, then opens the Razorpay Checkout widget.
   * @param {object} options - { purpose: 'exam'|'parental', label, prefill, onSuccess, onFailure }
   */
  async openCheckout({ purpose, label, prefill = {}, onSuccess, onFailure }) {
    if (typeof Razorpay === 'undefined') {
      showToast('Payment gateway failed to load. Check your internet connection and retry.', 'error', 5000);
      onFailure && onFailure();
      return;
    }

    showLoader('Creating secure order...');
    let order;
    try {
      order = await this.createOrder(purpose);
    } catch (err) {
      hideLoader();
      showToast('Could not start payment: ' + err.message, 'error', 5000);
      onFailure && onFailure();
      return;
    }
    hideLoader();

    const rzp = new Razorpay({
      key:         order.key_id,
      amount:      order.amount,
      currency:    order.currency,
      order_id:    order.order_id,
      name:        TAXILA_CONFIG.school.name,
      description: label,
      prefill,
      theme: { color: '#1E40AF' },

      handler: async (response) => {
        showLoader('Verifying payment...');
        let verify;
        try {
          verify = await this.verifyPayment({
            razorpay_order_id:   response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature:  response.razorpay_signature,
          });
        } catch (err) {
          verify = { success: false };
        }
        hideLoader();

        if (verify.success) {
          onSuccess && onSuccess({
            orderId:   response.razorpay_order_id,
            paymentId: response.razorpay_payment_id,
            signature: response.razorpay_signature,
          });
        } else {
          showToast('Payment verification failed. If money was deducted, contact admissions with your payment ID: ' + response.razorpay_payment_id, 'error', 8000);
          onFailure && onFailure();
        }
      },

      modal: {
        ondismiss: () => {
          showToast('Payment cancelled.', 'warning', 3000);
          onFailure && onFailure();
        }
      }
    });

    rzp.on('payment.failed', (resp) => {
      showToast('Payment failed: ' + (resp.error?.description || 'Please try again.'), 'error', 6000);
      onFailure && onFailure();
    });

    rzp.open();
  }
};

/* ============================================================
   WHATSAPP BUSINESS API
   ============================================================ */
const WhatsAppAPI = {

  /**
   * Send a text message to a phone number or group via WhatsApp Cloud API.
   * NOTE: WhatsApp API does not support sending to groups directly via Cloud API.
   * Use a BSP (Business Solution Provider) like Interakt, AiSensy, or WATI
   * to send group messages. Or maintain a list of group members and
   * send to each. The config.groupId here should be a phone number
   * of the group admin / broadcast list.
   *
   * @param {string} to     - Phone number (with country code, no '+', e.g. "919876543210")
   * @param {string} message - Message text
   */
  async sendMessage(to, message) {
    const { accessToken, phoneNumberId, apiVersion, apiUrl } = TAXILA_CONFIG.whatsapp;

    const payload = {
      messaging_product: 'whatsapp',
      to:               to.replace(/\D/g, ''),
      type:             'text',
      text:             { body: message }
    };

    try {
      const response = await fetch(
        `${apiUrl}/${apiVersion}/${phoneNumberId}/messages`,
        {
          method:  'POST',
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type':  'application/json'
          },
          body: JSON.stringify(payload)
        }
      );

      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message || 'WhatsApp send failed');
      return { success: true, data };

    } catch (err) {
      console.error('[WhatsApp API Error]', err);
      return { success: false, error: err.message };
    }
  },

  /**
   * Upload an image file to Meta Media API, returns media_id.
   * In production: POST /{phone-number-id}/media with form-data.
   */
  async uploadMedia(file) {
    const { accessToken, phoneNumberId, apiVersion, apiUrl } = TAXILA_CONFIG.whatsapp;
    const form = new FormData();
    form.append('messaging_product', 'whatsapp');
    form.append('file', file, file.name);
    form.append('type', file.type);
    try {
      const res = await fetch(`${apiUrl}/${apiVersion}/${phoneNumberId}/media`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${accessToken}` },
        body: form
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Media upload failed');
      return { success: true, mediaId: data.id };
    } catch (err) {
      console.error('[WhatsApp Media Upload Error]', err);
      return { success: false, error: err.message };
    }
  },

  /**
   * Send an image message via media_id.
   */
  async sendImageMessage(to, mediaId, caption) {
    const { accessToken, phoneNumberId, apiVersion, apiUrl } = TAXILA_CONFIG.whatsapp;
    const payload = {
      messaging_product: 'whatsapp',
      to: to.replace(/\D/g, ''),
      type: 'image',
      image: { id: mediaId, caption }
    };
    try {
      const res = await fetch(`${apiUrl}/${apiVersion}/${phoneNumberId}/messages`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Image send failed');
      return { success: true, data };
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  /**
   * Send confirmation message to the user/parent's own WhatsApp number.
   */
  async sendUserConfirmation(registrationData) {
    const { studentName, parentName, phone, applyingClass, preferredDate, transactionId, amountPaid } = registrationData;
    const msg =
`✅ *TAXILA SCHOOL — Registration Confirmed!*

Dear *${parentName}*,

Your child's entrance exam registration has been successfully completed.

📋 *Registration Summary:*
👤 Student Name:  ${studentName}
🏫 Applying For:  Class ${applyingClass}
📅 Exam Date:     ${preferredDate}
💳 Amount Paid:   ₹${amountPaid}
🆔 Payment ID:    ${transactionId}

📌 *Next Steps:*
1️⃣ You will receive the *Hall Ticket* on this number 3 days before the exam
2️⃣ Carry the Hall Ticket + School ID Card on exam day
3️⃣ Report at TAXILA Campus by *8:30 AM*

📞 For queries: *+91 79897 70033*
📧 admissions@taxilaschool.edu.in

━━━━━━━━━━━━━━━━━━━━
🏫 TAXILA SCHOOL — Best Wishes for your exam!`;
    return await this.sendMessage(phone, msg);
  },

  /**
   * Send a structured registration message to the WhatsApp group/number.
   */
  async sendRegistrationAlert(type, registrationData) {
    const { groupId } = TAXILA_CONFIG.whatsapp;
    const target = groupId;

    const isExam   = type === 'exam';
    const icon     = isExam ? '📝' : '👨‍👩‍👧';
    const title    = isExam ? 'NEW ENTRANCE EXAM REGISTRATION' : 'NEW PARENTAL SESSION REGISTRATION';

    const msg =
`${icon} *TAXILA SCHOOL — ${title}*
━━━━━━━━━━━━━━━━━━━━━━━━━━

👤 *Student Name:*  ${registrationData.studentName}
📅 *Date of Birth:* ${registrationData.dob}
🏫 *Applying For:*  Class ${registrationData.applyingClass}
📍 *Current School:* ${registrationData.currentSchool}

👨‍👩‍👧 *Parent Name:*   ${registrationData.parentName}
📞 *Mobile:*        ${registrationData.phone}
📧 *Email:*         ${registrationData.email}

${isExam
  ? `📌 *Exam Date:*    ${registrationData.examDate || 'TBA'}
📋 *Exam Type:*    ${registrationData.examType || 'Written + Interview'}`
  : `📅 *Session Date:* ${registrationData.sessionDate || 'Sunday – TBA'}
⏰ *Mode:*         Online (Google Meet / Zoom)`
}

💳 *Payment:*       ✅ PAID — Razorpay signature verified
🆔 *Payment ID:*    ${registrationData.transactionId}
💰 *Amount Paid:*   ₹${registrationData.amountPaid}
🕐 *Registered At:* ${new Date().toLocaleString('en-IN')}

━━━━━━━━━━━━━━━━━━━━━━━━━━
🏫 TAXILA SCHOOL ADMISSIONS TEAM`;

    return await this.sendMessage(target, msg);
  }
};

/* ============================================================
   ENTRANCE EXAM PAGE FLOW
   ============================================================ */
(function () {
  if (!document.querySelector('#examPage')) return;

  const payBtn     = document.querySelector('#btnPayExam');
  const banner     = document.querySelector('#paySuccessBanner');
  const paySection = document.querySelector('#paySection');

  if (!payBtn) return;

  payBtn.addEventListener('click', () => {
    RazorpayGateway.openCheckout({
      purpose: 'exam',
      label:   'Entrance Exam Registration Fee',
      onSuccess: onExamPaySuccess,
      onFailure: () => showToast('Payment failed. Please try again.', 'error'),
    });
  });

  function onExamPaySuccess(result) {
    updateSteps(2);
    if (banner) {
      banner.classList.add('show');
      const txnEl = banner.querySelector('.txn-id');
      if (txnEl) txnEl.textContent = result.paymentId;
    }
    document.querySelectorAll('.lock-v2').forEach(wrap => {
      const content = wrap.querySelector('.lock-v2-content');
      if (content) content.style.filter = 'none';
      wrap.querySelector('.lock-v2-shield')?.remove();
    });
    if (paySection) paySection.style.display = 'none';

    window._currentTransaction = result;
    try {
      sessionStorage.setItem('taxila_txn', JSON.stringify(result));
      sessionStorage.setItem('taxila_type', 'exam');
    } catch (storageErr) { /* sessionStorage unavailable — registration page falls back to URL params */ }

    showToast('Payment verified! Redirecting to registration...', 'success', 3000);
    setTimeout(() => {
      window.location.href = `registration.html?txn=${encodeURIComponent(result.paymentId)}&order=${encodeURIComponent(result.orderId)}&type=exam`;
    }, 1200);
  }
})();

/* ============================================================
   PARENTAL SESSION PAGE FLOW
   ============================================================ */
(function () {
  if (!document.querySelector('#parentPage')) return;

  const payBtn     = document.querySelector('#btnPayParent');
  const banner     = document.querySelector('#paySuccessBannerParent');
  const regForm    = document.querySelector('#regFormParent');
  const sending    = document.querySelector('#waSendingParent');
  const sent       = document.querySelector('#waSentParent');
  const paySection = document.querySelector('#paySectionParent');

  if (!payBtn) return;

  payBtn.addEventListener('click', () => {
    RazorpayGateway.openCheckout({
      purpose: 'parental',
      label:   'Parental Guidance Session Fee',
      onSuccess: onParentPaySuccess,
      onFailure: () => showToast('Payment failed. Please try again.', 'error'),
    });
  });

  function onParentPaySuccess(result) {
    updateSteps(2);
    if (banner) {
      banner.classList.add('show');
      const txnEl = banner.querySelector('.txn-id');
      if (txnEl) txnEl.textContent = result.paymentId;
    }
    document.querySelectorAll('.lock-v2').forEach(wrap => {
      wrap.querySelector('.lock-v2-content')?.style.setProperty('filter', 'none');
      wrap.querySelector('.lock-v2-shield')?.remove();
    });
    if (paySection) paySection.style.display = 'none';

    window._currentTransaction = result;
    if (regForm) regForm.classList.add('show');
    showToast('Payment verified! Please complete your details below.', 'success', 4000);
    setTimeout(() => regForm?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 300);
  }

  if (regForm) {
    regForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (!validateForm(this)) return;

      const txn = window._currentTransaction;
      if (!txn || !txn.orderId || !txn.paymentId) {
        showToast('Missing verified payment. Please pay again.', 'error', 5000);
        return;
      }

      const data = Object.fromEntries(new FormData(this).entries());
      data.transactionId = txn.paymentId;
      data.amountPaid    = '200';

      showLoader('Saving your registration...');
      try {
        await fetch(`${TAXILA_CONFIG.api.baseUrl}/api/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            razorpay_order_id: txn.orderId,
            studentName:       data.studentName,
            parentName:        data.parentName,
            phone:             data.phone,
            email:             data.email,
            applyingClass:     data.childClass,
            currentSchool:     data.currentSchool,
            sessionDate:       data.sessionDate,
          })
        });
      } catch (err) { /* registration record is best-effort; the order itself is already verified in the DB */ }
      hideLoader();

      updateSteps(3);
      regForm.style.display = 'none';
      if (sending) sending.classList.add('show');

      try {
        await WhatsAppAPI.sendRegistrationAlert('parental', {
          studentName: data.studentName || data.parentName, dob: data.dob || 'N/A',
          applyingClass: data.childClass || 'N/A', currentSchool: data.currentSchool || 'N/A',
          parentName: data.parentName, phone: data.phone, email: data.email,
          sessionDate: data.sessionDate, transactionId: data.transactionId, amountPaid: data.amountPaid,
        });
      } catch (err) { /* Cloud API not configured yet — guaranteed wa.me link below covers delivery */ }

      const waText = `📝 *TAXILA SCHOOL — NEW PARENTAL SESSION REGISTRATION*\n\n` +
        `👤 Child: ${data.studentName}\n` +
        `🏫 Class: ${data.childClass}\n` +
        `📍 Current School: ${data.currentSchool || '-'}\n\n` +
        `👨‍👩‍👧 Parent: ${data.parentName}\n` +
        `📞 Mobile: ${data.phone}\n` +
        `📧 Email: ${data.email}\n` +
        `📅 Session: ${data.sessionDate}\n\n` +
        `💳 Amount Paid: ₹${data.amountPaid} (Razorpay verified ✅)\n` +
        `🆔 Payment ID: ${data.transactionId}\n\n` +
        `🏫 Sent from TAXILA School website`;
      window.open(`https://wa.me/919199924999?text=${encodeURIComponent(waText)}`, '_blank');

      setTimeout(() => {
        if (sending) sending.classList.remove('show');
        if (sent)    sent.classList.add('show');
        showToast('Registration confirmed — payment already verified!', 'success', 6000);
      }, 1200);
    });
  }
})();

/* ============================================================
   STEP INDICATOR UPDATER
   ============================================================ */
function updateSteps(activeStep) {
  for (let i = 1; i <= 3; i++) {
    const circle = document.querySelector('#stepCircle' + i);
    const name   = document.querySelector('#stepName'   + i);
    const conn   = document.querySelector('#stepConn'   + (i < 3 ? i : 2));
    if (!circle) continue;
    circle.classList.remove('active', 'pending', 'done');
    if (name) name.classList.remove('active');
    if (i < activeStep) {
      circle.classList.add('done');
      circle.textContent = '';
      if (conn) conn.classList.add('done');
    } else if (i === activeStep) {
      circle.classList.add('active');
      circle.textContent = i;
      if (name) name.classList.add('active');
    } else {
      circle.classList.add('pending');
      circle.textContent = i;
    }
  }
}

/* ============================================================
   FORM VALIDATION
   ============================================================ */
function validateForm(form) {
  let valid = true;
  form.querySelectorAll('[required]').forEach(field => {
    const val = field.value.trim();
    if (!val) {
      showFieldError(field, 'This field is required');
      valid = false;
    } else if (field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
      showFieldError(field, 'Enter a valid email address');
      valid = false;
    } else if (field.dataset.type === 'phone' && !/^[6-9]\d{9}$/.test(val.replace(/\D/g, ''))) {
      showFieldError(field, 'Enter a valid 10-digit mobile number');
      valid = false;
    } else {
      clearFieldError(field);
    }
  });

  if (!valid) showToast('Please fill all required fields correctly.', 'warning');
  return valid;
}

function showFieldError(field, msg) {
  field.style.borderColor = '#e53935';
  let err = field.parentElement.querySelector('.field-error');
  if (!err) {
    err = document.createElement('span');
    err.className = 'field-error';
    err.style.cssText = 'color:#e53935;font-size:.72rem;font-weight:600;margin-top:4px;display:block;';
    field.parentElement.appendChild(err);
  }
  err.textContent = msg;
}

function clearFieldError(field) {
  field.style.borderColor = '';
  const err = field.parentElement.querySelector('.field-error');
  if (err) err.remove();
}

// Clear errors on input
document.querySelectorAll('.form-control').forEach(field => {
  field.addEventListener('input', () => clearFieldError(field));
});
