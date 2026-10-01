#!/usr/bin/env python3
"""Import halı sahas from Overture Maps Places (CDLA-Permissive-2.0) into `pitches`.

Dry run (default) prints counts per province and writes a CSV to review:
  python3 scripts/import_pitches.py --province Malatya
  python3 scripts/import_pitches.py                      # all 81 provinces
Write (service key — never ship it in the app):
  SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… python3 scripts/import_pitches.py --province Malatya --write

Needs: pip install duckdb. Reads Overture's public S3 release directly (no download step).
Rows land as status `unverified` via public.import_pitch_batch (supabase/migrations/0017).
"""
import argparse, csv, json, math, os, re, sys, urllib.request
from pathlib import Path

import duckdb

RELEASE = os.environ.get('OVERTURE_RELEASE', '2026-09-23.1')
S3 = f's3://overturemaps-us-west-2/release/{RELEASE}'
ROOT = Path(__file__).resolve().parent.parent

# Same 81 names (and spelling) the app stores — read from the app so there is one list.
_src = (ROOT / 'apps/mobile/src/lib/cities.ts').read_text()
CITIES = re.findall(r"'([^']+)'", _src.split('CITIES = [', 1)[1].split('] as const', 1)[0])
assert len(CITIES) == 81 and CITIES[0] == 'Adana' and CITIES[-1] == 'Zonguldak', CITIES[:3]

FOLD = str.maketrans('İIıŞşĞğÜüÖöÇçÂâÎîÛû', 'iiissgguuooccaaiiuu')
def fold(s: str) -> str:
    return (s or '').translate(FOLD).lower().strip()

PROVINCE_BY_FOLD = {fold(c): c for c in CITIES}

# "halı saha" in all the ways people write it, plus other unambiguous football words.
PITCH_NAME = re.compile(r'hal[ıi]\s*saha|sentetik\s*saha|futbol\s*saha|futsal|mini\s*saha', re.I)
# Broad venue words: only count when Overture also says it is a football field.
VENUE_NAME = re.compile(r'arena|spor\s*kompleks|spor\s*tesis', re.I)
FOOTBALL_TAXONOMY = {'soccer_field', 'soccer_club'}
# "halı" also means carpet: drop shops, cleaners, furniture; drop stadiums, halls and other sports.
NOT_A_PITCH = re.compile(
    r'y[ıi]kama|koltuk|ma[gğ]aza|mobilya|kilim|perde|dokuma|hal[ıi]\s*(ve|&)|stadyum|stadium|telekom arena'
    r'|spor salonu|yüzme|havuz|düğün|fitness|gym|eskrim|tenis|basketbol|voleybol|yürüyüş|atletizm|binicilik|golf|pilates'
    # Stadiums/stands and school or university grounds are not bookable halı sahas.
    r'|\bstad[ıi]\b|tribün|lisesi|okulu|ortaokul|ilkokul|üniversite',
    re.I)


def connect():
    con = duckdb.connect()
    con.execute("INSTALL httpfs; LOAD httpfs; INSTALL spatial; LOAD spatial; SET s3_region='us-west-2';")
    return con


def load_provinces(con, only):
    """Province polygons stay inside DuckDB (table prov); Python only maps names to our CITIES."""
    con.execute(f"""
        create temp table region as
        select names.primary as raw_name, geometry as geom
        from read_parquet('{S3}/theme=divisions/type=division_area/*', hive_partitioning=1)
        where country = 'TR' and subtype = 'region'
    """)
    mapping = {}
    for (raw,) in con.execute('select distinct raw_name from region').fetchall():
        city = PROVINCE_BY_FOLD.get(re.sub(r'\s+(ili|province)$', '', fold(raw)))
        if city and (not only or city in only):
            mapping[raw] = city
    missing = (set(only) if only else set(CITIES)) - set(mapping.values())
    if missing:
        print('warning: no boundary for', sorted(missing), file=sys.stderr)
    con.execute('create temp table region_city(raw_name varchar, city varchar)')
    if mapping:
        con.executemany('insert into region_city values (?, ?)', list(mapping.items()))
    con.execute('create temp table prov as select rc.city, r.geom from region r join region_city rc using (raw_name)')
    return len(mapping)


def candidates(con):
    return con.execute(f"""
        select p.id, p.names.primary as name, p.taxonomy.primary as cat, p.phones[1] as phone,
               p.confidence, p.addresses[1].locality as district, p.addresses[1].freeform as address,
               st_y(p.geometry) as lat, st_x(p.geometry) as lng, prov.city
        from read_parquet('{S3}/theme=places/type=place/*', hive_partitioning=1) p
        join prov on st_contains(prov.geom, p.geometry)
        where p.bbox.xmin between 25.6 and 45.0 and p.bbox.ymin between 35.8 and 42.2
          and p.names.primary is not null
          and (p.taxonomy.primary in ('soccer_field', 'soccer_club', 'stadium_arena', 'sport_or_fitness_facility', 'gym', 'sports_and_recreation_venue')
               or regexp_matches(lower(p.names.primary), 'hal[ıi] ?saha|sentetik saha|futbol saha'))
    """).fetchall()


def phone_e164(raw):
    d = re.sub(r'\D', '', raw or '')
    if d.startswith('90') and len(d) == 12: return '+' + d
    if d.startswith('0') and len(d) == 11: return '+9' + d
    if len(d) == 10 and d[0] in '2345': return '+90' + d
    return None


def meters(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * 6371000 * math.asin(math.sqrt(h))


def classify(rows):
    kept = []
    for id_, name, cat, phone, conf, district, address, lat, lng, city in rows:
        if NOT_A_PITCH.search(name or ''):
            continue
        by_name = bool(PITCH_NAME.search(name))
        football_cat = cat in FOOTBALL_TAXONOMY
        if not (by_name or football_cat):
            continue
        if not by_name and VENUE_NAME.search(name) and not football_cat:
            continue
        kept.append({
            'source': 'overture', 'source_ref': id_, 'name': name.strip(), 'city': city,
            'district': district, 'address': address, 'lat': round(lat, 6), 'lng': round(lng, 6),
            'phone': phone_e164(phone), 'indoor': bool(re.search(r'kapal[ıi]', name, re.I)),
            # Name says halı saha → trust more than a bare category match.
            'confidence': round(min(1.0, (conf or 0) + (0.2 if by_name else 0)), 2),
        })
    # Same place listed twice (≤ 150 m, same folded name): keep the more confident one.
    kept.sort(key=lambda r: -r['confidence'])
    out = []
    for r in kept:
        if not any(fold(o['name']) == fold(r['name']) and meters((o['lat'], o['lng']), (r['lat'], r['lng'])) < 150 for o in out):
            out.append(r)
    return out


def write(rows):
    url, key = os.environ.get('SUPABASE_URL'), os.environ.get('SUPABASE_SERVICE_ROLE_KEY')
    if not url or not key:
        sys.exit('--write needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY')
    totals = {'inserted': 0, 'updated': 0, 'skipped': 0}
    for i in range(0, len(rows), 300):
        req = urllib.request.Request(
            f'{url}/rest/v1/rpc/import_pitch_batch', method='POST',
            data=json.dumps({'p_rows': rows[i:i + 300]}).encode(),
            # Legacy service_role keys are JWTs and also go in Authorization; new sb_secret_ keys only in apikey.
            headers={'apikey': key, 'Content-Type': 'application/json',
                     **({} if key.startswith('sb_secret_') else {'Authorization': f'Bearer {key}'})})
        res = json.load(urllib.request.urlopen(req))
        for k in totals: totals[k] += res[k]
    return totals


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--province', action='append', help='limit to these provinces (repeatable)')
    ap.add_argument('--write', action='store_true', help='upsert into Supabase (default: dry run)')
    ap.add_argument('--out', default='/tmp/pitches_import.csv')
    args = ap.parse_args()

    con = connect()
    if not load_provinces(con, args.province):
        sys.exit('no provinces matched')
    rows = classify(candidates(con))

    with open(args.out, 'w', newline='') as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()) if rows else ['name'])
        w.writeheader(); w.writerows(rows)

    by_city = {}
    for r in rows:
        c = by_city.setdefault(r['city'], [0, 0]); c[0] += 1; c[1] += bool(r['phone'])
    print(f'{"province":<16} pitches  with phone')
    for city, (n, p) in sorted(by_city.items()):
        print(f'{city:<16} {n:>7}  {p:>10}')
    print(f'{"total":<16} {len(rows):>7}  {sum(bool(r["phone"]) for r in rows):>10}   → {args.out}')

    if args.write:
        print('import:', write(rows))


if __name__ == '__main__':
    main()
