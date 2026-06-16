/* ============================================================
   TAXILA SCHOOL — CORE JS v2
   Scroll Reveal · Countdown · Slider · Testimonials ·
   Mobile Nav · Back-to-Top · WhatsApp Float · Toast
   ============================================================ */

/* ── Navbar scroll ─────────────────────────────────────────── */
(function () {
  const nav = document.querySelector('.navbar');
  if (!nav) return;
  const update = () => nav.classList.toggle('scrolled', window.scrollY > 80);
  window.addEventListener('scroll', update, { passive: true });
  update();
})();

/* ── Full-screen Mobile Nav ────────────────────────────────── */
(function () {
  const hamburger = document.querySelector('.hamburger');
  const overlay   = document.querySelector('.mobile-nav-overlay');
  const closeBtn  = document.querySelector('.mobile-nav-close');
  if (!hamburger || !overlay) return;

  function open() {
    hamburger.classList.add('open');
    overlay.classList.add('open');
    document.body.style.overflow = 'hidden';
  }
  function close() {
    hamburger.classList.remove('open');
    overlay.classList.remove('open');
    document.body.style.overflow = '';
  }

  hamburger.addEventListener('click', () => {
    overlay.classList.contains('open') ? close() : open();
  });
  if (closeBtn) closeBtn.addEventListener('click', close);
  overlay.querySelectorAll('a').forEach(a => a.addEventListener('click', close));
})();

/* ── Scroll Reveal ─────────────────────────────────────────── */
(function () {
  const els = document.querySelectorAll('[data-reveal]');
  if (!els.length) return;

  const obs = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.classList.add('revealed');
        obs.unobserve(e.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

  els.forEach(el => obs.observe(el));
})();

/* ── Hero Slider ───────────────────────────────────────────── */
(function () {
  const slides   = document.querySelectorAll('.slide');
  const dots     = document.querySelectorAll('.slider-dot');
  const progress = document.querySelector('.hero-progress');
  if (!slides.length) return;

  let current  = 0;
  let autoTimer;
  const DELAY  = 5000;

  function goTo(n) {
    slides[current].classList.remove('active');
    if (dots[current]) dots[current].classList.remove('active');
    current = (n + slides.length) % slides.length;
    slides[current].classList.add('active');
    if (dots[current]) dots[current].classList.add('active');
    resetProgress();
  }

  function resetProgress() {
    if (!progress) return;
    progress.style.animation = 'none';
    void progress.offsetWidth;
    progress.style.animation = '';
  }

  function startAuto() {
    clearInterval(autoTimer);
    autoTimer = setInterval(() => goTo(current + 1), DELAY);
  }

  // Init
  slides[0].classList.add('active');
  if (dots[0]) dots[0].classList.add('active');
  startAuto();

  // Dots
  dots.forEach((d, i) => d.addEventListener('click', () => { goTo(i); startAuto(); }));

  // Arrows
  const prev = document.querySelector('.slider-arrow.prev');
  const next = document.querySelector('.slider-arrow.next');
  if (prev) prev.addEventListener('click', () => { goTo(current - 1); startAuto(); });
  if (next) next.addEventListener('click', () => { goTo(current + 1); startAuto(); });

  // Swipe
  const hero = document.querySelector('.hero-slider');
  if (hero) {
    let sx = 0;
    hero.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
    hero.addEventListener('touchend',   e => {
      const d = sx - e.changedTouches[0].clientX;
      if (Math.abs(d) > 50) { d > 0 ? goTo(current + 1) : goTo(current - 1); startAuto(); }
    }, { passive: true });
    hero.addEventListener('mouseenter', () => clearInterval(autoTimer));
    hero.addEventListener('mouseleave', startAuto);
  }
})();

/* ── Countdown Timer ───────────────────────────────────────── */
(function () {
  const el = document.querySelector('.countdown-banner');
  if (!el) return;

  // Target: July 20, 2025 09:00:00 IST
  const TARGET = new Date('2025-07-20T09:00:00+05:30');

  function pad(n) { return String(n).padStart(2, '0'); }

  function tick() {
    const now  = new Date();
    const diff = TARGET - now;

    if (diff <= 0) {
      document.querySelector('#cd-days')?.parentElement?.parentElement?.remove();
      return;
    }

    const d  = Math.floor(diff / 86400000);
    const h  = Math.floor((diff % 86400000) / 3600000);
    const m  = Math.floor((diff % 3600000)  / 60000);
    const s  = Math.floor((diff % 60000)    / 1000);

    const days = document.querySelector('#cd-days');
    const hrs  = document.querySelector('#cd-hrs');
    const mins = document.querySelector('#cd-mins');
    const secs = document.querySelector('#cd-secs');

    if (days) days.textContent = pad(d);
    if (hrs)  hrs.textContent  = pad(h);
    if (mins) mins.textContent = pad(m);
    if (secs) secs.textContent = pad(s);
  }

  tick();
  setInterval(tick, 1000);
})();

/* ── Testimonials Carousel ─────────────────────────────────── */
(function () {
  const track = document.querySelector('.testimonials-track');
  const dots  = document.querySelectorAll('.tc-dot');
  const prev  = document.querySelector('.tc-arrow.tc-prev');
  const next  = document.querySelector('.tc-arrow.tc-next');
  if (!track) return;

  const cards  = track.querySelectorAll('.testimonial-card');
  const total  = cards.length;
  let current  = 0;
  let autoTimer;

  function getVisible() {
    if (window.innerWidth < 520)  return 1;
    if (window.innerWidth < 900)  return 2;
    return 3;
  }

  function getCardWidth() {
    if (!cards[0]) return 0;
    return cards[0].offsetWidth + 24; // gap
  }

  function goTo(n) {
    const vis = getVisible();
    const max = Math.max(0, total - vis);
    current = Math.max(0, Math.min(n, max));
    track.style.transform = `translateX(-${current * getCardWidth()}px)`;
    dots.forEach((d, i) => d.classList.toggle('active', i === current));
  }

  function startAuto() {
    clearInterval(autoTimer);
    autoTimer = setInterval(() => {
      const vis = getVisible();
      const max = Math.max(0, total - vis);
      goTo(current >= max ? 0 : current + 1);
    }, 3500);
  }

  // Init dots
  dots.forEach((d, i) => d.addEventListener('click', () => { goTo(i); startAuto(); }));
  if (prev) prev.addEventListener('click', () => { goTo(current - 1); startAuto(); });
  if (next) next.addEventListener('click', () => { goTo(current + 1); startAuto(); });

  window.addEventListener('resize', () => goTo(0), { passive: true });

  goTo(0);
  startAuto();

  // Pause on hover
  track.addEventListener('mouseenter', () => clearInterval(autoTimer));
  track.addEventListener('mouseleave', startAuto);
})();

/* ── Accordion ─────────────────────────────────────────────── */
document.querySelectorAll('.accordion-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const body    = btn.nextElementSibling;
    const isOpen  = btn.classList.contains('open');
    document.querySelectorAll('.accordion-btn').forEach(b => {
      b.classList.remove('open');
      if (b.nextElementSibling) b.nextElementSibling.classList.remove('open');
    });
    if (!isOpen) {
      btn.classList.add('open');
      if (body) body.classList.add('open');
    }
  });
});

/* ── Counter Animation ─────────────────────────────────────── */
(function () {
  const stats = document.querySelectorAll('.stat-num[data-count]');
  if (!stats.length) return;

  const obs = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el  = e.target;
      const end = parseInt(el.dataset.count);
      const suf = el.dataset.suffix || '';
      const prf = el.dataset.prefix || '';
      const gld = el.dataset.gold   || '';
      let v = 0;
      const step = Math.max(1, Math.floor(end / 60));
      const t = setInterval(() => {
        v = Math.min(v + step, end);
        el.innerHTML = prf + v.toLocaleString() + '<span class="gold">' + suf + gld + '</span>';
        if (v >= end) clearInterval(t);
      }, 28);
      obs.unobserve(el);
    });
  }, { threshold: 0.5 });

  stats.forEach(s => obs.observe(s));
})();

/* ── Payment method tabs ───────────────────────────────────── */
document.querySelectorAll('.pay-method-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.pay-method-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
  });
});

/* ── Back-to-Top ───────────────────────────────────────────── */
(function () {
  const btn = document.querySelector('.back-to-top');
  if (!btn) return;
  window.addEventListener('scroll', () => {
    btn.classList.toggle('visible', window.scrollY > 400);
  }, { passive: true });
  btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
})();

/* ── Smooth Anchor Scroll ──────────────────────────────────── */
document.querySelectorAll('a[href^="#"]').forEach(a => {
  a.addEventListener('click', e => {
    const target = document.querySelector(a.getAttribute('href'));
    if (target) {
      e.preventDefault();
      window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - 80, behavior: 'smooth' });
    }
  });
});

/* ── Toast ─────────────────────────────────────────────────── */
window.showToast = function (msg, type = 'default', duration = 4000) {
  let wrap = document.querySelector('.toast-wrap');
  if (!wrap) {
    wrap = document.createElement('div');
    wrap.className = 'toast-wrap';
    document.body.appendChild(wrap);
  }
  const icons = {
    success: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>`,
    error:   `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
    warning: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/></svg>`,
    default: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
  };
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.innerHTML = (icons[type] || icons.default) + `<span>${msg}</span>`;
  wrap.appendChild(t);
  setTimeout(() => {
    t.style.cssText = 'opacity:0;transform:translateY(10px);transition:all .3s ease;';
    setTimeout(() => t.remove(), 300);
  }, duration);
};

/* ── Page Loader ───────────────────────────────────────────── */
window.showLoader = function (msg = 'Processing...') {
  let l = document.querySelector('.page-loader');
  if (!l) {
    l = document.createElement('div');
    l.className = 'page-loader';
    l.innerHTML = `<div class="loader-ring"></div><p></p>`;
    document.body.appendChild(l);
  }
  l.querySelector('p').textContent = msg;
  l.classList.add('active');
};
window.hideLoader = function () {
  document.querySelector('.page-loader')?.classList.remove('active');
};

/* ── Modal ─────────────────────────────────────────────────── */
(function () {
  const modal = document.querySelector('#paymentModal');
  if (!modal) return;

  const close = () => {
    modal.classList.remove('open');
    document.body.style.overflow = '';
  };

  modal.querySelector('.modal-close')?.addEventListener('click', close);
  modal.addEventListener('click', e => { if (e.target === modal) close(); });

  const copyBtn = modal.querySelector('.btn-copy');
  if (copyBtn) {
    copyBtn.addEventListener('click', () => {
      const id = modal.querySelector('.upi-row span')?.textContent?.trim();
      if (id && navigator.clipboard) {
        navigator.clipboard.writeText(id);
        copyBtn.textContent = 'Copied!';
        showToast('UPI ID copied to clipboard', 'success', 2200);
        setTimeout(() => { copyBtn.textContent = 'Copy'; }, 2000);
      }
    });
  }

  const demoBtn = modal.querySelector('.btn-demo');
  if (demoBtn) {
    demoBtn.addEventListener('click', () => {
      close();
      window._payCallbacks?.onSuccess?.({
        transactionId: 'TXN' + Date.now(),
        orderId:       window._payCallbacks?.options?.orderId,
        amount:        window._payCallbacks?.options?.amount,
      });
    });
  }

  const openBtn = modal.querySelector('.btn-phonepe-open');
  if (openBtn) {
    openBtn.addEventListener('click', () => {
      showToast('Redirecting to PhonePe...', 'default');
      setTimeout(() => showToast('Demo: use "Simulate Payment" button', 'warning', 5000), 1200);
    });
  }
})();

/* ── Form validation ───────────────────────────────────────── */
window.validateForm = function (form) {
  let ok = true;
  form.querySelectorAll('[required]').forEach(f => {
    const v = f.value.trim();
    if (!v)                                              { markError(f, 'Required field'); ok = false; }
    else if (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { markError(f, 'Valid email required'); ok = false; }
    else if (f.dataset.type === 'phone' && !/^[6-9]\d{9}$/.test(v.replace(/\D/g, ''))) { markError(f, '10-digit mobile number'); ok = false; }
    else clearError(f);
  });
  if (!ok) showToast('Please fill in all required fields.', 'warning');
  return ok;
};

function markError(f, msg) {
  f.style.borderColor = '#DC2626';
  f.style.boxShadow   = '0 0 0 3px rgba(220,38,38,.1)';
  let e = f.parentElement.querySelector('.field-err');
  if (!e) {
    e = document.createElement('p');
    e.className = 'field-err';
    e.style.cssText = 'color:#DC2626;font-size:.7rem;font-weight:600;margin-top:4px;';
    f.parentElement.appendChild(e);
  }
  e.textContent = msg;
}
function clearError(f) {
  f.style.borderColor = '';
  f.style.boxShadow   = '';
  f.parentElement.querySelector('.field-err')?.remove();
}

document.querySelectorAll('.form-control').forEach(f => {
  f.addEventListener('input', () => clearError(f));
});

/* ── Dark / Light Mode Toggle ──────────────────────────────── */
(function () {
  const btn   = document.getElementById('darkToggle');
  const root  = document.documentElement;
  const KEY   = 'taxila-theme';

  const saved = localStorage.getItem(KEY) || 'light';
  root.setAttribute('data-theme', saved);

  if (!btn) return;
  btn.addEventListener('click', () => {
    const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    localStorage.setItem(KEY, next);
  });
})();

/* ── Seat Counter Pulse ────────────────────────────────────── */
(function () {
  const el = document.getElementById('seatCount');
  if (!el) return;
  let seats = 18;
  setInterval(() => {
    if (seats > 12 && Math.random() < 0.06) {
      seats--;
      el.textContent = seats;
      el.style.color = seats <= 14 ? '#DC2626' : '#C2410C';
    }
  }, 8000);
})();




/* ── Sticky Mobile CTA — hide after scroll past hero ──────── */
(function () {
  const bar = document.getElementById('stickyMobileCta');
  if (!bar) return;
  window.addEventListener('scroll', () => {
    const heroH = document.querySelector('.hero-slider')?.offsetHeight || 500;
    bar.style.transform = window.scrollY > heroH ? 'translateY(0)' : 'translateY(110%)';
  }, { passive: true });
  bar.style.transform = 'translateY(110%)';
  bar.style.transition = 'transform .4s cubic-bezier(.4,0,.2,1)';
})();
