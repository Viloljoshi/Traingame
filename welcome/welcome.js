// The first screen: Mumbai's locals or its metro. Two games that share nothing but this page; neither is loaded before it is chosen.
import './welcome.css';

const LOCALS = '#locals';
const root = document.getElementById('welcome');
let failed = false;

/** starts the locals on this page and leaves the way to the metro on their menu */
async function locals() {
  // a browser remembers that a script did not load, until the page is opened anew
  if (failed) return location.reload();
  root.classList.add('gone');
  const away = setTimeout(() => (root.hidden = true), 500);
  document.title = 'Mumbai Local: train simulator';
  if (location.hash !== LOCALS) history.replaceState(null, '', location.search + LOCALS);
  try {
    await import('../src/main.js');
  } catch (e) {
    console.error(e);
    clearTimeout(away);
    failed = true;
    root.hidden = false;
    root.classList.remove('gone');
    root.querySelector('[role=alert]').textContent = 'The locals could not be loaded. Check the connection and try again.';
  }
}
root.querySelector('.locals').addEventListener('click', (e) => {
  e.preventDefault();
  locals();
});
// a link to one of the locals' trains, or back from the metro, goes straight in
if (location.hash === LOCALS || new URLSearchParams(location.search).has('train')) locals();
else root.hidden = false;
