(function () {
  'use strict';
  const C = window.LOVE_RUN_CONFIG, Sound = window.LoveAudio;
  const W = C.world, P = C.player, O = C.obstacles, PHY = C.physics;
  const $ = id => document.getElementById(id);
  const canvas = $('game'), ctx = canvas.getContext('2d');
  const FOOT = P.feet ? 10 : 0;          // room under the image for drawn feet

  /* ---------- assets ---------- */
  const load = src => new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => { console.warn('Missing asset:', src); resolve(null); };
    img.src = src;
  });
  let frames = [], bgImg = null, groundImg = null;

  /* ---------- state ---------- */
  let state = 'loading';                 // loading | ready | running | paused | over
  let player, cards, hearts, speed, distance, score, bgX, groundX, runTime, spawnGap, bag, overAt = 0, flash;
  let high = 0;
  try { high = parseInt(localStorage.getItem('loveRunHigh'), 10) || 0; } catch (e) {}
  const view = { scale: 1, width: 800, height: 478, offsetY: 0, dpr: 1 };

  function reset() {
    player = { y: 0, vy: 0, grounded: true, squash: 0, fastFall: false };   // y = height above road
    cards = []; hearts = [];
    speed = C.speed.start; distance = 0; score = 0; bgX = 0; groundX = 0; runTime = 0; flash = 0;
    spawnGap = 200; bag = [];
    updateHud();
  }

  /* ---------- responsive canvas ---------- */
  function resize() {
    const rect = canvas.getBoundingClientRect();
    const cw = Math.max(rect.width, 1), ch = Math.max(rect.height, 1);
    view.dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cw * view.dpr); canvas.height = Math.round(ch * view.dpr);
    view.scale = Math.min(ch / W.height, cw / W.minWidth);
    view.width = cw / view.scale; view.height = ch / view.scale;
    view.offsetY = (view.height - W.height) * 0.78;
  }

  // Cap speed by how far ahead you can see, so narrow screens stay fair.
  const maxSpeed = () => Math.max(C.speed.start, Math.min(C.speed.max, (view.width - P.x - P.height) / 0.75));

  /* ---------- actions ---------- */
  function startGame() {
    if (state === 'loading') return;
    Sound.unlock(); reset(); state = 'running';
    $('startScreen').hidden = true; $('overScreen').hidden = true; $('restartBtn').hidden = false;
    if (document.activeElement) document.activeElement.blur();
    Sound.startMusic();
  }

  function jump() {
    if (state !== 'running' || !player.grounded) return;   // no double jumps
    player.vy = PHY.jumpVelocity; player.grounded = false; player.fastFall = false;
    Sound.play('jump');
  }

  function press() {
    Sound.unlock();
    if (state === 'running') jump();
    else if (state === 'paused') resume();
    else if (state === 'ready') startGame();
    else if (state === 'over' && performance.now() - overAt > 600) startGame();
  }

  function gameOver() {
    state = 'over'; overAt = performance.now(); flash = 1;
    Sound.stopMusic(); Sound.play('hit');
    if (navigator.vibrate) navigator.vibrate(120);
    const best = score > high;
    if (best) { high = score; try { localStorage.setItem('loveRunHigh', String(high)); } catch (e) {} }
    updateHud();
    $('finalScore').textContent = score; $('finalHigh').textContent = high;
    $('newBest').hidden = !best;
    setTimeout(() => { if (state === 'over') $('overScreen').hidden = false; }, 350);
  }

  function pause() { if (state === 'running') { state = 'paused'; Sound.suspend(); } }
  function resume() { if (state === 'paused') { state = 'running'; Sound.resume(); } }

  /* ---------- obstacles ---------- */
  function nextMessage() {
    if (!bag.length) bag = O.messages.slice().sort(() => Math.random() - 0.5);
    return bag.pop();
  }

  function spawn() {
    const isHigh = score >= O.highFromScore && Math.random() < O.highChance;
    cards.push({
      msg: nextMessage(), x: view.width + 10, w: O.width, h: O.height,
      gap: isHigh ? O.highGap : O.lowGap, high: isHigh,
      drift: Math.random() * 30,            // a little speed variety
      phase: Math.random() * 6.28, seen: false
    });
    // Next card: at least 1.2 s of running (longer than a jump) plus randomness.
    spawnGap = speed * (1.2 + Math.random() * 0.8) + 40;
  }

  // y of the top of a card in world units (with a gentle float)
  const cardTop = c => W.groundY - c.gap - c.h + Math.sin(runTime * 4 + c.phase) * 3;

  function playerBox() {
    const img = frames[0], h = P.height, w = img ? h * img.width / img.height : h;
    return { x: P.x, y: W.groundY - FOOT - h - player.y, w, h };
  }

  function collides(c) {
    const b = playerBox(), top = cardTop(c), inset = 5;
    return P.hitbox.some(([fx, fy, fr]) => {
      const cx = b.x + fx * b.w, cy = b.y + fy * b.h, r = fr * b.h;
      const nx = Math.max(c.x + inset, Math.min(cx, c.x + c.w - inset));
      const ny = Math.max(top + inset, Math.min(cy, top + c.h - inset));
      return (cx - nx) ** 2 + (cy - ny) ** 2 < r * r;
    });
  }

  /* ---------- update ---------- */
  function update(dt) {
    runTime += dt;
    speed = Math.min(maxSpeed(), C.speed.start + score * C.speed.perPoint);
    distance += speed * dt;
    const newScore = Math.floor(distance / 30);
    if (newScore !== score) {
      if (Math.floor(newScore / 100) > Math.floor(score / 100)) Sound.play('point');
      score = newScore; updateHud();
    }
    groundX = (groundX + speed * dt) % W.ground.width;
    bgX = (bgX + speed * W.background.parallax * dt) % W.background.width;

    if (!player.grounded) {
      player.vy -= (PHY.gravity + (player.fastFall ? PHY.fastFall : 0)) * dt;
      player.y += player.vy * dt;
      if (player.y <= 0) { player.y = 0; player.vy = 0; player.grounded = true; player.squash = 1; }
    }
    player.squash = Math.max(0, player.squash - dt * 6);

    const last = cards[cards.length - 1];
    if (!last || view.width - (last.x + last.w) >= spawnGap) {
      if (last || distance > 250) spawn();
    }
    for (let i = 0; i < cards.length; i++) {
      const c = cards[i];
      c.x -= (speed + c.drift) * dt;
      // a faster card never closes in on the one ahead
      if (i && c.x < cards[i - 1].x + cards[i - 1].w + speed * 1.1) c.drift = Math.min(c.drift, cards[i - 1].drift);
      if (!c.seen && c.x < view.width - 30) { c.seen = true; Sound.play('pop'); }
      if (collides(c)) { gameOver(); return; }
    }
    cards = cards.filter(c => c.x + c.w > -20);

    if (Math.random() < dt * 5) hearts.push({ x: P.x + 10, y: W.groundY - player.y - 30 - Math.random() * 50, life: 1, s: 8 + Math.random() * 7 });
    hearts.forEach(h => { h.x -= speed * 0.4 * dt; h.y -= 25 * dt; h.life -= dt * 1.3; });
    hearts = hearts.filter(h => h.life > 0);
  }

  /* ---------- drawing ---------- */
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function tile(img, offset, y, w, h) {
    if (!img) return;
    for (let x = -offset; x < view.width; x += w) ctx.drawImage(img, x, y, w + 0.6, h);
  }

  function drawScene() {
    const top = -view.offsetY;
    ctx.fillStyle = W.skyColor; ctx.fillRect(0, top, view.width, view.offsetY + 2);
    tile(bgImg, bgX, W.background.y, W.background.width, W.background.height);
    if (view.offsetY > 40) {      // soften the seam with the extra sky on tall screens
      const g = ctx.createLinearGradient(0, 0, 0, 50);
      g.addColorStop(0, W.skyColor); g.addColorStop(1, W.skyColor + '00');
      ctx.fillStyle = g; ctx.fillRect(0, -1, view.width, 51);
    }
    // below the ground strip on tall screens: repeat the flower rows
    const bottom = view.height - view.offsetY;
    const G = W.ground;
    ctx.fillStyle = W.belowColor; ctx.fillRect(0, G.y + G.height - 1, view.width, Math.max(0, bottom - G.y - G.height + 2));
    if (groundImg) {
      const cut = 0.42, rowH = G.height * (1 - cut);
      let shift = G.width / 2;
      for (let y = G.y + G.height - 6; y < bottom; y += rowH - 8, shift += 137) {
        for (let x = -((groundX + shift) % G.width); x < view.width; x += G.width)
          ctx.drawImage(groundImg, 0, groundImg.height * cut, groundImg.width, groundImg.height * (1 - cut), x, y, G.width + 0.6, rowH);
      }
    }
    tile(groundImg, groundX, G.y, G.width, G.height);
    if (bottom > W.height + 20) {  // fade the extra flower field so it doesn't distract
      const f = ctx.createLinearGradient(0, W.height - 20, 0, bottom);
      f.addColorStop(0, 'rgba(20,50,30,0)'); f.addColorStop(1, 'rgba(20,50,30,.75)');
      ctx.fillStyle = f; ctx.fillRect(0, W.height - 20, view.width, bottom - W.height + 20);
    }
  }

  function drawPlayer() {
    const b = playerBox();
    const running = state === 'running' && player.grounded;
    const t = runTime * (10 + speed / 90);
    // shadow shrinks as you go higher
    const s = Math.max(0.35, 1 - player.y / 260);
    ctx.fillStyle = 'rgba(70,40,20,.28)';
    ctx.beginPath(); ctx.ellipse(b.x + b.w / 2, W.groundY + 2, 36 * s, 7 * s, 0, 0, 6.29); ctx.fill();

    const bounce = running ? Math.abs(Math.sin(t)) * 4 : 0;
    if (P.feet) {
      for (const side of [-1, 1]) {
        const swing = running ? Math.sin(t + (side > 0 ? Math.PI : 0)) : (player.grounded ? 0 : side * 0.6);
        const fx = b.x + b.w * 0.5 + side * 15 + swing * 9;
        const fy = W.groundY - player.y - 6 - (running ? Math.max(0, Math.cos(t + (side > 0 ? Math.PI : 0))) * 7 : 0);
        ctx.fillStyle = P.footColor; ctx.strokeStyle = '#3b2410'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(fx, fy, 11, 6, 0, 0, 6.29); ctx.fill(); ctx.stroke();
      }
    }
    const img = frames.length > 1 && running ? frames[Math.floor(runTime * 12) % frames.length] : frames[0];
    const sq = player.squash * 0.1;
    const tilt = running ? Math.sin(t) * 0.045 : (!player.grounded ? -player.vy / 9000 : 0);
    ctx.save();
    ctx.translate(b.x + b.w / 2, b.y + b.h - bounce);
    ctx.rotate(tilt); ctx.scale(1 + sq, 1 - sq);
    if (img) ctx.drawImage(img, -b.w / 2, -b.h, b.w, b.h);
    else { ctx.fillStyle = '#e8356d'; roundRect(-b.w / 2, -b.h, b.w, b.h, 30); ctx.fill(); }
    ctx.restore();
  }

  function text(str, x, y, size, color, maxW, weight = 800) {
    ctx.font = `${weight} ${size}px ui-rounded, "Nunito", "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y, maxW);
  }

  const STYLES = {
    bubble(c, x, y) {          // pink chat bubble with a tail
      ctx.fillStyle = '#ff5c8d'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x + 22, y + c.h - 4); ctx.lineTo(x + 14, y + c.h + 6); ctx.lineTo(x + 40, y + c.h - 4); ctx.fill();
      roundRect(x, y, c.w, c.h, 26); ctx.fill(); ctx.stroke();
      c.msg.lines.forEach((l, i) => text(l, x + c.w / 2, y + 21 + i * 22, 18, '#fff', c.w - 14));
    },
    notice(c, x, y) {          // phone notification popup
      ctx.fillStyle = '#f3edff'; ctx.strokeStyle = '#7c56d9'; ctx.lineWidth = 3;
      roundRect(x, y, c.w, c.h, 12); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#7c56d9'; roundRect(x + 1, y + 1, c.w - 2, 15, 10); ctx.fill();
      text('💌 new message · now', x + c.w / 2, y + 9, 9.5, '#fff', c.w - 10, 700);
      c.msg.lines.forEach((l, i) => text(l, x + c.w / 2, y + 28 + i * 21, 18, '#3d2378', c.w - 12));
    },
    note(c, x, y) {            // taped love note
      ctx.fillStyle = '#fff3c9'; roundRect(x, y, c.w, c.h, 6); ctx.fill();
      ctx.setLineDash([6, 4]); ctx.strokeStyle = '#f0783c'; ctx.lineWidth = 2.5;
      roundRect(x + 4, y + 4, c.w - 8, c.h - 8, 4); ctx.stroke(); ctx.setLineDash([]);
      ctx.save(); ctx.translate(x + c.w / 2, y); ctx.rotate(-0.07);
      ctx.fillStyle = 'rgba(255,135,170,.85)'; ctx.fillRect(-23, -6, 46, 12); ctx.restore();
      c.msg.lines.forEach((l, i) => text(l, x + c.w / 2, y + 22 + i * 22, 18, '#9a3412', c.w - 14));
    }
  };

  function drawCards() {
    for (const c of cards) {
      const y = cardTop(c);
      if (c.high) text('⌄ run under ⌄', c.x + c.w / 2, y + c.h + 14, 13, '#fff');
      ctx.save();
      ctx.shadowColor = 'rgba(40,10,40,.35)'; ctx.shadowBlur = 8 * view.scale * view.dpr; ctx.shadowOffsetY = 3;
      ctx.fillStyle = '#fff'; roundRect(c.x + 3, y + 3, c.w - 6, c.h - 6, 10); ctx.fill();
      ctx.restore();
      (STYLES[c.msg.style] || STYLES.bubble)(c, c.x, y);
    }
  }

  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const k = view.scale * view.dpr;
    ctx.setTransform(k, 0, 0, k, 0, view.offsetY * k);
    drawScene();
    for (const h of hearts) { ctx.globalAlpha = Math.max(0, h.life); text('♥', h.x, h.y, h.s * 1.6, '#ff6f9c'); }
    ctx.globalAlpha = 1;
    drawPlayer();
    drawCards();
    // sunset mood every other 500 points
    if (score >= 500 && Math.floor(score / 500) % 2) {
      ctx.fillStyle = 'rgba(150,40,110,.2)'; ctx.fillRect(0, -view.offsetY, view.width, view.height);
    }
    if (flash > 0) { ctx.fillStyle = `rgba(255,80,130,${flash * 0.45})`; ctx.fillRect(0, -view.offsetY, view.width, view.height); }
    if (state === 'paused') {
      ctx.fillStyle = 'rgba(40,10,40,.5)'; ctx.fillRect(0, -view.offsetY, view.width, view.height);
      text('Paused · tap to continue', view.width / 2, W.height / 2, 30, '#fff', view.width - 30);
    }
  }

  function updateHud() {
    $('score').textContent = String(score || 0).padStart(5, '0');
    $('high').textContent = String(Math.max(high, score || 0)).padStart(5, '0');
  }

  /* ---------- loop ---------- */
  let prev = performance.now();
  function frame(now) {
    let dt = Math.min((now - prev) / 1000, 0.05);   // delta time, clamped after stalls
    prev = now;
    if (flash > 0) flash = Math.max(0, flash - dt * 2.5);
    while (dt > 0 && state === 'running') {          // small sub-steps = no tunnelling
      const step = Math.min(dt, 1 / 120);
      update(step); dt -= step;
    }
    draw();
    requestAnimationFrame(frame);
  }

  /* ---------- input ---------- */
  const app = $('app');
  app.addEventListener('pointerdown', e => {
    if (e.target.closest('button, .card') || e.button > 0) return;
    e.preventDefault();
    if (state === 'running' || state === 'paused') press();
    else if (state === 'over') press();
  });
  window.addEventListener('keydown', e => {
    if (e.code === 'Space' || e.code === 'ArrowUp') {
      e.preventDefault();
      if (!e.repeat) press();                        // holding the key never re-jumps
    } else if (e.code === 'ArrowDown') {
      e.preventDefault();
      if (state === 'running' && !player.grounded) player.fastFall = true;
    } else if (e.code === 'KeyM' && !e.repeat) toggleMute();
    else if (e.code === 'KeyR' && !e.repeat && state !== 'ready') startGame();
  });
  window.addEventListener('keyup', e => { if (e.code === 'Space') e.preventDefault(); });

  function toggleMute() {
    Sound.unlock(); Sound.setMuted(!Sound.muted);
    $('muteBtn').textContent = Sound.muted ? '🔇' : '🔊';
  }
  $('muteBtn').addEventListener('click', e => { toggleMute(); e.currentTarget.blur(); });
  $('playBtn').addEventListener('click', startGame);
  $('retryBtn').addEventListener('click', startGame);
  $('restartBtn').addEventListener('click', startGame);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('resize', resize);
  if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);

  /* ---------- boot ---------- */
  reset(); resize();
  $('muteBtn').textContent = Sound.muted ? '🔇' : '🔊';
  Promise.all([
    Promise.all(C.assets.character.map(load)), load(C.assets.background), load(C.assets.ground)
  ]).then(([chars, bg, ground]) => {
    frames = chars.filter(Boolean); bgImg = bg; groundImg = ground; state = 'ready';
  });
  requestAnimationFrame(frame);

  // Read-only peek used by automated tests.
  window.loveRun = { get: () => ({ state, score, high, speed, player, cards, view }), jump };
})();
