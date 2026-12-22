// The side menu, the same on every page. <aside id="side" data-name="…" data-site> asks for the links of the whole site.
import { TOOLS, search } from './tools.js';
import { badge, icon } from './icons.js';

const el = document.querySelector('#side');
const make = (tag, p = {}, ...kids) => { const e = Object.assign(document.createElement(tag), p); e.append(...kids.flat().filter(Boolean)); return e; };
const site = 'site' in el.dataset, onTools = !!document.querySelector('#panel'), tools = onTools ? '' : '/tools/', cats = [...new Set(TOOLS.map((t) => t.cat))];
const link = (href, front, text, end, key) => { const a = make('a', { href, className: 'nav' }, front, make('span', {}, text), end !== undefined && make('em', {}, String(end))); a.dataset.key = key; return a; };
const PAGES = [['top', 'home', 'Home'], ['make', 'make', 'What I make'], ['studio', 'studio', 'Studio'], ['apps', 'apps', 'Apps'], ['work', 'work', 'Work'], ['stories', 'stories', 'Stories']];

const find = make('input', { id: 'find', type: 'search', placeholder: 'Search', autocomplete: 'off' }); find.setAttribute('aria-label', site ? 'Search the site and the tools' : 'Search the tools');
const menu = make('nav', { id: 'menu' }), found = make('div', { id: 'found', hidden: true }); menu.setAttribute('aria-label', 'Pages and tools'); found.setAttribute('aria-live', 'polite');
if (site) menu.append(...PAGES.map(([id, i, t]) => link(onTools ? (id === 'top' ? '/' : `/#${id}`) : `#${id}`, icon(i), t, undefined, id)), make('p', { className: 'side__t' }, 'Free tools'));
menu.append(link(onTools ? '#' : '/tools/', icon('tools'), 'All tools', TOOLS.length, 'all'), ...cats.map((c) => link(`${tools}#cat-${c}`, badge(c), c, TOOLS.filter((t) => t.cat === c).length, c)));
const top = make('div', { className: 'side__top' }, make('a', { className: 'side__name', href: onTools ? (site ? '/' : '#') : '#top' }, el.dataset.name));
el.append(top, make('label', { className: 'find' }, icon('search'), find), make('div', { className: 'side__mid' }, menu, found),
  site ? make('a', { className: 'btn btn--hot', href: onTools ? '/#contact' : '#contact' }, icon('mail'), 'Start a project') : make('a', { className: 'btn', href: 'https://github.com/shihaanhussain/free-tools' }, icon('code'), 'Get the code'));

/* search: tools first, then pages */
const hits = () => { const q = find.value.trim().toLowerCase(); return q ? [...search(q).map((t) => link(`${tools}#${t.id}`, badge(t.cat), t.name)), ...(site ? PAGES.filter((p) => p[2].toLowerCase().includes(q)).map(([id, i, t]) => link(onTools ? `/#${id}` : `#${id}`, icon(i), t)) : [])] : []; };
const draw = () => { const on = !!find.value.trim(), list = hits(); menu.hidden = on; found.hidden = !on; found.replaceChildren(...(list.length ? list : [make('p', { className: 'side__t' }, 'Nothing by that name. Try “pdf” or “caption”.')])); };
find.addEventListener('input', draw);
find.addEventListener('keydown', (e) => { if (e.key === 'Enter') found.querySelector('a')?.click(); if (e.key === 'ArrowDown') { e.preventDefault(); found.querySelector('a')?.focus(); } });
found.addEventListener('keydown', (e) => { const to = { ArrowDown: 'nextElementSibling', ArrowUp: 'previousElementSibling' }[e.key]; if (to) { e.preventDefault(); (document.activeElement[to] || find).focus(); } });

/* phone: a bar on top, and the menu slides over */
const small = matchMedia('(max-width: 900px)'), rest = () => [...document.body.children].filter((c) => c !== el && c.tagName !== 'SCRIPT');
let from = null;
const open = (yes) => {
  const was = document.documentElement.classList.contains('menu-open');
  document.documentElement.classList.toggle('menu-open', yes); el.inert = small.matches && !yes; rest().forEach((c) => { c.inert = yes; });
  if (was && !yes) from?.focus({ preventScroll: true });
};
const button = (name, label, run) => { const b = make('button', { type: 'button', className: 'iconbtn', onclick: run }, icon(name)); b.setAttribute('aria-label', label); return b; };
const show = (first) => (e) => { from = e.currentTarget; open(true); (first ? find : close).focus(); };
const close = button('close', 'Close the menu', () => open(false)); top.append(close);
el.before(make('div', { className: 'topbar' }, make('a', { className: 'side__name', href: top.firstChild.getAttribute('href') }, el.dataset.name), button('search', 'Search', show(true)), button('menu', 'Open the menu', show(false))));
el.addEventListener('click', (e) => { if (!e.target.closest('a')) return; from = null; open(false); if (find.value) { find.value = ''; draw(); } });
addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (find.value) { find.value = ''; draw(); } else if (small.matches) open(false); } if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && !document.querySelector('dialog[open]')) { e.preventDefault(); if (small.matches) { from = null; open(true); } find.focus(); } });
small.addEventListener('change', () => open(false)); open(false);

/* which page, or which part of it, is open */
const mark = (key) => menu.querySelectorAll('a').forEach((a) => (a.dataset.key === key ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
if (onTools) { const at = () => { const id = location.hash.slice(1); mark(id.startsWith('cat-') ? id.slice(4) : TOOLS.find((t) => t.id === id)?.cat || 'all'); }; addEventListener('hashchange', at); at(); } else {
  mark('top'); const seen = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && PAGES.some((p) => p[0] === e.target.id) && mark(e.target.id)), { rootMargin: '-30% 0px -65% 0px' });
  const watch = () => { const s = document.querySelectorAll('main > section[id]'); if (s.length) s.forEach((x) => seen.observe(x)); else requestAnimationFrame(watch); }; watch();
}
