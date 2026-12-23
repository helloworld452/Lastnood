/* Sound: synthesized with Web Audio, or your own files if set in config. */
window.LoveAudio = (function () {
  const files = window.LOVE_RUN_CONFIG.assets.sounds;
  let ctx, master, musicBus, timer = null, step = 0, nextTime = 0, musicEl = null;
  let muted = false;
  try { muted = localStorage.getItem('loveRunMuted') === '1'; } catch (e) {}

  // Must be called from a tap / click / key press (browser autoplay rules).
  function unlock() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!ctx) {
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ctx.destination);
      musicBus = ctx.createGain(); musicBus.gain.value = 0.5; musicBus.connect(master);
    }
    if (ctx.state !== 'running') ctx.resume();
  }

  function tone(freq, at, dur, { type = 'sine', vol = 0.2, to = null, bus = master } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, at);
    if (to) o.frequency.exponentialRampToValueAtTime(to, at + dur);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g); g.connect(bus);
    o.start(at); o.stop(at + dur + 0.02);
  }

  const synth = {
    jump: t => tone(330, t, 0.18, { type: 'triangle', vol: 0.25, to: 760 }),
    pop:  t => { tone(620, t, 0.07, { vol: 0.2, to: 1100 }); tone(1320, t + 0.07, 0.14, { vol: 0.12 }); },
    hit:  t => [392, 330, 262, 196].forEach((f, i) => tone(f, t + i * 0.13, 0.24, { type: 'triangle', vol: 0.28, to: f * 0.92 })),
    point: t => { tone(988, t, 0.09, { vol: 0.15 }); tone(1319, t + 0.09, 0.16, { vol: 0.15 }); }
  };

  function play(name) {
    if (!ctx || muted) return;
    if (files[name]) { new Audio(files[name]).play().catch(() => {}); return; }
    synth[name](ctx.currentTime);
  }

  // A light, bouncy 4-chord loop (C – Am – F – G).
  const MELODY = [659,0,784,0,880,784,659,0, 523,0,659,0,784,0,659,0, 698,0,880,0,1047,880,698,0, 587,0,698,784,880,0,784,0];
  const BASS = [131, 110, 87, 98];
  const BEAT = 0.17;
  function schedule() {
    while (nextTime < ctx.currentTime + 0.25) {
      const i = step % MELODY.length;
      if (MELODY[i]) tone(MELODY[i], nextTime, 0.26, { vol: 0.11, bus: musicBus });
      if (i % 4 === 0) tone(BASS[Math.floor(i / 8)] * (i % 8 ? 1.5 : 1), nextTime, 0.4, { type: 'triangle', vol: 0.18, bus: musicBus });
      nextTime += BEAT; step++;
    }
  }

  function startMusic() {
    stopMusic();
    if (files.music) {
      musicEl = musicEl || new Audio(files.music);
      musicEl.loop = true; musicEl.volume = 0.4; musicEl.muted = muted; musicEl.currentTime = 0;
      musicEl.play().catch(() => {});
      return;
    }
    if (!ctx) return;
    musicBus.gain.cancelScheduledValues(ctx.currentTime);
    musicBus.gain.setValueAtTime(0.5, ctx.currentTime);
    step = 0; nextTime = ctx.currentTime + 0.05;
    schedule(); timer = setInterval(schedule, 60);
  }

  function stopMusic() {
    if (musicEl) musicEl.pause();
    if (timer) { clearInterval(timer); timer = null; }
    if (ctx) musicBus.gain.setValueAtTime(0, ctx.currentTime);   // cuts already-queued notes
  }

  function setMuted(value) {
    muted = value;
    if (master) master.gain.value = muted ? 0 : 1;
    if (musicEl) musicEl.muted = muted;
    try { localStorage.setItem('loveRunMuted', muted ? '1' : '0'); } catch (e) {}
  }

  return { unlock, play, startMusic, stopMusic, setMuted,
    get muted() { return muted; },
    get musicOn() { return !!timer || !!(musicEl && !musicEl.paused); },
    suspend() { if (ctx) ctx.suspend(); if (musicEl) musicEl.pause(); },
    resume() { if (ctx) ctx.resume(); if (musicEl && !musicEl.ended && musicEl.currentTime) musicEl.play().catch(() => {}); } };
})();
