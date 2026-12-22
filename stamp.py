#!/usr/bin/env python3
"""Stamp the shared stylesheet and script with a version, so browsers never show a new page with an old look.

Run this from the repo folder after changing anything in assets/:   python3 stamp.py
It rewrites every page's links to  /assets/portal.css?v=<fingerprint>  and  /assets/portal.js?v=<fingerprint>  (and portal-photos).
The fingerprint changes whenever the file's contents change, which makes browsers fetch the new copy.
"""
import hashlib
import pathlib
import re

root = pathlib.Path(__file__).resolve().parent
changed = []
for asset in sorted((root / 'assets').glob('portal*.*')):
    stamp = hashlib.sha1(asset.read_bytes()).hexdigest()[:10]
    pattern = re.compile(r'(/assets/' + re.escape(asset.name) + r')(\?v=[0-9a-f]+)?(?=")')
    for page in sorted(root.rglob('*.html')):
        text = page.read_text(encoding='utf-8')
        new = pattern.sub(lambda m: m.group(1) + '?v=' + stamp, text)
        if new != text:
            page.write_text(new, encoding='utf-8')
            changed.append(str(page.relative_to(root)) + ' -> ' + asset.name + '?v=' + stamp)
print('\n'.join(changed) if changed else 'Every page already points at the current files.')
