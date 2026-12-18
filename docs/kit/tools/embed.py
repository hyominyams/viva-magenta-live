#!/usr/bin/env python3
"""Put live web pages onto the slides of any .pptx, using the Live Slide content add-in.

Each chosen slide gets a frame (full slide by default) that opens the page in PowerPoint.
Where the add-in is not installed, PowerPoint shows a picture instead: a screenshot of the
page (--capture, with a Chrome or Edge you already have), your own image (--image), or a
plain dark card. Everything already on the slide stays underneath.

Python 3.8+, standard library only. Works on decks made in PowerPoint, Keynote (export to
.pptx), Google Slides (download as .pptx), python-pptx, pptxgenjs ...

  python embed.py talk.pptx talk-live.pptx --manifest manifest.xml --url 1=https://... --url 3=https://...
  python embed.py talk.pptx talk-live.pptx --manifest manifest.xml --urls urls.txt --capture

  urls.txt: line N is the page for slide N; leave a line empty (or '-') for a normal slide.
  --box 50,0,50,100   put the frame in the right half (left,top,width,height in % of the slide)
"""
import argparse
import json
import os
import re
import shutil
import struct
import subprocess
import sys
import tempfile
import uuid
import zipfile
import zlib
from xml.etree import ElementTree as ET
from xml.sax.saxutils import quoteattr

NS_WE = 'http://schemas.microsoft.com/office/webextensions/webextension/2010/11'
NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
NS_PKG = 'http://schemas.openxmlformats.org/package/2006/relationships'
REL_WE = 'http://schemas.microsoft.com/office/2011/relationships/webextension'
REL_IMG = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/image'


def read_manifest(path):
    root = ET.parse(path).getroot()
    ns = {'o': 'http://schemas.microsoft.com/office/appforoffice/1.1'}
    add_id = root.findtext('o:Id', namespaces=ns)
    version = root.findtext('o:Version', namespaces=ns) or '1.0.0.0'
    if not add_id:
        sys.exit(f'{path}: no <Id> — is this an Office add-in manifest?')
    return add_id.strip(), version.strip()


def solid_png(rgb=(17, 17, 17), w=16, h=9):
    raw = b''.join(b'\x00' + bytes(rgb) * w for _ in range(h))
    chunk = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0))
            + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))


def find_browser():
    env = os.environ.get('BROWSER_PATH')
    cands = [env] if env else []
    pf = [os.environ.get(k) for k in ('PROGRAMFILES(X86)', 'PROGRAMFILES', 'LOCALAPPDATA') if os.environ.get(k)]
    for base in pf:
        cands += [os.path.join(base, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
                  os.path.join(base, 'Google', 'Chrome', 'Application', 'chrome.exe')]
    cands += ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
              '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
              '/Applications/Chromium.app/Contents/MacOS/Chromium']
    cands += [shutil.which(n) for n in ('google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser',
                                        'microsoft-edge', 'msedge', 'chrome')]
    return next((c for c in cands if c and os.path.isfile(c)), None)


def capture(browser, url, w, h, wait_ms):
    """screenshot of the page with a headless Chrome/Edge (virtual time, so intros finish)"""
    with tempfile.TemporaryDirectory() as tmp:
        out = os.path.join(tmp, 'shot.png')
        cmd = [browser, '--headless=new', '--hide-scrollbars', f'--window-size={w},{h}',
               '--force-device-scale-factor=1', f'--user-data-dir={os.path.join(tmp, "profile")}',
               '--no-first-run', f'--virtual-time-budget={wait_ms}', f'--screenshot={out}', url]
        try:
            subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=90)
        except subprocess.TimeoutExpired:
            return None
        if os.path.isfile(out) and os.path.getsize(out) > 0:
            with open(out, 'rb') as f:
                return f.read()
    return None


def rels_of(part):
    d, f = part.rsplit('/', 1)
    return f'{d}/_rels/{f}.rels'


def resolve(base_part, target):
    parts = base_part.rsplit('/', 1)[0].split('/')
    for seg in target.split('/'):
        if seg == '..':
            parts.pop()
        elif seg and seg != '.':
            parts.append(seg)
    return '/'.join(parts)


def slide_parts(files):
    """slide part names in show order"""
    pres = files['ppt/presentation.xml'].decode('utf-8')
    rels = ET.fromstring(files['ppt/_rels/presentation.xml.rels'])
    targets = {r.get('Id'): r.get('Target') for r in rels}
    order = re.findall(r'<p:sldId\b[^>]*?r:id="([^"]+)"', pres)
    return [resolve('ppt/presentation.xml', targets[rid].lstrip('/').replace('ppt/', '', 1)
                    if targets[rid].startswith('/') else targets[rid]) for rid in order]


def slide_size(files):
    m = re.search(r'<p:sldSz\b[^>]*\bcx="(\d+)"[^>]*\bcy="(\d+)"', files['ppt/presentation.xml'].decode('utf-8'))
    return (int(m.group(1)), int(m.group(2))) if m else (12192000, 6858000)


def next_rid(rels_xml):
    used = {int(n) for n in re.findall(r'Id="rId(\d+)"', rels_xml)}
    n = max(used, default=0) + 1
    while n in used:
        n += 1
    return f'rId{n}'


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('input')
    ap.add_argument('output')
    ap.add_argument('--manifest', required=True, help="the add-in's manifest.xml (from make_manifest.py)")
    ap.add_argument('--url', action='append', default=[], metavar='N=URL', help='slide number = page address')
    ap.add_argument('--urls', help='text file, line N = page for slide N')
    ap.add_argument('--image', action='append', default=[], metavar='N=FILE', help='fallback picture for slide N')
    ap.add_argument('--capture', action='store_true', help='screenshot each page as its fallback (Chrome/Edge)')
    ap.add_argument('--wait', type=int, default=6000, help='ms of page time before the screenshot (default 6000)')
    ap.add_argument('--box', default='0,0,100,100', help='left,top,width,height in %% of the slide')
    a = ap.parse_args()

    add_id, version = read_manifest(a.manifest)
    pages = {}
    if a.urls:
        with open(a.urls, encoding='utf-8-sig') as f:
            for i, line in enumerate(f, 1):
                line = line.strip()
                if line and line != '-' and not line.startswith('#'):
                    pages[i] = line
    for item in a.url:
        n, _, u = item.partition('=')
        pages[int(n)] = u.strip()
    if not pages:
        sys.exit('nothing to do: give --url N=https://... or --urls file')
    for n, u in pages.items():
        if not u.lower().startswith('https://'):
            sys.exit(f'slide {n}: {u} — PowerPoint add-ins can only open https:// pages')
    images = {}
    for item in a.image:
        n, _, p = item.partition('=')
        with open(p, 'rb') as f:
            images[int(n)] = (f.read(), os.path.splitext(p)[1].lower().lstrip('.') or 'png')
    box = [float(v) for v in a.box.split(',')]
    if len(box) != 4:
        sys.exit('--box needs four numbers: left,top,width,height')

    with zipfile.ZipFile(a.input) as z:
        names = z.namelist()
        files = {n: z.read(n) for n in names}
    slides = slide_parts(files)
    cx, cy = slide_size(files)
    for n in pages:
        if not 1 <= n <= len(slides):
            sys.exit(f'slide {n} does not exist (the deck has {len(slides)} slides)')

    browser = find_browser() if a.capture else None
    if a.capture and not browser:
        print('no Chrome/Edge found for --capture (set BROWSER_PATH); using plain fallback cards')
    shot_w = round(1080 * cx / cy * box[2] / box[3])

    types = files['[Content_Types].xml'].decode('utf-8')
    def ensure_default(ext, ctype):
        nonlocal types
        if not re.search(rf'<Default\b[^>]*Extension="{ext}"', types, re.I):
            types = types.replace('<Override', f'<Default Extension="{ext}" ContentType="{ctype}"/><Override', 1)
    we_used = {int(m) for n in files for m in re.findall(r'^ppt/webextensions/webextension(\d+)\.xml$', n)}
    we_n = max(we_used, default=0)
    added = []

    for n in sorted(pages):
        url = pages[n]
        part = slides[n - 1]
        # fallback picture
        if n in images:
            img, ext = images[n]
        else:
            img = capture(browser, url, shot_w, 1080, a.wait) if browser else None
            ext = 'png'
            if img:
                print(f'slide {n}: captured {url}')
            else:
                img = solid_png()
        ensure_default(ext, 'image/jpeg' if ext in ('jpg', 'jpeg') else f'image/{ext}')
        media = f'ppt/media/live-slide-{uuid.uuid4().hex[:8]}.{ext}'
        files[media] = img
        added.append(media)

        # web extension part + its snapshot
        we_n += 1
        we = f'ppt/webextensions/webextension{we_n}.xml'
        files[we] = (
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
            f'<we:webextension xmlns:we="{NS_WE}" xmlns:r="{NS_R}" id="{{{str(uuid.uuid4()).upper()}}}">'
            f'<we:reference id={quoteattr(add_id)} version={quoteattr(version)} store="developer" storeType="Registry"/>'
            '<we:alternateReferences/>'
            f'<we:properties><we:property name="url" value={quoteattr(json.dumps(url))}/></we:properties>'
            '<we:bindings/><we:snapshot r:embed="rId1"/></we:webextension>').encode('utf-8')
        files[rels_of(we)] = (
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
            f'<Relationships xmlns="{NS_PKG}"><Relationship Id="rId1" Type="{REL_IMG}" '
            f'Target="../media/{media.rsplit("/", 1)[1]}"/></Relationships>').encode('utf-8')
        added += [we, rels_of(we)]
        types = types.replace('</Types>', f'<Override PartName="/{we}" '
                              'ContentType="application/vnd.ms-office.webextension+xml"/></Types>')

        # slide relationships
        srels = rels_of(part)
        rx = files.get(srels, f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
                              f'<Relationships xmlns="{NS_PKG}"></Relationships>'.encode()).decode('utf-8')
        rid_we = next_rid(rx)
        rx = rx.replace('</Relationships>', f'<Relationship Id="{rid_we}" Type="{REL_WE}" '
                        f'Target="../webextensions/webextension{we_n}.xml"/></Relationships>')
        rid_img = next_rid(rx)
        rx = rx.replace('</Relationships>', f'<Relationship Id="{rid_img}" Type="{REL_IMG}" '
                        f'Target="../media/{media.rsplit("/", 1)[1]}"/></Relationships>')
        files[srels] = rx.encode('utf-8')

        # the frame: live add-in, with the picture as fallback for apps that cannot run it
        xml = files[part].decode('utf-8')
        if '</p:spTree>' not in xml:
            sys.exit(f'slide {n}: unexpected slide XML')
        if f'xmlns:r="{NS_R}"' not in xml:
            xml = re.sub(r'<p:sld\b', f'<p:sld xmlns:r="{NS_R}"', xml, count=1)
        sid = max([int(v) for v in re.findall(r'<p:cNvPr\b[^>]*\bid="(\d+)"', xml)] or [1]) + 1
        x, y = round(cx * box[0] / 100), round(cy * box[1] / 100)
        w, h = round(cx * box[2] / 100), round(cy * box[3] / 100)
        xfrm = f'<a:off x="{x}" y="{y}"/><a:ext cx="{w}" cy="{h}"/>'
        name = quoteattr(f'Live Slide {n}')
        descr = quoteattr(f'Live web page: {url}')
        frame = (
            '<mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006">'
            f'<mc:Choice xmlns:we="{NS_WE}" xmlns:pca="http://schemas.microsoft.com/office/powerpoint/2013/contentapp" Requires="we pca">'
            f'<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="{sid}" name={name} descr={descr}/>'
            '<p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr>'
            f'<p:xfrm>{xfrm}</p:xfrm><a:graphic><a:graphicData uri="{NS_WE}"><we:webextensionref r:id="{rid_we}"/></a:graphicData></a:graphic>'
            '</p:graphicFrame></mc:Choice><mc:Fallback>'
            f'<p:pic><p:nvPicPr><p:cNvPr id="{sid}" name={name} descr={descr}/><p:cNvPicPr/><p:nvPr/></p:nvPicPr>'
            f'<p:blipFill><a:blip r:embed="{rid_img}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>'
            f'<p:spPr><a:xfrm>{xfrm}</a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>'
            '</mc:Fallback></mc:AlternateContent>')
        i = xml.rindex('</p:spTree>')
        files[part] = (xml[:i] + frame + xml[i:]).encode('utf-8')
        print(f'slide {n}: live frame -> {url}')

    files['[Content_Types].xml'] = types.encode('utf-8')
    tmp = a.output + '.tmp'
    with zipfile.ZipFile(tmp, 'w', zipfile.ZIP_DEFLATED) as z:
        for n in names + [m for m in files if m not in names]:
            if not n.endswith('/'):  # bare folder entries upset some cloud services
                z.writestr(n, files[n])
    os.replace(tmp, a.output)
    print(f'wrote {a.output}: {len(pages)} live slide(s), add-in {add_id}')


if __name__ == '__main__':
    main()
