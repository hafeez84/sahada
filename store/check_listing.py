"""Checks the store listing fields in listing-tr.md against App Store / Play limits."""
import re, sys

text = open(__file__.replace('check_listing.py', 'listing-tr.md'), encoding='utf-8').read()
row = lambda label: re.search(rf'\| {re.escape(label)} \| (.+?) \|\n', text).group(1)
quote = lambda heading: re.search(r'\n> (.+)\n', text.split(heading, 1)[1]).group(1).strip()
desc = '\n'.join(l[2:] if l.startswith('> ') else '' for l in text.split('**Description (4000):**', 1)[1].split('## Google Play')[0].splitlines())
checks = {
    'App Store name': (row('Name (30)'), 30),
    'App Store subtitle': (row('Subtitle (30)'), 30),
    'App Store keywords': (row('Keywords (100)'), 100),
    'App Store promotional text': (quote('**Promotional text (170)**'), 170),
    'Description (both stores)': (desc.strip(), 4000),
    'Play app name': (row('App name (30)'), 30),
    'Play short description': (row('Short description (80)'), 80),
}
bad = False
# Apple counts the keyword field in bytes (UTF-8): ı, ş, ğ, ç, ö, ü take 2 each.
BYTES = {'App Store keywords'}
for name, (value, limit) in checks.items():
    size = len(value.encode()) if name in BYTES else len(value)
    ok = size <= limit
    bad |= not ok
    print(f"{name:28} {size:5}/{limit}{' bytes' if name in BYTES else ''} {'ok' if ok else 'TOO LONG'}")
sys.exit(1 if bad else 0)
