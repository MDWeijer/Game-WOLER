/* WOLER — player on foot, player's car, camera */
'use strict';
(function () {
  const { U, Input, World, Traffic, Peds } = W;
  const TS = W.TS;

  const Player = (W.Player = {
    x: 0, y: 0, angle: 0, phase: 0, moving: false, r: 8,
    stamina: 100, inCar: false, stepT: 0, boostUntil: -1,
  });

  // circle vs solid test using a scene's solid(tx,ty) function
  function blocked(scene, x, y, r) {
    const pts = [[x - r, y - r], [x + r, y - r], [x - r, y + r], [x + r, y + r], [x, y - r], [x, y + r], [x - r, y], [x + r, y]];
    for (const [px, py] of pts) if (scene.solidPx(px, py)) return true;
    if (scene.rects) for (const o of scene.rects()) if (x + r > o.x && x - r < o.x + o.w && y + r > o.y && y - r < o.y + o.h) return true;
    return false;
  }
  W.blocked = blocked;

  Player.update = function (dt, scene) {
    if (Player.inCar) return;
    let ix = 0, iy = 0;
    if (Input.isDown('KeyW', 'ArrowUp')) iy -= 1;
    if (Input.isDown('KeyS', 'ArrowDown')) iy += 1;
    if (Input.isDown('KeyA', 'ArrowLeft')) ix -= 1;
    if (Input.isDown('KeyD', 'ArrowRight')) ix += 1;
    if (W.Touch) { ix += W.Touch.x; iy += W.Touch.y; }
    const len = Math.hypot(ix, iy);
    Player.moving = len > 0.1;
    const boosted = W.S.day * 1440 + W.S.minutes < Player.boostUntil;
    let spd = 82;
    const wantRun = Input.isDown('ShiftLeft', 'ShiftRight') || (W.Touch && W.Touch.run);
    if (wantRun && Player.moving && Player.stamina > 1) {
      spd = 140; Player.stamina = Math.max(0, Player.stamina - dt * (boosted ? 9 : 18));
    } else Player.stamina = Math.min(100, Player.stamina + dt * (boosted ? 22 : 12));
    if (W.S.loot > 0) spd *= 0.85;
    if (Player.moving) {
      ix /= Math.max(1, len); iy /= Math.max(1, len);
      const nx = Player.x + ix * spd * dt, ny = Player.y + iy * spd * dt;
      if (!blocked(scene, nx, Player.y, Player.r)) Player.x = nx;
      if (!blocked(scene, Player.x, ny, Player.r)) Player.y = ny;
      Player.angle = Math.atan2(iy, ix);
      Player.phase += dt * spd * 0.2;
      Player.stepT -= dt;
      if (Player.stepT <= 0) { Player.stepT = spd > 100 ? 0.25 : 0.38; W.Audio.sfx('step'); }
    }
  };

  // push out of AI cars / detect being hit (city only)
  Player.trafficCheck = function () {
    if (Player.inCar) return null;
    for (const c of Traffic.cars) {
      const r = Traffic.rect(c);
      const cx = U.clamp(Player.x, r.x, r.x + r.w), cy = U.clamp(Player.y, r.y, r.y + r.h);
      const d = Math.hypot(Player.x - cx, Player.y - cy);
      if (d < Player.r) {
        if (c.spd > 45) return c;
        // slow contact: push the player out
        const dx = Player.x - r.cx, dy = Player.y - r.cy;
        const L = Math.hypot(dx, dy) || 1;
        const sc = W.Scenes.city;
        const nx = Player.x + (dx / L) * 2.5, ny = Player.y + (dy / L) * 2.5;
        if (!blocked(sc, nx, ny, Player.r)) { Player.x = nx; Player.y = ny; }
      }
    }
    // peds: soft push
    Peds.list.forEach((p) => {
      if (!Peds.active(p)) return;
      const d = U.dist(p.x, p.y, Player.x, Player.y);
      if (d < 14 && d > 0.01) {
        const nx = Player.x + ((Player.x - p.x) / d) * 1.2, ny = Player.y + ((Player.y - p.y) / d) * 1.2;
        if (!blocked(W.Scenes.city, nx, ny, Player.r)) { Player.x = nx; Player.y = ny; }
      }
    });
    return null;
  };

  Player.look = function () {
    const S = W.S;
    const duty = S.job === 'police' && S.policeDuty;
    return {
      phase: Player.phase, moving: Player.moving,
      skin: '#d9a77e', hair: '#2a1a0e',
      shirt: duty ? '#1e3a8a' : W.Heist && W.Heist.active ? '#1c1c1c' : '#5b3a29',
      pants: duty ? '#111827' : '#1f2937',
      cap: duty ? '#111827' : null, uniform: duty,
      mask: !!(W.Heist && W.Heist.active && S.inv.mask),
      bag: S.loot > 0, parcel: W.Jobs && W.Jobs.carryingParcel && W.Jobs.carryingParcel(),
    };
  };
  Player.draw = function (ctx) {
    if (Player.inCar) return;
    W.drawPerson(ctx, Player.x, Player.y, Player.angle, Player.look());
  };

  /* ------------------------------------------------ the player's car */
  const PCar = (W.PCar = { spd: 0, steer: 0, crashT: 0 });
  PCar.model = () => W.S.car && W.CARS.find((m) => m.id === W.S.car.id);
  PCar.corners = function (x, y, a, m) {
    const hl = m.len / 2, hw = m.wid / 2, c = Math.cos(a), s = Math.sin(a);
    return [[hl, hw], [hl, -hw], [-hl, hw], [-hl, -hw], [hl, 0], [-hl, 0], [0, hw], [0, -hw]].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]);
  };
  PCar.circles = function (x, y, a, m) {
    const c = Math.cos(a), s = Math.sin(a), o = m.len / 2 - m.wid / 2;
    return [[x + c * o, y + s * o], [x, y], [x - c * o, y - s * o]].map(([px, py]) => ({ x: px, y: py, r: m.wid / 2 }));
  };
  function carBlocked(x, y, a, m) {
    for (const [px, py] of PCar.corners(x, y, a, m)) {
      if (px < 2 || py < 2 || px > World.MW * TS - 2 || py > World.MH * TS - 2) return true;
      if (!World.drivable(Math.floor(px / TS), Math.floor(py / TS))) return true;
    }
    for (const o of World.obstacles) {
      if (U.dist(o.x, o.y, x, y) < (o.len + m.len) / 2 - 6) {
        // finer: circle tests
        const oc = PCar.circles(o.x, o.y, o.angle, o), pc = PCar.circles(x, y, a, m);
        for (const p of pc) for (const q of oc) if (U.dist(p.x, p.y, q.x, q.y) < p.r + q.r - 3) return true;
      }
    }
    return false;
  }
  PCar.update = function (dt) {
    const car = W.S.car, m = PCar.model();
    if (!car || !m || !Player.inCar) return;
    let thr = 0, st = 0;
    if (Input.isDown('KeyW', 'ArrowUp')) thr += 1;
    if (Input.isDown('KeyS', 'ArrowDown')) thr -= 1;
    if (Input.isDown('KeyA', 'ArrowLeft')) st -= 1;
    if (Input.isDown('KeyD', 'ArrowRight')) st += 1;
    if (W.Touch) { thr -= W.Touch.y; st += W.Touch.x; }
    thr = U.clamp(thr, -1, 1); st = U.clamp(st, -1, 1);
    const dmg = 1 - 0.35 * (1 - car.health / m.health);
    const max = m.maxSpd * dmg;
    if (thr > 0) PCar.spd += (PCar.spd < 0 ? 420 : m.accel * (1 - Math.max(0, PCar.spd) / (max * 1.05))) * dt;
    else if (thr < 0) PCar.spd -= (PCar.spd > 0 ? 420 : 120) * dt;
    else PCar.spd -= Math.sign(PCar.spd) * Math.min(Math.abs(PCar.spd), 90 * dt);
    if (Input.isDown('Space')) PCar.spd -= Math.sign(PCar.spd) * Math.min(Math.abs(PCar.spd), 600 * dt);
    PCar.spd = U.clamp(PCar.spd, -70, max);
    PCar.steer = U.lerp(PCar.steer, st, Math.min(1, dt * 10));
    const turnRate = 2.7 * U.clamp(Math.abs(PCar.spd) / 90, 0, 1) * (1 - 0.35 * Math.min(1, Math.abs(PCar.spd) / 320));
    const na = car.angle + PCar.steer * turnRate * Math.sign(PCar.spd) * dt;
    const nx = car.x + Math.cos(na) * PCar.spd * dt, ny = car.y + Math.sin(na) * PCar.spd * dt;
    if (!carBlocked(nx, ny, na, m)) { car.x = nx; car.y = ny; car.angle = na; }
    else if (!carBlocked(nx, car.y, car.angle, m)) { car.x = nx; PCar.spd *= 0.9; }
    else if (!carBlocked(car.x, ny, car.angle, m)) { car.y = ny; PCar.spd *= 0.9; }
    else {
      if (Math.abs(PCar.spd) > 90) PCar.crash(Math.abs(PCar.spd) / 12);
      PCar.spd = -PCar.spd * 0.25;
    }
    // AI car collisions
    const myC = PCar.circles(car.x, car.y, car.angle, m);
    for (const c of Traffic.cars) {
      const r = Traffic.rect(c);
      for (const p of myC) {
        const cx = U.clamp(p.x, r.x, r.x + r.w), cy = U.clamp(p.y, r.y, r.y + r.h);
        if (Math.hypot(p.x - cx, p.y - cy) < p.r - 1) {
          const rel = Math.abs(PCar.spd - (c.spd || 0) * 0.3);
          if (rel > 40) { PCar.crash(rel / 14); c.damage = Math.min(1, c.damage + rel / 400); if (c.police) W.Police.crime('ram', 1); }
          c.stopT = 2; c.honkT = 0;
          // separate
          const dx = car.x - r.cx, dy = car.y - r.cy, L = Math.hypot(dx, dy) || 1;
          const sx = car.x + (dx / L) * 4, sy = car.y + (dy / L) * 4;
          if (!carBlocked(sx, sy, car.angle, m)) { car.x = sx; car.y = sy; }
          PCar.spd *= -0.3;
          break;
        }
      }
    }
    // pedestrians jump out of the way
    Peds.list.forEach((pd) => {
      if (!Peds.active(pd)) return;
      for (const p of myC) {
        if (U.dist(p.x, p.y, pd.x, pd.y) < p.r + 8) {
          if (Math.abs(PCar.spd) > 30) { PCar.spd *= 0.4; pd.alertT = 2; }
          const dx = pd.x - p.x, dy = pd.y - p.y, L = Math.hypot(dx, dy) || 1;
          pd.x += (dx / L) * 10; pd.y += (dy / L) * 10;
          pd.wait = 0.8;
        }
      }
    });
    Player.x = car.x; Player.y = car.y;
    W.Audio.engineRpm(Math.abs(PCar.spd) / m.maxSpd);
    if (PCar.crashT > 0) PCar.crashT -= dt;
  };
  PCar.crash = function (dmg) {
    if (PCar.crashT > 0) return;
    PCar.crashT = 0.5;
    W.Audio.sfx('crash');
    W.Camera.shake = Math.min(12, dmg);
    const car = W.S.car;
    car.health = Math.max(0, car.health - dmg);
    if (car.health <= 0) {
      W.UI.toast('Your car is wrecked! Smoke everywhere… it will not start again.', 'bad');
      PCar.exit(true);
      W.S.car = null;
    }
  };
  PCar.enter = function () {
    Player.inCar = true; PCar.spd = 0; PCar.steer = 0;
    W.Audio.sfx('door'); W.Audio.loop('engine', true);
  };
  PCar.exit = function (wreck) {
    const car = W.S.car; if (!car) { Player.inCar = false; return; }
    const m = PCar.model();
    Player.inCar = false; W.Audio.loop('engine', false); W.Audio.sfx('door');
    // find a free spot next to the car
    const sc = W.Scenes.city;
    for (const side of [-1, 1]) for (const extra of [0, 8, 16, 24]) {
      const a = car.angle + (Math.PI / 2) * side;
      const px = car.x + Math.cos(a) * (m.wid / 2 + 12 + extra), py = car.y + Math.sin(a) * (m.wid / 2 + 12 + extra);
      if (!blocked(sc, px, py, Player.r)) { Player.x = px; Player.y = py; return; }
    }
    Player.x = car.x; Player.y = car.y + m.wid;
  };
  PCar.draw = function (ctx) {
    const car = W.S.car, m = PCar.model();
    if (!car || !m || W.Game.sceneId !== 'city') return;
    W.drawCar(ctx, car.x, car.y, car.angle, { len: m.len, wid: m.wid, color: m.color, kind: 'sedan', braking: Player.inCar && (Input.isDown('KeyS', 'ArrowDown', 'Space')), damage: 1 - car.health / m.health });
    if (!Player.inCar && U.dist(car.x, car.y, Player.x, Player.y) < 60) {
      ctx.strokeStyle = 'rgba(250,204,21,0.8)'; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(car.x, car.y, m.len / 2 + 6, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    }
  };

  /* ------------------------------------------------ camera */
  const Camera = (W.Camera = { x: 0, y: 0, zoom: 1.6, shake: 0, w: 800, h: 600 });
  Camera.follow = function (dt, tx, ty, bounds, snap) {
    let lx = tx, ly = ty;
    if (Player.inCar && W.S.car) { lx += Math.cos(W.S.car.angle) * PCar.spd * 0.35; ly += Math.sin(W.S.car.angle) * PCar.spd * 0.35; }
    const vw = Camera.w / Camera.zoom, vh = Camera.h / Camera.zoom;
    let cx = lx - vw / 2, cy = ly - vh / 2;
    if (bounds) {
      cx = bounds.w < vw ? (bounds.w - vw) / 2 : U.clamp(cx, 0, bounds.w - vw);
      cy = bounds.h < vh ? (bounds.h - vh) / 2 : U.clamp(cy, 0, bounds.h - vh);
    }
    if (snap) { Camera.x = cx; Camera.y = cy; }
    else { Camera.x = U.lerp(Camera.x, cx, Math.min(1, dt * 6)); Camera.y = U.lerp(Camera.y, cy, Math.min(1, dt * 6)); }
    if (Camera.shake > 0) Camera.shake = Math.max(0, Camera.shake - dt * 25);
  };
  Camera.view = () => ({ x: Camera.x, y: Camera.y, w: Camera.w / Camera.zoom, h: Camera.h / Camera.zoom });
})();
