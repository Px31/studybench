'use strict';
/* =====================================================================
   Boot
   ===================================================================== */
window.__dev = { buildTest, generateLocal, isMathTopics, normalizeQuestions, API };
document.querySelectorAll('.nav-btn[data-nav]').forEach(b => b.onclick = () => go(b.dataset.nav));
$('#copy-generic').onclick = () => {
  copyText(GENERIC_PROMPT);
  const b = $('#copy-generic'), t = b.querySelector('.cg-t');
  b.classList.add('copied'); t.textContent = 'Copied!';
  clearTimeout(b._ct);
  b._ct = setTimeout(() => { b.classList.remove('copied'); t.textContent = 'Copy starter prompt'; }, 1500);
};
$('#theme-toggle').onclick = () => {
  themePref = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('sb-theme', themePref); } catch {}
  applyTheme();
};
document.addEventListener('keydown', e => {
  const typing = e.target instanceof Element && e.target.closest('input, textarea, select');
  if (e.key === '?' && !typing && !$('#modal-root').children.length) shortcutsModal();
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k'){
    e.preventDefault();
    if (!typing && !$('#modal-root').children.length) commandPalette();
  }
});
try { if (localStorage.getItem('sb-rail') === 'min') document.body.classList.add('rail-collapsed'); } catch {}
$('#rail-toggle').onclick = () => {
  const min = document.body.classList.toggle('rail-collapsed');
  try { localStorage.setItem('sb-rail', min ? 'min' : 'wide'); } catch {}
};

(async function boot(){
  applyTheme();
  try { AGENT = localStorage.getItem('sb-agent'); } catch {}
  try { await API.refresh(); }
  catch (e){
    $('#view').innerHTML = `<div class="empty"><h3>Server not reachable</h3>
      <p>Start the platform with <b>start.bat</b> / <b>start.sh</b> (or <b>python server.py</b>) and reload this page.</p></div>`;
    return;
  }
  AI_SEEN = API.state.aiSeen || null;
  await loadBank();
  applyAgentClass();
  go('home');
  if (AGENT === null && !aiDetected()) agentSetupModal();
})();
