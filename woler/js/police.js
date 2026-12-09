/* WOLER — wanted level, police pursuit AI (flow-field path finding), arrests */
'use strict';
(function () {
  const { U, World, Traffic, Player, PCar } = W;
  const TS = W.TS;
  const T = W.T;

  const Police = (W.Police = { wanted: 0, cops: [], unseenT: 0, seen: false, arrestT: 0, field: null, fieldT: 0, spawnT: 0 });

  const copPassable = (tx, ty) => {
    if (tx < 0 || ty < 0 || tx >= World.MW || ty >= World.MH) return false;
    const t = World.grid[ty][tx];
    return t === T.ROAD || t === T.WALK || t === T.LOT || t === T.PLAZA || t === T.GRASS || t === T.PARK;
  };

  Police.reset = function () {
    Police.wanted = 0; Police.cops = []; Police.unseenT = 0; Police.arrestT = 0; Police.seen = false;
    W.Audio.loop('siren', false);
  };

  // a crime happened. stars: how many stars it is worth. witnesses: whether police patrol nearby sees it
  Police.crime = function (kind, stars) {
    const S = W.S;
    const before = Police.wanted;
    Police.wanted = U.clamp(Math.max(Police.wanted, 0) + stars, 0, 5);
    S.heat = U.clamp(S.heat + stars * 6, 0, 100);
    Police.unseenT = 0;
    if (Police.wanted > before) {
      W.UI.toast(kind === 'ram' ? 'You rammed a police car!' : 'The police are after you!', 'bad');
      W.Audio.sfx('radio');
    }
    if (S.job === 'police') W.Jobs.fire('police', 'An officer committing crimes? You are fired from the police force.');
  };
  // is a patrol car or cop within sight of (x,y)?
  Police.witness = function (x, y, range = 260) {
    if (Traffic.cars.some((c) => c.police && (() => { const p = Traffic.carXY(c); return U.dist(p.x, p.y, x, y) < range; })())) return true;
    return Police.cops.some((c) => U.dist(c.x, c.y, x, y) < range);
  };

  function buildField(sx, sy) {
    const MW = World.MW, MH = World.MH;
    const f = new Int16Array(MW * MH).fill(-1);
    const q = new Int32Array(MW * MH);
    let h = 0, t = 0;
    const start = sy * MW + sx;
    // if the player stands on an impassable tile (door etc), seed neighbours
    const seeds = copPassable(sx, sy) ? [[sx, sy]] : [[sx + 1, sy], [sx - 1, sy], [sx, sy + 1], [sx, sy - 1]].filter(([x, y]) => copPassable(x, y));
    seeds.forEach(([x, y]) => { f[y * MW + x] = 0; q[t++] = y * MW + x; });
    if (!seeds.length) { f[start] = 0; q[t++] = start; }
    while (h < t) {
      const i = q[h++], x = i % MW, y = (i / MW) | 0;
      const d = f[i] + 1;
      if (x > 0 && f[i - 1] < 0 && copPassable(x - 1, y)) { f[i - 1] = d; q[t++] = i - 1; }
      if (x < MW - 1 && f[i + 1] < 0 && copPassable(x + 1, y)) { f[i + 1] = d; q[t++] = i + 1; }
      if (y > 0 && f[i - MW] < 0 && copPassable(x, y - 1)) { f[i - MW] = d; q[t++] = i - MW; }
      if (y < MH - 1 && f[i + MW] < 0 && copPassable(x, y + 1)) { f[i + MW] = d; q[t++] = i + MW; }
    }
    return f;
  }

  function spawnCop() {
    // spawn on a road tile 14-22 tiles away, preferably off-screen
    const view = W.Camera.view();
    for (let k = 0; k < 80; k++) {
      const tx = U.randi(0, World.MW - 1), ty = U.randi(0, World.MH - 1);
      if (World.tile(tx, ty) !== T.ROAD) continue;
      const x = tx * TS + 16, y = ty * TS + 16;
      const d = U.dist(x, y, Player.x, Player.y);
      const onScreen = x > view.x && x < view.x + view.w && y > view.y && y < view.y + view.h;
      if (d > 14 * TS && d < 24 * TS && !onScreen) {
        Police.cops.push({ x, y, angle: 0, spd: 0, stuckT: 0, kind: 'police', len: 46, wid: 22 });
        return true;
      }
    }
    return false;
  }

  Police.update = function (dt) {
    const S = W.S;
    const target = Player.inCar && S.car ? { x: S.car.x, y: S.car.y } : { x: Player.x, y: Player.y };
    const want = Police.wanted;
    W.Audio.loop('siren', want > 0 && Police.cops.length > 0);
    // spawn / despawn
    const desired = want <= 0 ? 0 : Math.min(5, want + (want >= 3 ? 1 : 0));
    Police.spawnT -= dt;
    if (Police.cops.length < desired && Police.spawnT <= 0) { spawnCop(); Police.spawnT = 2.5; }
    if (want <= 0) {
      Police.cops = Police.cops.filter((c) => U.dist(c.x, c.y, target.x, target.y) < 18 * TS && (c.leaveT = (c.leaveT || 0) + dt) < 6);
    }
    if (!Police.cops.length && want <= 0) { Police.arrestT = 0; return; }

    // path field towards player
    Police.fieldT -= dt;
    if (Police.fieldT <= 0 || !Police.field) {
      Police.field = buildField(U.clamp(Math.floor(target.x / TS), 0, World.MW - 1), U.clamp(Math.floor(target.y / TS), 0, World.MH - 1));
      Police.fieldT = 0.35;
    }
    const f = Police.field, MW = World.MW;
    const spdMax = 150 + want * 14;
    Police.seen = false;
    let nearest = 1e9;
    Police.cops.forEach((c) => {
      const d = U.dist(c.x, c.y, target.x, target.y);
      nearest = Math.min(nearest, d);
      if (d < 9 * TS) Police.seen = true;
      let gx, gy;
      if (want <= 0) {
        // drive away
        gx = c.x + Math.cos(c.angle) * 100; gy = c.y + Math.sin(c.angle) * 100;
      } else if (d < 2.2 * TS) {
        gx = target.x; gy = target.y;
      } else {
        const tx = Math.floor(c.x / TS), ty = Math.floor(c.y / TS);
        let best = f[ty * MW + tx] >= 0 ? f[ty * MW + tx] : 9999, bx = tx, by = ty;
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
          const nx = tx + dx, ny = ty + dy;
          if (nx < 0 || ny < 0 || nx >= MW || ny >= World.MH) return;
          const v = f[ny * MW + nx];
          if (v >= 0 && v < best) { best = v; bx = nx; by = ny; }
        });
        gx = bx * TS + 16; gy = by * TS + 16;
        if (bx === tx && by === ty) { gx = target.x; gy = target.y; }
      }
      const ang = Math.atan2(gy - c.y, gx - c.x);
      c.angle += U.angDiff(c.angle, ang) * Math.min(1, dt * 7);
      const onGrass = (() => { const t = World.tile(Math.floor(c.x / TS), Math.floor(c.y / TS)); return t === T.GRASS || t === T.PARK; })();
      const slowFactor = Math.abs(U.angDiff(c.angle, ang)) > 0.8 ? 0.45 : 1;
      const tgtSpd = (d < 40 && !Player.inCar ? 40 : spdMax) * (onGrass ? 0.6 : 1) * slowFactor;
      c.spd = U.lerp(c.spd, tgtSpd, Math.min(1, dt * 2));
      const nx = c.x + Math.cos(c.angle) * c.spd * dt, ny = c.y + Math.sin(c.angle) * c.spd * dt;
      if (copPassable(Math.floor(nx / TS), Math.floor(ny / TS))) { c.x = nx; c.y = ny; c.stuckT = 0; }
      else { c.stuckT += dt; c.x += Math.cos(ang) * 30 * dt; c.y += Math.sin(ang) * 30 * dt; if (c.stuckT > 3) { c.x = Math.floor(c.x / TS) * TS + 16; c.y = Math.floor(c.y / TS) * TS + 16; } }
      // ram the player's car
      if (Player.inCar && S.car && d < 34) {
        PCar.spd *= 0.92;
      }
      // push AI traffic out of the way (they pull over)
      Traffic.cars.forEach((t) => { const p = Traffic.carXY(t); if (U.dist(p.x, p.y, c.x, c.y) < 90) t.stopT = Math.max(t.stopT, 0.6); });
    });
    // escape / lose the cops
    if (want > 0) {
      if (!Police.seen) {
        Police.unseenT += dt;
        if (Police.unseenT > 9) {
          Police.wanted--; Police.unseenT = 0;
          W.UI.toast(Police.wanted > 0 ? 'Losing them… wanted level dropped.' : 'You lost the police.', Police.wanted > 0 ? 'info' : 'good');
        }
      } else Police.unseenT = Math.max(0, Police.unseenT - dt * 2);
    }
    // arrest
    if (want > 0) {
      let close;
      if (Player.inCar) close = nearest < 46 && Math.abs(PCar.spd) < 35;
      else close = nearest < 30;
      if (close) Police.arrestT += dt; else Police.arrestT = Math.max(0, Police.arrestT - dt);
      if (Police.arrestT > (Player.inCar ? 1.6 : 0.7)) { Police.arrestT = 0; W.Game.arrest(); }
    }
  };

  Police.draw = function (ctx, view) {
    Police.cops.forEach((c) => {
      if (c.x < view.x - 60 || c.x > view.x + view.w + 60 || c.y < view.y - 60 || c.y > view.y + view.h + 60) return;
      W.drawCar(ctx, c.x, c.y, c.angle, { len: 46, wid: 22, color: '#f8fafc', kind: 'police', siren: Police.wanted > 0 });
    });
  };
})();
