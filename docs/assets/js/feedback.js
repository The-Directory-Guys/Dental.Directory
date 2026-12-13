(function () {
  'use strict';

  const SUPABASE_URL = window.DC_SUPABASE_URL || 'https://ydcminsdkiccbngkbvpg.supabase.co';
  const ANON_KEY = window.DC_SUPABASE_ANON_KEY || 'sb_publishable_ikGnFs7m_Q8oIJLOddKuSg_6A8Mkoed';

  function init() {
    const wrapper = document.createElement('div');
    wrapper.id = 'fb-widget';
    wrapper.innerHTML = `
      <button id="fb-tab" aria-label="Give feedback" aria-expanded="false">
        <span>Feedback</span>
      </button>
      <div id="fb-panel" hidden role="dialog" aria-label="Feedback">
        <div class="fb-header">
          <span class="fb-header-title">Share feedback</span>
          <button class="fb-close" aria-label="Close">✕</button>
        </div>
        <div class="fb-body">
          <div id="fb-s1" class="fb-step">
            <p class="fb-question">Did you find what you were looking for?</p>
            <div class="fb-yn-row">
              <button class="fb-yn fb-yn--yes" data-found="true">✓&nbsp; Yes</button>
              <button class="fb-yn fb-yn--no"  data-found="false">✗&nbsp; No</button>
            </div>
          </div>

          <div id="fb-s2" class="fb-step" hidden>
            <p id="fb-msg" class="fb-msg"></p>

            <div class="fb-field">
              <label class="fb-label">Tell us more <span class="fb-opt">(optional)</span></label>
              <textarea id="fb-comment" class="fb-textarea" rows="3"
                placeholder="What were you looking for? Any suggestions?"></textarea>
            </div>

            <div class="fb-field">
              <label class="fb-label">Overall rating <span class="fb-opt">(optional)</span></label>
              <div class="fb-stars" id="fb-overall" data-field="overall"></div>
            </div>

            <details class="fb-aspects-wrap">
              <summary class="fb-aspects-toggle">
                Rate specific aspects <span class="fb-opt">(optional)</span>
              </summary>
              <div class="fb-aspects">
                <div class="fb-aspect">
                  <span>Search &amp; Filters</span>
                  <div class="fb-stars" data-field="search"></div>
                </div>
                <div class="fb-aspect">
                  <span>Clinic Information</span>
                  <div class="fb-stars" data-field="clinic_info"></div>
                </div>
                <div class="fb-aspect">
                  <span>Pricing Data</span>
                  <div class="fb-stars" data-field="pricing"></div>
                </div>
                <div class="fb-aspect">
                  <span>Reviews</span>
                  <div class="fb-stars" data-field="reviews"></div>
                </div>
              </div>
            </details>

            <button id="fb-submit" class="fb-submit">Submit feedback</button>
          </div>

          <div id="fb-s3" class="fb-step fb-thanks" hidden>
            <div class="fb-thanks-icon">🙏</div>
            <p class="fb-thanks-title">Thanks for your feedback!</p>
            <p class="fb-thanks-sub">It helps us improve the site.</p>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(wrapper);

    const tab      = document.getElementById('fb-tab');
    const panel    = document.getElementById('fb-panel');
    const closeBtn = wrapper.querySelector('.fb-close');
    const s1       = document.getElementById('fb-s1');
    const s2       = document.getElementById('fb-s2');
    const s3       = document.getElementById('fb-s3');
    const msg      = document.getElementById('fb-msg');
    const comment  = document.getElementById('fb-comment');
    const submit   = document.getElementById('fb-submit');

    let foundIt = null;
    let sent = false;          // a row has been saved for this answer
    let autoTrigger = null;    // 'back' or 'timer' when the panel opened by itself

    // ---- Automatic prompt ----
    // Asks once per visit, at the moment someone has just judged a result:
    // after viewing a clinic page and coming back to a listing. On phones a
    // 60-second fallback covers people who never open a clinic page.
    // Anyone who answers isn't asked automatically again for 30 days.
    const SS_VIEWED = 'dc_fb_viewed_clinic';
    const SS_SHOWN  = 'dc_fb_auto_shown';
    const LS_DONE   = 'dc_fb_answered_at';
    const DAY = 864e5;
    const path = window.location.pathname;
    const isClinicPage  = path.startsWith('/clinic/') || path.endsWith('/dentist.html');
    const isListingPage = !!document.getElementById('dentist-grid') || path.endsWith('/nearby.html');
    const store = (st, k, v) => { try { return v === undefined ? st.getItem(k) : st.setItem(k, v); } catch (_) { return null; } };

    if (isClinicPage) store(sessionStorage, SS_VIEWED, '1');

    // On clinic pages, point people reporting wrong details to the correction
    // form (submit.js opens it), so we know which clinic and which detail.
    if (isClinicPage && document.querySelector('script[src*="submit.js"]')) {
      s1.insertAdjacentHTML('afterbegin', `
        <p class="fb-correction">Are this clinic's details wrong?
          <button type="button" data-action="submit-info">Suggest a correction</button></p>`);
      s1.querySelector('.fb-correction button').addEventListener('click', () => {
        close();
        tab.focus();   // where focus returns when the form closes
      });
    }

    function autoOpen(trigger) {
      if (!panel.hidden || store(sessionStorage, SS_SHOWN)) return;
      // Don't pop up over someone filling in a correction
      if (document.getElementById('sub-overlay')?.style.display === 'flex') return;
      const answered = +store(localStorage, LS_DONE) || 0;
      if (Date.now() - answered < 30 * DAY) return;
      store(sessionStorage, SS_SHOWN, '1');
      autoTrigger = trigger;
      panel.hidden = false;
      tab.setAttribute('aria-expanded', 'true');
    }

    if (isListingPage) {
      // pageshow also fires when Back restores the page from the browser cache
      window.addEventListener('pageshow', () => {
        if (store(sessionStorage, SS_VIEWED)) setTimeout(() => autoOpen('back'), 800);
      });
    }
    if ((isListingPage || isClinicPage) && window.matchMedia && window.matchMedia('(pointer: coarse)').matches) {
      setTimeout(() => autoOpen('timer'), 60000);
    }

    // Saves the answer. Called on Submit, and also when someone answers
    // Yes/No but then closes the panel or leaves, so that answer isn't lost.
    function send(extra) {
      if (sent || foundIt === null) return;
      sent = true;
      store(localStorage, LS_DONE, String(Date.now()));
      const body = Object.assign({
        page_url: path + (autoTrigger ? `?auto=${autoTrigger}` : ''),
        found_it: foundIt,
        user_agent: navigator.userAgent,
      }, extra || {});
      return fetch(`${SUPABASE_URL}/rest/v1/feedback`, {
        method: 'POST',
        keepalive: true,
        headers: {
          'apikey': ANON_KEY,
          'Authorization': `Bearer ${ANON_KEY}`,
          'Content-Type': 'application/json',
          'Prefer': 'return=minimal',
        },
        body: JSON.stringify(body),
      }).catch(() => {});
    }
    window.addEventListener('pagehide', () => send());

    wrapper.querySelectorAll('.fb-stars').forEach(initStars);

    tab.addEventListener('click', () => {
      const open = panel.hidden;
      panel.hidden = !open;
      tab.setAttribute('aria-expanded', open);
    });

    closeBtn.addEventListener('click', close);

    // Close on outside click
    document.addEventListener('click', (e) => {
      if (!panel.hidden && !wrapper.contains(e.target)) close();
    });

    wrapper.querySelectorAll('.fb-yn').forEach(btn => {
      btn.addEventListener('click', () => {
        foundIt = btn.dataset.found === 'true';
        msg.textContent = foundIt
          ? 'Glad to hear it! Anything to add?'
          : 'Sorry to hear that. What were you looking for?';
        s1.hidden = true;
        s2.hidden = false;
      });
    });

    submit.addEventListener('click', async () => {
      submit.disabled = true;
      submit.textContent = 'Submitting…';

      const overall = parseInt(document.getElementById('fb-overall').dataset.value || '0') || null;
      const aspects = {};
      wrapper.querySelectorAll('.fb-stars[data-field]').forEach(el => {
        const v = parseInt(el.dataset.value || '0');
        if (v > 0 && el.dataset.field !== 'overall') aspects[el.dataset.field] = v;
      });

      await send({
        comment: comment.value.trim() || null,
        overall_rating: overall,
        aspect_ratings: Object.keys(aspects).length ? aspects : null,
      });

      s2.hidden = true;
      s3.hidden = false;

      setTimeout(() => {
        close();
        setTimeout(reset, 350);
      }, 2500);
    });

    function close() {
      if (!s2.hidden) {         // answered Yes/No but closed without submitting
        send();
        setTimeout(reset, 350);
      }
      panel.hidden = true;
      tab.setAttribute('aria-expanded', 'false');
    }

    function reset() {
      foundIt = null;
      sent = false;
      autoTrigger = null;
      s1.hidden = false;
      s2.hidden = true;
      s3.hidden = true;
      comment.value = '';
      wrapper.querySelectorAll('.fb-stars').forEach(el => {
        el.dataset.value = '0';
        el.querySelectorAll('.fb-star').forEach(s => s.classList.remove('active', 'hover'));
      });
      submit.disabled = false;
      submit.textContent = 'Submit feedback';
    }
  }

  function initStars(container) {
    container.dataset.value = '0';
    for (let i = 1; i <= 5; i++) {
      const s = document.createElement('button');
      s.type = 'button';
      s.className = 'fb-star';
      s.textContent = '★';
      s.dataset.val = i;
      s.setAttribute('aria-label', `${i} star${i > 1 ? 's' : ''}`);

      s.addEventListener('mouseenter', () => {
        container.querySelectorAll('.fb-star').forEach(x =>
          x.classList.toggle('hover', +x.dataset.val <= i)
        );
      });
      s.addEventListener('mouseleave', () => {
        const cur = +container.dataset.value;
        container.querySelectorAll('.fb-star').forEach(x => {
          x.classList.remove('hover');
          x.classList.toggle('active', +x.dataset.val <= cur);
        });
      });
      s.addEventListener('click', () => {
        container.dataset.value = i;
        container.querySelectorAll('.fb-star').forEach(x => {
          x.classList.toggle('active', +x.dataset.val <= i);
          x.classList.remove('hover');
        });
      });
      container.appendChild(s);
    }
  }

  function initToTop() {
    const btn = document.createElement('button');
    btn.id = 'to-top-btn';
    btn.setAttribute('aria-label', 'Back to top');
    btn.textContent = '↑ To Top';
    document.body.appendChild(btn);

    btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

    let ticking = false;
    window.addEventListener('scroll', () => {
      if (!ticking) {
        requestAnimationFrame(() => {
          btn.classList.toggle('visible', window.scrollY > 300);
          ticking = false;
        });
        ticking = true;
      }
    }, { passive: true });
  }

  // ---- "Report this review" ----
  // Review cards on clinic pages carry a .review-card__report button. Clicking
  // it opens a short form inside the card; reports are saved to the feedback
  // table with "?report_review=<id>" on page_url so they can be found later.
  function initReviewReports() {
    if (!document.getElementById('rr-css')) {
      const st = document.createElement('style');
      st.id = 'rr-css';
      st.textContent = [
        '.review-card__report{background:none;border:none;padding:0;margin-top:.6rem;font-size:.75rem;color:#94a3b8;cursor:pointer;text-decoration:underline;}',
        '.review-card__report:hover{color:#475569;}',
        '.rr-form{margin-top:.75rem;padding:.75rem;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;font-size:.85rem;}',
        '.rr-form label{display:block;font-weight:600;margin:.5rem 0 .25rem;color:#334155;}',
        '.rr-form select,.rr-form textarea,.rr-form input{width:100%;box-sizing:border-box;padding:.4rem .5rem;border:1px solid #cbd5e1;border-radius:6px;font:inherit;background:#fff;}',
        '.rr-actions{display:flex;gap:.5rem;margin-top:.75rem;}',
        '.rr-actions button{padding:.4rem .9rem;border-radius:6px;border:1px solid #cbd5e1;background:#fff;cursor:pointer;font:inherit;}',
        '.rr-actions .rr-send{background:#0d9488;border-color:#0d9488;color:#fff;}',
        '.rr-note{color:#64748b;font-size:.78rem;margin:.25rem 0 0;}',
        '.rr-done{margin-top:.6rem;font-size:.82rem;color:#0f766e;}',
      ].join('');
      document.head.appendChild(st);
    }

    document.addEventListener('click', async (e) => {
      const btn = e.target.closest('.review-card__report');
      if (btn) {
        const card = btn.closest('.review-card');
        if (card.querySelector('.rr-form')) return;
        const form = document.createElement('div');
        form.className = 'rr-form';
        form.innerHTML = `
          <label>What's wrong with this review?</label>
          <select class="rr-reason">
            <option>This review is about me and I didn't write it</option>
            <option>The visit described didn't happen (fake review)</option>
            <option>It contains personal or private information</option>
            <option>It's offensive or inappropriate</option>
            <option>Other</option>
          </select>
          <label>Details <span style="font-weight:400;color:#94a3b8">(optional)</span></label>
          <textarea class="rr-details" rows="2"></textarea>
          <label>Your email <span style="font-weight:400;color:#94a3b8">(optional)</span></label>
          <input type="email" class="rr-email" autocomplete="email">
          <p class="rr-note">Leave your email if you'd like us to tell you what we did.</p>
          <div class="rr-actions">
            <button type="button" class="rr-send">Send report</button>
            <button type="button" class="rr-cancel">Cancel</button>
          </div>`;
        btn.hidden = true;
        btn.after(form);
        form.querySelector('.rr-cancel').addEventListener('click', () => { form.remove(); btn.hidden = false; });
        form.querySelector('.rr-send').addEventListener('click', async (ev) => {
          ev.target.disabled = true;
          const reason  = form.querySelector('.rr-reason').value;
          const details = form.querySelector('.rr-details').value.trim();
          const email   = form.querySelector('.rr-email').value.trim();
          const comment = [
            `REVIEW REPORT: review ${btn.dataset.reviewId} by ${btn.dataset.reviewAuthor}`,
            `Reason: ${reason}`,
            details ? `Details: ${details}` : '',
            email ? `Contact: ${email}` : '',
          ].filter(Boolean).join('\n');
          try {
            await fetch(`${SUPABASE_URL}/rest/v1/feedback`, {
              method: 'POST',
              headers: {
                'apikey': ANON_KEY,
                'Authorization': `Bearer ${ANON_KEY}`,
                'Content-Type': 'application/json',
                'Prefer': 'return=minimal',
              },
              body: JSON.stringify({
                page_url: `${window.location.pathname}?report_review=${btn.dataset.reviewId}`,
                comment,
                user_agent: navigator.userAgent,
              }),
            });
          } catch (_) { /* still thank them; nothing else to do */ }
          const done = document.createElement('p');
          done.className = 'rr-done';
          done.textContent = "Thanks, we've received your report and will look into it.";
          form.replaceWith(done);
        });
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { init(); initToTop(); initReviewReports(); });
  } else {
    init();
    initToTop();
    initReviewReports();
  }
})();
