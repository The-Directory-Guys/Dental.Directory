// "Suggest a correction" on clinic pages. No sign-in needed.
// Opened by any [data-action="submit-info"] button (data-type picks the topic).
// Saved to the feedback table with "suggest_correction=<topic>" on page_url;
// the table's trigger emails us. Nothing on the site changes automatically.
(function () {
  'use strict';

  if (!document.getElementById('profile-content')) return;

  const SUPABASE_URL = window.DC_SUPABASE_URL || 'https://ydcminsdkiccbngkbvpg.supabase.co';
  const ANON_KEY = window.DC_SUPABASE_ANON_KEY || 'sb_publishable_ikGnFs7m_Q8oIJLOddKuSg_6A8Mkoed';
  const CONTACT_EMAIL = 'dentalcomparenz@gmail.com';

  const TYPES = [
    { value: 'price',    label: 'Price',                      ph: 'e.g. A checkup is now $95. I was quoted this by phone in June.' },
    { value: 'phone',    label: 'Phone number',               ph: 'e.g. 04 123 4567' },
    { value: 'address',  label: 'Address',                    ph: 'e.g. 12 High Street, Lower Hutt' },
    { value: 'hours',    label: 'Opening hours',              ph: 'e.g. Open Saturdays 9am to 1pm' },
    { value: 'website',  label: 'Website link',               ph: 'e.g. The link is broken. Their website is now www.example.co.nz' },
    { value: 'booking',  label: 'Online booking',             ph: 'e.g. The booking link opens a different branch' },
    { value: 'services', label: 'Services or team',           ph: 'e.g. Dr Smith no longer works here' },
    { value: 'closed',   label: 'Clinic has closed or moved', ph: 'e.g. Closed in March, or moved to 12 High Street' },
    { value: 'other',    label: 'Something else',             ph: 'Tell us what needs fixing' },
  ];

  const CSS = `
    #sub-overlay { display:none; position:fixed; inset:0; background:rgba(0,0,0,.5); z-index:9500; align-items:center; justify-content:center; padding:1rem; }
    #sub-modal { background:#fff; border-radius:16px; padding:2rem; width:min(460px,100%); max-height:90vh; overflow-y:auto; box-shadow:0 12px 48px rgba(0,0,0,.22); position:relative; box-sizing:border-box; }
    #sub-close { position:absolute; top:.75rem; right:.75rem; background:none; border:none; font-size:1.125rem; cursor:pointer; color:#64748b; width:2.25rem; height:2.25rem; line-height:1; }
    #sub-close:hover { color:#1e293b; }
    .sub-h3 { margin:0 2rem .25rem 0; font-size:1.2rem; font-weight:700; color:var(--clr-navy,#0f2a4a); }
    .sub-lead { font-size:.9rem; color:#475569; margin:0 0 1.25rem; }
    .sub-label { display:block; font-size:.875rem; font-weight:600; color:#374151; margin-bottom:.35rem; }
    .sub-optional { font-weight:400; color:#64748b; }
    .sub-input,.sub-select,.sub-textarea { width:100%; box-sizing:border-box; padding:.625rem .75rem; border:1.5px solid #cbd5e1; border-radius:8px; font-size:1rem; font-family:inherit; color:#1e293b; background:#fff; }
    .sub-input:focus-visible,.sub-select:focus-visible,.sub-textarea:focus-visible { outline:2px solid var(--clr-teal,#0d9488); outline-offset:1px; }
    .sub-textarea { resize:vertical; }
    .sub-field { margin-bottom:1rem; }
    .sub-current { margin:-.35rem 0 1rem; padding:.5rem .75rem; border-radius:8px; background:#f1f5f9; font-size:.875rem; color:#334155; overflow-wrap:anywhere; }
    .sub-hint { font-size:.8rem; color:#64748b; margin:.35rem 0 0; }
    .sub-err { font-size:.875rem; color:#b91c1c; margin:0 0 .75rem; }
    .sub-btn { display:block; width:100%; padding:.75rem; border:none; border-radius:8px; font-size:1rem; font-weight:600; cursor:pointer; font-family:inherit; background:var(--clr-navy,#0f2a4a); color:#fff; }
    .sub-btn:hover { opacity:.92; }
    .sub-btn:disabled { opacity:.6; cursor:default; }
    .sub-owner { margin:1rem 0 0; font-size:.85rem; color:#475569; text-align:center; }
    .sub-owner a { color:var(--clr-teal,#0d9488); font-weight:600; }
    .sub-hp { position:absolute; left:-9999px; width:1px; height:1px; overflow:hidden; }
    .sub-done { text-align:center; padding:1rem 0 .25rem; }
    .sub-done p { color:#475569; font-size:.95rem; margin:.5rem 0 1.25rem; line-height:1.6; }
    @media (max-width:480px) { #sub-modal { padding:1.5rem 1.25rem; } }
  `;

  const $ = id => document.getElementById(id);
  const clinicName = () => $('profile-name')?.textContent.trim() || 'this clinic';
  const clinicId = () =>
    new URLSearchParams(window.location.search).get('id') ||
    (window.__CLINIC_ID__ ? String(window.__CLINIC_ID__) : '');

  // What the page shows now, so people can see what they're correcting
  function currentValue(type) {
    const box = document.querySelector('.contact-box');
    if (!box) return '';
    if (type === 'phone') return box.querySelector('a[data-dc-ev="phone_click"]')?.textContent.trim() || '';
    if (type === 'website') return box.querySelector('a[data-dc-ev="website_click"]')?.getAttribute('href') || '';
    if (type === 'address' || type === 'closed') return box.querySelector('[data-field="address"]')?.textContent.trim() || '';
    return '';
  }

  let lastFocus = null;
  let sending = false;

  function buildModal() {
    if ($('sub-overlay')) return;
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);

    const el = document.createElement('div');
    el.id = 'sub-overlay';
    el.innerHTML = `
      <div id="sub-modal" role="dialog" aria-modal="true" aria-labelledby="sub-title">
        <button type="button" id="sub-close" aria-label="Close">&#x2715;</button>
        <form id="sub-form" novalidate>
          <h3 class="sub-h3" id="sub-title">Suggest a correction</h3>
          <p class="sub-lead" id="sub-clinic-label"></p>
          <div class="sub-field">
            <label class="sub-label" for="sub-type">What's wrong?</label>
            <select id="sub-type" class="sub-select">
              <option value="">Choose one</option>
              ${TYPES.map(t => `<option value="${t.value}">${t.label}</option>`).join('')}
            </select>
          </div>
          <div class="sub-current" id="sub-current" hidden></div>
          <div class="sub-field">
            <label class="sub-label" for="sub-details">What should it say?</label>
            <textarea id="sub-details" class="sub-textarea" rows="3" maxlength="1000"></textarea>
          </div>
          <div class="sub-field">
            <label class="sub-label" for="sub-email">Your email <span class="sub-optional">(optional)</span></label>
            <input id="sub-email" class="sub-input" type="email" maxlength="200" autocomplete="email" aria-describedby="sub-email-hint">
            <p class="sub-hint" id="sub-email-hint">Only used if we have a question about your correction.</p>
          </div>
          <div class="sub-hp" aria-hidden="true"><label>Leave this empty <input id="sub-hp" type="text" tabindex="-1" autocomplete="off"></label></div>
          <p class="sub-err" id="sub-err" role="alert" hidden></p>
          <button type="submit" class="sub-btn" id="sub-submit">Send correction</button>
          <p class="sub-owner">Is this your clinic? <a id="sub-claim" href="#">Claim it to update it yourself</a></p>
        </form>
        <div id="sub-done" class="sub-done" hidden tabindex="-1">
          <h3 class="sub-h3" style="margin-right:0">Thanks for your help</h3>
          <p>We'll check this before changing anything on the page.</p>
          <button type="button" class="sub-btn" id="sub-done-close">Close</button>
        </div>
      </div>`;
    document.body.appendChild(el);

    el.addEventListener('mousedown', e => { if (e.target === el) closeModal(); });
    $('sub-close').addEventListener('click', closeModal);
    $('sub-done-close').addEventListener('click', closeModal);
    $('sub-type').addEventListener('change', syncType);
    $('sub-form').addEventListener('submit', onSubmit);
    el.addEventListener('keydown', keepFocusInside);
  }

  function syncType() {
    const type = TYPES.find(t => t.value === $('sub-type').value);
    $('sub-details').placeholder = type ? type.ph : '';
    const now = type ? currentValue(type.value) : '';
    $('sub-current').hidden = !now;
    $('sub-current').textContent = now ? `Listed now: ${now}` : '';
    showError('');
  }

  function showError(text) {
    $('sub-err').textContent = text;
    $('sub-err').hidden = !text;
  }

  function openModal(type) {
    buildModal();
    lastFocus = document.activeElement;
    $('sub-done').hidden = true;
    $('sub-form').hidden = false;
    $('sub-clinic-label').textContent = clinicName();
    $('sub-claim').href = `/claim.html?id=${encodeURIComponent(clinicId())}&name=${encodeURIComponent(clinicName())}`;
    if (type) $('sub-type').value = type;
    // Opened from a general link: don't keep the topic from an earlier link
    else if (!$('sub-details').value.trim()) $('sub-type').value = '';
    syncType();
    $('sub-overlay').style.display = 'flex';
    document.body.style.overflow = 'hidden';
    (type ? $('sub-details') : $('sub-type')).focus();
  }

  function closeModal() {
    const el = $('sub-overlay');
    if (!el || el.style.display === 'none') return;
    el.style.display = 'none';
    document.body.style.overflow = '';
    if (lastFocus && lastFocus.isConnected) lastFocus.focus();
  }

  function keepFocusInside(e) {
    if (e.key !== 'Tab') return;
    const items = [...$('sub-modal').querySelectorAll('button,select,textarea,input:not([tabindex="-1"]),a[href]')]
      .filter(x => x.offsetParent !== null);
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  function showDone() {
    $('sub-form').reset();
    $('sub-form').hidden = true;
    $('sub-done').hidden = false;
    $('sub-done').focus();
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (sending) return;
    const type = TYPES.find(t => t.value === $('sub-type').value);
    const details = $('sub-details').value.trim();
    const email = $('sub-email').value.trim();

    if (!type) { showError('Please choose what\'s wrong.'); $('sub-type').focus(); return; }
    if (!details) { showError('Please tell us what it should say.'); $('sub-details').focus(); return; }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showError('Please check your email address, or leave it blank.'); $('sub-email').focus(); return;
    }
    if ($('sub-hp').value) { showDone(); return; } // filled in by a bot
    showError('');

    const now = currentValue(type.value);
    const comment = [
      `CORRECTION: ${clinicName()} (clinic ${clinicId() || 'unknown'})`,
      `What's wrong: ${type.label}`,
      now ? `Listed now: ${now}` : '',
      `Suggested: ${details}`,
      email ? `Contact: ${email}` : '',
    ].filter(Boolean).join('\n');
    const query = new URLSearchParams(window.location.pathname.endsWith('/dentist.html') ? { id: clinicId() } : {});
    query.set('suggest_correction', type.value);

    const btn = $('sub-submit');
    sending = true; btn.disabled = true; btn.textContent = 'Sending...';
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/feedback`, {
        method: 'POST',
        headers: {
          'apikey': ANON_KEY,
          'Authorization': `Bearer ${ANON_KEY}`,
          'Content-Type': 'application/json',
          'Prefer': 'return=minimal',
        },
        body: JSON.stringify({
          page_url: `${window.location.pathname}?${query}`,
          comment,
          user_agent: navigator.userAgent,
        }),
      });
      if (!res.ok) throw new Error(res.status);
      showDone();
    } catch (_) {
      showError(`Sorry, that didn't send. Please try again, or email ${CONTACT_EMAIL}.`);
    } finally {
      sending = false; btn.disabled = false; btn.textContent = 'Send correction';
    }
  }

  document.addEventListener('click', e => {
    const btn = e.target.closest('[data-action="submit-info"]');
    if (btn) openModal(btn.dataset.type || '');
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
})();
