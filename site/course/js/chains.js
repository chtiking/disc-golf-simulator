// Holes as hanging chains, each as long as its hole: on the home screen, over a result, after a round.
/** Links of a hole on a row whose longest chain has 1 + most links. m: its length, max: the longest hole. */
export const links = (m, max, most) => Math.round(1 + m / max * most);
/** What a result looks like: gold under par, steel at par, dark above it. */
export const metal = (score, par) => (!score ? 'faint' : score < par ? 'gold' : score > par ? 'inkc' : '');
/** Hangs a row of chains. list: [{ k: links, look, text }]. A row that already hangs only changes, so it goes on swinging. */
export function hang(e, list) {
  if (e.children.length !== list.length) e.replaceChildren(...list.map((_, i) => { const d = document.createElement('div'); d.append(document.createElement('i'), document.createElement('b')); d.style.animationDelay = `${(-0.37 * i).toFixed(2)}s`; return d; }));
  list.forEach(({ k, look = '', text = '' }, i) => { const d = e.children[i], hit = d.classList.contains('hit') ? ' hit' : ''; d.className = look + hit; d.style.setProperty('--k', k); d.children[1].textContent = text; d.children[1].hidden = text === ''; });
}
/** Lets one chain swing, as if somebody ran a finger over it. */
export function swing(d) { d.classList.remove('hit'); void d.offsetWidth; d.classList.add('hit'); d.onanimationend = () => d.classList.remove('hit'); }
