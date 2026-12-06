/* Daily My3 — a slowly turning globe of connected dots.
   Each post appears twice, on opposite sides of the globe, as a small photo node.
   Hover, tap or focus a node: the globe stops and that post zooms out of the node,
   laid out side by side or stacked depending on its photo and text. Move away and
   the globe turns again. The same photos sit faintly behind the whole page.
   The plain post list stays in the page for no-JS readers and behind a toggle. */
(function () {
  'use strict';

  var stage = document.querySelector('[data-globe]');
  var list = document.getElementById('post-list');
  if (!stage || !list) return;
  var canvas = stage.querySelector('.globe-canvas');
  var ctx = canvas.getContext && canvas.getContext('2d');
  if (!ctx) return;

  var nodeLayer = stage.querySelector('.globe-nodes');
  var card = stage.querySelector('.globe-card');
  var toggle = document.querySelector('[data-list-toggle]');
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  // ---------- Posts, read straight from the HTML list ----------
  var posts = Array.prototype.filter.call(list.querySelectorAll('.post'), function (li) {
    return li.dataset.globe !== 'skip';
  }).map(function (li) {
    var firstImg = li.querySelector('img');
    var body = li.querySelector('.post-body');
    return {
      title: li.querySelector('h3').textContent,
      date: (li.querySelector('.post-date') || {}).textContent || '',
      bodyHTML: body ? body.innerHTML : '',
      textLength: body ? body.textContent.trim().length : 0,
      images: (li.dataset.images || '').split('|').filter(Boolean),
      imgEl: firstImg,
      alt: firstImg ? firstImg.alt : '',
      emoji: li.dataset.emoji || '',
      link: li.dataset.link || '',
      linkLabel: li.dataset.linkLabel || 'Open it'
    };
  });
  // The year that is still loading gets its own node.
  posts.unshift({
    title: '2026 is loading…',
    date: '2026',
    bodyHTML: '<p>Just be patient with me. I know a whole year called 2026 is missing. I was busy building. I’ll update this as soon as I can.</p>',
    textLength: 120, images: [], imgEl: null, alt: '', emoji: '⏳', link: '', linkLabel: '', loading: true
  });

  // ---------- Sphere: Fibonacci points + nearest-neighbour links ----------
  var N = 240, pts = [], golden = Math.PI * (3 - Math.sqrt(5));
  for (var i = 0; i < N; i++) {
    var y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = golden * i;
    pts.push({ x: Math.cos(th) * r, y: y, z: Math.sin(th) * r });
  }
  function dot(p, q) { return p.x * q.x + p.y * q.y + p.z * q.z; }
  var edges = [], seen = {};
  for (var a = 0; a < N; a++) {
    var near = [];
    for (var b = 0; b < N; b++) if (a !== b) near.push([dot(pts[a], pts[b]), b]);
    near.sort(function (p, q) { return q[0] - p[0]; });
    for (var k = 0; k < 3; k++) {
      var key = Math.min(a, near[k][1]) + '-' + Math.max(a, near[k][1]);
      if (!seen[key]) { seen[key] = 1; edges.push([a, near[k][1]]); }
    }
  }
  function nearestTo(v, taken) {
    var best = -1, bd = -2;
    for (var i = 0; i < N; i++) { if (taken[i]) continue; var d = dot(pts[i], v); if (d > bd) { bd = d; best = i; } }
    return best;
  }

  // Each post gets a node and a twin on the opposite side of the globe.
  // Positions are picked so every node is as far as possible from all others
  // (and from their twins), which keeps repeats from ever sitting side by side.
  var nodes = [], taken = {};
  posts.forEach(function (_, j) {
    var best = -1, bestScore = -1;
    for (var i = 0; i < N; i++) {
      if (taken[i] || Math.abs(pts[i].y) > 0.82) continue;
      var score = 4;
      for (var n = 0; n < nodes.length; n++) {
        var dd = 1 - Math.abs(dot(pts[i], pts[nodes[n].idx]));
        if (dd < score) score = dd;
      }
      if (score > bestScore) { bestScore = score; best = i; }
    }
    taken[best] = 1;
    var p = pts[best];
    var twin = nearestTo({ x: -p.x, y: -p.y, z: -p.z }, taken);
    taken[twin] = 1;
    nodes.push({ post: j, idx: best }, { post: j, idx: twin });
  });

  // ---------- Node buttons with photo thumbnails ----------
  nodeLayer.setAttribute('role', 'group');
  var buttons = nodes.map(function (node, n) {
    var post = posts[node.post];
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'globe-node' + (post.loading ? ' is-loading' : '');
    btn.setAttribute('aria-label', post.title + (post.date ? ', ' + post.date : ''));
    if (n % 2) btn.tabIndex = -1; // twins are skipped by Tab so each post is reached once
    if (post.images.length) {
      var im = document.createElement('img');
      im.src = post.images[0]; im.alt = ''; im.decoding = 'async';
      btn.appendChild(im);
    } else {
      var em = document.createElement('span');
      em.textContent = post.emoji || '✳'; em.setAttribute('aria-hidden', 'true');
      btn.appendChild(em);
    }
    btn.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') open(n); });
    btn.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') scheduleClose(); });
    btn.addEventListener('click', function () { active === n && card.classList.contains('is-open') ? close() : open(n); });
    btn.addEventListener('focus', function () { if (btn.matches(':focus-visible')) { faceNode(n); setTimeout(function () { open(n); }, 260); } });
    btn.addEventListener('blur', function () { setTimeout(function () { if (!card.contains(document.activeElement)) scheduleClose(); }, 0); });
    nodeLayer.appendChild(btn);
    return btn;
  });

  // ---------- State ----------
  var angle = 0.6, tilt = -0.32, target = null, hovering = false;
  var paused = false, visible = true, active = -1, closeTimer = 0, slideTimer = 0;
  var W = 0, H = 0, R = 0, cx = 0, cy = 0, dpr = 1;
  var proj = new Array(N);
  var last = 0, running = false;
  function start() { if (running) return; running = true; last = 0; requestAnimationFrame(tick); }

  function resize() {
    var rect = stage.getBoundingClientRect();
    W = rect.width; H = rect.height;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    R = Math.min(W, H) * 0.4; cx = W / 2; cy = H / 2;
    draw();
  }

  function project() {
    var ca = Math.cos(angle), sa = Math.sin(angle), ct = Math.cos(tilt), st = Math.sin(tilt);
    for (var i = 0; i < N; i++) {
      var p = pts[i];
      var x1 = p.x * ca + p.z * sa, z1 = -p.x * sa + p.z * ca;
      var y2 = p.y * ct - z1 * st, z2 = p.y * st + z1 * ct;
      var s = 1 / (1 - z2 * 0.28);
      proj[i] = { x: cx + x1 * R * s, y: cy + y2 * R * s, z: z2, depth: (z2 + 1) / 2 };
    }
  }

  function draw() {
    if (!W) return;
    project();
    ctx.clearRect(0, 0, W, H);

    // a soft dark disc behind the globe keeps its lines readable over the photo wall
    var disc = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 1.08);
    disc.addColorStop(0, 'rgba(16,18,21,0.55)');
    disc.addColorStop(0.85, 'rgba(16,18,21,0.7)');
    disc.addColorStop(1, 'rgba(16,18,21,0)');
    ctx.fillStyle = disc; ctx.beginPath(); ctx.arc(cx, cy, R * 1.08, 0, Math.PI * 2); ctx.fill();

    // soft halo around the rim
    var g = ctx.createRadialGradient(cx, cy, R * 0.7, cx, cy, R * 1.3);
    g.addColorStop(0, 'rgba(240,168,104,0)');
    g.addColorStop(0.6, 'rgba(240,168,104,0.06)');
    g.addColorStop(1, 'rgba(16,18,21,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 1.3, 0, Math.PI * 2); ctx.fill();

    ctx.lineWidth = 1;
    for (var e = 0; e < edges.length; e++) {
      var A = proj[edges[e][0]], B = proj[edges[e][1]], dep = (A.depth + B.depth) / 2;
      ctx.strokeStyle = 'rgba(156,197,174,' + (0.05 + dep * dep * 0.34).toFixed(3) + ')';
      ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
    }
    for (var i = 0; i < N; i++) {
      var P = proj[i];
      ctx.fillStyle = 'rgba(237,231,221,' + (0.12 + P.depth * 0.7).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(P.x, P.y, 0.8 + P.depth * 1.6, 0, Math.PI * 2); ctx.fill();
    }
    for (var j = 0; j < buttons.length; j++) {
      var Q = proj[nodes[j].idx], back = Q.z < -0.1;
      buttons[j].style.transform = 'translate(' + Q.x.toFixed(1) + 'px,' + Q.y.toFixed(1) + 'px) scale(' + (0.5 + Q.depth * 0.62).toFixed(3) + ')';
      buttons[j].style.opacity = (back ? 0.12 + Q.depth * 0.35 : 0.6 + Q.depth * 0.4).toFixed(3);
      buttons[j].style.zIndex = String(Math.round(Q.depth * 100));
      buttons[j].classList.toggle('is-back', back && j !== active);
    }
  }

  function tick(t) {
    var dt = last ? Math.min(t - last, 50) : 16;
    last = t;
    if (target !== null) {
      var diff = Math.atan2(Math.sin(target - angle), Math.cos(target - angle));
      angle += diff * Math.min(1, dt / 160);
      if (Math.abs(diff) < 0.002) target = null;
      draw();
    } else if (!paused && !reduced.matches) {
      angle += dt * (hovering ? 0.000035 : 0.0001);
      draw();
    }
    if (visible && !document.hidden) requestAnimationFrame(tick); else running = false;
  }

  // Turn the globe so a keyboard-focused node faces the reader.
  function faceNode(n) {
    var p = pts[nodes[n].idx];
    target = Math.atan2(-p.x, p.z);
    start();
  }

  // ---------- The post card ----------
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // Side by side for long writing or tall photos; stacked for short notes.
  function layoutFor(post) {
    var aspect = post.imgEl && post.imgEl.naturalWidth ? post.imgEl.naturalWidth / post.imgEl.naturalHeight : 1;
    if (W < 620) return { mode: 'stack', aspect: Math.max(aspect, 1.2) };
    if (post.textLength > 300 || (aspect < 0.95 && post.textLength > 90)) return { mode: 'side', aspect: aspect };
    return { mode: 'stack', aspect: Math.min(Math.max(aspect, 0.9), 1.9) };
  }

  function fillCard(post) {
    var lay = layoutFor(post);
    card.classList.toggle('is-side', lay.mode === 'side');
    card.classList.toggle('is-stack', lay.mode === 'stack');
    card.classList.toggle('is-long', post.textLength > 520);
    var media;
    if (post.images.length) {
      media = post.images.map(function (src, n) {
        return '<img src="' + esc(src) + '" alt="' + (n === 0 ? esc(post.alt) : '') + '"' + (n === 0 ? ' class="is-on"' : '') + '>';
      }).join('');
      if (post.images.length > 1) media += '<div class="globe-card-dots">' + post.images.map(function (_, n) { return '<i' + (n === 0 ? ' class="is-on"' : '') + '></i>'; }).join('') + '</div>';
    } else {
      media = '<span class="emoji" aria-hidden="true">' + esc(post.emoji || '✳') + '</span>';
    }
    card.innerHTML =
      '<button type="button" class="globe-card-close" aria-label="Close post">✕</button>' +
      '<div class="globe-card-media"' + (lay.mode === 'stack' ? ' style="aspect-ratio:' + lay.aspect.toFixed(3) + '"' : '') + '>' + media + '</div>' +
      '<div class="globe-card-body"><h3>' + esc(post.title) + '</h3>' +
      (post.date ? '<p class="post-date">' + esc(post.date) + '</p>' : '') +
      '<div class="post-body">' + post.bodyHTML + '</div>' +
      (post.link ? '<a class="globe-card-link" href="' + esc(post.link) + '" target="_blank" rel="noopener noreferrer">' + esc(post.linkLabel) + ' ↗</a>' : '') +
      '</div>';
    card.querySelector('.globe-card-close').addEventListener('click', close);
    clearInterval(slideTimer);
    if (post.images.length > 1 && !reduced.matches) {
      var n = 0;
      slideTimer = setInterval(function () {
        var imgs = card.querySelectorAll('.globe-card-media img'), dots = card.querySelectorAll('.globe-card-dots i');
        if (!imgs.length) return;
        imgs[n].classList.remove('is-on'); dots[n].classList.remove('is-on');
        n = (n + 1) % imgs.length;
        imgs[n].classList.add('is-on'); dots[n].classList.add('is-on');
      }, 2400);
    }
  }

  function placeCard(n) {
    var Q = proj[nodes[n].idx];
    var w = card.offsetWidth, h = card.offsetHeight, gap = 30, left, top;
    if (W < 620) {
      // phones: centre the card in the viewport, wherever the node is
      var sr = stage.getBoundingClientRect();
      left = (W - w) / 2;
      top = Math.max(12, (window.innerHeight - h) / 2) - sr.top;
    } else {
      left = Q.x < W / 2 ? Q.x + gap : Q.x - w - gap;
      if (w > W * 0.62) left = (W - w) / 2 + (Q.x < W / 2 ? 40 : -40);
      top = Q.y - h / 2;
      left = Math.max(-30, Math.min(W - w + 30, left));
      // keep the whole card inside the part of the stage that is on screen
      var vr = stage.getBoundingClientRect();
      var minTop = Math.max(-80, 12 - vr.top);
      var maxTop = Math.min(H + 80, window.innerHeight - 12 - vr.top) - h;
      top = Math.max(minTop, Math.min(maxTop, top));
    }
    card.style.left = left + 'px';
    card.style.top = top + 'px';
    card.style.transformOrigin = (Q.x - left) + 'px ' + (Q.y - top) + 'px';
  }

  function open(n) {
    clearTimeout(closeTimer);
    if (active === n && card.classList.contains('is-open')) return;
    paused = true;
    if (active > -1) buttons[active].classList.remove('is-active');
    active = n;
    buttons[n].classList.add('is-active');
    card.classList.remove('is-open');
    fillCard(posts[nodes[n].post]);
    card.hidden = false;
    draw();
    placeCard(n);
    requestAnimationFrame(function () { requestAnimationFrame(function () { card.classList.add('is-open'); }); });
  }

  function close() {
    clearTimeout(closeTimer);
    clearInterval(slideTimer);
    card.classList.remove('is-open');
    if (active > -1) buttons[active].classList.remove('is-active');
    active = -1;
    paused = false;
    setTimeout(function () { if (active === -1) card.hidden = true; }, 380);
  }

  function scheduleClose() { clearTimeout(closeTimer); closeTimer = setTimeout(close, 280); }

  stage.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') hovering = true; });
  stage.addEventListener('pointerleave', function () { hovering = false; });
  card.addEventListener('pointerenter', function () { clearTimeout(closeTimer); });
  card.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') scheduleClose(); });
  card.addEventListener('focusout', function () { setTimeout(function () { if (!card.contains(document.activeElement) && buttons.indexOf(document.activeElement) === -1) scheduleClose(); }, 0); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && active > -1) { var b = buttons[active]; close(); b.focus({ preventScroll: true }); } });
  document.addEventListener('pointerdown', function (e) {
    if (active > -1 && !card.contains(e.target) && !e.target.closest('.globe-node')) close();
  });

  // ---------- List toggle ----------
  if (toggle) {
    toggle.hidden = false;
    toggle.addEventListener('click', function () {
      var openNow = list.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(openNow));
      toggle.textContent = openNow ? 'Hide the list' : 'See every post as a list';
    });
  }

  // ---------- Start ----------
  document.body.classList.add('has-globe');
  stage.hidden = false;
  if (window.ResizeObserver) new ResizeObserver(resize).observe(stage); else window.addEventListener('resize', resize);
  resize();
  if (window.IntersectionObserver) {
    new IntersectionObserver(function (entries) {
      var was = visible;
      visible = entries[0].isIntersecting;
      if (visible && !was) start();
    }).observe(stage);
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && visible) start(); });
  start();
})();

/* Photo wall: faint, see-through photos from every post fill the whole page behind the content. */
(function () {
  'use strict';
  var srcs = [];
  document.querySelectorAll('#post-list li.post').forEach(function (li) {
    (li.dataset.images || '').split('|').forEach(function (s) { s = s.trim(); if (s && srcs.indexOf(s) < 0) srcs.push(s); });
  });
  // extra fun photos that live only on the photo wall, spread through the cycle
  var list = document.getElementById('post-list');
  ((list && list.dataset.wallExtra) || '').split('|').forEach(function (s, k) {
    s = s.trim(); if (s && srcs.indexOf(s) < 0) srcs.splice(Math.min(srcs.length, 4 + k * 9), 0, s);
  });
  if (!srcs.length) return;
  var wall = document.createElement('div');
  wall.className = 'photo-wall';
  wall.setAttribute('aria-hidden', 'true');
  var track = document.createElement('div');
  track.className = 'photo-wall-track';
  wall.appendChild(track);

  function build() {
    var tile = window.innerWidth < 620 ? 190 : 300;
    var cols = Math.ceil(window.innerWidth / tile) + 1;
    var n = srcs.length;
    if (cols % n === 0) cols++; // keep a photo from sitting directly under itself
    // photos run in reading order, so each one comes back only after every other photo has shown.
    // the pattern repeats every `period` rows: drift up by exactly one period, then loop with no jump
    var g = function (a, b) { return b ? g(b, a % b) : a; };
    var period = n / g(cols, n);
    while (period * tile < window.innerHeight) period *= 2;
    var rows = period + Math.ceil(window.innerHeight / tile) + 2;
    track.style.gridTemplateColumns = 'repeat(' + cols + ', ' + tile + 'px)';
    track.style.gridAutoRows = tile + 'px';
    track.style.setProperty('--wall-shift', '-' + period * tile + 'px');
    var html = '';
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        html += '<img src="' + srcs[(r * cols + c) % n] + '" alt="" decoding="async">';
      }
    }
    track.innerHTML = html;
  }
  build();
  document.body.insertBefore(wall, document.body.firstChild);
  var t;
  window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(build, 200); });
})();
