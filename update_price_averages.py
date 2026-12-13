"""Rebuild docs/assets/data/price-averages.json and hygienist-averages.json.

Uses the same rules as docs/assets/js/app.js (getCheckupRow / getHygienistRow:
the first matching price row for each open clinic), so a clinic is compared
with the same kind of price the site shows for it.
Run from the project folder: python update_price_averages.py
"""
import json, os, re, requests, urllib3
from dotenv import load_dotenv
urllib3.disable_warnings(); load_dotenv('.env')
BASE = os.environ['SUPABASE_URL'] + '/rest/v1/'
KEY = os.environ.get('SUPABASE_SERVICE_KEY') or os.environ['SUPABASE_SERVICE_ROLE_KEY']
HEAD = {'apikey': KEY, 'Authorization': 'Bearer ' + KEY}

def fetch(path):
    rows = []
    while True:
        r = requests.get(f'{BASE}{path}&order=id&limit=1000&offset={len(rows)}', headers=HEAD, verify=False, timeout=60)
        r.raise_for_status()
        rows += r.json()
        if len(r.json()) < 1000: return rows

CHECKUP = ('checkup', 'check-up', 'exam', 'consult', 'assessment', 'new patient', 'initial', 'comprehensive', 'oral health')
def is_checkup(s): return any(k in s for k in CHECKUP)
def is_hygienist(s): return 'hygienist' in s or 'hygiene' in s or ('scale' in s and ('polish' in s or 'clean' in s))

clinics = {c['id']: c for c in fetch('dental_clinics?select=id,name,city,region&business_status=eq.OPERATIONAL')}
pricing = {}
for r in fetch('scraped_prices?select=id,clinic_id,treatment,price_label'):
    if r['treatment'] == 'Scrape error' or r['price_label'] == 'Website could not be fetched': continue
    pricing.setdefault(r['clinic_id'], []).append(r)

def build(rule, low, high, filename):
    groups = {'cities': {}, 'regions': {}}
    skipped = []
    for cid, c in clinics.items():
        row = next((r for r in pricing.get(cid, []) if rule((r['treatment'] or '').lower())), None)
        m = row and re.search(r'\$(\d+)', (row['price_label'] or '').replace(',', ''))
        if not m: continue
        price = int(m[1])
        if not low <= price <= high:   # free checks, "$20 off", braces and packages; same limits as _cmpEntry in app.js
            skipped.append((c['name'], row['treatment'], row['price_label'])); continue
        for key, place in (('cities', c['city']), ('regions', c['region'])):
            place = (place or '').strip()
            if place and place != 'NA': groups[key].setdefault(place, []).append(price)
    out = {k: {p: {'avg': round(sum(v) / len(v), 1), 'clinics': len(v)} for p, v in sorted(g.items())} for k, g in groups.items()}
    with open('docs/assets/data/' + filename, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(out, f, indent=2, ensure_ascii=False); f.write('\n')
    print(f"\n{filename}: {sum(x['clinics'] for x in out['regions'].values())} clinics")
    for p, v in out['regions'].items(): print(f"  ${v['avg']:>6}  {v['clinics']:>3}  {p}")
    print('  left out of the average:', skipped)

build(is_checkup, 35, 400, 'price-averages.json')
build(is_hygienist, 35, 400, 'hygienist-averages.json')
