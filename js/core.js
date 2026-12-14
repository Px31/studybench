'use strict';
/* =====================================================================
   API layer
   ===================================================================== */
async function jfetch(url, method = 'GET', body){
  const r = await fetch(url, method === 'GET' ? {} : { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error((await r.text()) || r.statusText);
  return r.json();
}
const API = {
  state: { library: [], tests: [], flashcards: [] },
  async refresh(){ this.state = await jfetch('/api/state'); },
  async post(col, item){ this.state[col] = await jfetch('/api/' + col, 'POST', item); return this.state[col][this.state[col].length - 1]; },
  async patch(col, id, patch){ this.state[col] = await jfetch(`/api/${col}/${id}`, 'PATCH', patch); },
  async del(col, id){ this.state[col] = await jfetch(`/api/${col}/${id}`, 'DELETE'); },
};
const lib = () => API.state.library.filter(x => !x.archived);
const archivedLib = () => API.state.library.filter(x => x.archived);
const tsts = () => API.state.tests.filter(x => !x.archived);
const archTests = () => API.state.tests.filter(x => x.archived);
const decks = () => API.state.flashcards;
const findItem = (col, id) => API.state[col].find(x => x.id === id);

/* =====================================================================
   AI agent mode: the app asks at first launch, and detects Claude via the
   MCP heartbeat (data/.ai_seen.json, exposed as aiSeen by /api/state).
   Offline ('no' or unanswered + no detection): question bank + standard
   explanations still work; Claude-prompt UI hides itself.
   ===================================================================== */
let AGENT = null;       // 'yes' | 'no' | null (never asked)
let AI_SEEN = null;     // heartbeat timestamp from the server
const AI_FRESH_MS = 24 * 3600e3;
const aiDetected = () => !!AI_SEEN && (Date.now() - new Date(AI_SEEN).getTime()) < AI_FRESH_MS;
function aiOn(){
  return AGENT === 'yes' || aiDetected();
}
function applyAgentClass(){
  document.body.classList.toggle('no-agent', !aiOn());
}
function setAgent(v){
  AGENT = v;
  try { localStorage.setItem('sb-agent', v); } catch {}
  applyAgentClass();
  render();
}
async function loadBank(){
  try { const b = await jfetch('/bank.json'); BANK = Array.isArray(b) ? b : (b.questions || []); }
  catch { BANK = []; }
}

/* =====================================================================
   Router / shell helpers
   ===================================================================== */
let route = { name: 'home' };
function go(name, params = {}){
  route = { name, ...params };
  render();
  window.scrollTo(0, 0);
}
let _navLast = null;
function drawIcon(btn){
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const els = [...btn.querySelectorAll('svg path, svg rect, svg circle')];
  els.forEach(el => {
    let len = 0;
    try { len = el.getTotalLength(); } catch { return; }
    if (!len) return;
    el.style.transition = 'none';
    el.style.strokeDasharray = len + ' ' + len;
    el.style.strokeDashoffset = len;
  });
  void btn.offsetWidth;
  els.forEach((el, i) => {
    el.style.transition = 'stroke-dashoffset .5s cubic-bezier(.3,0,.2,1) ' + (i * .045) + 's';
    el.style.strokeDashoffset = '0';
    setTimeout(() => { el.style.transition = ''; el.style.strokeDasharray = ''; el.style.strokeDashoffset = ''; }, 750 + i * 45);
  });
}
function render(){
  const active = { player: 'tests', results: 'tests', deck: 'flashcards' }[route.name] || route.name;
  /* active view highlight; settings maps to itself */
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.nav === active));
  const ab = document.querySelector('.nav-btn[data-nav="' + active + '"]');
  if (ab && active !== _navLast){ _navLast = active; drawIcon(ab); }
  $('#nav-lib-n').textContent = lib().length || '';
  $('#nav-tests-n').textContent = tsts().length || '';
  $('#nav-fc-n').textContent = decks().length || '';
  const v = $('#view');
  v.classList.remove('viewfade'); void v.offsetWidth; v.classList.add('viewfade');
  ({ home: viewHome, library: viewLibrary, tests: viewTests, flashcards: viewFlashcards,
     archive: viewArchive, settings: viewSettings,
     player: viewPlayer, results: viewResults, deck: viewDeck }[route.name] || viewHome)();
}

let toastT;
function toast(msg){
  const t = $('#toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastT);
  toastT = setTimeout(() => { t.hidden = true; }, 2400);
}
async function copyText(s){
  try { await navigator.clipboard.writeText(s); toast('Copied to clipboard'); }
  catch {
    const ta = document.createElement('textarea');
    ta.value = s; document.body.appendChild(ta); ta.select();
    document.execCommand('copy'); ta.remove(); toast('Copied to clipboard');
  }
}
/* ---- MCP client configs: first-launch wizard + Settings → Local AI ----
   The server reports its own install path in /api/state, so the snippets
   below always carry the exact math_platform_mcp.py path of this machine. */
const mcpScript = () => (API.state.install && API.state.install.mcp) || 'math_platform_mcp.py';
function claudeMcpConfig(){
  return JSON.stringify({ mcpServers: { 'math-platform': { command: 'python', args: [mcpScript()] } } }, null, 2);
}
function codexMcpConfig(){
  return `[mcp_servers.math-platform]\ncommand = "python"\nargs = ["${mcpScript().replace(/\\/g, '\\\\')}"]`;
}
const codexMcpCli = () => `codex mcp add math-platform -- python "${mcpScript()}"`;
function flashCopied(btn, text, restore = 'Copy config'){
  copyText(text);
  const t = btn.querySelector('.cg-t') || btn;
  btn.classList.add('copied'); t.textContent = 'Copied!';
  clearTimeout(btn._ct);
  btn._ct = setTimeout(() => { btn.classList.remove('copied'); t.textContent = restore; }, 1500);
}

function openModal(html, wide = false){
  const root = $('#modal-root');
  root.innerHTML = `<div class="overlay"><div class="panel ${wide ? 'wide' : ''}">${html}</div></div>`;
  root.querySelector('.overlay').addEventListener('mousedown', e => { if (e.target.classList.contains('overlay')) closeModal(); });
  document.addEventListener('keydown', modalEsc);
}
function closeModal(){
  $('#modal-root').innerHTML = '';
  document.removeEventListener('keydown', modalEsc);
}
function modalEsc(e){ if (e.key === 'Escape') closeModal(); }
function confirmModal(msg, label, fn){
  openModal(`
    <h2>Are you sure?</h2><div class="msub">${msg}</div>
    <div class="m-actions"><button class="btn ghost" id="mx">Cancel</button><button class="btn danger" id="my">${label}</button></div>`);
  $('#mx').onclick = closeModal;
  $('#my').onclick = async () => { closeModal(); await fn(); };
}
function topicChips(topics, max = 4){
  return (topics || []).slice(0, max).map(t => `<span class="topic">${esc(t)}</span>`).join('') +
    ((topics || []).length > max ? `<span class="topic plain">+${topics.length - max}</span>` : '');
}
const fmtDate = s => { try { return new Date(s).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }); } catch { return ''; } };
function row(attrs, title, meta){
  return `<div class="rowcard hoverable" ${attrs}><div class="grow"><h3>${esc(title)}</h3><div class="meta">${meta}</div></div></div>`;
}
function exportData(){
  const blob = new Blob([JSON.stringify(API.state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'studybench-export.json';
  a.click();
  URL.revokeObjectURL(a.href);
  toast('Backup downloaded');
}

/* =====================================================================
   Photo upload
   ===================================================================== */
const MAX_PHOTOS = 15;
const mediaUrl = n => '/data/media/' + encodeURIComponent(n);
const readAsDataUrl = f => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(r.result);
  r.onerror = () => rej(r.error);
  r.readAsDataURL(f);
});
async function uploadPhotos(files, existing = 0){
  const room = Math.max(0, MAX_PHOTOS - existing);
  const imgs = [...files].filter(f => f.type.startsWith('image/'));
  if (imgs.length > room){ toast(`Photo limit is ${MAX_PHOTOS}: keeping the first ${room}`); imgs.length = room; }
  const names = [];
  for (const f of imgs){
    const r = await jfetch('/api/media', 'POST', { name: f.name, data: await readAsDataUrl(f) });
    names.push(r.name);
  }
  return names;
}

/* =====================================================================
   Claude prompt templates
   ===================================================================== */
const GENERIC_PROMPT =
`Here is my study material:

<paste your notes / syllabus / exam text here>

Use the math-platform MCP server to add this to my Studybench platform:
1. Save it as a knowledge card (add_knowledge) with a good title and topics.
2. Generate a 30-question multiple-choice test from it (generate_test, num_questions=30) and save it.
Summarize both when done.`;

const testPrompt = (k, n) =>
`Use the math-platform MCP server: generate a ${n}-question multiple-choice practice test from knowledge card #${k.id} "${k.title}" (topics: ${(k.topics || []).join(', ')}) and save it to my Studybench platform. Summarize when done.`;

const researchPrompt = topic =>
`Use the math-platform MCP server: research the topic "${topic}" and add it to my Studybench platform.
1. Call research_topic("${topic}") to see what I already have and get the research plan.
2. Research the topic thoroughly (web search) and fill the gaps in the plan.
3. Call research_topic("${topic}", material=...) with the compiled material so it's saved as a knowledge card.
4. If the topic suits it, also make a flashcard deck from it with save_flashcards.`;

const deckPrompt = k =>
`Use the math-platform MCP server: create a flashcard deck from knowledge card #${k.id} "${k.title}" (15-25 cards as {front, back} pairs covering the key facts, formulas and traps). Save it with save_flashcards.`;

const explainPrompt = q =>
`Explain this Studybench test question in depth: what concept it tests, how to work it step by step, why each wrong option is tempting but incorrect, and one similar worked example:

QUESTION: ${q.prompt}

Options:
${q.options.map((o, i) => `  ${'ABCD'[i]}) ${o}`).join('\n')}
Correct answer: ${'ABCD'[q.correctIndex]}

The standard explanation says: ${q.explanation.join(' / ')}`;

const photoTestPrompt = (k, n = 15) =>
`Use the math-platform MCP server: build a multiple-choice practice test (up to ${n} questions) from knowledge card #${k.id} "${k.title}".
The card has ${((k.images || []).length)} photo${(k.images || []).length === 1 ? '' : 's'} of my study material (see its "images" field); the files live in the data/media folder of my Studybench install (same folder as this MCP server).
1. Read every photo and combine what they show with the card's text material.
2. Author up to ${n} multiple-choice questions from that material using the question schema (in the MCP server docs): cover what the photos cover, not just the text.
3. Save it with save_test(title, questions, knowledge_ids=[${k.id}]).
Summarize when done.`;

