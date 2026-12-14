"""One-off: convert every JPG/PNG in Supabase storage to WebP and repoint the
database at the new files.

- Originals are left in storage, so nothing breaks while this runs and a
  rollback is just pointing the URLs back (see the mapping file it writes).
- A file is only swapped if the WebP is smaller.
- Longest side is capped: 1600px for gallery photos, 800px for logos and
  practitioner headshots.

Needs SUPABASE_SERVICE_KEY_NEW in ~/.dentalcompare/supabase.env (never commit it).

    python3 scripts/convert_photos_to_webp.py --dry-run   # report only
    python3 scripts/convert_photos_to_webp.py             # convert + update DB
"""
import argparse, datetime, io, json, os, sys, urllib.parse, urllib.request
from PIL import Image, ImageOps

PROJECT = "ydcminsdkiccbngkbvpg"
SUPA = f"https://{PROJECT}.supabase.co"
PUBLIC = f"{SUPA}/storage/v1/object/public/"
BUCKETS = ["clinic-photos", "practitioner-photos"]
CONVERT_EXT = {"jpg", "jpeg", "png"}
QUALITY = 82
# table -> url columns (found by scanning every text column for storage URLs)
URL_COLUMNS = {
    "dental_clinics": ["photo_url", "clinic_photo_url"],
    "clinic_practitioners": ["photo_url"],
    "dentists": ["photo_url"],
    "clinic_photos": ["url"],
}


def load_key():
    env = {}
    for line in open(os.path.expanduser("~/.dentalcompare/supabase.env")):
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            k, v = line.split("=", 1)
            env[k] = v.strip().strip('"')
    return env["SUPABASE_SERVICE_KEY_NEW"]


KEY = load_key()
H = {"apikey": KEY, "Authorization": "Bearer " + KEY}


def req(url, data=None, method=None, headers=None):
    r = urllib.request.Request(url, data=data, method=method, headers={**H, **(headers or {})})
    return urllib.request.urlopen(r, timeout=60)


def list_objects(bucket, prefix=""):
    out, offset = [], 0
    while True:
        body = json.dumps({"prefix": prefix, "limit": 1000, "offset": offset}).encode()
        rows = json.load(req(f"{SUPA}/storage/v1/object/list/{bucket}", body, "POST",
                             {"Content-Type": "application/json"}))
        for o in rows:
            if o.get("id") is None:  # folder
                out += list_objects(bucket, f"{prefix}{o['name']}/")
            else:
                out.append(f"{prefix}{o['name']}")
        if len(rows) < 1000:
            return out
        offset += 1000


def max_dim(bucket, path):
    if bucket == "clinic-photos" and "/gallery/" in f"/{path}":
        return 1600
    return 800


def to_webp(raw, limit):
    im = Image.open(io.BytesIO(raw))
    im = ImageOps.exif_transpose(im)
    if im.mode not in ("RGB", "RGBA"):
        im = im.convert("RGBA" if "A" in im.getbands() or im.mode == "P" else "RGB")
    im.thumbnail((limit, limit), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, "WEBP", quality=QUALITY, method=6)
    return buf.getvalue()


def quote(path):
    return urllib.parse.quote(path, safe="/")


def get_rows(table, col):
    rows, start = [], 0
    while True:
        r = req(f"{SUPA}/rest/v1/{table}?select=id,{col}&{col}=like.*storage/v1/object*",
                headers={"Range": f"{start}-{start + 999}"})
        batch = json.load(r)
        rows += batch
        if len(batch) < 1000:
            return rows
        start += 1000


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    mapping, before, after, skipped, failed = {}, 0, 0, 0, []
    for bucket in BUCKETS:
        for path in list_objects(bucket):
            ext = path.rsplit(".", 1)[-1].lower() if "." in path else ""
            if ext not in CONVERT_EXT:
                continue
            try:
                raw = req(PUBLIC + bucket + "/" + quote(path)).read()
                webp = to_webp(raw, max_dim(bucket, path))
            except Exception as e:
                failed.append((bucket, path, str(e)))
                continue
            if len(webp) >= len(raw):
                skipped += 1
                continue
            new_path = path.rsplit(".", 1)[0] + ".webp"
            if not args.dry_run:
                try:
                    req(f"{SUPA}/storage/v1/object/{bucket}/{quote(new_path)}", webp, "POST",
                        {"Content-Type": "image/webp", "x-upsert": "true",
                         "Cache-Control": "max-age=31536000"})
                except Exception as e:
                    failed.append((bucket, path, "upload: " + str(e)))
                    continue
            before += len(raw)
            after += len(webp)
            for p in {path, quote(path)}:
                mapping[f"{PUBLIC}{bucket}/{p}"] = f"{PUBLIC}{bucket}/{quote(new_path)}"
            print(f"{bucket}/{path}: {len(raw) // 1024} KB -> {len(webp) // 1024} KB", flush=True)

    files = len({v for v in mapping.values()})
    print(f"\n{files} files: {before / 1e6:.1f} MB -> {after / 1e6:.1f} MB "
          f"({100 - 100 * after / max(before, 1):.0f}% smaller). "
          f"{skipped} skipped (WebP not smaller), {len(failed)} failed.")
    for f in failed:
        print("FAILED", *f)

    # Repoint database URLs. Longest keys first so encoded/plain variants can't clash.
    keys = sorted(mapping, key=len, reverse=True)
    updates = 0
    for table, cols in URL_COLUMNS.items():
        for col in cols:
            for row in get_rows(table, col):
                old = row[col]
                new = old
                for k in keys:
                    if k in new:
                        new = new.replace(k, mapping[k])
                if new != old:
                    updates += 1
                    if not args.dry_run:
                        req(f"{SUPA}/rest/v1/{table}?id=eq.{row['id']}",
                            json.dumps({col: new}).encode(), "PATCH",
                            {"Content-Type": "application/json", "Prefer": "return=minimal"})
    print(f"{updates} database values {'would be ' if args.dry_run else ''}updated.")

    if not args.dry_run:
        out = os.path.expanduser(
            f"~/.dentalcompare/backups/webp-migration-{datetime.date.today()}.json")
        json.dump(mapping, open(out, "w"), indent=1)
        print("Old -> new URL mapping (for rollback and static pages):", out)


if __name__ == "__main__":
    sys.exit(main())
