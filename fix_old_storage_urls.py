"""
One-off (2026-12-11): image links in the live database still pointed at the
old Supabase project's storage (ankyjpgcocsvvtyyymys) after the September
move to the Sydney project. Every file already exists in the new project's
storage, so this only swaps the hostname in the stored URLs.

Writes a backup of every affected row to supabase/backups/ first.
Run: python fix_old_storage_urls.py            (dry run)
     python fix_old_storage_urls.py --live
"""
import os, sys, json, requests, urllib3
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
urllib3.disable_warnings()
from dotenv import load_dotenv
load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), '.env'))

U = os.environ['SUPABASE_URL']; K = os.environ['SUPABASE_SERVICE_KEY']
H = {'apikey': K, 'Authorization': 'Bearer ' + K, 'Content-Type': 'application/json'}
OLD, NEW = 'ankyjpgcocsvvtyyymys', 'ydcminsdkiccbngkbvpg'
COLUMNS = [('dentists', 'photo_url'), ('clinic_practitioners', 'photo_url'),
           ('clinic_photos', 'url'), ('dental_clinics', 'photo_url'),
           ('dental_clinics', 'clinic_photo_url')]
LIVE = '--live' in sys.argv

def fetch(table, col):
    rows, off = [], 0
    while True:
        r = requests.get(f"{U}/rest/v1/{table}?select=id,{col}&{col}=ilike.*{OLD}*&order=id&offset={off}&limit=1000",
                         headers=H, verify=False)
        r.raise_for_status(); batch = r.json(); rows += batch; off += 1000
        if len(batch) < 1000: return rows

todo = []
for t, c in COLUMNS:
    rows = fetch(t, c)
    print(f"{t}.{c}: {len(rows)} rows")
    todo += [(t, c, r['id'], r[c]) for r in rows]
print(f"Total: {len(todo)}")

if not LIVE:
    print("Dry run. Re-run with --live to update."); sys.exit()

stamp = datetime.now().strftime('%Y%m%d_%H%M%S')
backup = f"supabase/backups/old_storage_urls_{stamp}.json"
json.dump([{'table': t, 'column': c, 'id': i, 'old_value': v} for t, c, i, v in todo], open(backup, 'w'), indent=1)
print(f"Backup written: {backup}")

s = requests.Session(); s.verify = False; s.headers.update(H)
def upd(item):
    t, c, i, v = item
    r = s.patch(f"{U}/rest/v1/{t}?id=eq.{i}", json={c: v.replace(OLD, NEW)})
    return r.status_code
codes = list(ThreadPoolExecutor(8).map(upd, todo))
from collections import Counter
print("Update results:", Counter(codes))
left = sum(len(fetch(t, c)) for t, c in COLUMNS)
print(f"Rows still pointing at old storage: {left}")
