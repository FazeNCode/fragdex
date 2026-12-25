/* Five of the phones on the home page can be used: a fragrance's page, the Dex, the
   quest log, the leaderboard and the collector editor. Only what each screen shows works. Without this script, or if its
   art fails to load, they stay ordinary screenshots. Nothing is saved or sent. */
(function () {
  'use strict';
  var BASE = '/img/live/', V = '?v=20261224b', V2 = '?v=20261224j';
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function el(tag, cls, parent, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    if (parent) parent.appendChild(n);
    return n;
  }
  function picture(src) {
    return new Promise(function (ok, no) {
      var i = new Image();
      i.onload = function () { ok(i); };
      i.onerror = no;
      i.src = src;
    });
  }
  /* Runs `start` once, a little before the phone scrolls into view. */
  function near(node, start) {
    if (!('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (seen) {
      if (seen.some(function (e) { return e.isIntersecting; })) { io.disconnect(); start(); }
    }, { rootMargin: '700px' });
    io.observe(node.closest('.row') || node);   /* the row, so phones still off to the side load too */
  }
  function screenIn(figure, label) {
    var s = el('div', 'screen');
    s.setAttribute('role', 'group');
    s.setAttribute('aria-label', label);
    figure.appendChild(s);
    figure.classList.add('live');
    figure.querySelector('img').alt = '';
    return s;
  }

  /* ---------- Your collector ---------- */

  /* Hair ships once per style as an indexed PNG without its palette, the way the
     app ships it. A colour is a palette, so recolouring never touches the pixels. */
  var CRC = [];
  for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; }
  function u32(v) { return [v >>> 24 & 255, v >>> 16 & 255, v >>> 8 & 255, v & 255]; }
  function chunk(type, data) {
    var body = type.split('').map(function (ch) { return ch.charCodeAt(0); }).concat(data), sum = 0xffffffff;
    body.forEach(function (b) { sum = CRC[(sum ^ b) & 255] ^ (sum >>> 8); });
    return u32(data.length).concat(body, u32((sum ^ 0xffffffff) >>> 0));
  }
  function rgb(h) { return [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
  function hairImage(art, ramp) {
    var pal = [];
    for (var i = 0; i < art[1].length; i++) {
      var step = art[1][i];
      pal = pal.concat(rgb(step === '.' ? art[0].substr(i * 6, 6) : ramp[+step].slice(1)));
    }
    var head = [137, 80, 78, 71, 13, 10, 26, 10].concat(
      chunk('IHDR', u32(260).concat(u32(260), [8, 3, 0, 0, 0])), chunk('PLTE', pal));
    var tail = Uint8Array.from(atob(art[2]), function (ch) { return ch.charCodeAt(0); });
    var url = URL.createObjectURL(new Blob([new Uint8Array(head), tail], { type: 'image/png' }));
    return picture(url).then(function (img) { URL.revokeObjectURL(url); return img; });
  }

  function collector(figure) {
    var hint = document.getElementById('try-collector');
    Promise.all([
      fetch(BASE + 'hair.json' + V).then(function (r) { if (!r.ok) throw r.status; return r.json(); }),
      picture(BASE + 'layers-female.webp' + V), picture(BASE + 'layers-male.webp' + V),
      picture(BASE + 'collector.webp' + V)
    ]).then(function (got) {
      var data = got[0], sheets = { female: got[1], male: got[2] };
      var look = { body: 'female', skin: 0, eye: 0, hair: 0, color: 0 };
      var cache = {}, drawn = 0, touched = false;

      function hair(body, style, color) {
        var key = body + style + '.' + color;
        if (!cache[key]) {
          var ramp = data[body].colors[color][3];
          cache[key] = Promise.all(data[body].hairs[style].map(function (a) { return hairImage(a, ramp); }));
        }
        return cache[key];
      }
      /* Back to front, as the app stacks them: hair, skin, eyes, clothes, hair. */
      function paint(canvas, l, art, crop) {
        var g = canvas.getContext('2d'), size = canvas.width, box = crop || [0, 0, 260];
        g.imageSmoothingEnabled = false;
        g.clearRect(0, 0, size, size);
        function cell(i) { g.drawImage(sheets[l.body], i % 5 * 260 + box[0], (i / 5 | 0) * 260 + box[1], box[2], box[2], 0, 0, size, size); }
        function layer(img) { g.drawImage(img, box[0], box[1], box[2], box[2], 0, 0, size, size); }
        layer(art[0]); cell(l.skin); cell(7 + l.eye); cell(13); layer(art[1]);
      }
      function wearing(change) {
        var l = {};
        Object.keys(look).forEach(function (key) { l[key] = key in change ? change[key] : look[key]; });
        return l;
      }

      var screen = document.createDocumentFragment();
      var plate = el('img', 'plate', screen); plate.src = got[3].src; plate.alt = '';
      var stage = el('canvas', 'avatar', screen); stage.width = stage.height = 520;
      stage.setAttribute('role', 'img');
      var rows = {};

      function row(slot, title, top, names, step, kind) {
        var set = el('fieldset', 'pick ' + kind, screen);
        set.style.setProperty('--top', top);
        el('legend', '', set, title);
        var value = el('span', 'value', set);
        value.setAttribute('aria-hidden', 'true');
        rows[slot] = { value: value, items: names.map(function (name, i) {
          var label = el('label', '', set);
          label.style.setProperty('--x', 20 + step * i);
          var input = el('input', '', label);
          input.type = 'radio'; input.name = 'live-' + slot; input.checked = i === 0;
          input.setAttribute('aria-label', name);
          var face = el(kind === 'tile' ? 'canvas' : 'i', '', label);
          if (kind === 'tile') face.width = face.height = 160;
          input.addEventListener('change', function () { touch(); choose(slot, i); });
          return { input: input, face: face };
        }) };
      }
      var numbered = function (word, count) { return Array.from({ length: count }, function (_, i) { return word + ' ' + (i + 1); }); };
      row('body', 'Body', 592, ['Female', 'Male'], 107, 'tile');
      row('skin', 'Skin tone', 791, numbered('Skin tone', 7), 57, 'swatch');
      row('eye', 'Eyes', 941, ['Blue', 'Green', 'Brown', 'Olive', 'Charcoal', 'Gold'], 57, 'swatch');
      row('hair', 'Hair', 1090, numbered('Hairstyle', 7), 106.6, 'tile');
      row('color', 'Hair color', 1288, data.female.colors.map(function (h) {
        var word = h[1].replace('_', ' '); return word[0].toUpperCase() + word.slice(1);
      }), 56.8, 'swatch');

      function choose(slot, i) {
        if (slot === 'body') { look.body = i ? 'male' : 'female'; look.hair = 0; } else look[slot] = i;
        draw();
      }
      function draw() {
        var turn = ++drawn, d = data[look.body], crop = [50, 0, 160];
        var tiles = d.hairs.map(function (_, i) { return hair(look.body, i, look.color); });
        var bodies = ['female', 'male'].map(function (b) { return hair(b, 0, look.color); });
        return Promise.all([Promise.all(tiles), Promise.all(bodies)]).then(function (art) {
          if (turn !== drawn) return;             /* a newer pick has already been made */
          paint(stage, look, art[0][look.hair]);
          rows.hair.items.forEach(function (t, i) { paint(t.face, wearing({ hair: i }), art[0][i], crop); });
          rows.body.items.forEach(function (t, i) { paint(t.face, wearing({ body: i ? 'male' : 'female', hair: 0 }), art[1][i], crop); });
          rows.skin.items.forEach(function (t, i) { t.face.style.background = d.skins[i]; });
          rows.eye.items.forEach(function (t, i) { t.face.style.background = d.eyes[i]; });
          rows.color.items.forEach(function (t, i) { t.face.style.background = d.colors[i][2]; });
          var at = { body: look.body === 'male' ? 1 : 0, skin: look.skin, eye: look.eye, hair: look.hair, color: look.color };
          Object.keys(rows).forEach(function (s) { rows[s].items[at[s]].input.checked = true; });
          rows.body.value.textContent = look.body;
          rows.skin.value.textContent = look.skin + 1 + ' / 7';
          rows.eye.value.textContent = look.eye + 1 + ' / 6';
          rows.hair.value.textContent = d.places[look.hair] + ' / ' + d.count;
          rows.color.value.textContent = look.color + 1 + ' / 20';
          stage.setAttribute('aria-label', 'Your collector: ' + look.body + ', ' + d.colors[look.color][1].replace('_', ' ') + ' hair');
        });
      }
      function touch() {
        if (touched) return;
        touched = true;
        hint.textContent = 'Outfits, wings and more hairstyles are in the app. ';
        var a = el('a', '', hint, 'Get it free'); a.href = '/#get';
      }

      return draw().then(function () {
        var box = screenIn(figure, 'Try it: change this collector');
        box.appendChild(screen);
        hint.hidden = false;
        /* Shows once that it can be changed, by running through a few hair colours. */
        if (calm) return;
        var stop = false;
        ['pointerdown', 'focusin'].forEach(function (e) { box.addEventListener(e, function () { stop = true; }); });
        new IntersectionObserver(function (seen, io) {
          if (!seen[0].isIntersecting) return;
          io.disconnect();
          [2, 3, 7, 0].forEach(function (color, i) {
            setTimeout(function () { if (!stop && !touched) choose('color', color); }, 900 + i * 750);
          });
        }, { threshold: 0.7 }).observe(figure);
      });
    }).catch(function () { /* the screenshot is still there */ });
  }

  /* ---------- Leaderboard ---------- */

  /* Sample players, not real accounts. Title, finds, followers, then their bottles, newest first. */
  var PLAYERS = [
    ['oudwanderer', 41, '21,480', 'Oud-Sworn', 212, 96, 'baccarat naxos tobacco-vanille terre'],
    ['ambernight', 39, '19,950', 'Vault Keeper', 187, 84, 'angels-share khamrah black-orchid libre'],
    ['velvetiris', 35, '17,320', 'Archivist', 164, 71, 'coco bal-dafrique libre baccarat'],
    ['nichenomad', 33, '15,870', 'Cartographer', 139, 58, 'layton bal-dafrique creed-aventus encre-noire'],
    ['lazed', 27, '11,640', 'Legend Hunter', 98, 47, 'sauvage-elixir layton fireplace khamrah'],
    ['citrusmonk', 26, '10,940', 'Devoted', 91, 33, 'terre light-blue creed-aventus bal-dafrique'],
    ['iris_and_ink', 24, '9,860', 'The Uncommon', 86, 41, 'encre-noire coco black-orchid terre'],
    ['sillage_sam', 22, '8,710', 'Collector', 73, 22, 'creed-aventus sauvage-elixir tobacco-vanille layton'],
    ['vetiverkid', 20, '7,450', 'Collector', 61, 19, 'encre-noire terre fireplace light-blue'],
    ['rosegold_rx', 18, '6,380', 'Collector', 54, 27, 'libre coco baccarat angels-share'],
    ['smokyleather', 16, '5,290', 'Collector', 47, 15, 'fireplace tobacco-vanille encre-noire naxos'],
    ['bergamotbee', 14, '4,410', 'Collector', 38, 12, 'light-blue terre libre bal-dafrique']
  ];
  /* Name, house and the XP the app gives for finding it. */
  var BOTTLES = {
    'angels-share': ['Angels’ Share', 'By Kilian', 250], 'baccarat': ['Baccarat Rouge 540', 'Maison Francis Kurkdjian', 500],
    'bal-dafrique': ['Bal d’Afrique', 'Byredo', 25], 'black-orchid': ['Black Orchid', 'Tom Ford', 25],
    'coco': ['Coco Mademoiselle', 'Chanel', 25], 'creed-aventus': ['Aventus', 'Creed', 25],
    'encre-noire': ['Encre Noire', 'Lalique', 25], 'fireplace': ['By the Fireplace', 'Maison Martin Margiela', 25],
    'khamrah': ['Khamrah', 'Lattafa Perfumes', 50], 'layton': ['Layton', 'Parfums de Marly', 250],
    'libre': ['Libre', 'Yves Saint Laurent', 25], 'light-blue': ['Light Blue', 'Dolce&Gabbana', 25],
    'naxos': ['XJ 1861 Naxos', 'Xerjoff', 25], 'sauvage-elixir': ['Sauvage Elixir', 'Dior', 100],
    'terre': ['Terre d’Hermès', 'Hermès', 25], 'tobacco-vanille': ['Tobacco Vanille', 'Tom Ford', 25]
  };

  function leaderboard(figure) {
    picture(BASE + 'page.webp' + V).then(function () {
      var box = screenIn(figure, 'Try it: a sample leaderboard'), list = el('div', 'players', box), page = null, following = {};
      document.getElementById('try-rank').hidden = false;

      PLAYERS.forEach(function (p, i) {
        var b = el('button', '', list);
        b.type = 'button';
        b.style.setProperty('--row', i);
        b.setAttribute('aria-label', 'Rank ' + (i + 1) + ', ' + p[0] + ', level ' + p[1] + ', ' + p[2] + ' XP. Open profile');
        b.addEventListener('click', function () { open(p, i, b); });
      });

      function open(p, i, from) {
        if (page) page.remove();
        page = el('section', 'profile', box);
        page.setAttribute('aria-label', p[0] + '’s profile');
        var bar = el('div', 'bar', page), back = el('button', 'back', bar);
        back.type = 'button'; back.setAttribute('aria-label', 'Back to the leaderboard');
        el('span', '', bar, 'Collector');

        var hero = el('div', 'who', page), art = el('img', '', hero);
        art.src = BASE + 'players/' + p[0] + '.webp' + V; art.alt = ''; art.width = art.height = 520;
        var info = el('div', '', hero);
        el('strong', '', info, '@' + p[0]);
        el('em', '', info, p[3]);
        el('b', 'level', info, 'Lv ' + p[1]);
        var follow = el('button', 'follow', info), count;
        follow.type = 'button';
        function showFollow() {
          var on = !!following[p[0]];
          follow.textContent = on ? 'Following' : 'Follow';
          follow.setAttribute('aria-pressed', String(on));
          if (count) count.textContent = p[5] + (on ? 1 : 0);
        }
        follow.addEventListener('click', function () { following[p[0]] = !following[p[0]]; showFollow(); });

        var stats = el('dl', '', page);
        [['Rank', '#' + (i + 1)], ['Total XP', p[2]], ['Finds', p[4]], ['Followers', p[5]]].forEach(function (s) {
          var d = el('div', '', stats); el('dt', '', d, s[0]); var v = el('dd', '', d, s[1]);
          if (s[0] === 'Followers') count = v;
        });
        showFollow();

        el('h4', '', page, 'Recent finds');
        var finds = el('ul', '', page);
        p[6].split(' ').forEach(function (id) {
          var f = BOTTLES[id], li = el('li', '', finds), pic = el('span', 'bottle', li), img = el('img', '', pic);
          img.src = BASE + 'bottles/' + id + '.webp' + V; img.alt = '';
          var t = el('span', 'name', li); el('b', '', t, f[0]); el('small', '', t, f[1]);
          el('i', '', li, '+' + f[2] + ' XP');
        });

        function close() {
          var gone = page; page = null;
          list.inert = false;
          gone.classList.remove('open');
          from.focus({ preventScroll: true });
          setTimeout(function () { gone.remove(); }, calm ? 0 : 320);
        }
        back.addEventListener('click', close);
        page.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
        page.getBoundingClientRect();              /* so the slide has a starting point */
        page.classList.add('open');
        list.inert = true;
        back.focus({ preventScroll: true });
      }
    }).catch(function () {});
  }

  /* ---------- A fragrance's page ---------- */

  /* The top phone and the Dex share one page, drawn from the catalogue's own facts.
     The reviews, levels and lists on it are samples, and say so. */
  var FACES = ['oudwanderer', 'ambernight', 'velvetiris', 'nichenomad', 'citrusmonk', 'iris_and_ink', 'sillage_sam', 'vetiverkid', 'rosegold_rx', 'smokyleather', 'bergamotbee', 'lazed'];
  var SEASONS = [['Spring', '#6e9f4f'], ['Summer', '#d39b2f'], ['Fall', '#b5652e'], ['Winter', '#4f7fb5']];
  var CUP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v2h4v3c0 3-2 5-5 5.400A6 6 0 0 1 13 16v2h4v3H7v-3h4v-2a6 6 0 0 1-4-2.600C4 13 2 11 2 8V5h4V3zm0 4H4v1c0 1.500.800 2.600 2.200 3.100L6 7zm12 0-.200 4.100C19.200 10.600 20 9.500 20 8V7h-2z"/></svg>';
  var shelf;                                     /* loaded once, used by both phones */
  function fragrances() {
    return shelf || (shelf = fetch(BASE + 'fragrances.json' + V2).then(function (r) { if (!r.ok) throw r.status; return r.json(); }));
  }
  function button(cls, parent, text, act) {
    var b = el('button', cls, parent, text);
    b.type = 'button';
    if (act) b.addEventListener('click', act);
    return b;
  }
  function press(b, on) { b.setAttribute('aria-pressed', String(on)); }
  function set(node, vars) { for (var name in vars) node.style.setProperty('--' + name, vars[name]); return node; }
  function stars(parent, rating, spoken) {
    var s = el('span', 'stars', parent, '★★★★★');
    set(s, { n: rating * 20 + '%' });
    s.setAttribute('role', 'img');
    s.setAttribute('aria-label', spoken || rating + ' out of 5');
  }

  /* What a visitor does to a bottle stays with it until the page is reloaded. */
  var mine = {};
  function memory(id) {
    return mine[id] || (mine[id] = { lists: {}, level: 60 + id.length * 7 % 35, praise: id.length % 4 + 1, cheers: {}, shelves: { 'Summer rotation': false, 'Office safe': false, 'To sample': true } });
  }

  function sheet(all, id, open) {
    var f = all[id], me = memory(id), s = el('section', 'sheet scent');
    s.setAttribute('aria-label', f.b + ' ' + f.n);
    el('i', 'grip', s);
    var art = el('div', 'art', s), bottle = el('img', '', art);
    bottle.src = BASE + 'bottles/' + id + '.webp' + V; bottle.alt = f.b + ' ' + f.n + ' bottle';
    el('span', 'house', s, f.b);
    el('h4', f.n.length > 18 ? 'title long' : 'title', s, f.n);
    el('span', 'facts-line', s, f.y);
    var accords = el('div', 'accords', s);
    f.a.forEach(function (a) {
      var row = el('div', '', accords, a[0]), pips = el('span', 'pips', row);
      pips.setAttribute('role', 'img'); pips.setAttribute('aria-label', a[1] + ' of 6');
      for (var i = 0; i < 6; i++) el('i', i < a[1] ? 'on' : '', pips);
    });

    /* Collect */
    var lists = el('span', 'lists', s), menu;
    function showLists() {
      var on = Object.keys(me.lists).filter(function (k) { return me.lists[k]; });
      lists.textContent = on.length ? 'On your shelf: ' + on.join(', ') : 'Not on your lists yet';
    }
    var collect = button('collect', s, 'COLLECT', function () { if (menu) shut(); else drop(); });
    collect.setAttribute('aria-expanded', 'false');
    function shut() { if (menu) { menu.remove(); menu = null; collect.setAttribute('aria-expanded', 'false'); } }
    function drop() {
      menu = el('div', 'menu'); collect.after(menu);
      collect.setAttribute('aria-expanded', 'true');
      ['Wishlist', 'Favourite', 'Smelled', 'Owned'].forEach(function (k) {
        var b = button('', menu, k, function () { me.lists[k] = !me.lists[k]; showLists(); shut(); collect.focus({ preventScroll: true }); });
        press(b, !!me.lists[k]);
      });
    }
    s.addEventListener('click', function (e) { if (menu && !menu.contains(e.target) && e.target !== collect) shut(); });
    s.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu) { e.stopPropagation(); shut(); collect.focus({ preventScroll: true }); } });
    showLists();

    /* Tabs */
    var bar = el('div', '', s), body = null, tabs = {};
    bar.setAttribute('role', 'tablist');
    var pages = { Scent: scent, Reviews: reviews, Similar: similar, Mine: yours };
    Object.keys(pages).forEach(function (name, i, names) {
      var t = tabs[name] = button('', bar, name.toUpperCase(), function () { show(name); });
      t.setAttribute('role', 'tab');
      t.addEventListener('keydown', function (e) {
        var step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        var next = names[(i + step + 4) % 4];
        show(next); tabs[next].focus({ preventScroll: true });
      });
    });
    function show(name) {
      shut();
      for (var t in tabs) { tabs[t].setAttribute('aria-selected', String(t === name)); tabs[t].tabIndex = t === name ? 0 : -1; }
      if (body) body.remove();
      s.classList.toggle('scent', name === 'Scent');
      body = el('div', name === 'Scent' ? 'scent-page' : 'page ' + name.toLowerCase(), s);
      body.setAttribute('role', 'tabpanel'); body.setAttribute('aria-label', name);
      pages[name](body);
    }

    function scent(p) {
      function head(x, y, w, text) { var h = el('div', 'head', p, text); at(h, x, y, w); }
      function at(n, x, y, w) { n.style.left = 'calc(' + x + ' * var(--u))'; if (y != null) n.style.top = 'calc(' + y + ' * var(--u))'; if (w) n.style.width = 'calc(' + w + ' * var(--u))'; }
      head(36, 479, 648, 'SCENT PROFILE'); head(36, 762, 306, 'DETAILS'); head(375, 762, 307, 'SEASONS'); head(36, 961, 648, 'RATING');
      ['TOP', 'HEART', 'BASE'].forEach(function (tier, i) {
        var t = el('div', 'tier', p); at(t, 45 + i * 215);
        el('b', '', t, tier);
        var icons = el('div', 'icons', t);
        f.N[i][1].forEach(function (c) { set(el('i', 'note-pic', icons), { c: c % 10, r: c / 10 | 0 }); });
        f.N[i][0].forEach(function (n) { el('p', '', t, n); });
        if (i) at(el('i', 'rule', p), 37 + i * 215);
      });
      var dl = el('dl', 'details', p);
      [['Family', f.fam], ['Perfumer', f.per], ['Country', f.c], ['Gender', f.g.toUpperCase()]].forEach(function (d) {
        if (!d[1]) return;
        var r = el('div', '', dl); el('dt', '', r, d[0]); el('dd', '', r, d[1]);
      });
      var best = Math.max.apply(null, f.s.slice(0, 4));
      SEASONS.forEach(function (x, i) {
        var d = el('div', f.s[i] === best ? 'season best' : 'season', p); at(d, 385 + i * 71);
        set(el('i', '', el('div', 'tube', d)), { n: f.s[i] + '%', ink: x[1] });
        d.appendChild(document.createTextNode(x[0].toUpperCase()));
      });
      [['DAY', 388, '#d39b2f'], ['NIGHT', 539, '#2e4577']].forEach(function (x, i) {
        var d = el('div', 'time', p, x[0]); at(d, x[1]);
        if (!i) d.style.gap = 'calc(33 * var(--u))';
        set(el('i', '', el('div', 'tube', d)), { n: f.s[4 + i] + '%', ink: x[2] });
      });
      var sc = el('div', 'score', p), big = el('b', '', sc, f.r.toFixed(1)); el('small', '', big, '/ 5');
      var side = el('div', '', sc); stars(side, f.r); el('span', '', side, f.v.toLocaleString('en-US') + ' RATINGS');
    }

    function chips(p, names, now, pick) {
      var row = el('div', 'chips', p), bs = names.map(function (n, i) {
        return button('', row, n, function () { bs.forEach(function (b, j) { press(b, i === j); }); pick(i); });
      });
      bs.forEach(function (b, i) { press(b, i === now); });
      return row;
    }
    function reviews(p) {
      var kind = 'st', newest = 0, order = ['2h', '1d', '3d', '5d', '1w', '2w'];
      var two = el('div', 'two', p), bs = [['st', 'STATEMENTS'], ['rv', 'REVIEWS']].map(function (k) {
        var b = button('bar-title', two, k[1], function () { kind = k[0]; draw(); });
        b.dataset.kind = k[0];
        return b;
      });
      el('span', '', chips(p, ['Popular', 'Newest'], 0, function (i) { newest = i; draw(); }), 'Sample posts');
      var list = el('div', '', p);
      function draw() {
        bs.forEach(function (b) { press(b, b.dataset.kind === kind); });
        list.textContent = '';
        list.className = kind === 'rv' ? 'full' : '';
        f[kind].slice().sort(function (a, b) { return newest ? order.indexOf(a[3]) - order.indexOf(b[3]) : b[2] - a[2]; }).forEach(function (r) {
          var post = el('article', 'post', list), head = el('header', '', post);
          set(el('i', 'face', head), { c: FACES.indexOf(r[0]) });
          el('span', '', head, r[0]);
          if (r[4]) stars(head, r[4]);
          el('time', '', head, r[3] + ' ago');
          if (r[5]) el('h5', '', post, r[5]);
          el('p', '', post, r[1]);
          var key = kind + r[0], c = button('cheer', post, null, function () { me.cheers[key] = !me.cheers[key]; tally(); });
          function tally() {
            var on = !!me.cheers[key];
            c.innerHTML = CUP; c.appendChild(document.createTextNode(r[2] + (on ? 1 : 0)));
            press(c, on); c.setAttribute('aria-label', 'Give ' + r[0] + ' a trophy, ' + (r[2] + (on ? 1 : 0)) + ' so far');
          }
          tally();
        });
      }
      draw();
    }
    function similar(p) {
      var title = el('div', 'bar-title fancy', p), list;
      chips(p, ['All similar', 'Dupes · Pro'], 0, draw);
      list = el('div', '', p);
      function draw(dupes) {
        title.textContent = dupes ? 'DUPES · OTHER HOUSES' : 'SIMILAR SCENTS';
        list.textContent = '';
        f.m.filter(function (m) { return !dupes || all[m[0]].b !== f.b; }).slice(0, 4).forEach(function (m) {
          var o = all[m[0]], b = button('like', list, null, function () { open(m[0]); });
          var i = el('img', '', b); i.src = BASE + 'bottles/' + m[0] + '.webp' + V; i.alt = '';
          var t = el('span', '', b); el('small', '', t, o.b); el('b', '', t, o.n); el('em', '', t, m[2]);
          el('small', '', el('strong', '', b, m[1] + '%'), 'MATCH');
        });
      }
      draw(0);
    }
    function yours(p) {
      el('div', 'bar-title fancy', p, 'BOTTLE LEVEL · PRO');
      var lv = el('div', 'level', p), big = el('b', '', lv), left = el('span', '', lv);
      var g = el('div', 'gauge', p);
      function move(n) { me.level = Math.max(0, Math.min(100, n)); draw(); }
      button('round', g, '−', function () { move(me.level - 5); }).setAttribute('aria-label', 'Lower the level');
      var fill = el('i', '', el('div', 'track', g));
      button('round', g, '+', function () { move(me.level + 5); }).setAttribute('aria-label', 'Raise the level');
      button('solid', g, 'SPRAY', function () { move(me.level - 1); });
      function draw() { big.textContent = me.level + '%'; left.textContent = 'about ' + me.level * 10 + ' sprays left, 100 ml bottle'; set(fill, { n: me.level + '%' }); }
      draw();
      el('div', 'bar-title fancy', p, 'COMPLIMENTS');
      var line = el('div', 'line', p), count = el('span', '', line);
      function praise() { count.textContent = 'Compliments wearing this: ' + me.praise; }
      button('solid', line, '+ LOG ONE', function () { me.praise++; praise(); });
      praise();
      el('div', 'bar-title fancy', p, 'MY LISTS');
      Object.keys(me.shelves).forEach(function (name, i) {
        var c = button('check', p, null, function () { me.shelves[name] = !me.shelves[name]; tick(); }), box = el('i', '', c);
        c.setAttribute('role', 'checkbox');
        c.appendChild(document.createTextNode(name));
        var total = el('span', '', c);
        function tick() { var on = me.shelves[name]; c.setAttribute('aria-checked', String(on)); box.textContent = on ? '✓' : ''; total.textContent = [6, 4, 11][i] + (on ? 1 : 0); }
        tick();
      });
    }

    show('Scent');
    s.first = bar.firstChild;
    return s;
  }

  /* The top phone: Aventus, and whatever its Similar tab leads to. */
  function topPhone(figure) {
    var hold = figure.parentNode;
    Promise.all([fragrances(), picture(BASE + 'sheet.webp' + V2), picture(BASE + 'sheet-plain.webp' + V2), picture(BASE + 'notes.webp' + V2), picture(BASE + 'bottles/creed-aventus.webp' + V), document.fonts ? document.fonts.load('700 20px "Alegreya SC"') : 0]).then(function (got) {
      var box = screenIn(figure, 'Try it: a fragrance’s page'), wrap = el('div', 'top-sheet', box);
      function open(id, moved) {
        wrap.textContent = '';
        var s = sheet(got[0], id, function (next) { open(next, true); });
        var away = id !== 'creed-aventus';
        hold.classList.toggle('away', away);
        if (away) button('closer', wrap, 'Back to Aventus', function () { open('creed-aventus', true); });
        wrap.appendChild(s);
        if (moved) s.first.focus({ preventScroll: true });
      }
      open('creed-aventus');
    }).catch(function () {});
  }

  /* The Dex: every bottle on screen opens its page. */
  var GRID = ['light-blue', 'alien', 'angel', 'la-vie', 'black-opium', 'sauvage', 'coco', 'black-orchid', 'tobacco-vanille', 'khamrah', 'eros', 'hypnotic', 'baccarat', 'jadore', 'club-de-nuit'];
  function dex(figure) {
    fragrances().then(function (all) {
      var box = screenIn(figure, 'Try it: fifteen bottles from the Dex'), grid = el('div', 'dexgrid', box), over = null, from;
      document.getElementById('try-dex').hidden = false;
      picture(BASE + 'sheet.webp' + V2); picture(BASE + 'notes.webp' + V2);
      GRID.forEach(function (id, i) {
        var b = button('', grid, null, function () { from = b; open(id); });
        set(b, { col: i % 3, row: i / 3 | 0 });
        b.setAttribute('aria-label', all[id].b + ' ' + all[id].n + '. Open its page');
      });
      function open(id) {
        var fresh = !over;
        if (fresh) {
          over = el('div', 'over', box);
          button('closer', over, 'Back to the Dex', close);
          over.addEventListener('click', function (e) { if (e.target === over) close(); });
          over.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
        } else over.lastChild.remove();
        var s = sheet(all, id, open);
        over.appendChild(s);
        if (fresh) { over.getBoundingClientRect(); over.classList.add('open'); grid.inert = true; }
        s.first.focus({ preventScroll: true });
      }
      function close() {
        var gone = over; over = null;
        grid.inert = false;
        gone.classList.remove('open');
        from.focus({ preventScroll: true });
        setTimeout(function () { gone.remove(); }, calm ? 0 : 360);
      }
    }).catch(function () {});
  }

  /* ---------- Quest log ---------- */

  function questLog(figure) {
    Promise.all([
      fetch(BASE + 'quests.json' + V2).then(function (r) { if (!r.ok) throw r.status; return r.json(); }),
      picture(BASE + 'quests.webp' + V2), picture(BASE + 'givers.webp' + V2), picture(BASE + 'rewards.webp' + V2), picture(BASE + 'tab-on.webp' + V2), picture(BASE + 'tab-off.webp' + V2)
    ]).then(function (got) {
      var quests = got[0], status = 'available', cadence = 'all', chosen = null;
      var log = el('div', 'log', screenIn(figure, 'Try it: the quest log'));
      document.getElementById('try-quests').hidden = false;
      function choices(cls, names, pick) {
        var row = el('div', cls, log);
        return names.map(function (n) { var b = button('', row, n.toUpperCase(), function () { pick(n); }); b.dataset.name = n; return b; });
      }
      var plates = choices('plates', ['available', 'active', 'completed'], function (n) { status = n; if (n === 'available') cadence = 'all'; fill(); });
      /* Daily, weekly and monthly quests start by themselves, so they are never "available". */
      var kinds = choices('cadence', ['all', 'daily', 'weekly', 'monthly'], function (n) { cadence = n; if (n !== 'all' && status === 'available') status = 'active'; fill(); });
      var list = el('ul', 'list', log), detail = el('div', 'detail', log);
      detail.setAttribute('aria-live', 'polite');

      function fill(keep) {
        plates.forEach(function (b) { press(b, b.dataset.name === status); });
        kinds.forEach(function (b) { press(b, b.dataset.name === cadence); });
        var shown = quests.filter(function (q) { return q.s === status && (cadence === 'all' || q.k === cadence); });
        chosen = keep && shown.indexOf(keep) >= 0 ? keep : shown[0];
        list.textContent = '';
        shown.forEach(function (q) {
          var b = button('', el('li', '', list), null, function () {
            chosen = q;
            [].forEach.call(list.querySelectorAll('button'), function (x) { x.removeAttribute('aria-current'); });
            b.setAttribute('aria-current', 'true');
            read();
          });
          if (q === chosen) b.setAttribute('aria-current', 'true');
          el('i', q.s === 'completed' ? 'dot done' : 'dot', b, q.s === 'completed' ? '✓' : '');
          var t = el('span', '', b); el('b', '', t, q.t); el('small', '', t, q.k.toUpperCase() + ' · ' + q.c + '/' + q.n);
        });
        if (!shown.length) el('li', 'none', list, 'No quests here.');
        read();
      }
      function read() {
        var q = chosen, done = q && q.s === 'completed', full = q && q.c >= q.n;
        detail.textContent = '';
        if (!q) return;
        var top = el('div', 'giver', detail);
        set(el('i', 'face-pic', top), { c: q.p % 6, r: q.p / 6 | 0 });
        var t = el('div', '', top); el('h4', '', t, q.t); el('p', '', t, q.w);
        el('span', 'tag', t, q.k === 'story' ? 'STORY · CHAPTER 1 OF 4' : q.k.toUpperCase());
        if (q.d) el('p', 'speech', detail, q.d);
        function bit(y, name, note) {
          var b = el('div', 'bit', detail); b.style.top = 'calc(' + y + ' * var(--u))';
          el('small', '', el('h5', '', b, name), note);
          return b;
        }
        var g = el('div', 'goal', bit(298, 'OBJECTIVES', q.c + ' OF ' + q.n));
        el('i', full ? 'on' : '', g, full ? '✓' : '');
        var words = el('div', '', g, q.o), bar = el('p', '', words);
        set(el('i', '', el('span', '', bar)), { n: 100 * q.c / q.n + '%' });
        bar.appendChild(document.createTextNode(q.c + '/' + q.n));
        var pays = el('div', 'pays', bit(675, 'REWARDS', done ? 'EARNED' : 'ON COMPLETION'));
        q.r.forEach(function (r) {
          var d = el('div', '', pays), pic = el('i', r[0] === 'exp' ? 'pic exp' : 'pic', d, r[0] === 'exp' ? '★' : '');
          pic.style.display = 'block';
          if (r[0] !== 'exp') set(pic, { c: r[0] === 'coins' ? 0 : r[2] + 1 });
          d.appendChild(document.createTextNode(typeof r[1] === 'number' ? '+' + r[1].toLocaleString('en-US') : r[1]));
          el('small', '', d, r[0] === 'coins' && r[1] === 1 ? 'COIN' : r[0].toUpperCase());
          if (done) el('em', '', d, '✓ Earned');
        });
        var foot = el('div', 'deed', detail);
        if (done) el('span', 'done', foot, q.k === 'story' ? 'CLAIMED' : 'COMPLETE');
        else if (q.k !== 'story') el('span', '', foot, 'AUTO-TRACKED');
        else if (q.s === 'available') el('span', '', foot, 'FINISH THE EARLIER QUEST');
        else if (full) button('', foot, 'CLAIM REWARD', function () {
          q.s = status = 'completed'; cadence = 'all';
          fill(q);
          list.querySelector('[aria-current]').focus({ preventScroll: true });
        });
        else el('span', '', foot, 'IN PROGRESS');
      }
      fill();
    }).catch(function () {});
  }

  [['fragrance', topPhone], ['dex', dex], ['quests', questLog], ['leaderboard', leaderboard], ['collector', collector]].forEach(function (x) {
    var figure = document.querySelector('[data-live=' + x[0] + ']');
    if (figure) near(figure, function () { x[1](figure); });
  });
})();
