"""Download fresh Roblox headshots for every staff member on the site.

Roblox's own image links stop working after 30 days, so the site uses copies in
avatars/<username>.png instead. The GitHub Action runs this every day.
Staff are found from data-roblox="Username" on the <img> tags in index.html.
"""
import json, pathlib, re, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'avatars'


def request(url, payload=None):
    data = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(url, data=data, headers={'Content-Type': 'application/json', 'User-Agent': 'WGAR-website'})
    with urllib.request.urlopen(req, timeout=30) as response:
        return response.read()


def usernames(html):
    return sorted(set(re.findall(r'data-roblox="([^"]+)"', html)), key=str.lower)


def known_ids(html):
    """Members whose Roblox user ID is written on the page (data-userid)."""
    return {n.lower(): int(i) for n, i in re.findall(r'data-roblox="([^"]+)" data-userid="(\d+)"', html)}


def main():
    html = (ROOT / 'index.html').read_text(encoding='utf-8')
    names = usernames(html)
    OUT.mkdir(exist_ok=True)
    ids = known_ids(html)
    lookup = [n for n in names if n.lower() not in ids]
    if lookup:
        found = json.loads(request('https://users.roblox.com/v1/usernames/users', {'usernames': lookup, 'excludeBannedUsers': False}))['data']
        ids.update({u['requestedUsername'].lower(): u['id'] for u in found})
    missing = [n for n in names if n.lower() not in ids]
    if missing:
        print('Not found on Roblox (check the spelling):', ', '.join(missing))
    if not ids:
        return
    query = ','.join(str(i) for i in ids.values())
    thumbs = json.loads(request(f'https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds={query}&size=150x150&format=Png&isCircular=false'))['data']
    url_for = {t['targetId']: t.get('imageUrl') for t in thumbs if t.get('state') == 'Completed'}
    for name, uid in ids.items():
        url = url_for.get(uid)
        if not url:
            print('No picture ready yet for', name)
            continue
        (OUT / f'{name}.png').write_bytes(request(url))
        print('Updated', name)


if __name__ == '__main__':
    main()
