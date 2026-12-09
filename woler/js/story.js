/* WOLER — title screen, intro story, finale and game-over cinematics (all drawn in code) */
'use strict';
(function () {
  const { U } = W;
  const Story = (W.Story = {});

  /* ---------------- painted backdrops */
  const rngS = U.seeded(7);
  const SKY = Array.from({ length: 40 }, (_, i) => ({ x: i / 40 + rngS() * 0.02, w: 0.02 + rngS() * 0.035, h: 0.18 + rngS() * 0.45, win: rngS() }));
  const STARS = Array.from({ length: 120 }, () => ({ x: rngS(), y: rngS() * 0.6, s: rngS() }));
  const RAIN = Array.from({ length: 220 }, () => ({ x: rngS(), y: rngS(), l: 0.02 + rngS() * 0.03 }));

  function skyline(c, w, h, t, mode) {
    // mode: 'night' | 'dawn' | 'dusk'
    const g = c.createLinearGradient(0, 0, 0, h);
    if (mode === 'dawn') { g.addColorStop(0, '#1e3a8a'); g.addColorStop(0.45, '#f97316'); g.addColorStop(0.75, '#fde68a'); g.addColorStop(1, '#fef3c7'); }
    else if (mode === 'dusk') { g.addColorStop(0, '#0b1026'); g.addColorStop(0.6, '#5b2163'); g.addColorStop(1, '#f97316'); }
    else { g.addColorStop(0, '#04060f'); g.addColorStop(0.7, '#111a3a'); g.addColorStop(1, '#2a1f3f'); }
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    if (mode !== 'dawn') STARS.forEach((s) => { c.fillStyle = `rgba(255,255,255,${0.3 + 0.5 * Math.abs(Math.sin(t * 0.8 + s.s * 20))})`; c.fillRect(s.x * w, s.y * h, 1.5, 1.5); });
    // moon / sun
    if (mode === 'dawn') { c.fillStyle = 'rgba(253,230,138,0.9)'; c.beginPath(); c.arc(w * 0.7, h * 0.66, h * 0.1, 0, 7); c.fill(); c.fillStyle = 'rgba(253,230,138,0.2)'; c.beginPath(); c.arc(w * 0.7, h * 0.66, h * 0.22, 0, 7); c.fill(); }
    else { c.fillStyle = '#f1f5f9'; c.beginPath(); c.arc(w * 0.82, h * 0.18, h * 0.06, 0, 7); c.fill(); c.fillStyle = 'rgba(241,245,249,0.08)'; c.beginPath(); c.arc(w * 0.82, h * 0.18, h * 0.14, 0, 7); c.fill(); }
    // far skyline
    c.fillStyle = mode === 'dawn' ? '#7c4a6b' : '#141a33';
    SKY.forEach((b, i) => c.fillRect((b.x - 0.01) * w, h * (1 - b.h * 0.7) - h * 0.1, b.w * w * 1.3, h));
    // near skyline with windows
    SKY.forEach((b, i) => {
      const x = b.x * w, bw = b.w * w, top = h * (1 - b.h);
      c.fillStyle = mode === 'dawn' ? '#3b2341' : '#0a0d1c'; c.fillRect(x, top, bw, h);
      for (let wy = top + 8; wy < h - 6; wy += 12) for (let wx = x + 4; wx < x + bw - 5; wx += 9) {
        const lit = Math.sin(wx * 13.1 + wy * 7.7 + b.win * 50) > 0.35 + (mode === 'dawn' ? 0.4 : 0);
        if (lit) { c.fillStyle = (wx + wy) % 3 ? 'rgba(253,224,130,0.85)' : 'rgba(180,220,255,0.7)'; c.fillRect(wx, wy, 4, 6); }
      }
    });
    // casino neon tower
    const cx = w * 0.46;
    c.fillStyle = mode === 'dawn' ? '#4a2a4f' : '#120a1e'; c.fillRect(cx, h * 0.38, w * 0.07, h);
    const neon = mode === 'dawn' ? 0.3 : 0.6 + Math.sin(t * 6) * 0.35;
    c.fillStyle = `rgba(250,204,21,${neon})`; c.font = `bold ${Math.round(h * 0.03)}px Georgia`; c.textAlign = 'center';
    c.fillText('CASINO', cx + w * 0.035, h * 0.42);
    // canal reflection
    c.fillStyle = mode === 'dawn' ? 'rgba(30,58,138,0.5)' : 'rgba(10,20,50,0.85)'; c.fillRect(0, h * 0.9, w, h * 0.1);
    for (let i = 0; i < 30; i++) { c.fillStyle = 'rgba(253,224,130,0.18)'; c.fillRect(((i * 97 + t * 20) % w), h * 0.92 + (i % 5) * 4, 20 + (i % 3) * 10, 1.5); }
  }
  function rain(c, w, h, t, a = 0.35) {
    c.strokeStyle = `rgba(174,194,224,${a})`; c.lineWidth = 1;
    RAIN.forEach((r) => { const y = ((r.y + t * 1.2) % 1) * h, x = ((r.x + t * 0.05) % 1) * w; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 3, y + r.l * h); c.stroke(); });
  }
  function silhouette(c, x, y, s, col = '#000', hat) {
    c.fillStyle = col;
    c.beginPath(); c.arc(x, y - s * 0.82, s * 0.085, 0, 7); c.fill();
    c.beginPath(); c.moveTo(x - s * 0.2, y - s * 0.7); c.lineTo(x + s * 0.2, y - s * 0.7); c.lineTo(x + s * 0.24, y - s * 0.25); c.lineTo(x + s * 0.12, y); c.lineTo(x - s * 0.12, y); c.lineTo(x - s * 0.24, y - s * 0.25); c.closePath(); c.fill();
    if (hat) { c.fillRect(x - s * 0.15, y - s * 0.9, s * 0.3, s * 0.035); c.fillRect(x - s * 0.085, y - s * 0.99, s * 0.17, s * 0.095); }
  }
  function room(c, w, h, t) {
    c.fillStyle = '#17131c'; c.fillRect(0, 0, w, h);
    // window with city
    c.save(); c.beginPath(); c.rect(w * 0.55, h * 0.12, w * 0.35, h * 0.45); c.clip(); skyline(c, w, h, t, 'night'); rain(c, w, h, t, 0.4); c.restore();
    c.strokeStyle = '#3b2f2a'; c.lineWidth = 10; c.strokeRect(w * 0.55, h * 0.12, w * 0.35, h * 0.45);
    c.beginPath(); c.moveTo(w * 0.725, h * 0.12); c.lineTo(w * 0.725, h * 0.57); c.stroke();
    // bed
    c.fillStyle = '#2b2233'; c.fillRect(w * 0.08, h * 0.62, w * 0.4, h * 0.18);
    c.fillStyle = '#3b3550'; c.fillRect(w * 0.08, h * 0.58, w * 0.4, h * 0.06);
    // phone glowing on nightstand
    c.fillStyle = '#3b2a1f'; c.fillRect(w * 0.5, h * 0.66, w * 0.08, h * 0.14);
    const ring = Math.sin(t * 25) > 0 ? 2 : -2;
    c.save(); c.translate(w * 0.54 + ring, h * 0.645);
    c.fillStyle = 'rgba(96,165,250,0.35)'; c.beginPath(); c.arc(0, 0, 40 + Math.sin(t * 8) * 6, 0, 7); c.fill();
    c.fillStyle = '#111'; U.roundRect(c, -14, -8, 28, 14, 3); c.fill(); c.fillStyle = '#60a5fa'; c.fillRect(-11, -6, 22, 10);
    c.restore();
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, 0, w, h);
  }
  function warehouse(c, w, h, t) {
    c.fillStyle = '#0b0b0f'; c.fillRect(0, 0, w, h);
    const sw = Math.sin(t * 1.3) * 0.02;
    const lx = w * (0.5 + sw);
    const g = c.createRadialGradient(lx, h * 0.15, 10, lx, h * 0.7, h * 0.65);
    g.addColorStop(0, 'rgba(255,236,170,0.5)'); g.addColorStop(1, 'rgba(255,236,170,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(lx - 20, h * 0.12); c.lineTo(lx + 20, h * 0.12); c.lineTo(lx + w * 0.3, h); c.lineTo(lx - w * 0.3, h); c.closePath(); c.fill();
    c.strokeStyle = '#444'; c.beginPath(); c.moveTo(lx, 0); c.lineTo(lx, h * 0.12); c.stroke();
    c.fillStyle = '#555'; c.beginPath(); c.moveTo(lx - 25, h * 0.14); c.lineTo(lx + 25, h * 0.14); c.lineTo(lx + 12, h * 0.1); c.lineTo(lx - 12, h * 0.1); c.fill();
    // crates
    c.fillStyle = '#2a1f14'; c.fillRect(w * 0.05, h * 0.62, w * 0.14, h * 0.3); c.fillRect(w * 0.82, h * 0.55, w * 0.15, h * 0.37); c.fillRect(w * 0.13, h * 0.47, w * 0.09, h * 0.15);
    // chair + Sam
    c.fillStyle = '#1f1a17'; c.fillRect(w * 0.47, h * 0.78, w * 0.06, h * 0.14);
    silhouette(c, w * 0.5, h * 0.86, h * 0.33, '#1d1d24');
    // Kraaij brothers
    silhouette(c, w * 0.3, h * 0.92, h * 0.55, '#000', true);
    silhouette(c, w * 0.7, h * 0.92, h * 0.55, '#000', true);
    // cigar glow
    c.fillStyle = `rgba(255,90,30,${0.6 + Math.sin(t * 3) * 0.4})`; c.beginPath(); c.arc(w * 0.3 + h * 0.055, h * 0.92 - h * 0.44, 3, 0, 7); c.fill();
  }
  function choices(c, w, h, t) {
    skyline(c, w, h, t, 'dusk');
    c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(0, 0, w, h);
    const items = [['💼', 'WORK', 'Honest jobs. 09:00–17:00.\nSlow but safe.', '#22c55e'], ['🎰', 'GAMBLE', 'The Grand Lion Casino.\nFortune favours the bold.', '#facc15'], ['🦹', 'STEAL', 'Pickpockets & night heists.\nDon\'t get caught.', '#ef4444']];
    items.forEach(([e, title, sub, col], i) => {
      const cw = Math.min(260, w * 0.27), x = w / 2 + (i - 1) * (cw + 24) - cw / 2, y = h * 0.22 + Math.sin(t * 2 + i) * 4;
      c.fillStyle = 'rgba(15,15,25,0.85)'; U.roundRect(c, x, y, cw, h * 0.38, 14); c.fill();
      c.strokeStyle = col; c.lineWidth = 2; c.stroke();
      c.font = `${Math.round(h * 0.08)}px serif`; c.textAlign = 'center'; c.fillText(e, x + cw / 2, y + h * 0.12);
      c.fillStyle = col; c.font = `bold ${Math.round(h * 0.035)}px "Segoe UI", Arial`; c.fillText(title, x + cw / 2, y + h * 0.19);
      c.fillStyle = '#cbd5e1'; c.font = `${Math.round(h * 0.02)}px "Segoe UI", Arial`;
      sub.split('\n').forEach((l, k) => c.fillText(l, x + cw / 2, y + h * 0.25 + k * h * 0.032));
    });
  }
  function door(c, w, h, t) {
    c.fillStyle = '#0a0a0c'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#2a1d14'; c.fillRect(w * 0.35, h * 0.1, w * 0.3, h * 0.85);
    c.fillStyle = 'rgba(255,220,150,0.25)'; c.fillRect(w * 0.35, h * 0.93, w * 0.3, h * 0.07);
    for (let i = 0; i < 2; i++) { c.fillStyle = 'rgba(0,0,0,0.9)'; c.fillRect(w * (0.42 + i * 0.1), h * 0.94, w * 0.04, h * 0.06); }
    if (Math.sin(t * 9) > 0.6) { c.fillStyle = 'rgba(255,255,255,0.05)'; c.fillRect(0, 0, w, h); }
  }

  /* ---------------- cinematic player */
  Story.play = function (scenes, onDone) {
    const root = document.getElementById('cinema');
    root.innerHTML = '<canvas></canvas><div class="cine-text"></div><div class="cine-hint">Click / Space to continue · <button class="skip">Skip ⏭</button></div>';
    root.style.display = 'block';
    const cv = root.querySelector('canvas'), c = cv.getContext('2d'), tx = root.querySelector('.cine-text');
    let i = -1, shown = 0, full = '', t0 = performance.now(), raf, done = false;
    const resize = () => { cv.width = innerWidth; cv.height = innerHeight; };
    resize(); window.addEventListener('resize', resize);
    const next = () => {
      if (shown < full.length) { shown = full.length; return; }
      i++;
      if (i >= scenes.length) return finish();
      full = scenes[i].text; shown = 0; t0 = performance.now();
      W.Audio.sfx('click');
    };
    const finish = () => {
      if (done) return; done = true;
      cancelAnimationFrame(raf); window.removeEventListener('resize', resize); window.removeEventListener('keydown', key);
      root.style.display = 'none'; root.innerHTML = '';
      onDone && onDone();
    };
    const key = (e) => { if (['Space', 'Enter'].includes(e.code)) { e.preventDefault(); next(); } if (e.code === 'Escape') finish(); };
    window.addEventListener('keydown', key);
    cv.onclick = next; tx.onclick = next;
    root.querySelector('.skip').onclick = (e) => { e.stopPropagation(); finish(); };
    const loop = (now) => {
      const sc = scenes[Math.max(0, i)];
      const t = (now - t0) / 1000;
      c.save(); sc.draw(c, cv.width, cv.height, now / 1000); c.restore();
      // letterbox + fade-in
      c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, cv.height * 0.07); c.fillRect(0, cv.height * 0.93, cv.width, cv.height * 0.07);
      if (t < 0.6) { c.fillStyle = `rgba(0,0,0,${1 - t / 0.6})`; c.fillRect(0, 0, cv.width, cv.height); }
      if (shown < full.length) { shown = Math.min(full.length, shown + 1.4); if (Math.floor(shown) % 3 === 0) W.Audio.sfx('tick'); }
      tx.innerHTML = full.slice(0, Math.floor(shown)).replace(/\n/g, '<br>');
      raf = requestAnimationFrame(loop);
    };
    next();
    raf = requestAnimationFrame(loop);
  };

  Story.intro = function (onDone) {
    const S = W.S;
    Story.play([
      { draw: (c, w, h, t) => { skyline(c, w, h, t, 'night'); rain(c, w, h, t); }, text: 'Woler.\nA city of canals, neon and narrow streets.\nA city that never forgets a debt.' },
      { draw: room, text: '03:12 AM. Your phone rings.\nIt\'s your little brother, Sam. He can barely speak.' },
      { draw: warehouse, text: 'Sam borrowed money from the Kraaij brothers to start a business.\nThe business failed. Now he owes them €11,300.' },
      { draw: warehouse, text: '“Five weeks,” says the older brother.\n“Every Sunday at midnight, we come to collect.\nMiss one payment… and Sam pays the price.”' },
      { draw: (c, w, h, t) => { skyline(c, w, h, t, 'dusk'); rain(c, w, h, t, 0.2); }, text: `You have ${U.money(S.cash)}, a small apartment and an empty fridge.\nWeek 1: ${U.money(W.QUOTAS[0])}. Week 2: ${U.money(W.QUOTAS[1])}. Then ${U.money(W.QUOTAS[2])}, ${U.money(W.QUOTAS[3])} and ${U.money(W.QUOTAS[4])}.` },
      { draw: choices, text: 'How you get the money is up to you.\nWork. Gamble. Steal.\nOr all three.' },
      { draw: (c, w, h, t) => { skyline(c, w, h, t, 'dawn'); }, text: 'Monday, 08:00.\nThe clock is ticking.' },
    ], onDone);
  };

  Story.finale = function () {
    const S = W.S, st = S.stats;
    const crime = st.stolen, casino = st.wonCasino - st.lostCasino, work = st.earnedJobs;
    let path, epilogue;
    if (work >= crime && work >= casino) { path = 'The Honest Way'; epilogue = 'You did it with your own two hands — long shifts, sore feet and a clean conscience.\nYour boss offers you a permanent contract.'; }
    else if (casino >= crime) { path = 'The Gambler'; epilogue = 'Lady Luck smiled on you. The Grand Lion now knows you by name…\n…and so do its security cameras.'; }
    else { path = 'The Shadow'; epilogue = 'Masks, safes and getaway cars. You paid the Kraaij brothers with their own kind of money.\nSomewhere at the Politiebureau, a detective pins your photo to a board.'; }
    W.Audio.stopAll();
    Story.play([
      { draw: (c, w, h, t) => skyline(c, w, h, t, 'night'), text: `Sunday, 23:58.\nThe last envelope. ${U.money(S.lastPaid || 4500)}. Every cent counted.` },
      { draw: warehouse, text: 'The older Kraaij brother counts it twice.\nThen he nods. “We’re done. Take him.”' },
      { draw: (c, w, h, t) => { skyline(c, w, h, t, 'dawn'); silhouette(c, w * 0.45, h * 0.95, h * 0.35, '#1a1020'); silhouette(c, w * 0.53, h * 0.95, h * 0.3, '#1a1020'); }, text: `You walk out into the dawn with Sam.\nFive weeks. ${U.money(S.totalPaid || 11300)} paid. Free.` },
      { draw: (c, w, h, t) => skyline(c, w, h, t, 'dawn'), text: `ENDING: ${path}\n${epilogue}` },
    ], () => W.Game.showEnd(true, path));
  };

  Story.gameOver = function (reason) {
    W.Audio.stopAll();
    Story.play([
      { draw: door, text: 'Sunday, midnight.\nThree slow knocks on your door.' },
      { draw: warehouse, text: reason || `You were short. The Kraaij brothers don't accept excuses.\nSam pays the price — and you'll never forgive yourself.` },
    ], () => W.Game.showEnd(false));
  };

  /* ---------------- title screen background */
  Story.titleLoop = function () {
    const cv = document.getElementById('title-bg');
    if (!cv) return;
    const c = cv.getContext('2d');
    const loop = () => {
      if (document.getElementById('title').style.display === 'none') { Story._titleRaf = null; return; }
      if (cv.width !== innerWidth || cv.height !== innerHeight) { cv.width = innerWidth; cv.height = innerHeight; }
      const t = performance.now() / 1000;
      skyline(c, cv.width, cv.height, t, 'night'); rain(c, cv.width, cv.height, t, 0.25);
      Story._titleRaf = requestAnimationFrame(loop);
    };
    if (!Story._titleRaf) loop();
  };
})();
