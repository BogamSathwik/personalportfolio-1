// ─────────────────────────────────────────────────────────────────────────────
//  Main conductor: layout, giant glass name, mascot, hover menu, modes
//  (about / contact / projects), day/night, look picker.
//  Your content lives in config.js — edit that, not this.
// ─────────────────────────────────────────────────────────────────────────────
import { SITE, ABOUT, CONTACT, MENU, PROJECTS, LOOKS, MASCOT_IMAGE } from './config.js';
import { sfx, isMuted, setMuted } from './sound.js';

const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const SVG_NS = 'http://www.w3.org/2000/svg';
const el = (tag, cls, html) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const stage = $('#stage'), mascotEl = $('#mascot'), big = $('#bigname');
const arrowLayer = $('#arrowLayer'), labelsEl = $('#labels'), burstsEl = $('#bursts');
const panel = $('#bgpanel'), panelLeft = $('#panelLeft'), panelRight = $('#panelRight');
const hint = $('#hint'), toast = $('#toast'), picker = $('#picker'), pickerList = $('#pickerList');
const pickerRing = picker.querySelector('.picker__ring');
const pupils = [...document.querySelectorAll('.mascot2d__svg .pupil')];
const squashEl = $('#mascotSquash');

$('#brandName').textContent = SITE.brand;
document.title = `${SITE.brand} — Portfolio`;
document.querySelector('#pageTitle').textContent = SITE.brand;

// Optional own mascot artwork
if (MASCOT_IMAGE) {
  const img = $('#mascotImg');
  // phones get the smaller "-mobile" rendition when present (faster decode)
  const mobileSrc = MASCOT_IMAGE.replace(/(\.[a-z0-9]+)$/i, '-mobile$1');
  img.src = Math.min(innerWidth, innerHeight) <= 760 ? mobileSrc : MASCOT_IMAGE;
  img.onerror = () => { img.src = MASCOT_IMAGE; };
  img.onload = () => { img.hidden = false; $('#mascotSvg').style.display = 'none'; layout(); };
}

// ── name themes (one display font per look) ──
const THEMES = {
  classic: { font: "'Anton', Impact, sans-serif", weight: 400, ls: '.012em', lh: .9 },
  sketch:  { font: "'Londrina Solid', 'Anton', sans-serif", weight: 900, ls: '.01em', lh: .95, pad: '.02em' },
};
let theme = THEMES.classic;

function writeName(text) {
  delete big.dataset.glassKey; // letters changed: glass clips must be rebuilt
  for (const span of big.children) {
    span.textContent = '';
    [...text].forEach((ch, i) => {
      const l = document.createElement('i');
      l.textContent = ch; l.dataset.ch = ch;
      l.style.setProperty('--i', i);
      span.appendChild(l);
    });
  }
}

// Frosted-glass layer: clip each letter to an SVG text shape (rebuilt on layout/theme change)
const glassDefs = document.querySelector('#glassDefs defs');
let glassGen = 0;
function buildGlass() {
  const letters = [...big.querySelector('.bigname__glass').children];
  if (!letters.length) return;
  const cs = getComputedStyle(letters[0]);
  // skip the rebuild when font/size/style are unchanged (layout() runs often)
  const glassKey = `${cs.fontFamily}|${cs.fontSize}|${cs.fontWeight}|${cs.fontStyle}`;
  if (big.dataset.glassKey === glassKey) return;
  big.dataset.glassKey = glassKey;
  const probe = document.createElement('b');
  probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
  letters[0].appendChild(probe);
  const baseline = probe.offsetTop - letters[0].offsetTop;
  probe.remove();
  const pad = parseFloat(cs.paddingLeft) || 0;
  const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const gen = ++glassGen;
  glassDefs.textContent = '';
  letters.forEach((letter, k) => {
    letter.dataset.clip = '';
    const clip = document.createElementNS(SVG_NS, 'clipPath');
    clip.id = `glass-${gen}-${k}`;
    clip.setAttribute('clipPathUnits', 'userSpaceOnUse');
    const t = document.createElementNS(SVG_NS, 'text');
    t.setAttribute('x', pad); t.setAttribute('y', baseline);
    t.style.font = font; t.textContent = letter.textContent;
    clip.appendChild(t); glassDefs.appendChild(clip);
    letter.style.clipPath = `url(#${clip.id})`;
  });
}

let themeLayoutTimer = 0;
let nameAnim = null, pendingLook = 'classic';
const faceOf = (t) => `${t.italic ? 'italic ' : ''}${t.weight} 80px ${t.font}`;
function applyThemeVars(t) {
  stage.style.setProperty('--name-font', t.font);
  stage.style.setProperty('--name-weight', t.weight);
  stage.style.setProperty('--name-ls', t.ls);
  stage.style.setProperty('--name-lh', t.lh);
  stage.style.setProperty('--name-style', t.italic ? 'italic' : 'normal');
  stage.style.setProperty('--glyph-pad', t.pad || '0px');
}
function rebuildName() { layout(); stage.classList.add('name-ready'); }

// Letter-by-letter reveal (first letter first) used after a look switch's
// font swap. WAAPI so it composes with the CSS float/entrance animations
// instead of replacing them; cancelled cleanly on rapid re-switches.
function revealName() {
  big.querySelectorAll('i').forEach((l) => {
    l.getAnimations().forEach((a) => { if (a.id === 'name-reveal') a.cancel(); });
    // opacity/transform only — per-letter blur filters repainted the glass layer every frame
    const a = l.animate([
      { opacity: 0, transform: 'translateY(.07em) scale(.96)' },
      { opacity: 1, transform: 'translateY(0) scale(1)' },
    ], {
      duration: 360,
      delay: Number(l.style.getPropertyValue('--i') || 0) * 32,
      easing: 'cubic-bezier(.22,1,.36,1)',
      fill: 'backwards',
    });
    a.id = 'name-reveal';
  });
}

function applyTheme(id, rewrite = true, animate = true) {
  const next = THEMES[id] || THEMES.classic;
  theme = next;
  pendingLook = id;
  // Letters themselves don't change between looks — only the font does.
  // Rewriting them would replay the entrance animation on every switch.
  if (rewrite) writeName(SITE.uppercase === false ? SITE.name : SITE.name.toUpperCase());
  const face = faceOf(next);

  if (rewrite || !animate || reduced()) {
    stage.dataset.look = id;
    applyThemeVars(next);
    // Heavy part (layout + glass clip rebuild) is coalesced: rapid switches
    // during a picker fling only pay for it once, shortly after settling.
    const rebuild = () => {
      clearTimeout(themeLayoutTimer);
      themeLayoutTimer = setTimeout(rebuildName, rewrite ? 0 : 90);
    };
    if (document.fonts?.check(face)) rebuild();
    else {
      const p = (document.fonts?.load(face) || Promise.resolve()).then(() => document.fonts?.ready);
      Promise.race([p, new Promise((r) => setTimeout(r, 2500))]).then(rebuild, rebuild);
    }
    return;
  }

  // Premium switch: the name softly shrinks/blurs/fades out, the font swap +
  // glass rebuild happens at the invisible midpoint, then it eases back in at
  // a slightly larger scale — no glyph snap, no clip mismatch, no size jump.
  // Rapid re-switches just update the pending target; one animation at a time.
  if (nameAnim) return;
  document.fonts?.load(face).catch(() => {}); // start loading now, so the midpoint swap uses real metrics
  stage.classList.add('is-name-switching'); // pause the ambient float during the switch
  nameAnim = big.animate([
    { opacity: 1, scale: '1', easing: 'cubic-bezier(.4,0,.7,.4)' },
    { opacity: 0, scale: '.985', offset: .18 },
    { opacity: 1, scale: '1' },
  ], { duration: 620, easing: 'cubic-bezier(.22,1,.36,1)' });
  setTimeout(() => {
    stage.dataset.look = pendingLook;
    applyThemeVars(theme);
    rebuildName();
    revealName(); // letters appear first-to-last right after the swap
    // if that font somehow still isn't in, fix the clips the moment it arrives
    const f = faceOf(theme);
    if (!document.fonts?.check(f)) document.fonts?.load(f).then(() => rebuildName()).catch(() => {});
  }, 115);
  nameAnim.onfinish = nameAnim.oncancel = () => { nameAnim = null; stage.classList.remove('is-name-switching'); };
}

// ── geometry (measured from the mascot element itself) ──
const G = { w: 1, h: 1, U: 100, hx: 0, hy: 0, size: 400, top: 0, bottom: 0, half: 120, nameY: 0, narrow: false };
let mode = 'idle', menuOpen = false, hideTimer = 0, currentLook = 0;

function drawArrow(a, S, E, bend) {
  const dx = E.x - S.x, dy = E.y - S.y, len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const c1 = { x: S.x + dx * .33 + nx * len * bend, y: S.y + dy * .33 + ny * len * bend };
  const c2 = { x: S.x + dx * .68 + nx * len * bend * .8, y: S.y + dy * .68 + ny * len * bend * .8 };
  const f = (n) => n.toFixed(1);
  a.line.setAttribute('d', `M${f(S.x)},${f(S.y)} C${f(c1.x)},${f(c1.y)} ${f(c2.x)},${f(c2.y)} ${f(E.x)},${f(E.y)}`);
  const ang = Math.atan2(E.y - c2.y, E.x - c2.x), hl = clamp(len * .14, 12, 22);
  const p = (d) => `${f(E.x - hl * Math.cos(ang + d))},${f(E.y - hl * Math.sin(ang + d))}`;
  a.head.setAttribute('d', `M${p(-.5)} L${f(E.x)},${f(E.y)} L${p(.5)}`);
  a.g.style.setProperty('--len', Math.ceil(a.line.getTotalLength()) + 2);
}
function makeArrow(i) {
  const g = document.createElementNS(SVG_NS, 'g');
  g.setAttribute('class', 'arrow'); g.style.setProperty('--i', i);
  const line = document.createElementNS(SVG_NS, 'path'); line.setAttribute('class', 'arrow__line');
  const head = document.createElementNS(SVG_NS, 'path'); head.setAttribute('class', 'arrow__head');
  g.append(line, head); arrowLayer.appendChild(g);
  return { g, line, head, i };
}

const SLOTS = [
  { s: [-.74,-.8],  e: [-1.8,-1.28], l: [-1.88,-1.4],  at: 'translate(-50%,-100%)', origin: '50% 100%', bend: .24 },
  { s: [.74,-.8],   e: [1.8,-1.28],  l: [1.88,-1.4],   at: 'translate(-50%,-100%)', origin: '50% 100%', bend: -.24 },
  { s: [1.06,-.3],  e: [1.9,-.72],   l: [2.0,-.76],    at: 'translate(0,-50%)',     origin: '0% 50%',   bend: .22 },
  { s: [-1.06,-.3], e: [-1.9,-.72],  l: [-2.0,-.76],   at: 'translate(-100%,-50%)', origin: '100% 50%', bend: -.22 },
  { s: [.98,1.0],   e: [2.1,1.22],   l: [2.2,1.22],    at: 'translate(0,-50%)',     origin: '0% 50%',   bend: -.22 },
  { s: [-.98,1.0],  e: [-2.1,.72],   l: [-2.2,.7],     at: 'translate(-100%,-50%)', origin: '100% 50%', bend: .22 },
];

const menu = MENU.slice(0, SLOTS.length).map((item, i) => {
  const arrow = makeArrow(i);
  const btn = el('button', 'label');
  btn.type = 'button'; btn.textContent = item.label; btn.tabIndex = -1;
  btn.style.setProperty('--i', i); btn.style.setProperty('--at', SLOTS[i].at); btn.style.setProperty('--origin', SLOTS[i].origin);
  btn.addEventListener('click', () => runAction(item.action));
  labelsEl.appendChild(btn);
  return { item, arrow, btn, slot: SLOTS[i] };
});
const lookArrow = makeArrow(menu.length);
const lookNote = el('span', 'label label--note', 'switch my look');
lookNote.style.setProperty('--i', menu.length); lookNote.style.setProperty('--at', 'translate(-50%,0)');
labelsEl.appendChild(lookNote);
const backBtn = el('button', 'label label--back', '× Close');
backBtn.type = 'button'; backBtn.tabIndex = -1;
backBtn.style.setProperty('--at', 'translate(-50%, 0)'); // centre on the mascot's x (was missing → pill sat right of centre)
backBtn.addEventListener('click', () => setMode('idle'));
labelsEl.appendChild(backBtn);

// ── bursts (socials + projects) ──
const initials = (n) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
let backdropsBuilt = null;

function makeBurst(kind, items) {
  const box = el('div', 'burst');
  const chips = items.map((item, i) => {
    const chip = el(item.url && !item.onClick ? 'a' : 'button', `chip chip--${kind}`);
    if (item.onClick) { chip.type = 'button'; chip.addEventListener('click', (e) => { e.stopPropagation(); item.onClick(chip); }); }
    else if (item.url) { chip.href = item.url; chip.target = '_blank'; chip.rel = 'noopener noreferrer'; }
    else { chip.type = 'button'; chip.addEventListener('click', () => showToast(`${item.label} — add its link in js/config.js`)); }
    chip.tabIndex = -1;
    chip.setAttribute('aria-label', item.label);
    chip.dataset.tip = item.label;
    chip.style.setProperty('--i', i); chip.style.setProperty('--n', items.length);
    chip.style.setProperty('--brand', item.color || '#888');
    const hex = (item.color || '').replace('#', '');
    if (hex.length === 6 && parseInt(hex.slice(0, 2), 16) + parseInt(hex.slice(2, 4), 16) + parseInt(hex.slice(4, 6), 16) < 120) chip.classList.add('chip--dark');
    chip.appendChild(el('span', `chip__face${item.mono ? ' chip__face--mono' : ''}`, item.face));
    chip.addEventListener('click', () => sfx.click());
    box.appendChild(chip);
    return chip;
  });
  burstsEl.appendChild(box);
  return { box, chips };
}

const bursts = {
  projects: makeBurst('project', PROJECTS.map((p, i) => ({
    label: p.name, color: p.color, mono: !p.logo,
    face: p.logo ? `<img src="${esc(p.logo)}" alt="" draggable="false">` : esc(initials(p.name)),
    onClick: (chip) => handleProjectTap(i, chip),
    url: p.url,
  }))),
};

// ── project backdrops (circular reveal from the chip + pill card) ──
const backdropsEl = $('#backdrops');
const pcard = el('div', 'pcard');
pcard.innerHTML = '<span class="pcard__name"></span><span class="pcard__about"></span><a class="pcard__visit" target="_blank" rel="noopener noreferrer">Visit</a><button class="pcard__close" type="button" aria-label="Close project">×</button>';
stage.appendChild(pcard);
const pName = pcard.querySelector('.pcard__name'), pAbout = pcard.querySelector('.pcard__about'),
      pVisit = pcard.querySelector('.pcard__visit'), pClose = pcard.querySelector('.pcard__close');
let openProject = -1, projectSwitchTimer = 0;
function markProjectSwitching() {
  stage.classList.add('is-project-switching');
  clearTimeout(projectSwitchTimer);
  projectSwitchTimer = setTimeout(() => stage.classList.remove('is-project-switching'), 650);
}
const backdropEls = [];

function seeded(i, k) { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5; return x - Math.floor(x); }

function buildBackdrop(p, idx) {
  const bd = el('div', `backdrop bd-${p.style || 'night'}`);
  bd.style.setProperty('--c', p.color);
  if (p.style === 'sunny') {
    bd.appendChild(el('i', 'bd-sun'));
    for (let k = 0; k < 14; k++) {
      const o = el('i', 'bd-orb');
      const s = 10 + seeded(idx, k) * 26;
      o.style.cssText = `left:${seeded(idx, k + 20) * 94}%;width:${s}px;height:${s}px;bottom:-60px;animation-duration:${9 + seeded(idx, k + 40) * 10}s;animation-delay:-${seeded(idx, k + 60) * 12}s;--sway:${(seeded(idx, k + 80) - .5) * 90}px`;
      bd.appendChild(o);
    }
  } else if (p.style === 'grid') {
    bd.appendChild(el('i', 'bd-planet'));
    const floor = el('div', 'bd-floor'); floor.appendChild(el('div', 'bd-gridfloor')); bd.appendChild(floor);
  } else {
    for (let k = 0; k < 60; k++) {
      const s = el('i', 'bd-star');
      s.style.cssText = `left:${seeded(idx, k) * 100}%;top:${seeded(idx, k + 30) ** 1.4 * 55}%;animation-delay:-${seeded(idx, k + 50) * 4}s`;
      bd.appendChild(s);
    }
    bd.appendChild(el('div', 'bd-glow'));
    const city = el('svg', 'bd-city');
    city.setAttribute('viewBox', '0 0 1440 320'); city.setAttribute('preserveAspectRatio', 'none');
    let buildings = '';
    for (let x = 0, b = 0; x < 1440; b++) {
      const bw = 50 + seeded(idx, b + 90) * 90, bh = 90 + seeded(idx, b + 120) * 190;
      buildings += `<rect x="${x}" y="${320 - bh}" width="${bw - 6}" height="${bh}" fill="#0a0a1e"/>`;
      for (let wy = 320 - bh + 14; wy < 306; wy += 22) for (let wx = x + 10; wx < x + bw - 16; wx += 18)
        if (seeded(idx, wx * 3 + wy) > .55) buildings += `<rect x="${wx}" y="${wy}" width="8" height="11" fill="#ffd98a" opacity="${.35 + seeded(idx, wx + wy) * .6}"/>`;
      x += bw;
    }
    city.innerHTML = buildings;
    bd.appendChild(city);
  }
  backdropsEl.appendChild(bd);
  return bd;
}

// Single tap/click = preview (backdrop + top Visit card).
// Fast second tap/click on the same project = open its link directly.
let lastProjectTap = { i: -1, t: 0 };
function handleProjectTap(i, el) {
  const now = performance.now();
  if (lastProjectTap.i === i && now - lastProjectTap.t < 400) {
    lastProjectTap = { i: -1, t: 0 };
    sfx.swap();
    window.open(PROJECTS[i].url, '_blank', 'noopener');
    return;
  }
  lastProjectTap = { i, t: now };
  toggleBackdrop(i, el);
}
function syncProjectRows() {
  document.querySelectorAll('.project-row').forEach((r, j) => r.classList.toggle('is-active', j === openProject));
}

function toggleBackdrop(i, chip) {
  if (!backdropEls.length) PROJECTS.forEach((p, j) => backdropEls.push(buildBackdrop(p, j)));
  const bd = backdropEls[i];
  const cr = chip.getBoundingClientRect(), sr = stage.getBoundingClientRect();
  bd.style.setProperty('--o', `${((cr.left + cr.width / 2 - sr.left) / sr.width * 100).toFixed(1)}% ${((cr.top + cr.height / 2 - sr.top) / sr.height * 100).toFixed(1)}%`);
  const was = openProject;
  backdropEls.forEach((b, j) => b.classList.toggle('is-on', j === i && was !== i));
  openProject = was === i ? -1 : i;
  if (openProject >= 0) {
    pName.textContent = PROJECTS[i].name;
    pAbout.textContent = PROJECTS[i].about;
    pVisit.href = PROJECTS[i].url || '#';
    pcard.classList.add('is-on');
    sfx.swap();
  } else { pcard.classList.remove('is-on'); sfx.close(); }
  syncProjectRows();
  markProjectSwitching();
}
function closeBackdrop() {
  backdropEls.forEach((b) => b.classList.remove('is-on'));
  openProject = -1; pcard.classList.remove('is-on');
  syncProjectRows();
  markProjectSwitching();
}
pClose.addEventListener('click', () => { closeBackdrop(); setMode('idle'); });

// Mobile project list: icon + heading + description per project.
// Tap = preview (backdrop + top Visit card); double-tap = open the link.
const projectListEl = $('#projectList');
PROJECTS.forEach((p, i) => {
  const row = el('button', 'project-row');
  row.type = 'button';
  row.style.setProperty('--i', i);
  row.style.setProperty('--brand', p.color);
  row.setAttribute('aria-label', `${p.name} — ${p.about}. Tap for preview, double tap to open the site`);
  const face = p.logo ? `<img src="${esc(p.logo)}" alt="" draggable="false">` : esc(initials(p.name));
  row.innerHTML =
    `<span class="project-row__icon${p.logo ? '' : ' project-row__icon--mono'}">${face}</span>` +
    `<span class="project-row__text"><strong>${esc(p.name)}</strong><small>${esc(p.about)}</small></span>` +
    `<span class="project-row__go" aria-hidden="true">›</span>`;
  row.addEventListener('click', (e) => { e.stopPropagation(); handleProjectTap(i, row); });
  projectListEl.appendChild(row);
});

// ── toast ──
function showToast(text) {
  toast.textContent = text; toast.classList.add('is-on');
  clearTimeout(showToast.t);
  showToast.t = setTimeout(() => toast.classList.remove('is-on'), 1900);
}

// ── About / Contact panels ──
async function copyEmail() {
  sfx.click();
  try { await navigator.clipboard.writeText(CONTACT.email); showToast('Email copied'); }
  catch { window.location.href = `mailto:${CONTACT.email}`; }
}
function renderPanel(kind) {
  const up = (s) => SITE.uppercase === false ? s : s.toUpperCase();
  if (kind === 'about') {
    panelLeft.innerHTML = '<p class="bgpanel__kicker">About</p>' +
      `<h2 class="bgpanel__big" data-fit>${ABOUT.headline.map((l) => `<span>${esc(up(l))}</span>`).join('')}</h2>`;
    panelRight.innerHTML = ABOUT.text.map((p) => `<p class="bgpanel__text">${esc(p)}</p>`).join('');
  } else {
    const at = CONTACT.email.indexOf('@');
    const user = at > 0 ? CONTACT.email.slice(0, at) : CONTACT.email;
    const host = at > 0 ? CONTACT.email.slice(at) : '';
    const part = (t) => `<button class="bgpanel__big" data-fit type="button" aria-label="Copy email ${esc(CONTACT.email)}">${esc(up(t))}</button>`;
    panelLeft.innerHTML = '<p class="bgpanel__kicker">Contact</p>' + part(user);
    // Glass "Email me" button → Gmail compose with this address pre-filled in To:
    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(CONTACT.email)}`;
    const mailIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>';
    panelRight.innerHTML = part(host) + '<span class="bgpanel__note">click to copy</span>' +
      `<a class="bgpanel__mailbtn" href="${esc(gmailUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Email ${esc(CONTACT.email)} on Gmail">${mailIcon}Email me</a>`;
    panel.querySelectorAll('button.bgpanel__big').forEach((b) => b.addEventListener('click', copyEmail));
    panelRight.querySelector('.bgpanel__mailbtn')?.addEventListener('click', () => sfx.click());
  }
}
const isPanelMode = (m) => m === 'about' || m === 'contact';
const isBurstMode = (m) => m === 'projects';

function layoutPanel() {
  const { w, h, U, hx, narrow } = G;
  let leftW, rightW;
  if (narrow) {
    leftW = rightW = w - 48;
  } else {
    const gap = Math.max(1.05 * U, G.half + 10);
    leftW = rightW = Math.max(150, w / 2 - gap - 40);
    panel.style.setProperty('--side-left-edge', (hx - gap).toFixed(1) + 'px');
    panel.style.setProperty('--side-right-edge', (hx + gap).toFixed(1) + 'px');
  }
  panel.style.setProperty('--side-w', leftW.toFixed(1) + 'px');
  // fit the big type to the width beside the mascot
  const fits = [...panel.querySelectorAll('[data-fit]')];
  let size = narrow ? h * .09 : h * .19;
  for (const f of fits) {
    f.style.fontSize = '100px';
    const avail = f.closest('.bgpanel__side--left') ? leftW : rightW;
    size = Math.min(size, 100 * avail / (f.scrollWidth || 1));
  }
  for (const f of fits) f.style.fontSize = size.toFixed(1) + 'px';

  // Position by MEASURED block heights (transforms don't affect offsetHeight):
  // desktop — both blocks share a top line, clamped below the nav pill and the
  // moon/sun so text never slides underneath them; phone — blocks stack
  // sequentially (headline block, then text block) with a real gap, never overlapping.
  const lh = panelLeft.offsetHeight || 0, rh = panelRight.offsetHeight || 0;
  if (!lh && !rh) return;
  if (narrow) {
    const srTop = stage.getBoundingClientRect().top;
    const moonB = (document.querySelector('.celestial')?.getBoundingClientRect().bottom || srTop) - srTop;
    const start = Math.max(112, moonB + 26);
    // centre the whole stack in the free space above the shrunken mascot
    const totalH = lh + 30 + rh;
    const leftTop = start + Math.max(0, (h * .62 - start - totalH) * .35);
    const rightTop = leftTop + lh + 30;
    panelLeft.style.setProperty('--side-y', (leftTop + lh / 2).toFixed(1) + 'px');
    panelRight.style.setProperty('--side-y', (rightTop + rh / 2).toFixed(1) + 'px');
  } else {
    const srTop = stage.getBoundingClientRect().top;
    const moonB = (document.querySelector('.celestial')?.getBoundingClientRect().bottom || srTop) - srTop;
    const safeTop = Math.max(104, moonB + 18);
    const safeBottom = h - 28;
    const maxH = Math.max(lh, rh);
    let topY = G.nameY - maxH / 2;
    topY = clamp(topY, safeTop, Math.max(safeTop, safeBottom - maxH));
    panelLeft.style.setProperty('--side-y', (topY + lh / 2).toFixed(1) + 'px');
    panelRight.style.setProperty('--side-y', (topY + rh / 2).toFixed(1) + 'px');
  }
}

// ── modes ──
function setMenu(on) {
  if (menuOpen === on) return;
  menuOpen = on;
  for (const m of menu) {
    m.arrow.g.classList.toggle('is-on', on);
    m.btn.classList.toggle('is-on', on);
    m.btn.tabIndex = on ? 0 : -1;
  }
  lookArrow.g.classList.toggle('is-on', on);
  lookNote.classList.toggle('is-on', on);
  if (on) {
    hint.classList.add('is-gone');
    menu.forEach((_, i) => setTimeout(() => menuOpen && sfx.pop(i), i * 80 + 40));
  }
}
function scheduleHide() { if (menuOpen && !hideTimer) hideTimer = setTimeout(() => { hideTimer = 0; setMenu(false); }, 260); }
function cancelHide() { clearTimeout(hideTimer); hideTimer = 0; }

function setMode(next) {
  if (next === mode) return;
  navEl.classList.remove('is-open'); navMore.setAttribute('aria-expanded', 'false'); // tapping a menu row always closes the panel
  if (next !== 'projects') closeBackdrop();
  mode = next;
  stage.dataset.mode = next;
  setMenu(false);
  hint.classList.add('is-gone');
  for (const [name, { box, chips }] of Object.entries(bursts)) {
    const on = name === next;
    box.classList.toggle('is-open', on);
    chips.forEach((c) => (c.tabIndex = on ? 0 : -1));
    if (on) chips.forEach((_, i) => setTimeout(() => mode === name && sfx.pop(i + 2), i * 70 + 180));
  }
  history.replaceState(null, '', next === 'idle' ? location.pathname + location.search : `#${next}`);
  if (isPanelMode(next)) {
    panel.dataset.kind = next;
    renderPanel(next); layoutPanel();
    panel.classList.remove('is-open'); void panel.offsetWidth;
    panel.classList.add('is-open');
  } else panel.classList.remove('is-open');
  backBtn.classList.toggle('is-on', next !== 'idle');
  backBtn.tabIndex = next !== 'idle' ? 0 : -1;
  document.querySelectorAll('.nav__links button').forEach((b) => b.classList.toggle('is-active', b.dataset.action === next));
  if (next === 'idle') sfx.close();
}
function runAction(action) {
  sfx.click();
  if (action === 'home') setMode('idle');
  else if (isBurstMode(action) || isPanelMode(action)) setMode(mode === action ? 'idle' : action);
  else if (/^https?:/.test(action)) window.open(action, '_blank', 'noopener');
}

// mobile nav
const navEl = $('#nav'), navMore = $('#navMore');
const setNavOpen = (open) => {
  navEl.classList.toggle('is-open', open);
  navMore.setAttribute('aria-expanded', String(open));
  navMore.setAttribute('aria-label', open ? 'Close the menu' : 'Open the menu');
};
navMore.addEventListener('click', (e) => { e.stopPropagation(); setNavOpen(!navEl.classList.contains('is-open')); sfx.click(); });
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.nav')) setNavOpen(false); });
document.querySelectorAll('.nav [data-action]').forEach((b) => b.addEventListener('click', () => { setNavOpen(false); runAction(b.dataset.action); }));

// ── layout ──
function layout() {
  const w = stage.clientWidth, h = stage.clientHeight - 72; // visible height (stage extends 72px below the fold)
  if (!w || !h) return;
  const narrow = w <= 760;
  G.narrow = narrow; G.w = w; G.h = h;

  // giant name size first (mobile mascot sizing depends on where the name sits)
  stage.style.setProperty('--name-size', '100px');
  const natural = big.firstElementChild?.offsetWidth || 1;
  const nameSize = Math.min(100 * w * (narrow ? .88 : .93) / natural, h * .5);
  stage.style.setProperty('--name-size', nameSize.toFixed(1) + 'px');
  const sr = stage.getBoundingClientRect();
  let nameY = null;
  if (narrow) {
    const navB = document.querySelector('.nav')?.getBoundingClientRect().bottom || 74;
    const pr = picker.getBoundingClientRect();
    // below the picker strip (+ its caption), centred on the name's own height
    nameY = Math.max(navB + 34, pr.bottom - sr.top + 30) + nameSize * .45;
  }

  // mascot size (--m-size is the portrait HEIGHT; width = .75 × height, see CSS).
  // Phones: big close crop — the top of the hair (19% down the portrait, plus the
  // portrait pushed ~4% below the visible bottom so its lower edge never shows)
  // tucks just behind the name: divisor = 1 - .19 - .04 = .77.
  const size = narrow
    ? Math.round(clamp((h - (nameY + nameSize * .12)) / .77, h * .58, h * .94))
    : Math.round(clamp(h * .96, 440, 960));
  stage.style.setProperty('--m-size', size + 'px');
  void mascotEl.offsetHeight;
  const mr = mascotEl.getBoundingClientRect();
  const mx = mr.left - sr.left + mr.width / 2;
  const headYpx = mr.top - sr.top + mr.height * .395; // eye line in the portrait
  Object.assign(G, {
    size: mr.height, U: mr.width * .18, hx: mx, hy: headYpx,
    top: mr.top - sr.top, bottom: Math.min(h, mr.bottom - sr.top), half: mr.width * .5,
  });
  const { U, hx, hy } = G;
  const kx = Math.min(1, (w / 2 - (narrow ? 60 : 110)) / (2.6 * U));

  if (!narrow) nameY = G.top + size * .395 - U * .62;
  G.nameY = nameY;
  stage.style.setProperty('--name-y', nameY.toFixed(1) + 'px');
  big.style.setProperty('--spot', Math.round(clamp(nameSize * .75, 140, 320)) + 'px');
  if (stage.classList.contains('name-ready')) buildGlass();

  // menu arrows + labels
  for (const m of menu) {
    const { s, e, l, bend } = m.slot;
    drawArrow(m.arrow, { x: hx + s[0] * U, y: hy + s[1] * U }, { x: hx + e[0] * U * kx, y: hy + e[1] * U }, bend);
    m.btn.style.left = (hx + l[0] * U * kx).toFixed(1) + 'px';
    m.btn.style.top = (hy + l[1] * U).toFixed(1) + 'px';
  }
  if (narrow) for (const m of menu) {
    const r = m.btn.getBoundingClientRect();
    if (!r.width) continue;
    const shift = Math.max(0, 6 - r.left) - Math.max(0, r.right - (w - 6));
    if (shift) m.btn.style.left = (parseFloat(m.btn.style.left) + shift).toFixed(1) + 'px';
  }
  // picker arrow
  const ring = pickerRing.getBoundingClientRect();
  const S = { x: hx - .82 * U, y: hy + 1.12 * U };
  const rr = ring.width / 2 + 16;
  const E = { x: ring.left - sr.left + ring.width / 2 + rr * .74, y: ring.top - sr.top + ring.height / 2 + rr * .68 };
  const showLook = !narrow && LOOKS.length > 1 && S.x - E.x > 1.2 * U;
  lookArrow.g.style.display = showLook ? '' : 'none';
  lookNote.style.display = showLook ? '' : 'none';
  if (showLook) {
    drawArrow(lookArrow, S, E, .16);
    const mid = lookArrow.line.getPointAtLength(lookArrow.line.getTotalLength() * .5);
    lookNote.style.left = mid.x.toFixed(1) + 'px'; lookNote.style.top = (mid.y + 12).toFixed(1) + 'px';
  }

  backBtn.style.left = hx + 'px'; backBtn.style.top = (h - 62) + 'px';
  hint.textContent = narrow ? 'tap me' : 'hover me';
  hint.style.left = (hx + 1.0 * U).toFixed(1) + 'px';
  hint.style.top = (hy - 1.05 * U).toFixed(1) + 'px';

  // bursts fan
  const cx = hx, cy = hy + .3 * U;
  burstsEl.style.left = cx + 'px'; burstsEl.style.top = cy + 'px';
  const chip = narrow ? clamp(w * .15, 44, 60) : clamp(U * .78, 80, 124);
  burstsEl.style.setProperty('--chip', chip.toFixed(0) + 'px');
  for (const { chips } of Object.values(bursts)) {
    if (narrow) {
      const n = chips.length, gap = n > 1 ? Math.min(chip * 1.5, (w - 24 - chip) / (n - 1)) : 0;
      chips.forEach((node, i) => {
        node.style.setProperty('--tx', ((i - (n - 1) / 2) * gap).toFixed(1) + 'px');
        node.style.setProperty('--ty', (nameY - cy).toFixed(1) + 'px');
      });
      continue;
    }
    const R = Math.max(2.35 * U, G.half + chip * 1.15);
    const Rx = Math.min(R, w / 2 - chip / 2 - 30);
    const topChip = chips.length % 2 === 1 && chips.length > 1 ? chips.length - 1 : -1;
    const sides = topChip < 0 ? chips.length : chips.length - 1;
    const perSide = [Math.ceil(sides / 2), Math.floor(sides / 2)];
    chips.forEach((node, i) => {
      if (i === topChip) {
        node.style.setProperty('--tx', '0px');
        // keep the top chip clear of the nav pill on short screens
        const topTy = Math.max(-(1.55 * U + chip * .9), 96 + chip / 2 - cy);
        node.style.setProperty('--ty', topTy.toFixed(1) + 'px');
        return;
      }
      const side = i % 2, row = Math.floor(i / 2), rows = perSide[side];
      const step = Math.min(.62, 1.9 / Math.max(1, rows));
      const a = (row - (rows - 1) / 2) * step;
      node.style.setProperty('--tx', ((side ? 1 : -1) * Math.cos(a) * Rx).toFixed(1) + 'px');
      node.style.setProperty('--ty', (Math.sin(a) * R).toFixed(1) + 'px');
    });
  }

  layoutPanel();
}

// ── pointer ──
const ptr = { x: 0, y: 0, t: -1e9, inside: false, type: 'mouse' };
const overMascot = (x, y) => Math.hypot(x - G.hx, y - G.hy) < 1.12 * G.U ||
  (Math.abs(x - G.hx) < .9 * G.half && y > G.hy + .6 * G.U && y < G.bottom);

window.addEventListener('pointermove', (e) => {
  const r = stage.getBoundingClientRect();
  ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top;
  ptr.t = performance.now(); ptr.inside = true; ptr.type = e.pointerType || 'mouse';
  const inStage = ptr.y >= 0 && ptr.y <= r.height;
  stage.classList.toggle('is-over-mascot', inStage && overMascot(ptr.x, ptr.y));
  const br = big.getBoundingClientRect();
  big.style.setProperty('--mx', (e.clientX - br.left).toFixed(0) + 'px');
  big.style.setProperty('--my', (e.clientY - br.top).toFixed(0) + 'px');
  if (ptr.type !== 'mouse' || mode !== 'idle') return;
  const { U } = G;
  const tall = (G.bottom - G.top) / 2;
  const nx = ptr.x - G.hx, ny = ptr.y - (G.top + G.bottom) / 2;
  const near = (nx / Math.max(1.5 * U, .9 * G.half)) ** 2 + (ny / Math.max(1.7 * U, tall)) ** 2 < 1;
  const far = (nx / Math.max(4 * U, G.half + 2.4 * U)) ** 2 + (ny / Math.max(3 * U, tall + 1.3 * U)) ** 2 > 1;
  const blocked = !!e.target.closest?.('.picker,.nav');
  if (near && inStage && !blocked) { cancelHide(); setMenu(true); }
  else if (far || !inStage) scheduleHide();
  else cancelHide();
}, { passive: true });
document.documentElement.addEventListener('mouseleave', () => { ptr.inside = false; scheduleHide(); });

function boopMascot() {
  sfx.boop();
  if (!reduced()) squashEl.animate([
    { transform: 'scale(1,1)' },
    { transform: 'scale(1.08,.9)', offset: .18, easing: 'ease-out' },
    { transform: 'scale(.96,1.06)', offset: .45, easing: 'ease-in-out' },
    { transform: 'scale(1.02,.98)', offset: .72, easing: 'ease-in-out' },
    { transform: 'scale(1,1)' },
  ], { duration: 420, easing: 'linear' });
}
stage.addEventListener('click', (e) => {
  if (e.target.closest('.label,.chip,.project-row,.picker,.nav,.bgpanel__side > *, .pcard')) return;
  const r = stage.getBoundingClientRect();
  const x = e.clientX - r.left, y = e.clientY - r.top;
  if (overMascot(x, y)) {
    boopMascot();
    if (mode !== 'idle') setMode('idle');
    else if (ptr.type !== 'mouse') setMenu(!menuOpen);
    else setMenu(true);
  } else if (mode !== 'idle') setMode('idle');
  else if (ptr.type !== 'mouse') setMenu(false);
});
mascotEl.addEventListener('focus', () => { if (mode === 'idle') setMenu(true); });
mascotEl.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); boopMascot(); } });
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (mode !== 'idle') setMode('idle');
  else setMenu(false);
});

// ── day / night ──
const root = document.documentElement;
const isDay = () => root.dataset.sky === 'day';
const skyBtn = $('#skyToggle'), celestial = $('#celestial');
function paintSky() {
  skyBtn.setAttribute('aria-label', isDay() ? 'Switch to night mode' : 'Switch to day mode');
  celestial.setAttribute('aria-label', isDay() ? 'The sun: click for night' : 'The moon: click for day');
  celestial.title = isDay() ? 'Click the sun for night' : 'Click the moon for day';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isDay() ? '#7ea8d8' : '#03050b');
}
function fitMoon() {
  const w = stage.clientWidth, h = Math.max(stage.clientHeight - 72, 520), k = Math.max(w / 1280, h / 720);
  root.style.setProperty('--moon-x', ((w - 1280 * k) * .5 + 925 * k).toFixed(0) + 'px');
  root.style.setProperty('--moon-y', ((h - 720 * k) * .75 + 100 * k).toFixed(0) + 'px');
  root.style.setProperty('--sun-drop', ((575 - 100) * k + 120).toFixed(0) + 'px');
}
function setSky(next) {
  root.dataset.sky = next;
  try { localStorage.setItem('sky', next); } catch {}
  paintSky();
  applyTheme(LOOKS[currentLook]?.id || 'classic', false, false);
  setTimeout(() => { layout(); fitMoon(); }, 60);
}
let skyBusy = false;
function toggleSky() {
  if (skyBusy) return;
  sfx.swap();
  const toDay = !isDay();
  if (reduced()) return setSky(toDay ? 'day' : 'night');
  skyBusy = true;
  root.classList.add(toDay ? 'sky-sunrise' : 'sky-sunset');
  if (toDay) setSky('day'); else setTimeout(() => setSky('night'), 2100);
  setTimeout(() => { root.classList.remove('sky-sunrise', 'sky-sunset'); skyBusy = false; }, toDay ? 2600 : 4400);
}
skyBtn.addEventListener('click', toggleSky);
celestial.addEventListener('click', toggleSky);
paintSky();

// sound toggle
const soundBtn = $('#soundToggle');
function paintSound() {
  soundBtn.setAttribute('aria-pressed', String(!isMuted()));
  soundBtn.setAttribute('aria-label', isMuted() ? 'Sound off' : 'Sound on');
}
soundBtn.addEventListener('click', () => { setMuted(!isMuted()); paintSound(); sfx.click(); });
paintSound();

// ── built-in pull-to-refresh (touch) ──
// The app-shell layout (clipped stage) makes Chrome's native pull-to-refresh
// unreliable, so track a downward pull that starts in the top part of the
// screen (but not on buttons, links, or the picker list) and reload on release.
const pullEl = $('#pullRefresh');
const pullText = pullEl.querySelector('.ptr__text');
let ptrStartY = null, ptrDy = 0;
stage.addEventListener('touchstart', (e) => {
  const t = e.touches[0];
  if (!t || t.clientY > innerHeight * .4 || e.target.closest('button, a, .picker__list')) return;
  ptrStartY = t.clientY; ptrDy = 0;
}, { passive: true });
stage.addEventListener('touchmove', (e) => {
  if (ptrStartY == null) return;
  ptrDy = e.touches[0].clientY - ptrStartY;
  if (ptrDy <= 8) return;
  e.preventDefault();
  const pull = Math.min(ptrDy * .5, 92);
  pullEl.style.opacity = String(Math.min(1, ptrDy / 40));
  pullEl.style.transform = `translate(-50%, ${pull - 14}px)`;
  const ready = ptrDy >= 85;
  pullEl.classList.toggle('is-ready', ready);
  pullText.textContent = ready ? 'Release to refresh' : 'Pull to refresh';
}, { passive: false });
const endPull = () => {
  if (ptrStartY == null) return;
  const reload = ptrDy >= 85;
  ptrStartY = null; ptrDy = 0;
  pullEl.style.opacity = '0';
  pullEl.classList.remove('is-ready');
  if (reload) location.reload();
};
stage.addEventListener('touchend', endPull);
stage.addEventListener('touchcancel', endPull);

// ── look picker (wheel) ──
const pickerName = $('#pickerName'), pickerCount = $('#pickerCount');
const pad2 = (n) => String(n).padStart(2, '0');
let pickerReady = false, itemEls = [], itemH = 0, hzCache = null, listPos = 0;
const isHz = () => hzCache ?? (hzCache = getComputedStyle(pickerList).overflowY === 'hidden');
const itemSize = () => itemH || (itemH = itemEls[0]?.offsetHeight || 0) || 74;
const swing = { v: 0, angle: 0, lastPos: 0, lastT: 0 };

function paintPicker() {
  const hz = isHz(), size = itemSize();
  const pos = hz ? pickerList.scrollLeft : pickerList.scrollTop;
  const R = size / Math.sin(15 * Math.PI / 180);
  itemEls.forEach((node, i) => {
    const d = (i * size - pos) / size, ad = Math.abs(d);
    const a = clamp(d, -4, 4) * 15 * Math.PI / 180;
    const along = R * Math.sin(a) - d * size;
    const away = -R * (1 - Math.cos(a));
    const scale = Math.max(.5, 1 - ad * .2);
    const turn = d * 15 * .8 + swing.angle * Math.min(1, ad + .35);
    node.style.transform = hz
      ? `translate(${along.toFixed(1)}px,${away.toFixed(1)}px) rotate(${-turn.toFixed(2)}deg) scale(${scale.toFixed(3)})`
      : `translate(${away.toFixed(1)}px,${along.toFixed(1)}px) rotate(${turn.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
    node.style.opacity = Math.max(.12, 1 - ad * .4);
    node.setAttribute('aria-selected', String(i === currentLook));
  });
  return clamp(Math.round(pos / size), 0, itemEls.length - 1);
}
function swingPicker(now) {
  const pos = listPos;
  const dt = Math.max(1, now - swing.lastT || 16);
  swing.lastT = now;
  const speed = ((pos - swing.lastPos) / dt) * 16;
  swing.lastPos = pos;
  if (reduced()) return;
  swing.v += (clamp(speed * .9, -14, 14) - swing.angle) * .16;
  swing.v *= .78; swing.angle += swing.v;
  if (Math.abs(swing.angle) > .05 || Math.abs(swing.v) > .05) paintPicker();
  else if (swing.angle !== 0) { swing.angle = 0; paintPicker(); }
}
function showVariant(i, animate = true) {
  const dir = i > currentLook ? 1 : -1;
  currentLook = i;
  pickerName.textContent = LOOKS[i].label;
  pickerCount.textContent = `${pad2(i + 1)} / ${pad2(LOOKS.length)}`;
  applyTheme(LOOKS[i].theme || LOOKS[i].id, false);
  if (animate && !reduced()) {
    // Compositor-only dip (opacity/transform): animating a blur filter over the
    // full-size portrait was the main source of switch lag on low-end phones.
    mascotEl.animate([
      { opacity: 1, transform: 'translateX(-50%) translateY(0) scale(1)' },
      { opacity: .25, transform: `translateX(-50%) translateY(${-dir * 3}%) scale(.975)`, offset: .2 },
      { opacity: 1, transform: 'translateX(-50%) translateY(0) scale(1)' },
    ], { duration: 620, easing: 'cubic-bezier(.22,1,.36,1)' });
  }
  if (isPanelMode(mode)) { renderPanel(mode); layoutPanel(); }
}
function scrollToVariant(i, smooth = true) {
  i = clamp(i, 0, LOOKS.length - 1);
  pickerList.scrollTo({ [isHz() ? 'left' : 'top']: i * itemSize(), behavior: smooth ? 'smooth' : 'instant' });
}
let swapTimer = 0, pickerScrollTimer = 0;
pickerList.addEventListener('scroll', () => {
  // while scrolling: pause the name float + star canvas so nothing competes with the gesture
  pickerScrollHold = true;
  stage.classList.add('is-picker-scrolling');
  clearTimeout(pickerScrollTimer);
  pickerScrollTimer = setTimeout(() => { pickerScrollHold = false; stage.classList.remove('is-picker-scrolling'); }, 160);
  listPos = isHz() ? pickerList.scrollLeft : pickerList.scrollTop;
  const idx = paintPicker();
  if (!pickerReady || idx === currentLook) return;
  showVariant(idx);
  paintPicker();
  sfx.tick();
  pickerRing.classList.remove('is-tick'); void pickerRing.offsetWidth; pickerRing.classList.add('is-tick');
  clearTimeout(swapTimer); swapTimer = setTimeout(() => sfx.swap(), 170);
}, { passive: true });
pickerList.addEventListener('keydown', (e) => {
  const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
  if (!step) return;
  e.preventDefault(); scrollToVariant(currentLook + step);
});
LOOKS.forEach((v, i) => {
  const b = el('button', 'picker__item');
  b.type = 'button'; b.setAttribute('role', 'option'); b.setAttribute('aria-label', v.label); b.tabIndex = -1;
  const thumb = el('span', 'picker__thumb');
  if (v.thumb) { thumb.textContent = ''; thumb.style.backgroundImage = `url("${v.thumb}")`; thumb.style.backgroundSize = 'cover'; }
  if (v.id === 'sketch') thumb.style.background = 'radial-gradient(circle at 50% 38%, #e8e0cc 0 30%, #8a7f68 31% 62%, #4a4234 63% 100%)';
  b.appendChild(thumb);
  b.addEventListener('click', () => scrollToVariant(i));
  pickerList.appendChild(b);
});
itemEls = [...pickerList.children];
stage.classList.toggle('has-one-look', LOOKS.length < 2);

// ── canvas: night stars + meteors (over the painted night sky) ──
const nightCv = $('#nightSky');
let stars = [], meteors = [], nextMeteor = 4, clockT = 0;
function sizeCanvas(cv) {
  const dpr = Math.min(devicePixelRatio || 1, innerWidth <= 760 ? 1.5 : 2), r = cv.getBoundingClientRect();
  cv.width = Math.max(1, Math.round(r.width * dpr)); cv.height = Math.max(1, Math.round(r.height * dpr));
  return { dpr, w: r.width, h: r.height };
}
let nightSize = null;
function initStars() {
  if (!nightSize) return;
  const { w, h } = nightSize;
  stars = Array.from({ length: Math.round(w * h / 5200) }, () => ({
    x: Math.random() * w, y: Math.pow(Math.random(), 1.5) * h * .72,
    s: Math.random() < .07 ? 1.6 + Math.random() * 1.4 : .6 + Math.random() * .8,
    a: .35 + Math.random() * .65, sp: .6 + Math.random() * 2.2, ph: Math.random() * 6.28,
  }));
}
function drawNight(dt) {
  if (isDay() || !nightSize) return;
  const g = nightCv.getContext('2d'), { dpr, w, h } = nightSize;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  const fade = Math.min(1, clockT / 3 + .25);
  for (const s of stars) {
    const a = s.a * (.55 + .45 * Math.sin(clockT * s.sp + s.ph)) * fade;
    g.globalAlpha = a; g.fillStyle = '#eaf6ff';
    g.fillRect(s.x, s.y, s.s, s.s);
    if (s.s > 1.8) { g.globalAlpha = a * .5; g.beginPath(); g.arc(s.x, s.y, s.s * 2.2, 0, 6.29); g.fill(); }
  }
  g.globalAlpha = 1;
  if (clockT > nextMeteor && !reduced()) {
    nextMeteor = clockT + 5 + Math.random() * 7;
    const dir = Math.random() < .5 ? -1 : 1, sp = 420 + Math.random() * 300, ang = .3 + Math.random() * .25;
    meteors.push({ x: w * (.15 + Math.random() * .7), y: h * (.05 + Math.random() * .25), vx: Math.cos(ang) * sp * dir, vy: Math.sin(ang) * sp, life: 0, max: .7 + Math.random() * .4 });
  }
  meteors = meteors.filter((m) => (m.life += dt) < m.max);
  g.lineCap = 'round';
  for (const m of meteors) {
    const a = Math.sin(Math.PI * clamp(m.life / m.max, 0, 1));
    m.x += m.vx * dt; m.y += m.vy * dt;
    const tx = m.x - m.vx * .16, ty = m.y - m.vy * .16;
    const gr = g.createLinearGradient(tx, ty, m.x, m.y);
    gr.addColorStop(0, 'rgba(160,220,255,0)'); gr.addColorStop(1, `rgba(235,250,255,${.85 * a})`);
    g.strokeStyle = gr; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(tx, ty); g.lineTo(m.x, m.y); g.stroke();
  }
}
function sizeCanvases() {
  nightSize = sizeCanvas(nightCv);
  initStars();
}

// ── frame loop: smoothed cursor → lean/parallax, blink, canvases, picker swing ──
const ptrSm = { x: 0, y: 0 };
let frameNo = 0, pickerScrollHold = false;
let lastNow = performance.now(), blinkAt = 2.5, blinkT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - lastNow) / 1000 || 0.016);
  lastNow = now; clockT += dt;

  const idle = !ptr.inside || now - ptr.t > 4000;
  let lx = 0, ly = 0;
  if (!idle) {
    lx = clamp((ptr.x - G.hx) / (G.w * .4), -1, 1);
    ly = clamp((ptr.y - G.hy) / (G.h * .45), -1, 1);
  }
  const k = 1 - Math.exp(-dt * 6);
  ptrSm.x += (lx - ptrSm.x) * k; ptrSm.y += (ly - ptrSm.y) * k;

  const setVar = (node, name, val) => { if (node._v?.[name] !== val) { node._v ||= {}; node._v[name] = val; node.style.setProperty(name, val); } };
  setVar(big, '--px', (-ptrSm.x * 16).toFixed(1) + 'px');
  setVar(big, '--py', (-ptrSm.y * 9).toFixed(1) + 'px');
  setVar(mascotEl, '--lean-x', (ptrSm.x * G.U * .045).toFixed(1) + 'px');
  setVar(mascotEl, '--lean-y', (ptrSm.y * G.U * .03).toFixed(1) + 'px');
  setVar(mascotEl, '--lean-r', (ptrSm.x * 1.8).toFixed(2) + 'deg');

  // pupils follow cursor + blink
  blinkAt -= dt;
  if (blinkAt <= 0) { blinkT = .14; blinkAt = 2.4 + Math.random() * 3.4; }
  if (blinkT > 0) blinkT -= dt;
  const sy = blinkT > 0 ? .12 : 1;
  for (const p of pupils) p.style.transform = `translate(${(ptrSm.x * 5).toFixed(1)}px,${(ptrSm.y * 3.5).toFixed(1)}px) scaleY(${sy})`;

  // star canvas at half rate, and paused while the picker scrolls or a project backdrop is changing
  if (!pickerScrollHold && !stage.classList.contains('is-project-switching') && ++frameNo % 2 === 0) drawNight(dt * 2);
  swingPicker(now);
}

// boiling hand-drawn lines while the menu is open
const turbs = document.querySelectorAll('#rough feTurbulence, #roughText feTurbulence');
let seedI = 1;
setInterval(() => {
  if (!menuOpen || reduced()) return;
  seedI = (seedI % 5) + 1;
  turbs.forEach((t, kk) => t.setAttribute('seed', String(seedI + kk * 7)));
}, 160);

// ── boot ──
let resizeRaf = 0;
window.addEventListener('resize', () => {
  itemH = 0; hzCache = null; fitMoon();
  cancelAnimationFrame(resizeRaf);
  resizeRaf = requestAnimationFrame(() => { layout(); sizeCanvases(); scrollToVariant(currentLook, false); paintPicker(); });
});
document.fonts?.ready.then(() => { layout(); buildGlass(); });
// preload every look's display font while idle, so switching never waits on a download
['400 80px Anton', '900 80px "Londrina Solid"'].forEach((f) => document.fonts?.load(f).catch(() => {}));
// If a display font finishes loading late, refit everything once (the name
// is measured with fallback metrics until then and can overflow the edges).
let lateFontTimer = 0;
document.fonts?.addEventListener?.('loadingdone', () => {
  clearTimeout(lateFontTimer);
  lateFontTimer = setTimeout(() => layout(), 60);
});

applyTheme(LOOKS[0].id, true);
fitMoon();
sizeCanvases();
layout();
showVariant(0, false);
scrollToVariant(0, false);
paintPicker();
requestAnimationFrame(() => { pickerReady = true; });
requestAnimationFrame(frame);
requestAnimationFrame(() => requestAnimationFrame(() => stage.classList.add('is-ready')));

function fromHash() {
  const a = location.hash.slice(1);
  if (isBurstMode(a) || isPanelMode(a)) setMode(a);
}
window.addEventListener('hashchange', fromHash);
fromHash();
