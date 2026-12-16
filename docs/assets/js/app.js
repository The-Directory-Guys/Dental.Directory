// Dental Compare — App Logic

/* ── First-party per-clinic analytics ────────────────────────────────────
   Fires lightweight, insert-only events into the Supabase `clinic_events`
   table, read back per practice in the owner portal's Insights tab. No PII
   is stored: just a clinic id, an event type and a server-set timestamp.
   Owners see the data for their own listing only, via RLS.

   Events: profile_view, phone_click, website_click, directions_click. CTAs
   are tagged with data-dc-ev and caught by one delegated listener, so there
   is nothing to wire up per button beyond the attribute. */
(function (w, d) {
  // Config comes from supabase-config.js (window.DC_*) on portal pages, or the
  // top-level SUPABASE_URL / SUPABASE_ANON_KEY consts from supabase.js on public
  // pages. Resolve at call time so script load order never matters.
  function sbConf() {
    const url = w.DC_SUPABASE_URL || (typeof SUPABASE_URL !== 'undefined' ? SUPABASE_URL : null);
    const key = w.DC_SUPABASE_ANON_KEY || (typeof SUPABASE_ANON_KEY !== 'undefined' ? SUPABASE_ANON_KEY : null);
    return { url, key };
  }
  let currentClinic = null;

  // Skip automation/scrapers, and skip anyone signed in as an owner, so
  // practices don't inflate their own numbers while managing their listing.
  const isBot = (typeof navigator !== 'undefined') && (navigator.webdriver ||
    /bot|crawl|spider|slurp|headless|lighthouse|preview|monitor/i.test(navigator.userAgent || ''));
  // A signed-in owner has a Supabase auth token in localStorage (same origin
  // as the portal). If one is present, this is an owner, so don't count them.
  const isOwner = () => {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && /^sb-.*-auth-token$/.test(k) && localStorage.getItem(k)) return true;
      }
      return false;
    } catch { return false; }
  };

  function track(clinicId, type) {
    const { url: SB_URL, key: SB_KEY } = sbConf();
    if (!SB_URL || !SB_KEY || !clinicId || !type || isBot || isOwner()) return;
    try {
      fetch(`${SB_URL}/rest/v1/clinic_events`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: SB_KEY,
          Authorization: `Bearer ${SB_KEY}`,
          Prefer: 'return=minimal'
        },
        body: JSON.stringify({ clinic_id: Number(clinicId), event_type: type }),
        keepalive: true
      }).catch(() => {});
    } catch {}
  }

  w.dcTrackEvent = track;
  w.dcSetClinic = id => { currentClinic = id ? Number(id) : null; };

  // One delegated listener catches every CTA tagged with data-dc-ev.
  d.addEventListener('click', function (e) {
    const el = e.target.closest && e.target.closest('[data-dc-ev]');
    if (!el) return;
    track(el.getAttribute('data-dc-clinic') || currentClinic, el.getAttribute('data-dc-ev'));
  }, true);
})(window, document);

// Treatment synonym map — keys are user search terms, values are { service, priceType }
// priceType: 'checkup' | 'hygienist' | null (null = no price-boost sort)
const TREATMENT_MAP = {
  // General Dentistry / checkup
  'checkup':              { service: 'General Dentistry', priceType: 'checkup' },
  'checkups':             { service: 'General Dentistry', priceType: 'checkup' },
  'check-up':             { service: 'General Dentistry', priceType: 'checkup' },
  'check up':             { service: 'General Dentistry', priceType: 'checkup' },
  'exam':                 { service: 'General Dentistry', priceType: 'checkup' },
  'examination':          { service: 'General Dentistry', priceType: 'checkup' },
  'dental exam':          { service: 'General Dentistry', priceType: 'checkup' },
  'consult':              { service: 'General Dentistry', priceType: 'checkup' },
  'consultation':         { service: 'General Dentistry', priceType: 'checkup' },
  'general':              { service: 'General Dentistry', priceType: null },
  'general dentist':      { service: 'General Dentistry', priceType: null },
  'general dentistry':    { service: 'General Dentistry', priceType: null },
  'filling':              { service: 'General Dentistry', priceType: null },
  'fillings':             { service: 'General Dentistry', priceType: null },
  'crown':                { service: 'General Dentistry', priceType: null },
  'crowns':               { service: 'General Dentistry', priceType: null },
  'extraction':           { service: 'General Dentistry', priceType: null },
  'extractions':          { service: 'General Dentistry', priceType: null },
  'tooth extraction':     { service: 'General Dentistry', priceType: null },
  'wisdom tooth':         { service: 'General Dentistry', priceType: null },
  'wisdom teeth':         { service: 'General Dentistry', priceType: null },
  // Hygienist — no service filter; sort all clinics by scale & clean price
  'hygienist':            { service: null, priceType: 'hygienist' },
  'hygienists':           { service: null, priceType: 'hygienist' },
  'hygiene':              { service: null, priceType: 'hygienist' },
  'clean':                { service: null, priceType: 'hygienist' },
  'cleaning':             { service: null, priceType: 'hygienist' },
  'dental clean':         { service: null, priceType: 'hygienist' },
  'dental cleaning':      { service: null, priceType: 'hygienist' },
  'scale and polish':     { service: null, priceType: 'hygienist' },
  'scale and clean':      { service: null, priceType: 'hygienist' },
  'scale & polish':       { service: null, priceType: 'hygienist' },
  'scale & clean':        { service: null, priceType: 'hygienist' },
  // Orthodontics
  'braces':               { service: 'Orthodontics', priceType: null },
  'brace':                { service: 'Orthodontics', priceType: null },
  'aligners':             { service: 'Orthodontics', priceType: null },
  'aligner':              { service: 'Orthodontics', priceType: null },
  'invisalign':           { service: 'Orthodontics', priceType: null },
  'orthodontist':         { service: 'Orthodontics', priceType: null },
  'orthodontists':        { service: 'Orthodontics', priceType: null },
  'orthodontic':          { service: 'Orthodontics', priceType: null },
  'orthodontics':         { service: 'Orthodontics', priceType: null },
  // Dental Implants
  'implant':              { service: 'Dental Implants', priceType: null },
  'implants':             { service: 'Dental Implants', priceType: null },
  'dental implant':       { service: 'Dental Implants', priceType: null },
  'dental implants':      { service: 'Dental Implants', priceType: null },
  // Teeth Whitening
  'whitening':            { service: 'Teeth Whitening', priceType: null },
  'teeth whitening':      { service: 'Teeth Whitening', priceType: null },
  'tooth whitening':      { service: 'Teeth Whitening', priceType: null },
  'bleaching':            { service: 'Teeth Whitening', priceType: null },
  // Emergency
  'emergency':            { service: 'Emergency', priceType: null },
  'emergency dentist':    { service: 'Emergency', priceType: null },
  'emergency dentistry':  { service: 'Emergency', priceType: null },
  'urgent':               { service: 'Emergency', priceType: null },
  // Dentures
  'denture':              { service: 'Dentures', priceType: null },
  'dentures':             { service: 'Dentures', priceType: null },
  // Endodontics
  'root canal':           { service: 'Endodontics', priceType: null },
  'root canals':          { service: 'Endodontics', priceType: null },
  'endodontics':          { service: 'Endodontics', priceType: null },
  'endodontist':          { service: 'Endodontics', priceType: null },
  // Oral Surgery
  'oral surgery':         { service: 'Oral Surgery', priceType: null },
  'oral surgeon':         { service: 'Oral Surgery', priceType: null },
  'oral surgeons':        { service: 'Oral Surgery', priceType: null },
  'maxillofacial':        { service: 'Oral Surgery', priceType: null },
  // Periodontal Care
  'gum disease':          { service: 'Periodontal Care', priceType: null },
  'gum treatment':        { service: 'Periodontal Care', priceType: null },
  'periodontist':         { service: 'Periodontal Care', priceType: null },
  'periodontics':         { service: 'Periodontal Care', priceType: null },
  'periodontal':          { service: 'Periodontal Care', priceType: null },
  // Cosmetic
  'cosmetic':             { service: 'Cosmetic', priceType: null },
  'veneers':              { service: 'Cosmetic', priceType: null },
  'veneer':               { service: 'Cosmetic', priceType: null },
  'cosmetic dentist':     { service: 'Cosmetic', priceType: null },
  'cosmetic dentistry':   { service: 'Cosmetic', priceType: null },
};

// Exact match first; fall back to prefix match on any key (min 3 chars typed)
function matchTreatment(raw) {
  const q = raw.trim().toLowerCase();
  if (!q) return null;
  if (TREATMENT_MAP[q]) return TREATMENT_MAP[q];
  if (q.length >= 3) {
    const key = Object.keys(TREATMENT_MAP).find(k => k.startsWith(q));
    if (key) return TREATMENT_MAP[key];
  }
  return null;
}

(function () {
  'use strict';

  // ===== Mobile Nav Toggle =====
  const menuToggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.nav');
  if (menuToggle && nav) {
    menuToggle.addEventListener('click', () => {
      nav.classList.toggle('active');
    });
  }

  // ===== Shared Helpers =====
  function starsHTML(rating) {
    if (!rating) return '<span class="empty">★</span>'.repeat(5);
    const full = Math.round(rating);
    const empty = 5 - full;
    let html = '';
    for (let i = 0; i < full; i++) html += '<span>★</span>';
    for (let i = 0; i < empty; i++) html += '<span class="empty">★</span>';
    return html;
  }

  function getCheckupRow(d) {
    if (!d.pricing || d.pricing.length === 0) return null;
    return d.pricing.find(p => {
      const s = p.service.toLowerCase();
      return s.includes('checkup') || s.includes('check-up') || s.includes('exam') ||
             s.includes('consult') || s.includes('assessment') || s.includes('new patient') ||
             s.includes('initial') || s.includes('comprehensive') || s.includes('oral health');
    }) || null;
  }

  function getCheckupPrice(d) {
    const row = getCheckupRow(d);
    if (!row) return null;
    const match = row.price.replace(/,/g, '').match(/\$(\d+)/);
    return match ? parseInt(match[1], 10) : null;
  }

  // Checkup price averages loaded lazily from price-averages.json
  let _cityAverages = null;
  let _cityAveragesPromise = null;
  function loadCityAverages() {
    if (_cityAverages) return Promise.resolve(_cityAverages);
    if (!_cityAveragesPromise) {
      _cityAveragesPromise = fetch('/assets/data/price-averages.json')
        .then(r => r.json())
        .then(data => { _cityAverages = data; return data; })
        .catch(() => { _cityAverages = {}; return {}; });
    }
    return _cityAveragesPromise;
  }

  // Clinic experience map loaded lazily from clinic-experience.json
  let _experienceMap = null;
  let _experienceMapPromise = null;
  function loadExperienceMap() {
    if (_experienceMap) return Promise.resolve(_experienceMap);
    if (!_experienceMapPromise) {
      _experienceMapPromise = fetch('/assets/data/clinic-experience.json')
        .then(r => r.json())
        .then(data => { _experienceMap = data; return data; })
        .catch(() => { _experienceMap = {}; return {}; });
    }
    return _experienceMapPromise;
  }

  // Clinics not accepting new patients: { clinicId: 'YYYY-MM-DD' last checked }.
  // The notice hides itself three months after that date, so an old answer
  // never turns patients away. To keep it showing, recheck and update the date.
  async function getClosedBooksDate(clinicId) {
    try {
      const list = await fetch('/assets/data/not-accepting.json').then(r => r.json());
      if (!list[clinicId]) return null;
      const checked = new Date(`${list[clinicId]}T00:00:00`);
      const expires = new Date(checked);
      expires.setMonth(expires.getMonth() + 3);
      return new Date() < expires ? checked : null;
    } catch (e) { return null; }
  }

  // Hygienist price averages loaded lazily from hygienist-averages.json
  let _hygienistAverages = null;
  let _hygienistAveragesPromise = null;
  function loadHygienistAverages() {
    if (_hygienistAverages) return Promise.resolve(_hygienistAverages);
    if (!_hygienistAveragesPromise) {
      _hygienistAveragesPromise = fetch('/assets/data/hygienist-averages.json')
        .then(r => r.json())
        .then(data => { _hygienistAverages = data; return data; })
        .catch(() => { _hygienistAverages = {}; return {}; });
    }
    return _hygienistAveragesPromise;
  }

  function _cmpEntry(price, entry, label) {
    if (!entry || entry.clinics < 2) return null;
    // Not a normal visit price ("$20 off", braces, packages). Same limits as update_price_averages.py
    if (price < 35 || price > 400) return null;
    const diff = price - entry.avg;
    const pct = Math.round(Math.abs(diff) / entry.avg * 100);
    if (pct < 5) return null;
    const dir = diff < 0 ? 'below' : 'above';
    return { dir, text: `${pct}% ${dir} ${label} avg (${entry.clinics} clinics)` };
  }

  function getPriceComparisons(price, city, region) {
    if (!_cityAverages || !price) return { city: null, region: null };
    const cityEntry = city ? (_cityAverages.cities || {})[city] : null;
    const regionEntry = region ? (_cityAverages.regions || {})[region] : null;
    return {
      city: _cmpEntry(price, cityEntry, city),
      region: _cmpEntry(price, regionEntry, city === region ? `${region} region` : region),
    };
  }

  function getHygienistComparisons(price, city, region) {
    if (!_hygienistAverages || !price) return { city: null, region: null };
    const cityEntry = city ? (_hygienistAverages.cities || {})[city] : null;
    const regionEntry = region ? (_hygienistAverages.regions || {})[region] : null;
    return {
      city: _cmpEntry(price, cityEntry, city),
      region: _cmpEntry(price, regionEntry, city === region ? `${region} region` : region),
    };
  }


  function getHygienistRow(d) {
    if (!d.pricing || d.pricing.length === 0) return null;
    return d.pricing.find(p => {
      const s = p.service.toLowerCase();
      return s.includes('hygienist') || s.includes('hygiene') ||
             (s.includes('scale') && (s.includes('polish') || s.includes('clean')));
    }) || null;
  }

  function getHygienistPrice(d) {
    const row = getHygienistRow(d);
    if (!row) return null;
    const m = row.price.replace(/,/g, '').match(/\$(\d+)/);
    return m ? parseInt(m[1], 10) : null;
  }

  function extractDuration(notes) {
    if (!notes) return null;
    const m = notes.match(/\b(\d+(?:\s*[-–]\s*\d+)?)\s*(?:minutes?|mins?|hours?|hrs?)\b/i);
    return m ? m[0] : null;
  }

  function setSliderTrack(el) {
    const min = parseFloat(el.min) || 0;
    const max = parseFloat(el.max) || 100;
    const pct = ((parseFloat(el.value) || 0) - min) / (max - min) * 100;
    el.style.background = `linear-gradient(to right,var(--clr-teal) ${pct}%,var(--clr-gray-200) ${pct}%)`;
  }
  document.addEventListener('input', e => { if (e.target.type === 'range') setSliderTrack(e.target); });
  document.querySelectorAll('input[type="range"]').forEach(setSliderTrack);

  const AMENITY_CHECKS = {
    saturday_hours:   d => !!(d.hrs && Array.isArray(d.hrs['6'])),
    sunday_hours:     d => !!(d.hrs && Array.isArray(d.hrs['0'])),
    // Weekdays only (Mon-Fri, keys '1'-'5') - deliberately excludes Saturday/
    // Sunday so this doesn't just overlap with the weekend-hours checkboxes.
    evening_hours:    d => !!(d.hrs && ['1','2','3','4','5'].some(k => Array.isArray(d.hrs[k]) && d.hrs[k][1] > 1020)),
    calendar_booking: d => !!(d.amenityFlags && d.amenityFlags.online_booking === true && d.amenityFlags.online_booking_note),
    // Request-a-time form only (clinic emails back); excludes clinics with a real booking calendar
    request_form:     d => !!(d.amenityFlags && d.amenityFlags.online_booking === true && !d.amenityFlags.online_booking_note),
  };

  function checkAmenity(key, d) {
    if (AMENITY_CHECKS[key]) return AMENITY_CHECKS[key](d);
    return !!(d.amenityFlags && d.amenityFlags[key] === true);
  }

  function isOpenNow(d) {
    if (!d.hrs) return null;
    const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Pacific/Auckland' }));
    const range = d.hrs[String(now.getDay())];
    if (range === undefined) return null;
    if (range === null) return false;
    const cur = now.getHours() * 60 + now.getMinutes();
    return cur >= range[0] && cur < range[1];
  }

  // ===== Clean clinic URLs (/clinic/<slug>) =====
  // Slug rule mirrors the static page generator. Bases that collide across the
  // dataset get the suburb appended; everything else is just the name slug.
  const DC_COLLISIONS = new Set(["central-dental","dental-reflections","lumino-implant-centre","northmed-dental","nsoms-oral-maxillofacial-surgeons","phoenix-house-dental-centre","queen-street-dental-centre","rapid-response-dental","supreme-dental-concepts","tam-dental-group-cosmetic-general-dentistry","teeth-whitening-associates","the-denture-man"]);
  function dcSlugBase(s) {
    return (s || '').toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/ /g, '-').replace(/-+/g, '-').replace(/^-+|-+$/g, '');
  }
  function dcClinicSlug(name, suburb) {
    const b = dcSlugBase(name);
    return DC_COLLISIONS.has(b) ? (b + '-' + dcSlugBase(suburb)).replace(/^-+|-+$/g, '') : b;
  }
  function clinicUrl(d) { return '/clinic/' + dcClinicSlug(d.name, d.suburb); }

  function getFavourites() {
    try { return new Set(JSON.parse(localStorage.getItem('dc_favourites') || '[]')); }
    catch { return new Set(); }
  }
  function saveFavourites(favSet) {
    try { localStorage.setItem('dc_favourites', JSON.stringify([...favSet])); }
    catch {}
  }

  // ===== Compare feature =====
  const COMPARE_MAX = 4;
  function getCompare() {
    try { return JSON.parse(localStorage.getItem('dc_compare') || '[]'); }
    catch { return []; }
  }
  function saveCompare(list) {
    try { localStorage.setItem('dc_compare', JSON.stringify(list)); } catch {}
  }
  function compareIds() { return new Set(getCompare().map(c => c.id)); }

  function renderCompareTray() {
    const list = getCompare();
    let tray = document.getElementById('compare-tray');
    if (list.length === 0) {
      if (tray) tray.remove();
      document.body.classList.remove('compare-tray-open');
      return;
    }
    document.body.classList.add('compare-tray-open');
    if (!tray) {
      tray = document.createElement('div');
      tray.id = 'compare-tray';
      tray.className = 'compare-tray';
      document.body.appendChild(tray);
    }
    tray.innerHTML = `
      <div class="compare-tray__inner">
        <div class="compare-tray__info">
          <span class="compare-tray__count">${list.length} of ${COMPARE_MAX} selected</span>
          <span class="compare-tray__names">${list.map(c => c.name).join('  ·  ')}</span>
        </div>
        <div class="compare-tray__actions">
          <button class="compare-tray__clear" id="compare-clear">Clear</button>
          <a href="compare.html" class="btn btn--primary">Compare now →</a>
        </div>
      </div>`;
    tray.querySelector('#compare-clear').addEventListener('click', () => {
      saveCompare([]);
      document.querySelectorAll('.cmp-btn--active').forEach(b => {
        b.classList.remove('cmp-btn--active');
        b.innerHTML = '⚖ Compare';
        b.title = 'Add to comparison';
      });
      renderCompareTray();
    });
  }
  renderCompareTray();

  // ===== Listings Page Logic =====
  const dentistGrid = document.getElementById('dentist-grid');
  const resultsCount = document.getElementById('results-count');

  if (dentistGrid) {
    // Show loading state
    dentistGrid.innerHTML = `
      <div class="no-results">
        <div class="no-results__icon">⏳</div>
        <h3>Loading dentists...</h3>
        <p>Fetching the latest data.</p>
      </div>
    `;

    // Determine data source and initialize
    initListings();
  }

  const SUBURB_FILTERS = {
    'christchurch-city': new Set([
      'Christchurch Central','Papanui','Riccarton','Strowan','Merivale','St Albans',
      'Sydenham','Bishopdale','Linwood','Shirley','Spreydon','Hornby','Burnside',
      'Woolston','Avonhead','Hillmorton','Cashmere','Sockburn','Halswell',
      'Bryndwr','Richmond','Redwood','Riccarton (Upper)','Somerfield','Hoon Hay',
      'Phillipstown','Ferrymead','Casebrook','Northcote','Ilam','Waltham','Addington',
      'North New Brighton','Redcliffs','Fendalton','Yaldhurst',
      'Kaiapoi','Prebbleton','Rangiora','Rolleston','Lincoln','Woodend'
    ]),
    'wider-canterbury': new Set([
      'Ashburton','Timaru','Darfield','Geraldine','Kaikōura','Oxford'
    ]),
    'hamilton-city': new Set([
      'Hamilton Central','Hamilton East','Claudelands','Chartwell','Hillcrest','Pukete',
      'Nawton','Fairfield','Whitiora','Hamilton Lake','Te Rapa','Rototuna North','Rototuna',
      'Frankton','Dinsdale','Beerescourt','Parkwood','Melville','Flagstaff'
    ]),
    'wider-waikato': new Set([
      'Cambridge','Taupo','Thames','Te Awamutu','Morrinsville','Tokoroa','Waihi',
      'Pirongia','Leamington','Paeroa','Huntly','Coromandel Town','Matamata',
      'Raglan','Te Aroha','Turangi','Whitianga'
    ]),
    'tauranga-city': new Set([
      'Tauranga','Papamoa Beach','Tauranga South','Gate Pa','Bethlehem','Greerton',
      'Pyes Pa','Otūmoetai','Papamoa','Mount Maunganui','Tauriko','Hairini'
    ]),
    'wider-bop': new Set([
      'Rotorua','Whakatāne','Kawerau','Ōpōtiki','Katikati','Omokoroa','Te Puke'
    ]),
    'dunedin-city': new Set([
      'Dunedin Central','Dunedin North','Mosgiel','Green Island','Roslyn','Wakari',
      'Musselburgh','North East Valley','Kaikorai','Mornington','South Dunedin','Maori Hill'
    ]),
    'wider-otago': new Set([
      'Queenstown','Frankton','Wānaka','Alexandra','Oamaru','Cromwell',
      'Balclutha','Ranfurly','Milton','Palmerston'
    ])
  };

  // Shorter curated town list for the hover tooltip, used when a card's
  // full SUBURB_FILTERS set is too long to display nicely. Filtering and
  // counts still use the full set above — this only affects tooltip text.
  const TOOLTIP_TOWN_OVERRIDES = {
    'christchurch-city': ['Christchurch', 'Kaiapoi', 'Lincoln', 'Prebbleton', 'Rangiora', 'Rolleston'],
    'dunedin-city': ['Dunedin', 'Mosgiel'],
    'hamilton-city': ['Hamilton'],
    'Wellington': ['Wellington', 'Lower Hutt', 'Upper Hutt', 'Porirua', 'Paraparaumu', 'Waikanae'],
    'tauranga-city': ['Tauranga', 'Mount Maunganui', 'Papamoa']
  };

  const PAYMENT_KEYWORDS = [
    'q card','afterpay','zip','laybuy','winz','work and income','southern cross','nib',
    'acc','gem visa','gem finance','farmers','credit card','visa','mastercard',
    'eftpos','cash','payment plan','instalment','installment','interest-free',
    'supergold','gold card','humm','genoapay','partpay','flexicare',
    'health nz','teen dental','lumino dental plan','dental plan','membership plan',
  ];
  const PAYMENT_DESCS = {
    'acc': 'ACC (Accident Compensation Corporation) covers the cost of dental treatment caused by accidents.',
    'winz': 'Work and Income New Zealand (WINZ) can provide financial assistance with dental costs for eligible patients.',
    'southern cross': 'Southern Cross Health Insurance members may be able to claim dental treatment costs.',
    'nib': 'NIB Health Insurance members may be able to claim dental treatment costs.',
    'free teen dental care': 'Free dental treatment for eligible youth (Year 9 to age 18), funded by Health NZ.',
    'teen dental': 'Free dental treatment for eligible youth (Year 9 to age 18), funded by Health NZ.',
    'health nz': 'Free dental treatment for eligible youth (Year 9 to age 18), funded by Health NZ.',
    'afterpay': 'Split your dental costs into 4 fortnightly payments with Afterpay — no interest.',
    'laybuy': 'Split the cost into 6 weekly payments with Laybuy — no interest.',
    'genoapay': 'Split the cost into weekly payments with Genoapay — no interest.',
    'humm': 'Flexible buy now, pay later financing with Humm.',
    'q card': 'Interest-free financing available with Q Card.',
    'gem visa': 'Interest-free financing available with Gem Finance (Latitude).',
    'gem finance': 'Interest-free financing available with Gem Finance (Latitude).',
    'zip': 'Buy now, pay later financing with Zip.',
    'payment plan': 'In-house payment plans available to spread the cost of treatment.',
    'instalment': 'In-house instalment plans available to spread the cost of treatment.',
    'installment': 'In-house instalment plans available to spread the cost of treatment.',
    'lumino dental plan': 'Lumino Dental Plan membership provides ongoing discounts on dental treatment.',
    'supergold': 'SuperGold card discounts may apply — ask the practice for details.',
    'gold card': 'SuperGold card discounts may apply — ask the practice for details.',
  };
  // Number of distinct treatments with an actual price: a dollar amount, or a
  // label that is just "Free". Payment methods, funding schemes and text-only
  // rows ("Price on application", "Available") don't count, so a card never
  // claims prices when there are none.
  const realPriceCount = d => new Set((d.pricing || [])
    .filter(p => !isPaymentMethod(p) && /\$\s?\d|^\s*free\s*$/i.test(p.price || ''))
    .map(p => (p.service || '').toLowerCase().trim())).size;

  const isPaymentMethod = p => {
    const s = (p.service || '').toLowerCase();
    return PAYMENT_KEYWORDS.some(k => {
      const i = s.indexOf(k);
      if (i === -1) return false;
      const before = i === 0 || !/[a-z0-9]/.test(s[i - 1]);
      const after = i + k.length >= s.length || !/[a-z0-9]/.test(s[i + k.length]);
      return before && after;
    });
  };

  // Clinic page "Services & prices": service names in the database vary a lot
  // ("Root Canals", "Endodontics"), so each group gets one plain name. `price`
  // spots price table rows for the same thing, so nothing is listed twice.
  // Order here is the order the tags appear in.
  const SERVICE_GROUPS = [
    { label: 'Exam / checkup', service: /general dent|dental exam/i,
      price: /\bexam|check[- ]?up|^consultation\b|initial (consult|assessment)|general consult|first (visit|consult)|new patient (consult|appointment|assessment|comprehensive|package)|patient consultation|oral health check/i,
      desc: 'A check of your teeth and gums, often with X-rays. Clinics that do checkups usually do fillings and extractions too.' },
    { label: 'Hygienist: Scale & clean', service: /hygien|^scale/i, price: /hygien|\bscal(e|ing)\b|\bclean(ing)?\b/i,
      desc: 'A professional scale and clean to remove plaque, tartar and stains.' },
    { label: 'Emergency care', service: /emergency/i, price: /emergency|urgent/i },
    { label: 'Fillings', service: /filling/i, price: /filling/i },
    { label: 'Extractions', service: /extraction/i, price: /extraction(?!.*wisdom)|tooth removal/i, not: /wisdom/i },
    { label: 'Wisdom teeth removal', service: /wisdom/i, price: /wisdom/i },
    { label: 'Root canals', service: /root canal|endodont/i, price: /root canal|endodont/i,
      desc: 'Treatment to save an infected or badly damaged tooth.' },
    { label: 'Crowns', service: /crown(?! lengthening)/i, not: /implant/i, price: /crown(?! (lengthening|warranty|removal|cementation))/i },
    { label: 'Bridges', service: /bridge/i, not: /implant/i, price: /bridge/i },
    { label: 'Veneers', service: /veneer/i, price: /veneer/i },
    { label: 'Dental implants', service: /implant/i, not: /peri-?implant/i, price: /implant|all[- ]on[- ]4/i, notPrice: /hygien/i,
      desc: 'A permanent replacement for a missing tooth, fixed into the jaw.' },
    { label: 'Dentures', service: /^((partial|full|partial & full|conventional) )?dentures$/i, price: /denture/i, notPrice: /repair|reline|implant|addition|immediate|check|upgrade/i },
    { label: 'Denture repairs', service: /denture repair/i, price: /denture repair/i },
    { label: 'Denture relines', service: /denture reline/i, price: /reline/i },
    { label: 'Teeth whitening', service: /whitening/i, price: /whitening|bleaching/i },
    { label: 'Cosmetic dentistry', service: /^cosmetic/i, price: /smile makeover/i,
      desc: 'Work to improve how your smile looks, such as veneers and bonding.' },
    { label: 'Orthodontics', service: /^orthodonti(cs|c dentistry)$|^braces$/i, price: /^orthodontics\b|orthodontic (treatment|cases)|braces/i,
      desc: 'Braces or clear aligners to straighten teeth.' },
    { label: 'Invisalign', service: /invisalign/i, price: /invisalign/i },
    { label: 'Clear aligners', service: /clear aligner/i, price: /aligner/i },
    { label: 'Gum treatment', service: /periodont/i, price: /periodont|\bgum (treatment|therapy)/i,
      desc: 'Treatment for gum disease, including deep cleaning.' },
    { label: 'Prosthodontics', service: /^prosthodontics$/i, price: /prosthodont/i,
      desc: 'Specialist work to replace or rebuild missing and damaged teeth.' },
    { label: 'Oral surgery', service: /oral surgery|maxillofacial/i, price: /oral surgery/i,
      desc: 'Surgery in the mouth, such as difficult extractions and wisdom teeth removal.' },
    { label: 'Sedation', service: /sedation/i, price: /sedation/i,
      desc: 'Medicine to help you relax during treatment.' },
    { label: 'Mouthguards', service: /mouth ?guard/i, price: /mouth ?guard/i },
    { label: 'Free teen dental', service: /teen dental/i, price: /teen dental/i,
      desc: 'Free dental treatment for eligible youth (Year 9 to age 18), funded by Health NZ.' },
    { label: "Children's dentistry", service: /pa?ediatric|^children/i, price: /^children's dent/i },
  ];
  const _inGroup = (g, s) => g.service.test(s) && !(g.not && g.not.test(s));
  const _pricedGroup = (g, p) => {
    let s = p.service || '';
    // "New patient offer" rows say what they cover in the price or notes
    if (/^new patient offer/i.test(s)) s += ` ${p.price || ''} ${p.notes || ''}`;
    // Children's prices, fees and treatment-specific consults don't give the
    // price of the adult treatment they mention
    if (/child|\bkids?\b/i.test(s) && g.label !== "Children's dentistry") return false;
    if (/cancel|discount|warranty/i.test(s)) return false;
    if (/consult/i.test(s) && !/exam|check[- ]?up/i.test(s) && g.label !== 'Exam / checkup') return false;
    // Hygienist, emergency and anti-wrinkle visits aren't a routine checkup
    if (g.label === 'Exam / checkup' && (/emergency|wrinkle|muscle relax|botox/i.test(s) && !/x-ray/i.test(s) ||
        /hygienist/i.test(s) && !/exam|check[- ]?up/i.test(s))) return false;
    // An implant crown, bridge or denture is an implant price
    if (g.not && /implant/i.test(g.not.source) && g.label !== 'Dental implants' && /implant/i.test(s)) return false;
    return g.price.test(s) && !(g.notPrice && g.notPrice.test(s));
  };

  // Services a clinic offers that aren't already in its price table
  function getUnpricedServices(services, pricingRows) {
    const tags = new Map();
    (services || []).forEach(raw => {
      const s = raw.replace(/[\[\]"]/g, '').trim();
      if (!s) return;
      const groups = SERVICE_GROUPS.filter(g => _inGroup(g, s));
      if (!groups.length) {
        if (!pricingRows.some(p => (p.service || '').toLowerCase().includes(s.toLowerCase()))) tags.set(s, { label: s.replace(/ ([A-Z])(?=[a-z])/g, m => m.toLowerCase()), order: 99 });
        return;
      }
      groups.forEach(g => {
        if (pricingRows.some(p => _pricedGroup(g, p))) return;
        tags.set(g.label, { label: g.label, desc: g.desc, order: SERVICE_GROUPS.indexOf(g) });
      });
    });
    return [...tags.values()].sort((a, b) => a.order - b.order);
  }

  async function initListings() {
    let allDentists = [];
    const savedMode = dentistGrid.dataset.mode === 'saved';
    const region = dentistGrid.dataset.region || 'Canterbury';
    const displayLocation = dentistGrid.dataset.city || region;

    if (savedMode) {
      const ids = [...getFavourites()];
      if (ids.length === 0) {
        dentistGrid.innerHTML = `
          <div class="no-results">
            <div class="no-results__icon">♥</div>
            <p class="no-results__desc">No saved clinics yet. Browse a region and click ♥ on any card to save a clinic.</p>
            <a href="/" class="btn btn--primary" style="margin-top:1rem;">Browse regions</a>
          </div>
        `;
        if (resultsCount) resultsCount.textContent = '';
        return;
      }
      if (typeof fetchClinicsByIds === 'function') {
        allDentists = await fetchClinicsByIds(ids);
      }
    } else {
      // Try Supabase first, fall back to static data
      if (typeof fetchClinics === 'function') {
        allDentists = await fetchClinics(region);
      }
      if (allDentists.length === 0 && typeof dentists !== 'undefined') {
        allDentists = dentists;
      }
      // Apply suburb filter if page specifies one
      const suburbFilterKey = dentistGrid.dataset.suburbFilter;
      if (suburbFilterKey && SUBURB_FILTERS[suburbFilterKey]) {
        const allowed = SUBURB_FILTERS[suburbFilterKey];
        allDentists = allDentists.filter(d => allowed.has(d.suburb));
      }
    }

    if (allDentists.length === 0) {
      dentistGrid.innerHTML = `
        <div class="no-results">
          <div class="no-results__icon">😕</div>
          <h3>Could not load dentists</h3>
          <p>Please check your connection and try again.</p>
        </div>
      `;
      return;
    }

    // Load price averages in parallel with other fetches
    loadCityAverages();
    loadHygienistAverages();

    // Fetch and attach practitioner specialties + amenity flags for the whole region
    if (!savedMode) {
      const ids = allDentists.map(d => d.id).filter(Boolean);
      const [specMap, amenMap, expMap] = await Promise.all([
        fetchPractitionersForClinics(ids),
        fetchAmenitiesForClinics(ids),
        loadExperienceMap(),
      ]);
      allDentists.forEach(d => {
        const sm = d.id && specMap[d.id];
        if (sm) {
          d.practitionerSpecialties = sm.specialties;
          d.practitionerNames = sm.names;
          d.practitionerLanguages = sm.languages;
          d.practitionerHasPhoto = sm.hasPhoto;
          d.practitionerHasBio = sm.hasBio;
          d.practitionerHasFemalePractitioner = sm.hasFemalePractitioner;
          d.practitionerHasMalePractitioner = sm.hasMalePractitioner;
        } else {
          d.practitionerHasPhoto = false;
          d.practitionerHasBio = false;
          d.practitionerHasFemalePractitioner = false;
          d.practitionerHasMalePractitioner = false;
        }
        if (d.id && amenMap[d.id]) d.amenityFlags = amenMap[d.id];
        if (d.id && expMap[d.id]) d.maxExperience = expMap[d.id];
      });
    }

    // Setup filtering & rendering
    let activeSuburbs = [];
    let selectedSuburbLoc = null; // { name, lat, lng } — single-suburb radius search
    let suburbRadiusKm = 10;
    let suburbMap = null;
    let suburbMapMarkers = [];
    let suburbMapCircle = null;
    let suburbMapHandle = null;
    let leafletLoadPromise = null;
    let activeLanguages = [];
    let activeServices = [];
    let minRating = 0;
    let searchQuery = '';
    let sortBy = 'rating';
    let maxPrice = Infinity;
    let maxHygienistPrice = Infinity;
    let activeTreatmentPriceType = null;
    let activeSpecialties = [];
    let activeAmenities = [];
    let minExperience = 0;
    let searchMode = 'clinic'; // 'clinic' | 'practitioner'
    let minReviews = 0;
    let showFavouritesOnly = false;
    let showOpenOnly = false;
    let filterHasPhoto = false;
    let filterHasBio = false;
    let filterFemalePractitioner = false;
    let filterMalePractitioner = false;
    let _favs = getFavourites();
    let _cmpIds = compareIds();

    // "General Dentistry" is shown as "Exam / checkup"; the stored name stays the same for filters
    const serviceLabel = s => s === 'General Dentistry' ? 'Exam / checkup' : s === 'Hygienist' ? 'Hygienist: Scale & clean' : s;

    function cardHTML(d) {
      const initials = d.name.split(' ').filter(w => w.length > 0).map(w => w[0]).join('').slice(0, 2).toUpperCase();
      const orderedServices = d.services.includes('Free Teen Dental')
        ? ['Free Teen Dental', ...d.services.filter(s => s !== 'Free Teen Dental')]
        : d.services;
      const servicePills = orderedServices.filter(s => !(s === 'Dental Exam & X-Rays' && orderedServices.includes('General Dentistry'))).slice(0, 4).map(s =>
        `<span class="pill pill--sm" data-service="${s}" role="button" tabindex="0" style="cursor:pointer;">${serviceLabel(s)}</span>`
      ).join('');

      let pricingPreview = '';
      if (d.pricing && d.pricing.length > 0) {
        const checkupPrice = getCheckupPrice(d);
        const hygPrice = getHygienistPrice(d);
        const parts = [];
        if (checkupPrice) {
          const cmps = getPriceComparisons(checkupPrice, d.city, d.region);
          const cmp = cmps.city || cmps.region;
          const cmpBadge = cmp
            ? ` <span class="price-cmp price-cmp--${cmp.dir}">${cmp.text}</span>`
            : '';
          const checkupRow = getCheckupRow(d);
          const checkupDur = extractDuration(checkupRow?.notes) || extractDuration(checkupRow?.price);
          const durStr = checkupDur ? ` <span class="pricing-duration">${checkupDur}</span>` : '';
          parts.push(`Checkup from $${checkupPrice}${durStr}${cmpBadge}`);
        }
        if (hygPrice) {
          const hCmps = getHygienistComparisons(hygPrice, d.city, d.region);
          const hCmp = hCmps.city || hCmps.region;
          const hBadge = hCmp ? ` <span class="price-cmp price-cmp--${hCmp.dir}">${hCmp.text}</span>` : '';
          const hygRow = getHygienistRow(d);
          const hygDur = extractDuration(hygRow?.notes) || extractDuration(hygRow?.price);
          const hDurStr = hygDur ? ` <span class="pricing-duration">${hygDur}</span>` : '';
          parts.push(`Hygienist: scale &amp; clean from $${hygPrice}${hDurStr}${hBadge}`);
        }
        if (parts.length > 0) {
          pricingPreview = `<div class="pricing-summary">${parts.map(p => `<div class="pricing-line">💰 ${p}</div>`).join('')}</div>`;
        } else if (realPriceCount(d) > 0) {
          const n = realPriceCount(d);
          pricingPreview = `<div class="pricing-summary pricing-summary--muted">💰 Prices listed for ${n} treatment${n === 1 ? '' : 's'}</div>`;
        } else {
          pricingPreview = `<div class="pricing-summary pricing-summary--muted">No prices listed</div>`;
        }
      } else {
        pricingPreview = `<div class="pricing-summary pricing-summary--muted">No prices listed</div>`;
      }

      const ratingDisplay = d.rating ? `<span class="stars">${starsHTML(d.rating)}</span> <strong>${d.rating}</strong>` : '<span style="color:var(--clr-gray-400)">No rating yet</span>';
      const reviewText = d.reviewCount ? `💬 ${d.reviewCount} review${d.reviewCount === 1 ? '' : 's'}` : '';
      const descText = d.description
        ? d.description.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200)
        : '';
      const phoneText = d.phone ? `<a href="tel:${d.phone.replace(/\\s/g, '')}" style="text-decoration:none; color:inherit;">📞 ${d.phone}</a>` : '';
      const emailText = d.email ? `<a href="mailto:${d.email}" style="text-decoration:none; color:inherit; margin-left:1rem;">✉️ Email</a>` : '';

      const openStatus = isOpenNow(d);
      const openBadge = openStatus === true
        ? '<span class="badge badge--open">🟢 Open now</span>'
        : openStatus === false
        ? '<span class="badge badge--closed">🔴 Closed</span>'
        : '';

      const isFav = !!d.id && _favs.has(d.id);
      const favBtn = d.id ? `<button class="fav-btn${isFav ? ' fav-btn--active' : ''}" data-fav-id="${d.id}" aria-label="${isFav ? 'Remove from saved' : 'Save clinic'}" title="${isFav ? 'Remove from saved' : 'Save clinic'}">♥</button>` : '';
      const inCmp = !!d.id && _cmpIds.has(d.id);
      const cmpBtn = d.id ? `<button class="cmp-btn${inCmp ? ' cmp-btn--active' : ''}" data-cmp-id="${d.id}" aria-label="${inCmp ? 'Remove from comparison' : 'Add to comparison'}" title="${inCmp ? 'Remove from comparison' : 'Add to comparison'}">${inCmp ? '✓ Added' : '⚖ Compare'}</button>` : '';

      // Use id for Supabase records, slug for static
      const profileLink = clinicUrl(d);

      return `
        <article class="dentist-card" data-suburb="${d.suburb}" data-rating="${d.rating || 0}" data-name="${d.name}">
          ${favBtn}
          ${cmpBtn}
          <div class="dentist-card__avatar">${d.photoUrl ? `<img src="${d.photoUrl}" alt="${d.name}" class="dentist-card__avatar-img" loading="lazy" onerror="this.parentElement.innerHTML='${initials}'">` : initials}</div>
          <div class="dentist-card__body">
            <h3 class="dentist-card__name">
              <a href="${profileLink}">${d.name}</a>
            </h3>
            ${openBadge}
            <div class="dentist-card__meta">
              <span class="dentist-card__meta-item">${ratingDisplay}</span>
              <span class="dentist-card__meta-item">${d.suburb && d.suburb !== d.city ? `${d.suburb}, ${d.city}` : (d.city || d.suburb || 'Unknown')}</span>
              ${reviewText ? `<span class="dentist-card__meta-item">${reviewText}</span>` : ''}
            </div>
            ${descText ? `<p class="dentist-card__desc">${descText}</p>` : ''}
            ${servicePills ? `<div class="dentist-card__services">${servicePills}</div>` : ''}
            ${pricingPreview}
            <div class="dentist-card__footer">
              <div>
                ${phoneText ? `<span class="dentist-card__phone">${phoneText}</span>` : ''}
                ${emailText ? `<span class="dentist-card__email">${emailText}</span>` : ''}
              </div>
              <a href="${profileLink}" class="btn btn--primary">View Profile</a>
            </div>
          </div>
        </article>
      `;
    }

    // Lazy-loads Leaflet (only hit when a suburb-radius map is actually opened)
    function loadLeaflet() {
      if (typeof L !== 'undefined') return Promise.resolve();
      if (leafletLoadPromise) return leafletLoadPromise;
      leafletLoadPromise = new Promise((resolve, reject) => {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        document.head.appendChild(link);
        const script = document.createElement('script');
        script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
        script.onload = () => resolve();
        script.onerror = () => reject(new Error('Leaflet failed to load'));
        document.head.appendChild(script);
      });
      return leafletLoadPromise;
    }

    const suburbMapPinIcon = () => L.divIcon({
      className: '',
      html: '<div style="width:22px;height:22px;background:#0d9488;border:3px solid #fff;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,.3);display:flex;align-items:center;justify-content:center;"><svg width="9" height="9" viewBox="0 0 24 24" fill="white"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg></div>',
      iconSize: [22, 22], iconAnchor: [11, 11], popupAnchor: [0, -14]
    });

    // Redraws the circle + clinic pins for the current selectedSuburbLoc/suburbRadiusKm.
    // No-ops until the map has actually been opened once (suburbMap is null until then).
    function renderSuburbMapMarkers() {
      if (!suburbMap || !selectedSuburbLoc) return;
      suburbMapMarkers.forEach(m => suburbMap.removeLayer(m));
      suburbMapMarkers = [];
      if (suburbMapCircle) suburbMap.removeLayer(suburbMapCircle);
      if (suburbMapHandle) suburbMap.removeLayer(suburbMapHandle);

      const { lat: cLat, lng: cLng } = selectedSuburbLoc;
      suburbMapCircle = L.circle([cLat, cLng], {
        radius: suburbRadiusKm * 1000,
        color: '#0d9488', fillColor: '#0d9488', fillOpacity: 0.06, weight: 1.5, dashArray: '6 4'
      }).addTo(suburbMap);

      // Drag handle on the circle's east edge: resizes the circle live, then
      // applies the new radius (whole km, 1-100) to the list on release.
      suburbMapHandle = L.marker(destPoint(cLat, cLng, 90, suburbRadiusKm), {
        draggable: true,
        title: 'Drag to resize search radius',
        zIndexOffset: 1000,
        icon: L.divIcon({
          className: '',
          html: '<div style="width:16px;height:16px;background:#fff;border:3px solid #0d9488;border-radius:50%;box-shadow:0 1px 4px rgba(0,0,0,.3);cursor:grab;"></div>',
          iconSize: [16, 16], iconAnchor: [8, 8]
        })
      }).addTo(suburbMap);
      suburbMapHandle.on('drag', e => {
        const p = e.target.getLatLng();
        suburbMapCircle.setRadius(haversineKm(cLat, cLng, p.lat, p.lng) * 1000);
      });
      suburbMapHandle.on('dragend', e => {
        const p = e.target.getLatLng();
        suburbRadiusKm = Math.min(100, Math.max(1, Math.round(haversineKm(cLat, cLng, p.lat, p.lng))));
        updateSuburbRadiusUI();
        renderWithReset();
      });

      const icon = suburbMapPinIcon();
      const inRadius = allDentists.filter(d =>
        d.lat != null && d.lng != null &&
        haversineKm(selectedSuburbLoc.lat, selectedSuburbLoc.lng, d.lat, d.lng) <= suburbRadiusKm
      );

      inRadius.forEach(d => {
        const marker = L.marker([d.lat, d.lng], { icon }).addTo(suburbMap);
        marker.bindPopup(`<div style="min-width:140px;line-height:1.5;">
          <strong style="font-size:.85rem;">${esc(d.name)}</strong><br>
          <span style="font-size:.75rem;color:#6b7280;">${esc(d.suburb || '')}</span><br>
          ${d.rating ? `<span style="font-size:.75rem;color:#f59e0b;">★ ${d.rating}</span><br>` : ''}
          <a href="${clinicUrl(d)}" style="font-size:.75rem;color:#2563eb;">View Profile →</a>
        </div>`);
        suburbMapMarkers.push(marker);
      });

      // Fit the whole search circle so its drag handle is always on screen
      suburbMap.fitBounds(suburbMapCircle.getBounds(), { padding: [20, 20], maxZoom: 15 });
    }

    // Opens (and lazily initialises) the suburb-radius map when the "Show map" toggle is checked.
    async function showSuburbMap() {
      const mapContainer = document.getElementById('suburb-map');
      if (!mapContainer || !selectedSuburbLoc) return;
      mapContainer.hidden = false;
      try {
        await loadLeaflet();
      } catch (e) {
        mapContainer.innerHTML = '<p style="padding:1rem;color:var(--clr-gray-500,#6b7280);font-size:.85rem;">Map failed to load.</p>';
        return;
      }
      if (!suburbMap) {
        suburbMap = L.map(mapContainer).setView([selectedSuburbLoc.lat, selectedSuburbLoc.lng], 13);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
          maxZoom: 19
        }).addTo(suburbMap);
      } else {
        suburbMap.invalidateSize();
      }
      renderSuburbMapMarkers();
    }

    // Pagination
    const ITEMS_PER_PAGE = 50;
    let visibleCount = ITEMS_PER_PAGE;

    function render() {
      _favs = getFavourites();
      _cmpIds = compareIds();
      let filtered = allDentists.filter(d => {
        if (showFavouritesOnly && !_favs.has(d.id)) return false;
        if (showOpenOnly && isOpenNow(d) !== true) return false;
        if (activeSpecialties.length) {
          const specs = d.practitionerSpecialties || [];
          if (!activeSpecialties.every(kw => specs.some(s => s.includes(kw)))) return false;
        }
        if (activeLanguages.length) {
          const langs = d.practitionerLanguages || [];
          if (!activeLanguages.some(l => langs.includes(l))) return false;
        }
        if (activeAmenities.length) {
          // Calendar booking and request form are mutually exclusive, so if both
          // are ticked treat them as either/or rather than returning nothing.
          const BOOKING_KEYS = ['calendar_booking', 'request_form'];
          const bookingSel = activeAmenities.filter(k => BOOKING_KEYS.includes(k));
          if (bookingSel.length && !bookingSel.some(key => checkAmenity(key, d))) return false;
          if (!activeAmenities.filter(k => !BOOKING_KEYS.includes(k)).every(key => checkAmenity(key, d))) return false;
        }
        if (minExperience > 0 && (d.maxExperience == null || d.maxExperience < minExperience)) return false;
        if (filterHasPhoto && !d.practitionerHasPhoto) return false;
        if (filterHasBio && !d.practitionerHasBio) return false;
        if (filterFemalePractitioner && !d.practitionerHasFemalePractitioner) return false;
        if (filterMalePractitioner && !d.practitionerHasMalePractitioner) return false;
        if (activeSuburbs.length && !activeSuburbs.includes(d.suburb)) return false;
        if (selectedSuburbLoc) {
          if (d.lat == null || d.lng == null) return false;
          if (haversineKm(selectedSuburbLoc.lat, selectedSuburbLoc.lng, d.lat, d.lng) > suburbRadiusKm) return false;
        }
        if (activeServices.length && !searchQuery && !activeServices.every(s => {
          if (s === 'Hygienist') return getHygienistPrice(d) !== null;
          return (SERVICE_ALIASES[s] || [s]).some(a => d.services.includes(a));
        })) return false;
        if (minRating > 0 && (d.rating == null || d.rating < minRating)) return false;
        if (minReviews > 0 && (d.reviewCount || 0) < minReviews) return false;
        if (searchQuery) {
          const q = searchQuery.toLowerCase();
          if (searchMode === 'practitioner') {
            if (!(d.practitionerNames || []).some(n => n.toLowerCase().includes(q))) return false;
          } else {
            const matchesName = d.name.toLowerCase().includes(q) || (d.suburb || '').toLowerCase().includes(q);
            const matchesService = d.services.some(s => s.toLowerCase().includes(q));
            const matchesPractitioner = (d.practitionerNames || []).some(n => n.toLowerCase().includes(q));
            if (!matchesName && !matchesService && !matchesPractitioner) return false;
          }
        }
        const price = getCheckupPrice(d);
        if (price !== null && maxPrice !== Infinity && price > maxPrice) return false;
        const hygPrice = getHygienistPrice(d);
        if (hygPrice !== null && maxHygienistPrice !== Infinity && hygPrice > maxHygienistPrice) return false;
        return true;
      });
      if (activeTreatmentPriceType === 'checkup') {
        filtered.sort((a, b) => {
          const pa = getCheckupPrice(a), pb = getCheckupPrice(b);
          if (pa !== null && pb !== null) return pa - pb;
          if (pa !== null) return -1;
          if (pb !== null) return 1;
          return (b.rating || 0) - (a.rating || 0);
        });
      } else if (activeTreatmentPriceType === 'hygienist') {
        filtered.sort((a, b) => {
          const pa = getHygienistPrice(a), pb = getHygienistPrice(b);
          if (pa !== null && pb !== null) return pa - pb;
          if (pa !== null) return -1;
          if (pb !== null) return 1;
          return (b.rating || 0) - (a.rating || 0);
        });
      } else if (sortBy === 'rating') {
        filtered.sort((a, b) => {
          const rd = (b.rating || 0) - (a.rating || 0);
          return rd !== 0 ? rd : (b.reviewCount || 0) - (a.reviewCount || 0);
        });
      } else if (sortBy === 'name') {
        filtered.sort((a, b) => a.name.localeCompare(b.name));
      } else if (sortBy === 'reviews') {
        filtered.sort((a, b) => (b.reviewCount || 0) - (a.reviewCount || 0));
      } else if (sortBy === 'price') {
        filtered.sort((a, b) => (getCheckupPrice(a) || 999) - (getCheckupPrice(b) || 999));
      } else if (sortBy === 'price-desc') {
        filtered.sort((a, b) => (getCheckupPrice(b) || 0) - (getCheckupPrice(a) || 0));
      } else if (sortBy === 'rating-asc') {
        filtered.sort((a, b) => (a.rating || 0) - (b.rating || 0));
      }

      if (filtered.length === 0) {
        if (showFavouritesOnly && _favs.size === 0) {
          dentistGrid.innerHTML = `
            <div class="no-results">
              <div class="no-results__icon">♥</div>
              <p class="no-results__desc">No saved clinics yet. Click ♥ on any card to save a clinic.</p>
              <button class="btn btn--outline clear-filters-btn">Clear all filters</button>
            </div>
          `;
        } else {
          const activeLabels = [];
          if (showFavouritesOnly) activeLabels.push('Saved');
          if (showOpenOnly) activeLabels.push('Open now');
          activeSpecialties.forEach(s => activeLabels.push(s));
          activeAmenities.forEach(a => activeLabels.push(a.replace(/_/g, ' ')));
          if (searchQuery && searchMode === 'practitioner') activeLabels.push(`practitioner "${searchQuery}"`);
          else if (searchQuery) activeLabels.push(`"${searchQuery}"`);
          activeServices.forEach(s => activeLabels.push(s));
          activeLanguages.forEach(l => activeLabels.push(l));
          if (filterFemalePractitioner) activeLabels.push('Female practitioner');
          if (filterMalePractitioner) activeLabels.push('Male practitioner');
          if (filterHasPhoto) activeLabels.push('Has team photos');
          if (filterHasBio) activeLabels.push('Has team bios');
          activeSuburbs.forEach(s => activeLabels.push(s));
          if (selectedSuburbLoc) activeLabels.push(`within ${suburbRadiusKm}km of ${selectedSuburbLoc.name}`);
          if (minRating > 0) activeLabels.push(`★ ${minRating.toFixed(1)}+`);
          if (minReviews > 0) activeLabels.push(`${minReviews}+ reviews`);
          if (maxPrice !== Infinity) activeLabels.push(`under $${maxPrice}`);
          if (maxHygienistPrice !== Infinity) activeLabels.push(`hygienist under $${maxHygienistPrice}`);

          const filtersDesc = activeLabels.length
            ? `No results for <strong>${activeLabels.join(' + ')}</strong>.`
            : 'No dentists found.';

          dentistGrid.innerHTML = `
            <div class="no-results">
              <div class="no-results__icon">🔍</div>
              <p class="no-results__desc">${filtersDesc}</p>
              <button class="btn btn--outline clear-filters-btn">Clear all filters</button>
            </div>
          `;
        }
      } else {
        const showing = filtered.slice(0, visibleCount);
        const remaining = filtered.length - showing.length;

        let html = showing.map(cardHTML).join('');

        // Load More button
        if (remaining > 0) {
          html += `
            <div class="load-more-container">
              <button class="btn btn--primary btn--lg load-more-btn" id="load-more-btn">
                Load More (${remaining} remaining)
              </button>
            </div>
          `;
        }

        dentistGrid.innerHTML = html;

        // Attach load more handler
        const loadMoreBtn = document.getElementById('load-more-btn');
        if (loadMoreBtn) {
          loadMoreBtn.addEventListener('click', () => {
            visibleCount += ITEMS_PER_PAGE;
            render();
          });
        }
      }

      if (resultsCount) {
        const totalFiltered = filtered.length;
        const showingCount = Math.min(visibleCount, totalFiltered);
        if (showingCount < totalFiltered) {
          resultsCount.textContent = `Showing ${showingCount} of ${totalFiltered} ${savedMode ? 'saved clinics' : `dentists in ${displayLocation}`}`;
        } else {
          resultsCount.textContent = `Showing ${totalFiltered} ${savedMode ? `saved clinic${totalFiltered !== 1 ? 's' : ''}` : `dentist${totalFiltered !== 1 ? 's' : ''} in ${displayLocation}`}`;
        }
      }

      // Keep apply-button count in sync
      const n = filtered.length;
      document.querySelectorAll('.filter-apply-btn').forEach(btn => {
        btn.textContent = `Show ${n} result${n !== 1 ? 's' : ''} →`;
      });

      renderSuburbMapMarkers();
    }

    // Reset pagination when filters change
    function renderWithReset() {
      visibleCount = ITEMS_PER_PAGE;
      render();
    }

    function updateFavToggle() {
      const btn = document.getElementById('fav-toggle');
      if (!btn) return;
      const count = getFavourites().size;
      btn.textContent = count > 0 ? `♥ Saved (${count})` : '♥ Saved';
      btn.classList.toggle('fav-toggle--active', showFavouritesOnly);
    }

    function updateOpenToggle() {
      const btn = document.getElementById('open-toggle');
      if (!btn) return;
      btn.classList.toggle('fav-toggle--active', showOpenOnly);
    }

    function clearAllFilters() {
      activeSuburbs = [];
      selectedSuburbLoc = null;
      suburbRadiusKm = 10;
      updateSuburbRadiusUI();
      activeLanguages = [];
      activeServices = [];
      filterHasPhoto = false;
      filterHasBio = false;
      filterFemalePractitioner = false;
      filterMalePractitioner = false;
      document.querySelectorAll('.filter-practitioner-profile').forEach(el => { el.checked = false; });
      minRating = 0;
      searchQuery = '';
      maxPrice = Infinity;
      maxHygienistPrice = Infinity;
      activeTreatmentPriceType = null;
      activeSpecialties = [];
      activeAmenities = [];
      minExperience = 0;
      searchMode = 'clinic';
      minReviews = 0;
      document.querySelectorAll('.search-mode-btn').forEach(btn => {
        btn.classList.toggle('search-mode-btn--active', btn.dataset.mode === 'clinic');
      });
      const _ph = 'Search clinics & services...';
      document.querySelectorAll('#listings-search, #mobile-listings-search').forEach(el => { if (el) el.placeholder = _ph; });
      document.querySelectorAll('.filter-min-reviews-slider').forEach(s => {
        s.value = '0';
        const val = s.closest('[data-filter="min-reviews"]')?.querySelector('.filter-min-reviews-val');
        if (val) val.textContent = '0+';
      });
      showFavouritesOnly = false;
      showOpenOnly = false;
      updateFavToggle();
      updateOpenToggle();

      document.querySelectorAll('.filter-suburb, .filter-service, .filter-specialty, .filter-amenity, .filter-language').forEach(cb => { cb.checked = false; });
      document.querySelectorAll('.filter-exp-slider').forEach(s => {
        s.value = '0';
        const val = s.closest('[data-filter="experience"]')?.querySelector('.filter-exp-val');
        if (val) val.textContent = 'Any';
      });
      if (searchInput) searchInput.value = '';
      document.querySelectorAll('#inline-clinic-search, #mobile-listings-search').forEach(i => { i.value = ''; });
      const _inlineClear = document.getElementById('inline-search-clear');
      if (_inlineClear) _inlineClear.hidden = true;

      // Reset sliders + labels without triggering extra renders
      const ratingLabel = '★ 0+';
      [document.getElementById('desktop-rating-range'), document.getElementById('mobile-rating-range')].forEach(el => { if (el) el.value = 0; });
      [document.getElementById('desktop-rating-value'), document.getElementById('mobile-rating-value')].forEach(el => { if (el) el.textContent = ratingLabel; });

      [document.getElementById('desktop-price-range'), document.getElementById('mobile-price-range')].forEach(el => { if (el) el.value = 300; });
      [document.getElementById('desktop-price-value'), document.getElementById('mobile-price-value')].forEach(el => { if (el) el.textContent = 'Any'; });

      [document.getElementById('desktop-hygienist-range'), document.getElementById('mobile-hygienist-range')].forEach(el => { if (el) el.value = 200; });
      [document.getElementById('desktop-hygienist-value'), document.getElementById('mobile-hygienist-value')].forEach(el => { if (el) el.textContent = 'Any'; });

      document.querySelectorAll('input[type="range"]').forEach(setSliderTrack);
      renderWithReset();
    }

    // Card interaction: favourite toggle + clear-filters (event delegation)
    dentistGrid.addEventListener('click', (e) => {
      if (e.target.closest('.clear-filters-btn')) { clearAllFilters(); return; }

      const favBtnEl = e.target.closest('.fav-btn');
      if (favBtnEl) {
        e.preventDefault();
        e.stopPropagation();
        const id = parseInt(favBtnEl.dataset.favId, 10);
        const favs = getFavourites();
        if (favs.has(id)) favs.delete(id); else favs.add(id);
        saveFavourites(favs);
        _favs = favs;
        const isFav = favs.has(id);
        favBtnEl.classList.toggle('fav-btn--active', isFav);
        favBtnEl.setAttribute('aria-label', isFav ? 'Remove from saved' : 'Save clinic');
        favBtnEl.title = isFav ? 'Remove from saved' : 'Save clinic';
        updateFavToggle();
        if (showFavouritesOnly) renderWithReset();
        return;
      }

      const servicePillEl = e.target.closest('.pill[data-service]');
      if (servicePillEl) {
        e.preventDefault();
        e.stopPropagation();
        const svc = servicePillEl.dataset.service;
        const desc = FILTER_DESCS[svc];
        if (!desc) return;
        let tt = document.getElementById('filter-info-tooltip');
        if (!tt) {
          tt = document.createElement('div');
          tt.id = 'filter-info-tooltip';
          tt.style.cssText = 'position:fixed;z-index:9999;max-width:220px;background:var(--clr-navy,#1a3c5e);color:#fff;font-size:.78rem;line-height:1.5;padding:.5rem .75rem;border-radius:7px;box-shadow:0 4px 14px rgba(0,0,0,.25);display:none;pointer-events:none;';
          document.body.appendChild(tt);
        }
        if (tt.style.display === 'block' && tt._src === servicePillEl) {
          tt.style.display = 'none'; tt._src = null; return;
        }
        tt.innerHTML = `<strong style="display:block;margin-bottom:.2rem;">${serviceLabel(svc)}</strong>${desc}`;
        tt.style.display = 'block';
        tt._src = servicePillEl;
        const r = servicePillEl.getBoundingClientRect();
        let left = r.left;
        if (left + 224 > window.innerWidth - 8) left = window.innerWidth - 232;
        let top = r.bottom + 6;
        if (top + 100 > window.innerHeight) top = r.top - 106;
        tt.style.left = `${Math.max(8, left)}px`;
        tt.style.top = `${top}px`;
        return;
      }

      const cmpBtnEl = e.target.closest('.cmp-btn');
      if (cmpBtnEl) {
        e.preventDefault();
        e.stopPropagation();
        const id = parseInt(cmpBtnEl.dataset.cmpId, 10);
        let list = getCompare();
        const idx = list.findIndex(c => c.id === id);
        if (idx >= 0) {
          list.splice(idx, 1);
        } else {
          if (list.length >= COMPARE_MAX) {
            alert(`You can compare up to ${COMPARE_MAX} clinics at a time. Remove one first.`);
            return;
          }
          const d = allDentists.find(x => x.id === id);
          if (!d) return;
          // Snapshot the fields compare.html needs so it renders without refetching
          list.push({
            id: d.id, name: d.name, slug: d.slug, suburb: d.suburb, city: d.city,
            address: d.address || '', phone: d.phone || '', website: d.website || '',
            rating: d.rating || 0, reviewCount: d.reviewCount || 0,
            services: d.services || [], pricing: d.pricing || [],
            photoUrl: d.photoUrl || ''
          });
          if (typeof gtag === 'function') {
            gtag('event', 'add_to_compare', { dentist_id: d.id, dentist_name: d.name });
          }
        }
        saveCompare(list);
        _cmpIds = compareIds();
        const nowIn = idx < 0;
        cmpBtnEl.classList.toggle('cmp-btn--active', nowIn);
        cmpBtnEl.innerHTML = nowIn ? '✓ Added' : '⚖ Compare';
        cmpBtnEl.setAttribute('aria-label', nowIn ? 'Remove from comparison' : 'Add to comparison');
        cmpBtnEl.title = nowIn ? 'Remove from comparison' : 'Add to comparison';
        renderCompareTray();
      }
    });

    // Service filters
    document.querySelectorAll('.filter-service').forEach(cb => {
      cb.addEventListener('change', () => {
        // Sync paired mobile/desktop checkbox to the same state
        document.querySelectorAll(`.filter-service[value="${cb.value}"]`).forEach(paired => {
          paired.checked = cb.checked;
        });
        activeServices = [...new Set(Array.from(document.querySelectorAll('.filter-service:checked')).map(el => el.value))];
        if (activeServices.includes('Hygienist')) {
          activeTreatmentPriceType = 'hygienist';
        } else if (activeTreatmentPriceType === 'hygienist') {
          activeTreatmentPriceType = null;
        }
        renderWithReset();
      });
    });

    // Rating slider (sync desktop & mobile)
    const desktopRatingSlider = document.getElementById('desktop-rating-range');
    const mobileRatingSlider = document.getElementById('mobile-rating-range');
    const desktopRatingLabel = document.getElementById('desktop-rating-value');
    const mobileRatingLabel = document.getElementById('mobile-rating-value');

    function updateRatingSlider(value) {
      minRating = parseFloat(value);
      const label = `★ ${minRating.toFixed(1)}+`;
      if (desktopRatingSlider) desktopRatingSlider.value = minRating;
      if (mobileRatingSlider) mobileRatingSlider.value = minRating;
      if (desktopRatingLabel) desktopRatingLabel.textContent = label;
      if (mobileRatingLabel) mobileRatingLabel.textContent = label;
      renderWithReset();
    }

    if (desktopRatingSlider) desktopRatingSlider.addEventListener('input', (e) => updateRatingSlider(e.target.value));
    if (mobileRatingSlider) mobileRatingSlider.addEventListener('input', (e) => updateRatingSlider(e.target.value));
    if (desktopRatingLabel) desktopRatingLabel.textContent = '★ 0+';
    if (mobileRatingLabel) mobileRatingLabel.textContent = '★ 0+';

    // Search — shared handler used by desktop, mobile and inline inputs
    function handleSearchInput(raw) {
      if (searchMode === 'practitioner') {
        activeTreatmentPriceType = null;
        searchQuery = raw;
        selectedSuburbLoc = null;
      } else {
        const suburbMatch = resolveSuburbRadiusInput(raw, region);
        if (suburbMatch) {
          selectedSuburbLoc = suburbMatch;
          activeTreatmentPriceType = null;
          searchQuery = '';
        } else {
          selectedSuburbLoc = null;
          const treatment = matchTreatment(raw);
          if (treatment) {
            document.querySelectorAll(`.filter-service[value="${treatment.service}"]`).forEach(cb => { cb.checked = true; });
            activeServices = [...new Set(Array.from(document.querySelectorAll('.filter-service:checked')).map(el => el.value))];
            activeTreatmentPriceType = treatment.priceType;
            searchQuery = '';
          } else {
            activeTreatmentPriceType = null;
            searchQuery = raw;
          }
        }
      }
      updateSuburbRadiusUI();
      renderWithReset();
    }

    // Shows/hides the "within Xkm of <suburb>" radius chip under the inline
    // search bar once a typed/selected suburb has resolved to a known location.
    function updateSuburbRadiusUI() {
      const chip = document.getElementById('suburb-radius-chip');
      if (!chip) return;
      chip.hidden = !selectedSuburbLoc;
      if (selectedSuburbLoc) {
        const label = chip.querySelector('.suburb-radius-chip-label');
        if (label) label.textContent = `Showing clinics near ${selectedSuburbLoc.name}, within`;
        const sel = chip.querySelector('.suburb-radius-chip-select');
        if (sel) {
          // A drag-resized radius (e.g. 13 km) gets a one-off option so the
          // dropdown shows it; picking a preset again removes it.
          const custom = sel.querySelector('option[data-custom]');
          if (custom) custom.remove();
          const val = String(suburbRadiusKm);
          if (!sel.querySelector(`option[value="${val}"]`)) {
            const opt = document.createElement('option');
            opt.value = val;
            opt.textContent = `${val} km`;
            opt.dataset.custom = '1';
            const after = [...sel.options].find(o => parseFloat(o.value) > suburbRadiusKm);
            sel.insertBefore(opt, after || null);
          }
          sel.value = val;
        }
      } else {
        const toggle = chip.querySelector('.suburb-map-toggle-input');
        if (toggle) toggle.checked = false;
        const mapContainer = document.getElementById('suburb-map');
        if (mapContainer) mapContainer.hidden = true;
      }
    }

    function updateSearchModeUI() {
      document.querySelectorAll('.search-mode-btn').forEach(btn => {
        btn.classList.toggle('search-mode-btn--active', btn.dataset.mode === searchMode);
      });
      const ph = searchMode === 'practitioner' ? 'Search by practitioner name...' : 'Search clinics & services...';
      document.querySelectorAll('#listings-search, #mobile-listings-search').forEach(el => { if (el) el.placeholder = ph; });
    }

    const searchInput = document.getElementById('listings-search');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => handleSearchInput(e.target.value));

      // Pre-fill from ?q= URL param (passed by home page search)
      const urlQ = new URLSearchParams(window.location.search).get('q');
      if (urlQ) {
        const qLower = urlQ.trim().toLowerCase();
        const treatment = matchTreatment(urlQ);
        if (treatment) {
          if (treatment.service) {
            document.querySelectorAll(`.filter-service[value="${treatment.service}"]`).forEach(cb => { cb.checked = true; });
            activeServices = [treatment.service];
          }
          activeTreatmentPriceType = treatment.priceType;
        } else {
          // Fall back to direct service checkbox match
          const matchingService = Array.from(document.querySelectorAll('.filter-service'))
            .find(cb => cb.value.toLowerCase() === qLower);
          if (matchingService) {
            document.querySelectorAll(`.filter-service[value="${matchingService.value}"]`).forEach(cb => { cb.checked = true; });
            activeServices = [matchingService.value];
          } else {
            activeServices = [];
            searchInput.value = urlQ;
            searchQuery = urlQ;
          }
        }
      }

      // Inject Clinics / Practitioners toggle below search input (desktop sidebar)
      const searchWrapper = searchInput.closest('.filter-group');
      if (searchWrapper && !searchWrapper.querySelector('.search-mode-toggle')) {
        searchWrapper.insertAdjacentHTML('beforeend', `
          <div class="search-mode-toggle">
            <button class="search-mode-btn search-mode-btn--active" data-mode="clinic" type="button">Clinics</button>
            <button class="search-mode-btn" data-mode="practitioner" type="button">Practitioners</button>
          </div>`);
      }

      // Inject search + toggle at top of mobile filter drawer
      const mobileDrawer = document.querySelector('.filter-drawer');
      if (mobileDrawer && !mobileDrawer.querySelector('[data-filter="search"]')) {
        const drawerHeader = mobileDrawer.querySelector('.filter-drawer__header');
        const mobileSearchHTML = `
          <div class="filter-group" data-filter="search">
            <div class="filter-group__label">Search</div>
            <div class="listings-search">
              <input type="text" id="mobile-listings-search" placeholder="Search clinics &amp; services...">
            </div>
            <div class="search-mode-toggle">
              <button class="search-mode-btn search-mode-btn--active" data-mode="clinic" type="button">Clinics</button>
              <button class="search-mode-btn" data-mode="practitioner" type="button">Practitioners</button>
            </div>
          </div>`;
        if (drawerHeader) drawerHeader.insertAdjacentHTML('afterend', mobileSearchHTML);
        else mobileDrawer.insertAdjacentHTML('afterbegin', mobileSearchHTML);

        const mobileSearchInput = document.getElementById('mobile-listings-search');
        if (mobileSearchInput) {
          mobileSearchInput.addEventListener('input', (e) => {
            if (searchInput) searchInput.value = e.target.value;
            handleSearchInput(e.target.value);
          });
        }
      }

      // Wire all mode toggle buttons (desktop + mobile)
      document.querySelectorAll('.search-mode-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          searchMode = btn.dataset.mode;
          updateSearchModeUI();
          if (searchQuery) renderWithReset();
        });
      });

      // Inject toggle CSS once
      if (!document.getElementById('search-toggle-css')) {
        const s = document.createElement('style');
        s.id = 'search-toggle-css';
        s.textContent = [
          '.search-mode-toggle{display:flex;gap:4px;margin-top:8px;}',
          '.search-mode-btn{flex:1;padding:4px 10px;font-size:.78rem;border:1.5px solid var(--clr-gray-300,#d1d5db);border-radius:999px;background:transparent;color:var(--clr-gray-500,#6b7280);cursor:pointer;transition:all .15s;line-height:1.4;}',
          '.search-mode-btn--active{background:var(--clr-navy,#1a3c5e);border-color:var(--clr-navy,#1a3c5e);color:#fff;}',
        ].join('');
        document.head.appendChild(s);
      }

      // Clinic name autocomplete — predictive suggestions from loaded data
      function escAC(s) { return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

      function initClinicAutocomplete(inputEl) {
        if (!inputEl) return;
        const wrap = inputEl.closest('.listings-search') || inputEl.parentElement;
        if (!wrap || wrap.querySelector('.clinic-ac-dropdown')) return;

        const acd = document.createElement('div');
        acd.className = 'clinic-ac-dropdown';
        acd.hidden = true;
        wrap.appendChild(acd);

        function showClinicAC(q) {
          if (!q || q.length < 2 || searchMode !== 'clinic') { acd.hidden = true; return; }
          // Let the service filter handle recognised treatment keywords
          if (matchTreatment(q)) { acd.hidden = true; return; }
          const lower = q.toLowerCase();

          const coords = typeof SUBURB_COORDS !== 'undefined' ? SUBURB_COORDS : {};
          const pageSuburbs = [...new Set(allDentists.map(d => d.suburb).filter(Boolean))];
          const locHits = pageSuburbs
            .filter(s => s.toLowerCase().includes(lower) && Object.keys(coords).some(k => k.toLowerCase() === s.toLowerCase()))
            .sort((a, b) => a.localeCompare(b))
            .slice(0, 5);

          // Name matches first, then clinics located in a matching suburb/town
          const nameHits = allDentists.filter(d => d.name.toLowerCase().includes(lower));
          const suburbHits = allDentists.filter(d => !nameHits.includes(d) && (d.suburb || '').toLowerCase().includes(lower));
          const clinicHits = nameHits.concat(suburbHits).slice(0, 8);
          if (!locHits.length && !clinicHits.length) { acd.hidden = true; return; }

          let html = '';
          if (locHits.length) {
            html += '<div class="clinic-ac-group-label">Suburb/Town</div>';
            html += locHits.map(s => `<div class="clinic-ac-item clinic-ac-item--loc" data-suburb="${escAC(s)}">${escAC(s)}</div>`).join('');
          }
          if (clinicHits.length) {
            if (locHits.length) html += '<div class="clinic-ac-group-label">Clinics</div>';
            html += clinicHits.map(d => {
              const loc = [d.suburb, d.city].filter(Boolean).join(', ');
              return `<div class="clinic-ac-item" data-id="${d.id}" data-region="${encodeURIComponent(d.region||'')}">
                <span class="clinic-ac-name">${escAC(d.name)}</span>
                ${loc ? `<span class="clinic-ac-sub">${escAC(loc)}</span>` : ''}
              </div>`;
            }).join('');
          }
          acd.innerHTML = html;
          acd.hidden = false;

          acd.querySelectorAll('.clinic-ac-item--loc').forEach(el => {
            el.addEventListener('mousedown', ev => {
              ev.preventDefault();
              const suburb = el.dataset.suburb;
              document.querySelectorAll('#listings-search, #mobile-listings-search, #inline-clinic-search').forEach(i => { i.value = suburb; });
              const clearBtn = document.getElementById('inline-search-clear');
              if (clearBtn) clearBtn.hidden = false;
              handleSearchInput(suburb);
              acd.hidden = true;
            });
          });
          acd.querySelectorAll('.clinic-ac-item:not(.clinic-ac-item--loc)').forEach(el => {
            el.addEventListener('mousedown', ev => {
              ev.preventDefault();
              window.location.href = `dentist.html?id=${el.dataset.id}&region=${el.dataset.region}`;
            });
          });
        }

        inputEl.addEventListener('input', e => showClinicAC(e.target.value.trim()));
        inputEl.addEventListener('blur', () => setTimeout(() => { acd.hidden = true; }, 200));
        inputEl.addEventListener('focus', () => { if (inputEl.value.trim().length >= 2) showClinicAC(inputEl.value.trim()); });
      }

      if (!document.getElementById('clinic-ac-css')) {
        const s = document.createElement('style');
        s.id = 'clinic-ac-css';
        s.textContent = [
          '.listings-search{position:relative;}',
          '.clinic-ac-dropdown{position:absolute;top:calc(100% + 4px);left:0;right:0;background:#fff;border:1px solid var(--clr-gray-200,#e2e8f0);border-radius:10px;box-shadow:0 6px 20px rgba(0,0,0,.12);z-index:500;overflow:hidden;}',
          '.clinic-ac-item{display:flex;flex-direction:column;gap:.1rem;padding:.6rem .9rem;cursor:pointer;transition:background .1s;border-bottom:1px solid var(--clr-gray-100,#f1f5f9);}',
          '.clinic-ac-item:last-child{border-bottom:none;}',
          '.clinic-ac-item:hover{background:var(--clr-gray-50,#f8fafc);}',
          '.clinic-ac-name{font-size:.875rem;font-weight:500;color:var(--clr-gray-800,#1e293b);}',
          '.clinic-ac-sub{font-size:.75rem;color:var(--clr-gray-400,#94a3b8);}',
          '.clinic-ac-group-label{font-size:.7rem;font-weight:600;text-transform:uppercase;letter-spacing:.03em;color:var(--clr-gray-400,#94a3b8);padding:.5rem .9rem .2rem;}',
          '.clinic-ac-item--loc{font-size:.875rem;color:var(--clr-gray-800,#1e293b);}',
        ].join('');
        document.head.appendChild(s);
      }

      // Inject inline clinic search bar above the card grid (visible on all screen sizes)
      if (!document.getElementById('inline-clinic-search-wrap') && dentistGrid) {
        const barWrap = document.createElement('div');
        barWrap.id = 'inline-clinic-search-wrap';
        barWrap.className = 'inline-clinic-search-wrap listings-search';
        barWrap.innerHTML = `<svg class="inline-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg><input type="text" id="inline-clinic-search" placeholder="Search by clinic name or suburb/town..." autocomplete="off"><button class="inline-search-clear" id="inline-search-clear" type="button" aria-label="Clear search" hidden>&times;</button>`;
        dentistGrid.parentElement.insertBefore(barWrap, dentistGrid);

        const chip = document.createElement('div');
        chip.id = 'suburb-radius-chip';
        chip.className = 'suburb-radius-chip';
        chip.hidden = true;
        chip.innerHTML = `<span class="suburb-radius-chip-label"></span><select class="suburb-radius-chip-select" aria-label="Search radius"><option value="5">5 km</option><option value="10" selected>10 km</option><option value="20">20 km</option><option value="50">50 km</option><option value="100">100 km</option></select><label class="suburb-map-toggle"><input type="checkbox" class="suburb-map-toggle-input"> 🗺️ Map</label><button type="button" class="suburb-radius-chip-clear" aria-label="Clear suburb search">&times;</button>`;
        dentistGrid.parentElement.insertBefore(chip, dentistGrid);

        const suburbMapEl = document.createElement('div');
        suburbMapEl.id = 'suburb-map';
        suburbMapEl.className = 'suburb-map';
        suburbMapEl.hidden = true;
        dentistGrid.parentElement.insertBefore(suburbMapEl, dentistGrid);

        const inlineInput = document.getElementById('inline-clinic-search');
        const inlineClear = document.getElementById('inline-search-clear');

        inlineInput.addEventListener('input', (e) => {
          const v = e.target.value;
          if (searchInput) searchInput.value = v;
          const mob = document.getElementById('mobile-listings-search');
          if (mob) mob.value = v;
          inlineClear.hidden = !v;
          handleSearchInput(v);
        });

        inlineClear.addEventListener('click', () => {
          inlineInput.value = '';
          if (searchInput) searchInput.value = '';
          const mob = document.getElementById('mobile-listings-search');
          if (mob) mob.value = '';
          inlineClear.hidden = true;
          handleSearchInput('');
          inlineInput.focus();
        });

        chip.querySelector('.suburb-radius-chip-select').addEventListener('change', (e) => {
          suburbRadiusKm = parseFloat(e.target.value);
          updateSuburbRadiusUI();
          renderWithReset();
        });
        chip.querySelector('.suburb-radius-chip-clear').addEventListener('click', () => {
          document.querySelectorAll('#listings-search, #mobile-listings-search, #inline-clinic-search').forEach(i => { i.value = ''; });
          inlineClear.hidden = true;
          handleSearchInput('');
        });
        chip.querySelector('.suburb-map-toggle-input').addEventListener('change', (e) => {
          if (e.target.checked) showSuburbMap();
          else suburbMapEl.hidden = true;
        });

        if (!document.getElementById('inline-search-css')) {
          const s = document.createElement('style');
          s.id = 'inline-search-css';
          s.textContent = [
            '.inline-clinic-search-wrap{display:flex;align-items:center;gap:.5rem;background:var(--clr-surface,#fff);border:1.5px solid var(--clr-gray-200,#e2e8f0);border-radius:10px;padding:.1rem .75rem;margin-bottom:.75rem;box-shadow:0 1px 4px rgba(0,0,0,.05);}',
            '.inline-clinic-search-wrap:focus-within{border-color:var(--clr-navy,#1a3c5e);box-shadow:0 0 0 3px rgba(26,60,94,.1);}',
            '.inline-search-icon{flex-shrink:0;color:var(--clr-gray-400,#94a3b8);}',
            '.inline-clinic-search-wrap input{flex:1;border:none;background:transparent;padding:.6rem 0;font-size:.9rem;color:var(--clr-gray-800,#1e293b);outline:none;min-width:0;}',
            '.inline-clinic-search-wrap input::placeholder{color:var(--clr-gray-400,#94a3b8);}',
            '.inline-search-clear{background:none;border:none;font-size:1.1rem;line-height:1;cursor:pointer;color:var(--clr-gray-400,#94a3b8);padding:.2rem .3rem;border-radius:50%;}',
            '.inline-search-clear:hover{color:var(--clr-gray-700,#334155);background:var(--clr-gray-100,#f1f5f9);}',
            '.suburb-radius-chip:not([hidden]){display:flex;align-items:center;gap:.5rem;margin:-.4rem 0 .75rem;font-size:.82rem;color:var(--clr-gray-500,#6b7280);}',
            '.suburb-radius-chip-select{padding:2px 6px;border:1px solid var(--clr-gray-200,#e2e8f0);border-radius:6px;font-size:.78rem;background:#fff;color:var(--clr-gray-700,#334155);}',
            '.suburb-radius-chip-clear{background:none;border:none;cursor:pointer;color:var(--clr-gray-400,#94a3b8);font-size:1rem;line-height:1;padding:0 .2rem;}',
            '.suburb-radius-chip-clear:hover{color:var(--clr-gray-700,#334155);}',
            '.suburb-map-toggle{display:inline-flex;align-items:center;gap:.3rem;cursor:pointer;font-size:.82rem;color:var(--clr-gray-600,#475569);margin-left:.25rem;user-select:none;}',
            '.suburb-map-toggle input{cursor:pointer;width:15px;height:15px;}',
            '.suburb-map:not([hidden]){display:block;width:100%;height:280px;border-radius:var(--radius-lg,10px);margin-bottom:.75rem;z-index:0;}',
            '@media (max-width:640px){.suburb-map:not([hidden]){height:220px;}}',
          ].join('');
          document.head.appendChild(s);
        }

        initClinicAutocomplete(inlineInput);
      }

      initClinicAutocomplete(searchInput);
      initClinicAutocomplete(document.getElementById('mobile-listings-search'));
    }

    // Sort
    const sortSelect = document.getElementById('sort-select');
    if (sortSelect) {
      sortSelect.addEventListener('change', (e) => {
        sortBy = e.target.value;
        renderWithReset();
      });
    }

    // Favourites toggle — injected next to sort select
    const listingsHeader = document.querySelector('.listings-header');
    if (listingsHeader && sortSelect) {
      const openToggleBtn = document.createElement('button');
      openToggleBtn.id = 'open-toggle';
      openToggleBtn.className = 'fav-toggle';
      openToggleBtn.textContent = '🟢 Open now';
      listingsHeader.insertBefore(openToggleBtn, sortSelect);
      openToggleBtn.addEventListener('click', () => {
        showOpenOnly = !showOpenOnly;
        updateOpenToggle();
        renderWithReset();
      });

      const favToggleBtn = document.createElement('button');
      favToggleBtn.id = 'fav-toggle';
      favToggleBtn.className = 'fav-toggle';
      listingsHeader.insertBefore(favToggleBtn, sortSelect);
      updateFavToggle();
      favToggleBtn.addEventListener('click', () => {
        showFavouritesOnly = !showFavouritesOnly;
        updateFavToggle();
        renderWithReset();
      });

      // Ensure mobile filter button is first in the row (before Open now)
      // Works for both cached HTML (button may be outside listingsHeader) and fresh HTML
      const mobileFilterBtn = document.getElementById('mobile-filter-btn');
      if (mobileFilterBtn) {
        mobileFilterBtn.remove();
        listingsHeader.insertBefore(mobileFilterBtn, openToggleBtn);
      }
    }

    // Price slider (sync desktop & mobile)
    const desktopSlider = document.getElementById('desktop-price-range');
    const mobileSlider = document.getElementById('mobile-price-range');
    const desktopLabel = document.getElementById('desktop-price-value');
    const mobileLabel = document.getElementById('mobile-price-value');

    function updatePriceSlider(value) {
      maxPrice = parseInt(value, 10) >= 300 ? Infinity : parseInt(value, 10);
      const label = maxPrice === Infinity ? 'Any' : `Up to $${maxPrice}`;
      const sliderVal = maxPrice === Infinity ? 300 : maxPrice;
      if (desktopSlider) desktopSlider.value = sliderVal;
      if (mobileSlider) mobileSlider.value = sliderVal;
      if (desktopLabel) desktopLabel.textContent = label;
      if (mobileLabel) mobileLabel.textContent = label;
      renderWithReset();
    }

    if (desktopSlider) {
      desktopSlider.addEventListener('input', (e) => updatePriceSlider(e.target.value));
    }
    if (mobileSlider) {
      mobileSlider.addEventListener('input', (e) => updatePriceSlider(e.target.value));
    }

    // Hygienist price slider (sync desktop & mobile)
    const desktopHygienistSlider = document.getElementById('desktop-hygienist-range');
    const mobileHygienistSlider = document.getElementById('mobile-hygienist-range');
    const desktopHygienistLabel = document.getElementById('desktop-hygienist-value');
    const mobileHygienistLabel = document.getElementById('mobile-hygienist-value');

    function updateHygienistSlider(value) {
      maxHygienistPrice = parseInt(value, 10) >= 200 ? Infinity : parseInt(value, 10);
      const label = maxHygienistPrice === Infinity ? 'Any' : `Up to $${maxHygienistPrice}`;
      const sliderVal = maxHygienistPrice === Infinity ? 200 : maxHygienistPrice;
      if (desktopHygienistSlider) desktopHygienistSlider.value = sliderVal;
      if (mobileHygienistSlider) mobileHygienistSlider.value = sliderVal;
      if (desktopHygienistLabel) desktopHygienistLabel.textContent = label;
      if (mobileHygienistLabel) mobileHygienistLabel.textContent = label;
      renderWithReset();
    }

    if (desktopHygienistSlider) {
      desktopHygienistSlider.addEventListener('input', (e) => updateHygienistSlider(e.target.value));
    }
    if (mobileHygienistSlider) {
      mobileHygienistSlider.addEventListener('input', (e) => updateHygienistSlider(e.target.value));
    }

    // Reflect default activeServices in checkboxes before first render
    document.querySelectorAll('.filter-service[value="General Dentistry"]').forEach(cb => {
      cb.checked = activeServices.includes('General Dentistry');
    });

    // Build dynamic suburb + specialty + amenity + experience + language + team profile filters
    buildSuburbFilters(allDentists);
    buildSpecialtyFilters(allDentists);
    buildAmenitiesFilter(allDentists);
    buildExperienceFilter(allDentists);
    buildLanguageFilters(allDentists);
    buildPractitionerProfileFilters(allDentists);
    buildMinReviewsFilter(allDentists);
    addFilterInfoButtons();
    addApplyFilterButton();
    document.querySelectorAll('input[type="range"]').forEach(setSliderTrack);

    // Min reviews slider events (injected by buildMinReviewsFilter)
    document.querySelectorAll('.filter-min-reviews-slider').forEach(slider => {
      slider.addEventListener('input', () => {
        minReviews = parseInt(slider.value, 10);
        document.querySelectorAll('.filter-min-reviews-slider').forEach(s => {
          s.value = slider.value;
          const val = s.closest('[data-filter="min-reviews"]')?.querySelector('.filter-min-reviews-val');
          if (val) val.textContent = slider.value + '+';
        });
        renderWithReset();
      });
    });

    // Suburb filters (injected dynamically by buildSuburbFilters)
    document.querySelectorAll('.filter-suburb').forEach(cb => {
      cb.addEventListener('change', () => {
        activeSuburbs = Array.from(document.querySelectorAll('.filter-suburb:checked')).map(el => el.value);
        renderWithReset();
      });
    });

    // Specialty filters (injected dynamically by buildSpecialtyFilters)
    document.querySelectorAll('.filter-specialty').forEach(cb => {
      cb.addEventListener('change', () => {
        document.querySelectorAll(`.filter-specialty[value="${cb.value}"]`).forEach(p => { p.checked = cb.checked; });
        activeSpecialties = [...new Set(Array.from(document.querySelectorAll('.filter-specialty:checked')).map(el => el.value))];
        renderWithReset();
      });
    });

    // Amenity filters (injected dynamically by buildAmenitiesFilter)
    document.querySelectorAll('.filter-amenity').forEach(cb => {
      cb.addEventListener('change', () => {
        document.querySelectorAll(`.filter-amenity[value="${cb.value}"]`).forEach(p => { p.checked = cb.checked; });
        activeAmenities = [...new Set(Array.from(document.querySelectorAll('.filter-amenity:checked')).map(el => el.value))];
        renderWithReset();
      });
    });

    // Language filters (injected dynamically by buildLanguageFilters)
    document.querySelectorAll('.filter-language').forEach(cb => {
      cb.addEventListener('change', () => {
        document.querySelectorAll(`.filter-language[value="${cb.value}"]`).forEach(p => { p.checked = cb.checked; });
        activeLanguages = [...new Set(Array.from(document.querySelectorAll('.filter-language:checked')).map(el => el.value))];
        renderWithReset();
      });
    });

    // Practitioner profile filters (injected dynamically by buildPractitionerProfileFilters)
    document.querySelectorAll('.filter-practitioner-profile').forEach(el => {
      el.addEventListener('change', () => {
        const profile = el.dataset.profile;
        document.querySelectorAll(`.filter-practitioner-profile[data-profile="${profile}"]`).forEach(p => { p.checked = el.checked; });
        if (profile === 'has-photo')    filterHasPhoto = el.checked;
        if (profile === 'has-bio')      filterHasBio = el.checked;
        if (profile === 'gender-F')     filterFemalePractitioner = el.checked;
        if (profile === 'gender-M')     filterMalePractitioner = el.checked;
        renderWithReset();
      });
    });

    // Experience filter (injected dynamically by buildExperienceFilter)
    document.querySelectorAll('.filter-exp-slider').forEach(slider => {
      slider.addEventListener('input', () => {
        minExperience = parseInt(slider.value, 10);
        document.querySelectorAll('.filter-exp-slider').forEach(s => {
          s.value = slider.value;
          s.closest('[data-filter="experience"]').querySelector('.filter-exp-val').textContent =
            slider.value === '0' ? 'Any' : slider.value + '+ yrs';
        });
        renderWithReset();
      });
    });

    // Initial render
    render();
  }

  // Merged filter aliases — one checkbox value matches multiple raw service strings
  const SERVICE_ALIASES = {
    'Oral Surgery': ['Oral Surgery', 'Oral and Maxillofacial Surgery'],
    'Cosmetic':     ['Cosmetic', 'Teeth Whitening'],
  };

  const AMENITY_FILTERS = [
    { key: 'dental_anxiety_friendly', label: 'Dental anxiety friendly' },
    { key: 'wheelchair_accessible',   label: 'Wheelchair accessible' },
    { key: 'calendar_booking',        label: 'Online calendar booking (pick your own time)' },
    { key: 'request_form',            label: 'Online appointment request form' },
    { key: 'saturday_hours',          label: 'Open Saturdays' },
    { key: 'sunday_hours',            label: 'Open Sundays' },
    { key: 'evening_hours',           label: 'Open weekdays after 5 pm' },
    { key: 'same_day_emergency',      label: 'Same-day emergencies' },
  ];

  function buildAmenitiesFilter(allDentists) {
    const available = AMENITY_FILTERS.filter(af =>
      allDentists.some(d => checkAmenity(af.key, d))
    );
    if (available.length === 0) return;

    const html = available.map(af => `
      <label class="filter-check">
        <input type="checkbox" class="filter-amenity" value="${af.key}">
        <span>${af.label}</span>
      </label>`).join('');

    const groupHTML = `
      <div class="filter-group" data-filter="amenity">
        <div class="filter-group__label">Amenities</div>
        <div class="filter-group__items">${html}</div>
      </div>`;

    document.querySelectorAll('.sidebar, .filter-drawer').forEach(container => {
      if (container.querySelector('[data-filter="amenity"]')) return;
      container.insertAdjacentHTML('beforeend', groupHTML);
    });
  }

  function buildExperienceFilter(allDentists) {
    if (!allDentists.some(d => d.maxExperience != null)) return;

    const groupHTML = `
      <div class="filter-group" data-filter="experience">
        <div class="filter-group__label">Practitioner Experience (Years) <span class="filter-exp-val">Any</span></div>
        <input type="range" class="filter-exp-slider" min="0" max="10" step="1" value="0">
        <div class="filter-exp-ticks"><span>Any</span><span>5+</span><span>10+</span></div>
      </div>`;

    document.querySelectorAll('.sidebar, .filter-drawer').forEach(container => {
      if (container.querySelector('[data-filter="experience"]')) return;
      container.insertAdjacentHTML('beforeend', groupHTML);
    });
  }

  function buildMinReviewsFilter(allDentists) {
    const maxR = Math.max(0, ...allDentists.map(d => d.reviewCount || 0));
    if (maxR < 10) return;
    const cap = maxR >= 200 ? 200 : maxR >= 100 ? 100 : 50;
    const step = cap >= 100 ? 10 : 5;

    const groupHTML = `
      <div class="filter-group" data-filter="min-reviews">
        <div class="filter-group__label">Min Reviews <span class="filter-min-reviews-val">0+</span></div>
        <input type="range" class="filter-min-reviews-slider" min="0" max="${cap}" step="${step}" value="0">
        <div class="filter-exp-ticks"><span>0</span><span>${Math.round(cap / 2)}+</span><span>${cap}+</span></div>
      </div>`;

    document.querySelectorAll('.sidebar, .filter-drawer').forEach(container => {
      if (container.querySelector('[data-filter="min-reviews"]')) return;
      // Insert after the rating group
      const ratingInput = container.querySelector('.rating-range');
      const ratingGroup = ratingInput?.closest('.filter-group');
      if (ratingGroup) ratingGroup.insertAdjacentHTML('afterend', groupHTML);
      else container.insertAdjacentHTML('beforeend', groupHTML);
    });
  }

  // Specialty filter definitions — only show specialties not already covered by service filters
  const SPECIALTY_FILTERS = [
    { label: 'IV Sedation',         keyword: 'sedation' },
    { label: 'Oral Health Therapy', keyword: 'oral health therap' },
  ];

  function buildSpecialtyFilters(allDentists) {
    // Only show specialties that at least one clinic in this region has
    const available = SPECIALTY_FILTERS.filter(sf =>
      allDentists.some(d => (d.practitionerSpecialties || []).some(s => s.includes(sf.keyword)))
    );
    if (available.length === 0) return;

    const html = available.map(sf => `
      <label class="filter-check">
        <input type="checkbox" class="filter-specialty" value="${sf.keyword}">
        <span>${sf.label}</span>
      </label>`).join('');

    const groupHTML = `
      <div class="filter-group" data-filter="specialty">
        <div class="filter-group__label">Specialist Skills</div>
        <div class="filter-group__items">${html}</div>
      </div>`;

    document.querySelectorAll('.sidebar, .filter-drawer').forEach(container => {
      if (container.querySelector('[data-filter="specialty"]')) return;
      container.insertAdjacentHTML('beforeend', groupHTML);
    });
  }

  // Info buttons on filter labels
  const FILTER_DESCS = {
    'General Dentistry':  'Checkups, fillings, extractions, and routine dental care for the whole family.',
    'Cosmetic':           'Smile makeovers including veneers, teeth whitening, bonding, and aesthetic restorations.',
    'Dental Implants':    'Permanent tooth replacements surgically placed in the jaw — look, feel, and function like natural teeth.',
    'Dentures':           'Custom-made full or partial dentures to replace missing teeth.',
    'Endodontics':        'Root canal treatment to save infected or damaged teeth from extraction.',
    'Hygienist':          'Professional scale and clean, stain removal, and personalised oral hygiene advice.',
    'Oral Surgery':       'Tooth extractions, wisdom teeth removal, and minor surgical procedures.',
    'Orthodontics':       'Braces and clear aligners (including Invisalign) to straighten teeth and correct bite issues.',
    'Periodontal Care':   'Treatment for gum disease, including deep cleaning and ongoing gum health management.',
    'Free Teen Dental':        'Free dental treatment for eligible youth (Year 9 to age 18), funded by Health NZ.',
    'sedation':           'Intravenous sedation for patients with dental anxiety or for complex procedures — you remain conscious but deeply relaxed.',
    'oral health therap': 'Oral health therapists provide preventive care, hygiene treatments, and dental treatment for children and adolescents.',
  };

  function addFilterInfoButtons() {
    let tooltip = document.getElementById('filter-info-tooltip');
    if (!tooltip) {
      tooltip = document.createElement('div');
      tooltip.id = 'filter-info-tooltip';
      tooltip.style.cssText = 'position:fixed;z-index:9999;max-width:220px;background:var(--clr-navy,#1a3c5e);color:#fff;font-size:.78rem;line-height:1.5;padding:.5rem .75rem;border-radius:7px;box-shadow:0 4px 14px rgba(0,0,0,.25);display:none;pointer-events:none;';
      document.body.appendChild(tooltip);
    }

    document.querySelectorAll('.filter-check').forEach(label => {
      const cb = label.querySelector('.filter-service, .filter-specialty');
      if (!cb || label.querySelector('.filter-info-btn')) return;
      const desc = FILTER_DESCS[cb.value];
      if (!desc) return;

      const btn = document.createElement('button');
      btn.className = 'filter-info-btn';
      btn.type = 'button';
      btn.setAttribute('aria-label', `About ${cb.value}`);
      btn.innerHTML = 'i';
      btn.style.cssText = 'width:1rem;height:1rem;border-radius:50%;border:1.5px solid var(--clr-gray-300,#d1d5db);background:transparent;color:var(--clr-gray-400,#9ca3af);font-size:.6rem;font-weight:700;font-style:italic;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;line-height:1;margin-left:.35rem;flex-shrink:0;vertical-align:middle;padding:0;';
      btn.addEventListener('click', e => {
        e.preventDefault();
        e.stopPropagation();
        if (tooltip.style.display === 'block' && tooltip._src === btn) {
          tooltip.style.display = 'none';
          tooltip._src = null;
          return;
        }
        tooltip.textContent = desc;
        tooltip.style.display = 'block';
        tooltip._src = btn;
        const r = btn.getBoundingClientRect();
        let left = r.left;
        if (left + 224 > window.innerWidth - 8) left = window.innerWidth - 232;
        let top = r.bottom + 6;
        if (top + 100 > window.innerHeight) top = r.top - 106;
        tooltip.style.left = `${Math.max(8, left)}px`;
        tooltip.style.top = `${top}px`;
      });
      label.appendChild(btn);
    });

    document.addEventListener('click', e => {
      if (!e.target.closest('.filter-info-btn')) {
        tooltip.style.display = 'none';
        tooltip._src = null;
      }
    });
  }

  function addApplyFilterButton() {
    const drawer = document.querySelector('.filter-drawer');
    const overlay = document.querySelector('.filter-overlay');

    document.querySelectorAll('.sidebar, .filter-drawer').forEach(container => {
      if (container.querySelector('.filter-apply-btn')) return;
      const btn = document.createElement('button');
      btn.className = 'btn btn--primary filter-apply-btn';
      btn.type = 'button';
      btn.style.cssText = 'width:100%;margin-top:1.25rem;font-size:.9rem;padding:.6rem 1rem;';
      btn.textContent = 'Show results';
      btn.addEventListener('click', () => {
        if (drawer && drawer.classList.contains('active')) {
          drawer.classList.remove('active');
          overlay && overlay.classList.remove('active');
        }
        const grid = document.getElementById('dentist-grid');
        if (grid) grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      container.appendChild(btn);
    });
  }

  // Build suburb filter checkboxes dynamically from data
  function buildSuburbFilters(allDentists) {
    // Count dentists per suburb
    const suburbCounts = {};
    allDentists.forEach(d => {
      if (d.suburb) {
        suburbCounts[d.suburb] = (suburbCounts[d.suburb] || 0) + 1;
      }
    });

    const sortedSuburbs = Object.entries(suburbCounts)
      .sort((a, b) => a[0].localeCompare(b[0]));

    // Helper to build checkbox HTML
    function buildCheckboxes(suburbs) {
      return suburbs.map(([suburb, count]) => `
        <label class="filter-check">
          <input type="checkbox" class="filter-suburb" value="${suburb}">
          <span>${suburb} <span class="filter-check__count">${count}</span></span>
        </label>
      `).join('');
    }

    const checkboxHtml = buildCheckboxes(sortedSuburbs);

    const desktopSuburbItems = document.querySelector('.sidebar [data-filter="suburb"] .filter-group__items');
    if (desktopSuburbItems) desktopSuburbItems.innerHTML = checkboxHtml;

    const mobileSuburbItems = document.querySelector('.filter-drawer [data-filter="suburb"] .filter-group__items');
    if (mobileSuburbItems) mobileSuburbItems.innerHTML = checkboxHtml;
  }

  // haversineKm and resolveSuburbRadiusInput now live in geo_utils.js (loaded
  // before this file), shared with nearby.html instead of being duplicated here.

  function buildLanguageFilters(allDentists) {
    // Count clinics per language
    const counts = {};
    allDentists.forEach(d => {
      (d.practitionerLanguages || []).forEach(lang => {
        counts[lang] = (counts[lang] || 0) + 1;
      });
    });
    const available = Object.entries(counts)
      .filter(([, n]) => n >= 1)
      .sort((a, b) => a[0].localeCompare(b[0]));
    if (available.length === 0) return;

    const html = available.map(([lang, count]) => `
      <label class="filter-check">
        <input type="checkbox" class="filter-language" value="${lang}">
        <span>${lang} <span class="filter-check__count">${count}</span></span>
      </label>`).join('');

    const groupHTML = `
      <div class="filter-group" data-filter="language">
        <div class="filter-group__label">Language</div>
        <div class="filter-group__items">${html}</div>
      </div>`;

    document.querySelectorAll('.sidebar, .filter-drawer').forEach(container => {
      if (container.querySelector('[data-filter="language"]')) return;
      container.insertAdjacentHTML('beforeend', groupHTML);
    });
  }

  function buildPractitionerProfileFilters(allDentists) {
    const hasAnyPhoto   = allDentists.some(d => d.practitionerHasPhoto);
    const hasAnyBio     = allDentists.some(d => d.practitionerHasBio);
    const hasAnyFemale  = allDentists.some(d => d.practitionerHasFemalePractitioner);
    const hasAnyMale    = allDentists.some(d => d.practitionerHasMalePractitioner);
    if (!hasAnyPhoto && !hasAnyBio && !hasAnyFemale && !hasAnyMale) return;

    let html = '';
    if (hasAnyFemale) html += `
      <label class="filter-check">
        <input type="checkbox" class="filter-practitioner-profile" data-profile="gender-F">
        <span>Female practitioner</span>
      </label>`;
    if (hasAnyMale) html += `
      <label class="filter-check">
        <input type="checkbox" class="filter-practitioner-profile" data-profile="gender-M">
        <span>Male practitioner</span>
      </label>`;
    if (hasAnyPhoto) html += `
      <label class="filter-check">
        <input type="checkbox" class="filter-practitioner-profile" data-profile="has-photo">
        <span>Has team photos</span>
      </label>`;
    if (hasAnyBio) html += `
      <label class="filter-check">
        <input type="checkbox" class="filter-practitioner-profile" data-profile="has-bio">
        <span>Has team bios</span>
      </label>`;

    const groupHTML = `
      <div class="filter-group" data-filter="practitioner-profile">
        <div class="filter-group__label">Team</div>
        <div class="filter-group__items">${html}</div>
      </div>`;

    document.querySelectorAll('.sidebar, .filter-drawer').forEach(container => {
      if (container.querySelector('[data-filter="practitioner-profile"]')) return;
      container.insertAdjacentHTML('beforeend', groupHTML);
    });
  }

  // ===== Mobile Filter Drawer =====
  const filterBtn = document.querySelector('.mobile-filter-btn');
  const filterOverlay = document.querySelector('.filter-overlay');
  const filterDrawer = document.querySelector('.filter-drawer');
  const filterClose = document.querySelector('.filter-drawer__close');

  if (filterBtn && filterOverlay && filterDrawer) {
    filterBtn.addEventListener('click', () => {
      filterOverlay.classList.add('active');
      filterDrawer.classList.add('active');
    });

    const closeDrawer = () => {
      filterOverlay.classList.remove('active');
      filterDrawer.classList.remove('active');
    };

    filterClose?.addEventListener('click', closeDrawer);
    filterOverlay.addEventListener('click', closeDrawer);
  }

  // ===== Dentist Profile Page =====
  const REGION_FILES = {
    'Auckland': '/auckland.html',
    'Bay of Plenty': '/tauranga.html',
    'Canterbury': '/christchurch.html',
    'Gisborne': '/gisborne.html',
    'Hawke\'s Bay': '/hawkes-bay.html',
    'Manawatū-Whanganui': '/manawatu-whanganui.html',
    'Marlborough': '/marlborough.html',
    'Nelson': '/nelson-tasman.html',
    'Nelson & Tasman': '/nelson-tasman.html',
    'Northland': '/northland.html',
    'Otago': '/dunedin.html',
    'Southland': '/southland.html',
    'Taranaki': '/taranaki.html',
    'Waikato': '/hamilton.html',
    'Wellington': '/wellington.html',
    'Wairarapa': '/wairarapa.html',
    'West Coast': '/west-coast.html'
  };

  const CITY_FILES = {
    'Christchurch': { file: '/christchurch.html', label: 'Christchurch' },
    'Dunedin':      { file: '/dunedin.html',      label: 'Dunedin' },
    'Hamilton':     { file: '/hamilton.html',      label: 'Hamilton' },
    'Tauranga':     { file: '/tauranga.html',      label: 'Tauranga' },
  };
  function setBackButton(region, city) {
    const backBtn = document.querySelector('.profile-hero__back');
    if (!backBtn || !region) return;
    if (city && CITY_FILES[city]) {
      backBtn.href = CITY_FILES[city].file;
      backBtn.textContent = `← Back to ${CITY_FILES[city].label} listings`;
      return;
    }
    const fileName = REGION_FILES[region] || 'index.html';
    backBtn.href = fileName;
    const displayName = region === 'Nelson' ? 'Nelson/Tasman' : region;
    backBtn.textContent = `← Back to ${displayName} listings`;
  }

  const profileContainer = document.getElementById('profile-content');
  if (profileContainer) {
    // Show loading
    profileContainer.innerHTML = `
      <div class="no-results">
        <div class="no-results__icon">⏳</div>
        <h3>Loading profile...</h3>
      </div>
    `;
    initProfile().catch(err => {
      profileContainer.innerHTML = `<div class="no-results"><div class="no-results__icon">⚠️</div><h3>Profile error</h3><p style="font-family:monospace;font-size:.85rem;color:red;">${err.message}</p></div>`;
    });
  }

  async function initProfile() {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('id') || (window.__CLINIC_ID__ ? String(window.__CLINIC_ID__) : null);
    const slug = params.get('slug');
    const regionParam = params.get('region');
    let dentist = null;

    // Set back button immediately from URL param so it works before async fetch completes
    if (regionParam) setBackButton(regionParam);

    // Load price averages in parallel with clinic fetch
    const averagesReady = Promise.all([loadCityAverages(), loadHygienistAverages()]);

    // Try Supabase first (by id)
    if (id && typeof fetchClinicById === 'function') {
      dentist = await fetchClinicById(id);
    }

    // Fall back to static data (by slug)
    if (!dentist && slug && typeof dentists !== 'undefined') {
      dentist = dentists.find(d => d.slug === slug);
    }

    if (!dentist) {
      profileContainer.innerHTML = `
        <div class="no-results">
          <div class="no-results__icon">😕</div>
          <h3>Dentist not found</h3>
          <p>The profile you're looking for doesn't exist. <a href="/" style="color: var(--clr-teal);">Go back to listings</a>.</p>
        </div>
      `;
      return;
    }

    // Legacy dentist.html?id= links now redirect to the clean /clinic/<slug> URL
    if (/\/dentist\.html$/.test(location.pathname)) {
      location.replace(clinicUrl(dentist));
      return;
    }

    // Track the profile view in GA4 (clinic name + id + region).
    // Register dentist_name / dentist_id / dentist_region as event-scoped
    // custom dimensions in GA4 Admin to report on them.
    if (typeof gtag === 'function') {
      gtag('event', 'view_dentist', {
        dentist_id: dentist.id,
        dentist_name: dentist.name,
        dentist_region: dentist.region || '(not set)'
      });
    }

    // First-party profile-view event (read in the owner portal's Insights tab)
    if (typeof window.dcSetClinic === 'function') {
      window.dcSetClinic(dentist.id);
      window.dcTrackEvent(dentist.id, 'profile_view');
    }

    // Update hero
    const heroName = document.getElementById('profile-name');
    const heroMeta = document.getElementById('profile-meta');
    if (heroName) heroName.textContent = dentist.name;
    if (heroMeta) {
      // The hero badge shows the count of reviews we actually hold on file
      // (dentist.reviews.length), not dentist.reviewCount (Google's total
      // review count at last scrape) - that total can only be as fresh as
      // the last manual refresh, so showing it here risked looking stale or
      // wrong. dentist.reviewCount is still used for search-page sorting
      // and the Min Reviews filter, where the true Google total is the more
      // useful signal.
      const onFileCount = (dentist.reviews || []).length;
      const ratingHtml = dentist.rating
        ? `<span class="stars stars--lg">${starsHTML(dentist.rating)}</span> <strong style="color:#fff">${dentist.rating}</strong> <span>(${onFileCount} review${onFileCount === 1 ? '' : 's'})</span>`
        : '<span style="color:var(--clr-gray-300)">No rating yet</span>';
      const foundedHtml = dentist.foundedYear ? `<span class="profile-hero__meta-item">Est. ${dentist.foundedYear}</span>` : '';
      heroMeta.innerHTML = `
        <span class="profile-hero__meta-item">${ratingHtml}</span>
        <span class="profile-hero__meta-item">${dentist.address}</span>
        ${foundedHtml}
        <button type="button" data-action="submit-info" class="hero-correction">Something wrong? <span>Suggest a correction</span></button>
      `;
    }

    // Update Back button with confirmed region from loaded data
    if (dentist.region) setBackButton(dentist.region, dentist.city);

    document.title = `${dentist.name} | Dental Compare`;

    // Opening hours
    let hoursHTML = '';
    if (dentist.hours) {
      const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
      const today = days[new Date().getDay() === 0 ? 6 : new Date().getDay() - 1];
      hoursHTML = days.map(day => `
        <tr class="${day === today ? 'today' : ''}">
          <td>${day}</td>
          <td>${dentist.hours[day] || 'Closed'}</td>
        </tr>
      `).join('');
    }

    // Reviews rendered dynamically after profile HTML is set (supports sorting)

    // Services & prices: the price table first, then other services as tags
    let pricingHTML = '';
    const allPricingRows = (dentist.pricing || []).filter(p => p.price && p.price !== '—' && !isPaymentMethod(p));
    // Skip a "New patient offer" row that repeats a "$99 (new patients only)" checkup row
    const dollars = p => (p.price.match(/\$[\d,.]+/) || [])[0];
    const pricingRows = allPricingRows.filter(p => !(/^new patient offer$/i.test(p.service) && p !== getCheckupRow(dentist) &&
      allPricingRows.some(q => q !== p && /new patients only/i.test(q.price) && dollars(q) === dollars(p))));
    const paymentRows = (dentist.pricing || []).filter(p => isPaymentMethod(p));
    const serviceTags = getUnpricedServices(dentist.services, pricingRows);
    const serviceTagsHTML = serviceTags.length ? `
          <div class="service-tags">
            <h3 class="service-tags__title">${pricingRows.length ? 'Also offers <span>(ask the clinic for prices)</span>' : 'Services offered'}</h3>
            <div class="payment-pills">${serviceTags.map(tag => tag.desc
              ? `<span class="payment-pill payment-pill--described" role="button" tabindex="0" aria-expanded="false"><span class="payment-pill__name">${tag.label} <span class="payment-pill__chevron">▾</span></span><span class="payment-pill__desc">${tag.desc}</span></span>`
              : `<span class="payment-pill">${tag.label}</span>`).join('')}</div>
          </div>` : '';
    if (pricingRows.length > 0) {
      await averagesReady;
      // Only the row the comparison was worked out from gets the label
      const checkupRow = getCheckupRow(dentist);
      const hygRow = getHygienistRow(dentist);
      const checkupPrice = getCheckupPrice(dentist);
      const cmps = getPriceComparisons(checkupPrice, dentist.city, dentist.region);
      const hygPrice = getHygienistPrice(dentist);
      const hygCmps = getHygienistComparisons(hygPrice, dentist.city, dentist.region);
      const rows = pricingRows.map(p => {
        const notesHtml = p.notes ? `<div class="pricing-note">${p.notes}</div>` : '';
        const s = p.service.toLowerCase();
        const isHygienist = s.includes('hygienist') || s.includes('hygiene') ||
          (s.includes('scale') && (s.includes('polish') || s.includes('clean')));
        let cmpHtml = '';
        if (p === checkupRow) {
          if (cmps.city) cmpHtml += ` <span class="price-cmp price-cmp--${cmps.city.dir}">${cmps.city.text}</span>`;
          if (cmps.region) cmpHtml += ` <span class="price-cmp price-cmp--${cmps.region.dir}">${cmps.region.text}</span>`;
        }
        if (p === hygRow) {
          if (hygCmps.city) cmpHtml += ` <span class="price-cmp price-cmp--${hygCmps.city.dir}">${hygCmps.city.text}</span>`;
          if (hygCmps.region) cmpHtml += ` <span class="price-cmp price-cmp--${hygCmps.region.dir}">${hygCmps.region.text}</span>`;
        }
        const displayService = isHygienist ? 'Hygienist: Scale & clean' : p.service;
        const updated = p.updated ? new Date(`${p.updated}T00:00:00`).toLocaleDateString('en-NZ', { month: 'short', year: 'numeric' }) : '';
        return `<tr><td>${displayService}${notesHtml}</td><td>${p.price}${cmpHtml}</td><td class="pricing-table__date">${updated}</td></tr>`;
      }).join('');
      pricingHTML = `
        <div class="profile-section profile-section--pricing">
          <h2 class="profile-section__title">Services &amp; prices</h2>
          <p style="font-size:.875rem;color:var(--clr-gray-500);margin-bottom:1rem;">Prices are indicative and may vary. Contact the practice for an exact quote.</p>
          <div style="overflow-x: auto;">
            <table class="pricing-table">
              <thead><tr><th>Service</th><th>Price (NZD)</th><th>Last updated</th></tr></thead>
              <tbody>${rows}</tbody>
            </table>
          </div>
          ${serviceTagsHTML}
          <div class="submit-nudge">
            <span class="submit-nudge__text">Price wrong or missing?</span>
            <button type="button" data-action="submit-info" data-type="price" class="submit-nudge__btn">Suggest a correction</button>
          </div>
        </div>
      `;
    } else {
      // Empty pricing state — placeholder for when we don't have data yet
      pricingHTML = `
        <div class="profile-section profile-section--pricing">
          <h2 class="profile-section__title">Services &amp; prices</h2>
          ${serviceTagsHTML}
          <div class="pricing-empty">
            <h4 class="pricing-empty__title">No prices listed on website</h4>
            <p class="pricing-empty__text">This practice hasn't published prices on their website. Contact them directly for a quote.</p>
            ${dentist.phone ? `<a href="tel:${dentist.phone.replace(/\s/g, '')}" data-dc-ev="phone_click" class="btn btn--outline btn--sm pricing-empty__btn">📞 Call for Pricing</a>` : ''}
            ${dentist.website ? `<a href="${dentist.website}" target="_blank" data-dc-ev="website_click" class="btn btn--outline btn--sm pricing-empty__btn">🌐 Check Website</a>` : ''}
          </div>
          <div class="submit-nudge">
            <span class="submit-nudge__text">Know what they charge?</span>
            <button type="button" data-action="submit-info" data-type="price" class="submit-nudge__btn">Tell us the price</button>
          </div>
        </div>
      `;
    }

    // Collect payment pills from scraped_prices (merged with amenity data below)
    const seenPayment = new Set();
    const uniquePaymentRows = paymentRows.filter(p => {
      const key = p.service.toLowerCase().trim();
      if (seenPayment.has(key)) return false;
      seenPayment.add(key);
      return true;
    });
    const scrapedPaymentPills = uniquePaymentRows.map(p => {
      const dbDesc = p.price && p.price !== p.service ? p.price : '';
      const svcKey = p.service.toLowerCase().trim();
      const fallback = PAYMENT_DESCS[svcKey] || Object.entries(PAYMENT_DESCS).find(([k]) => svcKey.includes(k))?.[1] || '';
      const desc = dbDesc || fallback;
      if (desc) {
        return `<span class="payment-pill payment-pill--described" role="button" tabindex="0" aria-expanded="false"><span class="payment-pill__name">${p.service} <span class="payment-pill__chevron">▾</span></span><span class="payment-pill__desc">${desc}</span></span>`;
      }
      return `<span class="payment-pill">${p.service}</span>`;
    });

    // Embedded map
    const encodedAddress = encodeURIComponent(dentist.address || dentist.name + ', New Zealand');
    const mapEmbed = `
      <div class="map-embed">
        <iframe
          src="https://maps.google.com/maps?q=${encodedAddress}&t=&z=15&ie=UTF8&iwloc=&output=embed"
          width="100%"
          height="250"
          style="border:0; border-radius: 12px;"
          allowfullscreen=""
          loading="lazy"
          referrerpolicy="no-referrer-when-downgrade">
        </iframe>
      </div>
    `;

    // Google Maps directions link
    const mapLink = dentist.googleMapsUrl
      ? `<a href="${dentist.googleMapsUrl}" target="_blank" data-dc-ev="directions_click" class="btn btn--outline btn--block" style="margin-top:.5rem;">Get Directions</a>`
      : '';

    // Write a Google Review button
    const writeReviewBtn = dentist.googleMapsUrl
      ? `<a href="${dentist.googleMapsUrl}" target="_blank" rel="noopener" class="btn btn--block" style="margin-top:.5rem;background:#fff;border:1.5px solid #dadce0;color:#3c4043;display:flex;align-items:center;justify-content:center;gap:.5rem;font-weight:500;"><svg width="16" height="16" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>Write a Google Review</a>`
      : '';

    // Website button
    const websiteBtn = dentist.website
      ? `<a href="${dentist.website}" target="_blank" data-dc-ev="website_click" class="btn btn--primary btn--block">Visit Website ↗</a>`
      : '';

    // Facebook button
    const facebookBtn = dentist.facebookUrl
      ? `<a href="${dentist.facebookUrl}" target="_blank" class="btn btn--outline btn--block" style="margin-top:.5rem;">Facebook ↗</a>`
      : '';

    // Availability
    const closedBooksDate = await getClosedBooksDate(dentist.id);
    const availabilityHTML = (() => {
      const parts = [];
      if (closedBooksDate) {
        const when = closedBooksDate.toLocaleDateString('en-NZ', { month: 'long', year: 'numeric' });
        parts.push(`<div class="avail-badge avail-badge--no"><div>Not accepting new patients<div class="avail-badge__note">When we checked in ${when}. Phone to confirm.</div></div></div>`);
      }
      if (dentist.bookingUrl) {
        parts.push(`<a href="${dentist.bookingUrl}" target="_blank" rel="noopener" class="btn btn--primary btn--block">📅 Book Online</a>`);
      }
      return parts.join('');
    })();

    // Save button
    const profileIsFav = dentist.id && getFavourites().has(dentist.id);
    const saveBtn = dentist.id
      ? `<button id="profile-save-btn" class="btn btn--outline btn--block profile-save-btn${profileIsFav ? ' profile-save-btn--active' : ''}" style="margin-top:.5rem;">${profileIsFav ? '♥ Saved' : '♥ Save clinic'}</button>`
      : '';

    // Meet the Team section
    let teamHTML = '';
    if (dentist.practitioners && dentist.practitioners.length > 0) {
      const cards = dentist.practitioners.map(p => {
        const initials = p.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
        const specialtyPills = (() => {
          if (!p.specialties) return '';
          let arr = p.specialties;
          if (!Array.isArray(arr)) { try { arr = JSON.parse(arr); if (!Array.isArray(arr)) arr = [arr]; } catch(e) { arr = arr.split(','); } }
          return arr.map(s => `<span class="pill pill--sm">${String(s).trim()}</span>`).join(' ');
        })();
        const languageNote = p.languages ? `<div class="team-card__languages">🌐 ${p.languages}</div>` : '';
        const avatar = p.photo_url
          ? `<button class="team-card__photo-btn" data-src="${p.photo_url}" data-name="${p.name}" aria-label="View photo of ${p.name}"><img class="team-card__photo" src="${p.photo_url}" alt="${p.name}" loading="lazy" onerror="this.closest('.team-card__photo-btn').style.display='none';this.closest('.team-card__avatar-wrap').querySelector('.team-card__avatar').style.display='flex'"></button>`
          : '';
        const initialsEl = `<div class="team-card__avatar"${p.photo_url ? ' style="display:none"' : ''}>${initials}</div>`;
        const cardSlug = p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        return `
          <div class="team-card" id="team-card-${cardSlug}">
            <div class="team-card__avatar-wrap">${avatar}${initialsEl}</div>
            <div class="team-card__body">
              <div class="team-card__name">${p.name}</div>
              ${p.experience ? `<div class="team-card__experience"><span class="team-card__exp-label">Experience:</span> ${p.experience}</div>` : ''}
              ${p.qualifications ? `<div class="team-card__qualifications"><span class="team-card__exp-label">Qualifications:</span> ${p.qualifications}</div>` : ''}
              ${specialtyPills ? `<div class="team-card__specialties">${specialtyPills}</div>` : ''}
              ${p.bio ? `<div class="team-card__bio-wrap"><p class="team-card__bio">${p.bio}</p><button class="team-card__read-more" onclick="var w=this.previousElementSibling;var expanded=w.classList.toggle('team-card__bio--expanded');this.textContent=expanded?'Read less ▲':'Read more ▼'">Read more ▼</button></div>` : ''}
              ${languageNote}
            </div>
          </div>`;
      }).join('');
      teamHTML = `
        <div class="profile-section profile-section--team">
          <h2 class="profile-section__title">Meet the Team</h2>
          <div class="team-list">${cards}</div>
        </div>`;
    }

    // Merge scraped payment methods + amenity payment_partners into one section
    let paymentHTML = '';
    const am = dentist.amenities;
    {
      const rawPartners = am && am.payment_partners;
      const rawPlans = am && am.membership_plans;
      let amenityChips = [];
      if (rawPartners) {
        try { amenityChips = JSON.parse(rawPartners).map(s => String(s).trim()).filter(Boolean); }
        // Split on commas not inside parentheses
        catch { amenityChips = rawPartners.split(/,(?![^(]*\))/).map(s => s.trim()).filter(Boolean); }
      }
      // Filter amenity chips that are already covered by a scraped payment (containment match)
      const scrapedLabels = uniquePaymentRows.map(p => p.service.toLowerCase().trim());
      const uniqueAmenityChips = amenityChips.filter(c => {
        const cLower = c.toLowerCase().trim();
        return !scrapedLabels.some(s => cLower === s || cLower.includes(s) || s.includes(cLower));
      });
      const amenityPills = uniqueAmenityChips.map(c => {
        const svcKey = c.toLowerCase().trim();
        const fallback = PAYMENT_DESCS[svcKey] || Object.entries(PAYMENT_DESCS).find(([k]) => svcKey.includes(k))?.[1] || '';
        if (fallback) {
          return `<span class="payment-pill payment-pill--described" role="button" tabindex="0" aria-expanded="false"><span class="payment-pill__name">${c} <span class="payment-pill__chevron">▾</span></span><span class="payment-pill__desc">${fallback}</span></span>`;
        }
        return `<span class="payment-pill">${c}</span>`;
      });
      const allPills = [...scrapedPaymentPills, ...amenityPills];
      if (rawPlans && rawPlans !== 'true') {
        if (rawPlans.length <= 55) {
          allPills.push(`<span class="payment-pill">${rawPlans}</span>`);
        } else {
          const colonIdx = rawPlans.indexOf(':');
          const commaIdx = rawPlans.indexOf(',');
          const cutIdx = colonIdx > 0 && colonIdx < 30 ? colonIdx : (commaIdx > 0 && commaIdx < 30 ? commaIdx : -1);
          const pillLabel = cutIdx > 0 ? rawPlans.slice(0, cutIdx).trim() : 'Plans & Offers';
          allPills.push(`<span class="payment-pill payment-pill--described" role="button" tabindex="0" aria-expanded="false"><span class="payment-pill__name">${pillLabel} <span class="payment-pill__chevron">▾</span></span><span class="payment-pill__desc">${rawPlans}</span></span>`);
        }
      }
      if (allPills.length > 0) {
        paymentHTML = `
        <div class="profile-section profile-section--payment">
          <h2 class="profile-section__title">Payment Options</h2>
          <div class="payment-pills">${allPills.join('')}</div>
        </div>`;
      }
    }

    // Miscellaneous section from amenities
    let miscHTML = '';
    if (am) {
      const TEXT_FIELDS = [
        ['in_house_specialists', 'In-house specialists'],
        ['sedation_options', 'Sedation options'],
        ['calming_amenities', 'Comfort amenities'],
        ['parking_access', 'Parking'],
        ['special_offers', 'Special offers'],
      ];
      const BOOL_FIELDS = [
        ['wheelchair_accessible', 'Wheelchair accessible'],
        ['dental_anxiety_friendly', 'Dental anxiety friendly'],
        ['kids_family_friendly', 'Kids & family friendly'],
        ['online_booking', 'Online appointment request form'],
        ['same_day_emergency', 'Same-day emergencies'],
      ];
      const items = [];
      TEXT_FIELDS.forEach(([key, label]) => {
        if (am[key]) items.push(`<div class="misc-item"><span class="misc-item__label">${label}</span><span class="misc-item__value">${am[key]}</span></div>`);
      });
      BOOL_FIELDS.forEach(([key, label]) => {
        if (am[key] === true) {
          const noteText = am[key + '_note'];
          const link = key === 'online_booking' ? am.online_booking_link : null;
          const rowLabel = key === 'online_booking' && noteText ? 'Online calendar booking' : label;
          let value;
          if (link) {
            value = `<a href="${esc(link)}" target="_blank" rel="noopener">${noteText ? esc(noteText) : 'Book now'} &#8599;</a>`;
          } else if (noteText) {
            value = esc(noteText);
          } else {
            value = '✓ Yes';
          }
          const cls = value === '✓ Yes' ? ' misc-item__value--yes' : '';
          items.push(`<div class="misc-item"><span class="misc-item__label">${rowLabel}</span><span class="misc-item__value${cls}">${value}</span></div>`);
        } else if (am[key] === false) {
          items.push(`<div class="misc-item"><span class="misc-item__label">${key === 'online_booking' ? 'Online booking' : label}</span><span class="misc-item__value misc-item__value--no">✗ No</span></div>`);
        }
      });
      if (items.length > 0) {
        miscHTML = `
        <div class="profile-section profile-section--misc">
          <h2 class="profile-section__title">Miscellaneous</h2>
          <div class="misc-list">${items.join('')}</div>
        </div>`;
      }
    }

    // Compute review sets before building HTML so heading count is always correct
    const allReviews = dentist.reviews || [];
    const curatedReviews = allReviews.filter(r => r.curated);
    const curatedAvg = curatedReviews.length
      ? (curatedReviews.reduce((s, r) => s + (r.rating || 0), 0) / curatedReviews.length).toFixed(1)
      : null;
    const allAvg = allReviews.length
      ? (allReviews.reduce((s, r) => s + (r.rating || 0), 0) / allReviews.length).toFixed(1)
      : null;
    const _initReviewHeading = curatedReviews.length ? `Reviews (${curatedReviews.length})` : (allReviews.length ? `Reviews (${allReviews.length})` : 'Reviews');
    profileContainer.innerHTML = `
      <div class="profile-main">
        ${dentist.description ? `
        <div class="profile-section profile-section--about">
          <h2 class="profile-section__title">About</h2>
          <div class="profile-desc">${dentist.description}</div>
        </div>` : ''}

        ${(dentist.galleryPhotos && dentist.galleryPhotos.length) ? `
        <div class="profile-section profile-section--clinic-gallery">
          <h2 class="profile-section__title">Photos</h2>
          <div class="clinic-photo-grid">
            ${dentist.galleryPhotos.map((url, i) => `
              <button type="button" class="clinic-photo-grid__item" data-src="${url}" data-name="${dentist.name} photo ${i + 1}">
                <img src="${url}" alt="${dentist.name} photo ${i + 1}" loading="lazy">
              </button>`).join('')}
          </div>
        </div>` : dentist.clinicPhotoUrl ? `
        <div class="profile-section profile-section--clinic-photo">
          <img src="${dentist.clinicPhotoUrl}" alt="${dentist.name}" class="profile-clinic-photo" loading="lazy" onerror="this.closest('.profile-section--clinic-photo').style.display='none'">
        </div>` : ''}

        ${pricingHTML}

        ${paymentHTML}

        ${hoursHTML ? `
        <div class="profile-section profile-section--hours">
          <h2 class="profile-section__title">Opening Hours</h2>
          <div class="hours-table-wrap"><table class="hours-table">${hoursHTML}</table></div>
          <div class="submit-nudge">
            <span class="submit-nudge__text">Hours wrong?</span>
            <button type="button" data-action="submit-info" data-type="hours" class="submit-nudge__btn">Suggest a correction</button>
          </div>
        </div>` : ''}

        ${teamHTML}

        ${miscHTML}

        <div class="profile-section profile-section--reviews">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:.5rem;margin-bottom:1rem;">
            <h2 id="reviews-heading" class="profile-section__title" style="margin-bottom:0;">${_initReviewHeading}</h2>
            <div style="display:flex;align-items:center;gap:.75rem;flex-wrap:wrap;">
              ${(dentist.reviews || []).length > 1 ? `
              <div style="display:flex;align-items:center;gap:.4rem;">
                <div style="display:flex;gap:2px;background:var(--clr-gray-100);border-radius:6px;padding:2px;flex-shrink:0;" role="group" aria-label="Review filter">
                  <button id="review-tab-curated" style="font-size:.8rem;padding:.25rem .65rem;border-radius:4px;border:none;cursor:pointer;background:var(--clr-navy);color:#fff;font-weight:500;">Curated</button>
                  <button id="review-tab-all" style="font-size:.8rem;padding:.25rem .65rem;border-radius:4px;border:none;cursor:pointer;background:transparent;color:var(--clr-gray-500);">All reviews</button>
                </div>
                <button id="curated-info-btn" aria-label="What are curated reviews?" style="width:1.2rem;height:1.2rem;border-radius:50%;border:1.5px solid var(--clr-gray-300);background:transparent;color:var(--clr-gray-400);font-size:.7rem;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;line-height:1;">ℹ</button>
              </div>
              <input id="review-search" type="search" placeholder="Search reviews…" style="font-size:.8rem;border:1px solid var(--clr-gray-200);border-radius:6px;padding:.3rem .6rem;color:var(--clr-gray-600);width:160px;">
              <select id="review-sort" style="font-size:.8rem;border:1px solid var(--clr-gray-200);border-radius:6px;padding:.3rem .6rem;color:var(--clr-gray-600);background:#fff;cursor:pointer;">
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="highest">Highest rated</option>
                <option value="lowest">Lowest rated</option>
              </select>` : ''}
              ${dentist.googleMapsUrl ? `<a href="${dentist.googleMapsUrl}" target="_blank" rel="noopener" style="font-size:.8rem;color:#4285F4;text-decoration:none;font-weight:500;">★ Write a Google Review →</a>` : ''}
            </div>
          </div>
          <div id="curated-info-box" style="display:none;background:var(--clr-sky-50,#f0f7ff);border:1px solid var(--clr-sky-200,#bfdbfe);border-radius:8px;padding:.75rem 1rem;margin-bottom:.75rem;font-size:.82rem;color:var(--clr-gray-600);line-height:1.55;">
            <strong style="display:block;margin-bottom:.35rem;color:var(--clr-navy);">What are curated reviews?</strong>
            Curated reviews are a filtered selection of Google reviews designed to give a clearer picture of the genuine patient experience. We automatically remove:
            <ul style="margin:.4rem 0 0 1.1rem;padding:0;">
              <li>Reviews with no written text</li>
              <li>Very short reviews under 20 characters</li>
              <li>Duplicate reviews from the same person</li>
              <li>Identical reviews posted across multiple clinics</li>
            </ul>
            <span style="display:block;margin-top:.4rem;">Individual reviews may also be manually removed if they appear suspicious or off-topic. Switch to <em>All reviews</em> to see everything on file.</span>
          </div>
          <p id="curated-rating-note" style="font-size:.8rem;color:var(--clr-gray-400);margin-bottom:var(--sp-4);display:none;"></p>
          <div id="review-list-container"></div>
        </div>
      </div>

      <aside>
        <div class="contact-box">
          <h3 class="contact-box__title">Contact</h3>
          ${dentist.phone ? `
          <div class="contact-item">
            <div class="contact-item__icon">📞</div>
            <div class="contact-item__content">
              <a href="tel:${dentist.phone.replace(/\\s/g, '')}" data-dc-ev="phone_click" style="font-weight:600;color:var(--clr-navy);text-decoration:none;">${dentist.phone}</a>
              <div style="font-size:.75rem;color:var(--clr-gray-400)">Phone</div>
            </div>
          </div>` : ''}
          ${dentist.email ? `
          <div class="contact-item">
            <div class="contact-item__icon">✉️</div>
            <div class="contact-item__content">
              <a href="mailto:${dentist.email}" style="font-weight:600;color:var(--clr-navy);text-decoration:none;">${dentist.email}</a>
              <div style="font-size:.75rem;color:var(--clr-gray-400)">Email</div>
            </div>
          </div>` : ''}
          <div class="contact-item">
            <div class="contact-item__content">
              <div data-field="address" style="font-weight:600;color:var(--clr-navy)">${dentist.address}</div>
              <div style="font-size:.75rem;color:var(--clr-gray-400)">Address</div>
            </div>
          </div>
          ${availabilityHTML}
          ${websiteBtn}
          ${facebookBtn}
          ${saveBtn}
          ${mapEmbed}
          ${mapLink}
          ${writeReviewBtn}
          <button type="button" data-action="submit-info" class="correction-link">Something wrong? <span>Suggest a correction</span></button>
        </div>

        <div class="claim-nudge">
          <div class="claim-nudge__question">Are you the owner?</div>
          <a href="claim.html?id=${dentist.id || ''}&name=${encodeURIComponent(dentist.name)}" class="claim-nudge__link">Claim this listing →</a>
          <div class="claim-nudge__sub">Update your hours, pricing, services and availability.</div>
        </div>
      </aside>
    `;

    // Populate sticky mobile action bar in footer
    const stickyActions = document.getElementById('sticky-actions');
    if (stickyActions) {
      stickyActions.innerHTML = [
        dentist.phone ? `<a href="tel:${dentist.phone.replace(/\s/g, '')}" data-dc-ev="phone_click" class="sticky-actions__btn sticky-actions__btn--call">📞 Call</a>` : '',
        dentist.website ? `<a href="${dentist.website}" target="_blank" data-dc-ev="website_click" class="sticky-actions__btn sticky-actions__btn--website">🌐 Visit Website</a>` : '',
        dentist.googleMapsUrl ? `<a href="${dentist.googleMapsUrl}" target="_blank" data-dc-ev="directions_click" class="sticky-actions__btn sticky-actions__btn--directions">Directions</a>` : '',
        dentist.id ? `<button id="sticky-save-btn" class="sticky-actions__btn sticky-actions__btn--save${profileIsFav ? ' sticky-actions__btn--save--active' : ''}">${profileIsFav ? '♥ Saved' : '♥ Save'}</button>` : '',
      ].filter(Boolean).join('');
    }

    // Wire up save buttons
    if (dentist.id) {
      function syncSaveBtns() {
        const isFav = getFavourites().has(dentist.id);
        const b1 = document.getElementById('profile-save-btn');
        const b2 = document.getElementById('sticky-save-btn');
        if (b1) { b1.textContent = isFav ? '♥ Saved' : '♥ Save clinic'; b1.classList.toggle('profile-save-btn--active', isFav); }
        if (b2) { b2.textContent = isFav ? '♥ Saved' : '♥ Save'; b2.classList.toggle('sticky-actions__btn--save--active', isFav); }
      }
      function onProfileSaveClick() {
        const favs = getFavourites();
        if (favs.has(dentist.id)) favs.delete(dentist.id); else favs.add(dentist.id);
        saveFavourites(favs);
        syncSaveBtns();
      }
      const b1 = document.getElementById('profile-save-btn');
      const b2 = document.getElementById('sticky-save-btn');
      if (b1) b1.addEventListener('click', onProfileSaveClick);
      if (b2) b2.addEventListener('click', onProfileSaveClick);
    }

    // Payment pill expand/collapse
    document.querySelectorAll('.payment-pill--described').forEach(pill => {
      pill.addEventListener('click', () => {
        const open = pill.classList.toggle('payment-pill--open');
        pill.setAttribute('aria-expanded', open);
      });
      pill.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pill.click(); } });
    });

    // Reviews — dynamic render with sort + curated/all toggle
    let reviewMode = 'curated';
    function parseRelDate(s) {
      if (!s) return 0;
      const m = s.match(/(\d+|a|an)\s+(day|week|month|year)/i);
      if (!m) return 0;
      const n = (m[1] === 'a' || m[1] === 'an') ? 1 : parseInt(m[1]);
      const mult = { day: 1, week: 7, month: 30, year: 365 }[m[2].toLowerCase()] || 1;
      return -(n * mult);
    }
    // Build practitioner name patterns for review → team card linking
    const _nicknames = {
      'andrew': ['andy'], 'william': ['will', 'bill'], 'robert': ['rob', 'bob'],
      'michael': ['mike', 'mick'], 'james': ['jim'], 'david': ['dave'],
      'christopher': ['chris'], 'nicholas': ['nick'], 'jonathan': ['jon', 'jono'],
      'thomas': ['tom'], 'stephen': ['steve'], 'steven': ['steve'],
      'timothy': ['tim'], 'benjamin': ['ben'], 'philip': ['phil'], 'phillip': ['phil'],
      'peter': ['pete'], 'richard': ['rick'], 'gregory': ['greg'],
      'alexander': ['alex'], 'edward': ['ed', 'eddie', 'ted'], 'anthony': ['tony'],
      'joseph': ['joe'], 'charles': ['charlie'], 'daniel': ['dan', 'danny'],
      'katherine': ['kate', 'kathy'], 'catherine': ['kate', 'kathy', 'cathy'],
      'elizabeth': ['liz', 'beth', 'lizzie'], 'margaret': ['maggie', 'meg'],
      'patricia': ['pat', 'trish'], 'jacqueline': ['jackie', 'jacqui'],
      'victoria': ['vicky'], 'deborah': ['deb', 'debbie'], 'debra': ['deb', 'debbie'],
      'samantha': ['sam'], 'jennifer': ['jen', 'jenny'], 'joanna': ['jo'], 'joanne': ['jo'],
      'stephanie': ['steph'], 'rebecca': ['becca', 'becky'], 'susan': ['sue'],
      'alexandra': ['alex'], 'natalie': ['nat'], 'josephine': ['jo', 'josie'],
      'barbara': ['barb'], 'dorothy': ['dot'], 'rosemary': ['rosie'],
      'genevieve': ['gen'], 'amanda': ['mandy'],
    };
    const _practPatterns = [];
    const _firstNameCount = {};
    const _nicknameCount = {};
    (dentist.practitioners || []).forEach(p => {
      const noDr = p.name.replace(/^Dr\.?\s+/i, '');
      const fn = noDr.split(' ')[0].toLowerCase();
      _firstNameCount[fn] = (_firstNameCount[fn] || 0) + 1;
      for (const nick of (_nicknames[fn] || [])) {
        _nicknameCount[nick] = (_nicknameCount[nick] || 0) + 1;
      }
    });
    (dentist.practitioners || []).forEach(p => {
      const slug = p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const cardId = `team-card-${slug}`;
      const add = str => {
        const esc = str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        _practPatterns.push({ pat: new RegExp('\\b' + esc + '\\b', 'i'), cardId, displayName: p.name });
      };
      add(p.name);
      const noDr = p.name.replace(/^Dr\.?\s+/i, '');
      if (noDr !== p.name) {
        add(noDr);
        const parts = noDr.split(' ');
        if (parts.length >= 2) { add('Dr ' + parts[parts.length - 1]); add('Dr. ' + parts[parts.length - 1]); }
      }
      const firstName = noDr.split(' ')[0];
      if (firstName && _firstNameCount[firstName.toLowerCase()] === 1) add(firstName);
      // Add nickname variants (e.g. Andrew → Andy Parton, and Andy if unique)
      const lastName = noDr.split(' ').slice(1).join(' ');
      for (const nick of (_nicknames[firstName.toLowerCase()] || [])) {
        if (lastName) add(nick + ' ' + lastName);
        if (_nicknameCount[nick] === 1) add(nick);
      }
    });
    _practPatterns.sort((a, b) => b.pat.source.length - a.pat.source.length);
    function findMentions(text) {
      const t = text || '';
      const found = [], seen = new Set();
      for (const { pat, cardId, displayName } of _practPatterns) {
        if (!seen.has(cardId) && pat.test(t)) { found.push({ cardId, displayName }); seen.add(cardId); }
      }
      return found;
    }

    let practitionerFilter = null;
    function renderReviews(order, query) {
      const container = document.getElementById('review-list-container');
      if (!container) return;
      const activeSet = reviewMode === 'curated' ? curatedReviews : allReviews;
      if (!activeSet.length) {
        container.innerHTML = `<p style="color:var(--clr-gray-400);font-size:.9rem;">No reviews yet. Be the first to leave one!</p>`;
        return;
      }
      const q = (query || '').trim().toLowerCase();
      const textFiltered = q
        ? activeSet.filter(r => (r.text || '').toLowerCase().includes(q) || (r.name || '').toLowerCase().includes(q))
        : activeSet;
      const filtered = practitionerFilter
        ? textFiltered.filter(r => findMentions(r.text).some(m => m.cardId === practitionerFilter))
        : textFiltered;
      if (!filtered.length) {
        const noMsg = practitionerFilter && !q ? 'No reviews mention this team member.' : q ? `No reviews match "${q}".` : 'No reviews yet.';
        container.innerHTML = `<p style="color:var(--clr-gray-400);font-size:.9rem;">${noMsg}</p>`;
        return;
      }
      const sorted = [...filtered].sort((a, b) => {
        if (order === 'highest') return (b.rating || 0) - (a.rating || 0);
        if (order === 'lowest')  return (a.rating || 0) - (b.rating || 0);
        if (order === 'oldest')  return parseRelDate(a.date) - parseRelDate(b.date);
        return parseRelDate(b.date) - parseRelDate(a.date); // newest
      });
      const cards = sorted.map(r => {
        const initials = r.name.split(' ').map(w => w[0]).join('');
        const mentions = findMentions(r.text);
        const mentionHTML = mentions.length
          ? `<div class="review-card__mentions">${mentions.map(m => `<a href="#${m.cardId}" class="review-card__mention">👤 ${m.displayName}</a>`).join('')}</div>`
          : '';
        const replyHTML = r.reply
          ? `<div class="review-card__reply">
              <div class="review-card__reply-label">Response from the owner</div>
              <p class="review-card__reply-text">${esc(r.reply)}</p>
            </div>`
          : '';
        return `
          <div class="review-card">
            <div class="review-card__header">
              <div class="review-card__avatar">${initials}</div>
              <div class="review-card__info">
                <div class="review-card__name">${r.name}</div>
                <div class="review-card__date">${r.date}</div>
              </div>
              <div class="stars" style="margin-left:auto">${starsHTML(r.rating)}</div>
            </div>
            <p class="review-card__text">${r.text}</p>
            ${mentionHTML}
            ${replyHTML}
            ${r.id ? `<button type="button" class="review-card__report" data-review-id="${r.id}" data-review-author="${esc(r.name)}">Report this review</button>` : ''}
          </div>`;
      }).join('');
      const practPattern = practitionerFilter ? _practPatterns.find(pp => pp.cardId === practitionerFilter) : null;
      const practBanner = practPattern
        ? `<div class="review-filter-banner">Showing reviews mentioning <strong>${practPattern.displayName}</strong><button class="review-filter-clear">✕ Clear</button></div>`
        : '';
      const filterNote = q && textFiltered.length < activeSet.length
        ? `<p style="font-size:.8rem;color:var(--clr-sky);margin-bottom:var(--sp-4);">Showing ${filtered.length} of ${activeSet.length} reviews matching "${q}"</p>`
        : '';
      const showingNote = dentist.reviewCount > allReviews.length
        ? `<p style="font-size:.8rem;color:var(--clr-gray-400);margin-top:var(--sp-4);">Showing ${allReviews.length} of ${dentist.reviewCount} reviews.${dentist.googleMapsUrl ? ` <a href="${dentist.googleMapsUrl}" target="_blank" rel="noopener" style="color:#4285F4;text-decoration:none;">See all on Google →</a>` : ''}</p>`
        : '';
      container.innerHTML = `${practBanner}${filterNote}<div class="review-list">${cards}</div>${showingNote}`;
    }
    const curatedInfoBtn = document.getElementById('curated-info-btn');
    const curatedInfoBox = document.getElementById('curated-info-box');
    if (curatedInfoBtn && curatedInfoBox) {
      curatedInfoBtn.addEventListener('click', () => {
        const open = curatedInfoBox.style.display !== 'none';
        curatedInfoBox.style.display = open ? 'none' : 'block';
        curatedInfoBtn.style.background = open ? 'transparent' : 'var(--clr-sky-50,#f0f7ff)';
        curatedInfoBtn.style.borderColor = open ? 'var(--clr-gray-300)' : 'var(--clr-sky-200,#bfdbfe)';
        curatedInfoBtn.style.color = open ? 'var(--clr-gray-400)' : 'var(--clr-navy)';
      });
    }
    const ratingNote = document.getElementById('curated-rating-note');
    if (ratingNote && curatedAvg) {
      ratingNote.innerHTML = `Curated average: <strong style="color:var(--clr-navy)">${curatedAvg} ★</strong> based on ${curatedReviews.length} verified reviews`;
      ratingNote.style.display = '';
    }
    renderReviews('newest', '');
    const reviewSortEl = document.getElementById('review-sort');
    const reviewSearchEl = document.getElementById('review-search');
    const tabCurated = document.getElementById('review-tab-curated');
    const tabAll = document.getElementById('review-tab-all');
    function refreshReviews() {
      renderReviews(reviewSortEl ? reviewSortEl.value : 'newest', reviewSearchEl ? reviewSearchEl.value : '');
    }
    function setReviewTab(mode) {
      reviewMode = mode;
      if (tabCurated) {
        tabCurated.style.background = mode === 'curated' ? 'var(--clr-navy)' : 'transparent';
        tabCurated.style.color = mode === 'curated' ? '#fff' : 'var(--clr-gray-500)';
        tabCurated.style.fontWeight = mode === 'curated' ? '500' : 'normal';
      }
      if (tabAll) {
        tabAll.style.background = mode === 'all' ? 'var(--clr-navy)' : 'transparent';
        tabAll.style.color = mode === 'all' ? '#fff' : 'var(--clr-gray-500)';
        tabAll.style.fontWeight = mode === 'all' ? '500' : 'normal';
      }
      const ratingNote = document.getElementById('curated-rating-note');
      if (ratingNote) {
        if (mode === 'curated' && curatedAvg) {
          ratingNote.innerHTML = `Curated average: <strong style="color:var(--clr-navy)">${curatedAvg} ★</strong> based on ${curatedReviews.length} verified reviews`;
          ratingNote.style.display = '';
        } else if (mode === 'all' && allAvg) {
          ratingNote.innerHTML = `All reviews average: <strong style="color:var(--clr-navy)">${allAvg} ★</strong> based on ${allReviews.length} reviews`;
          ratingNote.style.display = '';
        } else {
          ratingNote.style.display = 'none';
        }
      }
      const heading = document.getElementById('reviews-heading');
      if (heading) {
        const count = mode === 'curated' ? curatedReviews.length : allReviews.length;
        heading.textContent = count ? `Reviews (${count})` : 'Reviews';
      }
      practitionerFilter = null;
      if (reviewSearchEl) reviewSearchEl.value = '';
      refreshReviews();
    }
    if (tabCurated) tabCurated.addEventListener('click', () => setReviewTab('curated'));
    if (tabAll) tabAll.addEventListener('click', () => setReviewTab('all'));
    if (reviewSortEl) reviewSortEl.addEventListener('change', refreshReviews);
    if (reviewSearchEl) {
      reviewSearchEl.addEventListener('input', refreshReviews);
      reviewSearchEl.addEventListener('search', refreshReviews); // fires when × is clicked
      reviewSearchEl.addEventListener('keyup', refreshReviews);  // fallback for any missed input events
    }
    setReviewTab('curated');

    // Photo lightbox
    function ensurePhotoLightbox() {
      let lb = document.getElementById('photo-lightbox');
      if (!lb) {
        lb = document.createElement('div');
        lb.id = 'photo-lightbox';
        lb.innerHTML = '<div class="photo-lightbox__backdrop"></div><figure class="photo-lightbox__frame"><img class="photo-lightbox__img" alt=""><figcaption class="photo-lightbox__caption"></figcaption></figure>';
        document.body.appendChild(lb);
        lb.querySelector('.photo-lightbox__backdrop').addEventListener('click', () => lb.classList.remove('photo-lightbox--open'));
        document.addEventListener('keydown', e => { if (e.key === 'Escape') lb.classList.remove('photo-lightbox--open'); });
      }
      return lb;
    }

    const clinicPhotoGrid = document.querySelector('.clinic-photo-grid');
    if (clinicPhotoGrid) {
      clinicPhotoGrid.addEventListener('click', e => {
        const btn = e.target.closest('.clinic-photo-grid__item');
        if (!btn) return;
        const lb = ensurePhotoLightbox();
        lb.querySelector('.photo-lightbox__img').src = btn.dataset.src;
        lb.querySelector('.photo-lightbox__img').alt = btn.dataset.name;
        lb.querySelector('.photo-lightbox__caption').textContent = btn.dataset.name;
        lb.classList.add('photo-lightbox--open');
      });
    }

    // Photo lightbox
    const teamList = document.querySelector('.team-list');
    if (teamList) {
      ensurePhotoLightbox();
      teamList.addEventListener('click', e => {
        const btn = e.target.closest('.team-card__photo-btn');
        if (!btn) return;
        const lb = document.getElementById('photo-lightbox');
        lb.querySelector('.photo-lightbox__img').src = btn.dataset.src;
        lb.querySelector('.photo-lightbox__img').alt = btn.dataset.name;
        lb.querySelector('.photo-lightbox__caption').textContent = btn.dataset.name;
        lb.classList.add('photo-lightbox--open');
      });

      // Hide "Read more" buttons where the bio text isn't actually clipped
      requestAnimationFrame(() => {
        teamList.querySelectorAll('.team-card__bio').forEach(bio => {
          if (bio.scrollHeight <= bio.clientHeight) {
            const btn = bio.nextElementSibling;
            if (btn && btn.classList.contains('team-card__read-more')) btn.style.display = 'none';
          }
        });
      });

      // Inject "Show relevant reviews" button on team cards that are mentioned in reviews
      teamList.querySelectorAll('.team-card').forEach(card => {
        const cnt = allReviews.filter(r => findMentions(r.text).some(m => m.cardId === card.id)).length;
        if (cnt > 0) {
          const btn = document.createElement('button');
          btn.className = 'team-card__reviews-btn';
          btn.dataset.cardId = card.id;
          btn.textContent = `Show ${cnt} relevant review${cnt !== 1 ? 's' : ''}`;
          card.querySelector('.team-card__body').appendChild(btn);
        }
      });
      teamList.addEventListener('click', e => {
        const btn = e.target.closest('.team-card__reviews-btn');
        if (!btn) return;
        practitionerFilter = btn.dataset.cardId;
        reviewMode = 'all';
        if (tabCurated) { tabCurated.style.background = 'transparent'; tabCurated.style.color = 'var(--clr-gray-500)'; tabCurated.style.fontWeight = 'normal'; }
        if (tabAll) { tabAll.style.background = 'var(--clr-navy)'; tabAll.style.color = '#fff'; tabAll.style.fontWeight = '500'; }
        const ratingNote = document.getElementById('curated-rating-note');
        if (ratingNote) ratingNote.style.display = 'none';
        if (reviewSortEl) reviewSortEl.value = 'newest';
        if (reviewSearchEl) reviewSearchEl.value = '';
        renderReviews('newest', '');
        document.getElementById('reviews-heading')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      const reviewContainer = document.getElementById('review-list-container');
      if (reviewContainer) {
        reviewContainer.addEventListener('click', e => {
          if (e.target.closest('.review-filter-clear')) {
            practitionerFilter = null;
            refreshReviews();
          }
        });
      }
    }
  }

  // ===== Smart Search =====
  const heroSearchBtn = document.getElementById('hero-search-btn');
  const locationInput = document.getElementById('location-input');
  const serviceSelect = document.getElementById('service-select');
  const locationDropdown = document.getElementById('location-dropdown');

  const CITY_ALIASES = {
    'Auckland':         [-36.84891, 174.76523],
    'Wellington':       [-41.28210, 174.77595],
    'Christchurch':     [-43.52990, 172.63155],
    'Hamilton':         [-37.78081, 175.25240],
    'Tauranga':         [-37.68590, 176.16751],
    'Dunedin':          [-45.87411, 170.50366],
    'Palmerston North': [-40.35608, 175.61125],
    'Whangarei':        [-35.72753, 174.31942],
    'Whangārei':        [-35.72753, 174.31942],
    'Napier':           [-39.49021, 176.91784],
    'Hastings':         [-39.64060, 176.84080],
    'Nelson':           [-41.27000, 173.28400],
    'New Plymouth':     [-39.07174, 174.05808],
    'Invercargill':     [-46.41329, 168.35372],
    'Rotorua':          [-38.13607, 176.25254],
    'Gisborne':         [-38.66236, 178.01743],
    'Whanganui':        [-39.93249, 175.05193],
    'Blenheim':         [-41.51203, 173.95140],
    'Queenstown':       [-45.03219, 168.66100],
    'Lower Hutt':       [-41.21149, 174.90801],
    'Upper Hutt':       [-41.12492, 175.07047],
    'Porirua':          [-41.13542, 174.83981],
    'Timaru':           [-44.39303, 171.25098],
    'Ashburton':        [-43.90244, 171.75033],
    'Kerikeri':         [-35.22699, 173.94789],
    'Dargaville':       [-35.94121, 173.86857],
    'Warkworth':        [-36.39767, 174.66585],
    'Pukekohe':         [-37.20064, 174.90369],
    'Manukau':          [-36.99294, 174.87992],
    'Paraparaumu':      [-40.91446, 175.00620],
    'Kapiti':           [-40.91446, 175.00620],
    'Levin':            [-40.62200, 175.27500],
    'Masterton':        [-40.95213, 175.65790],
    'Carterton':        [-41.02430, 175.52595],
    'Oamaru':           [-45.09768, 170.96952],
    'Alexandra':        [-45.25508, 169.39218],
    'Wanaka':           [-44.69417, 169.13646],
    'Wānaka':           [-44.69417, 169.13646],
    'Cromwell':         [-45.03713, 169.19700],
    'Gore':             [-46.09700, 168.94600],
    'Winton':           [-46.14144, 168.32399],
    'Thames':           [-37.13798, 175.54180],
    'Taupo':            [-38.68662, 176.06948],
    'Taupō':            [-38.68662, 176.06948],
    'Tokoroa':          [-38.21687, 175.87054],
    'Whakatane':        [-37.95192, 176.99460],
    'Whakatāne':        [-37.95192, 176.99460],
    'Stratford':        [-39.33969, 174.28409],
    'Eltham':           [-39.42822, 174.30483],
    'Dannevirke':       [-40.20739, 176.09824],
    'Feilding':         [-40.22628, 175.56444],
    'Rangiora':         [-43.30317, 172.59615],
    'Rolleston':        [-43.59665, 172.38500],
    'Woodend':          [-43.30740, 172.67059],
    'Kaitaia':          [-35.11400, 173.26600],
    'Kaitāia':          [-35.11400, 173.26600],
    'Paihia':           [-35.28124, 174.09209],
    'Paeroa':           [-37.38047, 175.67043],
    'Greymouth':        [-42.45527, 171.20610],
    'Westport':         [-41.75418, 171.60357],
    'Picton':           [-41.29356, 174.00020],
    'Richmond':         [-41.33810, 173.18723],
  };

  function levenshtein(a, b) {
    const m = a.length, n = b.length;
    const dp = [];
    for (let i = 0; i <= m; i++) { dp[i] = new Array(n + 1); dp[i][0] = i; }
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++)
      for (let j = 1; j <= n; j++)
        dp[i][j] = a[i-1] === b[j-1] ? dp[i-1][j-1] : 1 + Math.min(dp[i-1][j], dp[i][j-1], dp[i-1][j-1]);
    return dp[m][n];
  }

  function esc(s) {
    return (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function getLocationSuggestions(q) {
    const lower = q.toLowerCase().trim();
    if (!lower || lower.length < 2) return [];
    const results = [], seen = new Set();

    // 1. City aliases — prefix or word-contains
    for (const [name, [lat, lng]] of Object.entries(CITY_ALIASES)) {
      const nl = name.toLowerCase();
      if (nl.startsWith(lower) || nl.includes(lower)) {
        if (!seen.has(nl)) { seen.add(nl); results.push({ name, lat, lng }); }
      }
    }

    // 2. SUBURB_COORDS — prefix or contains
    const coords = typeof SUBURB_COORDS !== 'undefined' ? SUBURB_COORDS : {};
    for (const [name, [lat, lng]] of Object.entries(coords)) {
      if (name === 'suburb_town') continue;
      const nl = name.toLowerCase();
      if (seen.has(nl)) continue;
      if (nl.startsWith(lower) || nl.includes(lower)) {
        seen.add(nl); results.push({ name, lat, lng });
      }
      if (results.length >= 20) break;
    }

    // 3. Fuzzy typo fallback (≥4 chars typed, fewer than 3 hits so far)
    if (results.length < 3 && lower.length >= 4) {
      for (const [name, [lat, lng]] of Object.entries(coords)) {
        if (name === 'suburb_town') continue;
        const nl = name.toLowerCase();
        if (seen.has(nl)) continue;
        for (const word of nl.split(/[\s,()]+/)) {
          if (word.length < 3) continue;
          if (levenshtein(lower, word) <= Math.max(1, Math.floor(lower.length * 0.3))) {
            seen.add(nl); results.push({ name, lat, lng }); break;
          }
        }
        if (results.length >= 8) break;
      }
    }

    return results.slice(0, 8);
  }

  async function fetchClinicSuggestions(q) {
    if (!q || q.length < 2) return [];
    const hdrs = { 'apikey': SUPABASE_ANON_KEY, 'Authorization': `Bearer ${SUPABASE_ANON_KEY}` };
    const base = `${SUPABASE_URL}/rest/v1/dental_clinics`;
    try {
      const res = await fetch(`${base}?name=ilike.*${encodeURIComponent(q)}*&business_status=eq.OPERATIONAL&select=id,name,city,suburb_town,region&order=total_ratings.desc.nullslast&limit=5`, { headers: hdrs });
      const results = res.ok ? await res.json() : [];
      if (results.length > 0) return results;
      const words = q.split(/\s+/).filter(w => w.length >= 4);
      if (!words.length) return [];
      const seen = new Set(), all = [];
      for (const word of words) {
        const wr = await fetch(`${base}?name=ilike.*${encodeURIComponent(word)}*&business_status=eq.OPERATIONAL&select=id,name,city,suburb_town,region&order=total_ratings.desc.nullslast&limit=4`, { headers: hdrs });
        if (wr.ok) for (const c of await wr.json()) if (!seen.has(c.id)) { seen.add(c.id); all.push(c); }
      }
      return all.slice(0, 5);
    } catch { return []; }
  }

  let selectedLocation = null;
  let locSuggestTimer;
  let lastClinicMatches = { q: '', clinics: [] };

  function goToClinic(c) {
    window.location.href = `dentist.html?id=${c.id}&region=${encodeURIComponent(c.region || '')}`;
  }

  function hideLocationDropdown() {
    if (locationDropdown) locationDropdown.hidden = true;
  }

  async function showLocationDropdown(q) {
    if (!locationDropdown) return;
    const [locs, clinics] = await Promise.all([
      Promise.resolve(getLocationSuggestions(q)),
      fetchClinicSuggestions(q)
    ]);
    lastClinicMatches = { q, clinics };
    if (!locs.length && !clinics.length) { hideLocationDropdown(); return; }

    const pinIcon = `<svg class="location-dropdown__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"/><circle cx="12" cy="9" r="2.5"/></svg>`;
    const bldIcon = `<svg class="location-dropdown__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`;

    let html = '';
    if (locs.length) {
      html += '<div class="location-dropdown__group"><div class="location-dropdown__group-header">Locations</div>';
      for (const loc of locs)
        html += `<div class="location-dropdown__item" data-type="loc" data-name="${esc(loc.name)}" data-lat="${loc.lat}" data-lng="${loc.lng}">${pinIcon}<span>${esc(loc.name)}</span></div>`;
      html += '</div>';
    }
    if (clinics.length) {
      html += '<div class="location-dropdown__group"><div class="location-dropdown__group-header">Clinics</div>';
      for (const c of clinics) {
        const sub = c.suburb_town ? `${c.suburb_town}, ${c.city}` : c.city;
        html += `<div class="location-dropdown__item" data-type="clinic" data-id="${c.id}" data-region="${esc(c.region)}">${bldIcon}<div class="location-dropdown__info"><span class="location-dropdown__name">${esc(c.name)}</span><span class="location-dropdown__sub">${esc(sub)}</span></div></div>`;
      }
      html += '</div>';
    }

    locationDropdown.innerHTML = html;
    locationDropdown.hidden = false;

    locationDropdown.querySelectorAll('.location-dropdown__item').forEach(el => {
      el.addEventListener('mousedown', e => {
        e.preventDefault();
        if (el.dataset.type === 'clinic') {
          goToClinic({ id: el.dataset.id, region: el.dataset.region });
        } else {
          selectLocation(el.dataset.name, parseFloat(el.dataset.lat), parseFloat(el.dataset.lng));
        }
      });
    });
  }

  function selectLocation(name, lat, lng) {
    selectedLocation = { name, lat, lng };
    if (locationInput) locationInput.value = name;
    hideLocationDropdown();
    if (serviceSelect) serviceSelect.focus();
  }

  // ===== Homepage: Near Me Toggle + Search =====
  const nearMeBtn = document.getElementById('near-me-btn');
  const nearMeStatus = document.getElementById('near-me-status');
  const locationModalOverlay = document.getElementById('location-modal-overlay');
  const locationModalAllow = document.getElementById('location-modal-allow');
  const locationModalDeny = document.getElementById('location-modal-deny');

  let savedLat = null, savedLng = null;

  function setLocationActive(lat, lng) {
    savedLat = lat; savedLng = lng;
    if (nearMeBtn) nearMeBtn.classList.add('hero-nearby__btn--active');
    if (nearMeStatus) nearMeStatus.textContent = '';
  }

  function clearLocation() {
    savedLat = null; savedLng = null;
    if (nearMeBtn) nearMeBtn.classList.remove('hero-nearby__btn--active');
    if (nearMeStatus) nearMeStatus.textContent = '';
  }

  function requestLocation() {
    if (!navigator.geolocation) {
      nearMeStatus.textContent = 'Geolocation not supported by your browser.';
      return;
    }
    nearMeStatus.textContent = 'Getting your location...';
    navigator.geolocation.getCurrentPosition(
      pos => {
        setLocationActive(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        nearMeStatus.textContent = 'Location access denied. Please allow location in your browser.';
      }
    );
  }

  // Location input — show dropdown as user types
  if (locationInput) {
    locationInput.addEventListener('input', () => {
      clearTimeout(locSuggestTimer);
      selectedLocation = null;
      const q = locationInput.value.trim();
      if (q.length < 2) { hideLocationDropdown(); return; }
      locSuggestTimer = setTimeout(() => showLocationDropdown(q), 200);
    });
    locationInput.addEventListener('blur', () => setTimeout(hideLocationDropdown, 200));
    locationInput.addEventListener('focus', () => {
      const q = locationInput.value.trim();
      if (q.length >= 2 && !selectedLocation) showLocationDropdown(q);
    });
    locationInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') doSearch();
      if (e.key === 'Escape') hideLocationDropdown();
    });
  }

  if (serviceSelect) {
    serviceSelect.addEventListener('keydown', e => { if (e.key === 'Enter') doSearch(); });
  }

  async function doSearch() {
    const svc = serviceSelect ? serviceSelect.value : '';
    const qParam = svc ? `&q=${encodeURIComponent(svc)}` : '';

    // GPS location takes priority
    if (savedLat !== null) {
      window.location.href = `nearby.html?lat=${savedLat}&lng=${savedLng}${qParam}`;
      return;
    }

    // Location selected from dropdown
    if (selectedLocation) {
      window.location.href = `nearby.html?lat=${selectedLocation.lat}&lng=${selectedLocation.lng}${qParam}`;
      return;
    }

    // Typed text but nothing picked from the list: use the best match.
    // A location match wins (keeps the old behaviour for place names); else a
    // single clinic match goes straight to that clinic; several clinic
    // matches keep the list open so the user can choose.
    const typed = locationInput ? locationInput.value.trim() : '';
    if (typed.length >= 2) {
      const locs = getLocationSuggestions(typed);
      const exact = locs.find(l => l.name.toLowerCase() === typed.toLowerCase());
      const clinics = lastClinicMatches.q === typed ? lastClinicMatches.clinics : await fetchClinicSuggestions(typed);
      const exactClinic = clinics.find(c => c.name.toLowerCase() === typed.toLowerCase());
      if (exact || (locs.length && !clinics.length)) {
        const l = exact || locs[0];
        window.location.href = `nearby.html?lat=${l.lat}&lng=${l.lng}${qParam}`;
        return;
      }
      if (exactClinic || clinics.length === 1) { goToClinic(exactClinic || clinics[0]); return; }
      if (clinics.length || locs.length) {
        await showLocationDropdown(typed);
        if (nearMeStatus) {
          nearMeStatus.textContent = 'Choose a location or clinic from the list.';
          setTimeout(() => { if (nearMeStatus) nearMeStatus.textContent = ''; }, 3000);
        }
        return;
      }
    }

    // No location set, nudge the input
    if (locationInput) {
      locationInput.classList.add('smart-search__input--nudge');
      locationInput.focus();
      setTimeout(() => locationInput.classList.remove('smart-search__input--nudge'), 600);
    }
    nearMeStatus.textContent = 'Enter a location or clinic name, or use your location below.';
    setTimeout(() => { if (nearMeStatus) nearMeStatus.textContent = ''; }, 3000);
  }

  // "Use my location" → show modal (if location not yet granted) or clear it (if already on)
  if (nearMeBtn) {
    nearMeBtn.addEventListener('click', () => {
      if (savedLat !== null) {
        clearLocation();
        return;
      }
      if (locationModalOverlay) {
        locationModalOverlay.style.display = 'flex';
      } else {
        requestLocation();
      }
    });
  }

  if (heroSearchBtn) heroSearchBtn.addEventListener('click', doSearch);

  document.querySelectorAll('.search-hint').forEach(chip => {
    chip.addEventListener('click', () => {
      const svc = serviceSelect ? serviceSelect.value : '';
      const qParam = svc ? `&q=${encodeURIComponent(svc)}` : '';
      window.location.href = `nearby.html?lat=${chip.dataset.lat}&lng=${chip.dataset.lng}${qParam}`;
    });
  });

  if (locationModalOverlay) {
    locationModalAllow.addEventListener('click', () => {
      locationModalOverlay.style.display = 'none';
      requestLocation();
    });
    locationModalDeny.addEventListener('click', () => {
      locationModalOverlay.style.display = 'none';
    });
    locationModalOverlay.addEventListener('click', (e) => {
      if (e.target === locationModalOverlay) locationModalOverlay.style.display = 'none';
    });
  }

  // ===== Homepage: Dynamic Region Counts =====
  const locationCards = document.querySelectorAll('.location-card[data-region]');
  if (locationCards.length > 0) {
    fetchAllClinics().then(clinics => {
      if (!Array.isArray(clinics) || clinics.length === 0) return;

      // Update hero stat with live clinic count
      const heroStatEl = document.querySelector('.hero-stat__number');
      if (heroStatEl) {
        heroStatEl.textContent = clinics.length.toLocaleString();
      }

      const counts = {};
      const regionCityCounts = {};
      clinics.forEach(c => {
        if (c.region) counts[c.region] = (counts[c.region] || 0) + 1;
        if (c.region && c.city) {
          if (!regionCityCounts[c.region]) regionCityCounts[c.region] = {};
          regionCityCounts[c.region][c.city] = (regionCityCounts[c.region][c.city] || 0) + 1;
        }
      });

      // Largest city per region (by clinic count) — the headline city shown
      // in "whole region" tooltips, e.g. Whangārei for Northland.
      const regionLargestCity = {};
      Object.entries(regionCityCounts).forEach(([region, cityCounts]) => {
        regionLargestCity[region] = Object.entries(cityCounts).sort((a, b) => b[1] - a[1])[0][0];
      });

      // Per-region suburb frequency, excluding the largest city's own
      // suburbs — used to sample genuinely outer towns. Without excluding
      // the main city, low-clinic-count inner suburbs of that same city
      // would wrongly show up as "outer" towns.
      const regionOuterSuburbCounts = {};
      clinics.forEach(c => {
        if (!c.region || !c.suburb_town) return;
        if (c.city === regionLargestCity[c.region]) return;
        if (!regionOuterSuburbCounts[c.region]) regionOuterSuburbCounts[c.region] = {};
        regionOuterSuburbCounts[c.region][c.suburb_town] = (regionOuterSuburbCounts[c.region][c.suburb_town] || 0) + 1;
      });

      const TOWN_SAMPLE_SIZE = 10;

      locationCards.forEach(card => {
        const dbRegion = card.getAttribute('data-region');
        const suburbFilterKey = card.getAttribute('data-suburb-filter');
        const cardName = card.querySelector('.location-card__name')?.textContent || dbRegion;
        let total;
        if (suburbFilterKey && SUBURB_FILTERS[suburbFilterKey]) {
          const allowed = SUBURB_FILTERS[suburbFilterKey];
          total = clinics.filter(c => c.region === dbRegion && allowed.has(c.suburb_town)).length;

          // Hover tooltip listing the towns this card covers
          const towns = TOOLTIP_TOWN_OVERRIDES[suburbFilterKey] || [...allowed].sort();
          card.title = `Includes ${towns.join(', ')}`;
        } else {
          total = counts[dbRegion] || 0;

          if (TOOLTIP_TOWN_OVERRIDES[dbRegion]) {
            card.title = `Includes ${TOOLTIP_TOWN_OVERRIDES[dbRegion].join(', ')}`;
          } else {
            // Hover tooltip for whole-region cards: lead with the largest
            // city, then sample the least-common remaining suburbs (a proxy
            // for outer/satellite towns) so it's clear the card covers the
            // full region, not just the main city.
            const largestCity = regionLargestCity[dbRegion];
            if (largestCity) {
              const outerCounts = regionOuterSuburbCounts[dbRegion] || {};
              const allOuterTowns = Object.keys(outerCounts);
              const sample = Object.entries(outerCounts)
                .sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))
                .slice(0, TOWN_SAMPLE_SIZE)
                .map(([town]) => town)
                .sort();
              const more = allOuterTowns.length > sample.length ? ' and more' : '';
              const list = sample.length > 0 ? `${largestCity}, ${sample.join(', ')}` : largestCity;
              card.title = `Includes ${list}${more}`;
            }
          }
        }
        if (total > 0) {
          const countEl = card.querySelector('.location-card__count');
          if (countEl) countEl.textContent = `${total} clinics`;
        }
      });
    });
  }

})();
