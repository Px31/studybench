'use strict';
/* =====================================================================
   View: Home
   ===================================================================== */
function greeting(){
  const h = new Date().getHours();
  return h < 5 ? 'Burning the midnight oil' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}
let _homeStaged = false;
function viewHome(){
  const latest = tsts().slice(-1)[0];
  const recentT = tsts().slice(-3).reverse();
  const recentK = lib().slice(-3).reverse();
  const recentD = decks().slice(-3).reverse();
  const biggestD = decks().slice().sort((a, b) => b.cards.length - a.cards.length)[0];
  const stag = !_homeStaged;
  _homeStaged = true;
  const PR = progGet();
  const le = latest ? PR[latest.id] : null;
  const live = le && !le.done && le.q > 1;
  const started = live || !!(le && le.done);
  const due = biggestD ? biggestD.cards.filter(c => !c.learned).length : 0;
  const tstat = e => e && !e.done && e.q > 1 ? { cls: 'prog', txt: `${e.q} / ${e.n} answered` }
    : e && e.done ? { cls: e.best >= 70 ? 'good' : e.best >= 50 ? 'mid' : 'low', txt: `Best ${e.best}%` }
    : { cls: 'none', txt: 'Not started' };
  $('#view').innerHTML = `
    <div class="home${stag ? ' stag' : ''}">
    <div class="hero">
      <div class="day">${new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</div>
      <h1><i>✦</i> ${greeting()}.<br>What are we studying today?</h1>
      <div class="searchbar">
        <span class="spark">✦</span>
        <input id="home-search" type="text" placeholder="Search knowledge, tests, flashcards…" autocomplete="off">
        <button class="kbd sb-hint" id="sb-palette" title="Command palette">Ctrl K</button>
      </div>
      <div class="startgrid">
        ${latest ? `
        <div class="card hoverable primary" data-sact="resume">
          <div class="sact-i">▶</div>
          <h3>${started ? 'Resume test' : 'Start test'}</h3>
          <div class="sact-meta">
            <span class="sact-pill${live ? ' live' : ''}">${live ? `${le.q} / ${le.n} answered` : le && le.done ? `Best ${le.best}% · ${le.tries || 1} attempt${le.tries > 1 ? 's' : ''}` : 'Not started'}</span>
            ${live ? `<div class="sact-bar"><i style="width:${Math.round(le.q / le.n * 100)}%"></i></div>` : ''}
          </div>
          <div class="snippet">${esc(latest.title)}</div>
        </div>` : ''}
        <div class="card hoverable" data-sact="add">
          <div class="sact-i">＋</div>
          <h3>Add material</h3>
          <div class="sact-meta"></div>
          <div class="snippet">Paste notes, add topics, or snap photos of your book</div>
        </div>
        ${biggestD ? `
        <div class="card hoverable" data-sact="deck" data-d="${biggestD.id}">
          <div class="sact-i">▤</div>
          <h3>Study flashcards</h3>
          <div class="sact-meta">
            <span class="sact-pill${due ? ' live' : ''}">${due ? `${due} cards due` : `All ${biggestD.cards.length} learned`}</span>
          </div>
          <div class="snippet">${esc(biggestD.title)}</div>
        </div>` : ''}
        ${aiOn() ? `
        <div class="card hoverable" data-sact="research">
          <div class="sact-i">✦</div>
          <h3>Research a topic</h3>
          <div class="sact-meta"></div>
          <div class="snippet">Claude web-researches it and files the result in your library</div>
        </div>` : ''}
      </div>
      <div id="search-results" class="search-results"></div>
    </div>

    ${recentT.length ? `
    <div class="sect tight">
      <div class="sect-head"><h2>Recent tests</h2><a data-nav="tests">View all →</a></div>
      <div class="trows">${recentT.map(t => {
        const e = PR[t.id], st = tstat(e);
        return `
        <div class="trow" data-play="${t.id}">
          <div class="grow">
            <h3>${esc(t.title)}</h3>
            <div class="meta"><span class="badge ${esc(t.source || 'local')}">${esc(t.source || 'local')}</span><span>${t.questions.length} questions</span><span>${fmtDate(t.createdAt)}</span><span class="tstat ${st.cls}">${st.txt}</span></div>
            ${e && !e.done && e.q > 1 ? `<div class="sact-bar tbar"><i style="width:${Math.round(e.q / e.n * 100)}%"></i></div>` : ''}
          </div>
          <button class="btn ghost sm">${e && (e.done || e.q > 1) ? 'Review →' : 'Continue →'}</button>
        </div>`; }).join('')}
      </div>
    </div>` : ''}

    ${recentK.length || recentD.length ? `
    <div class="sect">
      <div class="sect-head"><h2>Your shelf</h2><a data-nav="library">Open library →</a></div>
      <div class="grid3">
        ${recentK.map(k => `
          <div class="card hoverable" data-open-k="${k.id}">
            <h3>${esc(k.title)}</h3>
            <div class="topics">${topicChips(k.topics)}</div>
            <div class="meta"><span class="badge ${esc(k.source)}">${esc(k.source)}</span><span>${fmtDate(k.createdAt)}</span></div>
          </div>`).join('')}
        ${recentD.map(d => {
          const dl = d.cards.filter(c => c.learned).length;
          return `
          <div class="card hoverable" data-deck="${d.id}">
            <h3>${esc(d.title)}</h3>
            <div class="shelf-foot">
              <div class="learnbar"><i style="width:${d.cards.length ? Math.round(dl / d.cards.length * 100) : 0}%"></i></div>
              <div class="meta"><span>${d.cards.length} cards</span><span>${dl} / ${d.cards.length} learned</span></div>
            </div>
          </div>`; }).join('')}
      </div>
    </div>` : `
    <div class="sect"><div class="empty">
      <h3>Nothing on the shelf yet</h3>
      <p>${aiOn() ? 'Paste your study material into Claude and ask it for a test, or add material here directly.' : 'Add your study material here. Tests generate right in the browser from the built-in question bank.'}</p>
      <button class="btn primary" id="empty-add">＋ Add material</button>
    </div></div>`}
    </div>
  `;
  if ($('#empty-add')) $('#empty-add').onclick = () => addKnowledgeModal();
  $('#view').querySelectorAll('[data-sact]').forEach(c => c.onclick = () => {
    const a = c.dataset.sact;
    if (a === 'resume') setupTestModal(latest);
    else if (a === 'add') addKnowledgeModal();
    else if (a === 'deck') openDeck(+c.dataset.d);
    else if (a === 'research') researchModal();
  });
  $('#view').querySelectorAll('[data-nav]').forEach(a => a.onclick = () => go(a.dataset.nav));
  $('#view').querySelectorAll('[data-play]').forEach(c => c.onclick = () => setupTestModal(findItem('tests', +c.dataset.play)));
  $('#view').querySelectorAll('[data-open-k]').forEach(c => c.onclick = () => knowledgeModal(+c.dataset.openK));
  $('#view').querySelectorAll('[data-deck]').forEach(c => c.onclick = () => openDeck(+c.dataset.deck));

  $('#sb-palette').onclick = () => commandPalette();
  $('#home-search').addEventListener('input', e => {
    const q = e.target.value.trim().toLowerCase();
    const box = $('#search-results');
    if (!q){ box.innerHTML = ''; return; }
    const hit = (s) => String(s || '').toLowerCase().includes(q);
    const K = lib().filter(k => hit(k.title) || (k.topics || []).some(hit) || hit(k.material));
    const T = tsts().filter(t => hit(t.title));
    const D = decks().filter(d => hit(d.title) || d.cards.some(c => hit(c.front)));
    let html = '';
    if (K.length) html += `<div class="overline">Knowledge</div>` + K.map(k => row(`data-sk="${k.id}"`, k.title, 'card #' + k.id)).join('');
    if (T.length) html += `<div class="overline">Tests</div>` + T.map(t => row(`data-st="${t.id}"`, t.title, `${t.questions.length} questions`)).join('');
    if (D.length) html += `<div class="overline">Flashcards</div>` + D.map(d => row(`data-sd="${d.id}"`, d.title, `${d.cards.length} cards`)).join('');
    box.innerHTML = html || `<div class="empty"><p>No matches for “${esc(q)}”.</p></div>`;
    box.querySelectorAll('[data-sk]').forEach(el => el.onclick = () => knowledgeModal(+el.dataset.sk));
    box.querySelectorAll('[data-st]').forEach(el => el.onclick = () => setupTestModal(findItem('tests', +el.dataset.st)));
    box.querySelectorAll('[data-sd]').forEach(el => el.onclick = () => openDeck(+el.dataset.sd));
  });
}

/* =====================================================================
   Modals: add knowledge / research / knowledge detail / quick test
   ===================================================================== */
function addKnowledgeModal(){
  let pending = [];
  openModal(`
    <h2>Add knowledge</h2>
    <div class="msub">Paste notes, snap photos of your book or handouts (up to ${MAX_PHOTOS}), or both.${aiOn() ? ' Claude can also add cards via the MCP server.' : ''}</div>
    <div class="field"><label>Title</label><input type="text" id="f-title" placeholder="e.g. Unit 4: Quadratics"></div>
    <div class="field"><label>Topics (comma separated)</label><input type="text" id="f-topics" placeholder="quadratics, complex numbers, …"></div>
    <div class="field"><label>Material</label><textarea id="f-material" placeholder="Paste your learning material here… (optional if you add photos)"></textarea></div>
    <div class="field"><label>Photos (up to ${MAX_PHOTOS})</label>
      <input type="file" id="f-photos" accept="image/*" multiple>
      <div class="thumbs" id="f-thumbs"></div>
    </div>
    <div class="m-actions">
      <button class="btn ghost" id="mx">Cancel</button>
      <button class="btn primary" id="fsave">Save knowledge</button>
    </div>`);
  const drawThumbs = () => {
    $('#f-thumbs').innerHTML = pending.map((f, i) => `
      <div class="thumb"><img src="${URL.createObjectURL(f)}" alt=""><button class="x" data-i="${i}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/></svg></button></div>`).join('');
    $('#f-thumbs').querySelectorAll('.x').forEach(b => b.onclick = () => { pending.splice(+b.dataset.i, 1); drawThumbs(); });
  };
  $('#f-photos').addEventListener('change', e => {
    pending = pending.concat([...e.target.files].filter(f => f.type.startsWith('image/')));
    if (pending.length > MAX_PHOTOS){ toast(`Photo limit is ${MAX_PHOTOS}`); pending.length = MAX_PHOTOS; }
    e.target.value = '';
    drawThumbs();
  });
  $('#mx').onclick = closeModal;
  $('#fsave').onclick = async () => {
    const title = $('#f-title').value.trim();
    const material = $('#f-material').value.trim();
    if (!title || (!material && !pending.length)){ toast('Title and material (or photos) are required'); return; }
    let images = [];
    if (pending.length){
      toast(`Uploading ${pending.length} photo${pending.length === 1 ? '' : 's'}…`);
      images = await uploadPhotos(pending);
    }
    const topics = $('#f-topics').value.split(',').map(s => s.trim()).filter(Boolean);
    await API.post('library', { title, material, topics, images, source: 'pasted', archived: false });
    closeModal(); toast('Knowledge saved'); render();
  };
}

function researchModal(){
  openModal(`
    <h2>Research a topic</h2>
    <div class="msub">Claude will research it and add the findings to your library through the MCP server.</div>
    <div class="field"><label>Topic</label><input type="text" id="f-topic" placeholder="e.g. Rational expressions"></div>
    <div class="promptbox" id="rp-box"></div>
    <div class="m-actions">
      <button class="btn ghost" id="mx">Cancel</button>
      <button class="btn primary" id="rcopy">Copy prompt for Claude</button>
    </div>`);
  const fill = () => { $('#rp-box').textContent = researchPrompt($('#f-topic').value.trim() || 'TOPIC'); };
  $('#f-topic').addEventListener('input', fill);
  fill();
  $('#mx').onclick = closeModal;
  $('#rcopy').onclick = () => copyText($('#rp-box').textContent);
}

function knowledgeModal(id){
  const k = findItem('library', id);
  if (!k) return;
  const imgs = k.images || [];
  const nTests = API.state.tests.filter(t => (t.knowledgeIds || []).includes(id)).length;
  openModal(`
    <h2>${esc(k.title)}</h2>
    <div class="msub"><span class="badge ${esc(k.source)}">${esc(k.source)}</span> &nbsp;added ${fmtDate(k.createdAt)} · ${nTests} test${nTests === 1 ? '' : 's'} from this card${k.archived ? ' · archived' : ''}${imgs.length ? ` · ${imgs.length} photo${imgs.length === 1 ? '' : 's'}` : ''}</div>
    <div class="topics" style="margin-bottom:14px">${(k.topics || []).map(t => `<span class="topic">${esc(t)}</span>`).join('')}</div>
    ${imgs.length ? `
    <div class="field"><label>Photos: click one to open full size</label>
      <div class="thumbs" id="k-thumbs">${imgs.map(n => `
        <div class="thumb"><a href="${mediaUrl(n)}" target="_blank"><img src="${mediaUrl(n)}" alt=""></a><button class="x" data-n="${esc(n)}" title="Remove photo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/></svg></button></div>`).join('')}
      </div>
    </div>` : ''}
    <div class="material">${esc(k.material) || '<i>No text material; this card is photos.</i>'}</div>
    <div class="field"><label>${imgs.length >= MAX_PHOTOS ? 'Photo limit reached' : `Add photos (up to ${MAX_PHOTOS})`}</label>
      <input type="file" id="k-photos" accept="image/*" multiple ${imgs.length >= MAX_PHOTOS ? 'disabled' : ''}>
    </div>
    <div class="m-actions">
      <button class="btn primary" id="kq">Quick test</button>
      ${aiOn() ? `<button class="btn ghost" id="kct">${imgs.length ? 'Photo test with Claude' : 'Test with Claude'}</button>
      <button class="btn ghost" id="kcf">Flashcards with Claude</button>` : ''}
      <button class="btn ghost" id="karch">${k.archived ? 'Restore' : 'Archive'}</button>
      <button class="btn ghost" id="kdel" style="color:var(--bad)">Delete</button>
    </div>`, true);
  $('#kq').onclick = () => quickTestModal(k);
  if ($('#kct')) $('#kct').onclick = () => copyText(imgs.length ? photoTestPrompt(k, 15) : testPrompt(k, 30));
  if ($('#kcf')) $('#kcf').onclick = () => copyText(deckPrompt(k));
  const refresh = () => { closeModal(); knowledgeModal(id); render(); };
  $('#k-photos').addEventListener('change', async e => {
    if (imgs.length >= MAX_PHOTOS){ toast(`Photo limit is ${MAX_PHOTOS}`); return; }
    const names = await uploadPhotos([...e.target.files], imgs.length);
    if (names.length){ await API.patch('library', id, { images: [...imgs, ...names] }); toast('Photos added'); }
    e.target.value = '';
    refresh();
  });
  $('#k-thumbs')?.querySelectorAll('.x').forEach(b => b.onclick = async () => {
    const n = b.dataset.n;
    try { await jfetch('/api/media/' + encodeURIComponent(n), 'DELETE'); } catch {}
    await API.patch('library', id, { images: imgs.filter(x => x !== n) });
    toast('Photo removed');
    refresh();
  });
  $('#karch').onclick = async () => { await API.patch('library', id, { archived: !k.archived }); toast(k.archived ? 'Restored' : 'Archived'); closeModal(); render(); };
  $('#kdel').onclick = () => confirmModal(`Delete “${esc(k.title)}” and its card permanently?`, 'Delete', async () => {
    for (const n of imgs){ try { await jfetch('/api/media/' + encodeURIComponent(n), 'DELETE'); } catch {} }
    await API.del('library', id);
    toast('Deleted'); render();
  });
}

function quickTestModal(k){
  const math = isMathTopics(k.topics);
  const photos = (k.images || []).length;
  const ai = aiOn();
  openModal(`
    <h2>Quick test</h2>
    <div class="msub">${esc(k.title)}${photos && !math && ai ? `: ${photos} photo${photos === 1 ? '' : 's'} on this card; Claude reads them and authors up to 15 questions.` : math ? '' : `: no built-in generators match these topics, so tests draw from the confirmed question bank${ai ? ' (or ask Claude to author them)' : ''}.`}</div>
    <div class="field"><label>Number of questions</label>
      <select id="f-count">${[10, 20, 30, 50].map(n => `<option ${n === 20 ? 'selected' : ''}>${n}</option>`).join('')}</select>
    </div>
    <div class="field"><label>…or custom</label><input type="text" id="f-custom" placeholder="e.g. 37" inputmode="numeric"></div>
    <div class="m-actions">
      <button class="btn ghost" id="mx">Cancel</button>
      ${ai && (math || photos) ? `<button class="btn ghost" id="qct">Copy Claude prompt</button>` : ''}
      <button class="btn primary" id="qgen">Generate & start</button>
    </div>`, true);
  $('#mx').onclick = closeModal;
  if ($('#qct')) $('#qct').onclick = () => {
    const n = +$('#f-custom').value || +$('#f-count').value;
    copyText((k.images || []).length ? photoTestPrompt(k, Math.min(n, 15)) : testPrompt(k, n));
  };
  $('#qgen').onclick = async () => {
    const n = Math.max(1, Math.min(200, +$('#f-custom').value || +$('#f-count').value));
    const qs = generateLocal(k.topics, n);
    if (!qs){ toast('No questions available: question bank empty and no generators matched'); return; }
    const t = await API.post('tests', { title: `${k.title}: ${qs.length} questions`, knowledgeIds: [k.id], numQuestions: qs.length, source: 'local', archived: false, questions: qs });
    closeModal();
    startPlayer(t);
  };
}

/* =====================================================================
   View: Library
   ===================================================================== */
function viewLibrary(){
  const items = lib();
  $('#view').innerHTML = `
    <div class="viewhead headrow">
      <div><div class="overline">Knowledge</div><h1>Library</h1><div class="sub">${items.length} card${items.length === 1 ? '' : 's'}: your raw material. Add it here, or let Claude add it.</div></div>
      <button class="btn primary" id="add-k">＋ Add knowledge</button>
    </div>
    ${items.length ? `<div class="grid3">${items.map(k => `
      <div class="card hoverable" data-ok="${k.id}">
        <h3>${esc(k.title)}</h3>
        <div class="topics">${topicChips(k.topics)}</div>
        <div class="snippet">${esc(k.material)}</div>
        <div class="meta"><span class="badge ${esc(k.source)}">${esc(k.source)}</span><span>${fmtDate(k.createdAt)}</span></div>
      </div>`).join('')}</div>`
    : `<div class="empty">
        <svg class="eic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6.4C10.1 5 7.4 4.3 4.3 4.3v13.3c3.1 0 5.8.7 7.7 2 1.9-1.3 4.6-2 7.7-2V4.3c-3.1 0-5.8.7-7.7 2Z"/><path d="M12 6.4v13.2"/></svg>
        <h3>The library is empty</h3>
        <p>Add material by pasting it here, or paste it into Claude and let the MCP server file it for you.</p>
        <button class="btn primary" id="add-k2">＋ Add knowledge</button>
      </div>`}
  `;
  $('#add-k').onclick = () => addKnowledgeModal();
  if ($('#add-k2')) $('#add-k2').onclick = () => addKnowledgeModal();
  $('#view').querySelectorAll('[data-ok]').forEach(c => c.onclick = () => knowledgeModal(+c.dataset.ok));
}

/* =====================================================================
   View: Tests
   ===================================================================== */
function viewTests(){
  const items = tsts();
  $('#view').innerHTML = `
    <div class="viewhead">
      <div class="overline">Practice</div><h1>Tests</h1>
      <div class="sub">${items.length} test${items.length === 1 ? '' : 's'}: generated here in the browser or by Claude through the MCP server.</div>
    </div>
    ${items.length ? items.slice().reverse().map(t => `
      <div class="rowcard">
        <div class="grow">
          <h3>${esc(t.title)}</h3>
          <div class="meta"><span class="badge ${esc(t.source || 'local')}">${esc(t.source || 'local')}</span><span>${t.questions.length} questions</span><span>${fmtDate(t.createdAt)}</span></div>
        </div>
        <div class="actions">
          <button class="btn soft sm" data-play="${t.id}">▶ Start</button>
          <button class="iconbtn" data-tarch="${t.id}" title="Archive"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.6" y="4.4" width="16.8" height="4.4" rx="1.3"/><path d="M5.4 8.8v9a2.2 2.2 0 0 0 2.2 2.2h8.8a2.2 2.2 0 0 0 2.2-2.2v-9"/><path d="M9.9 12.4h4.2"/></svg></button>
          <button class="iconbtn" data-tdel="${t.id}" title="Delete"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/></svg></button>
        </div>
      </div>`).join('')
    : `<div class="empty">
        <svg class="eic" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.8h10a2 2 0 0 1 2 2v12.4a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5.8a2 2 0 0 1 2-2Z"/><path d="M8.6 8.6h6.8M8.6 12.2h4"/><path d="m12.4 16.9 1.7 1.7 3.3-3.7"/></svg>
        <h3>No tests yet</h3>
        <p>Open a knowledge card and hit Quick test, or ask Claude: “make me a 30-question test on my Quadratics card”.</p>
        <button class="btn primary" id="go-lib">Open library</button>
      </div>`}
  `;
  if ($('#go-lib')) $('#go-lib').onclick = () => go('library');
  $('#view').querySelectorAll('[data-play]').forEach(b => b.onclick = () => setupTestModal(findItem('tests', +b.dataset.play)));
  $('#view').querySelectorAll('[data-tarch]').forEach(b => b.onclick = async () => {
    const t = findItem('tests', +b.dataset.tarch);
    await API.patch('tests', t.id, { archived: !t.archived }); toast(t.archived ? 'Test restored' : 'Test archived'); render();
  });
  $('#view').querySelectorAll('[data-tdel]').forEach(b => b.onclick = () => {
    const t = findItem('tests', +b.dataset.tdel);
    confirmModal(`Delete “${esc(t.title)}” permanently?`, 'Delete', async () => { await API.del('tests', t.id); toast('Deleted'); render(); });
  });
}

/* =====================================================================
   Test setup: full, structured (by category), or random
   ===================================================================== */
function setupTestModal(test){
  const qs = test.questions || [];
  if (!qs.length){ toast('This test has no questions yet'); go('tests'); return; }
  const counts = new Map();
  qs.forEach(q => counts.set(q.category, (counts.get(q.category) || 0) + 1));
  const cats = [...counts.entries()].map(([category, n]) => ({ category, n }));
  let mode = 'full';
  const sel = new Set(counts.keys());
  const selQ = new Set();
  let count = qs.length;
  openModal(`
    <h2>Start test</h2>
    <div class="msub">${esc(test.title)} · ${qs.length} questions</div>
    <div class="seg setup-seg">
      <button data-m="full" class="on">Full test</button>
      <button data-m="structured">Structured</button>
      <button data-m="picked">Picked</button>
      <button data-m="random">Random</button>
    </div>
    <div class="setup-pane" id="setup-pane"></div>
    <div class="setup-sum" id="setup-sum"></div>
    <div class="m-actions"><button class="btn ghost" id="setup-x">Cancel</button><button class="btn primary" id="setup-go">Start test</button></div>`);
  const pane = $('#setup-pane'), sum = $('#setup-sum'), goBtn = $('#setup-go');
  const refresh = () => {
    if (mode === 'full'){
      pane.innerHTML = `<div class="setup-note">Every question, in the order it was written.</div>
        <div class="setup-chips">${cats.map(c => `<span class="topic">${esc(c.category)} · ${c.n}</span>`).join('')}</div>`;
      sum.innerHTML = `<b>${qs.length}</b> questions · all categories`;
    } else if (mode === 'structured'){
      pane.innerHTML = `<div class="setup-note">Tick the categories you want to be tested on.</div>
        <div class="setup-cats">${cats.map(c => `
          <label class="setup-cat"><input type="checkbox" data-cat="${esc(c.category)}"${sel.has(c.category) ? ' checked' : ''}><span>${esc(c.category)}</span><span class="n">${c.n}</span></label>`).join('')}</div>
        <div class="setup-quick"><button class="btn ghost sm" id="sq-all">All</button><button class="btn ghost sm" id="sq-none">None</button></div>`;
      pane.querySelectorAll('[data-cat]').forEach(cb => cb.onchange = () => {
        if (cb.checked) sel.add(cb.dataset.cat); else sel.delete(cb.dataset.cat);
        refresh();
      });
      $('#sq-all').onclick = () => { cats.forEach(c => sel.add(c.category)); refresh(); };
      $('#sq-none').onclick = () => { sel.clear(); refresh(); };
      const n = cats.filter(c => sel.has(c.category)).reduce((a, c) => a + c.n, 0);
      sum.innerHTML = `<b>${n}</b> question${n === 1 ? '' : 's'} · ${sel.size} of ${cats.length} categories`;
      goBtn.disabled = n === 0;
    } else if (mode === 'picked'){
      pane.innerHTML = `<div class="setup-note">Tick the exact questions for another run — Clear starts you over.</div>
        <div class="setup-cats">${qs.map((q, i) => `
          <label class="setup-cat setup-q"><input type="checkbox" data-q="${i}"${selQ.has(i) ? ' checked' : ''}><span class="setup-qp">${esc(q.prompt)}</span><span class="n">${esc(q.category)}</span></label>`).join('')}</div>
        <div class="setup-quick"><button class="btn ghost sm" id="sq-all">All</button><button class="btn ghost sm" id="sq-clear">Clear</button></div>`;
      pane.querySelectorAll('[data-q]').forEach(cb => cb.onchange = () => {
        if (cb.checked) selQ.add(+cb.dataset.q); else selQ.delete(+cb.dataset.q);
        refresh();
      });
      $('#sq-all').onclick = () => { qs.forEach((q, i) => selQ.add(i)); refresh(); };
      $('#sq-clear').onclick = () => { selQ.clear(); refresh(); };
      sum.innerHTML = `<b>${selQ.size}</b> question${selQ.size === 1 ? '' : 's'} picked · of ${qs.length}`;
      goBtn.disabled = selQ.size === 0;
    } else {
      pane.innerHTML = `<div class="setup-note">Shuffled order, and a shuffled pick you choose — you won't know what's coming.</div>
        <div class="setup-range-row"><input type="range" id="setup-n" min="${Math.min(5, qs.length)}" max="${qs.length}" value="${count}"><span class="setup-nlabel">${count} of ${qs.length} questions</span></div>`;
      $('#setup-n').oninput = e => { count = +e.target.value; sum.innerHTML = `<b>${count}</b> of ${qs.length} questions · random order`; e.target.nextElementSibling.textContent = `${count} of ${qs.length} questions`; };
      sum.innerHTML = `<b>${count}</b> of ${qs.length} questions · random order`;
    }
    if (mode === 'full' || mode === 'random') goBtn.disabled = false;
  };
  document.querySelectorAll('.setup-seg button').forEach(b => b.onclick = () => {
    mode = b.dataset.m;
    document.querySelectorAll('.setup-seg button').forEach(x => x.classList.toggle('on', x === b));
    refresh();
  });
  $('#setup-x').onclick = closeModal;
  goBtn.onclick = () => { closeModal(); startPlayer(test, { mode, cats: [...sel], picked: [...selQ], count }); };
  refresh();
}

/* =====================================================================
   Player
   ===================================================================== */
let P = null;   // { test, qs, idx, answers, phase, opts }

/* Per-test study progress for the home dashboard: sb-prog = {id: {q, n, done, best, tries}} */
function progGet(){
  try { return JSON.parse(localStorage.getItem('sb-prog') || '{}') || {}; } catch { return {}; }
}
function progSet(id, patch){
  const all = progGet();
  all[id] = Object.assign(all[id] || {}, patch, { at: Date.now() });
  try { localStorage.setItem('sb-prog', JSON.stringify(all)); } catch {}
}

function startPlayer(test, opts = {}){
  if (!test || !test.questions || !test.questions.length){ toast('This test has no questions yet'); go('tests'); return; }
  let qs;
  try { qs = normalizeQuestions(freshQuestions(test)); }
  catch (e){ toast('Bad question data: ' + e.message); go('tests'); return; }
  if (opts.mode === 'structured'){
    const cats = new Set(opts.cats || []);
    const picked = qs.filter(q => cats.has(q.category));
    if (picked.length) qs = picked;
  }
  if (opts.mode === 'picked'){
    const pick = new Set(opts.picked || []);
    const chosen = qs.filter((q, i) => pick.has(i));
    if (chosen.length) qs = chosen;
  }
  if (opts.mode === 'random'){
    qs = shuffle(qs.slice());
    if (opts.count && opts.count < qs.length) qs = qs.slice(0, opts.count);
  }
  P = { test, qs, idx: 0, answers: new Array(qs.length).fill(null), phase: 'answer', donk: new Set(), recovered: new Set(), opts };
  progSet(test.id, { q: 1, n: qs.length, done: false });
  go('player');
}

function viewPlayer(){
  const { qs, idx } = P, q = qs[idx], n = qs.length;
  const gq = graphFor(q);
  const fresh = P.stagIdx !== idx;
  P.stagIdx = idx;
  $('#view').innerHTML = `
    <div class="progress-row">
      <div class="progress-track"><div class="progress-fill" id="bar" style="width:${idx / n * 100}%"></div></div>
      <div class="progress-label">Question ${idx + 1} of ${n}: ${esc(P.test.title)}${P.opts && P.opts.mode === 'structured' ? ' · structured' : P.opts && P.opts.mode === 'picked' ? ' · picked' : P.opts && P.opts.mode === 'random' ? ' · random' : ''}</div>
    </div>
    <div class="qcard" id="qcard">
      <span class="qcat">${esc(q.category)}</span>
      ${q.stem ? `<div class="qstem">${mathHTML(q.stem)}</div>` : ''}
      <div class="qtext">${mathHTML(q.prompt)}${gq ? `<div class="graphbox"><canvas width="360" height="360"></canvas><div class="cap">y-range: −10 to 10 · yellow dot = vertex · dashed line = axis of symmetry</div></div>` : ''}</div>
      <div class="options${fresh ? ' stagger' : ''}">${q.options.map((o, i) => `
        <button class="option" data-i="${i}"><span class="letter">${'ABCD'[i]}</span><span>${mathHTML(o)}</span><kbd class="kbd hint">${i + 1}</kbd></button>`).join('')}
      </div>
      <div class="learn-row">
        <button class="btn ghost sm" id="ihint">💡 Hint</button>
        <button class="btn ghost sm" id="idk">Skip / Don't know <kbd class="kbd">0</kbd></button>
        <button class="btn ghost sm" id="iexplain">Explain</button>
      </div>
      <div class="qactions"><button class="btn primary" id="submit" disabled>Submit<kbd class="kbd k-ent">↵</kbd></button></div>
      <div id="hint" class="slide"></div>
      <div id="fb"></div>
      <div id="explain" class="slide"></div>
      <div id="learn" hidden></div>
    </div>`;
  if (gq) drawParabolaAnim($('#qcard canvas'), gq.a, gq.h, gq.k);
  $('#ihint').onclick = () => toggleHint(q);
  $('#iexplain').onclick = () => toggleExplain(q);
  $('#idk').onclick = () => markDk();

  LN = null;
  let selected = null;
  const opts = [...document.querySelectorAll('#qcard > .options .option')];
  const submitBtn = $('#submit');
  opts.forEach(b => b.addEventListener('click', () => {
    if (P.phase !== 'answer') return;
    selected = +b.dataset.i;
    opts.forEach(o => o.classList.toggle('selected', o === b));
    submitBtn.disabled = false;
  }));
  submitBtn.addEventListener('click', () => { if (selected !== null) submitAnswer(selected); });

  document.onkeydown = e => {
    if (route.name !== 'player') return;
    if (P.phase === 'answer'){
      if (['1', '2', '3', '4'].includes(e.key)) opts[+e.key - 1].click();
      else if (e.key === '0') markDk();
      else if (e.key === 'Enter' && selected !== null) submitBtn.click();
    } else if (e.key === 'Enter'){ const nx = $('#next'); if (nx) nx.click(); }
  };
}

const ockSVG = () => '<svg class="ock" viewBox="0 0 24 24" aria-hidden="true"><path pathLength="24" d="m5.5 12.5 4.3 4.3L18.6 7.6"/></svg>';

function submitAnswer(choice){
  P.phase = 'feedback';
  P.answers[P.idx] = choice;
  const q = P.qs[P.idx];
  const right = choice === q.correctIndex;
  if (LN) closeLearn();
  document.querySelectorAll('#qcard > .options .option').forEach(b => {
    b.disabled = true;
    const i = +b.dataset.i;
    if (i === q.correctIndex){ b.classList.add('correct'); b.insertAdjacentHTML('beforeend', ockSVG()); }
    else if (i === choice) b.classList.add('wrong', 'shake');
    else b.classList.add('dim');
  });
  $('#submit').remove();
  feedbackPanel(right ? 'good' : 'bad');
}

/* "I don't know" flags the question (counts as wrong), reveals the answer,
   and drops straight into the walkthrough so a fresh similar problem can
   win it back. */
function markDk(){
  if (P.phase !== 'answer') return;
  P.phase = 'feedback';
  P.answers[P.idx] = null;
  P.donk.add(P.idx);
  const q = P.qs[P.idx];
  if (LN) closeLearn();
  document.querySelectorAll('#qcard > .options .option').forEach(b => {
    b.disabled = true;
    if (+b.dataset.i === q.correctIndex){ b.classList.add('correct'); b.insertAdjacentHTML('beforeend', ockSVG()); }
    else b.classList.add('dim');
  });
  const act = $('#submit');
  if (act) act.remove();
  feedbackPanel('dk');
  startLearn(q, true);
}

function feedbackPanel(kind){
  const q = P.qs[P.idx];
  const last = P.idx === P.qs.length - 1;
  const verdict =
    kind === 'good' ? '✓ Correct!' :
    kind === 'bad'  ? '✗ Not quite. The answer is ' + mathHTML(q.options[q.correctIndex]) :
                      '🤷 You flagged this one. The answer is ' + mathHTML(q.options[q.correctIndex]);
  $('#fb').innerHTML = `
    <div class="slide fb"><div class="fb-in">
      <div class="feedback ${kind}">
        <div class="verdict">${verdict}</div>
        <ol id="fbsteps">${q.explanation.map(s => `<li>${mathHTML(s)}</li>`).join('')}</ol>
      </div>
    </div></div>
    <div class="qactions"><button class="btn primary" id="next">${last ? 'See results →' : 'Next question →'}</button></div>`;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const s = $('#fb .slide');
    if (s) s.classList.add('open');
  }));
  chatReveal($('#fbsteps'), 220);
  $('#next').addEventListener('click', () => {
    if (last){
      let sc = 0; P.qs.forEach((q, i) => { if (P.answers[i] === q.correctIndex) sc++; });
      const prev = progGet()[P.test.id] || {};
      progSet(P.test.id, { q: P.qs.length, done: true, best: Math.max(prev.best || 0, Math.round(sc / P.qs.length * 100)), tries: (prev.tries || 0) + 1 });
      go('results');
    } else { P.idx++; P.phase = 'answer'; viewPlayer(); window.scrollTo(0, 0); progSet(P.test.id, { q: P.idx + 1, done: false }); }
  });
}

/* ---- Explanation panel under each question ----
   Standard: the question's own explanation steps. With an AI agent (user said
   yes, or Claude heartbeat detected): also offers a deeper AI explanation. */
function toggleExplain(q){
  const E = $('#explain');
  if (E.classList.contains('open')){ E.classList.remove('open'); return; }
  E.innerHTML = `
    <div class="ex-in">
      <div class="learn-head">💡 Explanation${aiOn() ? '' : ' (standard)'}</div>
      <ol class="explain-list" id="explist">${(q.explanation && q.explanation.length ? q.explanation : ['No steps recorded for this question.']).map(s => `<li>${mathHTML(s)}</li>`).join('')}</ol>
      <div class="learn-nav">
        <button class="btn ghost sm" id="exprac">🎯 Practice a similar problem</button>
        ${aiOn()
          ? `<button class="btn ghost sm" id="aiex">✨ Ask Claude for a deeper explanation</button>`
          : `<span class="learn-note">Standard explanation from the question's own math. Connect an AI agent (Settings → AI agent) for deeper walkthroughs.</span>`}
      </div>
    </div>`;
  E.classList.add('open');
  chatReveal($('#explist'), 150);
  const ae = $('#aiex');
  if (ae) ae.onclick = () => copyText(explainPrompt(q));
  $('#exprac').onclick = () => startPracticeFrom(q);
  E.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

/* ---- Hint: a pre-answer nudge (topic strategy or the first step) ---- */
const HINTS = [
  [/graph|parabola|vertex|axis/i, 'Read the vertex form y = a(x−h)² + k: the vertex is (h, k), and the sign inside the parentheses moves the other way.'],
  [/transform/i, 'Track the moves in order: h slides horizontal (opposite sign), k slides vertical, a stretches or flips.'],
  [/factor/i, 'Pull out the GCF first, then look for two numbers that multiply to c and add to b.'],
  [/square root/i, 'Isolate the squared term, take the root of both sides, and remember the ±.'],
  [/completing/i, 'Half the x-coefficient, square it, add to both sides; the left side collapses to a perfect square.'],
  [/rational|restrict/i, 'Factor top and bottom and cancel; restrictions are the values that make the denominator zero.'],
  [/complex|imaginary/i, 'i² = −1, so combine real with real and imaginary with imaginary, then write a + bi.'],
  [/radical/i, 'Pull perfect squares out of the radicand, then combine like radicals.'],
  [/quadrat|solve/i, 'Try factoring first, then square roots, then completing the square; pick the form that fits.'],
];
function hintText(q){
  const t = String(q.category || '') + ' ' + String(q.prompt || '');
  const h = HINTS.find(([r]) => r.test(t));
  return h ? h[1] : 'Write what the question gives you and what it asks for, then work one operation at a time.';
}
function toggleHint(q){
  const H = $('#hint');
  if (H.classList.contains('open')){ H.classList.remove('open'); return; }
  H.innerHTML = `
    <div class="hint-in">
      <div class="learn-head">💡 Hint: ${esc(q.category || 'this topic')}</div>
      <p class="hint-t">${esc(hintText(q))}</p>
    </div>`;
  H.classList.add('open');
}
function startPracticeFrom(q){
  LN = { origin: q, phase: 'practice', pq: makeSimilar(q), pp: null, reused: false, viaDk: false, nailed: false };
  if (!LN.pq){ LN.reused = true; LN.pq = q; }
  renderLearn();
  $('#learn').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

/* ---- Learn mode: "I don't understand" walkthrough + similar practice ---- */
let LN = null; // { origin, phase: 'steps'|'practice', si, pq, pp, reused, viaDk, nailed }

function startLearn(q, viaDk){
  LN = { origin: q, phase: 'steps', si: 0, pq: null, pp: null, reused: false, viaDk: !!viaDk, nailed: false };
  renderLearn();
  $('#learn').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function closeLearn(){
  LN = null;
  const L = $('#learn');
  if (L){ L.hidden = true; L.innerHTML = ''; }
}

function startPractice(){
  LN.phase = 'practice';
  LN.pp = null;
  LN.pq = makeSimilar(LN.origin);
  LN.reused = !LN.pq;
  if (!LN.pq) LN.pq = LN.origin;
  renderLearn();
}

function renderLearn(){
  const L = $('#learn');
  L.hidden = false;
  if (LN.phase === 'steps'){
    const q = LN.origin;
    const steps = (q.explanation && q.explanation.length) ? q.explanation : ['Work the problem one piece at a time.'];
    const last = LN.si >= steps.length - 1;
    L.innerHTML = `
      <div class="learn-head">🤔 Step-by-step walkthrough</div>
      ${steps.slice(0, LN.si + 1).map((s, i) => `
        <div class="learn-step"><div class="lstep-n">Step ${i + 1} of ${steps.length}</div><div class="lstep-t">${mathHTML(s)}</div></div>`).join('')}
      <div class="learn-nav">
        <button class="btn ghost sm" id="lclose">Back to the question</button>
        <button class="btn primary sm" id="lnext">${last ? 'Try a similar problem →' : 'Next step →'}</button>
      </div>`;
    $('#lclose').onclick = closeLearn;
    $('#lnext').onclick = () => { if (last) startPractice(); else { LN.si++; renderLearn(); } };
    return;
  }
  /* practice phase */
  const pq = LN.pq;
  const gq = graphFor(pq);
  const answered = LN.pp !== null;
  const right = answered && LN.pp === pq.correctIndex;
  if (answered && right && LN.viaDk && !LN.reused && !LN.nailed){
    const oi = P.qs.indexOf(LN.origin);
    if (oi >= 0) P.recovered.add(oi);
    LN.nailed = true;
  }
  L.innerHTML = `
    <div class="learn-head">🎯 Practice: ${LN.reused ? 'same problem, fresh eyes' : 'a fresh problem on ' + esc(pq.category)}</div>
    ${LN.reused ? '<div class="learn-note">No new variant available for this one. Work it again using the steps above.</div>' : ''}
    <div class="learn-pq">${mathHTML(pq.prompt)}${gq ? '<div class="graphbox"><canvas width="300" height="300"></canvas></div>' : ''}</div>
    <div class="options">${pq.options.map((o, i) => `
      <button class="option" data-pi="${i}" ${answered ? 'disabled' : ''}>
        <span class="letter">${'ABCD'[i]}</span><span>${mathHTML(o)}</span>
        ${answered && i === pq.correctIndex ? ' ✓' : answered && i === LN.pp ? ' ✗' : ''}
      </button>`).join('')}
    </div>
    <div id="learn-fb"></div>
    <div class="learn-nav">
      <button class="btn ghost sm" id="lwalk">↩ Walk me through it again</button>
      ${!answered ? '<button class="btn primary sm" id="psubmit" disabled>Check answer</button>'
        : right ? `<button class="btn primary sm" id="lback">${LN.nailed ? '✓ Recovered: back to the test' : 'Back to the test'} →</button>`
        : '<button class="btn ghost sm" id="ltry">Try another one →</button><button class="btn primary sm" id="lback">Back to the test</button>'}
    </div>`;
  if (gq){ if (answered) drawParabola($('#learn canvas'), gq.a, gq.h, gq.k); else drawParabolaAnim($('#learn canvas'), gq.a, gq.h, gq.k); }
  if (answered && !right){
    $('#learn-fb').innerHTML = `
      <div class="learn-msg bad">
        <div class="verdict">✗ Not quite. The answer is ${mathHTML(pq.options[pq.correctIndex])}. Here's why:</div>
        <ol>${pq.explanation.map(s => `<li>${mathHTML(s)}</li>`).join('')}</ol>
      </div>`;
  } else if (answered && right){
    $('#learn-fb').innerHTML = `
      <div class="learn-msg good"><div class="verdict">✓ ${LN.nailed ? 'Nailed it. You won this question back.' : 'Nailed it!'}</div></div>`;
    if (LN.viaDk && LN.nailed){
      const panel = $('#fb .feedback.dk');
      if (panel) panel.innerHTML = `
        <div class="verdict">✓ Recovered: you flagged it, worked the steps, and nailed a fresh problem.</div>
        <ol>${LN.origin.explanation.map(s => `<li>${esc(s)}</li>`).join('')}</ol>`;
    }
  }
  if (answered && right && LN.nailed && LN.viaDk){
    const po = L.querySelector('[data-pi="' + LN.pp + '"]');
    if (po) po.classList.add('glowrec');
  }
  const popts = [...L.querySelectorAll('[data-pi]')];
  popts.forEach(b => b.addEventListener('click', () => {
    if (LN.pp !== null) return;
    LN.pp = +b.dataset.pi;
    popts.forEach(o => o.classList.toggle('selected', o === b));
    $('#psubmit').disabled = false;
  }));
  $('#lwalk').onclick = () => { LN.phase = 'steps'; LN.si = 0; renderLearn(); };
  if (!answered) $('#psubmit').onclick = () => { if (LN.pp !== null){ renderLearn(); } };
  if (answered && !right) $('#ltry').onclick = startPractice;
  if (answered) $('#lback').onclick = closeLearn;
}

/* =====================================================================
   Results
   ===================================================================== */
function viewResults(){
  const { test, qs, answers } = P;
  const n = qs.length;
  let score = 0;
  qs.forEach((q, i) => { if (answers[i] === q.correctIndex) score++; });
  const pct = Math.round(score / n * 100);
  const dkCount = P.donk.size, recCount = P.recovered.size;
  const byCat = {};
  qs.forEach((q, i) => {
    byCat[q.category] = byCat[q.category] || { got: 0, tot: 0 };
    byCat[q.category].tot++;
    if (answers[i] === q.correctIndex) byCat[q.category].got++;
  });
  const msg = pct >= 90 ? 'Outstanding. Exam ready.' : pct >= 75 ? 'Strong work. Review the misses below.' :
              pct >= 60 ? 'Solid base. The missed topics need another pass.' : 'Time to revisit the explanations and retest.';
  const C = 2 * Math.PI * 70;
  const missed = qs.map((q, i) => ({ q, i })).filter(({ q, i }) => answers[i] !== q.correctIndex);
  const burst = pct === 100 ? `<div class="burst" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => {
    const ang = (i / 14) * Math.PI * 2, d = 74 + (i % 3) * 30;
    return `<span class="bsp" style="--dx:${Math.round(Math.cos(ang) * d)}px; --dy:${Math.round(Math.sin(ang) * d)}px; --r:${(i * 47) % 360}deg; --bd:${480 + i * 26}ms">${i % 2 ? '✦' : '✧'}</span>`;
  }).join('')}</div>` : '';

  $('#view').innerHTML = `
    <div class="card scorebox">
      <div class="ringwrap">
        <svg class="ring" viewBox="0 0 170 170">
          <circle cx="85" cy="85" r="70" fill="none" stroke="${cssVar('--track')}" stroke-width="12"/>
          <circle id="ring-arc" cx="85" cy="85" r="70" fill="none" stroke="${pct >= 70 ? cssVar('--good') : pct >= 50 ? cssVar('--warn') : cssVar('--bad')}"
            stroke-width="12" stroke-linecap="round"
            stroke-dasharray="${C}" stroke-dashoffset="${C}" data-target="${C * (1 - pct / 100)}"
            transform="rotate(-90 85 85)"/>
          <text id="ring-pct" x="85" y="93" text-anchor="middle" fill="${cssVar('--ink')}" font-size="34" font-weight="700">0%</text>
        </svg>
        ${burst}
      </div>
      <h2 id="score-big">0 / ${n}</h2>
      <div class="sub">${esc(test.title)}: ${msg}</div>
      ${dkCount ? `<div class="dk-stat">🤷 ${dkCount} didn't know${recCount ? ` · ✓ ${recCount} recovered` : ''}</div>` : ''}
      <div class="catgrid">
        ${Object.entries(byCat).map(([c, v]) => `
          <div class="catrow">
            <div class="name"><span>${esc(c)}</span><span>${v.got}/${v.tot}</span></div>
            <div class="catbar"><i data-w="${v.got / v.tot * 100}%" style="width:0"></i></div>
          </div>`).join('')}
      </div>
      <div class="actions">
        <button class="btn primary" id="retest">↻ Retest</button>
        ${missed.length ? `<button class="btn soft" id="tocards">Missed questions → Flashcards</button>` : ''}
        <button class="btn ghost" id="toTests">All tests</button>
      </div>
    </div>
    ${missed.length === 0 ? `<div class="perfect">✦ Perfect score: every question correct!</div>` : `
      <div class="review-title">Review: ${missed.length} missed question${missed.length > 1 ? 's' : ''}</div>
      <div class="jumpchips">
        ${missed.map(({ i }) => `<button class="chip jump" data-jump="rv-${i}">Q${i + 1}</button>`).join('')}
      </div>
      ${missed.map(({ q, i }) => `
        <div class="review-item" id="rv-${i}">
          <div class="ri-head">
            <span class="qcat">${esc(q.category)}</span>
            ${P.donk.has(i) ? '<span class="badge dk">Didn\'t know</span>' : ''}
            ${P.recovered.has(i) ? '<span class="badge rec">Recovered</span>' : ''}
          </div>
          <div class="rq"><strong>Q${i + 1}.</strong> ${mathHTML(q.prompt)}</div>
          ${graphFor(q) ? `<div class="graphbox ri-graph"><canvas width="240" height="240"></canvas></div>` : ''}
          <div class="ansline yours">Your answer: ${esc(P.donk.has(i) ? 'flagged (didn\'t know it)' : q.options[answers[i]])}</div>
          <div class="ansline right">Correct answer: ${mathHTML(q.options[q.correctIndex])}</div>
          <button class="btn ghost sm steps-toggle" data-steps="rvx-${i}">Show steps</button>
          <ol hidden id="rvx-${i}">${q.explanation.map(s => `<li>${mathHTML(s)}</li>`).join('')}</ol>
        </div>`).join('')}`}
  `;
  document.onkeydown = null;
  missed.forEach(({ q, i }) => {
    const g = graphFor(q);
    if (g) drawParabolaAnim($('#rv-' + i + ' canvas'), g.a, g.h, g.k);
  });
  // score reveal: ring sweep, count-up, category bars
  const arc = $('#ring-arc');
  requestAnimationFrame(() => requestAnimationFrame(() => {
    arc.style.strokeDashoffset = arc.dataset.target;
    document.querySelectorAll('.catbar i[data-w]').forEach(el => { el.style.width = el.dataset.w; });
  }));
  const t0 = performance.now(), dur = 950, pctEl = $('#ring-pct'), big = $('#score-big');
  const tick = now => {
    const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
    pctEl.textContent = Math.round(pct * e) + '%';
    big.textContent = Math.round(score * e) + ' / ' + n;
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  $('#retest').onclick = () => setupTestModal(test);
  $('#toTests').onclick = () => go('tests');
  $('#view').querySelectorAll('[data-jump]').forEach(b => b.onclick = () => {
    const el = $('#' + b.dataset.jump);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  $('#view').querySelectorAll('[data-steps]').forEach(b => b.onclick = () => {
    const ol = $('#' + b.dataset.steps);
    ol.hidden = !ol.hidden;
    b.textContent = ol.hidden ? 'Show steps' : 'Hide steps';
  });
  if ($('#tocards')) $('#tocards').onclick = async () => {
    const cards = missed.map(({ q }) => ({
      front: q.prompt,
      graph: graphFor(q) || null,
      back: q.options[q.correctIndex] + (q.explanation.length ? '\n\n' + q.explanation.join('\n') : ''),
      learned: false
    }));
    const d = await API.post('flashcards', { title: `Missed: ${test.title}`, knowledgeIds: test.knowledgeIds || [], cards });
    toast('Flashcard deck created');
    openDeck(d.id);
  };
}

/* =====================================================================
   Flashcards
   ===================================================================== */
function viewFlashcards(){
  const items = decks();
  $('#view').innerHTML = `
    <div class="viewhead">
      <div class="overline">Recall practice</div><h1>Flashcards</h1>
      <div class="sub">${items.length} deck${items.length === 1 ? '' : 's'}. Claude builds decks from your material; missed test questions become decks automatically.</div>
    </div>
    ${items.length ? `<div class="grid3">${items.map(d => {
      const learned = d.cards.filter(c => c.learned).length;
      return `
      <div class="card hoverable deckcard" data-dk="${d.id}">
        <h3>${esc(d.title)}</h3>
        <div class="meta"><span>${d.cards.length} cards</span><span>${learned} learned</span></div>
        <div class="learnbar"><i style="width:${d.cards.length ? learned / d.cards.length * 100 : 0}%"></i></div>
      </div>`; }).join('')}</div>`
    : `<div class="empty">
        <svg class="eic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.8 8.4v9a2.4 2.4 0 0 0 2.4 2.4h8.6"/><rect x="8.8" y="4.2" width="11.4" height="12.4" rx="2.2"/></svg>
        <h3>No decks yet</h3>
        <p>Finish a test with some misses and turn them into flashcards in one click, or ask Claude to make a deck from any knowledge card.</p>
        <button class="btn primary" id="go-tests">Browse tests</button>
      </div>`}
  `;
  if ($('#go-tests')) $('#go-tests').onclick = () => go('tests');
  $('#view').querySelectorAll('[data-dk]').forEach(c => c.onclick = () => openDeck(+c.dataset.dk));
}

let D = null;   // { deck, order, pos, flipped, done }

function openDeck(id){
  const deck = findItem('flashcards', id);
  if (!deck || !deck.cards.length){ toast('Deck is empty'); return; }
  D = { deck, order: deck.cards.map((_, i) => i), pos: 0, flipped: false, done: false };
  go('deck');
}

function viewDeck(){
  if (!D){ go('flashcards'); return; }
  const { deck } = D;
  const card = deck.cards[D.order[D.pos]];
  const cg = graphFor({ graph: card.graph, prompt: card.front, options: [card.back] });
  const learned = deck.cards.filter(c => c.learned).length;

  if (D.done){
    $('#view').innerHTML = `
      <div class="fc-done">
        <h2>Deck complete</h2>
        <div class="sub">${esc(deck.title)}: ${learned} of ${deck.cards.length} marked learned</div>
        <div class="actions">
          <button class="btn primary" id="dagain">Study again</button>
          <button class="btn ghost" id="dshuffle">Shuffle & study</button>
          <button class="btn ghost" id="dback">All decks</button>
        </div>
      </div>`;
    $('#dagain').onclick = () => { D.pos = 0; D.done = false; D.flipped = false; renderDeckCard(); };
    $('#dshuffle').onclick = () => { D.order = shuffle(deck.cards.map((_, i) => i)); D.pos = 0; D.done = false; D.flipped = false; renderDeckCard(); };
    $('#dback').onclick = () => { D = null; go('flashcards'); };
    document.onkeydown = null;
    return;
  }

  $('#view').innerHTML = `
    <div class="viewhead headrow">
      <div><div class="overline">Flashcards</div><h1>${esc(deck.title)}</h1>
        <div class="sub">Card ${D.pos + 1} of ${D.order.length} · ${learned} learned</div></div>
      <div class="actions">
        <button class="btn ghost sm" id="dshuffle2">Shuffle</button>
        <button class="btn ghost sm" id="dback2">All decks</button>
      </div>
    </div>
    <div class="fc-stage">
      <div class="fc-card" id="fc-card" tabindex="0" role="button" aria-label="Flashcard: press Enter to flip">
        <div class="fc-inner">
          <div class="fc-face front">
            <span class="tag">Question</span>
            ${card.learned ? '<span class="fc-learned">learned ✓</span>' : ''}
            <div class="body">${mathHTML(card.front)}</div>
            ${cg ? `<div class="graphbox fc-graph"><canvas width="220" height="220"></canvas><div class="cap">y = a(x − h)² + k</div></div>` : ''}
          </div>
          <div class="fc-face back">
            <span class="tag">Answer</span>
            <div class="body">${mathHTML(card.back).replace(/\n/g, '<br>')}</div>
          </div>
        </div>
      </div>
      <div class="fc-controls">
        <button class="btn ghost" id="dprev">← Prev</button>
        <button class="btn primary" id="dflip">Flip card</button>
        <button class="btn ${deck.cards[D.order[D.pos]].learned ? 'soft' : 'ghost'}" id="dlearn">${deck.cards[D.order[D.pos]].learned ? 'Learned ✓' : 'Mark learned'}</button>
        <button class="btn ghost" id="dnext">${D.pos === D.order.length - 1 ? 'Finish' : 'Next →'}</button>
      </div>
    </div>`;
  document.onkeydown = e => {
    if (route.name !== 'deck' || !D || D.done) return;
    if (e.key === ' '){ e.preventDefault(); flipCard(); }
    else if (e.key === 'ArrowRight') nextCard();
    else if (e.key === 'ArrowLeft') prevCard();
    else if (e.key.toLowerCase() === 'l') toggleLearned();
  };
  if (cg) drawParabola($('#fc-card canvas'), cg.a, cg.h, cg.k);
  $('#fc-card').onclick = flipCard;
  $('#fc-card').addEventListener('keydown', e => { if (e.key === 'Enter'){ e.preventDefault(); flipCard(); } });
  $('#dflip').onclick = flipCard;
  $('#dprev').onclick = prevCard;
  $('#dnext').onclick = nextCard;
  $('#dlearn').onclick = toggleLearned;
  $('#dshuffle2').onclick = () => { D.order = shuffle(deck.cards.map((_, i) => i)); D.pos = 0; D.flipped = false; renderDeckCard(); };
  $('#dback2').onclick = () => { D = null; go('flashcards'); };
}

function renderDeckCard(){ go('deck'); }
function curCard(){ return D.deck.cards[D.order[D.pos]]; }
function flipCard(){
  D.flipped = !D.flipped;
  $('#fc-card').classList.toggle('flipped', D.flipped);
  if (!D.flipped){
    const cg = graphFor(curCard());
    if (cg) drawParabolaAnim($('#fc-card canvas'), cg.a, cg.h, cg.k);
  }
}
function prevCard(){ if (D.pos > 0){ D.pos--; D.flipped = false; renderDeckCard(); } }
function nextCard(){
  if (D.pos === D.order.length - 1){ D.done = true; renderDeckCard(); }
  else { D.pos++; D.flipped = false; renderDeckCard(); }
}
async function toggleLearned(){
  const c = curCard();
  c.learned = !c.learned;
  await API.patch('flashcards', D.deck.id, { cards: D.deck.cards });
  renderDeckCard();
}

/* =====================================================================
   Archive
   ===================================================================== */
function viewArchive(){
  const K = archivedLib(), T = archTests();
  $('#view').innerHTML = `
    <div class="viewhead">
      <div class="overline">Storage</div><h1>Archive</h1>
      <div class="sub">${K.length + T.length} archived item${K.length + T.length === 1 ? '' : 's'}: out of the way, not deleted.</div>
    </div>
    <div class="archsect">
      <div class="sect-head"><h2>Knowledge (${K.length})</h2></div>
      ${K.length ? K.map(k => `
        <div class="rowcard">
          <div class="grow"><h3>${esc(k.title)}</h3><div class="meta"><span class="badge ${esc(k.source)}">${esc(k.source)}</span><span>${fmtDate(k.createdAt)}</span></div></div>
          <div class="actions">
            <button class="btn ghost sm" data-kopen="${k.id}">Open</button>
            <button class="btn soft sm" data-krest="${k.id}">Restore</button>
            <button class="iconbtn" data-kdel="${k.id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/></svg></button>
          </div>
        </div>`).join('') : `<div class="empty arch-empty">
          <svg class="eic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.6" y="4.4" width="16.8" height="4.4" rx="1.3"/><path d="M5.4 8.8v9a2.2 2.2 0 0 0 2.2 2.2h8.8a2.2 2.2 0 0 0 2.2-2.2v-9"/><path d="M9.9 12.4h4.2"/></svg>
          <p>No knowledge cards archived yet.</p>
          <button class="btn primary sm" id="arch-go-lib">Go to Library</button>
        </div>`}
    </div>
    <div class="archsect">
      <div class="sect-head"><h2>Tests (${T.length})</h2></div>
      ${T.length ? T.map(t => `
        <div class="rowcard">
          <div class="grow"><h3>${esc(t.title)}</h3><div class="meta"><span>${t.questions.length} questions</span><span>${fmtDate(t.createdAt)}</span></div></div>
          <div class="actions">
            <button class="btn soft sm" data-play="${t.id}">▶ Start</button>
            <button class="btn ghost sm" data-trest="${t.id}">Restore</button>
            <button class="iconbtn" data-tdel="${t.id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/></svg></button>
          </div>
        </div>`).join('') : `<div class="empty arch-empty">
          <svg class="eic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.6" y="4.4" width="16.8" height="4.4" rx="1.3"/><path d="M5.4 8.8v9a2.2 2.2 0 0 0 2.2 2.2h8.8a2.2 2.2 0 0 0 2.2-2.2v-9"/><path d="M9.9 12.4h4.2"/></svg>
          <p>No tests archived yet.</p>
          <button class="btn primary sm" id="arch-go-tests">Go to Tests</button>
        </div>`}
    </div>`;
  if ($('#arch-go-lib')) $('#arch-go-lib').onclick = () => go('library');
  if ($('#arch-go-tests')) $('#arch-go-tests').onclick = () => go('tests');
  $('#view').querySelectorAll('[data-kopen]').forEach(b => b.onclick = () => knowledgeModal(+b.dataset.kopen));
  $('#view').querySelectorAll('[data-krest]').forEach(b => b.onclick = async () => { await API.patch('library', +b.dataset.krest, { archived: false }); toast('Restored'); render(); });
  $('#view').querySelectorAll('[data-kdel]').forEach(b => b.onclick = () => confirmModal('Delete this knowledge card permanently?', 'Delete', async () => { await API.del('library', +b.dataset.kdel); toast('Deleted'); render(); }));
  $('#view').querySelectorAll('[data-play]').forEach(b => b.onclick = () => setupTestModal(findItem('tests', +b.dataset.play)));
  $('#view').querySelectorAll('[data-trest]').forEach(b => b.onclick = async () => { await API.patch('tests', +b.dataset.trest, { archived: false }); toast('Restored'); render(); });
  $('#view').querySelectorAll('[data-tdel]').forEach(b => b.onclick = () => confirmModal('Delete this test permanently?', 'Delete', async () => { await API.del('tests', +b.dataset.tdel); toast('Deleted'); render(); }));
}

/* =====================================================================
   Shortcuts dialog (?)
   ===================================================================== */
const KBD_ROWS = [
  ['1–4', 'Select an answer'],
  ['0', 'Mark “I don’t know”'],
  ['Enter', 'Submit answer · next question · flip card'],
  ['Space', 'Flip flashcard'],
  ['← →', 'Previous / next flashcard'],
  ['L', 'Mark flashcard learned'],
  ['Ctrl K', 'Command palette'],
  ['?', 'This dialog'],
  ['Esc', 'Close a dialog'],
];
function kbdTable(rows = KBD_ROWS){
  return `<div class="kbd-table">${rows.map(([k, d]) => `<span class="kbd">${k}</span><span>${d}</span>`).join('')}</div>`;
}
function shortcutsModal(){
  openModal(`
    <h2>Keyboard shortcuts</h2>
    <div class="msub">Work in the test player and flashcard decks.</div>
    ${kbdTable()}
    <div class="m-actions"><button class="btn primary" id="mx">Got it</button></div>`);
  $('#mx').onclick = closeModal;
}

/* =====================================================================
   Command palette (Ctrl+K)
   ===================================================================== */
function commandPalette(){
  const items = [];
  [['home', 'Home'], ['tests', 'Tests'], ['library', 'Library'], ['flashcards', 'Flashcards'], ['archive', 'Archive'], ['settings', 'Settings']]
    .forEach(([r, label]) => items.push({ group: 'Go to', label, hint: r, run: () => go(r) }));
  tsts().slice(-4).reverse().forEach(t => items.push({ group: 'Tests', label: t.title, hint: `${t.questions.length} questions`, run: () => startPlayer(t) }));
  lib().slice(-5).reverse().forEach(k => items.push({ group: 'Library', label: k.title, hint: 'open card', run: () => knowledgeModal(k.id) }));
  decks().forEach(d => items.push({ group: 'Flashcards', label: d.title, hint: `${d.cards.length} cards`, run: () => openDeck(d.id) }));
  items.push({ group: 'Actions', label: 'Add material', run: () => addKnowledgeModal() });
  if (aiOn()) items.push({ group: 'Actions', label: 'Research a topic', run: () => researchModal() });
  items.push({ group: 'Actions', label: 'Toggle dark mode', run: () => $('#theme-toggle').click() });
  items.push({ group: 'Actions', label: 'Keyboard shortcuts', run: () => shortcutsModal() });
  items.push({ group: 'Actions', label: 'Export JSON backup', run: () => exportData() });

  let sel = 0, filtered = items;
  openModal(`
    <input id="cp-input" type="text" placeholder="Type a command or search…" autocomplete="off">
    <div class="cp-list" id="cp-list"></div>
    <div class="cp-foot"><span class="kbd">↑↓</span> navigate <span class="kbd">↵</span> run <span class="kbd">esc</span> close</div>`);
  const input = $('#cp-input'), list = $('#cp-list');
  const draw = () => {
    const q = input.value.trim().toLowerCase();
    filtered = q ? items.filter(it => (it.label + ' ' + it.group).toLowerCase().includes(q)) : items;
    sel = Math.min(sel, Math.max(0, filtered.length - 1));
    let html = '', lastG = null;
    filtered.forEach((it, i) => {
      if (it.group !== lastG){ html += `<div class="overline cp-group">${it.group}</div>`; lastG = it.group; }
      html += `<div class="cp-item ${i === sel ? 'on' : ''}" data-i="${i}"><span>${esc(it.label)}</span>${it.hint ? `<span class="cp-hint">${esc(it.hint)}</span>` : ''}</div>`;
    });
    list.innerHTML = html || `<div class="cp-empty">No matches.</div>`;
    list.querySelectorAll('.cp-item').forEach(el => {
      el.onmouseenter = () => { sel = +el.dataset.i; list.querySelectorAll('.cp-item').forEach(x => x.classList.toggle('on', x === el)); };
      el.onclick = run;
    });
  };
  const scrollSel = () => { const el = list.querySelector('.cp-item.on'); if (el) el.scrollIntoView({ block: 'nearest' }); };
  const run = () => { const it = filtered[sel]; if (!it) return; closeModal(); it.run(); };
  input.addEventListener('input', () => { sel = 0; draw(); });
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown'){ e.preventDefault(); sel = Math.min(sel + 1, filtered.length - 1); draw(); scrollSel(); }
    else if (e.key === 'ArrowUp'){ e.preventDefault(); sel = Math.max(sel - 1, 0); draw(); scrollSel(); }
    else if (e.key === 'Enter'){ e.preventDefault(); run(); }
  });
  draw();
  input.focus();
}

/* =====================================================================
   First-launch: AI agent question
   ===================================================================== */
function agentSetupModal(){
  openModal(`
    <h2>Welcome to Studybench</h2>
    <div class="msub">Demo data is already loaded: a semester exam and a flashcard deck. Pick how you'll make your own material, or just explore.</div>
    <div class="setupgrid">
      <div class="setupcard">
        <h4>Claude Desktop</h4>
        <div class="desc">Paste material or photos into Claude and ask for a test; the <b>math-platform</b> MCP connector files it here.</div>
        <pre class="promptbox cfgpre">${esc(claudeMcpConfig())}</pre>
        <div class="desc">Merge into the <b>mcpServers</b> block of <span class="kbd">claude_desktop_config.json</span> (Windows <b>%APPDATA%\\Claude</b>, macOS <b>~/Library/Application Support/Claude</b>), then restart Claude.</div>
        <div class="actions">
          <button class="btn ghost sm" data-copy="claude"><span class="cg-t">Copy config</span></button>
          <button class="btn primary sm" data-ag-path="yes">Use Claude</button>
        </div>
      </div>
      <div class="setupcard">
        <h4>Codex CLI</h4>
        <div class="desc">Same server, same tools, registered in Codex instead of Claude.</div>
        <pre class="promptbox cfgpre">${esc(codexMcpConfig())}</pre>
        <div class="desc">Append to <span class="kbd">~/.codex/config.toml</span>, or run the one-liner:</div>
        <pre class="promptbox cfgpre">${esc(codexMcpCli())}</pre>
        <div class="actions">
          <button class="btn ghost sm" data-copy="codex"><span class="cg-t">Copy config</span></button>
          <button class="btn primary sm" data-ag-path="yes">Use Codex</button>
        </div>
      </div>
      <div class="setupcard">
        <h4>No AI for now</h4>
        <div class="desc">Offline mode: the <b>${BANK.length}-question</b> confirmed bank, local generators, tests you author yourself, and standard explanations on every question.</div>
        <div class="actions"><button class="btn ghost sm" data-ag-path="no">Explore offline</button></div>
      </div>
    </div>
    <div class="set-note">Both configs stay available in <b>Settings → Local AI</b>, and this wizard re-runs from there. An agent's heartbeat unlocks AI mode automatically once a connector is live.</div>
  `, true);
  document.querySelectorAll('#modal-root [data-copy]').forEach(b => b.onclick = () =>
    flashCopied(b, b.dataset.copy === 'claude' ? claudeMcpConfig() : codexMcpConfig()));
  document.querySelectorAll('#modal-root [data-ag-path]').forEach(b => b.onclick = () => {
    closeModal();
    setAgent(b.dataset.agPath);
    toast(b.dataset.agPath === 'no'
      ? 'Offline mode: question bank + standard explanations'
      : 'AI mode on: both configs live in Settings → Local AI');
  });
}

/* =====================================================================
   Settings
   ===================================================================== */
function viewSettings(){
  const st = API.state;
  const ACCENTS = ['indigo', 'purple', 'teal', 'rose', 'amber', 'terracotta'];
  $('#view').innerHTML = `
    <div class="viewhead">
      <div class="overline">Preferences</div><h1>Settings</h1>
      <div class="sub">Appearance lives in this browser; knowledge, tests and decks live in the <b>data/</b> folder next to the server.</div>
    </div>
    <div class="setgrid">
      <div class="card wide">
        <h3>Local AI: MCP setup</h3>
        <div class="setrow">
          <div><b>Agent mode</b><div class="desc">Claude features (photo tests, research, AI explanations) show when you answer yes, or when an agent has used the platform in the last 24h.</div></div>
          <div class="seg" id="seg-agent">
            <button data-ag="no" class="${AGENT === 'no' ? 'on' : ''}">Offline</button>
            <button data-ag="yes" class="${AGENT !== 'no' ? 'on' : ''}">Claude</button>
          </div>
        </div>
        <div class="cfggrid">
          <div class="cfgblock">
            <div class="cfgh"><b>Claude Desktop</b><button class="btn ghost sm" data-copy="claude"><span class="cg-t">Copy config</span></button></div>
            <div class="desc">Merge into the <b>mcpServers</b> block of <span class="kbd">claude_desktop_config.json</span> (Windows <b>%APPDATA%\\Claude</b>, macOS <b>~/Library/Application Support/Claude</b>), then restart Claude.</div>
            <pre class="promptbox cfgpre">${esc(claudeMcpConfig())}</pre>
          </div>
          <div class="cfgblock">
            <div class="cfgh"><b>Codex CLI</b><button class="btn ghost sm" data-copy="codex"><span class="cg-t">Copy config</span></button></div>
            <div class="desc">Append to <span class="kbd">~/.codex/config.toml</span>, then <span class="kbd">codex mcp list</span> to confirm the server answers.</div>
            <pre class="promptbox cfgpre">${esc(codexMcpConfig())}</pre>
            <pre class="promptbox cfgpre">${esc(codexMcpCli())}</pre>
          </div>
        </div>
        <div class="set-note">
          Detected AI activity: <b>${aiDetected() ? 'yes' + (AI_SEEN ? ` (last ${fmtDate(AI_SEEN)})` : '') : 'no'}</b> ·
          Question bank: <b>${BANK.length} confirmed questions</b> · AI mode: <b>${aiOn() ? 'on' : 'off'}</b> ·
          MCP server: <b>${esc(mcpScript())}</b>
        </div>
        <div class="actions" style="margin-top:12px"><button class="btn ghost sm" id="setup-replay">↻ Re-run setup wizard</button></div>
      </div>
      <div class="card">
        <h3>Appearance</h3>
        <div class="setrow">
          <div><b>Theme</b><div class="desc">Dark mode is easier on late-night study sessions.</div></div>
          <div class="seg" id="seg-theme">
            ${['light', 'dark', 'system'].map(t => `<button data-t="${t}" class="${themePref === t ? 'on' : ''}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}
          </div>
        </div>
        <div class="setrow">
          <div><b>Accent color</b><div class="desc">Applied everywhere: buttons, graphs, the logo.</div></div>
          <div class="swatches" id="swatches">
            ${ACCENTS.map(name => `<button class="swatch ${accentName === name ? 'on' : ''}" data-a="${name}" title="${name}"><i style="background:var(--sw-${name})"></i></button>`).join('')}
          </div>
        </div>
      </div>
      <div class="card">
        <h3>Keyboard shortcuts</h3>
        ${kbdTable()}
      </div>
      <div class="card">
        <h3>Your data</h3>
        <div class="statrow">
          <div class="stat"><b>${st.library.length}</b><span>knowledge cards</span></div>
          <div class="stat"><b>${st.tests.length}</b><span>tests</span></div>
          <div class="stat"><b>${st.flashcards.length}</b><span>decks</span></div>
          <div class="stat"><b>${st.flashcards.reduce((n, d) => n + d.cards.length, 0)}</b><span>flashcards</span></div>
        </div>
        <div class="actions">
          <button class="btn ghost sm" id="export-data">⬇ Export JSON backup</button>
        </div>
        <div class="set-note">Everything is plain JSON in <b>math-test-platform/data/</b>. Copy the folder to move the whole install to another drive.</div>
      </div>
      <div class="card">
        <h3>About</h3>
        <div class="about-note">
          <b>Studybench</b> v1.3, a local-first study platform.<br>
          Run it with <span class="kbd">start.bat</span> (Windows), <span class="kbd">./start.sh</span> (Linux/macOS)
          or <span class="kbd">python server.py</span>.
          The <b>math-platform</b> MCP server (registered in Claude's config) lets Claude add
          knowledge cards, author tests from any material, research topics, and build
          flashcard decks, and everything lands here. Offline, the
          <b>${BANK.length} question confirmed bank</b> covers you.
        </div>
      </div>
    </div>`;
  $('#seg-agent').querySelectorAll('button').forEach(b => b.onclick = () => setAgent(b.dataset.ag));
  $('#view').querySelectorAll('[data-copy]').forEach(b => b.onclick = () =>
    flashCopied(b, b.dataset.copy === 'claude' ? claudeMcpConfig() : codexMcpConfig()));
  $('#setup-replay').onclick = agentSetupModal;
  $('#seg-theme').querySelectorAll('button').forEach(b => b.onclick = () => {
    themePref = b.dataset.t;
    try { localStorage.setItem('sb-theme', themePref); } catch {}
    applyTheme();
    $('#seg-theme').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
  });
  $('#swatches').querySelectorAll('button').forEach(b => b.onclick = () => {
    accentName = b.dataset.a;
    try { localStorage.setItem('sb-accent', accentName); } catch {}
    applyTheme();
    $('#swatches').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
  });
  $('#export-data').onclick = exportData;
}

