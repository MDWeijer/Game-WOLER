/* WOLER — traffic lights, AI cars, pedestrians, shared car/person drawing */
'use strict';
(function () {
  const { U, World } = W;
  const T = W.T;

  /* ------------------------------------------------ traffic lights
     cycle (seconds): NS green 0-9, NS yellow 9-11.5, all red 11.5-12.5,
                      EW green 12.5-21.5, EW yellow 21.5-24, all red 24-25 */
  const CYCLE = 25;
  const Lights = (W.Lights = {
    t: 0,
    update(dt) { this.t += dt; },
    state(inter, axis) {
      const p = (this.t + inter.offset * CYCLE) % CYCLE;
      const ns = p < 9 ? 'G' : p < 11.5 ? 'Y' : 'R';
      const ew = p < 12.5 ? 'R' : p < 21.5 ? 'G' : p < 24 ? 'Y' : 'R';
      return axis === 'v' ? ns : ew;
    },
    // can a pedestrian safely cross a road of this axis here? (crossing a vertical road = vertical traffic must be red)
    walk(inter, roadAxis) { return this.state(inter, roadAxis) === 'R' && this.state(inter, roadAxis === 'v' ? 'h' : 'v') === 'G'; },
    nearestInter(px, py) {
      let best = null, bd = 1e9;
      World.intersections.forEach((it) => {
        const d = U.dist(px, py, (it.vx + 1) * W.TS, (it.hy + 1) * W.TS);
        if (d < bd) { bd = d; best = it; }
      });
      return best;
    },
    draw(ctx, view) {
      const TS = W.TS;
      World.intersections.forEach((it) => {
        const cx = (it.vx + 1) * TS, cy = (it.hy + 1) * TS;
        if (cx < view.x - 150 || cx > view.x + view.w + 150 || cy < view.y - 150 || cy > view.y + view.h + 150) return;
        const sv = this.state(it, 'v'), sh = this.state(it, 'h');
        // poles at 4 corners (on sidewalk corners)
        const corners = [
          { x: it.vx * TS - 16, y: it.hy * TS - 16, face: 'v', ang: Math.PI / 2 },   // NW: faces southbound traffic
          { x: (it.vx + 2) * TS + 16, y: (it.hy + 2) * TS + 16, face: 'v', ang: -Math.PI / 2 }, // SE: northbound
          { x: it.vx * TS - 16, y: (it.hy + 2) * TS + 16, face: 'h', ang: 0 },        // SW: eastbound
          { x: (it.vx + 2) * TS + 16, y: it.hy * TS - 16, face: 'h', ang: Math.PI },  // NE: westbound
        ];
        corners.forEach((k) => {
          const s = k.face === 'v' ? sv : sh;
          ctx.save(); ctx.translate(k.x, k.y);
          ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.arc(3, 3, 4, 0, 7); ctx.fill();
          ctx.fillStyle = '#2a2a2a'; ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, 7); ctx.fill();
          ctx.rotate(k.ang);
          // housing on an arm towards the road
          ctx.fillStyle = '#1a1a1a'; ctx.fillRect(-2, -1.5, 14, 3);
          ctx.fillStyle = '#111'; U.roundRect(ctx, 10, -5, 22, 10, 2); ctx.fill();
          const cols = { R: '#ff2d2d', Y: '#ffb020', G: '#22e36b' };
          ['R', 'Y', 'G'].forEach((c, i) => {
            ctx.fillStyle = s === c ? cols[c] : 'rgba(80,80,80,0.6)';
            ctx.beginPath(); ctx.arc(14 + i * 7, 0, 2.6, 0, 7); ctx.fill();
            if (s === c) { ctx.fillStyle = cols[c] + '55'; ctx.beginPath(); ctx.arc(14 + i * 7, 0, 6, 0, 7); ctx.fill(); }
          });
          ctx.restore();
          // pedestrian signal (walk / don't walk) for crossing the *other* road
          const crossAxis = k.face === 'v' ? 'h' : 'v';
          const walk = this.walk(it, crossAxis === 'v' ? 'v' : 'h');
          ctx.fillStyle = '#111'; ctx.fillRect(k.x - 5, k.y + 6, 10, 10);
          ctx.fillStyle = walk ? '#f8fafc' : '#ff4d2d';
          ctx.font = 'bold 9px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(walk ? '🚶' : '✋', k.x, k.y + 11);
        });
      });
    },
  });

  /* ------------------------------------------------ shared drawing: cars */
  W.drawCar = function (ctx, x, y, ang, o) {
    const len = o.len || 46, wid = o.wid || 22, color = o.color || '#888';
    ctx.save();
    ctx.translate(x, y); ctx.rotate(ang);
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; U.roundRect(ctx, -len / 2 + 3, -wid / 2 + 4, len, wid, 6); ctx.fill();
    // wheels
    ctx.fillStyle = '#111';
    [[-len / 2 + 8, -wid / 2 - 1], [len / 2 - 14, -wid / 2 - 1], [-len / 2 + 8, wid / 2 - 3], [len / 2 - 14, wid / 2 - 3]].forEach(([a, b]) => ctx.fillRect(a, b, 7, 4));
    // body
    const kind = o.kind || 'sedan';
    const g = ctx.createLinearGradient(0, -wid / 2, 0, wid / 2);
    g.addColorStop(0, U.shade(color, 0.25)); g.addColorStop(0.5, color); g.addColorStop(1, U.shade(color, -0.3));
    ctx.fillStyle = g; U.roundRect(ctx, -len / 2, -wid / 2, len, wid, kind === 'bus' || kind === 'van' ? 3 : 6); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1; ctx.stroke();
    if (kind === 'bus') {
      ctx.fillStyle = '#1d2a36'; ctx.fillRect(len / 2 - 8, -wid / 2 + 3, 5, wid - 6);
      ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(-len / 2 + 6, -wid / 2 + 4, len - 18, wid - 8);
      ctx.fillStyle = '#d7dde3'; for (let i = -len / 2 + 10; i < len / 2 - 14; i += 14) ctx.fillRect(i, -3, 8, 6);
    } else if (kind === 'van' || kind === 'ambulance') {
      ctx.fillStyle = '#1b2733'; U.roundRect(ctx, len / 2 - 14, -wid / 2 + 3, 8, wid - 6, 2); ctx.fill();
      ctx.fillStyle = U.shade(color, 0.12); ctx.fillRect(-len / 2 + 3, -wid / 2 + 3, len - 20, wid - 6);
      if (kind === 'ambulance') { ctx.fillStyle = '#dc2626'; ctx.fillRect(-8, -2.5, 16, 5); ctx.fillRect(-2.5, -8, 5, 16); ctx.fillStyle = '#facc15'; ctx.fillRect(-len / 2 + 3, -wid / 2, len - 6, 2); ctx.fillRect(-len / 2 + 3, wid / 2 - 2, len - 6, 2); }
    } else {
      // windshield / roof / rear window
      ctx.fillStyle = '#16212c';
      U.roundRect(ctx, len * 0.12, -wid / 2 + 3, len * 0.16, wid - 6, 3); ctx.fill();
      U.roundRect(ctx, -len * 0.33, -wid / 2 + 3.5, len * 0.12, wid - 7, 3); ctx.fill();
      ctx.fillStyle = 'rgba(160,200,230,0.25)'; ctx.fillRect(len * 0.14, -wid / 2 + 4, len * 0.06, wid - 8);
      ctx.fillStyle = U.shade(color, kind === 'police' ? 0 : -0.08); U.roundRect(ctx, -len * 0.21, -wid / 2 + 3, len * 0.33, wid - 6, 3); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(-len * 0.2, -wid / 2 + 4, len * 0.3, 3);
      // mirrors
      ctx.fillStyle = U.shade(color, -0.3); ctx.fillRect(len * 0.1, -wid / 2 - 2, 3, 2); ctx.fillRect(len * 0.1, wid / 2, 3, 2);
    }
    if (kind === 'police') {
      ctx.fillStyle = '#1e40af'; ctx.fillRect(-len / 2 + 2, -wid / 2 + 1, len - 4, 3); ctx.fillRect(-len / 2 + 2, wid / 2 - 4, len - 4, 3);
      ctx.fillStyle = '#f97316'; ctx.fillRect(-len / 2 + 2, -wid / 2 + 4, len - 4, 1.5); ctx.fillRect(-len / 2 + 2, wid / 2 - 5.5, len - 4, 1.5);
      const on = o.siren && Math.floor(performance.now() / 160) % 2;
      ctx.fillStyle = o.siren ? (on ? '#3b82f6' : '#1e3a8a') : '#1e3a8a'; ctx.fillRect(-3, -wid / 2 + 4, 5, wid / 2 - 4);
      ctx.fillStyle = o.siren ? (on ? '#1e3a8a' : '#60a5fa') : '#1e3a8a'; ctx.fillRect(-3, 0, 5, wid / 2 - 4);
      if (o.siren) { ctx.fillStyle = on ? 'rgba(59,130,246,0.35)' : 'rgba(96,165,250,0.25)'; ctx.beginPath(); ctx.arc(0, 0, 26, 0, 7); ctx.fill(); }
    }
    if (kind === 'taxi') { ctx.fillStyle = '#111'; ctx.fillRect(-4, -4, 8, 8); ctx.fillStyle = '#fde047'; ctx.font = 'bold 5px Arial'; ctx.textAlign = 'center'; ctx.fillText('TAXI', 0, 2); }
    // lights
    ctx.fillStyle = '#fff8d6'; ctx.fillRect(len / 2 - 3, -wid / 2 + 2, 3, 4); ctx.fillRect(len / 2 - 3, wid / 2 - 6, 3, 4);
    ctx.fillStyle = o.braking ? '#ff2020' : '#8b1010';
    ctx.fillRect(-len / 2, -wid / 2 + 2, 2.5, 4); ctx.fillRect(-len / 2, wid / 2 - 6, 2.5, 4);
    if (o.braking) { ctx.fillStyle = 'rgba(255,30,30,0.35)'; ctx.beginPath(); ctx.arc(-len / 2, -wid / 2 + 4, 5, 0, 7); ctx.arc(-len / 2, wid / 2 - 4, 5, 0, 7); ctx.fill(); }
    if (o.damage) { ctx.fillStyle = 'rgba(0,0,0,' + Math.min(0.5, o.damage) + ')'; ctx.beginPath(); ctx.arc(len / 2 - 8, 0, 6, 0, 7); ctx.fill(); }
    ctx.restore();
  };

  /* ------------------------------------------------ shared drawing: people (top-down) */
  W.drawPerson = function (ctx, x, y, ang, o) {
    const ph = o.phase || 0, moving = o.moving;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(2, 3, 9, 7, 0, 0, 7); ctx.fill();
    ctx.rotate(ang);
    const sw = moving ? Math.sin(ph) * 5 : 0;
    // legs/feet
    ctx.fillStyle = o.pants || '#222';
    ctx.beginPath(); ctx.ellipse(sw, -4, 4.5, 2.6, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-sw, 4, 4.5, 2.6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = o.shoes || '#111';
    ctx.beginPath(); ctx.arc(sw + 3.5, -4, 2, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(-sw + 3.5, 4, 2, 0, 7); ctx.fill();
    // arms
    ctx.fillStyle = o.skin || '#e0b58f';
    ctx.beginPath(); ctx.arc(-sw * 0.8, -8.5, 2.3, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(sw * 0.8, 8.5, 2.3, 0, 7); ctx.fill();
    // torso / shoulders
    const sc = o.shirt || '#3b82f6';
    const g = ctx.createLinearGradient(-5, -8, 5, 8);
    g.addColorStop(0, U.shade(sc, 0.2)); g.addColorStop(1, U.shade(sc, -0.25));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, 5.5, 8.2, 0, 0, 7); ctx.fill();
    if (o.bag) { ctx.fillStyle = '#1f1f1f'; U.roundRect(ctx, -10, -5, 6, 10, 2); ctx.fill(); }
    if (o.parcel) { ctx.fillStyle = '#c08a4a'; ctx.fillRect(4, -5, 8, 10); ctx.strokeStyle = '#7a5520'; ctx.strokeRect(4, -5, 8, 10); }
    if (o.uniform) { ctx.fillStyle = '#facc15'; ctx.fillRect(-1, -6.5, 2.5, 2.5); }
    // head
    ctx.fillStyle = o.mask ? '#111' : o.skin || '#e0b58f';
    ctx.beginPath(); ctx.arc(0.5, 0, 4.6, 0, 7); ctx.fill();
    if (o.cap) { ctx.fillStyle = o.cap; ctx.beginPath(); ctx.arc(-0.5, 0, 4.8, 0, 7); ctx.fill(); ctx.fillRect(2, -3.5, 4, 7); }
    else if (!o.mask) { ctx.fillStyle = o.hair || '#2b1b10'; ctx.beginPath(); ctx.arc(-1, 0, 4.4, Math.PI * 0.5, Math.PI * 1.5); ctx.fill(); }
    if (o.mask) { ctx.fillStyle = '#ddd'; ctx.fillRect(2.5, -2.5, 1.6, 1.6); ctx.fillRect(2.5, 1, 1.6, 1.6); }
    ctx.restore();
    if (o.label) {
      ctx.font = 'bold 10px Arial'; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; const w = ctx.measureText(o.label).width + 8;
      ctx.fillRect(x - w / 2, y - 26, w, 13);
      ctx.fillStyle = o.labelColor || '#fff'; ctx.fillText(o.label, x, y - 16);
    }
  };

  /* ------------------------------------------------ AI cars */
  const CAR_COLORS = ['#e5e7eb', '#111827', '#9ca3af', '#991b1b', '#1d4ed8', '#047857', '#b45309', '#6b21a8', '#f8fafc', '#334155', '#0f766e', '#be123c'];
  const Traffic = (W.Traffic = { cars: [] });

  function laneCenter(axis, lane) { return lane * W.TS + 16; }
  Traffic.carXY = (c) => (c.axis === 'v' ? { x: laneCenter('v', c.lane), y: c.pos } : { x: c.pos, y: laneCenter('h', c.lane) });

  function randomLane() {
    if (Math.random() < 0.5) {
      const v = U.pick(World.VR); const dir = U.chance(0.5) ? 1 : -1;
      return { axis: 'v', dir, lane: dir > 0 ? v : v + 1 };
    }
    const h = U.pick(World.HR); const dir = U.chance(0.5) ? 1 : -1;
    return { axis: 'h', dir, lane: dir > 0 ? h + 1 : h };
  }
  function makeCar(police) {
    const L = randomLane();
    const r = Math.random();
    let kind = police ? 'police' : r < 0.07 ? 'bus' : r < 0.17 ? 'van' : r < 0.27 ? 'taxi' : 'sedan';
    const len = kind === 'bus' ? 88 : kind === 'van' ? 54 : U.randi(42, 50), wid = kind === 'bus' ? 28 : kind === 'van' ? 25 : 22;
    const color = police ? '#f8fafc' : kind === 'taxi' ? '#facc15' : kind === 'bus' ? '#d62828' : U.pick(CAR_COLORS);
    const max = (L.axis === 'v' ? World.MH : World.MW) * W.TS;
    return Object.assign(L, { pos: Math.random() * max, spd: 0, maxSpd: kind === 'bus' ? 105 : U.rand(125, 165), len, wid, color, kind, turn: null, turnKey: null, blockedT: 0, honkT: 0, braking: false, angle: 0, police: !!police, damage: 0, stopT: 0 });
  }
  Traffic.init = function () {
    Traffic.cars = [];
    for (let i = 0; i < 46; i++) {
      let c, ok = false, tries = 0;
      while (!ok && tries++ < 50) {
        c = makeCar(i < 2);
        ok = !Traffic.cars.some((o) => o.axis === c.axis && o.lane === c.lane && Math.abs(o.pos - c.pos) < 120);
        // don't spawn inside intersections
        const p = Traffic.carXY(c);
        if (World.isVRoad(Math.floor(p.x / W.TS)) && World.isHRoad(Math.floor(p.y / W.TS))) ok = false;
      }
      c.angle = carAngle(c);
      Traffic.cars.push(c);
    }
  };
  function carAngle(c) { return c.axis === 'v' ? (c.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : c.dir > 0 ? 0 : Math.PI; }

  // rectangle (axis-aligned approx) for collision of AI car
  Traffic.rect = function (c) {
    const p = Traffic.carXY(c);
    const horiz = Math.abs(Math.cos(c.angle)) > 0.7;
    const hl = (horiz ? c.len : c.wid) / 2, hw = (horiz ? c.wid : c.len) / 2;
    return { x: p.x - hl, y: p.y - hw, w: hl * 2, h: hw * 2, cx: p.x, cy: p.y };
  };
  const inRect = (x, y, r, pad = 0) => x > r.x - pad && x < r.x + r.w + pad && y > r.y - pad && y < r.y + r.h + pad;

  Traffic.update = function (dt, ctxInfo) {
    const TS = W.TS;
    const P = ctxInfo.player; // {x,y,onFoot}
    const obstacles = ctxInfo.obstacles; // array of {x,y,r}
    const rects = Traffic.cars.map(Traffic.rect);
    Traffic.cars.forEach((c, idx) => {
      const p = Traffic.carXY(c);
      const along = c.axis === 'v' ? 'y' : 'x';
      const front = c.pos + (c.dir * c.len) / 2;
      let desired = c.maxSpd;
      const BRAKE = 330, ACC = 110;
      const stopAt = (dist) => Math.sqrt(Math.max(0, 2 * BRAKE * 0.75 * Math.max(0, dist)));
      // --- traffic lights
      const roads = c.axis === 'v' ? World.HR : World.VR;
      let lightDist = 1e9, lightInter = null;
      roads.forEach((r) => {
        const line = c.dir > 0 ? (r - 1) * TS - 3 : (r + 3) * TS + 3;
        const d = (line - front) * c.dir;
        if (d > -2 && d < lightDist) {
          lightDist = d;
          const vx = c.axis === 'v' ? World.VR.find((v) => c.lane === v || c.lane === v + 1) : r;
          const hy = c.axis === 'v' ? r : World.HR.find((h) => c.lane === h || c.lane === h + 1);
          lightInter = World.intersections.find((it) => it.vx === vx && it.hy === hy);
        }
      });
      if (lightInter && lightDist < 160) {
        const st = Lights.state(lightInter, c.axis);
        if (st === 'R' || (st === 'Y' && lightDist > 26)) desired = Math.min(desired, stopAt(lightDist - 1));
        // decide turn when approaching
        const key = lightInter.vx + ':' + lightInter.hy;
        if (c.turnKey !== key) { c.turnKey = key; c.turn = c.kind !== 'bus' && Math.random() < 0.3; }
      }
      // --- car / obstacle ahead (probe)
      const probeD = 18 + c.spd * 0.35;
      let gap = 1e9, byPlayer = false;
      Traffic.cars.forEach((o, j) => {
        if (j === idx) return;
        const r = rects[j];
        // sample along the car's heading
        for (let s = 4; s <= probeD; s += 6) {
          const fx = p.x + Math.cos(c.angle) * (c.len / 2 + s), fy = p.y + Math.sin(c.angle) * (c.len / 2 + s);
          if (inRect(fx, fy, r, 3)) { gap = Math.min(gap, s); break; }
        }
      });
      obstacles.forEach((o) => {
        const dx = o.x - p.x, dy = o.y - p.y;
        const fwd = dx * Math.cos(c.angle) + dy * Math.sin(c.angle);
        const side = Math.abs(-dx * Math.sin(c.angle) + dy * Math.cos(c.angle));
        if (fwd > 0 && side < c.wid / 2 + o.r + 2) {
          const d = fwd - c.len / 2 - o.r;
          if (d < (o.isPlayer ? 95 : probeD + 10)) {
            if (Math.max(0, d) < gap) { gap = Math.max(0, d); byPlayer = !!o.isPlayer; }
            if (o.isPlayer && c.honkT <= 0 && d < 70 && c.spd > 30) { c.honkT = 3; if (ctxInfo.onScreen(p.x, p.y)) W.Audio.sfx('horn'); }
          }
        }
      });
      if (gap < 1e9) {
        desired = Math.min(desired, stopAt(gap - 8));
        if (gap < 10) desired = 0;
      }
      if (desired < 2 && gap < 1e9 && !byPlayer) c.blockedT += dt; else c.blockedT = 0;
      if (c.blockedT > 7) { desired = 40; if (c.blockedT > 8.5) c.blockedT = 0; } // unstick (rare deadlocks)
      // --- speed
      c.braking = desired < c.spd - 5;
      if (c.spd > desired) c.spd = Math.max(desired, c.spd - BRAKE * dt);
      else c.spd = Math.min(desired, c.spd + ACC * dt);
      if (c.stopT > 0) { c.stopT -= dt; c.spd = 0; c.braking = true; }
      const prev = c.pos;
      c.pos += c.spd * c.dir * dt;
      // --- right turns at the first intersection tile
      if (c.turn) {
        const cross = c.axis === 'v' ? World.HR : World.VR;
        for (const r of cross) {
          const first = c.dir > 0 ? r : r + 1;
          const mark = first * TS + 16;
          if ((prev - mark) * (c.pos - mark) <= 0 && prev !== c.pos) {
            const newAxis = c.axis === 'v' ? 'h' : 'v';
            const newDir = c.axis === 'v' ? -c.dir : c.dir;
            const otherPos = c.lane * TS + 16;
            c.axis = newAxis; c.dir = newDir; c.lane = first; c.pos = otherPos + (c.pos - mark) * 0; c.turn = false; c.spd *= 0.7;
            break;
          }
        }
      }
      // --- wrap around the edges of the map
      const max = (c.axis === 'v' ? World.MH : World.MW) * TS;
      if (c.pos < -100) c.pos = max + 90; else if (c.pos > max + 100) c.pos = -90;
      // smooth visual heading
      const ta = carAngle(c);
      c.angle += U.angDiff(c.angle, ta) * Math.min(1, dt * 9);
      if (c.honkT > 0) c.honkT -= dt;
    });
  };

  Traffic.draw = function (ctx, view, night) {
    Traffic.cars.forEach((c) => {
      const p = Traffic.carXY(c);
      if (p.x < view.x - 60 || p.x > view.x + view.w + 60 || p.y < view.y - 60 || p.y > view.y + view.h + 60) return;
      W.drawCar(ctx, p.x, p.y, c.angle, { len: c.len, wid: c.wid, color: c.color, kind: c.kind, braking: c.braking || (night && false), damage: c.damage });
    });
  };

  /* ------------------------------------------------ pedestrians */
  const SKIN = ['#f1c9a5', '#e0b58f', '#c68c5f', '#8d5a3b', '#5c3a24', '#f5d6bd'];
  const HAIR = ['#1b1208', '#3b2414', '#6b4423', '#c9a26b', '#8a8a8a', '#a0522d', '#111'];
  const SHIRT = ['#2563eb', '#dc2626', '#16a34a', '#f59e0b', '#7c3aed', '#0f766e', '#e5e7eb', '#111827', '#db2777', '#64748b', '#78350f'];
  const PANTS = ['#1f2937', '#1e3a8a', '#374151', '#3f2a1e', '#111', '#4b5563'];
  const Peds = (W.Peds = { list: [] });
  const walkable = (tx, ty) => { const t = World.tile(tx, ty); return t === T.WALK || t === T.PLAZA; };
  Peds.init = function () {
    Peds.list = [];
    const spots = [];
    for (let y = 0; y < World.MH; y++) for (let x = 0; x < World.MW; x++) if (walkable(x, y)) spots.push([x, y]);
    for (let i = 0; i < 46; i++) {
      const [tx, ty] = U.pick(spots);
      Peds.list.push({
        x: tx * W.TS + 16, y: ty * W.TS + 16, tx, ty, dx: 0, dy: 0, spd: U.rand(38, 58), phase: Math.random() * 6,
        skin: U.pick(SKIN), hair: U.pick(HAIR), shirt: U.pick(SHIRT), pants: U.pick(PANTS), wallet: U.randi(5, 90), robbed: false,
        alertT: 0, fleeT: 0, nightOwl: Math.random() < 0.35, angle: 0, wait: 0,
      });
    }
  };
  function chooseDir(p) {
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => walkable(p.tx + dx, p.ty + dy));
    if (!dirs.length) return [0, 0];
    const fwd = dirs.find(([dx, dy]) => dx === p.dx && dy === p.dy);
    const nonBack = dirs.filter(([dx, dy]) => !(dx === -p.dx && dy === -p.dy));
    if (fwd && Math.random() < 0.8) return fwd;
    return U.pick(nonBack.length ? nonBack : dirs);
  }
  Peds.active = (p) => !W.isNight() || p.nightOwl;
  Peds.update = function (dt, player) {
    Peds.list.forEach((p) => {
      if (!Peds.active(p)) return;
      if (p.wait > 0) { p.wait -= dt; return; }
      const sp = p.fleeT > 0 ? p.spd * 2.4 : p.spd;
      if (p.fleeT > 0) p.fleeT -= dt;
      if (p.alertT > 0) p.alertT -= dt;
      const gx = p.tx * W.TS + 16, gy = p.ty * W.TS + 16;
      const dx = gx - p.x, dy = gy - p.y, d = Math.hypot(dx, dy);
      if (d < 1.5) {
        p.x = gx; p.y = gy;
        const [nx, ny] = chooseDir(p);
        p.dx = nx; p.dy = ny; p.tx += nx; p.ty += ny;
        if (Math.random() < 0.03 && p.fleeT <= 0) p.wait = U.rand(1, 4); // stop to look at phone
      } else {
        // avoid walking into the player
        const pd = U.dist(p.x, p.y, player.x, player.y);
        if (pd < 18 && player.onFoot) { p.wait = 0.4; return; }
        p.x += (dx / d) * Math.min(d, sp * dt); p.y += (dy / d) * Math.min(d, sp * dt);
        p.angle = Math.atan2(dy, dx); p.phase += dt * sp * 0.22;
      }
    });
  };
  Peds.draw = function (ctx, view) {
    Peds.list.forEach((p) => {
      if (!Peds.active(p)) return;
      if (p.x < view.x - 30 || p.x > view.x + view.w + 30 || p.y < view.y - 30 || p.y > view.y + view.h + 30) return;
      W.drawPerson(ctx, p.x, p.y, p.angle, { phase: p.phase, moving: p.wait <= 0, skin: p.skin, hair: p.hair, shirt: p.shirt, pants: p.pants, label: p.alertT > 0 ? 'HEY! THIEF!' : null, labelColor: '#ff6b6b' });
    });
  };
})();
