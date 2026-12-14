'use strict';
/* =====================================================================
   Utilities
   ===================================================================== */
const $ = s => document.querySelector(s);
const rnd = (lo, hi) => Math.floor(Math.random() * (hi - lo + 1)) + lo;
const pick = a => a[rnd(0, a.length - 1)];
function shuffle(a){ for (let i = a.length - 1; i > 0; i--){ const j = rnd(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const nzr = (lo, hi) => { let v = rnd(lo, hi); while (v === 0) v = rnd(lo, hi); return v; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const MIN = '−';
const nf = v => String(v).replace('-', MIN);
const co = n => (n === 1 ? '' : (n === -1 ? MIN : nf(n)));
function expr(terms){
  let out = '', first = true;
  for (const [c, v] of terms){
    if (c === 0) continue;
    const mag = Math.abs(c), cs = (v && mag === 1) ? '' : String(mag);
    if (first){ out += (c < 0 ? MIN : '') + cs + v; first = false; }
    else out += (c < 0 ? ' ' + MIN + ' ' : ' + ') + cs + v;
  }
  return first ? '0' : out;
}
const poly = (a, b, c) => expr([[a, 'x²'], [b, 'x'], [c, '']]);
const cpx = (re, im) => {
  if (im === 0) return nf(re);
  const mag = Math.abs(im), ri = (mag === 1) ? '' : String(mag);
  if (re === 0) return (im < 0 ? MIN : '') + ri + 'i';
  return nf(re) + (im < 0 ? ' ' + MIN + ' ' : ' + ') + ri + 'i';
};
const inner = h => (h === 0 ? 'x' : `x ${h > 0 ? MIN : '+'} ${Math.abs(h)}`);
const vertexForm = (a, h, k) => `y = ${co(a)}(${inner(h)})²` + (k === 0 ? '' : ` ${k > 0 ? '+' : MIN} ${Math.abs(k)}`);
const sols = (p, q) => `x = ${nf(p)} or x = ${nf(q)}`;
const pairKey = (p, q) => [p, q].sort((x, y) => x - y).join(',');

function mc(g){
  const uniq = [];
  const push = s => { s = String(s); if (!uniq.includes(s)) uniq.push(s); };
  push(g.correct);
  g.others.forEach(push);
  while (uniq.length < 4) uniq.push(uniq.length === 3 ? 'Cannot be determined' : 'None of these');
  const opts = shuffle(uniq.slice(0, 4));
  return {
    category: g.category, prompt: g.prompt, options: opts,
    correctIndex: opts.indexOf(String(g.correct)),
    explanation: g.explanation, graph: g.graph || null
  };
}

/* =====================================================================
   Graph rendering (canvas, light theme)
   ===================================================================== */
const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

/* =====================================================================
   Theme (light/dark/system + accent): persisted in localStorage
   ===================================================================== */
let themePref = 'light', accentName = 'indigo';
try {
  themePref = localStorage.getItem('sb-theme') || 'light';
  accentName = localStorage.getItem('sb-accent') || 'indigo';
} catch {}
let _themeSeen = false;
function applyTheme(){
  const eff = themePref === 'system' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : themePref;
  document.documentElement.dataset.theme = eff;
  document.documentElement.dataset.accent = accentName;
  const l = $('#theme-toggle-l');
  if (l) l.textContent = eff === 'dark' ? 'Light mode' : 'Dark mode';
  const w = $('#theme-toggle .themewrap');
  if (w && _themeSeen){ w.classList.remove('pop'); void w.offsetWidth; w.classList.add('pop'); }
  if (_themeSeen && !matchMedia('(prefers-reduced-motion: reduce)').matches){
    const rt = document.documentElement;
    rt.classList.remove('sweep'); void rt.offsetWidth; rt.classList.add('sweep');
    clearTimeout(_sweepT);
    _sweepT = setTimeout(() => rt.classList.remove('sweep'), 750);
  }
  _themeSeen = true;
}
let _sweepT = 0;
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (themePref === 'system') applyTheme(); });

/* prog (0..1) draws the graph in stages: grid fades, axes and the axis of
   symmetry settle, the curve traces left-to-right with a pen dot, and the
   vertex pops last with an ease-out-back overshoot. Omitted prog = full. */
function drawParabola(canvas, a, h, k, prog){
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const xmin = -10, xmax = 10, ymin = -10, ymax = 10;
  const X = x => (x - xmin) / (xmax - xmin) * W;
  const Y = y => H - (y - ymin) / (ymax - ymin) * H;
  const pr = prog === undefined ? 1 : Math.min(1, Math.max(0, prog));
  const minor = cssVar('--track') || '#EFEDE5', major = cssVar('--line2') || '#E2DFD4';
  const accent = cssVar('--accent') || '#5147E8';
  ctx.fillStyle = cssVar('--sunken') || '#FCFBF8'; ctx.fillRect(0, 0, W, H);
  ctx.lineWidth = 1;
  ctx.globalAlpha = Math.min(1, pr * 2.4);
  for (let g = xmin; g <= xmax; g++){
    ctx.strokeStyle = (g % 5 === 0) ? major : minor;
    ctx.beginPath(); ctx.moveTo(X(g), 0); ctx.lineTo(X(g), H); ctx.stroke();
  }
  for (let g = ymin; g <= ymax; g++){
    ctx.strokeStyle = (g % 5 === 0) ? major : minor;
    ctx.beginPath(); ctx.moveTo(0, Y(g)); ctx.lineTo(W, Y(g)); ctx.stroke();
  }
  ctx.strokeStyle = major; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(X(0), 0); ctx.lineTo(X(0), H); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, Y(0)); ctx.lineTo(W, Y(0)); ctx.stroke();
  ctx.fillStyle = cssVar('--faint') || '#A5A193'; ctx.font = '11px Segoe UI, sans-serif';
  for (const t of [-10, -5, 5, 10]){
    ctx.fillText(String(t), X(t) + 2, Y(0) + 13);
    ctx.fillText(String(t), X(0) + 4, Y(t) - 3);
  }
  ctx.strokeStyle = accent; ctx.globalAlpha = Math.min(.4, Math.max(0, (pr - .2) * .8));
  ctx.setLineDash([5, 5]);
  ctx.beginPath(); ctx.moveTo(X(h), 0); ctx.lineTo(X(h), H); ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  const cEnd = Math.min(1, Math.max(0, (pr - .18) / .62));
  const pxE = Math.round(W * cEnd);
  ctx.strokeStyle = accent; ctx.lineWidth = 2.5;
  ctx.beginPath();
  let started = false;
  for (let px = 0; px <= pxE; px++){
    const x = xmin + (px / W) * (xmax - xmin);
    const y = a * (x - h) * (x - h) + k;
    if (y < ymin - 5 || y > ymax + 5){ started = false; continue; }
    if (!started){ ctx.moveTo(px, Y(y)); started = true; } else ctx.lineTo(px, Y(y));
  }
  ctx.stroke();
  if (pr > .18 && pr < .99 && cEnd < 1){
    const x = xmin + (pxE / W) * (xmax - xmin);
    const y = a * (x - h) * (x - h) + k;
    if (y >= ymin - 5 && y <= ymax + 5){
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(pxE, Y(y), 3.2, 0, Math.PI * 2); ctx.fill();
    }
  }
  const vp = Math.min(1, Math.max(0, (pr - .82) / .18));
  if (vp > 0){
    const c1 = 1.70158, c3 = c1 + 1, t = vp - 1;
    const s = 1 + c3 * t * t * t + c1 * t * t;
    ctx.fillStyle = cssVar('--vertex') || '#E8A13C';
    ctx.beginPath(); ctx.arc(X(h), Y(k), 4.5 * s, 0, Math.PI * 2); ctx.fill();
  }
}
function drawParabolaAnim(canvas, a, h, k, dur){
  if (!canvas) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches){ drawParabola(canvas, a, h, k); return; }
  const t0 = performance.now(), d = dur || 800;
  const tick = now => {
    const p = Math.min(1, (now - t0) / d), e = 1 - Math.pow(1 - p, 2.2);
    drawParabola(canvas, a, h, k, e);
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/* ---- math typography ----
   KaTeX-flavored typesetting without the dependency: real superscripts,
   true minus signs (not hyphens), italic single-letter variables. Applied at
   render time to prompts, options, and explanation steps. */
/* ---- graph derivation ----
   Parabola questions carry their picture in the text: vertex form
   y = a(x − h)² + k or standard form y = ax² + bx + c. graphFor prefers the
   stored graph object, then parses the equation out of the prompt and the
   correct option, so any equation-bearing question can be plotted. */
function parseVertexEq(raw){
  const n = String(raw).replace(/−/g, '-').replace(/\^2/g, '²').replace(/\s+/g, ' ');
  const num = s => { const v = parseFloat(s); return isFinite(v) ? v : 0; };
  const coef = s => {
    if (!s || s === '+') return 1;
    const v = parseFloat(s.replace(/[^0-9.]/g, ''));
    const mag = isFinite(v) && v ? v : 1;
    return s[0] === '-' ? -mag : mag;
  };
  let m = n.match(/y\s*=\s*(\+?-?\d*\.?\d*)\s*\(x\s*([+-])\s*(\d*\.?\d*)\s*\)²(?:\s*([+-])\s*(\d*\.?\d*))?/);
  if (m){
    const a = coef(m[1]);
    if (a) return { a, h: m[2] === '-' ? num(m[3]) : -num(m[3]), k: m[4] ? (m[4] === '-' ? -num(m[5]) : num(m[5])) : 0 };
  }
  m = n.match(/y\s*=\s*(\+?-?\d*\.?\d*)\s*x²\s*(?:([+-])\s*(\d*\.?\d*)\s*x)?\s*(?:([+-])\s*(\d*\.?\d*))?\s*(?=[.?,;:]|$)/);
  if (m){
    const a = coef(m[1]);
    if (!a) return null;
    const b = m[2] ? (m[2] === '-' ? -num(m[3]) : num(m[3])) : 0;
    const c = m[4] ? (m[4] === '-' ? -num(m[5]) : num(m[5])) : 0;
    return { a, h: -b / (2 * a), k: c - b * b / (4 * a) };
  }
  return null;
}
function graphFor(q){
  if (!q) return null;
  if (q.graph && Number.isFinite(q.graph.a)) return q.graph;
  const texts = [q.prompt, q.options && q.options[q.correctIndex], q.options || []].flat().filter(t => typeof t === 'string' && t);
  for (const t of texts){ const g = parseVertexEq(t); if (g) return g; }
  return null;
}

const MVAR = new Set('x y a b c h k m n p q r s t u v'.split(' '));
function mathHTML(raw){
  let s = esc(String(raw));
  s = s.replace(/\*\*\s*([23])\b/g, '^$1');
  s = s.replace(/\^\s*([23])\b/g, '<sup>$1</sup>');
  s = s.replace(/(^|[\s(=+−[])-(?=[\s\d(])/g, '$1−');
  s = s.replace(/([\w)])-([\w(])/g, (m, a, b) => (/\d/.test(a + b) ? a + '−' + b : m));
  s = s.replace(/\b([a-zA-Z])\b/g, m => MVAR.has(m) ? '<em>' + m + '</em>' : m);
  return s;
}

/* Chat-style reveal: explanation steps type in one after another, like an
   assistant reply streaming. delayMs staggers the start (panel open slide). */
function chatReveal(list, delayMs = 150){
  if (!list) return;
  const lis = Array.from(list.children);
  lis.forEach(li => li.classList.add('step-hidden'));
  let d = delayMs;
  lis.forEach(li => {
    setTimeout(() => {
      const done = () => li.classList.remove('step-hidden', 'step-in');
      li.classList.add('step-in');
      li.addEventListener('animationend', done, { once: true });
      setTimeout(done, 700); /* throttled tabs never fire animationend — unstick anyway */
    }, d);
    d += 160 + Math.min(li.textContent.length * 7, 520);
  });
}

