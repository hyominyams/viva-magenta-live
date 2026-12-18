// Builds deck/Viva-Magenta-Live.pptx: one slide per live page, each showing the
// page's finished state (deck/captures, from capture.mjs) as a full-bleed picture,
// with the live URL, controls and talking points in the speaker notes.
// Web Viewer frames are added on top of these pictures afterwards.
//
// Optional: APPLY_THEME=<path to apply_theme.js> writes the palette into the deck theme.
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { createRequire } from 'node:module';
import { SLIDES, PAGES } from './slides.mjs';

const require = createRequire(import.meta.url);
const pptxgen = require('pptxgenjs');

const root = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const capDir = path.join(root, 'deck', 'captures');
const out = path.join(root, 'deck', 'Viva-Magenta-Live.pptx');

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
SLIDES.forEach((s, i) => {
  const img = path.join(capDir, `${s.id}.png`);
  if (!fs.existsSync(img)) throw new Error(`missing capture ${img} — run: node scripts/capture.mjs`);
  if (s.section !== section) {
    pres.addSection({ title: s.section });
    section = s.section;
  }
  const slide = pres.addSlide({ masterName: 'LIVE', sectionTitle: s.section });
  slide.addText(s.title, { placeholder: 'title' });
  slide.addImage({ path: img, x: 0, y: 0, w: W, h: H, altText: s.alt, objectName: `Live capture ${s.id}` });

  const notes = [
    `라이브 주소: ${PAGES}/slides/${s.id}/`,
    `조작: ${s.how}`,
    `멘트: ${s.talk}`,
  ];
  if (i === 0) {
    notes.push(
      '',
      'Web Viewer 연결: 삽입 → 추가 기능 가져오기 → "Web Viewer"를 추가하고, 위 주소를 넣은 뒤 영역을 슬라이드 전체 크기로 맞추세요.',
      '연결하지 않은 슬라이드나 Web Viewer가 막힌 PC에서는 이 정지 화면이 그대로 보입니다.',
      '웹 영역을 클릭한 뒤 클리커가 안 먹으면 슬라이드 가장자리를 한 번 클릭하세요.'
    );
  }
  slide.addNotes(notes.join('\n'));
});

await pres.writeFile({ fileName: out });
if (process.env.APPLY_THEME) {
  const { applyTheme } = require(process.env.APPLY_THEME);
  await applyTheme(out, THEME);
}
console.log('wrote', out, (fs.statSync(out).size / 1048576).toFixed(1), 'MB');
