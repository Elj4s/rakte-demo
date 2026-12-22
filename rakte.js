/* the email address (Jari's feedback 10): never whole in the HTML source, so address harvesters that read
   pages find no "@". data-mail holds it reversed with "|" for "@"; this builds the mailto link. Without
   script the text "jari.miettinen (at) rakte.fi" stays, and the Sähköposti button leads to #yhteys. */
(function () {
  Array.prototype.forEach.call(document.querySelectorAll('[data-mail]'), function (el) {
    var addr = el.getAttribute('data-mail').split('').reverse().join('').replace('|', '@');
    el.removeAttribute('data-mail');
    if (el.tagName === 'A') { el.href = 'mailto:' + addr; return; }
    var a = document.createElement('a');
    a.className = 'inline';
    a.href = 'mailto:' + addr;
    a.textContent = addr;
    el.parentNode.replaceChild(a, el);
  });
})();

/* rakte.fi: the taloyhtiö search. Filters the names (examples, not every taloyhtiö: Jari 22.12.2026) as the visitor types; the whole list
   stays readable without script. Matches the name and the town in its basic form ("Helsinki" finds
   "As Oy Helsingin …"), ignoring case, the "As Oy" prefix and the dots on ä/ö. Only when no name
   matches does it fall back to the region headings ("Uusimaa"), and then it says so. */
(function () {
  var input = document.getElementById('ty-haku');
  if (!input) return;
  var status = document.querySelector('[data-ty-status]');
  var initial = status ? status.textContent : '';

  /* the genitive town forms used in the names (folded: ä→a, ö→o), and their basic forms */
  var TOWNS = {
    espoon: 'espoo', kirkkonummen: 'kirkkonummi', lohjan: 'lohja', vihdin: 'vihti',
    helsingin: 'helsinki', vantaan: 'vantaa', keravan: 'kerava', nurmijarven: 'nurmijarvi',
    sipoon: 'sipoo', hyvinkaan: 'hyvinkaa', hameenlinnan: 'hameenlinna', jyvaskylan: 'jyvaskyla',
    kuopion: 'kuopio', lahden: 'lahti', oulun: 'oulu'
  };

  /* same length out as in, so match offsets still index the original text */
  function norm(s) { return s.toLowerCase().replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/å/g, 'a').replace(/\s/g, ' '); }
  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var regions = Array.prototype.slice.call(document.querySelectorAll('.ty__region')).map(function (r) {
    var head = r.querySelector('h3');
    var count = r.querySelector('.ty__head > span');
    return {
      el: r, name: head ? head.textContent.trim() : '', key: head ? norm(head.textContent.trim()) : '',
      count: count, countText: count ? count.textContent : '', countLabel: count ? count.getAttribute('aria-label') : '',
      items: Array.prototype.slice.call(r.querySelectorAll('li')).map(function (li) {
        var text = li.textContent;
        var key = norm(text);
        var towns = [];
        var re = /[^\s()]+/g, m;
        while ((m = re.exec(key))) { if (TOWNS[m[0]]) towns.push({ at: m.index, len: m[0].length, base: TOWNS[m[0]] }); }
        return { li: li, text: text, key: key, towns: towns };
      })
    };
  });

  var timer;
  input.addEventListener('input', function () {
    clearTimeout(timer);
    timer = setTimeout(run, 120);
  });

  /* where to mark the hit in the name: [start, length], or false */
  function find(it, q) {
    var at = it.key.indexOf(q);
    if (at !== -1) return [at, q.length];
    for (var i = 0; i < it.towns.length; i++) {
      if (it.towns[i].base.indexOf(q) !== -1) return [it.towns[i].at, it.towns[i].len];
    }
    return false;
  }

  function paint(it, m) {
    it.li.innerHTML = m
      ? esc(it.text.slice(0, m[0])) + '<mark>' + esc(it.text.slice(m[0], m[0] + m[1])) + '</mark>' + esc(it.text.slice(m[0] + m[1]))
      : esc(it.text);
  }

  function setCount(r, shown, filtering) {
    if (!r.count) return;
    r.count.textContent = filtering ? shown + '/' + r.countText : r.countText;
    r.count.setAttribute('aria-label', filtering ? shown + ' / ' + r.countLabel : r.countLabel);
  }

  /* copy: docs/copy/yhteiset.md */
  var CALL = ' Listalla on vain osa taloyhtiöistä, joille Rakte on tehnyt asiantuntijatyötä. Lisää voi kysyä puhelimitse: <a class="inline" href="tel:+358505570005">050&nbsp;557&nbsp;0005</a>. Muut hankkeet ovat <a class="inline" href="#referenssit">referenssilistassa</a>.';

  function run() {
    var raw = input.value.trim();
    var q = norm(raw).replace(/\s+/g, ' ').trim().replace(/^as ?oy ?/, '');
    var total = 0;

    /* pass 1: names and towns */
    regions.forEach(function (r) {
      var shown = 0;
      r.items.forEach(function (it) {
        var m = q ? find(it, q) : null;
        var hit = !q || m !== false;
        it.li.hidden = !hit;
        if (hit) shown++;
        paint(it, q && m);
      });
      r.el.hidden = shown === 0;
      setCount(r, shown, !!q);
      total += shown;
    });

    if (!status) return;
    if (!q) { status.textContent = initial; return; }
    if (total > 0) { status.textContent = total === 1 ? '1 taloyhtiö vastaa hakua.' : total + ' taloyhtiötä vastaa hakua.'; return; }

    /* pass 2: no name matched; show the regions whose heading matches, and say that is what they are */
    var hitRegions = regions.filter(function (r) { return r.key.indexOf(q) !== -1; });
    if (hitRegions.length) {
      hitRegions.forEach(function (r) {
        r.el.hidden = false;
        r.items.forEach(function (it) { it.li.hidden = false; paint(it, null); });
        setCount(r, r.items.length, false);
      });
      status.innerHTML = 'Yhdenkään taloyhtiön nimessä ei ole ”' + esc(raw) + '”. Alla ovat listan taloyhtiöt ' + (hitRegions.length > 1 ? 'alueilta ' : 'alueelta ') +
        hitRegions.map(function (r) { return '”' + esc(r.name) + '”'; }).join(' ja ') + '.';
      return;
    }
    status.innerHTML = 'Haulla ”' + esc(raw) + '” ei löytynyt taloyhtiötä.' + CALL;
  }
})();

/* the open phone menu keeps the keyboard inside it: Tab runs toggle → links → call button and round
   again (the toggle comes last in the markup, so Tab used to leave for the page under the sheet) */
(function () {
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Tab') return;
    var nav = document.querySelector('.nav.is-open');
    if (!nav) return;
    var list = Array.prototype.slice.call(nav.querySelectorAll('.nav__toggle, .nav__links a, .nav__links .nav__expand, .nav__actions a'))
      .filter(function (el) { return el.offsetWidth > 0 || el.offsetHeight > 0; });
    var toggle = nav.querySelector('.nav__toggle');
    if (toggle) list = [toggle].concat(list.filter(function (el) { return el !== toggle; }));
    if (!list.length) return;
    var at = list.indexOf(document.activeElement);
    var next = at === -1 ? 0 : (at + (e.shiftKey ? -1 : 1) + list.length) % list.length;
    e.preventDefault();
    list[next].focus();
  });
})();

/* the Palvelut submenu: the kit (system.js, a module, runs before DOMContentLoaded) adds the phone
   accordion button with an English label; it is named in Finnish here */
document.addEventListener('DOMContentLoaded', function () {
  Array.prototype.forEach.call(document.querySelectorAll('.nav__expand'), function (btn) {
    btn.setAttribute('aria-label', 'Näytä palvelut');
  });
});

/* critique P3 fixes (22.12.2026) */
document.addEventListener('DOMContentLoaded', function () {
  var desk = window.matchMedia('(min-width: 1024px)');

  /* F12: the Palvelut trigger tells screen readers whether its panel is open (desktop: hover or focus inside) */
  Array.prototype.forEach.call(document.querySelectorAll('.nav__item--sub'), function (item) {
    var link = item.querySelector('.nav__link');
    if (!link) return;
    function set() { link.setAttribute('aria-expanded', desk.matches && item.matches(':hover, :focus-within') ? 'true' : 'false'); }
    ['mouseenter', 'mouseleave', 'focusin', 'focusout'].forEach(function (ev) { item.addEventListener(ev, function () { setTimeout(set, 0); }); });
    desk.addEventListener('change', set);
    set();
  });

  /* F13: on the homepage, the nav link of the section in view gets aria-current="location" */
  var main = document.querySelector('main');
  if (main && main.querySelector('#palvelut') && 'IntersectionObserver' in window) {
    var map = { palvelut: 'palvelut', referenssit: 'referenssit', taloyhtiot: 'referenssit', paltamo: 'referenssit', yhteys: 'yhteys' };
    var links = {};
    Array.prototype.forEach.call(document.querySelectorAll('.nav__links > .nav__item > .nav__link'), function (a) {
      var id = (a.getAttribute('href') || '').split('#')[1];
      if (id && !a.hasAttribute('aria-current')) links[id] = a;
    });
    var shown = null;
    function mark(id) {
      var key = id ? map[id] || null : null;
      if (key === shown) return;
      shown = key;
      Object.keys(links).forEach(function (k) {
        if (k === key) links[k].setAttribute('aria-current', 'location'); else links[k].removeAttribute('aria-current');
      });
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) mark(e.target.id); });
    }, { rootMargin: '-45% 0px -54% 0px' });
    Array.prototype.forEach.call(document.querySelectorAll('main > section[id], footer#yhteys, .hero'), function (s) { io.observe(s); });
  }

  /* F14: the live Paltamo panel's height, so a phone's photo can end above it (rakte.css) */
  var pal = document.getElementById('paltamo');
  if (pal && 'ResizeObserver' in window) {
    var ro = null;
    function watch() {
      var panel = pal.querySelector('.mo-ph__panel'), stage = pal.querySelector('.mo-ph__stage');
      if (!panel || !stage || ro) return;
      ro = new ResizeObserver(function () { stage.style.setProperty('--rk-panel', panel.offsetHeight + 'px'); });
      ro.observe(panel);
    }
    watch();
    new MutationObserver(function () { if (!pal.querySelector('.mo-ph__panel')) { if (ro) { ro.disconnect(); ro = null; } } else watch(); })
      .observe(pal, { childList: true, subtree: true });
  }
});
