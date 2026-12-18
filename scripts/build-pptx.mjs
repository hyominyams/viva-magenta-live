// Builds deck/Viva-Magenta-Live.pptx: one slide per live page, each showing the
// page's finished state (deck/captures, from capture.mjs) as a full-bleed picture,
// with the live URL, controls and talking points in the speaker notes.
// On top of each picture sits our own content add-in (docs/addin), already pointed at
// that slide's page, so the slide is live in PowerPoint. The add-in is found through the
// developer registry entry made by the install command in the README; where it is missing
// or blocked, PowerPoint shows the picture instead.
//
// Optional: APPLY_THEME=<path to apply_theme.js> writes the palette into the deck theme.
//           NO_ADDIN=1 builds the picture-only deck.
//           DEMO=1 builds deck/Viva-Magenta-Live-demo.pptx, the self-running deck the promo
//           video is recorded from: each page plays a scripted scene (?demo=<scene>, see
//           docs/shared/demo.js) and asks PowerPoint for the next slide when it is done;
//           slide timings are only a fallback.
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { SLIDES, PAGES } from './slides.mjs';

const require = createRequire(import.meta.url);
const pptxgen = require('pptxgenjs');

const root = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const capDir = path.join(root, 'deck', 'captures');
const DEMO = !!process.env.DEMO;
const out = path.join(root, 'deck', DEMO ? 'Viva-Magenta-Live-demo.pptx' : 'Viva-Magenta-Live.pptx');

// [page, scene, seconds the scene runs] — keep in step with docs/shared/demo.js
const DEMO_SCENES = [
  ['demo-intro', 'intro', 6.1],
  ['01-cover', 'cover', 5.9],
  ['06-process', 'process', 8.0],
  ['08-compare', 'compare', 3.6],
  ['10-venn', 'venn', 6.6],
  ['03-ascii', 'ascii', 4.9],
  ['07-growth', 'growth', 4.4],
  ['11-impact', 'impact', 3.4],
  ['02-raspberry', 'raspberry', 3.2],
  ['12-finale', 'finale', 0],
];
const INTRO = {
  id: 'demo-intro', section: 'Intro', title: '전통적인 PPT의 끝',
  alt: '평범한 기본 테마 보고 슬라이드가 글리치로 부서지며 Viva Magenta 화면으로 바뀌는 오프닝',
  how: '자동 재생', talk: '',
};
const DECK = DEMO
  ? DEMO_SCENES.map(([id, scene, sec]) => ({
    ...(SLIDES.find((s) => s.id === id) || INTRO),
    section: 'Demo',
    url: `${PAGES}/slides/${id}/?demo=${scene}&rec=90`,
    // fallback only: the page itself moves on at the end of its scene. With ?rec=90 the
    // animation runs in slow motion (90 ms per 1/60 s step), so a scene takes about 5x `sec`.
    advance: sec > 0 ? sec * 9 + 15 : 0,
  }))
  : SLIDES.map((s) => ({ ...s, url: `${PAGES}/slides/${s.id}/` }));

const THEME = {
  name: 'Viva Magenta Live',
  headFontFace: 'Malgun Gothic',
  bodyFontFace: 'Malgun Gothic',
  colors: {
    dk1: '2A2226', lt1: 'FFFFFF', dk2: '0C0708', lt2: 'FBEDF0',
    accent1: 'BB2649', accent2: 'E5243B', accent3: 'F6D3DB',
    accent4: 'FF1F5A', accent5: 'D4FF3A', accent6: 'E6DDD5',
    hlink: 'BB2649', folHlink: '8E1636',
  },
};
const W = 13.333, H = 7.5;

const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE';
pres.title = 'Viva Magenta Live';
pres.subject = 'PowerPoint Web Viewer 인터랙티브 슬라이드';
pres.author = 'Viva Magenta Live';
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
const C = pres.SchemeColor;

// One frame for every slide: a title placeholder (for navigation, Presenter View and
// screen readers) that the full-bleed capture covers on screen.
pres.defineSlideMaster({
  title: 'LIVE',
  background: { color: '0C0708' },
  objects: [
    {
      placeholder: {
        options: { name: 'title', type: 'title', x: 0.6, y: 0.4, w: 12.1, h: 0.9, fontSize: 28, bold: true, color: C.background1 },
        text: '',
      },
    },
  ],
});

let section = null;
DECK.forEach((s, i) => {
  const img = path.join(capDir, `${s.id}.png`);
  if (!fs.existsSync(img)) throw new Error(`missing capture ${img} — run: node scripts/capture.mjs`);
  if (s.section !== section) {
    pres.addSection({ title: s.section });
    section = s.section;
  }
  const slide = pres.addSlide({ masterName: 'LIVE', sectionTitle: s.section });
  slide.addText(s.title, { placeholder: 'title' });
  slide.addImage({ path: img, x: 0, y: 0, w: W, h: H, altText: s.alt, objectName: `Live capture ${s.id}` });

  const notes = DEMO ? [
    `녹화용 데모 장면: ${s.url}`,
    '장면이 끝나면 저절로 다음 장으로 넘어갑니다. 슬라이드쇼 중에는 마우스·키보드를 건드리지 마세요.',
  ] : [
    `라이브 주소: ${s.url}`,
    `조작: ${s.how}`,
    `멘트: ${s.talk}`,
  ];
  if (i === 0 && !DEMO) {
    notes.push(
      '',
      '모든 장의 웹 슬라이드는 Viva Magenta Live 추가 기능으로 열립니다. 처음 쓰는 PC에서는 README의 설치 명령을 한 번 실행하고 PowerPoint를 다시 여세요.',
      '추가 기능이 없거나 막힌 PC에서는 같은 자리에 정지 화면이 보입니다.',
      '웹 화면을 클릭한 뒤에도 클리커·방향키·스페이스는 그대로 다음/이전 장으로 넘어갑니다. Esc만 웹 화면 밖을 한 번 클릭한 뒤 누르세요.'
    );
  }
  slide.addNotes(notes.join('\n'));
});

await pres.writeFile({ fileName: out });
if (process.env.APPLY_THEME) {
  const { applyTheme } = require(process.env.APPLY_THEME);
  await applyTheme(out, THEME);
}
if (!process.env.NO_ADDIN) await embedAddin(out);
console.log('wrote', out, (fs.statSync(out).size / 1048576).toFixed(1), 'MB');

// ---------------------------------------------------------------------------
// Live layer: one content add-in per slide, full slide size, with its page address
// stored as the add-in's "url" setting and the capture as its snapshot/fallback.
async function embedAddin(file) {
  const ADDIN = { id: '80d14b61-48f3-4b61-9733-09ddaca36feb', version: '1.0.0.0' };
  const CX = 12192000, CY = 6858000; // LAYOUT_WIDE in EMU
  const NS_WE = 'http://schemas.microsoft.com/office/webextensions/webextension/2010/11';
  const NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const JSZip = require(require.resolve('jszip', { paths: [path.dirname(require.resolve('pptxgenjs'))] }));
  const zip = await JSZip.loadAsync(fs.readFileSync(file));
  const put = (name, data) => zip.file(name, data, { createFolders: false }); // no bare folder entries
  let types = await zip.file('[Content_Types].xml').async('string');

  for (let i = 0; i < DECK.length; i++) {
    const n = i + 1, s = DECK[i];
    const relsPath = `ppt/slides/_rels/slide${n}.xml.rels`, slidePath = `ppt/slides/slide${n}.xml`;
    let rels = await zip.file(relsPath).async('string');
    const img = rels.match(/Id="(rId\d+)" Type="[^"]*\/image" Target="\.\.\/media\/([^"]+)"/);
    if (!img) throw new Error(`no capture picture on slide ${n}`);
    const [, imgRid, imgFile] = img;
    rels = rels.replace('</Relationships>',
      `<Relationship Id="rIdLive" Type="http://schemas.microsoft.com/office/2011/relationships/webextension" Target="../webextensions/webextension${n}.xml"/></Relationships>`);
    put(relsPath, rels);

    const pageUrl = s.url;
    put(`ppt/webextensions/webextension${n}.xml`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
      `<we:webextension xmlns:we="${NS_WE}" xmlns:r="${NS_R}" id="{${crypto.randomUUID().toUpperCase()}}">` +
      `<we:reference id="${ADDIN.id}" version="${ADDIN.version}" store="developer" storeType="Registry"/>` +
      `<we:alternateReferences/>` +
      `<we:properties><we:property name="url" value="${esc(JSON.stringify(pageUrl))}"/></we:properties>` +
      `<we:bindings/><we:snapshot r:embed="rId1"/></we:webextension>`);
    put(`ppt/webextensions/_rels/webextension${n}.xml.rels`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${imgFile}"/></Relationships>`);
    types = types.replace('</Types>',
      `<Override PartName="/ppt/webextensions/webextension${n}.xml" ContentType="application/vnd.ms-office.webextension+xml"/></Types>`);

    let xml = await zip.file(slidePath).async('string');
    const id = Math.max(...[...xml.matchAll(/<p:cNvPr id="(\d+)"/g)].map((m) => +m[1])) + 1;
    const name = `Live ${s.id}`;
    const xfrm = `<a:off x="0" y="0"/><a:ext cx="${CX}" cy="${CY}"/>`;
    xml = xml.replace('</p:spTree>',
      `<mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006">` +
      `<mc:Choice xmlns:we="${NS_WE}" xmlns:pca="http://schemas.microsoft.com/office/powerpoint/2013/contentapp" Requires="we pca">` +
      `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="${id}" name="${name}" descr="${esc(s.alt)}"/>` +
      `<p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr>` +
      `<p:xfrm>${xfrm}</p:xfrm><a:graphic><a:graphicData uri="${NS_WE}"><we:webextensionref r:id="rIdLive"/></a:graphicData></a:graphic>` +
      `</p:graphicFrame></mc:Choice><mc:Fallback><p:pic><p:nvPicPr><p:cNvPr id="${id}" name="${name}" descr="${esc(s.alt)}"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr>` +
      `<p:blipFill><a:blip r:embed="${imgRid}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>` +
      `<p:spPr><a:xfrm>${xfrm}</a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic></mc:Fallback></mc:AlternateContent>` +
      `</p:spTree>`);
    if (s.advance) {
      if (!xml.includes('</p:clrMapOvr>') || xml.includes('<p:transition')) throw new Error(`cannot time slide ${n}`);
      xml = xml.replace('</p:clrMapOvr>', `</p:clrMapOvr><p:transition advTm="${Math.round(s.advance * 1000)}"/>`);
    }
    put(slidePath, xml);
  }
  put('[Content_Types].xml', types);
  fs.writeFileSync(file, await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
}
