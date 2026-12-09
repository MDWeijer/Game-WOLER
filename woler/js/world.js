/* WOLER — the city: tile map, buildings, decoration, pre-rendered graphics */
'use strict';
(function () {
  const { U } = W;
  const T = (W.T = { GRASS: 0, ROAD: 1, WALK: 2, BLD: 3, PARK: 4, TREE: 5, PLAZA: 6, WATER: 7, LOT: 8, DOOR: 9, HEDGE: 10 });
  const MW = 70, MH = 64;
  const VR = [4, 24, 44, 64]; // vertical roads (2 lanes: x, x+1)
  const HR = [4, 22, 40, 58]; // horizontal roads (y, y+1)
  const RS = 1.5; // render scale of the pre-rendered map

  const World = (W.World = { MW, MH, VR, HR, RS, grid: [], buildings: [], lamps: [], obstacles: [], decor: [], benches: [] });

  const SOLID_FOOT = new Set([T.BLD, T.TREE, T.WATER, T.HEDGE, T.DOOR]);
  const DRIVABLE = new Set([T.ROAD, T.WALK, T.LOT, T.PLAZA]);
  World.tile = (x, y) => (x < 0 || y < 0 || x >= MW || y >= MH ? T.BLD : World.grid[y][x]);
  World.solidFoot = (tx, ty) => {
    const t = World.tile(tx, ty);
    return SOLID_FOOT.has(t);
  };
  World.drivable = (tx, ty) => {
    if (tx < 0 || ty < 0 || tx >= MW || ty >= MH) return World.isRoad(U.clamp(tx, 0, MW - 1), U.clamp(ty, 0, MH - 1));
    return DRIVABLE.has(World.grid[ty][tx]);
  };
  World.isRoad = (tx, ty) => World.tile(tx, ty) === T.ROAD;
  World.isVRoad = (tx) => VR.some((v) => tx === v || tx === v + 1);
  World.isHRoad = (ty) => HR.some((h) => ty === h || ty === h + 1);

  /* ------------------------------------------------ build the map */
  function set(x, y, t) { if (x >= 0 && y >= 0 && x < MW && y < MH) World.grid[y][x] = t; }
  function fill(x, y, w, h, t) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) set(i, j, t); }

  function addBuilding(b) {
    b.w = b.w; b.h = b.h;
    fill(b.x, b.y, b.w, b.h, T.BLD);
    b.doors.forEach((d) => set(d.x, d.y, T.DOOR));
    const d = b.doors[0];
    // outside tile = neighbour of the door that is not part of the building
    const cands = [[d.x - 1, d.y], [d.x + 1, d.y], [d.x, d.y - 1], [d.x, d.y + 1]];
    for (const [cx, cy] of cands) {
      if (cx < b.x || cy < b.y || cx >= b.x + b.w || cy >= b.y + b.h) { b.out = { x: cx, y: cy }; b.doorDir = { x: cx - d.x, y: cy - d.y }; break; }
    }
    World.buildings.push(b);
    return b;
  }

  World.build = function () {
    World.grid = [];
    for (let y = 0; y < MH; y++) World.grid.push(new Array(MW).fill(T.GRASS));
    // sidewalks first, then roads over them (crossings become crosswalks)
    VR.forEach((v) => { for (let y = 0; y < MH; y++) { set(v - 1, y, T.WALK); set(v + 2, y, T.WALK); } });
    HR.forEach((h) => { for (let x = 0; x < MW; x++) { set(x, h - 1, T.WALK); set(x, h + 2, T.WALK); } });
    VR.forEach((v) => { for (let y = 0; y < MH; y++) { set(v, y, T.ROAD); set(v + 1, y, T.ROAD); } });
    HR.forEach((h) => { for (let x = 0; x < MW; x++) { set(x, h, T.ROAD); set(x, h + 1, T.ROAD); } });

    const B = (o) => addBuilding(Object.assign({ hours: null, robbable: null, delivery: false, interior: null }, o));
    // ---- block (0,0)
    B({ id: 'home', name: 'Your Apartment', type: 'home', x: 7, y: 7, w: 7, h: 7, doors: [{ x: 7, y: 10 }], roof: '#8c5a4a', interior: 'home', address: 'Kade 12' });
    B({ id: 'dealer', name: 'Van Dam Autos', type: 'dealer', x: 15, y: 7, w: 8, h: 6, doors: [{ x: 18, y: 7 }, { x: 19, y: 7 }], roof: '#4d5866', hours: [9, 19], interior: 'dealer', sign: '#e8b23a' });
    fill(15, 14, 8, 7, T.LOT);
    fill(7, 15, 7, 6, T.PARK);
    // ---- block (1,0)
    B({ id: 'police', name: 'Politiebureau', type: 'police', x: 29, y: 7, w: 12, h: 9, doors: [{ x: 34, y: 7 }, { x: 35, y: 7 }], roof: '#33465e', interior: 'police', sign: '#1d4ed8' });
    fill(28, 17, 14, 4, T.LOT);
    // ---- block (2,0)
    B({ id: 'hospital', name: 'St. Lucas Hospital', type: 'hospital', x: 47, y: 7, w: 14, h: 10, doors: [{ x: 47, y: 11 }, { x: 47, y: 12 }], roof: '#d8d8d2', interior: 'hospital', sign: '#dc2626', delivery: true, address: 'St. Lucas Hospital' });
    fill(47, 18, 16, 3, T.LOT);
    // ---- block (0,1)
    B({ id: 'market', name: 'FreshMart', type: 'market', x: 7, y: 25, w: 10, h: 8, doors: [{ x: 11, y: 25 }, { x: 12, y: 25 }], roof: '#5d7b52', hours: [8, 22], interior: 'market', robbable: 'market', sign: '#16a34a' });
    B({ id: 'hardware', name: 'Bakker Gereedschap', type: 'hardware', x: 18, y: 25, w: 5, h: 7, doors: [{ x: 20, y: 25 }], roof: '#8a6a3a', hours: [8, 21], interior: 'hardware', sign: '#f97316' });
    fill(7, 34, 16, 5, T.LOT);
    // ---- block (1,1)
    B({ id: 'casino', name: 'Grand Lion Casino', type: 'casino', x: 27, y: 25, w: 16, h: 11, doors: [{ x: 34, y: 25 }, { x: 35, y: 25 }], roof: '#3a1f3f', hours: [12, 4], interior: 'casino', sign: '#facc15' });
    fill(27, 36, 16, 3, T.PLAZA);
    fill(34, 37, 2, 1, T.WATER); // fountain
    // ---- block (2,1)
    B({ id: 'bank', name: 'Nationale Bank', type: 'bank', x: 47, y: 25, w: 9, h: 8, doors: [{ x: 47, y: 28 }, { x: 47, y: 29 }], roof: '#6b6f78', hours: [9, 17], interior: 'bank', robbable: 'bank', sign: '#0ea5e9' });
    B({ id: 'jewelry', name: 'Goud & Co', type: 'jewelry', x: 57, y: 25, w: 6, h: 6, doors: [{ x: 59, y: 25 }], roof: '#5a4a6a', hours: [10, 18], interior: 'jewelry', robbable: 'jewelry', sign: '#eab308' });
    fill(47, 34, 16, 5, T.LOT);
    // ---- block (0,2)
    B({ id: 'depot', name: 'SwiftParcel Depot', type: 'depot', x: 7, y: 43, w: 9, h: 8, doors: [{ x: 7, y: 46 }, { x: 7, y: 47 }], roof: '#7a6248', interior: 'depot', sign: '#a855f7' });
    fill(7, 52, 9, 5, T.LOT);
    B({ id: 'h_lin3', name: 'Lindenlaan 3', type: 'house', x: 17, y: 43, w: 6, h: 5, doors: [{ x: 22, y: 45 }], roof: '#9a4b3a', delivery: true, address: 'Lindenlaan 3' });
    B({ id: 'h_lin7', name: 'Lindenlaan 7', type: 'house', x: 17, y: 49, w: 6, h: 5, doors: [{ x: 22, y: 51 }], roof: '#6d4c41', delivery: true, address: 'Lindenlaan 7' });
    fill(17, 55, 6, 2, T.PARK);
    // ---- block (1,2): Vondelpark-style park with pond
    fill(27, 43, 16, 14, T.PARK);
    fill(31, 47, 8, 6, T.WATER);
    fill(27, 49, 4, 1, T.PLAZA); fill(39, 49, 4, 1, T.PLAZA); fill(34, 43, 2, 4, T.PLAZA); fill(34, 53, 2, 4, T.PLAZA);
    fill(30, 46, 10, 1, T.PLAZA); fill(30, 53, 10, 1, T.PLAZA); fill(30, 46, 1, 8, T.PLAZA); fill(39, 46, 1, 8, T.PLAZA);
    // ---- block (2,2)
    B({ id: 'diner', name: "Joe's Diner", type: 'diner', x: 47, y: 43, w: 7, h: 6, doors: [{ x: 47, y: 45 }], roof: '#b44a3a', hours: [7, 23], interior: 'diner', sign: '#ef4444', delivery: true, address: "Joe's Diner" });
    B({ id: 'apts', name: 'Residentie Noord', type: 'house', x: 55, y: 43, w: 8, h: 8, doors: [{ x: 62, y: 46 }], roof: '#5c6b73', delivery: true, address: 'Residentie Noord' });
    B({ id: 'h_park21', name: 'Parkweg 21', type: 'house', x: 47, y: 51, w: 7, h: 6, doors: [{ x: 47, y: 53 }], roof: '#7b3f2f', delivery: true, address: 'Parkweg 21' });
    B({ id: 'office', name: 'Kantoor Zuid', type: 'office', x: 55, y: 52, w: 8, h: 5, doors: [{ x: 58, y: 56 }], roof: '#3f4c5a', delivery: true, address: 'Kantoor Zuid' });
    // ---- outer streets: rows of houses (delivery addresses)
    const roofs = ['#8d4a3b', '#6e4537', '#a0583f', '#5f4b3e', '#7f3b30', '#94624a'];
    let n = 1;
    [[7, 22], [27, 42], [47, 62]].forEach(([a, b]) => {
      for (let x = a; x + 4 <= b + 1; x += 5) {
        const num = n * 2;
        B({ id: 'h_dorp' + num, name: 'Dorpsstraat ' + num, type: 'house', x, y: 0, w: 4, h: 3, doors: [{ x: x + 1, y: 2 }], roof: roofs[n % roofs.length], delivery: true, address: 'Dorpsstraat ' + num });
        B({ id: 'h_haven' + num, name: 'Havenweg ' + (num + 1), type: 'house', x, y: 61, w: 4, h: 3, doors: [{ x: x + 2, y: 61 }], roof: roofs[(n + 3) % roofs.length], delivery: true, address: 'Havenweg ' + (num + 1) });
        n++;
      }
    });

    // ---- decoration: trees, hedges, lamps, benches
    const rng = U.seeded(1337);
    const tryTree = (x, y) => { if (World.grid[y] && (World.grid[y][x] === T.GRASS || World.grid[y][x] === T.PARK)) set(x, y, T.TREE); };
    // outer corridors
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const t = World.grid[y][x];
      const outer = x < 3 || x > 66 || y < 3 || y > 60;
      if (t === T.GRASS && outer && rng() < 0.28) tryTree(x, y);
    }
    // park trees (avoid paths/water edges)
    for (let y = 43; y <= 56; y++) for (let x = 27; x <= 42; x++) if (World.grid[y][x] === T.PARK && rng() < 0.22) tryTree(x, y);
    for (let y = 15; y <= 20; y++) for (let x = 7; x <= 13; x++) if (rng() < 0.3) tryTree(x, y);
    [[7, 14], [9, 14], [11, 14], [13, 14]].forEach(([x, y]) => tryTree(x, y));
    // remaining grass in blocks -> hedges along lots for structure
    for (let x = 28; x < 42; x++) if (World.grid[16][x] === T.GRASS) set(x, 16, T.HEDGE);
    for (let x = 7; x < 23; x++) if (World.grid[33][x] === T.GRASS) set(x, 33, T.HEDGE);
    for (let x = 47; x < 63; x++) if (World.grid[33][x] === T.GRASS && x !== 56) set(x, 33, T.HEDGE);
    for (let x = 47; x < 63; x++) if (World.grid[17][x] === T.GRASS) set(x, 17, T.HEDGE);
    // street lamps along sidewalks
    World.lamps = [];
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      if (World.grid[y][x] !== T.WALK) continue;
      const onV = VR.some((v) => x === v - 1 || x === v + 2), onH = HR.some((h) => y === h - 1 || y === h + 2);
      if (onV && !onH && y % 6 === 3) World.lamps.push({ x: x * TS + 16, y: y * TS + 16 });
      if (onH && !onV && x % 6 === 2) World.lamps.push({ x: x * TS + 16, y: y * TS + 16 });
    }
    [[30, 46], [39, 46], [30, 53], [39, 53], [31, 37], [38, 37]].forEach(([x, y]) => World.lamps.push({ x: x * TS + 16, y: y * TS + 16 }));
    // parked decoration cars (solid)
    const pc = ['#e5e7eb', '#1f2937', '#9ca3af', '#7f1d1d', '#1e3a8a', '#065f46', '#78350f'];
    World.obstacles = [];
    const parked = (x, y, ang, color, kind) => {
      const o = { x: x * TS + 16, y: y * TS + 16, angle: ang, color, kind: kind || 'sedan', len: 46, wid: 22 };
      World.obstacles.push(o);
    };
    // dealer lot display cars
    [[16, 15, '#e11d48'], [18, 15, '#f8fafc'], [20, 15, '#0f172a'], [22, 15, '#2563eb']].forEach(([x, y, c]) => parked(x, y, Math.PI / 2, c));
    // police lot
    [[29, 18], [31, 18], [33, 18]].forEach(([x, y]) => parked(x, y, -Math.PI / 2, '#f8fafc', 'police'));
    [[49, 19, '#f8fafc', 'ambulance']].forEach(([x, y, c, k]) => parked(x, y, 0, c, k));
    // supermarket / bank lots
    [[8, 35], [10, 35], [14, 35], [19, 35], [21, 37], [49, 35], [53, 35], [58, 37], [61, 35], [9, 55], [12, 55]].forEach(([x, y], i) => parked(x, y, i % 2 ? Math.PI / 2 : -Math.PI / 2, pc[i % pc.length]));
    // benches in park & plaza
    World.benches = [[32, 45], [37, 45], [32, 54], [37, 54], [29, 37], [40, 37]].map(([x, y]) => ({ x: x * TS + 16, y: y * TS + 16 }));

    // intersections list
    World.intersections = [];
    VR.forEach((v) => HR.forEach((h) => World.intersections.push({ vx: v, hy: h, offset: ((v * 7 + h * 3) % 10) / 10 })));

    World.deliveryTargets = World.buildings.filter((b) => b.delivery);
    World.prerender();
  };

  World.byId = (id) => World.buildings.find((b) => b.id === id);
  World.buildingAtDoor = (tx, ty) => World.buildings.find((b) => b.doors.some((d) => d.x === tx && d.y === ty));

  /* ------------------------------------------------ pre-rendering */
  World.prerender = function () {
    const cv = document.createElement('canvas');
    cv.width = MW * TS * RS; cv.height = MH * TS * RS;
    const c = cv.getContext('2d');
    c.scale(RS, RS);
    const rng = U.seeded(42);
    const G = World.grid;
    const at = (x, y) => World.tile(x, y);

    // ---- ground layer
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const t = G[y][x], px = x * TS, py = y * TS;
      if (t === T.GRASS || t === T.TREE || t === T.HEDGE || t === T.PARK) {
        const park = t === T.PARK || (t === T.TREE && x >= 27 && x <= 42 && y >= 43 && y <= 56);
        c.fillStyle = park ? '#4f8a3c' : '#4a7d37';
        c.fillRect(px, py, TS, TS);
        for (let i = 0; i < 9; i++) {
          c.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)';
          c.fillRect(px + rng() * TS, py + rng() * TS, 2 + rng() * 3, 2 + rng() * 3);
        }
        if (park && rng() < 0.25) {
          const fc = U.pick(['#f472b6', '#fde047', '#ffffff', '#a78bfa']);
          for (let i = 0; i < 4; i++) { c.fillStyle = fc; c.beginPath(); c.arc(px + 4 + rng() * 24, py + 4 + rng() * 24, 1.4, 0, 7); c.fill(); }
        }
      } else if (t === T.ROAD) {
        c.fillStyle = '#383b40'; c.fillRect(px, py, TS, TS);
        for (let i = 0; i < 14; i++) { c.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.1)'; c.fillRect(px + rng() * TS, py + rng() * TS, 1.5, 1.5); }
        if (rng() < 0.04) { c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(px + rng() * TS, py + rng() * TS); c.lineTo(px + rng() * TS, py + rng() * TS); c.stroke(); }
      } else if (t === T.WALK) {
        c.fillStyle = '#a9a59c'; c.fillRect(px, py, TS, TS);
        c.strokeStyle = 'rgba(0,0,0,0.13)'; c.lineWidth = 1;
        for (let i = 0; i <= TS; i += 16) { c.beginPath(); c.moveTo(px + i, py); c.lineTo(px + i, py + TS); c.stroke(); c.beginPath(); c.moveTo(px, py + i); c.lineTo(px + TS, py + i); c.stroke(); }
        for (let i = 0; i < 5; i++) { c.fillStyle = 'rgba(0,0,0,0.05)'; c.fillRect(px + rng() * TS, py + rng() * TS, 2, 2); }
      } else if (t === T.LOT) {
        c.fillStyle = '#45484d'; c.fillRect(px, py, TS, TS);
        for (let i = 0; i < 8; i++) { c.fillStyle = 'rgba(255,255,255,0.03)'; c.fillRect(px + rng() * TS, py + rng() * TS, 2, 2); }
      } else if (t === T.PLAZA) {
        c.fillStyle = '#c8b89a'; c.fillRect(px, py, TS, TS);
        c.strokeStyle = 'rgba(90,70,40,0.18)';
        for (let i = 0; i < TS; i += 8) { c.beginPath(); c.moveTo(px, py + i); c.lineTo(px + TS, py + i); c.stroke(); }
        for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) { c.beginPath(); c.moveTo(px + i * 16 + (j % 2) * 8, py + j * 8); c.lineTo(px + i * 16 + (j % 2) * 8, py + j * 8 + 8); c.stroke(); }
      } else if (t === T.WATER) {
        c.fillStyle = '#2f6f8f'; c.fillRect(px, py, TS, TS);
      } else {
        c.fillStyle = '#555'; c.fillRect(px, py, TS, TS);
      }
    }
    // water edges & sheen
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      if (G[y][x] !== T.WATER) continue;
      const px = x * TS, py = y * TS;
      const gr = c.createLinearGradient(px, py, px, py + TS);
      gr.addColorStop(0, 'rgba(255,255,255,0.06)'); gr.addColorStop(1, 'rgba(0,0,0,0.08)');
      c.fillStyle = gr; c.fillRect(px, py, TS, TS);
      c.fillStyle = '#7f8a7a';
      if (at(x, y - 1) !== T.WATER) c.fillRect(px, py, TS, 3);
      if (at(x, y + 1) !== T.WATER) c.fillRect(px, py + TS - 3, TS, 3);
      if (at(x - 1, y) !== T.WATER) c.fillRect(px, py, 3, TS);
      if (at(x + 1, y) !== T.WATER) c.fillRect(px + TS - 3, py, 3, TS);
    }
    // curbs: sidewalk edge next to road
    c.fillStyle = '#d8d4cb';
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      if (G[y][x] !== T.WALK) continue;
      const px = x * TS, py = y * TS;
      if (at(x + 1, y) === T.ROAD) c.fillRect(px + TS - 3, py, 3, TS);
      if (at(x - 1, y) === T.ROAD) c.fillRect(px, py, 3, TS);
      if (at(x, y + 1) === T.ROAD) c.fillRect(px, py + TS - 3, TS, 3);
      if (at(x, y - 1) === T.ROAD) c.fillRect(px, py, TS, 3);
    }
    // parking stall lines
    c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 1.5;
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      if (G[y][x] !== T.LOT) continue;
      if (x % 2 === 0) { c.beginPath(); c.moveTo(x * TS, y * TS + 4); c.lineTo(x * TS, y * TS + TS - 4); c.stroke(); }
    }

    // ---- road markings
    const isInter = (x, y) => World.isVRoad(x) && World.isHRoad(y);
    c.lineCap = 'butt';
    // centre lines (white dashed) and edge lines
    VR.forEach((v) => {
      const cx = (v + 1) * TS;
      for (let y = 0; y < MH; y++) {
        if (World.isHRoad(y) || HR.some((h) => y === h - 1 || y === h + 2)) continue;
        c.fillStyle = 'rgba(245,245,240,0.85)';
        c.fillRect(cx - 1.5, y * TS + 4, 3, 14);
      }
    });
    HR.forEach((h) => {
      const cy = (h + 1) * TS;
      for (let x = 0; x < MW; x++) {
        if (World.isVRoad(x) || VR.some((v) => x === v - 1 || x === v + 2)) continue;
        c.fillStyle = 'rgba(245,245,240,0.85)';
        c.fillRect(x * TS + 4, cy - 1.5, 14, 3);
      }
    });
    // zebra crosswalks + stop lines
    World.crosswalks = [];
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      if (G[y][x] !== T.ROAD || isInter(x, y)) continue;
      const vCross = World.isVRoad(x) && HR.some((h) => y === h - 1 || y === h + 2); // crossing a vertical road (stripes vertical)
      const hCross = World.isHRoad(y) && VR.some((v) => x === v - 1 || x === v + 2);
      const px = x * TS, py = y * TS;
      c.fillStyle = 'rgba(250,250,245,0.92)';
      if (vCross) { for (let i = 2; i < TS; i += 8) c.fillRect(px + 2, py + i, TS - 4, 4); World.crosswalks.push({ x, y, axis: 'v' }); }
      if (hCross) { for (let i = 2; i < TS; i += 8) c.fillRect(px + i, py + 2, 4, TS - 4); World.crosswalks.push({ x, y, axis: 'h' }); }
    }
    // stop lines
    c.fillStyle = 'rgba(250,250,245,0.95)';
    VR.forEach((v) => HR.forEach((h) => {
      c.fillRect(v * TS, (h - 1) * TS - 4, TS, 3); // southbound lane stops above crosswalk
      c.fillRect((v + 1) * TS, (h + 3) * TS + 1, TS, 3); // northbound
      c.fillRect((v - 1) * TS - 4, (h + 1) * TS, 3, TS); // eastbound
      c.fillRect((v + 3) * TS + 1, h * TS, 3, TS); // westbound
    }));
    // lane arrows (small) near intersections
    c.fillStyle = 'rgba(250,250,245,0.6)';
    const arrow = (x, y, ang) => { c.save(); c.translate(x, y); c.rotate(ang); c.beginPath(); c.moveTo(8, 0); c.lineTo(0, -5); c.lineTo(0, -2); c.lineTo(-8, -2); c.lineTo(-8, 2); c.lineTo(0, 2); c.lineTo(0, 5); c.closePath(); c.fill(); c.restore(); };
    VR.forEach((v) => HR.forEach((h) => {
      arrow(v * TS + 16, (h - 3) * TS + 16, Math.PI / 2);
      arrow((v + 1) * TS + 16, (h + 4) * TS + 16, -Math.PI / 2);
      arrow((v - 3) * TS + 16, (h + 1) * TS + 16, 0);
      arrow((v + 4) * TS + 16, h * TS + 16, Math.PI);
    }));

    // ---- building shadows (cast to bottom-right)
    c.fillStyle = 'rgba(0,0,0,0.28)';
    World.buildings.forEach((b) => {
      const sh = b.type === 'house' ? 6 : 10;
      c.fillRect(b.x * TS + sh, b.y * TS + sh, b.w * TS, b.h * TS);
    });

    // ---- buildings
    World.buildings.forEach((b) => drawBuilding(c, b, rng));

    // hedges
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      if (G[y][x] !== T.HEDGE) continue;
      const px = x * TS, py = y * TS;
      c.fillStyle = 'rgba(0,0,0,0.25)'; U.roundRect(c, px + 2, py + 8, TS, 18, 8); c.fill();
      c.fillStyle = '#2f5d27'; U.roundRect(c, px, py + 5, TS, 20, 8); c.fill();
      for (let i = 0; i < 5; i++) { c.fillStyle = rng() < 0.5 ? '#3c7331' : '#285221'; c.beginPath(); c.arc(px + 4 + rng() * 24, py + 9 + rng() * 12, 3 + rng() * 3, 0, 7); c.fill(); }
    }
    // fountain
    const fx = 35 * TS, fy = 37 * TS + 16;
    c.fillStyle = '#9b9384'; c.beginPath(); c.ellipse(fx, fy, 40, 20, 0, 0, 7); c.fill();
    c.fillStyle = '#3c87ad'; c.beginPath(); c.ellipse(fx, fy, 34, 15, 0, 0, 7); c.fill();
    c.fillStyle = '#b8b0a0'; c.beginPath(); c.arc(fx, fy, 6, 0, 7); c.fill();
    // benches
    World.benches.forEach((bn) => {
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(bn.x - 13, bn.y - 3, 28, 10);
      c.fillStyle = '#7a5230'; c.fillRect(bn.x - 14, bn.y - 6, 28, 4); c.fillRect(bn.x - 14, bn.y, 28, 4);
      c.fillStyle = '#333'; c.fillRect(bn.x - 12, bn.y - 7, 2, 12); c.fillRect(bn.x + 10, bn.y - 7, 2, 12);
    });
    // trees last (they overlap neighbours slightly)
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      if (G[y][x] !== T.TREE) continue;
      const px = x * TS + 16 + (rng() - 0.5) * 6, py = y * TS + 16 + (rng() - 0.5) * 6;
      const r = 13 + rng() * 5;
      c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.arc(px + 6, py + 6, r, 0, 7); c.fill();
      const hue = rng();
      const base = hue < 0.33 ? '#2e6b2a' : hue < 0.66 ? '#357a2f' : '#3f6e26';
      c.fillStyle = base; c.beginPath(); c.arc(px, py, r, 0, 7); c.fill();
      for (let i = 0; i < 6; i++) {
        const a = rng() * 6.28, d = rng() * r * 0.55;
        c.fillStyle = 'rgba(120,190,90,0.22)'; c.beginPath(); c.arc(px + Math.cos(a) * d - 2, py + Math.sin(a) * d - 2, r * 0.45, 0, 7); c.fill();
      }
      c.fillStyle = 'rgba(255,255,220,0.12)'; c.beginPath(); c.arc(px - r * 0.35, py - r * 0.35, r * 0.4, 0, 7); c.fill();
    }
    World.canvas = cv;
  };

  function drawBuilding(c, b, rng) {
    const x = b.x * TS, y = b.y * TS, w = b.w * TS, h = b.h * TS;
    const roof = b.roof;
    // walls rim
    c.fillStyle = U.shade(roof, -0.35); c.fillRect(x, y, w, h);
    // roof gradient
    const g = c.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, U.shade(roof, 0.12)); g.addColorStop(1, U.shade(roof, -0.12));
    c.fillStyle = g; c.fillRect(x + 4, y + 4, w - 8, h - 8);
    if (b.type === 'house') {
      // pitched roof: ridge line + tiles
      const horiz = w >= h;
      c.strokeStyle = 'rgba(0,0,0,0.18)'; c.lineWidth = 1;
      for (let i = y + 8; i < y + h - 4; i += 5) { c.beginPath(); c.moveTo(x + 4, i); c.lineTo(x + w - 4, i); c.stroke(); }
      c.fillStyle = 'rgba(0,0,0,0.18)';
      if (horiz) c.fillRect(x + 4, y + h / 2, w - 8, h / 2 - 4); else c.fillRect(x + w / 2, y + 4, w / 2 - 4, h - 8);
      c.fillStyle = U.shade(roof, -0.45);
      if (horiz) c.fillRect(x + 4, y + h / 2 - 2, w - 8, 4); else c.fillRect(x + w / 2 - 2, y + 4, 4, h - 8);
      // chimney
      c.fillStyle = '#6b5f57'; c.fillRect(x + w - 18, y + 8, 9, 9); c.fillStyle = '#222'; c.fillRect(x + w - 16, y + 10, 5, 5);
      // solar panels sometimes
      if (rng() < 0.5) { c.fillStyle = '#1e3a5f'; for (let i = 0; i < 3; i++) c.fillRect(x + 10 + i * 14, y + h / 2 + 6, 12, 9); }
    } else {
      // flat roof with parapet + gravel + rooftop units
      c.fillStyle = 'rgba(0,0,0,0.12)';
      for (let i = 0; i < (w * h) / 250; i++) c.fillRect(x + 6 + rng() * (w - 12), y + 6 + rng() * (h - 12), 1.5, 1.5);
      c.strokeStyle = U.shade(roof, 0.3); c.lineWidth = 2; c.strokeRect(x + 5, y + 5, w - 10, h - 10);
      const units = Math.max(2, Math.floor((b.w * b.h) / 18));
      for (let i = 0; i < units; i++) {
        const ux = x + 16 + rng() * (w - 52), uy = y + 16 + rng() * (h - 46);
        if (rng() < 0.5) {
          c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(ux + 3, uy + 3, 22, 16);
          c.fillStyle = '#b9bec4'; c.fillRect(ux, uy, 22, 16);
          c.fillStyle = '#7b8189'; c.beginPath(); c.arc(ux + 11, uy + 8, 6, 0, 7); c.fill();
          c.strokeStyle = '#555'; c.beginPath(); c.moveTo(ux + 5, uy + 8); c.lineTo(ux + 17, uy + 8); c.stroke();
        } else {
          c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(ux + 3, uy + 3, 14, 14);
          c.fillStyle = '#9fc4d6'; c.fillRect(ux, uy, 14, 14);
          c.strokeStyle = '#6b8a99'; c.strokeRect(ux, uy, 14, 14);
          c.beginPath(); c.moveTo(ux, uy); c.lineTo(ux + 14, uy + 14); c.stroke();
        }
      }
      if (b.type === 'hospital') {
        // helipad
        const hx = x + w - 70, hy = y + h - 70;
        c.fillStyle = '#555'; c.beginPath(); c.arc(hx + 30, hy + 30, 28, 0, 7); c.fill();
        c.strokeStyle = '#facc15'; c.lineWidth = 3; c.beginPath(); c.arc(hx + 30, hy + 30, 24, 0, 7); c.stroke();
        c.fillStyle = '#fff'; c.font = 'bold 28px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('H', hx + 30, hy + 31);
        c.fillStyle = '#dc2626'; c.fillRect(x + 40, y + 40, 36, 12); c.fillRect(x + 52, y + 28, 12, 36);
      }
      if (b.type === 'casino') {
        c.fillStyle = '#5b2a63'; c.fillRect(x + 30, y + 30, w - 60, h - 60);
        c.strokeStyle = '#d4af37'; c.lineWidth = 3; c.strokeRect(x + 30, y + 30, w - 60, h - 60);
        c.fillStyle = 'rgba(212,175,55,0.25)'; c.beginPath(); c.arc(x + w / 2, y + h / 2, 50, 0, 7); c.fill();
        c.strokeStyle = '#d4af37'; c.beginPath(); c.arc(x + w / 2, y + h / 2, 50, 0, 7); c.stroke();
      }
      if (b.type === 'police') {
        c.fillStyle = '#1e3a8a'; c.fillRect(x + w - 64, y + 20, 40, 40);
        c.fillStyle = '#fff'; c.font = 'bold 14px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('POLITIE', x + w - 44, y + 70);
        // antenna
        c.strokeStyle = '#ccc'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + w - 44, y + 40); c.lineTo(x + w - 44, y + 18); c.stroke();
      }
    }
    // entrance: awning/door
    b.doors.forEach((d) => {
      const dx = d.x * TS, dy = d.y * TS, dir = b.doorDir;
      c.fillStyle = '#2b2018';
      if (dir.y === -1) c.fillRect(dx + 6, dy, 20, 6);
      if (dir.y === 1) c.fillRect(dx + 6, dy + TS - 6, 20, 6);
      if (dir.x === -1) c.fillRect(dx, dy + 6, 6, 20);
      if (dir.x === 1) c.fillRect(dx + TS - 6, dy + 6, 6, 20);
    });
    if (b.sign) {
      const d = b.doors[0], dir = b.doorDir;
      c.save();
      // awning in sign colour
      c.fillStyle = b.sign;
      const span = b.doors.length * TS;
      if (dir.y === -1) { c.fillRect(d.x * TS - 4, d.y * TS - 6, span + 8, 8); stripes(c, d.x * TS - 4, d.y * TS - 6, span + 8, 8); }
      if (dir.x === -1) { c.fillRect(d.x * TS - 6, d.y * TS - 4, 8, span + 8); }
      if (dir.x === 1) { c.fillRect(d.x * TS + TS - 2, d.y * TS - 4, 8, span + 8); }
      c.restore();
    }
    // name plate on roof
    if (b.type !== 'house' || b.id === 'home') {
      c.save();
      c.font = 'bold ' + (b.w >= 10 ? 15 : 11) + 'px "Segoe UI", Arial';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      const tw = c.measureText(b.name).width + 14;
      const cx = x + w / 2, cy = b.doorDir.y === -1 ? y + 18 : b.doorDir.y === 1 ? y + h - 18 : y + h / 2;
      c.fillStyle = 'rgba(10,10,14,0.75)'; U.roundRect(c, cx - tw / 2, cy - 11, tw, 22, 5); c.fill();
      c.fillStyle = b.sign || '#f1f1f1'; c.fillText(b.name, cx, cy + 1);
      c.restore();
    }
  }
  function stripes(c, x, y, w, h) {
    c.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < w; i += 8) c.fillRect(x + i, y, 4, h);
  }
})();
