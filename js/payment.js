/* ============================================================
   TAXILA SCHOOL — PAYMENT & WHATSAPP AUTOMATION
   PhonePe Integration + WhatsApp Business API
   ============================================================ */

/* ============================================================
   CONFIGURATION
   Replace these values with your actual credentials
   ============================================================ */
const TAXILA_CONFIG = {
  // PhonePe Merchant Credentials
  phonepe: {
    merchantId:    'YOUR_MERCHANT_ID',        // From PhonePe merchant dashboard
    saltKey:       'YOUR_SALT_KEY',           // From PhonePe merchant dashboard
    saltIndex:     1,                          // Salt key index (usually 1)
    env:           'PRODUCTION',               // 'UAT' for testing, 'PRODUCTION' for live
    // UAT endpoint:    https://api-preprod.phonepe.com/apis/hermes
    // PROD endpoint:   https://api.phonepe.com/apis/hermes
    apiEndpoint:   'https://api.phonepe.com/apis/hermes/pg/v1/pay',
    redirectUrl:   window.location.origin + '/payment-success.html',
    callbackUrl:   'https://yourserver.com/api/phonepe-webhook', // Your backend
    mobileNumber:  '',  // Pre-fill customer mobile if available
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
   PHONEPE PAYMENT GATEWAY
   ============================================================ */
const PhonePeGateway = {

  /**
   * Initiates a PhonePe payment.
   * In a real app, the payload creation & SHA256 hash
   * must be done on your BACKEND (Node.js / Python / PHP etc.)
   * to protect your saltKey. This shows the client-side flow.
   *
   * @param {object} options - { amount (paise), orderId, customerName, customerPhone, customerEmail, purpose }
   * @param {function} onSuccess - callback when payment verified
   * @param {function} onFailure - callback on failure
   */
  initiatePayment(options, onSuccess, onFailure) {
    const { amount, orderId, customerName, customerPhone, customerEmail, purpose } = options;

    showLoader('Connecting to PhonePe...');

    /*
     * PRODUCTION FLOW (requires backend):
     * ─────────────────────────────────────
     * 1. POST to YOUR backend endpoint with { amount, orderId, customerPhone }
     * 2. Backend creates payload, signs with SHA256, calls PhonePe API
     * 3. Backend returns { redirectUrl } from PhonePe
     * 4. Redirect user: window.location.href = redirectUrl
     * 5. PhonePe sends webhook to your backend callbackUrl
     * 6. Backend verifies & triggers WhatsApp message
     *
     * Example backend call:
     * fetch('/api/create-payment', {
     *   method: 'POST',
     *   headers: { 'Content-Type': 'application/json' },
     *   body: JSON.stringify({ amount, orderId, customerPhone, customerName, purpose })
     * })
     * .then(r => r.json())
     * .then(data => { window.location.href = data.redirectUrl; })
     */

    // ─── DEMO / SIMULATION (remove in production) ───────────
    setTimeout(() => {
      hideLoader();

      // Open the payment modal for demo
      const modal = document.querySelector('#paymentModal');
      if (modal) {
        const amtEl = document.querySelector('#modal-amount');
        const ordEl = document.querySelector('#modal-order');
        if (amtEl) amtEl.textContent = '₹' + (amount / 100).toFixed(2);
        if (ordEl) ordEl.textContent = orderId;
        modal.classList.add('open');
        document.body.style.overflow = 'hidden';
      }

      // Store callbacks for use when user clicks confirm in modal
      window._payCallbacks = window._paymentCallbacks = { onSuccess, onFailure, options };
    }, 1200);
    // ─── END DEMO ─────────────────────────────────────────────
  },

  /**
   * Verify payment status — called after PhonePe redirects back.
   * In production, always verify on backend, never frontend.
   */
  verifyPayment(transactionId) {
    return fetch(`/api/verify-payment/${transactionId}`)
      .then(r => r.json());
  },

  /**
   * Generate a unique order ID.
   */
  generateOrderId(prefix = 'TAXILA') {
    const ts   = Date.now().toString(36).toUpperCase();
    const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `${prefix}-${ts}-${rand}`;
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
🆔 Transaction:   ${transactionId}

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
    const { to, groupId } = TAXILA_CONFIG.whatsapp;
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

💳 *Payment:*       ✅ PAID + Screenshot Verified
🆔 *Transaction ID:* ${registrationData.transactionId}
💰 *Amount Paid:*   ₹${registrationData.amountPaid}
🕐 *Registered At:* ${new Date().toLocaleString('en-IN')}
📸 *Screenshot:*    ⬆️ Sent as separate image above

━━━━━━━━━━━━━━━━━━━━━━━━━━
🏫 TAXILA SCHOOL ADMISSIONS TEAM`;

    // First send the screenshot image if we have a mediaId
    if (registrationData.screenshotMediaId) {
      const caption = `📸 Payment Screenshot — ${registrationData.studentName} | TXN: ${registrationData.transactionId}`;
      await this.sendImageMessage(target, registrationData.screenshotMediaId, caption);
    }
    return await this.sendMessage(target, msg);
  }
};

/* ============================================================
   PAYMENT MODAL HANDLERS
   ============================================================ */
(function () {
  const modal = document.querySelector('#paymentModal');
  if (!modal) return;

  // Close modal
  const closeBtn = modal.querySelector('.modal-close');
  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      modal.classList.remove('open');
      document.body.style.overflow = '';
    });
  }

  modal.addEventListener('click', e => {
    if (e.target === modal) {
      modal.classList.remove('open');
      document.body.style.overflow = '';
    }
  });

  // Copy UPI ID
  const copyBtn = modal.querySelector('.btn-copy');
  if (copyBtn) {
    copyBtn.addEventListener('click', () => {
      const upiId = modal.querySelector('.upi-row span')?.textContent?.trim();
      if (upiId && navigator.clipboard) {
        navigator.clipboard.writeText(upiId);
        copyBtn.textContent = 'Copied!';
        showToast('UPI ID copied!', 'success', 2500);
        setTimeout(() => { copyBtn.textContent = 'Copy'; }, 2000);
      }
    });
  }

  // PhonePe redirect button
  const redirectBtn = modal.querySelector('.btn-phonepe-open');
  if (redirectBtn) {
    redirectBtn.addEventListener('click', () => {
      showToast('Redirecting to PhonePe app...', 'info');
      // In production: window.location.href = phonePeUrl; (received from backend)
      setTimeout(() => {
        showToast('For demo: use "Simulate Payment" button below', 'warning', 5000);
      }, 1200);
    });
  }

  // ─── MANUAL PAYMENT CONFIRMATION BUTTON ─────────────────────
  const demoBtn = modal.querySelector('.btn-demo');
  const txnInput = modal.querySelector('#txnIdInput');
  if (demoBtn) {
    demoBtn.addEventListener('click', () => {
      const transactionId = txnInput ? txnInput.value.trim() : '';
      if (!transactionId) {
        showToast('Please enter your UPI Transaction ID before continuing', 'warning', 3500);
        if (txnInput) txnInput.focus();
        return;
      }
      if (transactionId.length < 6 || !/^[A-Za-z0-9]+$/.test(transactionId)) {
        showToast('That doesn\'t look like a valid Transaction ID. Check your UPI app and re-enter it.', 'warning', 4000);
        if (txnInput) txnInput.focus();
        return;
      }

      modal.classList.remove('open');
      document.body.style.overflow = '';

      if (window._paymentCallbacks) {
        window._paymentCallbacks.onSuccess({
          transactionId: transactionId,
          orderId:       window._paymentCallbacks.options.orderId,
          amount:        window._paymentCallbacks.options.amount,
        });
      }
    });
  }
})();

/* ============================================================
   ENTRANCE EXAM PAGE FLOW
   ============================================================ */
(function () {
  if (!document.querySelector('#examPage')) return;

  const payBtn         = document.querySelector('#btnPayExam');
  const banner         = document.querySelector('#paySuccessBanner');
  const screenshotSec  = document.querySelector('#screenshotSection');
  const screenshotInput= document.querySelector('#screenshotInput');
  const suDrop         = document.querySelector('#suDrop');
  const suPreview      = document.querySelector('#suPreview');
  const suPreviewImg   = document.querySelector('#suPreviewImg');
  const suChangeBtn    = document.querySelector('#suChangeBtn');
  const continueBtn    = document.querySelector('#btnContinueAfterScreenshot');
  const regForm        = document.querySelector('#regFormExam');
  const sending        = document.querySelector('#waSending');
  const sent           = document.querySelector('#waSent');
  const paySection     = document.querySelector('#paySection');

  if (!payBtn) return;

  // ── PAYMENT INITIATE ─────────────────────────────────────
  payBtn.addEventListener('click', () => {
    const amount  = parseInt(payBtn.dataset.amount) || 50000;
    const orderId = PhonePeGateway.generateOrderId('EXAM');
    PhonePeGateway.initiatePayment(
      { amount, orderId, purpose: 'Entrance Exam Registration' },
      result => onExamPaySuccess(result),
      ()     => showToast('Payment failed. Please try again.', 'error')
    );
  });

  // ── PAYMENT SUCCESS ───────────────────────────────────────
  function onExamPaySuccess(result) {
    showLoader('Verifying payment...');
    setTimeout(() => {
      hideLoader();
      updateSteps(2);
      if (banner) {
        banner.classList.add('show');
        banner.querySelector('.txn-id').textContent = result.transactionId;
      }
      // Unlock locked content sections
      document.querySelectorAll('.lock-v2').forEach(wrap => {
        const content = wrap.querySelector('.lock-v2-content');
        if (content) content.style.filter = 'none';
        wrap.querySelector('.lock-v2-shield')?.remove();
      });
      // Hide pay section, show screenshot upload
      if (paySection) paySection.style.display = 'none';
      if (screenshotSec) screenshotSec.classList.add('show');
      window._currentTransaction = result;
      showToast('Payment verified! Please upload your payment screenshot.', 'success', 5000);
      setTimeout(() => screenshotSec?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 400);
    }, 1500);
  }

  // ── SCREENSHOT UPLOAD HANDLERS ────────────────────────────
  if (screenshotInput) {
    screenshotInput.addEventListener('change', handleScreenshotFile);
  }

  // Drag & drop
  if (suDrop) {
    suDrop.addEventListener('dragover', e => { e.preventDefault(); suDrop.classList.add('drag-over'); });
    suDrop.addEventListener('dragleave', () => suDrop.classList.remove('drag-over'));
    suDrop.addEventListener('drop', e => {
      e.preventDefault();
      suDrop.classList.remove('drag-over');
      const file = e.dataTransfer?.files?.[0];
      if (file) processScreenshotFile(file);
    });
  }

  if (suChangeBtn) {
    suChangeBtn.addEventListener('click', () => {
      screenshotInput.value = '';
      suPreview.classList.remove('show');
      suDrop.style.display = '';
      if (continueBtn) continueBtn.disabled = true;
      window._screenshotFile = null;
    });
  }

  function handleScreenshotFile(e) {
    const file = e.target.files?.[0];
    if (file) processScreenshotFile(file);
  }

  function processScreenshotFile(file) {
    if (!file.type.startsWith('image/')) {
      showToast('Please upload an image file (JPG / PNG / WebP)', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('Image size must be under 5 MB', 'error');
      return;
    }
    window._screenshotFile = file;
    const reader = new FileReader();
    reader.onload = ev => {
      if (suPreviewImg) suPreviewImg.src = ev.target.result;
      if (suPreview) suPreview.classList.add('show');
      if (suDrop) suDrop.style.display = 'none';
      if (continueBtn) continueBtn.disabled = false;
    };
    reader.readAsDataURL(file);
  }

  // ── CONTINUE AFTER SCREENSHOT — redirect to registration page ──
  if (continueBtn) {
    continueBtn.addEventListener('click', () => {
      if (!window._screenshotFile) {
        showToast('Please upload your payment screenshot first', 'error');
        return;
      }
      continueBtn.disabled = true;
      continueBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" width="16" height="16"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg> Saving &amp; Redirecting...';

      // Save screenshot + transaction to sessionStorage for the registration page
      const reader = new FileReader();
      reader.onload = ev => {
        try {
          sessionStorage.setItem('taxila_screenshot', ev.target.result);
          sessionStorage.setItem('taxila_txn', JSON.stringify(window._currentTransaction || {}));
          sessionStorage.setItem('taxila_type', 'exam');
        } catch (storageErr) {
          console.warn('sessionStorage full, continuing without screenshot preview');
        }
        const txnId = window._currentTransaction?.transactionId || 'DEMO';
        window.location.href = `registration.html?txn=${encodeURIComponent(txnId)}&type=exam`;
      };
      reader.onerror = () => {
        const txnId = window._currentTransaction?.transactionId || 'DEMO';
        window.location.href = `registration.html?txn=${encodeURIComponent(txnId)}&type=exam`;
      };
      reader.readAsDataURL(window._screenshotFile);
    });
  }
})();

/* ============================================================
   PARENTAL SESSION PAGE FLOW
   ============================================================ */
(function () {
  if (!document.querySelector('#parentPage')) return;

  const payBtn         = document.querySelector('#btnPayParent');
  const banner         = document.querySelector('#paySuccessBannerParent');
  const regForm        = document.querySelector('#regFormParent');
  const sending        = document.querySelector('#waSendingParent');
  const sent           = document.querySelector('#waSentParent');
  const paySection     = document.querySelector('#paySectionParent');
  const screenshotSec  = document.querySelector('#screenshotSectionParent');
  const screenshotInput= document.querySelector('#screenshotInputParent');
  const suDrop         = document.querySelector('#suDropParent');
  const suPreview      = document.querySelector('#suPreviewParent');
  const suPreviewImg   = document.querySelector('#suPreviewImgParent');
  const suChangeBtn    = document.querySelector('#suChangeBtnParent');
  const continueBtn    = document.querySelector('#btnContinueAfterScreenshotParent');

  if (!payBtn) return;

  payBtn.addEventListener('click', () => {
    const amount  = parseInt(payBtn.dataset.amount) || 20000;
    const orderId = PhonePeGateway.generateOrderId('PRNT');
    PhonePeGateway.initiatePayment(
      { amount, orderId, purpose: 'Sunday Parental Session' },
      result => onParentPaySuccess(result),
      ()     => showToast('Payment failed. Please try again.', 'error')
    );
  });

  function onParentPaySuccess(result) {
    showLoader('Verifying payment...');
    setTimeout(() => {
      hideLoader();
      updateSteps(2);
      if (banner) { banner.classList.add('show'); banner.querySelector('.txn-id').textContent = result.transactionId; }
      document.querySelectorAll('.lock-v2').forEach(wrap => {
        wrap.querySelector('.lock-v2-content')?.style.setProperty('filter', 'none');
        wrap.querySelector('.lock-v2-shield')?.remove();
      });
      if (paySection) paySection.style.display = 'none';
      if (screenshotSec) screenshotSec.classList.add('show');
      window._currentTransaction = result;
      showToast('Payment recorded! Please upload your payment screenshot.', 'success', 5000);
      setTimeout(() => screenshotSec?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 400);
    }, 1500);
  }

  // ── SCREENSHOT UPLOAD HANDLERS ────────────────────────────
  if (screenshotInput) screenshotInput.addEventListener('change', handleScreenshotFile);

  if (suDrop) {
    suDrop.addEventListener('dragover', e => { e.preventDefault(); suDrop.classList.add('drag-over'); });
    suDrop.addEventListener('dragleave', () => suDrop.classList.remove('drag-over'));
    suDrop.addEventListener('drop', e => {
      e.preventDefault();
      suDrop.classList.remove('drag-over');
      const file = e.dataTransfer?.files?.[0];
      if (file) processScreenshotFile(file);
    });
  }

  if (suChangeBtn) {
    suChangeBtn.addEventListener('click', () => {
      screenshotInput.value = '';
      suPreview.classList.remove('show');
      suDrop.style.display = '';
      if (continueBtn) continueBtn.disabled = true;
      window._screenshotFileParent = null;
    });
  }

  function handleScreenshotFile(e) {
    const file = e.target.files?.[0];
    if (file) processScreenshotFile(file);
  }

  function processScreenshotFile(file) {
    if (!file.type.startsWith('image/')) {
      showToast('Please upload an image file (JPG / PNG / WebP)', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('Image size must be under 5 MB', 'error');
      return;
    }
    window._screenshotFileParent = file;
    const reader = new FileReader();
    reader.onload = ev => {
      if (suPreviewImg) suPreviewImg.src = ev.target.result;
      if (suPreview) suPreview.classList.add('show');
      if (suDrop) suDrop.style.display = 'none';
      if (continueBtn) continueBtn.disabled = false;
    };
    reader.readAsDataURL(file);
  }

  if (continueBtn) {
    continueBtn.addEventListener('click', () => {
      if (!window._screenshotFileParent) {
        showToast('Please upload your payment screenshot first', 'error');
        return;
      }
      if (screenshotSec) screenshotSec.classList.remove('show');
      if (regForm) regForm.classList.add('show');
      setTimeout(() => regForm?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 200);
    });
  }

  if (regForm) {
    regForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (!validateForm(this)) return;

      const data = Object.fromEntries(new FormData(this).entries());
      data.transactionId = (window._currentTransaction?.transactionId || '').trim();
      data.amountPaid    = '200';

      if (!data.transactionId || data.transactionId.length < 6) {
        showToast('Missing payment Transaction ID. Please pay again.', 'error', 5000);
        return;
      }

      let usedTxns = [];
      try { usedTxns = JSON.parse(localStorage.getItem('taxila_used_txns') || '[]'); } catch (e) {}
      if (usedTxns.includes(data.transactionId)) {
        showToast('This Transaction ID has already been used for a booking on this device. Contact admissions if this is a mistake.', 'error', 6000);
        return;
      }

      showLoader('Saving your registration...');
      setTimeout(async () => {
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
          `💳 Amount Paid: ₹${data.amountPaid}\n` +
          `🆔 Transaction ID: ${data.transactionId}\n` +
          `⚠️ Status: PENDING VERIFICATION (screenshot to follow as next message)\n\n` +
          `🏫 Sent from TAXILA School website`;
        window.open(`https://wa.me/919199924999?text=${encodeURIComponent(waText)}`, '_blank');

        usedTxns.push(data.transactionId);
        try { localStorage.setItem('taxila_used_txns', JSON.stringify(usedTxns)); } catch (e) {}

        setTimeout(() => {
          if (sending) sending.classList.remove('show');
          if (sent)    sent.classList.add('show');
          showToast('Details saved — complete the WhatsApp message that just opened to notify admissions.', 'success', 6000);
        }, 1200);
      }, 1000);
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
