'use strict';
/* My Budget. Everything is kept in this phone's own storage. Nothing is sent anywhere. */
const KEY = 'my-budget-v1', TRIES = 'my-budget-tries';
const PRACTICE = document.documentElement.hasAttribute('data-practice');
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

const ICONS = {
  home: 'M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6', food: 'M3 10h18l-2 10H5zM8 10l3-6M16 10l-3-6',
  car: 'M3 16v-4l3-6h12l3 6v4zM3 12h18M6 16v3M18 16v3', bills: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  health: 'M12 20C4 14 3 10 4 7c2-4 7-3 8 0 1-3 6-4 8 0 1 3 0 7-8 13z', fun: 'm12 3 3 6 6 1-4.5 4.5 1 6.5-5.5-3-5.5 3 1-6.5L3 10l6-1z',
  gift: 'M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7C7 7 7 2 10 3l2 4 2-4c3-1 3 4-2 4', pet: 'M8 18c0-3 2-5 4-5s4 2 4 5-2 2-4 2-4 1-4-2zM5 10v2M9 5v3M15 5v3M19 10v2',
  shirt: 'M8 4 3 7l2 5 2-1v9h10v-9l2 1 2-5-5-3c-1 3-7 3-8 0z', book: 'M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14',
  trip: 'M4 8h16v12H4zM9 8V4h6v4M9 8v12M15 8v12', phone: 'M7 3h10v18H7zM11 18h2', family: 'M9 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-9 12-9 12 0M17 12a2.500 2.500 0 1 0 0-5M18 20h3c0-4-1-6-4-6', tag: 'M4 4h8l8 8-8 8-8-8zM8 8h.01'
};
const ICON_NAMES = { home: 'House', food: 'Basket', car: 'Car', bills: 'Bill', health: 'Heart', fun: 'Star', gift: 'Gift', pet: 'Pet', shirt: 'Clothes', book: 'Book', trip: 'Travel', phone: 'Phone', family: 'People', tag: 'Tag' };
const ic = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n] || ICONS.tag}"/></svg>`;

/* ---------- dates (always the phone's local date) ---------- */
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const p2 = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const daysIn = (y, m) => new Date(y, m, 0).getDate();
const isDate = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s); return !!m && +m[1] >= 2000 && +m[1] <= 2100 && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= daysIn(+m[1], +m[2]); };
const yr = s => s.slice(0, 4) === today().slice(0, 4) ? '' : s.slice(0, 4);
const showDate = s => `${MONTHS[+s.slice(5, 7) - 1]} ${+s.slice(8)}${yr(s) && ', ' + yr(s)}`;
const showMonth = m => `${MONTHS[+m.slice(5, 7) - 1]}${yr(m) && ' ' + yr(m)}`;
const nextMonth = (s, day) => { let y = +s.slice(0, 4), m = +s.slice(5, 7) + 1; if (m > 12) { m = 1; y++; } return `${y}-${p2(m)}-${p2(Math.min(day, daysIn(y, m)))}`; };

/* ---------- money (kept in whole cents) ---------- */
const cash = c => { const a = Math.abs(c), f = a % 100; return '$' + Math.floor(a / 100).toLocaleString('en-US') + (f ? '.' + p2(f) : ''); };
const plus = c => (c ? '+' : '') + cash(c), minus = c => (c ? '\u2212' : '') + cash(c), left = c => (c < 0 ? '\u2212' : '') + cash(c);
const signed = i => i.type === 'in' ? plus(i.cents) : minus(i.cents);
function parseMoney(s) {
  s = String(s).trim().replace(/[$\s]/g, '');
  if (!/^(\d{1,3}(,\d{3})+|\d*)(\.\d{0,2})?$/.test(s) || !/\d/.test(s)) return null;
  const [w, f = ''] = s.replace(/,/g, '').split('.');
  const c = (+w || 0) * 100 + +(f + '00').slice(0, 2);
  return c <= 999999999 ? c : null;
}
const big = (t, max) => `<div class="big" style="font-size:min(${max}rem,${(125 / Math.max(t.length, 5)).toFixed(1)}vw)">${t}</div>`;

/* ---------- saved information ---------- */
const fresh = () => ({ v: 1, cats: [['home', 'Home'], ['food', 'Food'], ['car', 'Car'], ['bills', 'Bills'], ['health', 'Health'], ['fun', 'Fun']].map(([id, name]) => ({ id, name, icon: id })), items: [], reps: [], goal: null, pin: null, backup: null });
function clean(d) { // accepts only well-formed information, or throws
  if (!d || d.v !== 1 || !Array.isArray(d.cats) || !Array.isArray(d.items) || !Array.isArray(d.reps)) throw Error('format');
  const money = n => { if (!Number.isInteger(n) || n < 0 || n > 999999999) throw Error('money'); return n; };
  const str = (s, n) => { if (typeof s !== 'string') throw Error('text'); return s.slice(0, n); };
  const id = s => { if (typeof s !== 'string' || !/^[a-z0-9]{1,40}$/.test(s)) throw Error('id'); return s; };
  const date = s => { if (!isDate(s)) throw Error('date'); return s; };
  const type = s => { if (s !== 'in' && s !== 'out') throw Error('type'); return s; };
  const o = { v: 1, cats: d.cats.map(c => ({ id: id(c.id), name: str(c.name, 24), icon: Object.hasOwn(ICONS, c.icon) ? c.icon : 'tag' })) };
  const cat = i => { if (i.type === 'in') return null; if (!o.cats.some(c => c.id === i.cat)) throw Error('category'); return i.cat; };
  o.items = d.items.map(i => ({ id: id(i.id), type: type(i.type), cents: money(i.cents), title: str(i.title, 40), where: str(i.where ?? '', 40), date: date(i.date), cat: cat(i), rep: i.rep ? id(i.rep) : null }));
  o.reps = d.reps.map(i => { const day = +i.day; if (!(day >= 1 && day <= 31)) throw Error('day'); return { id: id(i.id), type: type(i.type), cents: money(i.cents), title: str(i.title, 40), where: str(i.where ?? '', 40), next: date(i.next), day, cat: cat(i) }; });
  o.goal = d.goal ? { name: str(d.goal.name, 40), target: money(d.goal.target), saved: money(d.goal.saved) } : null;
  o.pin = d.pin && typeof d.pin.salt === 'string' && typeof d.pin.hash === 'string' ? { salt: d.pin.salt, hash: d.pin.hash } : null;
  o.backup = d.backup && isDate(d.backup) ? d.backup : null;
  return o;
}
let S = fresh(), broken = null, noStore = false;
function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch { noStore = true; }
  if (!raw) { S = fresh(); return; }
  try { S = clean(JSON.parse(raw)); broken = null; } catch { broken = raw; }
}
/* Makes a change and saves it. If saving fails, the change is taken back. */
function change(fn) {
  const before = JSON.stringify(S);
  try { fn(); fillRepeats(); if (!PRACTICE) localStorage.setItem(KEY, JSON.stringify(S)); return true; }
  catch { S = JSON.parse(before); say('Sorry, that could not be saved on this phone.'); return false; }
}
function fillRepeats() { // adds each repeating item once its day arrives
  const t = today(); let n = 0;
  for (const r of S.reps) while (r.next <= t) {
    S.items.push({ id: uid(), type: r.type, cents: r.cents, title: r.title, where: r.where, date: r.next, cat: r.cat, rep: r.id });
    r.next = nextMonth(r.next, r.day); n++;
  }
  return n;
}

/* ---------- sums ---------- */
const inMonth = (m, type) => S.items.filter(i => i.type === type && i.date.startsWith(m) && i.date <= today());
const sum = a => a.reduce((n, i) => n + i.cents, 0);
const byDate = (a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
const catOf = id => S.cats.find(c => c.id === id) || { id: '', name: 'Other', icon: 'tag' };
const later = type => [
  ...S.items.filter(i => i.type === type && i.date > today()).map(i => ({ ...i, go: 'edit' })),
  ...S.reps.filter(r => r.type === type).map(r => ({ ...r, date: r.next, go: 'editrep' }))].sort(byDate);

/* ---------- moving between screens ---------- */
let stack = [{ n: 'home' }], locked = false, code = '', hiddenAt = 0, sayTimer;
const cur = () => stack[stack.length - 1];
const month = () => { for (let i = stack.length - 1; i >= 0; i--) if (stack[i].m) return stack[i].m; return today().slice(0, 7); };
const go = v => { $('say').textContent = ''; stack.push(v); render(); };
const back = (n = 1) => { stack.splice(Math.max(1, stack.length - n)); render(); };
function say(t, undo) {
  const s = $('say'); s.textContent = t; s.className = undo ? 'low' : ''; s.style.bottom = undo ? `${(document.querySelector('.foot')?.offsetHeight || 0) + 8}px` : ''; clearTimeout(sayTimer);
  if (undo) { const b = document.createElement('button'); b.textContent = 'Undo'; b.onclick = () => { say(''); if (!locked) undo(); }; s.append(b); }
  sayTimer = setTimeout(() => s.textContent = '', undo ? 8000 : 3500);
}
function render(stay) {
  sw = opened = null;
  const y = scrollY, v = broken ? { n: 'broken' } : locked ? { n: 'lock' } : cur();
  $('app').innerHTML = (PRACTICE ? '<div class="practice">Practice copy. Please use made-up numbers here.</div>' : '') + V[v.n](v);
  if (stay) scrollTo(0, y); else { scrollTo(0, 0); const h = document.querySelector('h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
}

/* ---------- pieces of screens ---------- */
const BACK = '<button class="back" data-a="back">\u2039 Back</button>';
const head = t => `${BACK}<h1>${t}</h1>`;
const btn = (t, a, x = '', o = '') => `<button class="btn ${o}" data-a="${a}" ${x}>${t}</button>`;
const foot = h => `<div class="foot">${h}</div>`;
const row = (i, a) => `<button class="row" data-a="${a}" data-id="${i.id}"><span>${esc(i.title)}<small>${showDate(i.date)}${i.where ? ' \u00b7 <strong>' + esc(i.where) + '</strong>' : ''}</small></span><b>${signed(i)}</b><em aria-hidden="true">\u203a</em></button>`;
/* One-time entries can be swiped left to show a Delete button. */
const line = (i, a = 'edit') => a === 'edit' ? `<div class="sw">${row(i, a)}<button class="del" data-a="swdel" data-id="${i.id}">Delete</button></div>` : row(i, a);
const plain = (a, b) => `<div class="row"><span>${a}</span><b>${b}</b></div>`;
const card = (h, x = '') => `<div class="card ${x}">${h}</div>`;
const none = t => card(`<p class="c">${t}</p>`, 'pad');
const field = (id, label, value, x = '') => `<div class="f"><label for="${id}">${label}</label><div class="in"><input id="${id}" value="${esc(value)}" autocomplete="off" ${x}></div></div>`;
const amount = (id, label, value, sign) => `<div class="f"><label for="${id}">${label}</label><div class="in amt"><span aria-hidden="true">${sign}$</span><input id="${id}" value="${esc(value)}" inputmode="decimal" autocomplete="off" placeholder="0" maxlength="12"></div></div>`;
const error = v => v.err ? `<p class="err" role="alert">${esc(v.err)}</p>` : '';
const lab = (t, h) => `<div class="f" role="group" aria-label="${t}"><span class="lab">${t}</span><div class="cs">${h}</div></div>`;

/* ---------- screens ---------- */
const V = {
  home(v) {
    const m = month(), i = sum(inMonth(m, 'in')), out = inMonth(m, 'out'), o = sum(out), l = i - o;
    return `${v.m ? BACK : ''}<h1 class="month">${showMonth(m)}</h1>
    <button class="flow" data-a="in"><span>Income${big(plus(i), 2.7)}</span><em aria-hidden="true">\u203a</em></button>
    <button class="flow" data-a="out"><span>Expenses${big(minus(o), 2.7)}</span><em aria-hidden="true">\u203a</em></button>
    <div class="left">Left over<b>${left(l)}</b></div>
    ${card(S.cats.map(c => `<button class="row" data-a="cat" data-id="${c.id}">${ic(c.icon)}<span>${esc(c.name)}</span><b>${minus(sum(out.filter(x => x.cat === c.id)))}</b><em aria-hidden="true">\u203a</em></button>`).join('') + '<button class="row" data-a="newcat"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span><strong>Add a category</strong></span></button>')}
    ${foot(`<div class="two">${btn('Add income', 'add', 'data-t="in"', 'o') + btn('Add expense', 'add', 'data-t="out"')}</div>${v.m ? '' : '<button class="link" data-a="more">More</button>'}`)}`;
  },
  in() {
    const m = month(), a = inMonth(m, 'in').sort(byDate), f = m === today().slice(0, 7) ? later('in') : [];
    return `${BACK}<h1 class="month">${showMonth(m)}</h1><div class="c">Income${big(plus(sum(a)), 3)}</div>
    ${a.length ? card(a.map(i => line(i)).join('')) + '<p class="c">Tap an entry to fix it. Swipe left to delete it.</p>' : none('No income added yet.')}
    ${f.length ? `<h2>Coming later, not counted yet</h2>${card(f.map(i => line(i, i.go)).join(''))}` : ''}
    ${foot(btn('Add income', 'add', 'data-t="in"'))}`;
  },
  out() {
    const m = month(), a = inMonth(m, 'out'), g = S.cats.map(c => ({ c, n: sum(a.filter(i => i.cat === c.id)) })).filter(x => x.n).sort((x, y) => y.n - x.n);
    return `${BACK}<h1 class="month">${showMonth(m)}</h1><div class="c">Expenses${big(minus(sum(a)), 3)}</div>
    ${g.length ? card(g.map(x => `<button class="row" data-a="cat" data-id="${x.c.id}">${ic(x.c.icon)}<span>${esc(x.c.name)}</span><b>${minus(x.n)}</b><em aria-hidden="true">\u203a</em></button><div class="meter" aria-hidden="true"><i style="width:${Math.max(2, x.n / g[0].n * 100)}%"></i></div>`).join('')) : none('No expenses added yet.')}
    ${foot(btn('Add expense', 'add', 'data-t="out"'))}`;
  },
  cat(v) {
    const c = catOf(v.id), a = inMonth(month(), 'out').filter(i => i.cat === v.id).sort(byDate);
    return `${BACK}<h1 class="month">${showMonth(month())}</h1><div class="c">${esc(c.name)}${big(minus(sum(a)), 3)}</div>
    ${a.length ? card(a.map(i => line(i)).join('')) + '<p class="c">Tap an expense to fix it. Swipe left to delete it.</p>' : none('Nothing here yet.')}
    ${foot(btn(`Add to ${esc(c.name)}`, 'add', `data-t="out" data-c="${v.id}"`) + `<button class="link" data-a="editcat" data-id="${v.id}">Rename or remove this category</button>`)}`;
  },
  form(v) {
    const d = v.d, out = d.type === 'out', t = v.rep ? (d.id ? 'Fix repeating item' : out ? 'Add a repeating bill' : 'Add repeating income') : d.id ? (out ? 'Fix expense' : 'Fix income') : out ? 'Add expense' : 'Add income';
    return `${head(t)}${amount('amt', 'How much?', d.amt, out ? '\u2212' : '+')}
    ${field('title', 'What was it?'.replace('was', v.rep ? 'is' : 'was'), d.title, `maxlength="40" autocapitalize="sentences" enterkeyhint="done" placeholder="${v.rep ? out ? 'Such as Rent' : 'Such as Paycheck' : out ? 'Such as Groceries' : 'Such as Paycheck'}"`)}
    ${field('where', 'Where? (optional)', d.where || '', `maxlength="40" autocapitalize="words" enterkeyhint="done" placeholder="${out ? 'Such as a restaurant or store' : 'Such as where you worked'}"`)}
    ${field('date', v.rep ? (d.id ? 'What is the next date?' : 'What is the first date?') : d.date === today() ? 'What date? (today)' : 'What date?', d.date, 'type="date" required')}
    ${v.rep ? '<p>It will be added on this day every month.</p>' : ''}
    ${out ? lab('Which category?', S.cats.map(c => `<button class="cat" data-a="pick" data-id="${c.id}" aria-pressed="${c.id === d.cat}">${ic(c.icon)}${esc(c.name)}</button>`).join('') + '<button class="cat new" data-a="newcat"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>New</button>') : ''}
    ${foot(`${error(v)}${btn('Save', 'save')}${d.id ? btn('Delete', 'askdel', '', 'o') : ''}`)}`;
  },
  saved(v) {
    const i = v.i, r = v.rep, m = i.date.slice(0, 7), f = !r && i.date > today();
    return `<div class="gap"></div><h1>Saved</h1>${card(`<h2>${esc(i.title)}</h2>${plain('Amount', signed(i))}${i.where ? plain('Where', esc(i.where)) : ''}${plain(r ? 'Next date' : 'Date', showDate(i.date))}${i.cat ? plain('Category', esc(catOf(i.cat).name)) : ''}`, 'pad')}
    ${r ? none('This will be added every month.') : f ? none(`This will be counted on ${showDate(i.date)}.`) : card(plain('Income', plus(sum(inMonth(m, 'in')))) + plain('Expenses', minus(sum(inMonth(m, 'out')))) + plain('Left over', left(sum(inMonth(m, 'in')) - sum(inMonth(m, 'out')))))}
    ${foot(btn('Undo', 'undo', '', 'o') + btn('Done', 'done'))}`;
  },
  ask(v) { return `<div class="gap"></div><h1>${esc(v.t)}</h1><p class="c">${esc(v.p)}</p>${foot(btn(v.no, 'back', '', 'o') + btn(v.yes, 'yes'))}`; },
  catform(v) {
    return `${head(v.id ? 'Change category' : 'Add a category')}${field('name', 'Name', v.name, 'maxlength="24" autocapitalize="words" enterkeyhint="done" placeholder="Such as Pets"')}
    ${lab('Pick a picture', Object.keys(ICONS).map(k => `<button class="cat" data-a="icon" data-id="${k}" aria-pressed="${k === v.icon}">${ic(k)}${ICON_NAMES[k]}</button>`).join(''))}
    ${foot(`${error(v)}${btn('Save', 'savecat')}${v.id ? btn('Remove category', 'askcat', '', 'o') : ''}`)}`;
  },
  more() {
    const r = (t, a) => card(`<button class="row fill" data-a="${a}">${t}<em aria-hidden="true">\u203a</em></button>`, '');
    return head('More') + r('Bills coming up', 'bills') + r('Repeating items', 'reps') + r('Past months', 'past') + r('Savings goal', 'goal') + r('Passcode', 'pin') + r('Save a backup copy', 'backup') + r('Share this app', 'share') + '<div class="gap"></div>';
  },
  bills() {
    const a = later('out');
    return `${head('Bills coming up')}${a.length ? card(a.map(i => line(i, i.go)).join('')) : none('No bills coming up. Add one and it will be remembered every month.')}${foot(btn('Add a bill', 'addrep', 'data-t="out" data-c="bills"'))}`;
  },
  reps() {
    const part = (t, y) => { const a = S.reps.filter(r => r.type === y).sort((x, z) => x.day - z.day); return `<h2>${t}</h2>${a.length ? card(a.map(r => line({ ...r, date: r.next }, 'editrep').replace('<small>', '<small>Next: ')).join('')) : none('None yet.')}`; };
    return `${head('Every month')}<p class="c">Enter these once. Each one is added when its day arrives.</p>${part('Income', 'in')}${part('Bills', 'out')}${foot(`<div class="two">${btn('Add income', 'addrep', 'data-t="in"', 'o') + btn('Add a bill', 'addrep', 'data-t="out" data-c="bills"')}</div>`)}`;
  },
  past() {
    const ms = [...new Set([today().slice(0, 7), ...S.items.filter(i => i.date <= today()).map(i => i.date.slice(0, 7))])].sort().reverse();
    return `${head('Past months')}${ms.map(m => { const i = sum(inMonth(m, 'in')), o = sum(inMonth(m, 'out')); return `<button class="card" data-a="open" data-id="${m}"><span class="row fill">${showMonth(m)}<em aria-hidden="true">\u203a</em></span><span class="row"><span>Income</span><b>${plus(i)}</b></span><span class="row"><span>Expenses</span><b>${minus(o)}</b></span><span class="row"><span><strong>Left over</strong></span><b>${left(i - o)}</b></span></button>`; }).join('')}<div class="gap"></div>`;
  },
  goal() {
    const g = S.goal;
    if (!g) return `${head('Savings goal')}${none('Pick something to save for and watch the bar fill.')}${foot(btn('Set a goal', 'goalform'))}`;
    const l = g.target - g.saved;
    return `${head('Savings goal')}<div class="card pad c"><h2>${esc(g.name)}</h2>${big(cash(g.saved), 3)}saved of ${cash(g.target)}<div class="meter tall" aria-hidden="true"><i style="width:${Math.min(100, g.saved / g.target * 100)}%"></i></div><strong>${l > 0 ? cash(l) + ' to go' : 'You reached your goal!'}</strong></div><p class="c">This is kept separately. It does not change your left over amount.</p>${foot(btn('Add to savings', 'addsave') + btn('Change goal', 'goalform', '', 'o'))}`;
  },
  goalform(v) { return `${head(S.goal ? 'Change goal' : 'Set a goal')}${field('gname', 'What are you saving for?', v.gname, 'maxlength="40" autocapitalize="sentences" placeholder="Such as Vacation"')}${amount('target', 'How much do you need?', v.target, '')}${amount('savedamt', 'How much have you saved so far?', v.savedamt, '')}${foot(`${error(v)}${btn('Save', 'savegoal')}${S.goal ? btn('Remove goal', 'askgoal', '', 'o') : ''}`)}`; },
  addsave(v) { return `${head('Add to savings')}${amount('more', 'How much?', v.more, '+')}${foot(error(v) + btn('Save', 'dosave'))}`; },
  pin() {
    return `${head('Passcode')}${none(S.pin ? 'Your passcode is on. It is asked for when the app opens.' : 'Ask for a 4-digit code when the app opens. Write your code down somewhere safe. Nobody can look it up for you.')}${foot(S.pin ? btn('Change passcode', 'setpin') + btn('Turn off', 'pinoff', '', 'o') : btn('Set a passcode', 'setpin'))}`;
  },
  setpin(v) { return `${head(v.first ? 'Type it once more' : 'Choose a 4-digit code')}${pad(v.err)}`; },
  lock() { return `<div class="gap"></div><h1>Enter your code</h1>${pad(lockMsg)}<button class="link" data-a="forgot">Forgot your code?</button>`; },
  backup() {
    return `${head('Backup copy')}${none('A backup is a file with your budget in it. If your phone is lost or replaced, it brings your numbers back.')}<p class="c">${S.backup ? `Last backup: ${showDate(S.backup)}` : 'You have not made a backup yet.'}</p><p class="c">Anyone who opens the file can read it, so keep it somewhere private.</p>${foot(btn('Save a backup copy', 'dobackup') + btn('Bring back a backup', 'pickfile', '', 'o'))}`;
  },
  share() {
    return `${head('Share this app')}${none('This sends a link to the app only. Your numbers are never included. The other person starts with an empty budget of their own.')}${foot(btn('Send the link', 'doshare'))}`;
  },
  install() {
    return `<div class="gap"></div><h1>Put this app on your phone</h1><p class="c">Do this first, before adding any numbers.</p>${card('<ol><li>Tap the <strong>Share</strong> button in Safari. It is a square with an arrow pointing up. You may need to tap the three dots first.</li><li>Scroll down and tap <strong>Add to Home Screen</strong>.</li><li>Tap <strong>Add</strong>.</li><li>Open <strong>My Budget</strong> from your Home Screen.</li></ol>', 'pad')}${foot('<button class="link" data-a="skip">Use it here instead</button>')}`;
  },
  broken() { return `<div class="gap"></div><h1>Your budget could not be opened</h1>${none('Nothing has been erased. If you have a backup copy, you can bring it back now.')}${foot(btn('Bring back a backup', 'pickfile') + btn('Save the damaged file', 'dobroken', '', 'o'))}`; }
};
let lockMsg = '';
const pad = err => `<div class="dots" role="img" aria-label="${code.length} of 4 numbers typed">${[0, 1, 2, 3].map(i => `<i class="${i < code.length ? 'y' : ''}"></i>`).join('')}</div>${err ? `<p class="err" role="alert">${esc(err)}</p>` : ''}<div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => `<button data-a="key" data-id="${k}">${k}</button>`).join('')}<span></span><button data-a="key" data-id="0">0</button><button data-a="key" data-id="del" aria-label="Delete last number">\u2190</button></div>`;

/* ---------- passcode ---------- */
async function hash(pin, salt) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 200000 }, k, 256);
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
const tries = v => { try { if (v) localStorage.setItem(TRIES, JSON.stringify(v)); return JSON.parse(localStorage.getItem(TRIES)) || { n: 0, until: 0 }; } catch { return { n: 0, until: 0 }; } };
let busy = false;
async function key(k) {
  if (busy) return;
  const wait = locked ? Math.min(60, Math.ceil((tries().until - Date.now()) / 1000)) : 0;
  if (wait > 0) { lockMsg = `Too many tries. Please wait ${wait} seconds.`; code = ''; return render(true); }
  if (k === 'del') code = code.slice(0, -1); else if (code.length < 4) code += k;
  lockMsg = ''; if (!locked) cur().err = '';
  render(true);
  if (code.length < 4) return;
  busy = true;
  const typed = code; code = '';
  try {
    if (locked) {
      if (await hash(typed, S.pin.salt) === S.pin.hash) { locked = false; tries({ n: 0, until: 0 }); refresh(); return render(); }
      const n = tries().n + 1; tries({ n, until: n % 5 ? 0 : Date.now() + 60000 });
      lockMsg = n % 5 ? 'That code did not match. Please try again.' : 'Too many tries. Please wait 60 seconds.';
    } else {
      const v = cur();
      if (!v.first) v.first = typed;
      else if (v.first !== typed) { v.first = ''; v.err = 'Those did not match. Please start again.'; }
      else {
        const salt = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join(''), h = await hash(typed, salt);
        if (change(() => { S.pin = { salt, hash: h }; })) { tries({ n: 0, until: 0 }); say('Your passcode is on.'); return back(); }
      }
    }
  } catch { say('Sorry, the passcode did not work on this phone.'); } finally { busy = false; }
  render(true);
}

/* ---------- files ---------- */
async function giveFile(name, text) {
  const f = new File([text], name, { type: 'text/plain' });
  if (navigator.canShare && navigator.canShare({ files: [f] })) {
    try { await navigator.share({ files: [f] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
}
$('file').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  let d; try { if (f.size > 2e7) throw 0; d = clean(JSON.parse(await f.text())); } catch { return say('That file is not a My Budget backup.'); }
  const put = () => { const pin = broken ? null : S.pin, was = broken; broken = null; if (change(() => { S = { ...d, pin }; })) { stack = [{ n: 'home' }]; say('Your backup is back.'); } else broken = was; render(); };
  if (broken) return put();
  go({ n: 'ask', t: 'Use this backup?', p: `It has ${d.items.length} ${d.items.length === 1 ? 'entry' : 'entries'}. It will replace everything in the app now.`, yes: 'Yes, use the backup', no: 'No, go back', f: put });
});

/* ---------- what each button does ---------- */
const start = (type, cat, rep) => { const m = month(), t = today(); go({ n: 'form', rep, d: { type, cat: cat && S.cats.some(c => c.id === cat) ? cat : null, amt: '', title: '', where: '', date: rep || t.startsWith(m) ? t : `${m}-${p2(daysIn(+m.slice(0, 4), +m.slice(5)))}` } }); };
const amtText = c => (c / 100).toFixed(c % 100 ? 2 : 0);
const edit = (i, rep) => i && go({ n: 'form', rep, d: { ...i, date: rep ? i.next : i.date, amt: amtText(i.cents) } });
const fail = (v, t, id) => { v.err = t; render(true); if (id) $(id).focus(); };
const A = {
  back: () => { code = ''; back(); }, in: () => go({ n: 'in' }), out: () => go({ n: 'out' }), more: () => go({ n: 'more' }), cat: b => go({ n: 'cat', id: b.id }),
  bills: () => go({ n: 'bills' }), reps: () => go({ n: 'reps' }), past: () => go({ n: 'past' }), goal: () => go({ n: 'goal' }), pin: () => go({ n: 'pin' }), backup: () => go({ n: 'backup' }), share: () => go({ n: 'share' }),
  open: b => { if (b.id === today().slice(0, 7)) { stack = [{ n: 'home' }]; render(); } else go({ n: 'home', m: b.id }); },
  add: b => start(b.t, b.c), addrep: b => start(b.t, b.c, true),
  edit: b => edit(S.items.find(i => i.id === b.id)), editrep: b => edit(S.reps.find(i => i.id === b.id), true),
  pick: b => { cur().d.cat = b.id; cur().err = ''; render(true); },
  save() {
    const v = cur(), d = v.d, cents = parseMoney(d.amt), title = d.title.trim();
    if (!cents) return fail(v, 'Please type an amount, such as 24 or 24.50.', 'amt');
    if (!title) return fail(v, 'Please type a short description.', 'title');
    if (!isDate(d.date)) return fail(v, 'Please choose a date.', 'date');
    if (d.type === 'out' && !d.cat) return fail(v, 'Please tap a category.');
    if (v.rep) {
      if (d.id && d.date < today()) return fail(v, 'Please choose today or a later date.', 'date');
      if (d.date < `${+today().slice(0, 4) - 2}${today().slice(4, 8)}01`) return fail(v, 'Please choose a date in the last two years.', 'date');
    }
    const x = { id: d.id || uid(), type: d.type, cents, title, where: (d.where || '').trim(), cat: d.type === 'out' ? d.cat : null };
    if (v.rep) {
      const old = S.reps.find(r => r.id === x.id);
      Object.assign(x, { next: d.date, day: old && old.next === d.date ? old.day : +d.date.slice(8) });
    } else Object.assign(x, { date: d.date, rep: d.rep || null });
    const list = v.rep ? 'reps' : 'items';
    if (!change(() => { const k = S[list].findIndex(i => i.id === x.id); if (k < 0) S[list].push(x); else S[list][k] = x; })) return;
    if (d.id) { back(); return say('Saved.'); }
    stack.pop(); go({ n: 'saved', rep: v.rep, i: { ...x, date: x.date || x.next } });
  },
  undo() { const v = cur(); if (change(() => { S[v.rep ? 'reps' : 'items'] = S[v.rep ? 'reps' : 'items'].filter(i => i.id !== v.i.id); if (v.rep) S.items = S.items.filter(i => i.rep !== v.i.id); })) { back(); say('Undone. Nothing was saved.'); } },
  done: () => back(),
  askdel() {
    const v = cur(), d = v.d;
    go({ n: 'ask', t: 'Delete this?', p: v.rep ? `${d.title} will stop repeating. Entries already added will stay.` : `${d.title}, ${showDate(isDate(d.date) ? d.date : today())}`, yes: 'Yes, delete', no: 'No, keep it', f: () => { if (change(() => { const l = v.rep ? 'reps' : 'items'; S[l] = S[l].filter(i => i.id !== d.id); })) { back(2); say('Deleted.'); } } });
  },
  swdel: b => {
    const k = S.items.findIndex(i => i.id === b.id), was = S.items[k]; if (!was) return;
    if (!change(() => { S.items.splice(k, 1); })) return;
    render(true); say(`${was.title} was deleted.`, () => { if (change(() => { S.items.splice(k, 0, was); })) { render(true); say('It is back.'); } });
  },
  yes: () => cur().f(),
  newcat: () => go({ n: 'catform', name: '', icon: 'tag', pick: cur().n === 'form' }),
  editcat: b => { const c = catOf(b.id); go({ n: 'catform', id: c.id, name: c.name, icon: c.icon }); },
  icon: b => { cur().icon = b.id; render(true); },
  savecat() {
    const v = cur(), name = v.name.trim();
    if (!name) return fail(v, 'Please type a name.', 'name');
    if (S.cats.some(c => c.id !== v.id && c.name.toLowerCase() === name.toLowerCase())) return fail(v, 'You already have a category with that name.', 'name');
    const id = v.id || uid();
    if (!change(() => { const c = S.cats.find(x => x.id === id); if (c) Object.assign(c, { name, icon: v.icon }); else S.cats.push({ id, name, icon: v.icon }); })) return;
    stack.pop(); if (v.pick) { cur().d.cat = id; cur().err = ''; } render(); say(v.id ? 'Saved.' : `${name} was added.`);
  },
  askcat() {
    const v = cur(), used = [...S.items, ...S.reps].some(i => i.cat === v.id), c = catOf(v.id);
    if (S.cats.length === 1) return fail(v, 'You need at least one category.');
    const other = S.cats.find(x => x.id !== v.id && x.name.toLowerCase() === 'other');
    if (used && !other && c.name.toLowerCase() === 'other') return fail(v, 'This category still has expenses in it. Move or delete them first.');
    go({ n: 'ask', t: `Remove ${c.name}?`, p: used ? 'Its expenses will be kept and moved to a category called Other.' : 'It has no expenses in it.', yes: 'Yes, remove', no: 'No, keep it', f: () => { if (change(() => {
      S.cats = S.cats.filter(x => x.id !== v.id);
      if (used) { const to = other ? other.id : uid(); if (!other) S.cats.push({ id: to, name: 'Other', icon: 'tag' }); for (const i of [...S.items, ...S.reps]) if (i.cat === v.id) i.cat = to; }
    })) { back(3); say('Removed.'); } } });
  },
  goalform: () => { const g = S.goal; go({ n: 'goalform', gname: g ? g.name : '', target: g ? amtText(g.target) : '', savedamt: g ? amtText(g.saved) : '' }); },
  savegoal() {
    const v = cur(), t = parseMoney(v.target), s = v.savedamt.trim() ? parseMoney(v.savedamt) : 0;
    if (!v.gname.trim()) return fail(v, 'Please type what you are saving for.', 'gname');
    if (!t) return fail(v, 'Please type how much you need.', 'target');
    if (s === null) return fail(v, 'Please type an amount, such as 50.', 'savedamt');
    if (change(() => { S.goal = { name: v.gname.trim(), target: t, saved: s }; })) { back(); say('Saved.'); }
  },
  askgoal: () => go({ n: 'ask', t: 'Remove this goal?', p: S.goal.name, yes: 'Yes, remove', no: 'No, keep it', f: () => { if (change(() => { S.goal = null; })) { back(2); say('Removed.'); } } }),
  addsave: () => go({ n: 'addsave', more: '' }),
  dosave() { const v = cur(), c = parseMoney(v.more); if (!c || S.goal.saved + c > 999999999) return fail(v, 'Please type an amount, such as 50.', 'more'); if (change(() => { S.goal.saved += c; })) { back(); say('Saved.'); } },
  setpin: () => { code = ''; go({ n: 'setpin', first: '' }); }, key: b => key(b.id),
  pinoff: () => { if (change(() => { S.pin = null; })) { render(); say('Your passcode is off.'); } },
  forgot: () => { stack = [{ n: 'home' }, { n: 'ask', t: 'Erase and start over?', p: 'Without the code, the only way back in is to erase this budget. You can then bring back a backup copy if you saved one.', yes: 'Yes, erase everything', no: 'No, go back', lock: true, f: () => { try { localStorage.removeItem(KEY); localStorage.removeItem(TRIES); } catch { return say('Sorry, that did not work.'); } S = fresh(); stack = [{ n: 'home' }]; render(); say('Erased. You can start fresh.'); } }]; locked = false; render(); },
  async dobackup() { const { pin, ...d } = S; if (await giveFile(`my-budget-backup-${today()}.txt`, JSON.stringify(d))) { change(() => { S.backup = today(); }); render(); } },
  dobroken: () => giveFile('my-budget-damaged.txt', broken),
  pickfile: () => $('file').click(),
  async doshare() {
    const url = location.origin + location.pathname;
    if (navigator.share) { try { return await navigator.share({ title: 'My Budget', url }); } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(url); say('Link copied. Paste it into a text message.'); } catch { say(url); }
  },
  skip: () => { stack = [{ n: 'home' }]; render(); }
};
/* ---------- swiping a row left ---------- */
let sw = null, opened = null, swiped = false;
const WIDE = 104;
const slide = (el, x, now) => { el.classList.toggle('drag', !!now); el.classList.toggle('on', x < 0); el.firstElementChild.style.transform = x ? `translateX(${x}px)` : ''; };
const shut = () => { if (opened) slide(opened, 0); opened = null; };
$('app').addEventListener('pointerdown', e => {
  swiped = false; const el = e.target.closest('.sw');
  if (opened && opened !== el) { shut(); swiped = true; }
  if (el && !e.target.closest('.del') && e.isPrimary) sw = { el, id: e.pointerId, x: e.clientX, y: e.clientY, from: opened === el ? -WIDE : 0, at: 0, on: false };
});
$('app').addEventListener('pointermove', e => {
  if (!sw || e.pointerId !== sw.id) return;
  const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
  if (!sw.on) {
    if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { sw = null; return; }
    if (Math.abs(dx) < 10) return;
    sw.on = true; try { sw.el.setPointerCapture(e.pointerId); } catch {}
  }
  sw.at = Math.max(-WIDE, Math.min(0, sw.from + dx)); slide(sw.el, sw.at, true);
});
const drop = e => {
  if (!sw || e.pointerId !== sw.id) return;
  const s = sw; sw = null; if (!s.on) return;
  swiped = true; const open = e.type === 'pointerup' ? s.at < -WIDE / 2 : s.from < 0;
  slide(s.el, open ? -WIDE : 0); opened = open ? s.el : null;
};
/* A quick tap right after a swipe may never become a click, so Delete acts as the finger lifts. */
let pressed = null;
$('app').addEventListener('pointerdown', e => { pressed = e.isPrimary ? e.target.closest('.del') : null; });
$('app').addEventListener('pointerup', e => {
  const b = pressed; pressed = null;
  if (b && b.isConnected && document.elementFromPoint(e.clientX, e.clientY) === b) { swiped = true; A.swdel(b.dataset); }
});
$('app').addEventListener('pointerup', drop);
$('app').addEventListener('pointercancel', drop);

$('app').addEventListener('click', e => {
  if (swiped) { swiped = false; if (e.detail) return; }
  if (opened && !e.target.closest('.del')) return shut();
  const b = e.target.closest('[data-a]'); if (!b) return;
  if (b.dataset.a === 'back' && cur().lock) { locked = true; stack = [{ n: 'home' }]; return render(); }
  A[b.dataset.a](b.dataset);
});
$('app').addEventListener('input', e => {
  const v = cur(), k = { amt: 'd', title: 'd', where: 'd', date: 'd' }[e.target.id];
  if (k) v.d[e.target.id] = e.target.value; else v[e.target.id] = e.target.value;
});
$('app').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.target.blur(); });

/* ---------- practice copy: made-up numbers, kept only until the page is closed ---------- */
function practice() {
  const t = today(), m = t.slice(0, 7), add = (type, title, amt, cat) => S.items.push({ id: uid(), type, title, cents: amt * 100, date: m + '-01', cat: cat || null, rep: null });
  add('in', 'Paycheck', 1500); add('in', 'Side job', 200);
  add('out', 'Rent', 1100, 'home'); add('out', 'Groceries', 96, 'food'); add('out', 'Electric', 95, 'bills'); add('out', 'Phone', 60, 'bills'); add('out', 'Gas', 40, 'car');
  S.reps.push({ id: uid(), type: 'out', title: 'Rent', cents: 110000, cat: 'home', day: 1, next: nextMonth(m + '-01', 1) });
  for (const k of ['dobackup', 'pickfile', 'doshare']) A[k] = () => say('This button works in the finished app, not in the practice copy.');
}

/* ---------- starting up ---------- */
function refresh() { if (!broken && S.reps.some(r => r.next <= today())) change(() => {}); }
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  if (S.pin && !locked && !cur().lock && Date.now() - hiddenAt > 60000) { locked = true; code = ''; lockMsg = ''; return render(); }
  if (!locked) { refresh(); if (['home', 'in', 'out', 'cat', 'bills', 'reps', 'past'].includes(cur().n)) render(true); }
});
addEventListener('storage', e => { if (e.key === KEY) { load(); stack = [{ n: 'home' }]; if (S.pin) locked = true; render(); } });
if (PRACTICE) practice(); else load();
locked = !!S.pin && !broken; if (!locked) refresh();
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isPhone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (!PRACTICE && isPhone && !installed && !S.items.length) stack = [{ n: 'install' }];
render();
if (noStore && !PRACTICE) say('This browser is not saving information. Please open the app in Safari.');
if (!PRACTICE) {
  try { navigator.storage?.persist?.().catch(() => {}); } catch {}
  if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost') {
    const had = navigator.serviceWorker?.controller;
    navigator.serviceWorker?.register('sw.js').then(r => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); })).catch(() => {});
    navigator.serviceWorker?.addEventListener('controllerchange', () => { if (had && !broken && !locked && stack.length === 1 && cur().n === 'home') location.reload(); });
  }
}
