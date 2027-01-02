/* Nyay Sahayak — Nainital HC cause list + cases. Koi server nahi: data/ ki JSON files (GitHub roz banata hai). */
(function () {
  'use strict';
  var view = document.getElementById('view');
  var cache = { index: null, lists: {}, cases: {}, khoj: null, config: null, search: undefined };
  var WEEK = ['Ravivaar', 'Somvaar', 'Mangalvaar', 'Budhvaar', 'Guruvaar', 'Shukravaar', 'Shanivaar'];
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function store(k, v) {
    try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; }
    return v;
  }
  function getJSON(path) {
    return fetch(path, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  // Der se aaya jawab (dheema net) naye khule page ko na badle: page badal gaya ho to wahin ruk jao
  var nav = 0;
  function live(p) {
    var n = nav, ruko = function () { return new Promise(function () {}); };
    return p.then(function (v) { return n === nav ? v : ruko(); }, function (e) { if (n !== nav) return ruko(); throw e; });
  }
  function index() {
    // Beeti tareekh ki list nahi dikhaate: sirf aaj aur aage ki (purani data mein rehti hai)
    return cache.index ? Promise.resolve(cache.index) : live(getJSON('data/index.json').then(function (d) {
      var t = new Date(), pad = function (n) { return (n < 10 ? '0' : '') + n; };
      var today = t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate());
      d.allDates = d.dates;
      d.dates = d.dates.filter(function (x) { return x >= today; });
      cache.index = d; return d;
    }));
  }
  function list(date) {
    if (cache.lists[date]) return Promise.resolve(cache.lists[date]);
    return live(getJSON('data/causelist/' + date + '.json').then(function (d) { cache.lists[date] = d; return d; }));
  }
  function caseDoc(id) {
    if (cache.cases[id]) return Promise.resolve(cache.cases[id]);
    return live(getJSON('data/cases/' + id + '.json').then(function (d) { cache.cases[id] = d; return d; }));
  }
  function fmtDate(iso, long) {
    if (!iso) return '';
    var d = new Date(iso + 'T00:00:00');
    var s = d.getDate() + ' ' + MON[d.getMonth()];
    return long ? WEEK[d.getDay()] + ', ' + s + ' ' + d.getFullYear() : s;
  }
  function dayWord(iso) { // list ki tareekh: aaj / kal / '13 Oct'
    var t = new Date(), pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var ymd = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
    if (iso === ymd(t)) return 'aaj';
    t.setDate(t.getDate() + 1);
    return iso === ymd(t) ? 'kal' : fmtDate(iso);
  }
  function pickDay(dates) { // kaunsi list dikhaayein: aaj ki; shaam 3 baje ke baad agle din ki; warna sabse nayi
    var t = new Date(), pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var today = t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate());
    var up = dates.filter(function (d) { return t.getHours() >= 15 ? d > today : d >= today; }).sort();
    return up[0] || dates[0];
  }
  function dmy(iso) { return iso ? iso.split('-').reverse().join('.') : ''; }
  function caseId(no) { return (no || '').replace(/\//g, '-'); }
  function words(q) { return (q || '').toUpperCase().split(/\s+/).filter(Boolean); }
  function hit(e, ws) {
    var hay = ((e.raw || '') + ' ' + (e.case_no || '')).toUpperCase();
    return ws.every(function (w) { return hay.indexOf(w) >= 0; });
  }
  function hl(text, ws) {
    var out = esc(text);
    ws.forEach(function (w) {
      if (w.length < 2) return;
      out = out.replace(new RegExp('(' + esc(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi'), '<mark>$1</mark>');
    });
    return out;
  }
  function courtName(c) { return c.court_no ? 'Court No. ' + c.court_no : (c.judges[0] || c.bench || 'Registrar'); }
  function benchText(c) { return (c.court_no ? c.judges.join(' + ') : '') + (c.judges.length > 1 ? ' · Division Bench' : ''); }
  var NAV = {
    home: ['#/', 'Aaj', '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>'],
    court: ['#/list', 'Court', '<path d="M4 20h16M6 17V9M10 17V9M14 17V9M18 17V9M3 9l9-5 9 5z"/>'],
    mycase: ['#/', 'Mera case', '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>'],
    khoj: ['#/khoj', 'Khoj', '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>'],
    list: ['#/list', 'Cause list', '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/>'],
    mine: ['#/mine', 'Cases', '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>'],
    poochho: ['#/poochho', 'Poochho', '<path d="M4 5h16v11H9l-5 4z"/><path d="M9 10h6"/>'],
    settings: ['#/settings', 'Main', '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>']
  };
  function role() { return store('ns-role') || (store('ns-name') ? 'advocate' : null); } // purane users: naam hai to advocate
  function drawNav() {
    var tabs = role() === 'party' ? ['mycase', 'khoj', 'list', 'settings'] : ['home', 'court', 'khoj', 'mine', 'poochho'];
    var nav = document.querySelector('.nav');
    nav.hidden = !role();
    nav.innerHTML = '<span class="nb">Nyay Sahayak</span>' + tabs.map(function (t) {
      return '<a href="' + NAV[t][0] + '" data-tab="' + t + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + NAV[t][2] + '</svg>' + NAV[t][1] + '</a>';
    }).join('');
  }
  // Kis page par neeche kaunsa tab jala rahe
  var TAB_ALIAS = { advocate: { live: 'court', list: 'court', category: 'khoj' }, party: { live: 'list', category: 'khoj', mine: 'mycase', poochho: 'settings' } };
  function setTab(name) {
    name = (TAB_ALIAS[role()] || {})[name] || name;
    Array.prototype.forEach.call(document.querySelectorAll('.nav a'), function (a) {
      a.classList.toggle('on', a.getAttribute('data-tab') === name);
      if (a.getAttribute('data-tab') === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }
  var want = 0; // 'wapas' aane par page wahin khule jahan chhoda tha
  function render(html) {
    view.innerHTML = html;
    var hero = view.querySelector('.hero');
    if (hero && role()) {
      var id = hero.getAttribute('data-case'), t = document.createElement('div');
      t.className = 'tools';
      t.innerHTML = (id ? starBtn(id, hero.getAttribute('data-title')) : '') +
        (cur.indexOf('#/q') === 0 ? '' : '<a class="ib" href="#/q" aria-label="Kuch bhi dhoondho">' + ICON_SEARCH + '</a>') +
        (cur === '#/settings' ? '' : '<a class="ib" href="#/settings" aria-label="Main: naam aur settings">' + svg(NAV.settings[2]) + '</a>');
      hero.appendChild(t);
    }
    if (want && view.scrollHeight >= want + view.clientHeight) { view.scrollTop = want; want = 0; } else view.scrollTop = 0;
  }
  function fail(err) {
    render('<div class="pad"><div class="empty">Data nahi khula (' + esc(err && err.message) +
      '). Internet check karke dobara kholo.</div></div>');
  }
  function svg(d, cls) { return '<svg viewBox="0 0 24 24" aria-hidden="true"' + (cls ? ' class="' + cls + '"' : '') + '>' + d + '</svg>'; }
  var I = {
    star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/>',
    share: '<path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13"/>',
    cal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    play: '<rect x="3" y="5" width="18" height="13" rx="2"/><path d="M10 9l5 2.5-5 2.5z"/>',
    file: '<path d="M4 6h6l2 2h8v11H4z"/>',
    print: '<path d="M7 9V4h10v5M7 17H4v-7h16v7h-3M7 14h10v6H7z"/>'
  };
  var ICON_SEARCH = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
  var ICON_BACK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>';
  var ICON_NEXT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
  var ICON_DOWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>';

  function rowHtml(e, ws, level, me, ctx) { // level: 2 = record + vishleshan, 1 = sirf record, khaali = kuch nahi; me = mera naam -> highlighter
    var party = [e.pet, e.res].filter(Boolean).join(' v. ');
    var body = '<span class="item' + (String(e.item).length > 3 ? ' sm' : '') + '">' + esc(e.item) + '</span><span class="body">' +
      '<span class="no">' + hl(e.case_no || '', ws) + '</span>' +
      '<span class="party">' + hl(party, ws) + '</span>' +
      (e.adv ? '<span class="adv">' + hl(e.adv, ws) + '</span>' : '') +
      '<span class="chips">' + (e.section ? '<span class="chip">' + esc(e.section) + '</span>' : '') +
      (e.apps && e.apps.length ? '<span class="chip warn">' + e.apps.length + ' application</span>' : '') +
      (level === 2 ? '<span class="chip good">Vishleshan hai</span>' : level ? '<span class="chip blue">Record hai · vishleshan baaki</span>' :
        '<span class="adv">Vishleshan nahi</span>') + '</span></span>';
    return '<div class="rw' + (me && me.length && hit(e, me) ? ' mine' : '') + '"><a class="row" href="#/case/' + esc(caseId(e.case_no)) + '">' + body + '</a><span class="acts">' +
      (e.case_no ? starBtn(caseId(e.case_no), party) : '') +
      (ctx ? '<button type="button" class="ib" data-share="' + esc(shareLine(e, ctx.when, ctx.c, null)) + '" aria-label="' + esc(e.case_no) + ' client ya munshi ko bhejo">' + svg(I.share) + '</button>' : '') + '</span></div>';
  }

  function courtsHtml(data, ws, known, me, when) { // when diya ho to har case par 'bhejo' bhi
    var total = 0, courts = 0, html = '', jump = '';
    data.courts.forEach(function (c, i) {
      var rows = c.entries.filter(function (e) { return !ws.length || hit(e, ws); });
      if (!rows.length) return;
      total += rows.length; courts += 1;
      jump += '<button type="button" class="pill" data-jump="ct-' + i + '">' + esc(c.court_no ? 'Court ' + c.court_no : courtName(c).replace(/^Hon'ble (Mr\.|Ms\.|Mrs\.)? ?/i, '')) + ' · ' + rows.length + '</button>';
      html += '<section class="court" data-sec="ct-' + i + '"><div class="court-h"><div><strong>' + esc(courtName(c)) + '</strong><span>' +
        esc(benchText(c)) + '</span></div>' + (c.time ? '<span class="chip">' + esc(c.time) + '</span>' : '') + '</div>' +
        rows.map(function (e) { return rowHtml(e, ws, known[caseId(e.case_no)], me, when ? { when: when, c: c } : null); }).join('') + '</section>';
    });
    return { html: html, total: total, courts: courts, jump: courts > 1 ? '<div class="strip" role="group" aria-label="Court chuno">' + jump + '</div>' : '' };
  }

  // ---------- Meri file: star kiye case, note, diary, rakhe hue faisle. Sab sirf is phone par. ----------
  function jget(k) { try { var v = JSON.parse(store(k) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
  function jset(k, v) { store(k, JSON.stringify(v)); }
  function starred(id) { return jget('ns-star').some(function (x) { return x.id === id; }); }
  function starBtn(id, title) {
    var on = starred(id);
    return '<button type="button" class="ib' + (on ? ' on' : '') + '" data-star="' + esc(id) + '" data-title="' + esc(title || '') + '" aria-pressed="' + on + '" aria-label="' + esc(id.replace(/-/g, '/')) + ' meri file mein rakho">' + svg(I.star) + '</button>';
  }
  function toast(t) {
    var o = document.querySelector('.net.toast'); if (o) o.remove();
    var b = document.createElement('div'); b.className = 'net toast'; b.setAttribute('role', 'status'); b.textContent = t;
    document.body.appendChild(b); setTimeout(function () { b.remove(); }, 2200);
  }
  function noteOf(id) { return store('ns-note-' + id) || ''; }
  function diaryAdd(d, t, c) {
    var all = jget('ns-diary');
    if (all.some(function (x) { return x.d === d && x.t === t && (x.c || '') === (c || ''); })) return;
    all.push({ k: Date.now() + '-' + all.length, d: d, t: t, c: c || '' }); jset('ns-diary', all);
  }
  // Mere case: naam, star, ya party ke jode hue
  function isMine(idx) {
    var ws = words(store('ns-name')), own = {};
    jget('ns-star').forEach(function (x) { own[x.id] = 1; });
    myCases().forEach(function (no) { own[caseId(no)] = 1; });
    return function (c) { return own[c.id] || (role() !== 'party' && ws.length && ws.every(function (w) { return (c.advocates.join(' ') + ' ' + c.title).toUpperCase().indexOf(w) >= 0; })); };
  }
  function myDates(idx, lists) { // [{d, t, sub, id, k}] aaj aur aage: court ki agli tareekh + cause list + diary
    var t0 = todayIso(), f = isMine(idx), seen = {}, out = [], ws = role() === 'party' ? [] : words(store('ns-name')), own = {};
    jget('ns-star').forEach(function (x) { own[x.id] = 1; }); myCases().forEach(function (no) { own[caseId(no)] = 1; });
    (lists || []).forEach(function (data) {
      if (!data || data.date < t0) return;
      data.courts.forEach(function (c) { c.entries.forEach(function (e) {
        var id = caseId(e.case_no);
        if (!e.case_no || seen[data.date + id] || !(own[id] || (ws.length && hit(e, ws)))) return;
        seen[data.date + id] = 1;
        out.push({ d: data.date, id: id, t: e.case_no, sub: courtName(c) + ' · item ' + e.item + ' · ' + [e.pet, e.res].filter(Boolean).join(' v. ') });
      }); });
    });
    idx.cases.forEach(function (c) {
      if (!c.next_date || c.next_date < t0 || seen[c.next_date + c.id] || !f(c)) return;
      out.push({ d: c.next_date, id: c.id, t: c.case_no, sub: c.title });
    });
    jget('ns-diary').forEach(function (x) { out.push({ d: x.d, id: x.c, t: x.t, sub: x.c ? x.c.replace(/-/g, '/') : 'Meri diary', k: x.k }); });
    return out.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
  }
  function dtRow(x) {
    var d = new Date(x.d + 'T00:00:00'), in1 = '<span class="d"><b>' + d.getDate() + '</b><small>' + MON[d.getMonth()] + '</small></span><span class="t"><b>' + esc(x.t) + '</b>' + esc(x.sub) + '</span>';
    return x.id ? '<a class="dt" href="#/case/' + esc(x.id) + '">' + in1 + '</a>' : '<a class="dt" href="#/diary?d=' + esc(x.d) + '">' + in1 + '</a>';
  }
  function agliHtml(all) {
    var up = all.filter(function (x) { return x.d >= todayIso(); });
    return '<h2 class="h2">Agli tareekhein<a href="#/diary">Diary kholo</a></h2>' + (up.length ? '<section class="court">' + up.slice(0, 5).map(dtRow).join('') + '</section>' :
      '<div class="empty">Abhi koi agli tareekh nahi. Court tareekh dega to yahan aayegi; apni tareekh Diary mein khud bhi likh sakte hain.</div>');
  }
  function toolsHtml() {
    var t = [['#/diary', I.cal, 'Diary', 'Agli tareekhein, yaad-dahani'], ['#/limit', I.clock, 'Limitation', 'Appeal ki aakhri tareekh'], ['#/file', I.file, 'Meri file', 'Star case, faisle, note'],
      ['#/category', I.grid, 'Vishay', 'Bail, service, land ke faisle'], ['#/live', I.play, 'Live court', 'Board aur streaming'], ['#/list', NAV.list[2], 'Cause list', 'Poori list, har court'],
      ['#/s', NAV.khoj[2], 'Shabd se khoj', '3 lakh faislon mein'], ['#/poochho', NAV.poochho[2], 'Poochho', 'Kuch bhi poochhiye']];
    if (role() === 'party') t = t.slice(0, 7);
    return '<h2 class="h2">Auzaar</h2><div class="grid">' + t.map(function (x) { return '<a class="tile" href="' + x[0] + '">' + svg(x[1]) + '<b>' + x[2] + '</b><span>' + x[3] + '</span></a>'; }).join('') + '</div>';
  }

  // ---------- Pehli baar: aap kaun hain ----------
  function viewStart() {
    drawNav();
    render('<header class="hero welcome"><div class="kicker">Nyay Sahayak</div><h1>Court ka din, ek jagah</h1>' +
      '<div class="sub">Nainital High Court · roz ki cause list, aapke cases aur unka vishleshan</div></header>' +
      '<div class="pad"><p class="p"><b>Aap kaun hain?</b> Usi hisaab se app aapko dikhayega.</p>' +
      '<button type="button" class="card pick" data-role="advocate"><span class="lbl brand">Advocate</span>' +
      '<b class="serif">Main vakeel hoon</b><span class="muted">Mere naam se roz ke cases, poori cause list, har case ka vishleshan aur milte-julte faisle.</span></button>' +
      '<button type="button" class="card pick" data-role="party"><span class="lbl brand">Party / aam vyakti</span>' +
      '<b class="serif">Mera apna case hai</b><span class="muted">Apna case number daalo: kab lagega, kis court mein, ab tak kya hua aur aage kya.</span></button>' +
      '<p class="muted">Baad mein "Main" mein badal sakte hain. Sab jaankari sirf is phone par rehti hai.</p></div>');
    Array.prototype.forEach.call(document.querySelectorAll('.pick'), function (b) {
      b.addEventListener('click', function () {
        store('ns-role', b.getAttribute('data-role'));
        drawNav();
        go(b.getAttribute('data-role') === 'party' ? '#/' : '#/settings');
      });
    });
  }

  // ---------- Party: mera case ----------
  var TYPES = ['WPSS', 'WPSB', 'WPMS', 'WPMB', 'WPCRL', 'WPPIL', 'SPA', 'BA1', 'ABA', 'C482', 'C528', 'CRLA', 'CRLR',
    'FA', 'SA', 'AO', 'CLR', 'CLCON', 'ITA', 'ARBAP', 'BA2', 'BA3', 'SPLA', 'GA', 'C24', 'DAO', 'CRJA', 'ITR', 'CTR', 'HABC', 'DSPA', 'C407', 'BCA', 'SABA', 'C447',
    'BAST', 'DCRLR', 'TTR', 'STR', 'LAO', 'RERAAPPEAL', 'COMP', 'CEXA'];
  function myCases() { try { return JSON.parse(store('ns-cases') || '[]'); } catch (e) { return []; } }
  function upcoming(idx, today) {
    var dates = idx.dates.filter(function (d) { return d >= today; }).sort();
    return Promise.all(dates.map(function (d) { return list(d).catch(function () { return null; }); }));
  }
  function todayIso() {
    var t = new Date(), pad = function (n) { return (n < 10 ? '0' : '') + n; };
    return t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate());
  }
  function viewMyCase() {
    setTab('mycase');
    var mine = myCases();
    var form = '<form id="add" class="card"><span class="lbl brand">Case jodo</span><div class="trio">' +
      '<label class="field"><span>Type</span><select id="ct">' + TYPES.map(function (t) { return '<option>' + t + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>Number</span><input id="cn" inputmode="numeric" pattern="[0-9]*" placeholder="818" required></label>' +
      '<label class="field"><span>Saal</span><input id="cy" inputmode="numeric" pattern="[0-9]*" placeholder="2025" maxlength="4" required></label></div>' +
      '<button class="btn" type="submit">Dekho</button><span class="muted">Case number aapke vakeel ki parchi ya court ki receiving par hota hai, jaise WPSS / 818 / 2025.</span></form>';
    index().then(function (idx) {
      return upcoming(idx, todayIso()).then(function (lists) {
        var cards = mine.map(function (no) {
          var id = caseId(no), rec = idx.cases.filter(function (c) { return c.id === id; })[0], hits = [];
          lists.forEach(function (data) {
            if (!data) return;
            data.courts.forEach(function (c) { c.entries.forEach(function (e) { if (e.case_no === no) hits.push({ d: data.date, c: c, e: e }); }); });
          });
          var h = hits[0];
          return '<a class="card link mycase" href="#/case/' + esc(id) + '"><div class="mc-top"><b>' + esc(no) + '</b>' +
            (h ? '<span class="chip brand">' + esc(dayWord(h.d)) + ' lagega</span>' : rec && rec.next_date ? '<span class="chip blue">Agli: ' + esc(dmy(rec.next_date)) + '</span>' : '<span class="chip">Tareekh abhi nahi</span>') +
            '</div><span>' + esc(rec ? rec.title : (h ? [h.e.pet, h.e.res].filter(Boolean).join(' v. ') : '')) + '</span>' +
            (h ? '<div class="today"><b>' + esc(fmtDate(h.d)) + '</b><span>' + esc(courtName(h.c)) + ' · item ' + esc(h.e.item) + '<small>' + esc(benchText(h.c)) + (h.c.time ? ' · ' + esc(h.c.time) : '') + '</small></span></div>' : '') +
            '<span class="go">' + (rec ? 'Poori jaankari aur vishleshan' : 'Dekho') + ICON_NEXT + '</span></a>';
        }).join('');
        render('<header class="hero"><div class="kicker">Nainital High Court</div><h1>Mera case</h1><div class="sub">' +
          (mine.length ? mine.length + ' case · cause list aate hi yahan dikhega' : 'Apna case number daalo') + '</div></header><div class="pad">' +
          cards + form + aage(idx.dates, todayIso()) + (mine.length || jget('ns-diary').length || jget('ns-star').length ? agliHtml(myDates(idx, lists)) : '') + toolsHtml() +
          '<p class="muted">Court ki cause list se (court ki site aur eCourts). Update: ' + esc((idx.generated_at || '').replace('T', ' ').slice(0, 16)) + ' UTC.</p></div>');
        bindAdd();
      });
    }).catch(function () { render('<header class="hero"><h1>Mera case</h1></header><div class="pad">' + form + '</div>'); bindAdd(); });
    function bindAdd() {
      document.getElementById('add').addEventListener('submit', function (ev) {
        ev.preventDefault();
        var no = document.getElementById('ct').value + '/' + (+document.getElementById('cn').value) + '/' + document.getElementById('cy').value.trim();
        if (!/^[A-Z0-9]+\/\d+\/\d{4}$/.test(no)) return;
        var m = myCases().filter(function (x) { return x !== no; }); m.unshift(no);
        store('ns-cases', JSON.stringify(m.slice(0, 20)));
        go('#/case/' + caseId(no));
      });
    }
  }

  // ---------- Khoj: apne case ki baat likho -> vishay, review, supporting faisle ----------
  // Hinglish shabd -> English (niyam English faislon ke shabdon par bane hain)
  var HING = [
    [/anukamp|mritak ?ashrit|ashrit/i, 'compassionate appointment dying in harness'], [/mrityu|maut|dehant|nidhan|guzar/i, 'died death harness'],
    [/naukri|niyukti/i, 'appointment'], [/aavedan|avedan|arzi|application/i, 'application'], [/\bder\b|vilamb|der se|late/i, 'delay belated'],
    [/vivahit beti|shadi ?shuda beti|married beti/i, 'married daughter'], [/bahu/i, 'daughter in law'], [/doosri patni|dusri patni|second wife/i, 'second wife'],
    [/nabalig|minor/i, 'minor years after'], [/pehle se naukri|already (in )?job|(bhai|behen|bahan|maa|mother|brother|sister|pati|husband)[^.]{0,40}(naukri|job|service|employ)|(naukri|job|service)[^.]{0,40}(bhai|behen|brother|sister)/i, 'already employed gainfully employed brother employed brother government service'],
    [/sarkari naukri|government job|govt job|sarkari job/i, 'government service'], [/pita|father|papa|pitaji/i, 'father'],
    [/garib|aarthik|paise nahi|tangi/i, 'indigent financial condition penury'], [/pension|pensan/i, 'pension rules pensionary benefits'],
    [/padonnati|pramotion|promotion|tarakki/i, 'promotion seniority departmental promotion committee'], [/varishtata|seniority/i, 'seniority list'],
    [/tabadla|transfer/i, 'transfer order transfer policy'], [/niyamit|pakka karo|regulari/i, 'regularisation services regularization rules'],
    [/dainik|daily wage|samvida|contract par|upnal|outsourc/i, 'daily wage contractual employee'], [/nilamb|suspend/i, 'suspension order placed under suspension'],
    [/barkhast|nikal diya|nikala|terminat|dismiss/i, 'termination services dismissal service disciplinary proceedings'],
    [/vetan|tankhwah|salary|pay scale/i, 'pay scale parity equal pay for equal work'], [/vasooli|recovery/i, 'recovery excess payment'],
    [/gratuity|gratuiti|leave encash/i, 'gratuity leave encashment'], [/agrim zamanat|anticipatory/i, 'anticipatory bail'],
    [/zamanat|jamanat|bail/i, 'bail section 439'], [/dahej|dowry|498/i, 'dowry prohibition 498A'], [/talak|talaq|divorce/i, 'decree of divorce'],
    [/gujara|kharcha|maintenance|bharan ?poshan/i, 'maintenance section 125 interim maintenance'], [/cheque|check bounce/i, 'negotiable instruments 138'],
    [/zameen|jameen|bhumi|khatauni|daakhil|dakhil kharij|mutation/i, 'mutation revenue records khatauni'], [/kiraye?dar|makan malik|eviction/i, 'eviction tenant landlord tenant'],
    [/hatya|murder|302/i, 'section 302'], [/balatkar|rape|376/i, 'section 376 rape'], [/ganja|charas|smack|ndps|nasha/i, 'NDPS Act'],
    [/fir (radd|quash)|quash|radd/i, 'quash first information report section 482'], [/durghatna|accident|mact/i, 'Motor Accident Claims Tribunal just compensation'],
    [/bachche ki custody|custody/i, 'custody child welfare of the child'], [/tender|theka/i, 'tender bid notice inviting tender'],
    [/bharti|recruitment|vigyapti|advertisement/i, 'eligibility qualification advertisement merit list select list'], [/aarakshan|reservation/i, 'reservation recruitment horizontal reservation']
  ];
  function expand(text) {
    var extra = HING.filter(function (h) { return h[0].test(text); }).map(function (h) { return h[1]; });
    return text + ' ' + extra.join(' ');
  }
  function ruleHit(rules, text) {
    return rules.filter(function (alt) { return alt.every(function (r) { return new RegExp(r, 'i').test(text); }); }).length;
  }
  function khojIndex() {
    return cache.khoj ? Promise.resolve(cache.khoj) : live(getJSON('data/khoj/index.json').then(function (d) { cache.khoj = d; return d; }));
  }
  var GOOD = ['Paksh mein', 'Aanshik paksh mein', 'Nirdesh: vibhag vichaar kare'];
  function judgCard(j, label) {
    var good = GOOD.indexOf(j.tag.split(' · ')[0]) >= 0, bad = /^Khilaf/.test(j.tag);
    return '<a class="card link jc" href="#/kj/' + j.id + (label ? '?m=' + encodeURIComponent(label) : '') + '"><div class="chips"><span class="chip ' + (j.court === 'Supreme Court' ? 'dark' : 'blue') + '">' + esc(j.court) + '</span>' +
      '<span class="chip ' + (good ? 'good' : bad ? 'warn' : '') + '">' + esc(j.tag.split(' · ')[0]) + '</span></div>' +
      '<b class="serif">' + esc(j.title) + '</b><span class="muted">' + esc(j.cite) + '</span>' +
      '<p class="p serif quote">' + esc(j.quote) + '</p><span class="go">Poora faisla padho' + ICON_NEXT + '</span></a>';
  }
  function sides(list) { // support / against / anya — case ke 'Faisle' tab aur saar ke liye
    var seen = {}, out = { good: [], bad: [], other: [] };
    list.forEach(function (j) {
      var k = j.title + j.cite; if (seen[k]) return; seen[k] = 1;
      var t = (j.tag || '').split(' · ')[0];
      out[j.side || (GOOD.indexOf(t) >= 0 ? 'good' : /^Khilaf/.test(t) ? 'bad' : 'other')].push(j);
    });
    return out;
  }
  function judgGroups(list, label, jump) {
    var card = function (j) { return judgCard(j, label); };
    var seen = {}, uniq = list.filter(function (j) { var k = j.title + j.cite; if (seen[k]) return false; seen[k] = 1; return true; });
    var good = uniq.filter(function (j) { return GOOD.indexOf(j.tag.split(' · ')[0]) >= 0; });
    var bad = uniq.filter(function (j) { return /^Khilaf/.test(j.tag); });
    var other = uniq.filter(function (j) { return good.indexOf(j) < 0 && bad.indexOf(j) < 0; });
    var sec = function (k) { return jump ? ' data-sec="' + k + '"' : ''; };
    return (jump && (good.length || bad.length) ? ratio(good.length, bad.length, other.length) + '<div class="jump" role="group" aria-label="Seedha jaao">' +
        '<button type="button" class="good" data-jump="good">Paksh · ' + good.length + '</button>' +
        '<button type="button" class="bad" data-jump="bad">Khilaf · ' + bad.length + '</button>' +
        (other.length ? '<button type="button" data-jump="other">Anya · ' + other.length + '</button>' : '') + '</div>' : '') +
      (good.length ? '<span class="lbl good"' + sec('good') + '>Aapke paksh mein ja sakte hain · ' + good.length + '</span>' + good.map(card).join('') : '') +
      (bad.length ? '<span class="lbl bad"' + sec('bad') + '>Dhyaan rahe: in mein court ne maang nahi maani · ' + bad.length + '</span>' + bad.map(card).join('') : '') +
      (other.length ? '<span class="lbl"' + sec('other') + '>Anya (nipataara / nateeja saaf nahi) · ' + other.length + '</span>' + other.map(card).join('') : '');
  }
  function copyBtn(title, cite, date, court, nat) {
    var h = cur.split('?')[0], on = jget('ns-faisle').some(function (x) { return x.h.split('?')[0] === h; });
    return '<div class="two"><button type="button" class="btn ghost" data-copy="' + esc([title, cite, dmy(date)].filter(Boolean).join(', ')) + '">Citation copy karo</button>' +
      '<button type="button" class="btn ghost" data-save="' + esc(JSON.stringify({ h: cur, title: title, cite: cite, d: date || '', court: court || '', nat: nat || '' })) + '">' + (on ? 'File se hatao' : 'Meri file mein rakho') + '</button></div>';
  }
  function ratio(g, b, o) { // paksh : khilaf ek patti mein (sirf ginti, jeetne ka % nahi)
    return g + b + o ? '<div class="ratio" role="img" aria-label="Paksh ' + g + ', khilaf ' + b + ', anya ' + o + '"><i class="g" style="flex:' + g + '"></i><i class="b" style="flex:' + b + '"></i><i class="o" style="flex:' + o + '"></i></div>' : '';
  }
  // Khoj ke teen raaste, ek hi jagah
  function khojSeg(on) {
    return '<div class="seg" role="group" aria-label="Khoj ka tareeka">' + [['#/khoj', 'Case ki baat'], ['#/s', 'Shabd se'], ['#/category', 'Vishay se']].map(function (x, i) {
      return '<a href="' + x[0] + '"' + (i === on ? ' class="on" aria-current="page"' : '') + '>' + x[1] + '</a>'; }).join('') + '</div>';
  }
  function courtSeg(on) {
    return '<div class="seg" role="group" aria-label="Court">' + [['#/list', 'Cause list'], ['#/live', 'Live board']].map(function (x, i) {
      return '<a href="' + x[0] + '"' + (i === on ? ' class="on" aria-current="page"' : '') + '>' + x[1] + '</a>'; }).join('') + '</div>';
  }
  function topicResult(t, text, others) {
    return live(getJSON('data/khoj/t/' + t.id + '.json')).then(function (d) {
      var found = t.issues.filter(function (x) { return text && ruleHit(x.rules, text); });
      var focus = [];
      found.forEach(function (x) { focus = focus.concat((d.by_mudda[x.mudda] || []).map(function (j) { j._m = x.mudda; return j; })); });
      var html = '<div class="card key"><span class="lbl brand">' + (text ? 'Aapke case ka vishay' : 'Vishay') + '</span><div class="chips">' +
        [t.shreni, t.vishay, t.upvishay].map(function (x) { return '<span class="chip blue">' + esc(x) + '</span>'; }).join('') +
        found.map(function (x) { return '<span class="chip brand">' + esc(x.mudda) + '</span>'; }).join('') + '</div>' +
        '<span class="muted">Database mein is vishay ke ' + t.faisle + ' mukhya faisle' + (t.jaancha ? '' : ' · is vishay ka niyam abhi jaancha ja raha hai') + '</span>' +
        (others && others.length ? '<span class="muted">Ye bhi ho sakta hai: ' + others.map(function (o) { return '<a href="#/khoj/t/' + o.id + '">' + esc(o.upvishay) + '</a>'; }).join(', ') + '</span>' : '') + '</div>';
      if (t.issues.length) {
        html += '<div class="card"><span class="lbl">Case review: is vishay ke mudde</span>' + t.issues.map(function (x) {
          var on = found.indexOf(x) >= 0;
          return '<div class="pt"><span class="mark ' + (on ? 'good' : 'dark') + '">' + (on ? '✓' : '?') + '</span><span>' + esc(x.mudda) +
            ' <span class="muted">· ' + x.faisle + ' faisle · ' + (on ? 'aapki baat mein hai' : 'kya yeh aapke case mein hai? Ho to likh kar dobara khojo') + '</span></span></div>';
        }).join('') + '</div>';
      }
      html += '<div class="card dark"><span class="lbl light">Vakeel ke paas le jaana</span>' +
        ['Petition / aavedan ki copy aur uski tareekh ka saboot', 'Vibhag ka order (reject / latkaane wala) aur usmein likhi wajah',
          'Jo niyam ya GO lagta hai uski copy', 'Neeche ke faislon mein se jo aapke tathyon se milte hon']
          .map(function (x) { return '<div class="pt"><span class="mark dark">✓</span><span>' + esc(x) + '</span></div>'; }).join('') + '</div>';
      if (focus.length) {
        var g = focus.filter(function (j) { return GOOD.indexOf(j.tag.split(' · ')[0]) >= 0; }).length, b = focus.filter(function (j) { return /^Khilaf/.test(j.tag); }).length;
        html += '<div class="card key"><span class="lbl brand">Aapke sawaal par court ka rukh</span><p class="p">' + esc(found.map(function (x) { return x.mudda; }).join(', ')) +
          ' ke ' + focus.length + ' chune faislon mein: <b>' + g + '</b> mein court ne maang maani ya vibhag ko dobara vichaar karne ko kaha, <b>' + b + '</b> mein nahi maani.</p>' +
          '<span class="muted">Har faisla apne tathyon par hai — kaunsa aap par lagta hai, neeche padh kar dekho.</span></div>' +
          judgGroups(focus, found[0].mudda, true) +
          '<details class="order"><summary><b>Is vishay ke aur faisle</b><span class="muted">' + d.judgments.length + '</span></summary><div class="pad">' + judgGroups(d.judgments, t.upvishay) + '</div></details>';
      } else {
        html += judgGroups(d.judgments, t.upvishay, true);
      }
      html += '<p class="muted">Faisle niyamon se machine ne chune hain; quote faisle ka asli paragraph hai. Har faisla aapke tathyon par lagta hai ya nahi, yeh vakeel se jaanch lein. Koi jeetne ka % nahi.</p>';
      return html;
    });
  }
  // ---------- Keyword search (poora database, space/app.py server par) ----------
  function searchUrl() {
    return cache.search !== undefined ? Promise.resolve(cache.search) :
      getJSON('data/search.json').then(function (d) { return (cache.search = d.url || ''); }, function () { return (cache.search = ''); });
  }
  function searchApi(path) {
    return live(searchUrl().then(function (u) {
      if (!u) throw new Error('band');
      return fetch(u.replace(/\/$/, '') + path).then(function (r) { return r.json().then(function (d) { d._status = r.status; return d; }); });
    }));
  }
  function opt(name, val, list) {
    return '<select name="' + name + '">' + list.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === (val || '') ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>';
  }
  function searchForm(p) {
    return '<form id="sf" class="card key"><span class="lbl brand">Poore database mein shabd se dhoondo · 3 lakh faisle</span>' +
      '<label class="field"><span>Shabd (jaise Indian Kanoon): "do shabd" = saath mein, -shabd = ye na ho</span>' +
      '<input id="sq" name="q" value="' + esc(p.q || '') + '" placeholder=\'"compassionate appointment" delay\' autocomplete="off"></label>' +
      '<div class="trio">' + opt('court', p.court, [['', 'Dono court'], ['SC', 'Supreme Court'], ['UKHC', 'Nainital HC']]) +
      opt('n', p.n, [['', 'Nateeja'], ['good', 'Court ne maana'], ['bad', 'Nahi maana']]) +
      '<input name="from" inputmode="numeric" maxlength="4" placeholder="Saal se" value="' + esc(p.from || '') + '"></div>' +
      '<button class="btn" type="submit">' + ICON_SEARCH + 'Dhoondo</button></form>';
  }
  function searchFormWire() {
    var f = document.getElementById('sf');
    if (!f) return;
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var q = ['q', 'court', 'n', 'from'].map(function (k) { var v = (f.elements[k].value || '').trim(); return v ? k + '=' + encodeURIComponent(v) : ''; }).filter(Boolean).join('&');
      if (f.elements.q.value.trim()) go('#/s?' + q);
    });
  }
  function snip(t) { return esc(t).replace(/\[\[/g, '<mark>').replace(/\]\]/g, '</mark>'); }
  function viewSearch(params) {
    setTab('khoj');
    var page = +params.page || 0;
    var qs = 'q=' + encodeURIComponent(params.q || '') + (params.court ? '&court=' + params.court : '') + (params.n ? '&nateeja=' + params.n : '') +
      (params.from ? '&from=' + encodeURIComponent(params.from) : '');
    var head = '<header class="hero"><div class="kicker">Khoj</div><h1>Shabd se khoj</h1>' + khojSeg(1) + '</header><div class="pad">' + searchForm(params);
    if (!(params.q || '').trim()) { render(head + '<p class="muted">Supreme Court aur Nainital High Court ke faislon ke poore text mein. Nateeje mein wahi paragraph dikhega jahan aapke shabd hain.</p></div>'); searchFormWire(); return; }
    render(head + '<div class="empty">Dhoondh rahe hain…</div></div>'); searchFormWire();
    searchApi('/search?' + qs + '&page=' + page).then(function (d) {
      if (d.jaag) { render(head + '<div class="empty">Search server so raha tha, ab jaag raha hai (2-5 minute). Thodi der mein dobara dabaiye.</div></div>'); searchFormWire(); return; }
      if (d.error) { render(head + '<div class="empty">' + esc(d.error) + '</div></div>'); searchFormWire(); return; }
      var html = head + '<p class="muted">' + (d.total ? d.total + (d.more ? '+' : '') + ' faisle mile' : 'Koi faisla nahi mila — shabd kam karke dekhiye') + (d.ms ? ' · ' + (d.ms / 1000).toFixed(1) + ' sec' : '') + '</p>' +
        d.results.map(function (j) {
          var good = GOOD.indexOf(j.nateeja) >= 0, bad = /^Khilaf/.test(j.nateeja || '');
          return '<a class="card link jc" href="#/sj/' + j.id + '?' + qs + '"><div class="chips"><span class="chip ' + (j.court === 'Supreme Court' ? 'dark' : 'blue') + '">' + esc(j.court) + '</span>' +
            (j.nateeja ? '<span class="chip ' + (good ? 'good' : bad ? 'warn' : '') + '">' + esc(j.nateeja) + '</span>' : '') + '</div>' +
            '<b class="serif">' + esc(j.title) + '</b><span class="muted">' + esc([j.cite || j.case_no, dmy(j.date), j.judges].filter(Boolean).join(' · ')) + '</span>' +
            '<p class="p serif quote">' + snip(j.snippet) + (j.para ? ' <span class="muted">(para ' + esc(j.para) + ')</span>' : '') + '</p>' +
            (j.paras > 1 ? '<span class="muted">Is faisle ke ' + j.paras + ' paragraph mein ye shabd</span>' : '') + '</a>';
        }).join('') +
        ((page + 1) * 20 < d.total ? '<a class="btn ghost" href="#/s?' + qs + '&page=' + (page + 1) + '">Aage ke faisle</a>' : '') + '</div>';
      render(html); searchFormWire();
    }).catch(function (err) {
      render(head + '<div class="empty">' + (err.message === 'band' ? 'Keyword search abhi chalu nahi hua. Jaldi aa raha hai.' :
        'Search server se jud nahi paaye (so raha ho to 2-5 minute mein jaagta hai). Dobara dabaiye.') + '</div></div>'); searchFormWire();
    });
  }
  function viewSearchJudgment(id, params) {
    setTab('khoj');
    var qs = 'q=' + encodeURIComponent(params.q || '') + (params.court ? '&court=' + params.court : '') + (params.n ? '&n=' + params.n : '') + (params.from ? '&from=' + encodeURIComponent(params.from) : '');
    render('<div class="pad"><div class="empty">Faisla khul raha hai…</div></div>');
    searchApi('/j/' + encodeURIComponent(id) + '?q=' + encodeURIComponent(params.q || '')).then(function (d) {
      if (d.error) throw new Error(d.error);
      var bySeq = {}, seen = {}; d.paras.forEach(function (p) { bySeq[p.seq] = p; });
      d.hits.forEach(function (q) { seen[q] = 1; });
      var words = (params.q || '').replace(/"/g, ' ').split(/\s+/).filter(function (w) { return w.length > 2 && w[0] !== '-'; });
      var hl = function (t) { var h = esc(t); words.forEach(function (w) { h = h.replace(new RegExp('\\b(' + w.replace(/[^A-Za-z0-9]/g, '') + '\\w*)', 'gi'), '<mark>$1</mark>'); }); return h; };
      var good = GOOD.indexOf(d.nateeja) >= 0, bad = /^Khilaf/.test(d.nateeja || '');
      var cite = [d.cite, d.report, d.case_no].filter(Boolean).join(' · ');
      var html = '<header class="hero"><a class="back" href="#/s?' + qs + '">' + ICON_BACK + 'Khoj ke nateeje</a><div class="chips"><span class="chip ' + (d.court === 'Supreme Court' ? 'dark' : 'blue') + '">' + esc(d.court) + '</span>' +
        (d.nateeja ? '<span class="chip ' + (good ? 'good' : bad ? 'warn' : '') + '">' + esc(d.nateeja) + '</span>' : '') + '</div>' +
        '<h1 class="long">' + esc(d.title) + '</h1><div class="sub">' + esc(cite) + ' · ' + esc(dmy(d.date)) + '</div></header><div class="pad">' +
        (d.hits.length ? '<span class="lbl brand">"' + esc(params.q) + '" — faisle mein kahan</span>' + d.hits.filter(function (q) { return bySeq[q]; }).map(function (q) {
          var p = bySeq[q]; return '<div class="card key"><span class="lbl">' + (p.no ? 'Para ' + esc(p.no) : 'Paragraph') + '</span><p class="p serif">' + hl(p.text) + '</p></div>';
        }).join('') : '') +
        '<div class="card"><span class="lbl">Record</span><p class="p">' + [['Court', d.court], ['Tareekh', dmy(d.date)], ['Bench', (d.judges || '').replace(/[\[\]"]/g, '')], ['Citation', cite],
          ['Court ka nateeja', d.disposal], ['Pages', d.pages]].filter(function (x) { return x[1]; }).map(function (x) { return '<b>' + x[0] + ':</b> ' + esc(x[1]); }).join('<br>') + '</p></div>' +
        copyBtn(d.title, cite, d.date, d.court, d.nateeja) +
        '<details class="order" open><summary><b>Poora faisla</b><span class="muted">' + d.paras.length + ' hisse</span></summary><div class="ft">' +
        d.paras.map(function (p) { return '<p class="p serif' + (seen[p.seq] ? ' hit' : '') + '">' + (p.no ? '<b>' + esc(p.no) + '.</b> ' : '') + esc(p.text) + '</p>'; }).join('') + '</div></details>' +
        '<p class="muted">Text court ki PDF se nikala gaya hai; court mein asli copy hi padhein.</p></div>';
      render(html);
    }).catch(function (err) { render('<div class="pad"><a class="back" href="#/s?' + qs + '">' + ICON_BACK + 'Khoj ke nateeje</a><div class="empty">Faisla nahi khula (' + esc(err.message) + '). Dobara koshish karein.</div></div>'); });
  }

  // Likhi hui baat -> vishay (phone par niyam) -> us vishay ke support / against faisle, 'out' element mein
  function khojInto(idx, raw, out) {
    var text = expand(raw);
    var scored = idx.topics.map(function (t) { return { t: t, s: ruleHit(t.rules, text) + 0.5 * t.issues.filter(function (x) { return ruleHit(x.rules, text); }).length }; })
      .filter(function (x) { return x.s > 0; }).sort(function (a, b) { return b.s - a.s; });
    if (!scored.length) { out.innerHTML = '<div class="empty">Vishay pakad mein nahi aaya. Thoda aur likho: kis vibhag / kaam ka case hai, kya maanga, kis wajah se mana hua. Ya Khoj tab mein vishay chuno.</div>'; return; }
    out.innerHTML = '<div class="empty">Dhoondh rahe hain…</div>';
    topicResult(scored[0].t, text, scored.slice(1, 4).map(function (x) { return x.t; })).then(function (h) { out.innerHTML = '<div class="pad" style="padding:0">' + h + '</div>'; }).catch(fail);
  }
  // Case ke page par: orders mein vishay na mile to advocate ek-do line likhe; phone par yaad rehta hai
  function caseKhojCard(id, why) {
    var saved = store('ns-cv-' + id) || '';
    return '<form class="card key" id="ckf"><span class="lbl brand">Is case ki baat likho · support / against faisle</span>' +
      '<p class="p">' + esc(why) + '</p><label class="field"><span>Case mein kya maanga, kis baat par vivaad (Hindi-English mein)</span>' +
      '<textarea id="ckt" rows="3" placeholder="Jaise: 12 saal se daily wage par kaam, vibhag regularise nahi kar raha">' + esc(saved) + '</textarea></label>' +
      '<button class="btn" type="submit">' + ICON_SEARCH + 'Faisle dikhao</button></form><div id="ckr"></div>';
  }
  function caseKhojWire(id) {
    var f = document.getElementById('ckf');
    if (!f) return;
    var run = function () {
      var raw = document.getElementById('ckt').value.trim();
      if (!raw) return;
      store('ns-cv-' + id, raw);
      khojIndex().then(function (idx) { khojInto(idx, raw, document.getElementById('ckr')); })
        .catch(function () { document.getElementById('ckr').innerHTML = '<div class="empty">Khoj ka data abhi nahi khula. Thodi der mein dobara.</div>'; });
    };
    f.addEventListener('submit', function (ev) { ev.preventDefault(); run(); });
    if (store('ns-cv-' + id)) run();
  }

  function viewKhoj() {
    setTab('khoj');
    var draft = store('ns-khoj') || '';
    khojIndex().then(function (idx) {
      var byShreni = {};
      idx.topics.forEach(function (t) { (byShreni[t.shreni] = byShreni[t.shreni] || []).push(t); });
      render('<header class="hero"><div class="kicker">Khoj</div><h1>Apne case ki baat likho</h1>' + khojSeg(0) + '</header><div class="pad">' +
        '<form id="kf" class="card"><label class="field"><span>Case mein kya hua? Hindi-English mein, jaise bolte ho</span>' +
        '<textarea id="kt" rows="5" placeholder="Jaise: Pita PAC mein Nayak the, 2016 mein naukri mein rehte mrityu hui. Maine anukampa naukri ka aavedan diya, Commandant ne der ka kaaran bata kar reject kar diya.">' + esc(draft) + '</textarea></label>' +
        '<button class="btn" type="submit">' + ICON_SEARCH + 'Paksh aur khilaf ke faisle dikhao</button></form><div id="kr"></div>' +
        '<h2 class="h2">Ya vishay chuno</h2><div class="chips">' + Object.keys(byShreni).map(function (sh) {
          return '<a class="pill" href="#/category?s=' + encodeURIComponent(sh) + '">' + esc(sh) + ' · ' + byShreni[sh].length + '</a>';
        }).join('') + '</div><p class="muted">Vishay, case review aur faisle: Supreme Court aur Nainital HC ke database se.</p></div>');
      var kf = document.getElementById('kf');
      kf.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var raw = document.getElementById('kt').value.trim();
        store('ns-khoj', raw);
        khojInto(idx, raw, document.getElementById('kr'));
      });
    }).catch(function () { render('<div class="pad"><div class="empty">Khoj ka data abhi site par nahi hai. Thodi der mein dobara kholo.</div></div>'); });
  }
  function viewKhojJudgment(id, params) {
    setTab('khoj');
    live(getJSON('data/khoj/j/' + encodeURIComponent(id) + '.json')).then(function (d) {
      var label = params.m || '', hits = d.hits[label] || [].concat.apply([], Object.keys(d.hits).map(function (k) { return d.hits[k]; }));
      var bySeq = {}; d.paras.forEach(function (p) { bySeq[p.seq] = p; });
      var cite = [d.cite, d.report, d.case_no && !d.cite ? d.case_no : null].filter(Boolean).join(' · ');
      var good = GOOD.indexOf(d.nateeja) >= 0, bad = /^Khilaf/.test(d.nateeja || '');
      var back = params.from ? '<a class="back" href="#/case/' + esc(params.from) + '?t=similar">' + ICON_BACK + esc(params.from.replace(/-/g, '/')) + '</a>' :
        '<a class="back" href="#/khoj">' + ICON_BACK + 'Khoj</a>';
      var html = '<header class="hero">' + back + '<div class="chips"><span class="chip ' + (d.court === 'Supreme Court' ? 'dark' : 'blue') + '">' + esc(d.court) + '</span>' +
        (d.nateeja ? '<span class="chip ' + (good ? 'good' : bad ? 'warn' : '') + '">' + esc(d.nateeja) + '</span>' : '') + '</div>' +
        '<h1 class="long">' + esc(d.title) + '</h1><div class="sub">' + esc(cite) + ' · ' + esc(dmy(d.date)) + '</div></header><div class="pad">';
      var seen = {};
      var top = hits.filter(function (q) { if (seen[q] || !bySeq[q]) return false; seen[q] = 1; return true; });
      if (top.length) html += '<span class="lbl brand">' + esc(label ? label + ' — faisle mein kya kaha' : 'Kaam ke paragraph') + '</span>' +
        top.map(function (q) { var p = bySeq[q]; return '<div class="card key"><span class="lbl">' + (p.no ? 'Para ' + esc(p.no) : 'Paragraph') + '</span><p class="p serif">' + esc(p.text) + '</p></div>'; }).join('');
      html += '<div class="card"><span class="lbl">Record</span><p class="p">' + [['Court', d.court], ['Tareekh', dmy(d.date)], ['Bench', d.judges], ['Citation', cite],
        ['Court ka nateeja', d.disposal], ['Pages', d.pages]].filter(function (x) { return x[1]; }).map(function (x) { return '<b>' + x[0] + ':</b> ' + esc(x[1]); }).join('<br>') + '</p></div>';
      html += copyBtn(d.title, cite, d.date, d.court, d.nateeja);
      html += '<details class="order" open><summary><b>Poora faisla</b><span class="muted">' + d.paras.length + ' hisse</span></summary><div class="ft">' +
        d.paras.map(function (p) { return '<p class="p serif' + (seen[p.seq] ? ' hit' : '') + '">' + (p.no ? '<b>' + esc(p.no) + '.</b> ' : '') + esc(p.text) + '</p>'; }).join('') + '</div></details>';
      html += '<p class="muted">Text court ki PDF se nikala gaya hai; court mein asli copy hi padhein. Faisla machine ne chuna hai — aapke tathyon par lagta hai ya nahi, vakeel se jaanch lein.</p>';
      render(html + '</div>');
    }).catch(fail);
  }
  function viewKhojTopic(id) {
    setTab('category');
    khojIndex().then(function (idx) {
      var t = idx.topics.filter(function (x) { return x.id === id; })[0];
      if (!t) return viewKhoj();
      return topicResult(t, '', []).then(function (h) {
        render('<header class="hero"><a class="back" href="#/category">' + ICON_BACK + 'Vishay</a><div class="sub">' + esc(t.shreni + ' · ' + t.vishay) + '</div><h1>' + esc(t.upvishay) + '</h1></header><div class="pad">' +
          (vkey() ? '<div id="vk-box"><div class="empty">Is vishay ke vakil la rahe hain (aapke Mac se)…</div></div>' : '') + h + '</div>');
        if (vkey()) vakilVishay(t.upvishay, document.getElementById('vk-box'));
      });
    }).catch(fail);
  }

  // ---------- Vakil record: sirf is phone ke malik ke liye (Mac server, chaabi se). Public site par yeh data nahi. ----------
  function vkey() { return store('ns-vkey') || ''; }
  function vakilApi(path) {
    return live(searchUrl().then(function (u) {
      if (!u) throw new Error('Mac server ka pata nahi');
      return fetch(u.replace(/\/$/, '') + path, { headers: { 'X-Key': vkey() }, cache: 'no-store' }).then(function (r) {
        return r.json().then(function (d) { if (!r.ok) throw new Error(d.error || r.status); return d; });
      });
    }));
  }
  var KISMAT = { jeet: ['Jeete', 'good'], haar: ['Haare', 'warn'], vichaar: ['Dobara vichaar', 'blue'], baaki: ['Baaki / nipataara', ''] };
  function vakilVishay(up, box) {
    vakilApi('/vakil/vishay?upvishay=' + encodeURIComponent(up)).then(function (d) {
      if (!d.vakil.length) { box.innerHTML = '<div class="empty">Is vishay mein vakil ka record nahi mila.</div>'; return; }
      box.innerHTML = '<section class="court vk"><div class="court-h"><div><strong>Is vishay ke vakil · ' + d.vakil.length + '</strong><span>' + d.kul_case +
        ' case · A-Z · sirf aapke phone par</span></div></div>' +
        '<div class="ft"><label class="search">' + ICON_SEARCH + '<input id="vkfilter" type="search" autocomplete="off" aria-label="Vakil ke naam se chhaanto" placeholder="Naam se chhaanto"></label></div>' +
        '<div class="vk-row vk-h"><span>Vakil</span><span>Kul</span><span>Jeete</span><span>Haare</span><span>Vichaar</span></div>' +
        d.vakil.map(function (v) {
          return '<a class="vk-row" data-n="' + esc(v.vakil) + '" href="#/vakil?v=' + encodeURIComponent(v.vakil) + '&up=' + encodeURIComponent(up) + '"><span>' + esc(v.vakil) + '</span><span>' + v.kul +
            '</span><span class="g">' + v.jeet + '</span><span class="b">' + v.haar + '</span><span>' + v.vichaar + '</span></a>';
        }).join('') + '</section><p class="muted">Jeet / haar vakil ki taraf se, court ke nateeje se (machine ki chhantai — jaanch baaki). Ek naam ke do vakil jud sakte hain. Sirf aapke kaam ke liye.</p>';
      document.getElementById('vkfilter').addEventListener('input', function (ev) {
        var ws = words(ev.target.value);
        Array.prototype.forEach.call(box.querySelectorAll('.vk-row[data-n]'), function (r) {
          var n = r.getAttribute('data-n');
          r.style.display = ws.every(function (w) { return n.indexOf(w) >= 0; }) ? '' : 'none';
        });
      });
    }).catch(function (err) {
      box.innerHTML = '<div class="empty">Vakil ka record nahi khula: ' + esc(err.message) + '. Mac chalu ho aur PIN sahi ho (Main mein).</div>';
    });
  }
  function viewVakil(params) {
    setTab('category');
    var v = params.v || '', up = params.up || '';
    var back = '<a class="back" href="#/category">' + ICON_BACK + 'Vishay</a>';
    if (!vkey()) return render('<header class="hero">' + back + '<h1>' + esc(v) + '</h1></header><div class="pad"><div class="empty">Yeh hissa sirf PIN se khulta hai. Main mein apna PIN daalo.</div></div>');
    render('<header class="hero">' + back + '<div class="sub">Vakil</div><h1>' + esc(v) + '</h1></header><div class="pad"><div class="empty">La rahe hain…</div></div>');
    vakilApi('/vakil/naam?v=' + encodeURIComponent(v) + (up ? '&upvishay=' + encodeURIComponent(up) : '')).then(function (d) {
      if (!d.cases.length && d.milte_naam) {
        return render('<header class="hero">' + back + '<h1>' + esc(v) + '</h1></header><div class="pad"><span class="lbl">Milte naam</span>' +
          (d.milte_naam.map(function (n) { return '<a class="row" href="#/vakil?v=' + encodeURIComponent(n) + '"><span class="body"><span class="no">' + esc(n) + '</span></span></a>'; }).join('') || '<div class="empty">Koi vakil nahi mila. Sirf surname likh kar dekho.</div>') + '</div>');
      }
      var stat = function (t, title) {
        return '<div class="card"><span class="lbl">' + esc(title) + '</span><div class="vk-stats"><div><b>' + t.kul + '</b><small>Kul case</small></div><div class="g"><b>' + t.jeet + '</b><small>Jeete</small></div>' +
          '<div class="b"><b>' + t.haar + '</b><small>Haare</small></div><div><b>' + t.vichaar + '</b><small>Vichaar</small></div><div><b>' + t.baaki + '</b><small>Baaki</small></div></div></div>';
      };
      render('<header class="hero">' + back + '<div class="sub">Vakil · sirf aapke phone par</div><h1>' + esc(d.vakil) + '</h1></header><div class="pad">' +
        (up ? stat(d.is_vishay, up) : '') + stat(d.sab, 'Saare vishay') +
        '<span class="lbl">Vishay chuno</span><div class="chips">' + (up ? '<a class="pill" href="#/vakil?v=' + encodeURIComponent(d.vakil) + '">Sab</a>' : '') +
        d.vishay.map(function (x) { return '<a class="pill' + (x[0] === up ? ' on' : '') + '" href="#/vakil?v=' + encodeURIComponent(d.vakil) + '&up=' + encodeURIComponent(x[0]) + '">' + esc(x[0]) + ' · ' + x[1] + '</a>'; }).join('') + '</div>' +
        '<span class="lbl">' + (up ? esc(up) + ' ke case' : 'Saare case') + ' · naye pehle' + (d.cases.length >= 200 ? ' (pehle 200)' : '') + '</span>' +
        d.cases.map(function (c) {
          var k = KISMAT[c.vakil_ki_kismat] || ['', ''];
          return '<a class="card link" href="#/case/' + esc(caseId(c.case_no)) + '"><div class="mc-top"><b>' + esc(c.case_no) + '</b>' + (k[0] ? '<span class="chip ' + k[1] + '">' + k[0] + '</span>' : '') + '</div>' +
            '<span>' + esc([c.petitioner, c.respondent].filter(Boolean).join(' v. ')) + '</span><span class="muted">' + esc([dmy(c.aakhri_order), c.taraf === 'petitioner' ? 'Petitioner ki taraf' : 'Respondent ki taraf',
              c.upvishay, c.saamne_vakil ? 'saamne: ' + c.saamne_vakil : ''].filter(Boolean).join(' · ')) + '</span>' +
            (c.nateeja || c.disposal ? '<span class="muted">Court: ' + esc(c.nateeja || c.disposal) + '</span>' : '') + '</a>';
        }).join('') + '<p class="muted">Jeet / haar vakil ki taraf se, court ke nateeje se — machine ki chhantai, jaanch baaki. Ek naam ke do vakil jud sakte hain. Data aapke Mac se, kisi aur ko nahi dikhta.</p></div>');
    }).catch(function (err) {
      render('<header class="hero">' + back + '<h1>' + esc(v) + '</h1></header><div class="pad"><div class="empty">Nahi khula: ' + esc(err.message) + '. Mac chalu ho aur PIN sahi ho.</div></div>');
    });
  }

  // ---------- Aaj ----------
  function viewHome() {
    setTab('home');
    var name = store('ns-name');
    index().then(function (idx) {
      var date = pickDay(idx.dates);
      return upcoming(idx, todayIso()).then(function (lists) {
        var data = lists.filter(function (x) { return x && x.date === date; })[0];
        var head = '<header class="hero"><div class="kicker">' + esc(fmtDate(todayIso(), true)) + '</div><h1>' +
          (name ? 'Namaste, ' + esc(name.split(' ')[0]) + ' ji' : 'Namaste') + '</h1><div class="sub">' +
          esc(!data ? 'Agli cause list abhi nahi aayi' : dayWord(date) === 'aaj' ? 'Aaj ki list · Nainital High Court' : 'Agli list: ' + fmtDate(date, true)) + '</div>' + updPill(idx.generated_at) + '</header>';
        if (!name) {
          render(head + '<div class="pad"><div class="card"><b class="serif" style="font-size:21px">Pehle apna naam likho</b>' +
            '<p class="p">Jaisa cause list mein aata hai, jaise "Bhagwat Mehra". Phir roz aapke cases yahan apne aap dikhenge.</p>' +
            '<a class="btn" href="#/settings">Naam likho</a></div><a class="btn ghost" href="#/list">Poori cause list dekho</a>' + toolsHtml() + '</div>');
          return wireRefresh();
        }
        var known = {}; idx.cases.forEach(function (c) { known[c.id] = c.a || 1; });
        var me = words(name), r = data ? courtsHtml(data, me, known, me, dayWord(date)) : null;
        render(head + '<div class="pad">' + (r ? '<div id="aaj-live"></div>' +
          (r.total ? '<h2 class="h2">' + esc(dayWord(date) === 'aaj' ? 'Aaj' : dayWord(date) === 'kal' ? 'Kal' : fmtDate(date)) + ' ke ' + r.total + ' case · ' + r.courts + ' court</h2>' + r.html :
            '<div class="empty">' + esc(dayWord(date)) + ' ki list mein "' + esc(name) + '" nahi mila. Naam ki spelling <a href="#/settings">Main</a> mein jaancho.</div>') + aage(idx.dates, date) :
          '<div class="empty">Court shaam ko agle din ki list daalta hai; aate hi aapke case yahan dikhenge. Chhuttiyon mein list nahi aati.</div>') +
          agliHtml(myDates(idx, lists).filter(function (x) { return x.d > (date || ''); })) + toolsHtml() +
          '<p class="muted">Court ki PDF cause list se. Update: ' + esc((idx.generated_at || '').replace('T', ' ').slice(0, 16)) +
          ' UTC. Jaane se pehle court ki list se ek baar mila lein.</p></div>');
        wireRefresh();
        if (data) homeLive(data, name, date === todayIso() ? '' : date);
      });
    }).catch(fail);
  }

  // ---------- Aaj: upar update ka samay + Refresh ----------
  function ago(iso) { // 'generated_at' (UTC) -> '12 min pehle'
    var t = Date.parse((iso || '').replace(' ', 'T') + (/Z|[+-]\d\d:?\d\d$/.test(iso || '') ? '' : 'Z'));
    if (isNaN(t)) return '';
    var m = Math.max(0, Math.round((Date.now() - t) / 60000));
    return m < 60 ? m + ' min pehle' : m < 1440 ? Math.round(m / 60) + ' ghante pehle' : Math.round(m / 1440) + ' din pehle';
  }
  function updPill(iso) {
    var a = ago(iso);
    return '<div class="chips"><button type="button" class="pill" id="refresh">' + svg('<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/>') +
      (a ? 'List ' + esc(a) + ' ki · ' : '') + 'Refresh</button>' + (navigator.onLine === false ? '<span class="pill warn">Net nahi · purani copy</span>' : '') + '</div>';
  }
  function wireRefresh() {
    var b = document.getElementById('refresh');
    if (b) b.addEventListener('click', function () { cache.index = null; cache.lists = {}; cache.cases = {}; route(); });
  }

  // ---------- Aaj: mere cases ka live board (court ka display board) + alarm + client ko bhejo ----------
  var homeTimer = null, alarms = {}, lastBoard = null;
  function shareText(t) {
    if (navigator.share) return navigator.share({ text: t }).catch(function () {});
    window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank', 'noopener');
  }
  function shareLine(e, when, c, now) {
    return e.case_no + ' · ' + when + ' ' + courtName(c) + ' · item ' + e.item + (c.time ? ' · ' + c.time : '') + (now != null ? ' · abhi item ' + now + ' chal raha' : '') + ' (Nyay Sahayak)';
  }
  function shareAll(rows, when, c, now) { // us court ke saare case ek sandesh mein
    var t = rows.map(function (e) { return shareLine(e, when, c, now).replace(' (Nyay Sahayak)', ''); }).join('\n') + '\n(Nyay Sahayak)';
    return '<button type="button" class="btn ghost" data-share="' + esc(t) + '">' + svg(I.share) + (rows.length > 1 ? 'Ye ' + rows.length + ' case bhejo' : 'Client / munshi ko bhejo') + '</button>';
  }
  // Ek patti par court ki poori list: kaala = ho chuka, hara gola = abhi, peele jhande = mere item (paas-paas wale ek jhande mein)
  function track(c, items, now) {
    var nums = c.entries.map(function (e) { return parseInt(e.item, 10); }).filter(function (n) { return !isNaN(n); });
    var max = Math.max.apply(null, nums.concat([now || 1, 2])), at = function (n) { return Math.max(0, Math.min(100, 100 * (n - 1) / (max - 1))); };
    var groups = [];
    items.slice().sort(function (a, b) { return a - b; }).forEach(function (n) {
      var g = groups[groups.length - 1];
      if (g && at(n) - at(g[0]) < 15 && (now == null || (g[0] < now) === (n < now))) g.push(n); else groups.push([n]);
    });
    return '<div class="track" role="img" aria-label="List mein ' + max + ' item' + (now != null ? ', abhi ' + now : '') + ', aapke ' + items.join(', ') + '"><div class="base"><i style="width:' + (now != null ? at(now) : 0) + '%"></i></div>' +
      (now != null ? '<span class="now" style="left:' + at(now) + '%"></span>' : '') +
      groups.map(function (g) { var a = g[0], b = g[g.length - 1]; return '<span class="flag' + (now != null && b < now ? ' past' : '') + '" style="left:' + Math.max(4, Math.min(96, (at(a) + at(b)) / 2)) + '%">' + a + (b > a ? '–' + b : '') + '</span>'; }).join('') + '</div>';
  }
  function homeLive(data, name, later) { // later = aage ki tareekh (aaj list nahi): bina board ka card
    if (homeTimer) { clearInterval(homeTimer); homeTimer = null; }
    var ws = words(name), groups = [];
    data.courts.forEach(function (c) {
      var rows = c.entries.filter(function (e) { return hit(e, ws); });
      if (rows.length) groups.push({ c: c, bn: boardName(c), rows: rows });
    });
    if (!groups.length) return;
    if (later) {
      var box0 = document.getElementById('aaj-live'), when = dayWord(later);
      if (box0) box0.innerHTML = groups.map(function (g) {
        var items = g.rows.map(function (e) { return parseInt(e.item, 10); }).filter(function (n) { return !isNaN(n); });
        return '<section class="card live"><div class="lv-top"><strong>' + esc(when === 'kal' ? 'Kal' : fmtDate(later)) + ' · ' + esc(courtName(g.c)) +
          '</strong><span class="lv-ts">' + esc(g.c.time || '') + '</span></div>' + (items.length ? track(g.c, items, null) : '') +
          '<p class="p">Aapke item: <b>' + esc(g.rows.map(function (e) { return e.item; }).join(', ')) + '</b></p>' +
          '<p class="lv-note">' + esc(benchText(g.c)) + (benchText(g.c) ? ' · ' : '') + 'Live board aur alarm us din court baithne par yahin chalu honge.</p>' +
          shareAll(g.rows, when, g.c, null) + '</section>';
      }).join('');
      return;
    }
    function draw(board) {
      var box = document.getElementById('aaj-live');
      if (!box) return;
      lastBoard = board;
      box.innerHTML = groups.map(function (g) {
        // Registrar jaisi court ka display board nahi hota: chhota card
        if (!g.bn) return '<section class="card live"><div class="lv-top"><strong>' + esc(courtName(g.c)) + '</strong><span class="lv-ts">' + esc(g.c.time || '') + '</span></div><p class="p">Aapke item: <b>' +
          esc(g.rows.map(function (e) { return e.item; }).join(', ')) + '</b> · is court ka display board nahi hota</p>' + shareAll(g.rows, 'aaj', g.c, null) + '</section>';
        var b = board && board.courts.filter(function (x) { return x.court === g.bn; })[0], now = boardItem(b && b.now);
        var items = g.rows.map(function (e) { return parseInt(e.item, 10); }).filter(function (n) { return !isNaN(n); });
        var next = now == null ? items[0] : items.filter(function (n) { return n >= now; })[0];
        var left = now != null && next != null ? next - now : null;
        var key = g.bn + '|' + next, on = !!alarms[key];
        var other = b && b.now && now == null ? b.now : ''; // 'S4' = supplementary list ka item 4
        return '<section class="card live"><div class="lv-top"><strong>' + esc(courtName(g.c)) + '</strong><span class="lv-ts"><i class="dot' + (now != null || other ? ' on' : '') + '"></i>' +
          (board ? (now != null || other ? 'Live ' : '') + esc((board.timestamp || '').split(' ').pop()) : 'Board nahi khula') + '</span></div>' +
          '<div class="lv-main"><div><small>Abhi item</small><b>' + esc(now != null ? now : other || '–') + '</b></div>' +
          (next != null ? '<div class="lv-left"><small>' + (left === 0 ? 'Aapka item chal raha hai' : left != null ? 'Aapka agla, ' + left + ' item baad' : 'Aapka pehla item') + '</small><b>' + next + '</b></div>' : '') + '</div>' +
          (items.length ? track(g.c, items, now) : '') +
          (now == null || next == null ? '<p class="p">' + (b && b.msg ? esc(b.msg) : other ? 'Supplementary list chal rahi hai' : now == null && board ? 'Court abhi baitha nahi' : next == null && items.length ? 'Aapke saare item nikal gaye?' : 'Board ka intezaar') + '</p>' : '') +
          (next != null ? '<button type="button" class="btn amber" data-alarm="' + esc(key) + '">' + (on ? '✓ Alarm laga · ' + next + ' se 5 item pehle (band karo)' :
            'Item ' + next + ' se 5 pehle alarm bajao') + '</button>' : '') + shareAll(g.rows, 'aaj', g.c, now) +
          '<p class="lv-note">Samay ka andaza nahi dete: judge item chhod ya pass-over kar sakte hain.</p></section>';
      }).join('') + '<p class="muted">Alarm tabhi bajega jab app khuli ho (screen band ho to bhi chalega agar app peeche khuli hai). Board court ki site se, har 1 minute.</p>';
      Object.keys(alarms).forEach(function (k) {
        var p = k.split('|'), b2 = board && board.courts.filter(function (x) { return x.court === p[0]; })[0], n2 = boardItem(b2 && b2.now);
        if (n2 != null && +p[1] - n2 <= 5 && alarms[k] !== 'done') {
          alarms[k] = 'done';
          if (navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 400]);
          try { if (window.Notification && Notification.permission === 'granted') new Notification('Aapka item ' + p[1] + ' paas hai', { body: 'Abhi item ' + n2 + ' · ' + p[0] }); } catch (e) { /* phone par mana */ }
          var bar = document.createElement('div'); bar.className = 'net alarm'; bar.textContent = 'Aapka item ' + p[1] + ' paas hai — abhi item ' + n2 + ' chal raha (' + p[0] + ')';
          document.body.appendChild(bar); setTimeout(function () { bar.remove(); }, 15000);
        }
      });
    }
    config().then(function (cfg) {
      function tick() {
        if (cur !== '#/' && cur !== '#') { clearInterval(homeTimer); homeTimer = null; return; }
        if (document.hidden && !Object.keys(alarms).length && lastBoard) return;
        if (!cfg.board) return draw(null);
        fetch(cfg.board, { cache: 'no-store' }).then(function (r) { return r.json(); })
          .then(function (b) { draw(b && b.ok ? b : null); }, function () { draw(lastBoard); });
      }
      tick();
      homeTimer = setInterval(tick, 60000);
    });
  }
  // Ek jagah se: alarm, share, citation copy, page ke andar jump
  document.addEventListener('click', function (ev) {
    var t = ev.target.closest && ev.target.closest('[data-alarm],[data-share],[data-copy],[data-jump],[data-star],[data-save],[data-print]');
    if (!t) return;
    if (t.hasAttribute('data-print')) return window.print();
    if (t.hasAttribute('data-star')) {
      var sid = t.getAttribute('data-star'), all = jget('ns-star'), had = all.some(function (x) { return x.id === sid; });
      jset('ns-star', had ? all.filter(function (x) { return x.id !== sid; }) : [{ id: sid, title: t.getAttribute('data-title') }].concat(all));
      Array.prototype.forEach.call(document.querySelectorAll('[data-star]'), function (b) {
        if (b.getAttribute('data-star') === sid) { b.classList.toggle('on', !had); b.setAttribute('aria-pressed', String(!had)); }
      });
      return toast(had ? 'Meri file se hataya' : 'Meri file mein rakha');
    }
    if (t.hasAttribute('data-save')) {
      var j = JSON.parse(t.getAttribute('data-save')), fs = jget('ns-faisle'), key = function (x) { return x.h.split('?')[0] === j.h.split('?')[0]; }, was = fs.some(key);
      jset('ns-faisle', was ? fs.filter(function (x) { return !key(x); }) : [j].concat(fs));
      t.textContent = was ? 'Meri file mein rakho' : 'File se hatao';
      return toast(was ? 'Meri file se hataya' : 'Meri file mein rakha');
    }
    if (t.hasAttribute('data-share')) return shareText(t.getAttribute('data-share'));
    if (t.hasAttribute('data-copy')) {
      var txt = t.getAttribute('data-copy'), done = function () { t.textContent = '✓ Copy ho gaya'; setTimeout(function () { t.textContent = 'Citation copy karo'; }, 2000); };
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(done, function () { window.prompt('Copy karo:', txt); });
      else window.prompt('Copy karo:', txt);
      return;
    }
    if (t.hasAttribute('data-jump')) {
      var el = document.querySelector('[data-sec="' + t.getAttribute('data-jump') + '"]');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    var k = t.getAttribute('data-alarm');
    if (alarms[k]) delete alarms[k];
    else {
      alarms[k] = 1;
      try { if (window.Notification && Notification.permission === 'default') Notification.requestPermission(); } catch (e) { /* ok */ }
    }
    var box = document.getElementById('aaj-live');
    if (box && lastBoard !== undefined) t.textContent = alarms[k] ? '✓ Alarm laga · ' + k.split('|')[1] + ' se 5 item pehle (band karo)' : 'Item ' + k.split('|')[1] + ' se 5 pehle alarm bajao';
  });
  // Net jaane/aane par upar patti
  function netBar() {
    var bar = document.getElementById('netbar');
    if (navigator.onLine !== false) { if (bar) bar.remove(); return; }
    if (bar) return;
    bar = document.createElement('div'); bar.id = 'netbar'; bar.className = 'net';
    bar.textContent = 'Net nahi hai — phone mein save pichhli copy dikh rahi hai. Net aate hi naya.';
    document.body.appendChild(bar);
  }
  window.addEventListener('offline', netBar);
  window.addEventListener('online', function () { netBar(); cache.index = null; cache.lists = {}; });

  function aage(dates, shown) { // aage ki tareekhon ki list bhi aa chuki ho to link
    var later = dates.filter(function (d) { return d > shown; }).sort();
    if (!later.length) return '';
    return '<p class="p">Aage ki list bhi aa gayi: ' + later.map(function (d) {
      return '<a href="#/list?d=' + d + '">' + esc(fmtDate(d)) + '</a>';
    }).join(' · ') + '</p>';
  }

  // ---------- Live: court ka display board (kaunse court mein abhi kaunsa item) + court ki live streaming ----------
  // Board court ki site (ehcr) se aata hai, jo sirf India se khulti hai — isliye India server (config.json 'board').
  // Play = court ki apni live streaming ka page (CJ aur Court 1-7); pehli baar wahan "I Agree" dabana hota hai.
  var STREAM = 'https://highcourtofuttarakhand.in/';
  var liveTimer = null;
  function streamUrl(board) {
    if (board === 'CJ Court') return STREAM + 'live.php';
    var m = /^Court No (\d+)$/.exec(board || '');
    return m && +m[1] >= 1 && +m[1] <= 7 ? STREAM + 'live' + m[1] + '.php' : '';
  }
  function boardName(c) { // cause list ki court -> display board ka naam
    if (c.court_no) return 'Court No ' + c.court_no;
    return c.judges.some(function (j) { return /chief justice/i.test(j); }) ? 'CJ Court' : '';
  }
  function boardItem(now) { var m = /^D(\d+)$/.exec(now || ''); return m ? +m[1] : null; } // 'D20' = daily list ka item 20
  function playBtn(board) {
    var u = streamUrl(board);
    return u ? '<a class="btn play" href="' + u + '" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<path d="M8 5l11 7-11 7z"/></svg>' + esc(board === 'CJ Court' ? 'CJ Court' : board.replace('Court No ', 'Court ')) + ' live</a>' : '';
  }
  function nowChip(b) {
    if (!b || (!b.now && !b.msg)) return '<span class="chip">Abhi nahi baitha</span>';
    return (b.now ? '<span class="chip brand">Abhi: ' + esc(b.now) + '</span>' : '') + (b.msg ? '<span class="chip blue">' + esc(b.msg) + '</span>' : '');
  }
  function liveMine(data, board, name) { // aaj ki list mein mere cases, court-wise, board ke saath
    var ws = words(name), html = '';
    data.courts.forEach(function (c) {
      var rows = c.entries.filter(function (e) { return hit(e, ws); });
      if (!rows.length) return;
      var bn = boardName(c), b = board && board.courts.filter(function (x) { return x.court === bn; })[0], now = boardItem(b && b.now);
      html += '<section class="court"><div class="court-h"><div><strong>' + esc(courtName(c)) + '</strong><span>' + esc(benchText(c)) +
        '</span></div><div class="chips">' + (board ? nowChip(b) : '') + '</div></div>' +
        rows.map(function (e) {
          var n = parseInt(e.item, 10), st = '';
          if (now != null && !isNaN(n)) {
            st = n === now ? '<span class="chip good">Abhi chal raha</span>' : n < now ? '<span class="chip">Nikal gaya?</span>' :
              '<span class="chip ' + (n - now <= 5 ? 'warn' : 'blue') + '">' + (n - now) + ' case baad</span>';
          }
          return '<a class="row" href="#/case/' + esc(caseId(e.case_no)) + '"><span class="item hl">' + esc(e.item) + '</span><span class="body">' +
            '<span class="no">' + esc(e.case_no || '') + '</span><span class="party">' + esc([e.pet, e.res].filter(Boolean).join(' v. ')) +
            '</span><span class="chips">' + st + '</span></span></a>';
        }).join('') + (bn && streamUrl(bn) ? '<div class="ft">' + playBtn(bn) + '</div>' : '') + '</section>';
    });
    return html;
  }
  function viewLive() {
    setTab('live');
    if (liveTimer) { clearInterval(liveTimer); liveTimer = null; }
    var name = store('ns-name') || '';
    render('<header class="hero"><div class="kicker">Nainital High Court</div><h1>Live court</h1>' + courtSeg(1) +
      '<div class="sub" id="live-ts">Display board la rahe hain…</div></header><div class="pad" id="live"></div>');
    var t = new Date(), pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var today = t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate());
    Promise.all([config(), index()]).then(function (r) {
      var cfg = r[0], idx = r[1];
      var todays = (idx.allDates || idx.dates).indexOf(today) >= 0 ? list(today).catch(function () { return null; }) : Promise.resolve(null);
      return todays.then(function (data) {
        function draw(board) {
          var box = document.getElementById('live'), ts = document.getElementById('live-ts');
          if (!box) return;
          ts.textContent = board ? 'Display board · ' + (board.timestamp || '').split(' ').pop() + ' · har 20 second naya' :
            'Display board abhi nahi khula — thodi der mein phir koshish';
          var mine = data && name ? liveMine(data, board, name) : '';
          var all = board ? board.courts.filter(function (b) { return b.now || b.msg || streamUrl(b.court); }).map(function (b) {
            return '<div class="row"><span class="item">' + esc(b.court === 'CJ Court' ? 'CJ' : b.court.replace(/^Court No /, '')) + '</span>' +
              '<span class="body"><span class="no">' + esc(b.court) + '</span><span class="chips">' + nowChip(b) + '</span>' +
              playBtn(b.court) + '</span></div>';
          }).join('') : '';
          box.innerHTML = (name ? '<h2 class="h2">Aaj mere cases</h2>' + (mine || '<div class="empty">' + (data ?
            'Aaj ki list mein "' + esc(name) + '" nahi mila.' : 'Aaj ki cause list nahi hai (chhutti?).') + '</div>') :
            '<div class="empty">Upar profile (Main) mein apna naam likho; phir aapke cases yahan court ke saath dikhenge.</div>') +
            (all ? '<h2 class="h2">Saare court</h2><section class="court">' + all + '</section>' : '') +
            '<p class="muted">Board court ki site se; thodi der ho sakti hai, court mein confirm karein. "Live" court ki apni streaming kholta hai ' +
            '(pehli baar "I Agree"). Court ke niyam: recording ya share karna mana hai.</p>';
        }
        function tick() {
          if (cur.indexOf('#/live') !== 0) { clearInterval(liveTimer); liveTimer = null; return; }
          if (document.hidden) return;
          if (!cfg.board) return draw(null);
          fetch(cfg.board, { cache: 'no-store' }).then(function (res) { return res.json(); })
            .then(function (b) { draw(b && b.ok ? b : null); }, function () { draw(null); });
        }
        tick();
        liveTimer = setInterval(tick, 20000);
      });
    }).catch(fail);
  }

  // ---------- Cause list ----------
  function viewList(params) {
    setTab('list');
    index().then(function (idx) {
      var date = params.d || pickDay(idx.dates);
      var q = params.q != null ? params.q : (store('ns-name') || '');
      if (!date) return render('<header class="hero"><div class="kicker">Nainital High Court</div><h1>Cause list</h1>' + courtSeg(0) + '</header><div class="pad"><div class="empty">Aaj ya aage ki cause list abhi nahi aayi. Court shaam ko agle din ki list daalta hai; aate hi yahan dikhegi.</div>' +
        '<h2 class="h2">Pichhli list</h2><div class="chips">' + (idx.allDates || []).slice(0, 10).map(function (d) { return '<a class="pill" href="#/list?d=' + d + '&q=">' + esc(fmtDate(d)) + '</a>'; }).join('') + '</div></div>');
      return list(date).then(function (data) {
        var known = {}; idx.cases.forEach(function (c) { known[c.id] = c.a || 1; });
        var days = idx.dates.slice().sort().slice(0, 7).map(function (d) {
          return '<button type="button" class="day' + (d === date ? ' on' : '') + '" data-day="' + d + '">' +
            esc(fmtDate(d)) + '<small>' + esc(WEEK[new Date(d + 'T00:00:00').getDay()]) + '</small></button>';
        }).join('');
        render('<header class="hero"><div class="kicker">Nainital High Court</div><h1>Cause list</h1>' + courtSeg(0) +
          '<div class="days" role="group" aria-label="Tareekh">' + days + '</div>' +
          '<label class="search">' + ICON_SEARCH + '<input id="q" type="search" autocomplete="off" ' +
          'aria-label="Advocate ka naam, case number ya party" placeholder="Advocate, case no. ya party" value="' + esc(q) + '"></label>' +
          '</header><div class="pad" id="res"></div>');
        var input = document.getElementById('q');
        var res = document.getElementById('res');
        function draw() {
          var ws = words(input.value);
          var r = courtsHtml(data, ws, known, words(store('ns-name')));
          res.innerHTML = '<div class="count"><b>' + r.total + '</b><span>case · ' + r.courts + ' court · ' +
            esc(fmtDate(date, true)) + '</span></div>' + (r.total ? '<div class="chips"><button type="button" class="pill" data-print="1">' + svg(I.print) + 'Print / PDF</button>' +
            (input.value ? '<button type="button" class="pill" id="sab">Poori list dikhao</button>' : '') + '</div>' : '') + r.jump + (r.html || '<div class="empty">"' + esc(input.value) +
            '" is din ki list mein nahi mila. Sirf surname ya case number likh kar dekho.</div>');
          var sab = document.getElementById('sab');
          if (sab) sab.addEventListener('click', function () { input.value = ''; draw(); });
        }
        input.addEventListener('input', draw);
        Array.prototype.forEach.call(document.querySelectorAll('.day'), function (b) {
          b.addEventListener('click', function () { go('#/list?d=' + b.getAttribute('data-day') + '&q=' + encodeURIComponent(input.value)); });
        });
        draw();
      });
    }).catch(fail);
  }

  // ---------- Mere cases ----------
  function recentHtml() {
    var rc = []; try { rc = JSON.parse(store('ns-recent') || '[]'); } catch (e) { /* ok */ }
    return rc.length ? '<span class="lbl">Haal mein dekhe</span><div class="chips">' + rc.map(function (id) {
      return '<a class="pill" href="#/case/' + esc(id) + '">' + esc(id.replace(/-/g, '/')) + '</a>';
    }).join('') + '</div>' : '';
  }
  function caseSearchForm() {
    return '<form id="csf" class="card key"><span class="lbl brand">Case number se dhoondho</span><div class="trio">' +
      '<label class="field"><span>Type</span><select id="cst">' + TYPES.map(function (t) { return '<option>' + t + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>Number</span><input id="csn" inputmode="numeric" pattern="[0-9]*" placeholder="557" required></label>' +
      '<label class="field"><span>Saal</span><input id="csy" inputmode="numeric" pattern="[0-9]*" placeholder="2023" maxlength="4" required></label></div>' +
      '<button class="btn" type="submit">' + ICON_SEARCH + 'Dekho</button></form>' + recentHtml();
  }
  function caseSearchWire() {
    var f = document.getElementById('csf');
    if (f) f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var no = document.getElementById('cst').value + '/' + (+document.getElementById('csn').value) + '/' + document.getElementById('csy').value.trim();
      if (/^[A-Z0-9]+\/\d+\/\d{4}$/.test(no)) go('#/case/' + caseId(no));
    });
  }
  function viewMine() {
    setTab('mine');
    var name = store('ns-name'), stars = jget('ns-star');
    if (!name && !stars.length) { render('<header class="hero"><h1>Cases</h1></header><div class="pad">' + caseSearchForm() + '<div class="empty">Apne saare cases yahan dekhne ke liye Main mein apna naam likho, ya kisi case par star dabao.</div><a class="btn ghost" href="#/settings">Naam likho</a></div>'); return caseSearchWire(); }
    index().then(function (idx) {
      var dates = (idx.allDates || idx.dates).slice(0, 14);
      return Promise.all(dates.map(function (d) { return list(d).catch(function () { return null; }); })).then(function (lists) {
        var ws = words(name), seen = {}, items = [], t0 = todayIso(), f = isMine(idx), star = {};
        stars.forEach(function (x) { star[x.id] = 1; });
        idx.cases.forEach(function (c) { if (f(c)) seen[c.id] = { id: c.id, no: c.case_no, title: c.title, next: c.next_date, listed: [], full: true }; });
        lists.forEach(function (data) {
          if (!data) return;
          data.courts.forEach(function (c) {
            c.entries.forEach(function (e) {
              var id = caseId(e.case_no);
              if (!e.case_no || !(seen[id] || star[id] || (ws.length && hit(e, ws)))) return;
              var x = seen[id] || (seen[id] = { id: id, no: e.case_no, title: [e.pet, e.res].filter(Boolean).join(' v. '), listed: [] });
              x.listed.push({ date: data.date, court: courtName(c), item: e.item });
            });
          });
        });
        stars.forEach(function (x) { if (!seen[x.id]) seen[x.id] = { id: x.id, no: x.id.replace(/-/g, '/'), title: x.title, listed: [] }; });
        Object.keys(seen).forEach(function (k) { items.push(seen[k]); });
        items.sort(function (a, b) { return ((b.listed[0] || {}).date || '').localeCompare((a.listed[0] || {}).date || ''); });
        var KIND = [['sab', 'Sab', function () { return true; }], ['aage', 'Agli tareekh wale', function (x) { return (x.next && x.next >= t0) || (x.listed[0] && x.listed[0].date >= t0); }],
          ['list', 'Haal ki list mein', function (x) { return x.listed.length; }], ['star', 'Star', function (x) { return star[x.id]; }], ['note', 'Note wale', function (x) { return noteOf(x.id); }]];
        var kind = 'sab', max = 30;
        render('<header class="hero"><div class="kicker">Nainital High Court</div><h1>Cases</h1><div class="sub">' + (name ? esc(name) + ' · ' : '') + items.length + ' case</div></header><div class="pad">' + caseSearchForm() +
          '<h2 class="h2">Mere cases</h2><label class="search">' + ICON_SEARCH + '<input id="mq" type="search" autocomplete="off" aria-label="Mere cases mein dhoondho" placeholder="Party ya case number"></label>' +
          '<div class="strip" role="group" aria-label="Chhaanto" id="mk">' + KIND.map(function (k) { return '<button type="button" class="pill' + (k[0] === kind ? ' on' : '') + '" data-k="' + k[0] + '">' + k[1] + ' · ' + items.filter(k[2]).length + '</button>'; }).join('') + '</div>' +
          '<div id="ml"></div><p class="muted">Pichhle ' + dates.length + ' din ki cause list aur court record se, naam ke hisaab se.</p></div>');
        caseSearchWire();
        var q = document.getElementById('mq'), box = document.getElementById('ml'), mk = document.getElementById('mk');
        function draw() {
          var w = words(q.value), test = KIND.filter(function (k) { return k[0] === kind; })[0][2];
          var sel = items.filter(function (x) { var h = (x.no + ' ' + x.title).toUpperCase(); return test(x) && w.every(function (y) { return h.indexOf(y) >= 0; }); });
          if (kind === 'aage') sel.sort(function (a, b) { return (a.next || a.listed[0].date).localeCompare(b.next || b.listed[0].date); });
          box.innerHTML = sel.length ? '<section class="court">' + sel.slice(0, max).map(function (x) {
            var l = x.listed[0], note = noteOf(x.id);
            return '<div class="rw"><a class="row" href="#/case/' + esc(x.id) + '"><span class="body"><span class="no">' + hl(x.no, w) + '</span><span class="party">' + hl(x.title || '', w) + '</span>' +
              (note ? '<span class="adv">Note: ' + esc(note.slice(0, 80)) + '</span>' : '') + '<span class="chips">' +
              (x.next && x.next >= t0 ? '<span class="chip hl">Agli: ' + esc(dmy(x.next)) + '</span>' : '') +
              (l ? '<span class="chip' + (l.date >= t0 ? ' hl' : '') + '">' + esc(fmtDate(l.date)) + ' · item ' + esc(l.item) + ' · ' + esc(l.court) + '</span>' : x.next ? '' : '<span class="chip">Tareekh nahi</span>') +
              (x.full ? '<span class="chip good">Poori jaankari</span>' : '') + '</span></span></a><span class="acts">' + starBtn(x.id, x.title) + '</span></div>';
          }).join('') + '</section>' + (sel.length > max ? '<button type="button" class="btn ghost" id="mm" style="width:100%;margin-top:12px">Aur dikhao · ' + (sel.length - max) + ' baaki</button>' : '') : '<div class="empty">Is chhaant mein koi case nahi.</div>';
          var mm = document.getElementById('mm');
          if (mm) mm.addEventListener('click', function () { max += 50; draw(); });
        }
        q.addEventListener('input', function () { max = 30; draw(); });
        mk.addEventListener('click', function (ev) {
          var b = ev.target.closest('[data-k]'); if (!b) return;
          kind = b.getAttribute('data-k'); max = 30;
          Array.prototype.forEach.call(mk.children, function (x) { x.classList.toggle('on', x === b); }); draw();
        });
        draw();
      });
    }).catch(fail);
  }

  // ---------- Category: vishay ki suchi (shreni -> vishay -> faisle). Ginti faislon ki, vakilon ki nahi. ----------
  function viewCategory(params) {
    setTab('category');
    khojIndex().then(function (idx) {
      var byShreni = {};
      idx.topics.forEach(function (t) { (byShreni[t.shreni] = byShreni[t.shreni] || []).push(t); });
      var names = Object.keys(byShreni), only = params && byShreni[params.s] ? params.s : '';
      render('<header class="hero"><div class="kicker">Khoj</div><h1>Vishay chuno</h1>' + khojSeg(2) + '</header><div class="pad">' +
        '<div class="strip" role="group" aria-label="Shreni">' + [''].concat(names).map(function (sh) { return '<a class="pill' + (sh === only ? ' on' : '') + '" href="#/category' + (sh ? '?s=' + encodeURIComponent(sh) : '') + '">' + esc(sh || 'Sab') + '</a>'; }).join('') + '</div>' +
        (vkey() ? '<form id="vkf" class="card key"><label class="field"><span>Vakil ka naam (sirf aapke phone par)</span><input id="vkq" placeholder="Jaise: Bhagwat Mehra" autocomplete="off"></label>' +
          '<button class="btn" type="submit">' + ICON_SEARCH + 'Vakil ke case dekho</button></form>' : '') +
        (only ? [only] : names).map(function (sh) {
          var ts = byShreni[sh], n = ts.reduce(function (a, t) { return a + (t.faisle || 0); }, 0);
          return '<section class="court" data-sec="sh-' + esc(sh) + '"><div class="court-h"><div><strong>' + esc(sh) + '</strong><span>' + ts.length + ' vishay · ' + n + ' faisle</span></div></div>' +
            ts.map(function (t) { return '<a class="row" href="#/khoj/t/' + t.id + '"><span class="body"><span class="no">' + esc(t.upvishay) + '</span><span class="adv">' + esc(t.vishay) + ' · ' + t.faisle + ' faisle</span></span>' + ICON_NEXT.replace('<svg', '<svg class="chev"') + '</a>'; }).join('') + '</section>';
        }).join('') +
        '<p class="muted">' + (vkey() ? 'Vishay kholo: upar "Is vishay ke vakil" (sirf aapke phone par, Mac se), neeche faisle.' : 'Har vishay mein SC aur Nainital HC ke faisle: court ne maana / nahi maana. Ginti faislon ki hai.') + '</p></div>');
      var vf = document.getElementById('vkf');
      if (vf) vf.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var q = document.getElementById('vkq').value.trim();
        if (q) go('#/vakil?v=' + encodeURIComponent(q.toUpperCase()));
      });
    }).catch(function () { render('<div class="pad"><div class="empty">Category ka data abhi nahi khula. Net check karke dobara kholo.</div></div>'); });
  }

  // ---------- Case ----------
  // ---------- 'Abhi vishleshan karo': GitHub par record + vishleshan (scripts/maango_api.py ke zariye) ----------
  function config() {
    return cache.config ? Promise.resolve(cache.config) :
      getJSON('config.json').then(function (d) { return (cache.config = d); }, function () { return (cache.config = {}); });
  }
  function apiUrl() { return config().then(function (d) { return d.api || ''; }); }
  function maangoCard(no, what) {
    var t = +store('ns-maango-' + caseId(no)) || 0, recent = Date.now() - t < 3 * 3600 * 1000;
    return '<div class="card key" id="maango"><span class="lbl brand">' + esc(what) + '</span>' +
      (recent ? '<p class="p">Maang ' + new Date(t).toLocaleTimeString('hi-IN', { hour: '2-digit', minute: '2-digit' }) +
        ' baje bheji. Court se record aur vishleshan ~20-30 minute mein yahin aa jaayega; app dobara kholiye.</p>' :
        '<p class="p">Dabaiye: court se poora record, saare orders, vishay-mudde aur milte-julte faisle (asli paragraph ke saath) yahin aa jaayenge.</p>' +
        '<button type="button" class="btn" id="maango-btn" data-no="' + esc(no) + '">Abhi vishleshan karo</button>') + '</div>';
  }
  function maangoWire() {
    var b = document.getElementById('maango-btn');
    if (!b) return;
    b.addEventListener('click', function () {
      var no = b.getAttribute('data-no'), box = document.getElementById('maango');
      b.disabled = true; b.textContent = 'Bhej rahe hain…';
      apiUrl().then(function (api) {
        if (!api) throw new Error('band');
        return fetch(api.replace(/\/$/, '') + '/maango', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ case: no }) }).then(function (r) { return r.json(); });
      }).then(function (d) {
        if (d.ok) store('ns-maango-' + caseId(no), String(Date.now()));
        box.innerHTML = '<span class="lbl brand">' + (d.ok ? 'Maang bhej di' : 'Abhi nahi hua') + '</span><p class="p">' + esc(d.msg) + '</p>';
      }).catch(function (err) {
        box.innerHTML = '<span class="lbl brand">Abhi nahi hua</span><p class="p">' + (err.message === 'band' ?
          'Yeh button abhi chalu nahi hua. Aaj aur aage ki list ke saare cases apne aap line mein hain; jaldi yahan aa jaayenge.' :
          'Server se jud nahi paaye (pehli baar ~1 minute lagta hai). Thodi der baad dobara dabaiye.') + '</p>';
      });
    });
  }

  function viewCase(id, params) {
    setTab(role() === 'party' ? 'mycase' : 'mine');
    var tab = params.t || 'saar';
    try { var rc = JSON.parse(store('ns-recent') || '[]').filter(function (x) { return x !== id; }); rc.unshift(id); store('ns-recent', JSON.stringify(rc.slice(0, 6))); } catch (e) { /* ok */ }
    index().then(function (idx) {
      var known = idx.cases.some(function (c) { return c.id === id; });
      if (!known) return caseFromLists(idx, id);
      return caseDoc(id).then(function (c) { caseFull(c, tab, idx); });
    }).catch(fail);
  }

  function caseFromLists(idx, id) {
    var no = id.replace(/-/g, '/');
    return Promise.all((idx.allDates || idx.dates).slice(0, 14).map(function (d) { return list(d).catch(function () { return null; }); })).then(function (lists) {
      var found = [];
      lists.forEach(function (data) {
        if (!data) return;
        data.courts.forEach(function (c) { c.entries.forEach(function (e) { if (e.case_no === no) found.push({ d: data.date, c: c, e: e }); }); });
      });
      var e = found[0] && found[0].e;
      render('<header class="hero" data-case="' + esc(id) + '" data-title="' + esc(e ? [e.pet, e.res].filter(Boolean).join(' v. ') : '') + '"><a class="back" href="' + (role() === 'party' ? '#/' : '#/list') + '">' + ICON_BACK + (role() === 'party' ? 'Mera case' : 'Cause list') + '</a><h1' + (e ? ' class="long"' : '') + '>' + esc(e ? [e.pet, e.res].filter(Boolean).join(' v. ') : no) +
        '</h1><div class="sub">' + esc(no) + '</div></header><div class="pad">' +
        found.map(function (f) {
          return '<div class="card"><span class="lbl brand">' + esc(fmtDate(f.d, true)) + '</span><b>' + esc(courtName(f.c)) + ' · item ' + esc(f.e.item) +
            '</b><span class="muted">' + esc(benchText(f.c)) + '</span>' + (f.e.section ? '<span class="chips"><span class="chip">' + esc(f.e.section) + '</span></span>' : '') +
            (f.e.adv ? '<p class="p"><b>Vakeel:</b> ' + esc(f.e.adv) + '</p>' : '') +
            (f.e.apps.length ? '<p class="p"><b>Applications:</b> ' + esc(f.e.apps.join('; ')) + '</p>' : '') + '</div>';
        }).join('') +
        (found.length ? '' : '<div class="empty">Yeh case aaj ya aage ki cause list mein abhi nahi hai. Jaise hi court ise list karega, yahan tareekh, court aur item number aa jaayega.</div>') +
        caseKhojCard(id, 'Is case ka court record abhi app mein nahi. Case ki baat likhiye, isi vishay ke faisle turant dikh jaayenge.') +
        maangoCard(no, 'Is case ka poora record aur vishleshan abhi nahi hai') + noteHtml(id) + '</div>');
      maangoWire(); noteWire(id);
      caseKhojWire(id);
    });
  }

  function caseFull(c, tab, idx) {
    var pet = (c.petitioners[0] || {}), res = (c.respondents[0] || {});
    var title = [pet.name, res.name].filter(Boolean).join(' v. ') + (c.respondents.length > 1 ? ' & Ors.' : '');
    var n = c.notes || {};
    var tabs = [['saar', 'Saar'], ['dates', 'Tareekhein'], ['orders', 'Orders · ' + c.orders.length]];
    if (n.pros || n.cons || n.issues) tabs.push(['analysis', 'Vishleshan']);
    if (n.similar && n.similar.length) tabs.push(['similar', 'Support / Against']);
    tabs.push(['note', 'Mere note' + (noteOf(c.id) ? ' ✓' : '')]);
    var latest = (idx.dates || [])[0];
    var html = '<header class="hero" data-case="' + esc(c.id) + '" data-title="' + esc(title) + '"><a class="back" href="' + (role() === 'party' ? '#/' : '#/mine') + '">' + ICON_BACK + (role() === 'party' ? 'Mera case' : 'Mere cases') + '</a><div class="chips">' +
      (c.decision_date ? '<span class="chip good">Disposed · ' + esc(dmy(c.decision_date)) + '</span>' : '<span class="chip warn">Pending</span>') +
      (n.badge ? '<span class="chip good">' + esc(n.badge) + '</span>' : '') + (c.bench_type ? '<span class="chip dark">' + esc(c.bench_type) + '</span>' : '') +
      '</div><h1 class="long">' + esc(title) + '</h1><div class="sub">' + esc(c.case_no) + ' · CNR ' + esc(c.cnr) + '</div>' +
      (c.next_date && c.next_date >= todayIso() ? '<div class="today"><b>' + esc(fmtDate(c.next_date)) + '</b><span>Agli tareekh' + (c.next_date === latest ? ' · aaj' : '') +
        '<small>' + esc(c.coram || '') + ' · ' + esc(c.stage || '') + '</small></span></div>' +
        '<button type="button" class="btn ghost" data-share="' + esc(c.case_no + ' · ' + title + ' · agli tareekh ' + dmy(c.next_date) + (c.coram ? ' · ' + c.coram : '') + ' (Nyay Sahayak)') + '">Client / munshi ko bhejo</button>' : c.next_date ? '<div class="sub">Record mein pichhli tareekh: ' + esc(dmy(c.next_date)) + (c.stage ? ' · ' + esc(c.stage) : '') + '</div>' : '') +
      '</header><div class="tabs" role="tablist">' + tabs.map(function (t) {
        return '<button type="button" role="tab" data-t="' + t[0] + '" class="' + (t[0] === tab ? 'on' : '') + '" aria-selected="' + (t[0] === tab) + '">' + esc(t[1]) + '</button>';
      }).join('') + '</div><div class="pad">';
    if (tab === 'saar') {
      if (n.similar && n.similar.some(function (j) { return j.id; })) {
        var sg = sides(n.similar);
        html += '<a class="card link key" href="#/case/' + esc(c.id) + '?t=similar"><span class="lbl brand">Database se faisle' + (n.vishay ? ' · ' + esc(n.vishay.upvishay) : '') + '</span>' +
          '<div class="chips"><span class="chip good">Support · ' + sg.good.length + '</span><span class="chip warn">Against · ' + sg.bad.length + '</span>' +
          (sg.other.length ? '<span class="chip">Anya · ' + sg.other.length + '</span>' : '') + '</div>' + ratio(sg.good.length, sg.bad.length, sg.other.length) + '<span class="go">Faisle dekho' + ICON_NEXT + '</span></a>';
      }
      if (!(n.similar && n.similar.length) && !n.pros) html += caseKhojCard(c.id, 'Court ke orders mein abhi sirf tareekhein / kaam-kaaj hai, case ka vishay nahi likha — isliye machine faisle nahi chun paayi. Ek-do line likhiye, turant isi vishay ke SC aur Nainital HC ke faisle (court ne maana / nahi maana) yahin aa jaayenge.');
      else if (n.free) html += caseKhojCard(c.id, 'Neeche ke faisle orders ke shabdon se mile hain (kamzor milaan). Case ki baat likhenge to vishay ke hisaab se pakke faisle aayenge.');
      if (!(n.similar && n.similar.length) && !n.pros && !c.orders.length) html += maangoCard(c.case_no, 'Is case ka order abhi app mein nahi');
      var srcLink = c.orders.length ? '<a class="btn ghost src" href="#/case/' + esc(c.id) + '?t=orders">Asli order padho · ' + esc(dmy(c.orders[c.orders.length - 1].date)) + ICON_NEXT + '</a>' : '';
      if (n.summary) html += '<div class="card key"><span class="lbl brand">Case kya hai</span><p class="p">' + esc(n.summary) + '</p>' + (n.source ? '<span class="muted">Srot: ' + esc(n.source) + '</span>' : '') + srcLink + '</div>';
      if (n.status) html += '<div class="card"><span class="lbl">Abhi kya sthiti hai</span><p class="p">' + esc(n.status) + '</p></div>';
      html += '<div class="card"><span class="lbl">Paksh</span>' +
        c.petitioners.map(function (p, i) { return '<p class="p"><b>Petitioner' + (c.petitioners.length > 1 ? ' ' + (i + 1) : '') + ':</b> ' + esc(p.name) + (p.advocate ? '<br><span class="muted">' + esc(p.advocate) + '</span>' : '') + '</p>'; }).join('') +
        c.respondents.map(function (p, i) { return '<p class="p"><b>Respondent ' + (i + 1) + ':</b> ' + esc(p.name) + (p.advocate ? '<br><span class="muted">' + esc(p.advocate) + '</span>' : '') + '</p>'; }).join('') + '</div>';
      html += '<div class="card"><span class="lbl">Record</span><p class="p">Filing: ' + esc(c.filing.no) + ' · ' + esc(dmy(c.filing.date)) +
        '<br>Registration: ' + esc(dmy(c.registered)) + '<br>Act: ' + esc((c.acts[0] || {}).act || '-') + '</p></div>';
      if (!n.summary && c.orders.length) {
        var last = c.orders[c.orders.length - 1];
        html += '<div class="card"><span class="lbl">Aakhri order · ' + esc(dmy(last.date)) + '</span><p class="p" style="white-space:pre-wrap">' + esc(last.text.slice(0, 900)) + (last.text.length > 900 ? '…' : '') + '</p>' + srcLink + '</div>';
      }
    } else if (tab === 'dates') {
      var ev = (n.timeline || []).concat(c.history.map(function (h) { return { date: dmy(h.hearing_date || h.business_on_date), text: h.purpose || '' }; }));
      html += '<div class="card">' + ev.map(function (e) {
        return '<div class="tl"><span class="rail"><span class="dot"></span><span class="line"></span></span><span class="txt"><b>' + esc(e.date || 'Tareekh nahi likhi') + '</b><span>' + esc(e.text) + '</span></span></div>';
      }).join('') + '</div>';
    } else if (tab === 'orders') {
      html += c.orders.slice().reverse().map(function (o, i) {
        return '<details class="order"' + (i === 0 ? ' open' : '') + '><summary><b>' + esc(dmy(o.date) || 'Order') + '</b><span class="muted">' + esc(o.judge || '') + '</span></summary><pre>' + esc(o.text) + '</pre></details>';
      }).join('') || '<div class="empty">Abhi koi order nahi aaya.</div>';
    } else if (tab === 'analysis') {
      if (n.vishay) html += '<div class="card key"><span class="lbl brand">Case ka vishay' + (n.auto ? ' · machine' : '') + '</span><div class="chips">' +
        [n.vishay.shreni, n.vishay.vishay, n.vishay.upvishay].map(function (x) { return '<span class="chip blue">' + esc(x) + '</span>'; }).join('') +
        (n.vishay.mudde || []).map(function (x) { return '<span class="chip brand">' + esc(x) + '</span>'; }).join('') + '</div>' +
        (n.vishay.aur && n.vishay.aur.length ? '<span class="muted">Ye bhi ho sakta hai: ' + esc(n.vishay.aur.join(', ')) + '</span>' : '') + '</div>';
      if (n.issues && n.issues.length) html += '<div class="card"><span class="lbl">' + esc(n.issues_title || 'Aam mudde') + '</span>' +
        n.issues.map(function (x) {
          return '<div class="pt"><span class="mark ' + (x.is_case_mein ? 'good' : 'dark') + '">' + (x.is_case_mein ? '✓' : '·') + '</span><span>' + esc(x.mudda) +
            ' <span class="muted">· ' + x.faisle + ' faisle' + (x.is_case_mein ? ' · is case ke orders mein bhi' : '') + '</span></span></div>';
        }).join('') + (n.similar ? '<a class="go" href="#/case/' + esc(c.id) + '?t=similar">Support / against faisle dekho' + ICON_NEXT + '</a>' : '') + '</div>';
      html += pts(n.pros_title || 'Paksh mein', 'good', '+', n.pros) + pts(n.cons_title || 'Saamne wala kya keh sakta hai', 'bad', '–', n.cons) +
        (n.todo ? '<div class="card dark"><span class="lbl light">Court le jaana</span>' + n.todo.map(function (t) { return '<div class="pt"><span class="mark dark">✓</span><span>' + esc(t) + '</span></div>'; }).join('') + '</div>' : '') +
        '<p class="muted">' + esc(n.disclaimer || 'Sirf court ke orders aur database se. Advocate ka review zaroori. Koi jeetne ka % nahi.') + '</p>';
    } else if (tab === 'similar') {
      var oldCard = function (j, i) { // haath ke notes (app/notes) ka purana roop
        var open = j.key ? '<a class="card link" href="#/j/' + esc(j.key) + '?from=' + esc(c.id) + '&i=' + i + '">' : '<div class="card">';
        return open + '<div class="chips"><span class="chip ' + (j.court === 'Supreme Court' ? 'dark' : 'blue') + '">' + esc(j.court) + '</span><span class="chip ' + (j.verified ? 'good' : 'warn') + '">' + esc(j.tag) + '</span></div>' +
          '<b class="serif">' + esc(j.title) + '</b><span class="muted">' + esc(j.cite) + '</span><p class="p">' + esc(j.why) + '</p>' +
          (j.quote ? '<p class="p serif quote">' + esc(j.quote) + '</p>' : '') +
          (j.key ? '<span class="go">Poora faisla padho · PDF ' + ICON_NEXT + '</span></a>' : '</div>');
      };
      if (!n.similar.some(function (j) { return j.id; })) html += n.similar.map(oldCard).join('');
      else {
        var g = sides(n.similar), card = function (j) {
          if (j.sj) return judgCard(j, '').replace('href="#/kj/' + j.id + '"', 'href="#/sj/' + j.id + '?q=' + encodeURIComponent(j.q || '') + '"'); // poore database wala faisla (search server)
          return judgCard(j, j.mudda).replace('href="#/kj/' + j.id + (j.mudda ? '?m=' + encodeURIComponent(j.mudda) : ''),
            'href="#/kj/' + j.id + '?' + (j.mudda ? 'm=' + encodeURIComponent(j.mudda) + '&' : '') + 'from=' + encodeURIComponent(c.id));
        };
        html += '<p class="muted">Isi vishay' + (n.vishay && n.vishay.mudde && n.vishay.mudde.length ? ' aur mudde (' + esc(n.vishay.mudde.join(', ')) + ')' : '') +
          ' ke SC aur Nainital HC ke faisle, court ke nateeje ke hisaab se. Faisle par dabaiye: poora text, kaam ka paragraph upar.</p>' +
          '<span class="lbl good">Support: in mein court ne maang maani · ' + g.good.length + '</span>' +
          (g.good.map(card).join('') || '<div class="empty">Is vishay mein database se abhi aisa faisla nahi mila.</div>') +
          '<span class="lbl bad">Against: in mein court ne maang nahi maani · ' + g.bad.length + '</span>' +
          (g.bad.map(card).join('') || '<div class="empty">Is vishay mein database se abhi aisa faisla nahi mila.</div>') +
          (g.other.length ? '<span class="lbl">Anya (wapas / nipataara) · ' + g.other.length + '</span>' + g.other.map(card).join('') : '') +
          '<p class="muted">' + esc(n.disclaimer || '') + '</p>';
      }
    }
    if (tab === 'note') html += noteHtml(c.id);
    render(html + '</div>');
    if (tab === 'note') noteWire(c.id);
    maangoWire();
    caseKhojWire(c.id);
    var onTab = document.querySelector('.tabs .on');
    if (onTab) onTab.parentNode.scrollLeft = onTab.offsetLeft - 60;
    Array.prototype.forEach.call(document.querySelectorAll('.tabs button'), function (b) {
      b.addEventListener('click', function () { go('#/case/' + c.id + '?t=' + b.getAttribute('data-t')); });
    });
  }
  // Mere note + is case ki apni yaad-dahani (sirf is phone par)
  function noteHtml(id) {
    return '<div class="card"><label class="field"><span>Mere note</span><textarea id="nt" rows="5" placeholder="Bahas ke point, client ka kaam, file kahan hai…">' + esc(noteOf(id)) + '</textarea></label>' +
      '<span class="muted" id="ntm">Likhte hi apne aap save. Sirf is phone par.</span></div>' +
      '<form class="card" id="ntf"><span class="lbl">Diary mein tareekh jodo</span><label class="field"><span>Tareekh</span><input type="date" id="ntd" required></label>' +
      '<label class="field"><span>Kya karna hai</span><input id="ntt" maxlength="140" placeholder="Jaise: rejoinder file karna" required></label><button class="btn ghost" type="submit">Diary mein jodo</button></form>' +
      '<div id="ntl">' + noteDates(id) + '</div>';
  }
  function noteDates(id) {
    var l = jget('ns-diary').filter(function (x) { return x.c === id; }).sort(function (a, b) { return a.d < b.d ? -1 : 1; });
    return l.length ? '<section class="court">' + l.map(function (x) { return dtRow({ d: x.d, t: x.t, sub: fmtDate(x.d, true) }); }).join('') + '</section>' : '';
  }
  function noteWire(id) {
    var n = document.getElementById('nt'), m = document.getElementById('ntm');
    if (!n) return;
    n.addEventListener('input', function () { m.textContent = store('ns-note-' + id, n.value) === null ? 'Save nahi hua: phone mein jagah nahi.' : 'Save ho gaya · sirf is phone par'; });
    document.getElementById('ntf').addEventListener('submit', function (ev) {
      ev.preventDefault();
      diaryAdd(document.getElementById('ntd').value, document.getElementById('ntt').value.trim(), id);
      ev.target.reset(); document.getElementById('ntl').innerHTML = noteDates(id); toast('Diary mein jud gaya');
    });
  }

  // ---------- Diary: saari agli tareekhein ek calendar mein ----------
  function ymd(d) { var p = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
  function icsFile(items) { // phone ke calendar ke liye: ek din pehle subah 9 aur us din subah 7 baje yaad-dahani
    var x = function (t) { return String(t || '').replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n'); }, c = function (iso) { return iso.replace(/-/g, ''); };
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nyay Sahayak//HI'].concat([].concat.apply([], items.map(function (i, n) {
      var e = new Date(i.d + 'T00:00:00'); e.setDate(e.getDate() + 1);
      return ['BEGIN:VEVENT', 'UID:' + c(i.d) + '-' + n + '-' + (i.id || i.k || 'x') + '@nyaysahayak', 'DTSTAMP:' + c(todayIso()) + 'T000000Z', 'DTSTART;VALUE=DATE:' + c(i.d), 'DTEND;VALUE=DATE:' + c(ymd(e)),
        'SUMMARY:' + x(i.t), 'DESCRIPTION:' + x(i.sub), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + x(i.t), 'TRIGGER:-PT15H', 'END:VALARM',
        'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + x(i.t), 'TRIGGER:PT7H', 'END:VALARM', 'END:VEVENT'];
    })), ['END:VCALENDAR']).join('\r\n');
  }
  function saveFile(name, type, text) {
    var f = null; try { f = new File([text], name, { type: type }); } catch (e) { /* purana phone */ }
    if (f && /iPhone|iPad|Android/.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [f] })) return navigator.share({ files: [f] }).catch(function () {});
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type })); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  }
  function viewDiary(params) {
    setTab(role() === 'party' ? 'mycase' : 'home');
    index().then(function (idx) { return upcoming(idx, todayIso()).then(function (lists) { return myDates(idx, lists); }); }).catch(function () {
      return jget('ns-diary').map(function (x) { return { d: x.d, id: x.c, t: x.t, sub: 'Meri diary', k: x.k }; });
    }).then(function (all) {
      var sel = params.d || '', t0 = todayIso(), m = (params.m || sel || t0).slice(0, 7), y = +m.slice(0, 4), mo = +m.slice(5) - 1;
      var by = {}; all.forEach(function (x) { (by[x.d] = by[x.d] || []).push(x); });
      var first = (new Date(y, mo, 1).getDay() + 6) % 7, n = new Date(y, mo + 1, 0).getDate(), cells = '';
      ['So', 'Ma', 'Bu', 'Gu', 'Sh', 'Sha', 'Ra'].forEach(function (w) { cells += '<span>' + w + '</span>'; });
      for (var i = 0; i < first; i++) cells += '<span></span>';
      for (var d = 1; d <= n; d++) {
        var iso = ymd(new Date(y, mo, d)), k = (by[iso] || []).length;
        cells += '<button type="button" data-d="' + iso + '" class="' + (k ? 'has ' : '') + (iso === t0 ? 'now ' : '') + (iso === sel ? 'on' : '') + '" aria-label="' + esc(fmtDate(iso, true)) + (k ? ', ' + k + ' tareekh' : '') + '">' + d + '</button>';
      }
      var show = sel ? by[sel] || [] : all.filter(function (x) { return x.d >= t0; }), mm = function (o) { return ymd(new Date(y, mo + o, 1)).slice(0, 7); };
      render('<header class="hero"><a class="back" href="#/">' + ICON_BACK + (role() === 'party' ? 'Mera case' : 'Aaj') + '</a><h1>Diary</h1><div class="sub">Court ki agli tareekhein aur aapki apni</div></header><div class="pad">' +
        '<div class="card"><div class="mc-top"><a class="ib" href="#/diary?m=' + mm(-1) + '" aria-label="Pichhla mahina">' + ICON_BACK + '</a><b>' + MON[mo] + ' ' + y + '</b><a class="ib" href="#/diary?m=' + mm(1) + '" aria-label="Agla mahina">' + ICON_NEXT + '</a></div><div class="cal" id="cal">' + cells + '</div></div>' +
        '<h2 class="h2">' + (sel ? esc(fmtDate(sel, true)) + '<a href="#/diary?m=' + m + '">Sab dikhao</a>' : 'Aage ki ' + show.length + ' tareekh') + '</h2>' +
        (show.length ? '<section class="court">' + show.slice(0, 60).map(function (x) {
          return x.k ? '<div class="rw">' + dtRow(x).replace('class="dt"', 'class="dt" style="flex:1;min-width:0"') + '<button type="button" class="ib" data-rm="' + esc(x.k) + '" aria-label="Hatao" style="align-self:center">' + svg('<path d="M6 6l12 12M18 6L6 18"/>') + '</button></div>' : dtRow(x);
        }).join('') + '</section><button type="button" class="btn ghost" id="ics">' + svg(I.cal) + 'Phone ke calendar mein daalo</button>' : '<div class="empty">' + (sel ? 'Is din kuch nahi.' : 'Abhi koi agli tareekh nahi.') + '</div>') +
        '<form class="card" id="df"><span class="lbl">Apni tareekh likho</span><label class="field"><span>Tareekh</span><input type="date" id="dd" value="' + esc(sel) + '" required></label>' +
        '<label class="field"><span>Kya hai</span><input id="dt" maxlength="140" placeholder="Jaise: District court, Sharma ji ka case" required></label><button class="btn" type="submit">Jodo</button></form>' +
        '<p class="muted">Calendar mein daalne par ek din pehle aur us subah phone khud yaad dilayega. Court tareekh badal de to dobara daalna hoga. Apni likhi tareekhein sirf is phone par rehti hain.</p></div>');
      document.getElementById('cal').addEventListener('click', function (ev) { var b = ev.target.closest('[data-d]'); if (b) go('#/diary?d=' + b.getAttribute('data-d')); });
      document.getElementById('df').addEventListener('submit', function (ev) { ev.preventDefault(); var v = document.getElementById('dd').value; diaryAdd(v, document.getElementById('dt').value.trim(), ''); go('#/diary?d=' + v); });
      var ics = document.getElementById('ics');
      if (ics) ics.addEventListener('click', function () { saveFile('nyay-tareekhein.ics', 'text/calendar', icsFile(show)); });
      Array.prototype.forEach.call(document.querySelectorAll('[data-rm]'), function (b) {
        b.addEventListener('click', function () { jset('ns-diary', jget('ns-diary').filter(function (x) { return x.k !== b.getAttribute('data-rm'); })); go(cur); });
      });
    });
  }

  // ---------- Limitation: aakhri tareekh ka hisaab (Limitation Act, 1963 ki suchi se) ----------
  var LIMIT = [
    ['Special Appeal: single judge ke aadesh ke khilaf, usi HC mein', 30, 'd', 'Limitation Act, Article 117 (High Court ke apne niyam bhi dekhein)'],
    ['High Court mein civil appeal (neeche ki adaalat ki decree)', 90, 'd', 'Limitation Act, Article 116(a)'],
    ['District Judge / doosri adaalat mein civil appeal', 30, 'd', 'Limitation Act, Article 116(b)'],
    ['High Court mein criminal appeal (sazaa ke khilaf)', 60, 'd', 'Limitation Act, Article 115(b)(i)'],
    ['Sessions Court mein criminal appeal', 30, 'd', 'Limitation Act, Article 115(b)(ii)'],
    ['Revision (civil ya criminal)', 90, 'd', 'Limitation Act, Article 131'],
    ['Review (Supreme Court ke alawa)', 30, 'd', 'Limitation Act, Article 124'],
    ['Supreme Court mein SLP (HC ke faisle se)', 90, 'd', 'Limitation Act, Article 133(c); Supreme Court Rules, 2013'],
    ['Ex parte decree hatane ki arzi', 30, 'd', 'Limitation Act, Article 123'],
    ['Default mein khaarij case ki bahaali', 30, 'd', 'Limitation Act, Article 122'],
    ['Mrit paksh ke vaaris jodna (substitution)', 90, 'd', 'Limitation Act, Article 120'],
    ['Arbitration award ko chunauti (S. 34)', 3, 'm', 'Arbitration Act, Section 34(3): 3 mahine, court zyada se zyada 30 din aur de sakti hai'],
    ['Cheque bounce ka notice (S. 138)', 30, 'd', 'NI Act, Section 138(b): bank se soochna milne ke din se'],
    ['Apne din khud likho', 0, 'd', '']
  ];
  function limitEnd(start, n, unit, copy) { // shuru ka din nahi ginte (S. 12(1)); certified copy ke din jodte hain (S. 12(2))
    var d = new Date(start + 'T00:00:00');
    if (unit === 'm') { var day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); } else d.setDate(d.getDate() + n);
    d.setDate(d.getDate() + copy);
    return ymd(d);
  }
  function viewLimit() {
    setTab(role() === 'party' ? 'mycase' : 'home');
    render('<header class="hero"><a class="back" href="#/">' + ICON_BACK + (role() === 'party' ? 'Mera case' : 'Aaj') + '</a><h1>Limitation</h1><div class="sub">Appeal, revision ya arzi ki aakhri tareekh</div></header><div class="pad">' +
      '<form class="card" id="lf"><label class="field"><span>Kya file karna hai</span><select id="lk">' + LIMIT.map(function (x, i) { return '<option value="' + i + '">' + esc(x[0]) + (x[1] ? ' · ' + x[1] + (x[2] === 'm' ? ' mahine' : ' din') : '') + '</option>'; }).join('') + '</select></label>' +
      '<label class="field" id="lnw" hidden><span>Kitne din</span><input id="ln" inputmode="numeric" type="number" min="1" max="4000"></label>' +
      '<label class="field"><span>Aadesh / faisle ki tareekh</span><input type="date" id="ld" max="2100-12-31"></label>' +
      '<label class="field"><span>Certified copy mein lage din (arzi se milne tak)</span><input id="lc" inputmode="numeric" type="number" min="0" max="2000" placeholder="0"></label></form><div id="lr" aria-live="polite"></div>' +
      '<p class="muted">Aadesh ka din nahi gina jaata. Aakhri din court band ho to agle khule din file ho sakta hai (Section 4). Kisi khaas kanoon mein alag samay ho to wahi chalega. Writ petition ki tay limitation nahi, par der ka kaaran batana padta hai. Yeh hisaab madad ke liye hai; file karne se pehle kanoon se mila lein.</p></div>');
    var g = function (i) { return document.getElementById(i); };
    function draw() {
      var x = LIMIT[+g('lk').value], custom = !x[1], n = custom ? +g('ln').value : x[1];
      g('lnw').hidden = !custom;
      if (!g('ld').value || !n) { g('lr').innerHTML = ''; return; }
      var copy = Math.max(0, +g('lc').value || 0), end = limitEnd(g('ld').value, n, x[2], copy), left = Math.round((new Date(end + 'T00:00:00') - new Date(todayIso() + 'T00:00:00')) / 864e5), dow = new Date(end + 'T00:00:00').getDay();
      g('lr').innerHTML = '<div class="card result"><span>Aakhri tareekh</span><b>' + esc(fmtDate(end, true)) + '</b><span>' + (left > 0 ? left + ' din baaki' : left === 0 ? 'Aaj aakhri din hai' : -left + ' din nikal gaye. Der maafi (Section 5) ki arzi lag sakti hai, jahan kanoon ijaazat de.') + '</span>' +
        (dow === 0 || dow === 6 ? '<span>Us din ' + WEEK[dow] + ' hai: court khula hai ya nahi, jaanch lein.</span>' : '') + (x[3] ? '<span class="muted">' + esc(x[3]) + '</span>' : '') + '</div>' +
        (left >= 0 ? '<button type="button" class="btn ghost" id="la" style="width:100%;margin-top:12px">Diary mein jodo</button>' : '');
      if (g('la')) g('la').addEventListener('click', function () { diaryAdd(end, 'Limitation: ' + x[0].split(/[:(]/)[0].trim(), ''); toast('Diary mein jud gaya'); });
    }
    g('lf').addEventListener('input', draw); g('lf').addEventListener('change', draw);
    g('lf').addEventListener('submit', function (ev) { ev.preventDefault(); draw(); });
  }

  // ---------- Meri file ----------
  function viewFile() {
    setTab(role() === 'party' ? 'mycase' : 'mine');
    var st = jget('ns-star'), fs = jget('ns-faisle').filter(function (x) { return /^#\//.test(x.h || ''); }), notes = [];
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k.indexOf('ns-note-') === 0 && localStorage.getItem(k).trim()) notes.push(k.slice(8)); } } catch (e) { /* ok */ }
    render('<header class="hero"><a class="back" href="#/">' + ICON_BACK + (role() === 'party' ? 'Mera case' : 'Aaj') + '</a><h1>Meri file</h1><div class="sub">' + st.length + ' case · ' + fs.length + ' faisle · ' + notes.length + ' note</div></header><div class="pad">' +
      '<h2 class="h2">Star kiye case</h2>' + (st.length ? '<section class="court">' + st.map(function (x) {
        return '<div class="rw"><a class="row" href="#/case/' + esc(x.id) + '"><span class="body"><span class="no">' + esc(x.id.replace(/-/g, '/')) + '</span><span class="party">' + esc(x.title) + '</span></span></a><span class="acts">' + starBtn(x.id, x.title) + '</span></div>';
      }).join('') + '</section>' : '<div class="empty">Kisi bhi case par star dabaiye, woh yahan aa jaayega.</div>') +
      '<h2 class="h2">Rakhe hue faisle</h2>' + (fs.length ? fs.map(function (x) {
        return '<a class="card link jc" href="' + esc(x.h) + '"><div class="chips">' + (x.court ? '<span class="chip ' + (x.court === 'Supreme Court' ? 'dark' : 'blue') + '">' + esc(x.court) + '</span>' : '') + (x.nat ? '<span class="chip">' + esc(x.nat) + '</span>' : '') + '</div><b class="serif">' + esc(x.title) + '</b><span class="muted">' + esc([x.cite, dmy(x.d)].filter(Boolean).join(' · ')) + '</span></a>';
      }).join('') + '<button type="button" class="btn ghost" id="fc">Saari citation ek saath copy karo</button>' : '<div class="empty">Faisla kholkar "Meri file mein rakho" dabaiye. Bahas ke liye citation ki list yahan ban jaayegi.</div>') +
      '<h2 class="h2">Mere note</h2>' + (notes.length ? '<section class="court">' + notes.map(function (id) {
        return '<a class="row" href="#/case/' + esc(id) + '?t=note"><span class="body"><span class="no">' + esc(id.replace(/-/g, '/')) + '</span><span class="party">' + esc(noteOf(id).slice(0, 160)) + '</span></span></a>';
      }).join('') + '</section>' : '<div class="empty">Case kholkar "Mere note" mein likhiye.</div>') +
      '<p class="muted">Sab sirf is phone par. Phone badalne se pehle Main mein "Backup lo" dabaiye.</p></div>');
    var fc = document.getElementById('fc');
    if (fc) fc.addEventListener('click', function () {
      var t = fs.map(function (x, i) { return (i + 1) + '. ' + [x.title, x.cite, dmy(x.d)].filter(Boolean).join(', '); }).join('\n');
      if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { toast('Copy ho gaya'); }, function () { window.prompt('Copy karo:', t); }); else window.prompt('Copy karo:', t);
    });
  }

  // ---------- Ek hi khoj: case number, party, vakil, vishay, shabd ----------
  function caseNo(q) { // 'wpss 818 2025' / 'WPSS818/2025' / 'ba1-831-2026' -> 'WPSS/818/2025'
    var s = q.toUpperCase().trim(), t = TYPES.slice().sort(function (a, b) { return b.length - a.length; }).filter(function (x) { return s.indexOf(x) === 0; })[0];
    var m = t ? /^[\s\/.\-]*(\d+)[\s\/.\-]+(\d{4})$/.exec(s.slice(t.length)) : null;
    if (m) return t + '/' + (+m[1]) + '/' + m[2];
    m = /^([A-Z]+\d*)[\s\/.\-]+(\d+)[\s\/.\-]+(\d{4})$/.exec(s);
    return m ? m[1] + '/' + (+m[2]) + '/' + m[3] : '';
  }
  function viewFind(params) {
    setTab('');
    render('<header class="hero"><h1>Dhoondho</h1><label class="search">' + ICON_SEARCH + '<input id="fq" type="search" autocomplete="off" enterkeyhint="search" aria-label="Case number, party, vishay ya shabd" placeholder="WPSS 818 2025, party, bail…" value="' + esc(params.q || '') + '"></label></header><div class="pad" id="fr"></div>');
    var q = document.getElementById('fq'), box = document.getElementById('fr'), data = null, topics = [];
    function draw() {
      var v = q.value.trim(), ws = words(v), no = caseNo(v), h = '', e = encodeURIComponent(v);
      if (v.length < 2) { box.innerHTML = (recentHtml() || '') + '<p class="muted">Case number, party ka naam, vakil ka naam, vishay ya koi bhi shabd likhiye.</p>'; return; }
      if (no) h += '<a class="btn" href="#/case/' + esc(caseId(no)) + '">' + esc(no) + ' kholo</a>';
      var tp = topics.filter(function (t) { var s = (t.upvishay + ' ' + t.vishay + ' ' + t.shreni).toUpperCase(); return ws.every(function (w) { return s.indexOf(w) >= 0; }); }).slice(0, 5);
      if (tp.length) h += '<h2 class="h2">Vishay</h2><section class="court">' + tp.map(function (t) { return '<a class="row" href="#/khoj/t/' + esc(t.id) + '"><span class="body"><span class="no">' + hl(t.upvishay, ws) + '</span><span class="adv">' + esc(t.shreni) + ' · ' + t.faisle + ' faisle</span></span>' + svg('<path d="M9 6l6 6-6 6"/>', 'chev') + '</a>'; }).join('') + '</section>';
      if (data && !no) {
        var cs = [], n = 0;
        for (var i = 0; i < data.length; i++) { var c = data[i]; if (ws.every(function (w) { return c.s.indexOf(w) >= 0; })) { n++; if (cs.length < 15) cs.push(c.c); } }
        h += '<h2 class="h2">Court record ke case' + (n ? ' · ' + n : '') + '</h2>' + (cs.length ? '<section class="court">' + cs.map(function (c) { return '<a class="row" href="#/case/' + esc(c.id) + '"><span class="body"><span class="no">' + hl(c.case_no, ws) + '</span><span class="party">' + hl(c.title, ws) + '</span><span class="adv">' + hl(c.advocates.join(', '), ws) + '</span></span></a>'; }).join('') + '</section>' +
          (n > 15 ? '<p class="muted">Pehle 15 dikhaye. Poora naam likhenge to list chhoti hogi.</p>' : '') : '<div class="empty">Is naam ka case app ke record mein nahi.</div>');
      } else if (!data) h += '<p class="muted">Case record khul raha hai…</p>';
      h += '<h2 class="h2">Aur jagah dhoondho</h2><a class="btn ghost" href="#/s?q=' + e + '">3 lakh faislon ke text mein</a><a class="btn ghost" href="#/list?q=' + e + '">Cause list mein</a>' +
        (vkey() && role() !== 'party' ? '<a class="btn ghost" href="#/vakil?v=' + encodeURIComponent(v.toUpperCase()) + '">Vakil ke record mein (private)</a>' : '');
      box.innerHTML = h;
    }
    var wait = null;
    q.addEventListener('input', function () { clearTimeout(wait); wait = setTimeout(function () { cur = '#/q?q=' + encodeURIComponent(q.value); try { history.replaceState(null, '', cur); } catch (e) { /* frame */ } draw(); }, 180); });
    q.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { var no = caseNo(q.value); if (no) go('#/case/' + caseId(no)); else q.blur(); } });
    draw(); q.focus();
    khojIndex().then(function (d) { topics = d.topics; if (document.body.contains(q)) draw(); }).catch(function () {});
    index().then(function (idx) { data = idx.cases.map(function (c) { return { c: c, s: (c.case_no + ' ' + c.title + ' ' + c.advocates.join(' ')).toUpperCase() }; }); if (document.body.contains(q)) draw(); }).catch(function () {});
  }

  function pts(title, kind, sign, list) {
    if (!list || !list.length) return '';
    return '<div class="card"><span class="lbl ' + kind + '">' + esc(title) + '</span>' + list.map(function (p) {
      return '<div class="pt"><span class="mark ' + kind + '">' + sign + '</span><span>' + esc(p) + '</span></div>';
    }).join('') + '</div>';
  }

  // ---------- Judgment (milta-julta faisla) ----------
  function viewJudgment(key, params) {
    setTab('mine');
    var from = params.from ? caseDoc(params.from).catch(function () { return null; }) : Promise.resolve(null);
    live(Promise.all([getJSON('judgments/' + encodeURIComponent(key) + '.json'), from])).then(function (r) {
      var d = r[0], c = r[1], rel = c && c.notes && c.notes.similar ? c.notes.similar[+params.i || 0] : null, n = d.note || {};
      var back = c ? '<a class="back" href="#/case/' + esc(c.id) + '?t=similar">' + ICON_BACK + esc(c.case_no) + '</a>' : '<a class="back" href="#/mine">' + ICON_BACK + 'Mere cases</a>';
      var cite = [d.neutral_citation, d.report_citation, d.case_no && !d.neutral_citation ? d.case_no : null].filter(Boolean).join(' · ');
      var html = '<header class="hero">' + back + '<div class="chips"><span class="chip ' + (d.court === 'Supreme Court' ? 'dark' : 'blue') + '">' + esc(d.court) + '</span>' +
        (rel ? '<span class="chip ' + (rel.verified ? 'good' : 'warn') + '">' + esc(rel.tag) + '</span>' : '') + '</div>' +
        '<h1 class="long">' + esc(n.title || (rel && rel.title) || d.title) + '</h1><div class="sub">' + esc(cite) + ' · ' + esc(dmy(d.date)) + '</div></header><div class="pad">';
      if (rel) html += '<div class="card key"><span class="lbl brand">Aapke case se rishta</span><p class="p">' + esc(rel.why) + '</p>' + (rel.quote ? '<p class="p serif quote">' + esc(rel.quote) + '</p>' : '') + '</div>';
      if (n.summary) html += '<div class="card"><span class="lbl">Faisla ek nazar mein</span><p class="p">' + esc(n.summary) + '</p>' + (n.held ? '<p class="p"><b>Court ne kaha:</b> ' + esc(n.held) + '</p>' : '') + '</div>';
      html += pts('Aapke kaam ki baat', 'good', '+', n.use) + pts('Dhyaan rahe', 'bad', '!', n.caution);
      html += '<div class="card"><span class="lbl">Record</span><p class="p">' + [['Court', d.court], ['Tareekh', dmy(d.date)], ['Bench', n.bench || d.judges], ['Citation', cite], ['Nateeja', d.disposal], ['Pages', d.pages]]
        .filter(function (x) { return x[1]; }).map(function (x) { return '<b>' + x[0] + ':</b> ' + esc(x[1]); }).join('<br>') + '</p></div>';
      html += copyBtn(n.title || (rel && rel.title) || d.title, cite, d.date, d.court, d.disposal);
      var paras = {}; d.paras.forEach(function (p) { paras[p.no] = p.text; });
      (n.key_paras || []).forEach(function (no) {
        if (paras[no]) html += '<div class="card"><span class="lbl brand">Para ' + esc(no) + '</span><p class="p serif">' + esc(paras[no]) + '</p></div>';
      });
      (n.quotes || []).forEach(function (q) {
        html += '<div class="card"><span class="lbl brand">' + esc(q.ref) + '</span><p class="p serif">“' + esc(q.text) + '”</p></div>';
      });
      if (d.pdf) html += '<a class="btn" href="judgments/' + esc(d.pdf) + '" download="' + esc(d.pdf_name) + '">' + ICON_DOWN + 'Download PDF</a>' +
        '<a class="btn ghost" href="judgments/' + esc(d.pdf) + '" target="_blank" rel="noopener">PDF kholo</a>';
      html += '<details class="order"><summary><b>Poora faisla (text)</b><span class="muted">' + d.paras.length + ' para</span></summary><pre>' +
        esc(d.head) + '\n\n' + d.paras.map(function (p) { return p.no + '. ' + esc(p.text); }).join('\n\n') + '</pre></details>';
      html += '<p class="muted">' + esc(n.disclaimer || 'Text PDF se nikala gaya hai; court mein PDF (asli copy) hi padhein.') + ' Srot: ' + esc(d.source) + '.</p>';
      render(html + '</div>');
    }).catch(fail);
  }

  // ---------- Main (settings) ----------
  // Apna model (Kaggle par training): har round ke baad data/model.json naya (scripts/build_app_data.py)
  function viewModel() {
    setTab('settings');
    var head = '<header class="hero"><a class="back" href="#/settings">' + ICON_BACK + 'Main</a><h1>Apna model</h1>' +
      '<div class="sub">Kaggle par roz padh raha hai; har round ke baad yahan apne aap naya haal.</div></header>';
    live(getJSON('data/model.json')).then(function (d) {
      var rs = d.rounds, last = rs[rs.length - 1];
      var name = function (data) {
        var ph = d.phases.filter(function (p) { return p.data === data; })[0];
        return ph ? ph.naam : 'Supreme Court headnote (pehla daur)';
      };
      var cur = d.phases[d.phase], inCur = rs.filter(function (r) { return cur && r.data === cur.data; });
      var at = inCur.length ? inCur[inCur.length - 1] : null;
      var upto = (cur && cur.upto) || (at && at.total);   // daur sirf data ke ek hisse tak ho sakta hai
      var pct = at && upto ? Math.min(100, Math.round(100 * at.to / upto)) : 0;
      var pc = function (x) { return x == null ? '–' : Math.round(x * 100) + '%'; };
      var h = '<div class="card key"><span class="lbl brand">Abhi</span><p class="p"><b>' + esc(cur ? cur.naam : 'Poora plan ho gaya') + '</b></p>' +
        (at && at.stage ? '<span class="muted">Padh raha hai: ' + esc(at.stage) + ' wale faisle</span>' : '') +
        '<div class="meter"><i style="width:' + pct + '%"></i></div><span class="muted">' + (at ? Math.min(at.to, upto).toLocaleString('en-IN') + ' / ' + upto.toLocaleString('en-IN') + (at.mode === 'padhai' ? ' tukde' : ' faisle') + ' · ' : '') +
        pct + '%' + (d.running ? ' · round ' + esc(d.running) + ' Kaggle par chal raha' : '') + '</span></div>';
      h += '<div class="card"><span class="lbl">Plan</span>' + d.phases.map(function (p, i) {
        var st = i < d.phase ? 'good">✓ ho gaya' : i === d.phase ? 'blue">chal raha' : '">baaki';
        return '<div class="pt"><span class="chip ' + st + '</span><span>' + esc(p.naam) + '</span></div>';
      }).join('') + '</div>';
      h += '<div class="card"><span class="lbl">Headnote likhna (court ke headnote se milan, 20 faisle)</span>' +
        '<p class="p">Bina training: <b>' + pc(last.rougeL_base) + '</b> · Apna model: <b>' + pc(last.rougeL_ours) + '</b></p>' +
        (last.sahi_shreni_ours != null ? '<p class="p">Chhantai sahi — shreni ' + pc(last.sahi_shreni_ours) + ', vishay ' + pc(last.sahi_vishay_ours) + ', nateeja ' + pc(last.sahi_nateeja_ours) +
          ' <span class="muted">(bina training: ' + pc(last.sahi_shreni_base) + ', ' + pc(last.sahi_vishay_base) + ', ' + pc(last.sahi_nateeja_base) + ')</span></p>' : '') +
        (last.loss_ours != null ? '<p class="muted">Na padhe faislon par andaaze ki galti: ' + last.loss_base.toFixed(2) + ' → ' + last.loss_ours.toFixed(2) + ' (kam = behtar)</p>' : '') +
        '<details><summary class="muted">Har round</summary>' + rs.slice().reverse().map(function (r) {
          return '<div class="pt"><b>' + r.round + '</b><span>' + esc(name(r.data)) + (r.stage ? ' · ' + esc(r.stage) : '') + ' · headnote ' + pc(r.rougeL_ours) + '</span></div>';
        }).join('') + '</details></div>';
      if (d.sample) h += '<div class="card"><span class="lbl">Namoona: ' + esc(d.sample.title) + '</span>' +
        '<span class="lbl good">Court ka headnote</span><p class="p">' + esc(d.sample.court) + '</p>' +
        '<span class="lbl brand">Apne model ne likha</span><p class="p">' + esc(d.sample.ours) + '</p></div>';
      (d.v_samples || []).forEach(function (v) {
        h += '<div class="card"><span class="lbl">' + esc(v.court === 'UKHC' ? 'Nainital HC' : 'Supreme Court') + ' · chhantai</span>' +
          '<p class="p"><b>Database:</b> ' + esc(v.gold).replace(/\n/g, '<br>') + '</p><p class="p"><b>Model:</b> ' + esc(v.ours).replace(/\n/g, '<br>') + '</p></div>';
      });
      h += '<p class="muted">Model ka likha abhi jaancha nahi jaata; case mein hamesha asli faisla aur court ka order dekhein.</p>';
      render(head + '<div class="pad">' + h + '</div>');
    }).catch(function () { render(head + '<div class="pad"><div class="empty">Model ka haal abhi nahi mila.</div></div>'); });
  }

  // ---- Poochho: sawaal -> private repo (kv-data) mein GitHub issue -> wahan Claude data se jawab likhta hai (comment).
  // Token sirf is phone par (localStorage); public site par na data, na sawaal.
  var PQ_REPO = '77sharmaakshay-byte/kv-data';
  function ghTok() { return store('ns-gh') || ''; }
  function ghApi(path, opt) {
    opt = opt || {};
    return live(fetch('https://api.github.com/repos/' + (store('ns-ghrepo') || PQ_REPO) + path, {
      method: opt.method || 'GET', cache: 'no-store',
      headers: { 'Authorization': 'Bearer ' + ghTok(), 'Accept': 'application/vnd.github+json', 'Content-Type': 'application/json' },
      body: opt.body ? JSON.stringify(opt.body) : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) throw new Error(r.status === 401 ? 'token galat / purana' : r.status === 404 ? 'repo nahi mila (token ko kv-data ki ijaazat?)' : (d.message || r.status));
        return d;
      });
    }));
  }
  function md(src) { // chhota markdown: heading, table, list, bold, code — pehle escape
    var lines = esc(src || '').replace(/\r/g, '').split('\n'), out = [], i = 0;
    function inl(s) { return s.replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>').replace(/(^|[\s(])_([^_]+)_(?=$|[\s).,])/g, '$1<i>$2</i>'); }
    function cells(l) { return l.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split('|').map(function (c) { return c.trim(); }); }
    while (i < lines.length) {
      var l = lines[i];
      if (/^\s*\|/.test(l) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
        var head = cells(l), body = []; i += 2;
        while (i < lines.length && /^\s*\|/.test(lines[i])) { body.push(cells(lines[i])); i++; }
        out.push('<div class="md-t"><table><thead><tr>' + head.map(function (c) { return '<th>' + inl(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
          body.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + inl(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>');
        continue;
      }
      var h = l.match(/^(#{1,4})\s+(.*)/);
      if (h) { out.push('<h' + (h[1].length + 2) + '>' + inl(h[2]) + '</h' + (h[1].length + 2) + '>'); i++; continue; }
      if (/^\s*([-*•]|\d+[.)])\s+/.test(l)) {
        var ol = /^\s*\d/.test(l), items = [];
        while (i < lines.length && /^\s*([-*•]|\d+[.)])\s+/.test(lines[i])) { items.push('<li>' + inl(lines[i].replace(/^\s*([-*•]|\d+[.)])\s+/, '')) + '</li>'); i++; }
        out.push((ol ? '<ol>' : '<ul>') + items.join('') + (ol ? '</ol>' : '</ul>'));
        continue;
      }
      if (/^\s*(---+|\*\*\*+)\s*$/.test(l)) { out.push('<hr>'); i++; continue; }
      if (!l.trim()) { i++; continue; }
      var para = [];
      while (i < lines.length && lines[i].trim() && !/^\s*(\||#|[-*•]\s|\d+[.)]\s)/.test(lines[i])) { para.push(inl(lines[i])); i++; }
      if (para.length) out.push('<p>' + para.join('<br>') + '</p>'); else { out.push('<p>' + inl(l) + '</p>'); i++; }
    }
    return out.join('');
  }
  var PQ_EG = ['Bhagwat Mehra ne kitne compassionate case lade, kitne jeete?', 'Transfer ke case mein petitioner ki taraf se sabse strong vakil kaun?',
    'Bail mein sabse strong vakil kaun?', 'WPSS/1445/2014 mein kya hua tha?'];
  var pqTimer = null;
  function pqSetup(head) {
    render(head + '<div class="pad"><div class="card"><span class="lbl brand">Pehle ek baar</span><p class="p">Poochho ke liye is phone par ek GitHub token chahiye ' +
      '(sirf private <b>kv-data</b> repo ke liye). Token sirf is phone par rehta hai.</p>' +
      '<p class="muted">GitHub → Settings → Developer settings → Fine-grained tokens → Generate: Repository = kv-data; Permissions: Issues = Read and write. Token copy karke yahan daalein.</p>' +
      '<form id="ghf" class="field"><input id="ghin" type="password" autocomplete="off" placeholder="github_pat_…"><button class="btn" type="submit">Save karo</button></form>' +
      '<span class="muted" id="ghmsg"></span></div></div>');
    document.getElementById('ghf').addEventListener('submit', function (ev) {
      ev.preventDefault();
      store('ns-gh', document.getElementById('ghin').value.trim());
      var m = document.getElementById('ghmsg'); m.textContent = 'Jaanch rahe hain…';
      ghApi('').then(function () { go('#/poochho'); }, function (e) { m.textContent = 'Nahi chala: ' + e.message; });
    });
  }
  function viewPoochho() {
    setTab('poochho');
    if (pqTimer) { clearInterval(pqTimer); pqTimer = null; }
    var head = '<header class="hero"><div class="kicker">Poochho</div><h1>Kuch bhi poochhiye</h1>' +
      '<div class="sub">Nainital HC ke 2.4 lakh faisle — vakil, vishay, bail, service, case. Jawab 1–2 minute mein.</div></header>';
    if (!ghTok()) return pqSetup(head);
    render(head + '<div class="pad"><form id="pq" class="card"><label class="field"><span>Aapka sawaal</span>' +
      '<textarea id="pqt" rows="3" placeholder="Jaise: C K Sharma ke compassionate case kaise rahe?"></textarea></label>' +
      '<div class="chips">' + PQ_EG.map(function (e) { return '<button type="button" class="chip eg">' + esc(e) + '</button>'; }).join('') + '</div>' +
      '<button class="btn" type="submit">Poochho</button><span class="muted" id="pqmsg"></span></form>' +
      '<div id="pql"><div class="empty">Pichhle sawaal aa rahe hain…</div></div></div>');
    Array.prototype.forEach.call(document.querySelectorAll('.eg'), function (b) {
      b.addEventListener('click', function () { document.getElementById('pqt').value = b.textContent; });
    });
    document.getElementById('pq').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var q = document.getElementById('pqt').value.trim(), m = document.getElementById('pqmsg');
      if (q.length < 5) { m.textContent = 'Sawaal thoda poora likhiye.'; return; }
      m.textContent = 'Bhej rahe hain…';
      ghApi('/issues', { method: 'POST', body: { title: q.length > 120 ? q.slice(0, 117) + '…' : q, body: q.length > 120 ? q : '', labels: ['poochho'] } })
        .then(function (d) { go('#/poochho/' + d.number); }, function (e) { m.textContent = 'Nahi gaya: ' + e.message; });
    });
    ghApi('/issues?state=all&labels=poochho&per_page=30').then(function (list) {
      var box = document.getElementById('pql'); if (!box) return;
      box.innerHTML = list.length ? '<span class="lbl">Pichhle sawaal</span>' + list.map(function (it) {
        var done = it.comments > 0;
        return '<a class="card link pq-i" href="#/poochho/' + it.number + '"><span class="p">' + esc(it.title) + '</span><span class="muted">' +
          fmtDate(it.created_at.slice(0, 10)) + ' · ' + (done ? 'jawab aaya' : 'soch raha hai…') + '</span></a>';
      }).join('') : '<div class="empty">Abhi koi sawaal nahi. Upar likh kar poochhiye.</div>';
    }, function (e) { var box = document.getElementById('pql'); if (box) box.innerHTML = '<div class="empty">Pichhle sawaal nahi mile: ' + esc(e.message) + '</div>'; });
  }
  function viewPoochhoOne(n) {
    setTab('poochho');
    if (pqTimer) { clearInterval(pqTimer); pqTimer = null; }
    var head = '<header class="hero"><a class="back" href="#/poochho">' + ICON_BACK + 'Poochho</a></header>';
    if (!ghTok()) return pqSetup(head);
    var me = '#/poochho/' + n, shown = '';
    function draw() {
      if (cur !== me) { clearInterval(pqTimer); pqTimer = null; return; }
      Promise.all([ghApi('/issues/' + n), ghApi('/issues/' + n + '/comments?per_page=100')]).then(function (r) {
        var it = r[0], cs = r[1];
        var msgs = [{ q: true, t: it.body || it.title }].concat(cs.map(function (c) {
          var j = c.body.indexOf('<!-- jawab -->') === 0;
          return { q: !j, t: j ? c.body.replace('<!-- jawab -->', '') : c.body };
        }));
        var waiting = !msgs[msgs.length - 1].q ? false : true;
        var sig = msgs.length + ':' + waiting;
        if (sig === shown) return;
        shown = sig;
        render(head + '<div class="pad pq">' + msgs.map(function (m) {
          return m.q ? '<div class="pq-q">' + esc(m.t) + '</div>' : '<div class="card pq-a">' + md(m.t) + '</div>';
        }).join('') + (waiting ? '<div class="empty pq-w">Claude data dekh raha hai… (1–3 minute; yeh page apne aap badlega)</div>' : '') +
          '<form id="pqf" class="card"><label class="field"><span>Isi par aage poochho</span><textarea id="pqt" rows="2"></textarea></label>' +
          '<button class="btn ghost" type="submit">Bhejo</button><span class="muted" id="pqmsg"></span></form></div>');
        document.getElementById('pqf').addEventListener('submit', function (ev) {
          ev.preventDefault();
          var q = document.getElementById('pqt').value.trim(); if (!q) return;
          document.getElementById('pqmsg').textContent = 'Bhej rahe hain…';
          ghApi('/issues/' + n + '/comments', { method: 'POST', body: { body: q } }).then(function () { shown = ''; draw(); },
            function (e) { document.getElementById('pqmsg').textContent = 'Nahi gaya: ' + e.message; });
        });
      }, function (e) { render(head + '<div class="pad"><div class="empty">Nahi mila: ' + esc(e.message) + '</div></div>'); });
    }
    render(head + '<div class="pad"><div class="empty">Aa raha hai…</div></div>');
    draw();
    pqTimer = setInterval(draw, 10000);
  }

  var BACKUP = /^ns-(name|role|cases|star|diary|faisle|recent|khoj|theme|fs|note-.+|cv-.+)$/; // PIN (ns-vkey) aur token (ns-gh) kabhi nahi
  function look() { // rang + likhai ka size
    var t = store('ns-theme') || 'light', dark = t === 'dark' || (t === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    document.documentElement.setAttribute('data-fs', store('ns-fs') || '1');
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', dark ? '#4A1421' : '#7B1E34');
  }

  function viewSettings() {
    setTab('settings');
    var name = store('ns-name') || '';
    var party = role() === 'party', mine = myCases();
    render('<header class="hero">' + (party ? '' : '<a class="back" href="#/">' + ICON_BACK + 'Aaj</a>') + '<h1>Main</h1><div class="sub">Ye jaankari sirf is phone par rehti hai.</div></header><div class="pad">' +
      (party ? '<div class="card"><span class="lbl">Mere case</span>' + (mine.length ? mine.map(function (no) {
        return '<div class="mc-top"><b>' + esc(no) + '</b><button type="button" class="chip warn rm" data-no="' + esc(no) + '">Hatao</button></div>';
      }).join('') : '<span class="muted">Abhi koi case nahi jodha.</span>') + '</div>' :
      '<form id="f" class="card"><label class="field"><span>Mera naam (jaisa cause list mein aata hai)</span>' +
      '<input id="name" autocomplete="name" placeholder="Jaise: Bhagwat Mehra" value="' + esc(name) + '"></label>' +
      '<button class="btn" type="submit">Save karo</button></form>') +
      '<div class="card"><span class="lbl">Main kaun hoon</span><p class="p">' + (party ? 'Party / aam vyakti' : 'Advocate') + '</p>' +
      '<button type="button" id="sw" class="btn ghost">' + (party ? 'Advocate wala app dikhao' : 'Party (apna case) wala app dikhao') + '</button></div>' +
      (party ? '' : '<form id="vkset" class="card"><label class="field"><span>Private PIN (vakil record ke liye)</span>' +
        '<input id="vkin" type="password" inputmode="numeric" autocomplete="off" placeholder="Apna PIN" value="' + esc(vkey()) + '"></label>' +
        '<button class="btn ghost" type="submit">' + (vkey() ? 'PIN badlo' : 'PIN save karo') + '</button>' +
        '<span class="muted" id="vkmsg">PIN ho to Khoj ke "Vishay se" mein vakil ke case aur jeet-haar dikhte hain — data aapke Mac se aata hai, public site par nahi.</span></form>') +
      (party ? '' : '<div class="card"><span class="lbl">Poochho (GitHub token)</span><p class="p">' + (ghTok() ? 'Token is phone par hai.' : 'Abhi token nahi.') + '</p>' +
        (ghTok() ? '<button type="button" id="ghrm" class="btn ghost">Token hatao</button>' : '<a class="btn ghost" href="#/poochho">Token daalo</a>') + '</div>') +
      '<div class="card"><span class="lbl">Dikhawat</span><div class="radio" role="group" aria-label="Rang" data-set="ns-theme">' + [['light', 'Halka'], ['dark', 'Gehra'], ['auto', 'Phone jaisa']].map(function (x) { return '<button type="button" data-v="' + x[0] + '"' + ((store('ns-theme') || 'light') === x[0] ? ' class="on"' : '') + '>' + x[1] + '</button>'; }).join('') + '</div>' +
      '<span class="lbl">Likhai ka size</span><div class="radio" role="group" aria-label="Likhai ka size" data-set="ns-fs">' + [['1', 'Normal'], ['2', 'Badi'], ['3', 'Sabse badi']].map(function (x) { return '<button type="button" data-v="' + x[0] + '"' + ((store('ns-fs') || '1') === x[0] ? ' class="on"' : '') + '>' + x[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="card"><span class="lbl">Mera data</span><p class="p">Star, note, diary aur rakhe hue faisle sirf is phone par hain. Phone badalne ya app hatane se pehle backup le lein.</p>' +
      '<div class="two"><button type="button" class="btn ghost" id="bk">Backup lo</button><button type="button" class="btn ghost" id="bi">Backup wapas laao</button></div><input type="file" id="bf" accept=".json,application/json" hidden><span class="muted">Backup mein PIN aur token nahi jaate.</span></div>' +
      '<a class="card link" href="#/model"><span class="lbl brand">Apna model</span><span class="p">Kitna padh liya, kaisa likh raha hai' + ICON_NEXT + '</span></a>' +
      '<div class="card"><span class="lbl">Phone par app ki tarah</span><p class="p"><b>iPhone:</b> Safari → Share → "Add to Home Screen".<br><b>Android:</b> Chrome → ⋮ menu → "Add to Home screen" / "Install app".</p></div>' +
      '<p class="muted">Cause list apne aap aati hai: court ki site se shaam 5 se 9 baje tak har ghante (agle din ki) aur subah; eCourts se subah 6, 8, 10 aur shaam 6, 7 baje.</p></div>');
    var f = document.getElementById('f');
    if (f) f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      store('ns-name', document.getElementById('name').value.trim());
      go('#/');
    });
    var vs = document.getElementById('vkset');
    if (vs) vs.addEventListener('submit', function (ev) {
      ev.preventDefault();
      store('ns-vkey', document.getElementById('vkin').value.trim());
      var m = document.getElementById('vkmsg');
      m.textContent = 'PIN jaanch rahe hain…';
      vakilApi('/vakil/khoj?q=a').then(function () { go('#/category'); }, function (err) {
        m.textContent = 'Nahi chala: ' + err.message + '. (PIN sahi ho aur Mac chalu ho.)';
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-set]'), function (g) {
      g.addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-v]'); if (!b) return;
        store(g.getAttribute('data-set'), b.getAttribute('data-v')); look();
        Array.prototype.forEach.call(g.children, function (x) { x.classList.toggle('on', x === b); });
      });
    });
    var bf = document.getElementById('bf');
    document.getElementById('bk').addEventListener('click', function () {
      var o = {}; for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (BACKUP.test(k)) o[k] = localStorage.getItem(k); }
      saveFile('nyay-sahayak-backup-' + todayIso() + '.json', 'application/json', JSON.stringify({ app: 'nyay-sahayak', d: todayIso(), data: o }));
    });
    document.getElementById('bi').addEventListener('click', function () { bf.click(); });
    bf.addEventListener('change', function () {
      var fr = new FileReader();
      fr.onload = function () {
        try {
          var o = JSON.parse(fr.result); if (o.app !== 'nyay-sahayak' || !o.data) throw new Error('x');
          if (!window.confirm('Backup (' + o.d + ') ki cheezein is phone par aa jaayengi aur yahan ki star / diary / note ki jagah lengi. Theek hai?')) return;
          Object.keys(o.data).forEach(function (k) { if (BACKUP.test(k) && typeof o.data[k] === 'string') store(k, o.data[k]); });
          drawNav(); look(); toast('Backup wapas aa gaya'); viewSettings();
        } catch (e) { toast('Yeh backup file sahi nahi hai'); }
      };
      if (bf.files[0]) fr.readAsText(bf.files[0]);
    });
    var ghrm = document.getElementById('ghrm');
    if (ghrm) ghrm.addEventListener('click', function () { store('ns-gh', ''); viewSettings(); });
    document.getElementById('sw').addEventListener('click', function () {
      store('ns-role', party ? 'advocate' : 'party'); drawNav(); go('#/');
    });
    Array.prototype.forEach.call(document.querySelectorAll('.rm'), function (b) {
      b.addEventListener('click', function () {
        store('ns-cases', JSON.stringify(myCases().filter(function (x) { return x !== b.getAttribute('data-no'); })));
        viewSettings();
      });
    });
  }

  // Router: '#/...' links; kuch jagah (jaise embedded frame) URL hash nahi badalta, isliye apna 'cur' bhi.
  // App kholne par hamesha shuru (Home) se — pichhli baar jahan band kiya tha wahan se nahi.
  var cur = '#/';
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* frame */ }
  var pos = {}, stack = []; // har page kahan tak scroll tha; kis page se aaye (phone ka 'back' app ke andar hi peeche le jaaye)
  function go(h, rep) {
    var a = cur.split('?')[0], b = h.split('?')[0];
    pos[cur] = view.scrollTop; want = 0;
    var same = rep || h === cur || (a === b && a !== '#/s' && a !== '#/vakil');
    if (!same) { stack.push(cur); if (stack.length > 60) stack.shift(); }
    cur = h;
    try { history[same ? 'replaceState' : 'pushState'](null, '', h); } catch (e) { /* frame mein mana ho to bhi chale */ }
    route();
  }
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('a[href^="#/"]');
    if (!a || ev.metaKey || ev.ctrlKey) return;
    ev.preventDefault();
    var h = a.getAttribute('href'), last = stack[stack.length - 1];
    if (a.classList.contains('back') && last && last.split('?')[0] === h.split('?')[0]) return history.back();
    go(h);
  });
  function route() {
    nav++;
    var h = cur.replace(/^#/, '') || '/';
    var parts = h.split('?'), path = parts[0], params = {};
    (parts[1] || '').split('&').forEach(function (kv) { if (!kv) return; var p = kv.split('='); params[p[0]] = decodeURIComponent(p[1] || ''); });
    if (!role() && path !== '/start') return viewStart();
    if (path === '/start') return viewStart();
    if (path === '/' || path === '') return role() === 'party' ? viewMyCase() : viewHome();
    if (path === '/list') return viewList(params);
    if (path === '/live') return viewLive();
    if (path === '/khoj') return viewKhoj();
    if (path.indexOf('/khoj/t/') === 0) return viewKhojTopic(path.slice(8));
    if (path.indexOf('/kj/') === 0) return viewKhojJudgment(path.slice(4), params);
    if (path === '/s') return viewSearch(params);
    if (path.indexOf('/sj/') === 0) return viewSearchJudgment(path.slice(4), params);
    if (path === '/mine') return viewMine();
    if (path === '/category') return viewCategory(params);
    if (path === '/vakil') return viewVakil(params);
    if (path === '/settings') return viewSettings();
    if (path === '/poochho') return viewPoochho();
    if (path.indexOf('/poochho/') === 0) return viewPoochhoOne(path.slice(9));
    if (path === '/model') return viewModel();
    if (path === '/diary') return viewDiary(params);
    if (path === '/limit') return viewLimit();
    if (path === '/file') return viewFile();
    if (path === '/q') return viewFind(params);
    if (path.indexOf('/case/') === 0) return viewCase(path.slice(6), params);
    if (path.indexOf('/j/') === 0) return viewJudgment(decodeURIComponent(path.slice(3)), params);
    viewHome();
  }
  window.addEventListener('popstate', function () { pos[cur] = view.scrollTop; cur = location.hash || '#/'; stack.pop(); want = pos[cur] || 0; route(); });
  // Phone app ko band karne ki jagah peeche rakh deta hai; 5 minute se zyada peeche raha to wapas aane par
  // Home se, aur data (cause list) naya.
  var hiddenAt = 0;
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (hiddenAt && Date.now() - hiddenAt > 5 * 60 * 1000) {
      cache = { index: null, lists: {}, cases: {} };
      go('#/', true);
    }
  });
  window.addEventListener('pageshow', function (ev) { if (ev.persisted) { cache = { index: null, lists: {}, cases: {} }; go('#/', true); } });
  look();
  drawNav();
  netBar();
  route();
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
})();
