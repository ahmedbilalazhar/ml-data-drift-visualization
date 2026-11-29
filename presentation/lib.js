'use strict';
// Shared drawing helpers, palette and the animation post-processor for the IDM-Viz deck.
const pptxgen = require('pptxgenjs');
const JSZip = require('jszip');

// Aurora glass design system: General Sans on a soft pastel gradient, frosted-glass cards.
const F = { L: 'General Sans Light', R: 'General Sans', M: 'General Sans Medium', S: 'General Sans Semibold' };

const C = {
  ink: '15142B', muted: '5E5C78', faint: '8C8BA3', line: 'DCD9EC', white: 'FFFFFF',
  mist: 'F4F3FA', sky: 'E3EAFF', peach: 'FFE2D1', peachLine: 'F5B48A', amberText: '9A4B12',
  accent: '2D5BFF',    // signature accent card (solid blue): only for IDM-Viz's verified results
  // data colours (colour-blind safe); one colour + one marker shape per method on every slide
  blue: '2D5BFF',      // IDM-Viz (ours)                       - circle
  skyD: '7C9BFF',      // IDM-Viz variants                     - circle, direct-labelled
  orange: 'E8730C',    // base-paper-style methods (ATC, DriftLens, PHT) - square
  rawc: '3F3E55',      // raw average confidence               - diamond
  purple: '3F3E55',
  grey: '8A8AA0',      // constant / KS baselines              - triangle
  grey2: '9A99B0',     // lightest colour allowed to carry information (projector-safe)
  zone: 'ECEAF6',      // neutral "failure zone" tint (never orange)
  zoneText: '4B4A68',
  inkSoft: 'DDE5FF',   // secondary text on the accent card
};

function createDeck(bg) {
  const pres = new pptxgen();
  pres.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in
  pres.author = 'Ahmed Bilal Azhar and Umar Behram';
  pres.company = 'FAST-NUCES Islamabad';
  pres.title = 'IDM-Viz: Label-safe, impact-aware drift monitoring';
  pres.theme = { headFontFace: F.M, bodyFontFace: F.R };
  pres.defineSlideMaster({ title: 'PLAIN', background: { path: bg.hero } });
  pres.defineSlideMaster({
    title: 'NUMBERED', background: { path: bg.soft },
    slideNumber: { x: 12.13, y: 7.0, w: 0.6, h: 0.3, fontFace: F.R, fontSize: 14, color: C.faint, align: 'right' },
  });
  return pres;
}

// speaker notes come from PRESENTATION_SCRIPT.md (slide N -> spoken text), so notes and script never disagree
let _sn = null;
function scriptNotes() {
  if (_sn) return _sn;
  _sn = {};
  try {
    const t = require('fs').readFileSync(require('path').join(__dirname, 'PRESENTATION_SCRIPT.md'), 'utf8').split('\n');
    let speaker = '', n = 0, hdr = '', buf = [];
    const flush = () => { if (n && buf.length) _sn[n] = `[${hdr} · ${speaker}]\n` + buf.join('\n').replace(/\n{3,}/g, '\n\n').trim(); buf = []; };
    for (const ln of t) {
      if (/^## PART 1/.test(ln)) { flush(); n = 0; speaker = 'Umar'; continue; }
      if (/^## PART 2/.test(ln)) { flush(); n = 0; speaker = 'Ahmed'; continue; }
      if (/^## Timing/.test(ln)) { flush(); n = 0; continue; }
      const m = ln.match(/^### Slide (\d+) .*?About (\d:\d\d)/);
      if (m) { flush(); n = +m[1]; hdr = m[2]; continue; }
      if (n && ln.startsWith('>')) buf.push(ln.replace(/^>\s?/, '').replace(/\*\*/g, ''));
    }
    flush();
  } catch (e) { /* fall back to the notes passed in */ }
  return _sn;
}

// ---------------------------------------------------------------- drawing context
class Ctx {
  constructor(pres) { this.pres = pres; this.si = -1; this.oc = 0; this.anim = []; this.s = null; }
  slide(master, notes) {
    this.s = this.pres.addSlide({ masterName: master });
    this.si++; this.anim[this.si] = [];
    const sn = scriptNotes()[this.si + 1];
    if (sn) notes = sn + (notes && this.si === 13 ? '\n\n--- Likely questions ---\n' + notes.split('\n').slice(1).join('\n') : '');
    if (notes) this.s.addNotes(notes);
    return this.s;
  }
  name() { return `s${this.si}o${this.oc++}`; }
  // a = [effect, delayMs, durationMs, clickGroup]; clickGroup 0/undefined = plays automatically
  reg(name, a) { if (a) this.anim[this.si].push({ name, fx: a[0], delay: a[1] || 0, dur: a[2] || 450, click: a[3] || 0 }); }
  // picture (rendered chart); named so it can be animated
  image(path, x, y, w, h, a) {
    const name = this.name();
    this.s.addImage({ path, x, y, w, h, objectName: name });
    this.reg(name, a); return name;
  }
  // marker shapes so methods differ by shape as well as colour
  mark(kind, cx, cy, d, fill, a, o = {}) {
    const name = this.name();
    const shape = { circle: this.pres.shapes.OVAL, square: this.pres.shapes.RECTANGLE, diamond: this.pres.shapes.DIAMOND, triangle: this.pres.shapes.ISOSCELES_TRIANGLE }[kind];
    const s = kind === 'diamond' ? d * 1.25 : kind === 'square' ? d * 0.88 : d;
    const opt = { x: cx - s / 2, y: cy - s / 2, w: s, h: s, objectName: name, fill: { color: fill } };
    if (o.line) opt.line = { color: o.line, width: o.lw || 1.5 };
    this.s.addShape(shape, opt); this.reg(name, a); return name;
  }

  // text box; `t` is a string or an array of runs
  text(t, o, a) {
    const name = this.name();
    this.s.addText(t, Object.assign({
      isTextBox: true, margin: 0, fontFace: F.R, fontSize: 14, color: C.ink, valign: 'top', objectName: name,
    }, o));
    this.reg(name, a); return name;
  }
  // rectangle / rounded rectangle
  rect(o, a) {
    const name = this.name();
    const shape = o.r ? this.pres.shapes.ROUNDED_RECTANGLE : this.pres.shapes.RECTANGLE;
    const opt = { x: o.x, y: o.y, w: o.w, h: o.h, objectName: name };
    if (o.fill) opt.fill = { color: o.fill, transparency: o.ft || 0 };
    if (o.line) opt.line = { color: o.line, width: o.lw || 1, dashType: o.dash || 'solid' };
    if (o.r) opt.rectRadius = Math.min(o.r, Math.min(o.w, o.h) / 2);
    this.s.addShape(shape, opt); this.reg(name, a); return name;
  }
  dot(cx, cy, d, o, a) {
    const name = this.name();
    const opt = { x: cx - d / 2, y: cy - d / 2, w: d, h: d, objectName: name };
    if (o.fill) opt.fill = { color: o.fill, transparency: o.ft || 0 };
    if (o.line) opt.line = { color: o.line, width: o.lw || 1 };
    this.s.addShape(this.pres.shapes.OVAL, opt); this.reg(name, a); return name;
  }
  // straight line from (x1,y1) to (x2,y2)
  line(x1, y1, x2, y2, o, a) {
    const name = this.name();
    const opt = {
      x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.max(Math.abs(x2 - x1), 0.0001), h: Math.max(Math.abs(y2 - y1), 0.0001),
      objectName: name, line: { color: o.color || C.ink, width: o.w || 1, dashType: o.dash || 'solid' },
    };
    if (o.arrow) opt.line.endArrowType = 'triangle';
    if ((x2 < x1) !== (y2 < y1) && x1 !== x2 && y1 !== y2) opt.flipV = true;
    if (x2 < x1 && y1 === y2) opt.flipH = true;
    if (y2 < y1 && x1 === x2) opt.flipV = true;
    this.s.addShape(this.pres.shapes.LINE, opt); this.reg(name, a); return name;
  }
  // polyline / polygon from absolute points [[x,y],...]
  poly(pts, o, a) {
    const name = this.name();
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const x0 = Math.min(...xs), y0 = Math.min(...ys);
    const w = Math.max(Math.max(...xs) - x0, 0.01), h = Math.max(Math.max(...ys) - y0, 0.01);
    const points = pts.map(p => ({ x: p[0] - x0, y: p[1] - y0 }));
    if (o.close) points.push({ close: true });
    const opt = { x: x0, y: y0, w, h, points, objectName: name };
    if (o.fill) opt.fill = { color: o.fill, transparency: o.ft || 0 };
    if (o.stroke) opt.line = { color: o.stroke, width: o.lw || 2, dashType: o.dash || 'solid' };
    this.s.addShape(this.pres.shapes.CUSTOM_GEOMETRY, opt); this.reg(name, a); return name;
  }
  // frosted-glass card
  glass(x, y, w, h, a, o = {}) {
    const name = this.name();
    this.s.addShape(this.pres.shapes.ROUNDED_RECTANGLE, {
      x, y, w, h, rectRadius: Math.min(o.r || 0.28, Math.min(w, h) / 2), objectName: name,
      fill: { color: o.tint || 'FFFFFF', transparency: o.ft === undefined ? 18 : o.ft },
      line: { color: 'FFFFFF', width: 1.25, transparency: 10 },
      shadow: { type: 'outer', blur: 24, offset: 6, angle: 90, color: '4B4F8A', opacity: o.shadow === undefined ? 0.12 : o.shadow },
    });
    this.reg(name, a); return name;
  }
  // solid accent card (with a soft coloured shadow)
  solid(x, y, w, h, fill, a, o = {}) {
    const name = this.name();
    this.s.addShape(this.pres.shapes.ROUNDED_RECTANGLE, {
      x, y, w, h, rectRadius: Math.min(o.r || 0.28, Math.min(w, h) / 2), objectName: name, fill: { color: fill },
      shadow: { type: 'outer', blur: 26, offset: 8, angle: 90, color: '2D3FB0', opacity: 0.22 },
    });
    this.reg(name, a); return name;
  }
  // pill tag (glass chip unless o.solid); returns right edge
  pill(t, x, y, o = {}, a) {
    const size = o.size || 14, h = o.h || 0.42;
    const w = o.w || (t.length * size / 72 * 0.58 + 0.5);
    if (o.solid) this.rect({ x, y, w, h, r: h / 2, fill: o.fill, line: o.line, lw: o.lw || 1 }, a);
    else this.glass(x, y, w, h, a, { r: h / 2, ft: 28, shadow: 0.08 });
    this.text(t, { x, y, w, h, fontFace: o.font || F.M, fontSize: size, color: o.color || C.ink, align: 'center', valign: 'middle' }, a);
    return x + w;
  }
  // label + body block (the "why this chart" / "evidence" items)
  info(label, body, x, y, w, h, a, o = {}) {
    this.text(label.toUpperCase(), { x, y, w, h: 0.26, fontFace: F.S, fontSize: 14, color: o.labelColor || C.blue, charSpacing: 1 }, a);
    this.text(body, { x, y: y + 0.31, w, h: h - 0.31, fontSize: 14, color: o.color || C.ink, lineSpacingMultiple: 1.05 }, a);
  }
  // big number with a smaller unit, template style
  bigNum(num, unit, o, a) {
    const size = o.size || 44;
    const runs = [{ text: num, options: { fontSize: size } }];
    if (unit) runs.push({ text: unit, options: { fontSize: Math.round(size * 0.55) } });
    return this.text(runs, Object.assign({ fontFace: F.M, valign: 'bottom' }, o, { fontSize: size }), a);
  }
}

// ---------------------------------------------------------------- animation XML
const PRESET = { fade: [10, 0], float: [42, 0], wipeR: [22, 8], wipeU: [22, 4], zoom: [53, 16] };

function buildTiming(effects) {
  let n = 0; const id = () => ++n;
  const tgt = s => `<p:tgtEl><p:spTgt spid="${s}"/></p:tgtEl>`;
  const root = id(), seq = id();
  const groups = [...new Set(effects.map(e => e.click))].sort((a, b) => a - b);
  let body = '';
  for (const g of groups) {
    const grp = id(), sub = id();
    const effs = effects.filter(e => e.click === g);
    const auto = g === 0;
    const start = auto ? `<p:cond delay="indefinite"/><p:cond evt="onBegin" delay="0"><p:tn val="${seq}"/></p:cond>` : '<p:cond delay="indefinite"/>';
    body += `<p:par><p:cTn id="${grp}" fill="hold"><p:stCondLst>${start}</p:stCondLst><p:childTnLst><p:par><p:cTn id="${sub}" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>${effectsXml(effs, id, tgt, auto)}</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>`;
  }
  const spids = [...new Set(effects.map(e => e.spid))];
  const bld = spids.map(s => `<p:bldP spid="${s}" grpId="0" animBg="1"/>`).join('');
  return `<p:timing><p:tnLst><p:par><p:cTn id="${root}" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst><p:seq concurrent="1" nextAc="seek"><p:cTn id="${seq}" dur="indefinite" nodeType="mainSeq"><p:childTnLst>${body}</p:childTnLst></p:cTn><p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst><p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq></p:childTnLst></p:cTn></p:par></p:tnLst><p:bldLst>${bld}</p:bldLst></p:timing>`;
}

function effectsXml(effects, id, tgt, auto) {
  let eff = '';
  effects.forEach((e, k) => {
    const nodeType = !auto && k === 0 ? 'clickEffect' : 'withEffect';
    const [pid, sub2] = PRESET[e.fx];
    const outer = id();
    const vis = `<p:set><p:cBhvr><p:cTn id="${id()}" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn>${tgt(e.spid)}<p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set>`;
    const fx = filter => `<p:animEffect transition="in" filter="${filter}"><p:cBhvr><p:cTn id="${id()}" dur="${e.dur}"/>${tgt(e.spid)}</p:cBhvr></p:animEffect>`;
    const prop = (attr, from, to, fromIsFloat) => `<p:anim calcmode="lin" valueType="num"><p:cBhvr><p:cTn id="${id()}" dur="${e.dur}" fill="hold"/>${tgt(e.spid)}<p:attrNameLst><p:attrName>${attr}</p:attrName></p:attrNameLst></p:cBhvr><p:tavLst><p:tav tm="0"><p:val>${fromIsFloat ? `<p:fltVal val="${from}"/>` : `<p:strVal val="${from}"/>`}</p:val></p:tav><p:tav tm="100000"><p:val><p:strVal val="${to}"/></p:val></p:tav></p:tavLst></p:anim>`;
    let body = vis;
    if (e.fx === 'fade') body += fx('fade');
    else if (e.fx === 'wipeR') body += fx('wipe(right)');
    else if (e.fx === 'wipeU') body += fx('wipe(up)');
    else if (e.fx === 'float') body += fx('fade') + prop('ppt_x', '#ppt_x', '#ppt_x') + prop('ppt_y', '#ppt_y+.04', '#ppt_y');
    else if (e.fx === 'zoom') body += prop('ppt_w', '0', '#ppt_w', true) + prop('ppt_h', '0', '#ppt_h', true) + fx('fade');
    eff += `<p:par><p:cTn id="${outer}" presetID="${pid}" presetClass="entr" presetSubtype="${sub2}" fill="hold" grpId="0" nodeType="${nodeType}"><p:stCondLst><p:cond delay="${e.delay}"/></p:stCondLst><p:childTnLst>${body}</p:childTnLst></p:cTn></p:par>`;
  });
  return eff;
}

// Inject a fade transition and the entrance animations into every slide.
async function injectAnimations(buf, anim) {
  const zip = await JSZip.loadAsync(buf);
  for (let i = 0; i < anim.length; i++) {
    const p = `ppt/slides/slide${i + 1}.xml`;
    let xml = await zip.file(p).async('string');
    const ids = {};
    for (const m of xml.matchAll(/<p:cNvPr id="(\d+)" name="([^"]+)"/g)) ids[m[2]] = m[1];
    const effects = [];
    for (const e of anim[i]) {
      if (!ids[e.name]) throw new Error(`slide ${i + 1}: shape ${e.name} not found`);
      effects.push(Object.assign({ spid: ids[e.name] }, e));
    }
    effects.sort((a, b) => (a.click - b.click) || (a.delay - b.delay));
    const transition = '<p:transition spd="med"><p:fade/></p:transition>';
    const timing = effects.length ? buildTiming(effects) : '';
    if (!xml.includes('</p:clrMapOvr>')) throw new Error(`slide ${i + 1}: no clrMapOvr`);
    xml = xml.replace('</p:clrMapOvr>', '</p:clrMapOvr>' + transition + timing);
    zip.file(p, xml);
  }
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

// linear scale helper
const scale = (d0, d1, r0, r1) => v => r0 + (v - d0) / (d1 - d0) * (r1 - r0);

// sequential blue colour ramp for the heatmap (0 -> 1)
function ramp(t) {
  const stops = [[0, [0xF7, 0xF8, 0xFF]], [0.35, [0xC9, 0xD5, 0xFF]], [0.7, [0x6F, 0x8C, 0xFF]], [1, [0x22, 0x3F, 0xCC]]];
  t = Math.max(0, Math.min(1, t));
  for (let k = 1; k < stops.length; k++) {
    if (t <= stops[k][0]) {
      const [t0, c0] = stops[k - 1], [t1, c1] = stops[k];
      const u = (t - t0) / (t1 - t0);
      return c0.map((c, j) => Math.round(c + (c1[j] - c) * u).toString(16).padStart(2, '0')).join('').toUpperCase();
    }
  }
  return '0B4F86';
}

module.exports = { F, C, createDeck, Ctx, injectAnimations, scale, ramp };
