/* Movement on the home page: the scan that plays out, things rising into place, and
   the hero phone leaning towards the pointer. Without this script everything is simply
   there; with reduced motion the scan shows its finished state and nothing moves. */
(function () {
  'use strict';
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var watch = 'IntersectionObserver' in window;

  function below(node) { return node.getBoundingClientRect().top > innerHeight * 0.9; }

  /* ---------- The scan ---------- */

  var pair = document.querySelector('.pair');
  if (pair) {
    var view = pair.querySelector('.phone'), plate = new Image();
    plate.onload = function () {
      var s = document.createElement('div');
      s.className = 'scanner';
      s.setAttribute('aria-hidden', 'true');
      s.innerHTML =
        '<div class="found"><small>DIOR &nbsp;·&nbsp; 2019</small><b>Sauvage Parfum</b><em>PARFUM</em></div>' +
        '<i class="frame"></i><i class="sweep"></i>' +
        '<i class="stem"></i>' +
        '<p class="tag gold" style="--y:320;--h:35;--i:0">NEW &nbsp;·&nbsp; +25 XP</p>' +
        '<p class="tag gold left" style="--y:354;--h:35;--i:1">COMMON</p>' +
        '<p class="tag" style="--y:381;--h:50;--i:2"><small>LASTS</small>6–12H</p>' +
        '<p class="tag left" style="--y:416;--h:50;--i:3"><small>SILLAGE</small>ARM’S LENGTH</p>' +
        '<p class="tag" style="--y:450;--h:50;--i:4"><small>BEST</small><span>SPRING · FALL · WINTER</span></p>' +
        '<div class="reading"><i></i>Reading the label and searching the fragrance index…</div>';
      plate.className = 'clean';
      plate.alt = '';
      s.insertBefore(plate, s.firstChild);
      view.appendChild(s);
      if (calm || !watch) return;
      /* Plays each time it is scrolled to, from either side, and straight away if the
         page opens here. It is reset only once all of it is out of sight. */
      var ready = true;
      new IntersectionObserver(function (seen) {
        if (seen[seen.length - 1].isIntersecting) return;
        ready = true;
        pair.classList.remove('run');
        pair.classList.add('armed');
      }).observe(pair);
      new IntersectionObserver(function (seen) {
        if (!ready || seen[seen.length - 1].intersectionRatio < 0.5) return;
        ready = false;
        pair.classList.add('run');
        pair.classList.remove('armed');
      }, { threshold: 0.5 }).observe(view);
    };
    /* Once the page has loaded, so it is ready before anyone gets there. */
    var fetchPlate = function () { plate.src = '/img/live/scan-plate.webp'; };
    if (document.readyState === 'complete') fetchPlate(); else addEventListener('load', fetchPlate);
  }

  if (calm) return;

  /* ---------- Rising into place ---------- */

  if (watch) {
    var rise = new IntersectionObserver(function (seen) {
      seen.forEach(function (e) {
        if (!e.isIntersecting) return;
        rise.unobserve(e.target);
        e.target.classList.add('in');
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    ['.dex .panel .phone', '.shelf li', '.row > li', '.lineup li'].forEach(function (list) {
      [].forEach.call(document.querySelectorAll(list), function (node, i) {
        if (!below(node)) return;
        node.style.setProperty('--i', i);
        node.classList.add('rise');
        rise.observe(node);
      });
    });
  }

  /* The trade cards open out from one pile. */
  var hand = document.querySelector('.listings');
  if (watch && hand && below(hand)) {
    hand.classList.add('stacked');
    new IntersectionObserver(function (seen, io) {
      if (!seen[0].isIntersecting) return;
      io.disconnect();
      hand.classList.remove('stacked');
    }, { threshold: 0.45 }).observe(hand);
  }

  /* ---------- The gleam ---------- */

  /* What says a phone can be used, instead of a line of text: light catches one thing on
     it at a time, the way it catches glass. One light for the whole page, going from phone
     to phone. Where it lands, the quest log, the leaderboard and the collector act it out:
     a quest opens, a profile opens and closes again, the hair changes. A phone someone is
     pointing at waits, and once it has been used it is theirs. */
  if (watch) {
    var stops = [
      ['fragrance', '[role=tab]', [1, 2, 3]],
      ['dex', '.dexgrid button', [4, 8, 9, 2, 6, 10, 0, 7, 5]],
      ['quests', '.list button', [2, 5, 1, 7, 0]],
      ['leaderboard', '.players button', [0, 3, 7, 1, 5], 3400],
      ['collector', '.pick', [[4, 3], [3, 3], [4, 6], [3, 5], [4, 1], [3, 0], [4, 0]]]
    ].map(function (s) {
      var figure = document.querySelector('[data-live=' + s[0] + ']');
      var stop = { figure: figure, items: s[1], order: s[2], stay: s[3] || 0, turn: 0, open: false, seen: false, busy: false, used: false };
      if (!figure) return stop;
      new IntersectionObserver(function (e) { stop.seen = e[e.length - 1].intersectionRatio >= 0.45; }, { threshold: [0, 0.45] }).observe(figure);
      figure.addEventListener('pointerenter', function (e) { stop.busy = e.pointerType === 'mouse'; });
      figure.addEventListener('pointerleave', function () { stop.busy = false; });
      ['click', 'change', 'focusin'].forEach(function (k) { figure.addEventListener(k, function () { stop.used = true; }); });
      return stop;
    });
    var next = 0;
    var act = function (s, item) {
      setTimeout(function () { item.classList.remove('gleam'); }, 1700);
      setTimeout(function () {
        if (s.busy || s.used) return;
        item.dispatchEvent(new Event('gleam'));
        if (!s.stay) return;
        s.open = true;
        setTimeout(function rest() {
          if (s.used) return;
          if (s.busy) { setTimeout(rest, 900); return; }   /* being read */
          item.dispatchEvent(new Event('rest'));
          setTimeout(function () { s.open = false; }, 1000);
        }, s.stay);
      }, 650);
    };
    var gleam = function () {
      for (var i = 0; i < stops.length && !document.hidden; i++) {
        var s = stops[(next + i) % stops.length];
        if (!s.seen || s.busy || s.used || s.open) continue;
        var at = s.order[s.turn % s.order.length], all = s.figure.querySelectorAll(s.items);
        var item = at.length ? all[at[0]] && all[at[0]].querySelectorAll('label')[at[1]] : all[at];
        if (!item) continue;
        s.turn++;
        next = (next + i + 1) % stops.length;
        item.classList.add('gleam');
        act(s, item);
        break;
      }
      setTimeout(gleam, 2300);
    };
    setTimeout(gleam, 1800);
  }

  /* ---------- The hero phone ---------- */

  var stage = document.querySelector('.stage'), phone = stage && stage.querySelector('.phone');
  if (phone && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    stage.addEventListener('pointermove', function (e) {
      var r = stage.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      phone.style.transform = 'perspective(1500px) rotateY(' + (x * 9).toFixed(2) + 'deg) rotateX(' + (y * -4).toFixed(2) + 'deg)';
    });
    stage.addEventListener('pointerleave', function () { phone.style.transform = ''; });
  }
})();
