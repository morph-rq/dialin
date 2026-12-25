// Shared by the three concepts: product facts, prices, the selection and the WhatsApp link.
(() => {
  const D = window.DIALIN, KEY = 'dialin-selection';
  const NAMES = {
    tomir: ['Канделябры Tomir, пара, малахит', 'Tomir шамдалдары, жұп, малахит', 'Tomir candelabra, a pair, malachite'],
    column: ['Колонна из чёрного хрусталя с серебром', 'Қара хрусталь бағана, күміспен', 'Black crystal column with silver'],
    console75: ['Консоль 1875/M75', 'Консоль 1875/M75', 'Console 1875/M75'],
    malmirror: ['Зеркало, малахит', 'Айна, малахит', 'Mirror, malachite'],
    oval1: ['Картина в овальной раме', 'Сопақ жақтаудағы сурет', 'Painting in an oval frame'],
    oval2: ['Картина в овальной раме', 'Сопақ жақтаудағы сурет', 'Painting in an oval frame'],
    candelabra: ['Канделябр с серебром', 'Күмістелген шамдал', 'Candelabrum with silver'],
    basin: ['Раковина, малахит', 'Қолжуғыш, малахит', 'Hand basin, malachite'],
    mirror: ['Зеркало, посеребрённая бронза', 'Айна, күмістелген қола', 'Mirror, silver-plated bronze'],
    console30: ['Консоль, посеребрённая бронза', 'Консоль, күмістелген қола', 'Console, silver-plated bronze'],
    decanter: ['Флакон для духов Amber', 'Amber иіссу құтысы', 'Amber perfume bottle'],
  };
  const MATERIAL = { 'шелк': ['шёлк', 'жібек', 'silk'], 'шерсть': ['шерсть', 'жүн', 'wool'] };
  const LANGS = ['ru', 'kk', 'en'];
  let lang = 'ru';
  const L = () => LANGS.indexOf(lang), pick = (row) => row[L()];
  const num = (v, d = 0) => v.toLocaleString(lang === 'en' ? 'en-GB' : 'ru-RU', { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/[\u202f\s]/g, '\u00a0');
  const money = (v) => num(v) + '\u00a0₸';
  const metres = (r) => `${num(r.l, 2)} × ${num(r.w, 2)} м`.replace('м', lang === 'en' ? 'm' : 'м');
  const material = (m) => /шерст/.test(m) && /шелк/.test(m) ? pick(['шерсть и шёлк', 'жүн мен жібек', 'wool and silk']) : pick(MATERIAL[m] || [m, m, m]);

  const item = (id) => {
    const rug = D.rugs.find((r) => r.id === id);
    if (rug) return { id, name: pick(['Персидский ковёр', 'Парсы кілемі', 'Persian carpet']) + ' ' + metres(rug), a: rug.a, p: rug.p, q: 1, size: metres(rug), made: material(rug.m), img: `img/${id}.webp`, rug };
    const x = D.pieces[id];
    const by = id.startsWith('oval') ? 'Pozzoli' : 'Baldi';
    return { id, name: pick(NAMES[id]), a: id.startsWith('oval') ? 'QR.656' : x.a, p: x.p, q: x.q, by, pair: id === 'tomir', size: x.s ? '78 × 100 ' + pick(['см', 'см', 'cm']) : '', img: `img/${id}.webp` };
  };

  let saved = [];
  try { saved = JSON.parse(localStorage.getItem(KEY)) || []; } catch { /* storage may be blocked in a frame */ }
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* the list still works until the page closes */ } window.dispatchEvent(new Event('selection')); };
  const toggle = (entry) => { const at = saved.findIndex((s) => s.a === entry.a && s.id === entry.id); if (at < 0) saved.push(entry); else saved.splice(at, 1); keep(); };
  const has = (entry) => saved.some((s) => s.a === entry.a && s.id === entry.id);

  const wa = (text) => 'https://wa.me/77770998477?text=' + encodeURIComponent(text);
  const ask = (x) => wa(pick(['Здравствуйте! Интересует ', 'Сәлеметсіз бе! Мені қызықтырады: ', 'Hello! I am interested in ']) + `${x.name}, ${pick(['арт.', 'арт.', 'ref.'])} ${x.a}`);
  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (v != null) n.setAttribute(k, v);
    n.append(...kids.filter((k) => k != null)); return n;
  };
  window.KIT = { D, LANGS, item, money, metres, material, num, pick, wa, ask, toggle, has, el, saved: () => saved, lang: () => lang, setLang: (l) => { lang = l; document.documentElement.lang = l; } };
})();
