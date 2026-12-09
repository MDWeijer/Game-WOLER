/* WOLER — building interiors: layouts, furniture rendering, NPCs, interaction points */
'use strict';
(function () {
  const { U } = W;
  const TS = W.TS;

  // object helper: o(type, x, y, w, h, extra)
  const o = (type, x, y, w, h, extra = {}) => Object.assign({ type, x, y, w, h, solid: true }, extra);
  const npc = (x, y, ang, look, label) => ({ x: x * TS, y: y * TS, ang, look, label });

  const LOOK = {
    clerk: { shirt: '#16a34a', pants: '#1f2937', skin: '#f1c9a5', hair: '#6b4423' },
    clerk2: { shirt: '#16a34a', pants: '#1f2937', skin: '#8d5a3b', hair: '#111' },
    tools: { shirt: '#f97316', pants: '#374151', skin: '#e0b58f', hair: '#8a8a8a' },
    sales: { shirt: '#111827', pants: '#111827', skin: '#f5d6bd', hair: '#c9a26b' },
    cop: { shirt: '#1e3a8a', pants: '#111827', skin: '#c68c5f', hair: '#111', cap: '#111827', uniform: true },
    cop2: { shirt: '#1e3a8a', pants: '#111827', skin: '#f1c9a5', hair: '#3b2414', cap: '#111827', uniform: true },
    nurse: { shirt: '#5eead4', pants: '#5eead4', skin: '#f1c9a5', hair: '#3b2414' },
    doctor: { shirt: '#f8fafc', pants: '#334155', skin: '#8d5a3b', hair: '#111' },
    dealer: { shirt: '#f8fafc', pants: '#111', skin: '#e0b58f', hair: '#111' },
    dealer2: { shirt: '#f8fafc', pants: '#111', skin: '#5c3a24', hair: '#111' },
    guard: { shirt: '#111', pants: '#111', skin: '#8d5a3b', hair: '#111' },
    gambler: { shirt: '#7c3aed', pants: '#1f2937', skin: '#f1c9a5', hair: '#8a8a8a' },
    gambler2: { shirt: '#be123c', pants: '#111', skin: '#c68c5f', hair: '#1b1208' },
    teller: { shirt: '#0ea5e9', pants: '#1f2937', skin: '#f5d6bd', hair: '#a0522d' },
    jeweler: { shirt: '#eab308', pants: '#111', skin: '#e0b58f', hair: '#8a8a8a' },
    courier: { shirt: '#a855f7', pants: '#1f2937', skin: '#c68c5f', hair: '#1b1208' },
    waitress: { shirt: '#ef4444', pants: '#111', skin: '#f1c9a5', hair: '#c9a26b' },
    shopper: { shirt: '#2563eb', pants: '#1e3a8a', skin: '#f5d6bd', hair: '#3b2414' },
    shopper2: { shirt: '#db2777', pants: '#374151', skin: '#8d5a3b', hair: '#111' },
    bartender: { shirt: '#111', pants: '#111', skin: '#f1c9a5', hair: '#6b4423' },
  };

  const INTERIORS = (W.INTERIORS = {
    home: {
      w: 16, h: 11, floor: 'wood', wall: '#d9cbb3', door: 7, name: 'Your Apartment',
      objects: [
        o('rug', 5, 5, 6, 3, { solid: false }),
        o('bed', 1, 1, 3, 4, { action: 'sleep', label: 'Sleep' }),
        o('nightstand', 4, 1, 1, 1),
        o('wardrobe', 5, 1, 3, 1),
        o('kitchen', 9, 1, 6, 1, { action: 'kitchen', label: 'Make coffee (free)' }),
        o('fridge', 15 - 1, 2, 1, 1),
        o('table', 10, 4, 2, 2, { action: null }),
        o('sofa', 5, 7.3, 4, 1.2),
        o('tv', 5.5, 5.2, 3, 0.4),
        o('desk', 12, 8, 3, 1, { action: 'laptop', label: 'Laptop: save game & stats' }),
        o('safe', 1, 8, 1, 1, { action: 'stash', label: 'Stash safe' }),
        o('plant', 14, 5, 1, 1),
      ],
      npcs: [],
    },
    market: {
      w: 20, h: 13, floor: 'tile', wall: '#e8e4d8', door: 9, name: 'FreshMart',
      objects: [
        o('fridges', 1, 1, 1, 8),
        o('shelf', 3, 2.5, 11, 1, { goods: 1 }), o('shelf', 3, 5, 11, 1, { goods: 2 }), o('shelf', 3, 7.5, 11, 1, { goods: 3 }),
        o('produce', 3, 0.6, 6, 1),
        o('counter', 12, 10, 2.6, 1, { action: 'cashier', label: 'Cash register (shift)' }),
        o('counter', 15.5, 10, 2.6, 1),
        o('officewall', 15, 1, 0.3, 5),
        o('desk', 17, 1.5, 2, 1, { action: 'manager', label: 'Manager: jobs & info' }),
        o('safe', 18.2, 4.5, 1, 1, { action: 'marketSafe', label: 'Safe', heistOnly: true }),
        o('alarm', 1, 11, 0.6, 0.6, { action: 'alarm', label: 'Alarm panel', heistOnly: true, solid: false }),
        o('plant', 18.5, 11, 1, 1),
      ],
      npcs: [npc(17, 9.5, Math.PI / 2, LOOK.clerk, 'Cashier'), npc(18, 1.05, Math.PI / 2, LOOK.sales, 'Manager'), npc(7, 4, 0, LOOK.shopper), npc(10, 6.6, Math.PI, LOOK.shopper2), npc(5, 9.3, 0, LOOK.shopper)],
    },
    hardware: {
      w: 12, h: 10, floor: 'concrete', wall: '#d7c8a8', door: 5, name: 'Bakker Gereedschap',
      objects: [
        o('toolwall', 1, 1, 10, 1), o('shelf', 1, 3.5, 4, 1, { goods: 4 }), o('shelf', 7, 3.5, 4, 1, { goods: 4 }),
        o('counter', 4, 6.5, 4, 1, { action: 'shop', label: 'Buy tools' }),
        o('crate', 10, 7, 1, 1), o('crate', 1, 7, 1, 1),
      ],
      npcs: [npc(6, 5.8, Math.PI / 2, LOOK.tools, 'Henk')],
    },
    dealer: {
      w: 16, h: 10, floor: 'marble', wall: '#cfd6dd', door: 7, name: 'Van Dam Autos',
      objects: [
        o('showcar', 1.5, 4, 3, 1.6, { color: '#e11d48' }), o('showcar', 6, 4, 3, 1.6, { color: '#0f172a' }),
        o('desk', 11, 1.5, 3, 1, { action: 'buycar', label: 'Buy / repair a car' }),
        o('plant', 1, 1, 1, 1), o('plant', 14, 8, 1, 1), o('chair', 11.5, 3, 0.8, 0.8, { solid: false }), o('chair', 13, 3, 0.8, 0.8, { solid: false }),
      ],
      npcs: [npc(12.5, 0.9, Math.PI / 2, LOOK.sales, 'Mr. van Dam')],
    },
    police: {
      w: 22, h: 14, floor: 'lino', wall: '#c7cfd8', door: 10, name: 'Politiebureau',
      objects: [
        o('counter', 8, 8, 6, 1, { action: 'policeDesk', label: 'Front desk: exam / jobs' }),
        o('desk', 1, 1.5, 2, 1), o('desk', 4, 1.5, 2, 1), o('desk', 1, 4.5, 2, 1), o('desk', 4, 4.5, 2, 1),
        o('cell', 14, 1, 2.5, 4), o('cell', 16.5, 1, 2.5, 4), o('cell', 19, 1, 2.5, 4),
        o('locker', 1, 10, 2, 2.5, { action: 'locker', label: 'Locker: go on / off duty' }),
        o('chair', 15, 11, 0.8, 0.8), o('chair', 16.2, 11, 0.8, 0.8), o('chair', 17.4, 11, 0.8, 0.8),
        o('plant', 20, 11, 1, 1), o('board', 8, 0.5, 4, 0.5, { solid: false }),
      ],
      npcs: [npc(11, 7.4, Math.PI / 2, LOOK.cop, 'Desk officer'), npc(2, 1, Math.PI / 2, LOOK.cop2), npc(5, 4, Math.PI / 2, LOOK.cop), npc(13, 6, Math.PI, LOOK.cop2)],
    },
    hospital: {
      w: 16, h: 10, floor: 'lino2', wall: '#e5ecef', door: 7, name: 'St. Lucas Hospital',
      objects: [
        o('counter', 5, 6, 5, 1, { action: 'reception', label: 'Reception' }),
        o('hbed', 1, 1, 1.5, 2.6), o('hbed', 4, 1, 1.5, 2.6), o('hbed', 7, 1, 1.5, 2.6), o('hbed', 10, 1, 1.5, 2.6), o('hbed', 13, 1, 1.5, 2.6),
        o('chair', 1, 8, 0.8, 0.8), o('chair', 2, 8, 0.8, 0.8), o('plant', 14, 8, 1, 1),
      ],
      npcs: [npc(7.5, 5.4, Math.PI / 2, LOOK.nurse, 'Nurse'), npc(9, 4, 0, LOOK.doctor, 'Dr. Bos')],
    },
    casino: {
      w: 28, h: 18, floor: 'carpet', wall: '#3b1d3f', door: 13, name: 'Grand Lion Casino',
      objects: [
        ...[2, 4, 6, 8].map((y, i) => o('slot', 1, y, 1, 1, { action: 'slots', label: 'Slot machine "Lucky Lion"' })),
        ...[2, 4, 6, 8].map((y) => o('slot', 3, y, 1, 1, { action: 'slots', label: 'Slot machine "Golden 7s"', flip: true })),
        ...[11, 13].map((y) => o('slot', 1, y, 1, 1, { action: 'slots', label: 'Slot machine "Diamond Rush"' })),
        o('bjtable', 7, 2, 4, 2.2, { action: 'blackjack', label: 'Blackjack table (€10 – €500)' }),
        o('bjtable', 13, 2, 4, 2.2, { action: 'blackjack', label: 'Blackjack table (€10 – €500)' }),
        o('roulette', 7, 7, 5, 2.4, { action: 'roulette', label: 'Roulette (€5 – €1000)' }),
        o('roulette', 14, 7, 5, 2.4, { action: 'roulette', label: 'Roulette (€5 – €1000)' }),
        o('baccarat', 21, 2, 4, 2.4, { action: 'baccarat', label: 'Baccarat (€10 – €1000)' }),
        ...[20, 22, 24].map((x) => o('vpoker', x, 7, 1, 1, { action: 'poker', label: 'Video Poker – Jacks or Better' })),
        o('bar', 19, 11, 7, 1.2, { action: 'bar', label: 'Bar' }),
        o('cage', 7, 12, 5, 1.6, { action: 'cage', label: 'Cashier & house rules' }),
        o('pillar', 6, 15, 1, 1), o('pillar', 21, 15, 1, 1), o('plant', 1, 16, 1, 1), o('plant', 26, 16, 1, 1),
      ],
      npcs: [npc(9, 1.5, Math.PI / 2, LOOK.dealer, 'Dealer'), npc(15, 1.5, Math.PI / 2, LOOK.dealer2, 'Dealer'), npc(9.5, 6.4, Math.PI / 2, LOOK.dealer2, 'Croupier'), npc(16.5, 6.4, Math.PI / 2, LOOK.dealer, 'Croupier'),
        npc(23, 1.5, Math.PI / 2, LOOK.dealer, 'Dealer'), npc(22.5, 10.4, Math.PI / 2, LOOK.bartender, 'Bartender'), npc(9.5, 11.6, Math.PI / 2, LOOK.sales, 'Cashier'),
        npc(11.6, 16.5, -Math.PI / 2, LOOK.guard, 'Security'), npc(15.4, 16.5, -Math.PI / 2, LOOK.guard, 'Security'),
        npc(8.3, 4.8, -Math.PI / 2, LOOK.gambler), npc(15.5, 4.8, -Math.PI / 2, LOOK.gambler2), npc(2.5, 6.5, 0, LOOK.gambler2), npc(16, 9.9, -Math.PI / 2, LOOK.gambler)],
    },
    bank: {
      w: 18, h: 11, floor: 'marble', wall: '#d9dde3', door: 8, name: 'Nationale Bank',
      objects: [
        o('tellers', 2, 3.5, 10, 1, { action: 'teller', label: 'Teller: deposit / withdraw' }),
        o('vault', 13.5, 0.6, 3, 2.6, { action: 'vault', label: 'Vault door', heistOnly: true }),
        o('rail', 13, 3.5, 0.3, 4),
        o('atm', 16, 8, 1, 1, { action: 'teller', label: 'ATM' }),
        o('chair', 2, 7, 0.8, 0.8), o('chair', 3, 7, 0.8, 0.8), o('chair', 4, 7, 0.8, 0.8),
        o('alarm', 1, 9.5, 0.6, 0.6, { action: 'alarm', label: 'Alarm panel', heistOnly: true, solid: false }),
        o('plant', 7, 7, 1, 1),
      ],
      npcs: [npc(4, 2.8, Math.PI / 2, LOOK.teller, 'Teller'), npc(8, 2.8, Math.PI / 2, LOOK.teller), npc(15, 6.5, Math.PI, LOOK.guard, 'Guard')],
    },
    jewelry: {
      w: 12, h: 9, floor: 'marble2', wall: '#efe6d5', door: 5, name: 'Goud & Co',
      objects: [
        o('case', 1, 2, 2.5, 1, { action: 'jcase', label: 'Display case', heistOnly: true }),
        o('case', 4.5, 2, 2.5, 1, { action: 'jcase', label: 'Display case', heistOnly: true }),
        o('case', 8, 2, 2.5, 1, { action: 'jcase', label: 'Display case', heistOnly: true }),
        o('case', 1, 5, 2.5, 1, { action: 'jcase', label: 'Display case', heistOnly: true }),
        o('case', 8, 5, 2.5, 1, { action: 'jcase', label: 'Display case', heistOnly: true }),
        o('counter', 4.5, 5, 2.5, 1, { action: 'jeweler', label: 'Jeweler' }),
        o('alarm', 0.6, 7.6, 0.6, 0.6, { action: 'alarm', label: 'Alarm panel', heistOnly: true, solid: false }),
      ],
      npcs: [npc(5.7, 4.4, Math.PI / 2, LOOK.jeweler, 'Jeweler')],
    },
    depot: {
      w: 16, h: 10, floor: 'concrete', wall: '#c9b9a0', door: 7, name: 'SwiftParcel Depot',
      objects: [
        o('conveyor', 1, 1.5, 14, 1),
        o('parcels', 1, 4, 3, 2), o('parcels', 5, 4, 3, 2), o('parcels', 12, 4, 3, 2),
        o('desk', 9, 6.5, 3, 1, { action: 'dispatch', label: 'Dispatch desk: courier job' }),
        o('van', 1, 7, 3, 1.5, { solid: true }),
      ],
      npcs: [npc(10.5, 5.8, Math.PI / 2, LOOK.courier, 'Dispatcher'), npc(3, 3.2, Math.PI / 2, LOOK.courier), npc(13, 3.2, -Math.PI / 2, LOOK.courier)],
    },
    diner: {
      w: 14, h: 9, floor: 'checker', wall: '#f3e3c3', door: 6, name: "Joe's Diner",
      objects: [
        o('counter', 3, 1.5, 8, 1, { action: 'diner', label: 'Order food' }),
        o('booth', 1, 4, 2, 2), o('booth', 4, 4, 2, 2), o('booth', 8, 4, 2, 2), o('booth', 11, 4, 2, 2),
        o('stool', 4, 3, 0.6, 0.6, { solid: false }), o('stool', 6, 3, 0.6, 0.6, { solid: false }), o('stool', 8, 3, 0.6, 0.6, { solid: false }),
        o('jukebox', 12, 1, 1, 1),
      ],
      npcs: [npc(6, 0.9, Math.PI / 2, LOOK.waitress, 'Joe'), npc(2, 5, 0, LOOK.shopper), npc(9, 5, 0, LOOK.shopper2)],
    },
  });

  /* ------------------------------------------------ rendering of furniture */
  const draw = {};
  const px = (v) => v * TS;
  function box(c, x, y, w, h, fill, edge, r = 3) {
    c.fillStyle = 'rgba(0,0,0,0.25)'; U.roundRect(c, x + 3, y + 4, w, h, r); c.fill();
    c.fillStyle = fill; U.roundRect(c, x, y, w, h, r); c.fill();
    if (edge) { c.strokeStyle = edge; c.lineWidth = 1.5; c.stroke(); }
  }
  draw.rug = (c, x, y, w, h) => { c.fillStyle = '#7a2e2e'; c.fillRect(x, y, w, h); c.strokeStyle = '#d9b26a'; c.lineWidth = 3; c.strokeRect(x + 6, y + 6, w - 12, h - 12); c.strokeRect(x + 14, y + 14, w - 28, h - 28); };
  draw.bed = (c, x, y, w, h) => { box(c, x, y, w, h, '#6b4a2e'); c.fillStyle = '#e2e8f0'; c.fillRect(x + 4, y + 4, w - 8, h - 8); c.fillStyle = '#3b5b8a'; c.fillRect(x + 4, y + h * 0.35, w - 8, h * 0.62); c.fillStyle = '#fff'; U.roundRect(c, x + 8, y + 8, w / 2 - 12, 22, 6); c.fill(); U.roundRect(c, x + w / 2 + 4, y + 8, w / 2 - 12, 22, 6); c.fill(); };
  draw.nightstand = (c, x, y, w, h) => { box(c, x + 2, y + 2, w - 4, h - 4, '#7a5534'); c.fillStyle = '#fde68a'; c.beginPath(); c.arc(x + w / 2, y + h / 2, 7, 0, 7); c.fill(); };
  draw.wardrobe = (c, x, y, w, h) => { box(c, x, y, w, h, '#5c3d24'); c.strokeStyle = '#3d2817'; c.beginPath(); c.moveTo(x + w / 2, y); c.lineTo(x + w / 2, y + h); c.stroke(); };
  draw.kitchen = (c, x, y, w, h) => { box(c, x, y, w, h, '#cbd5e1', '#94a3b8'); c.fillStyle = '#1f2937'; [0.15, 0.3].forEach((f) => { c.beginPath(); c.arc(x + w * f, y + h / 2, 8, 0, 7); c.fill(); }); c.fillStyle = '#e2e8f0'; c.fillRect(x + w * 0.55, y + 5, 40, h - 10); c.strokeStyle = '#64748b'; c.strokeRect(x + w * 0.55, y + 5, 40, h - 10); c.fillStyle = '#111'; c.fillRect(x + w * 0.85, y + 4, 18, 14); };
  draw.fridge = (c, x, y, w, h) => box(c, x + 2, y, w - 4, h * 1.4, '#e5e7eb', '#9ca3af');
  draw.table = (c, x, y, w, h) => { box(c, x, y, w, h, '#8b5e3c'); c.fillStyle = '#a0522d'; [[x - 10, y + 10], [x + w + 2, y + 10], [x - 10, y + h - 22], [x + w + 2, y + h - 22]].forEach(([a, b]) => { c.fillRect(a, b, 8, 12); }); c.fillStyle = '#fff'; c.beginPath(); c.arc(x + w / 2, y + h / 2, 8, 0, 7); c.fill(); };
  draw.sofa = (c, x, y, w, h) => { box(c, x, y, w, h, '#475569', null, 6); c.fillStyle = '#64748b'; c.fillRect(x + 6, y + 8, w - 12, h - 10); c.fillStyle = '#334155'; c.fillRect(x + w / 2 - 1, y + 8, 2, h - 10); };
  draw.tv = (c, x, y, w, h) => { c.fillStyle = '#111'; c.fillRect(x, y, w, Math.max(6, h)); c.fillStyle = '#1e3a5f'; c.fillRect(x + 2, y + 1, w - 4, 3); };
  draw.desk = (c, x, y, w, h, ob) => { box(c, x, y, w, h, '#7c5a3a'); c.fillStyle = '#111'; c.fillRect(x + w / 2 - 12, y + 4, 24, 15); c.fillStyle = '#38bdf8'; c.fillRect(x + w / 2 - 10, y + 6, 20, 11); c.fillStyle = '#f1f5f9'; c.fillRect(x + 6, y + 8, 14, 10); };
  draw.safe = (c, x, y, w, h) => { box(c, x + 2, y + 2, w - 4, h - 4, '#374151', '#111'); c.strokeStyle = '#9ca3af'; c.lineWidth = 2; c.beginPath(); c.arc(x + w / 2, y + h / 2, 7, 0, 7); c.stroke(); c.fillStyle = '#9ca3af'; c.fillRect(x + w / 2 - 1, y + h / 2 - 7, 2, 5); };
  draw.plant = (c, x, y, w, h) => { c.fillStyle = '#7c4a2a'; c.beginPath(); c.arc(x + w / 2, y + h / 2, 10, 0, 7); c.fill(); for (let i = 0; i < 7; i++) { const a = i * 0.9; c.fillStyle = i % 2 ? '#2f7a32' : '#3f9a3a'; c.beginPath(); c.ellipse(x + w / 2 + Math.cos(a) * 8, y + h / 2 + Math.sin(a) * 8, 9, 4, a, 0, 7); c.fill(); } };
  const GOODS = [['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#f8fafc'], ['#a16207', '#fde68a', '#f97316', '#7c2d12'], ['#0ea5e9', '#e11d48', '#a3e635', '#fbbf24', '#6366f1'], ['#f472b6', '#c084fc', '#fef08a', '#67e8f9'], ['#6b7280', '#f97316', '#1f2937', '#fbbf24', '#ef4444']];
  draw.shelf = (c, x, y, w, h, ob) => { box(c, x, y, w, h, '#9ca3af', '#6b7280', 2); const g = GOODS[(ob.goods || 0) % GOODS.length]; for (let i = x + 4; i < x + w - 8; i += 9) { c.fillStyle = g[Math.floor(i / 9) % g.length]; c.fillRect(i, y + 3, 7, h / 2 - 4); c.fillStyle = g[Math.floor(i / 7 + 2) % g.length]; c.fillRect(i, y + h / 2 + 1, 7, h / 2 - 4); } };
  draw.fridges = (c, x, y, w, h) => { box(c, x, y, w, h, '#dbeafe', '#93c5fd', 2); for (let j = y + 6; j < y + h - 6; j += 12) { c.fillStyle = ['#fef08a', '#fff', '#bfdbfe', '#fca5a5'][(j / 12) % 4 | 0]; c.fillRect(x + 6, j, w - 12, 8); } };
  draw.produce = (c, x, y, w, h) => { box(c, x, y, w, h, '#a16207'); for (let i = 0; i < w / 10; i++) { c.fillStyle = ['#ef4444', '#22c55e', '#f59e0b', '#a855f7', '#fde047'][i % 5]; c.beginPath(); c.arc(x + 6 + i * 10, y + h / 2, 5, 0, 7); c.fill(); } };
  draw.counter = (c, x, y, w, h) => { box(c, x, y, w, h, '#57534e', '#292524', 3); c.fillStyle = '#d6d3d1'; c.fillRect(x + 3, y + 3, w - 6, 6); c.fillStyle = '#111'; c.fillRect(x + w - 26, y + 10, 20, 14); c.fillStyle = '#22c55e'; c.fillRect(x + w - 24, y + 12, 16, 5); };
  draw.officewall = (c, x, y, w, h) => { c.fillStyle = '#b8b2a5'; c.fillRect(x, y, Math.max(8, w), h); };
  draw.alarm = (c, x, y, w, h) => { c.fillStyle = '#e5e7eb'; c.fillRect(x, y, w, h); c.fillStyle = '#111'; c.fillRect(x + 3, y + 3, w - 6, 6); c.fillStyle = (Math.floor(performance.now() / 500) % 2) ? '#ef4444' : '#22c55e'; c.beginPath(); c.arc(x + w - 5, y + h - 5, 2.5, 0, 7); c.fill(); };
  draw.toolwall = (c, x, y, w, h) => { box(c, x, y, w, h, '#8b6f47', '#5c4630', 2); for (let i = x + 6; i < x + w - 10; i += 16) { c.fillStyle = ['#ef4444', '#f97316', '#9ca3af', '#facc15', '#2563eb'][((i - x) / 16) % 5 | 0]; c.fillRect(i, y + 4, 4, h - 8); c.fillStyle = '#333'; c.fillRect(i - 3, y + 4, 10, 5); } };
  draw.crate = (c, x, y, w, h) => { box(c, x + 2, y + 2, w - 4, h - 4, '#a0703c', '#6b4a24', 1); c.strokeStyle = '#6b4a24'; c.beginPath(); c.moveTo(x + 2, y + 2); c.lineTo(x + w - 2, y + h - 2); c.moveTo(x + w - 2, y + 2); c.lineTo(x + 2, y + h - 2); c.stroke(); };
  draw.showcar = (c, x, y, w, h, ob) => { c.fillStyle = 'rgba(255,255,255,0.08)'; c.beginPath(); c.ellipse(x + w / 2, y + h / 2, w / 2 + 14, h / 2 + 12, 0, 0, 7); c.fill(); W.drawCar(c, x + w / 2, y + h / 2, 0, { len: w, wid: h * 0.9, color: ob.color }); };
  draw.chair = (c, x, y, w, h) => { box(c, x, y, w, h, '#334155', null, 4); };
  draw.cell = (c, x, y, w, h) => { c.fillStyle = '#9ca3af'; c.fillRect(x, y, w, h); c.fillStyle = '#d1d5db'; c.fillRect(x + 4, y + 4, w - 8, h - 8); c.fillStyle = '#475569'; c.fillRect(x + 6, y + 6, w - 12, 18); c.strokeStyle = '#1f2937'; c.lineWidth = 2; for (let i = x + 4; i < x + w; i += 7) { c.beginPath(); c.moveTo(i, y + h - 6); c.lineTo(i, y + h); c.stroke(); } };
  draw.locker = (c, x, y, w, h) => { box(c, x, y, w, h, '#64748b', '#334155', 2); for (let j = y + 4; j < y + h - 4; j += 14) { c.strokeStyle = '#334155'; c.strokeRect(x + 3, j, w - 6, 12); c.fillStyle = '#cbd5e1'; c.fillRect(x + w - 10, j + 5, 4, 2); } };
  draw.board = (c, x, y, w, h) => { c.fillStyle = '#1e293b'; c.fillRect(x, y, w, Math.max(6, h)); c.fillStyle = '#f8fafc'; for (let i = 0; i < 5; i++) c.fillRect(x + 6 + i * 24, y + 2, 16, 3); };
  draw.hbed = (c, x, y, w, h) => { box(c, x, y, w, h, '#cbd5e1', '#94a3b8'); c.fillStyle = '#f8fafc'; c.fillRect(x + 4, y + 4, w - 8, 16); c.fillStyle = '#7dd3fc'; c.fillRect(x + 4, y + 24, w - 8, h - 28); };
  draw.slot = (c, x, y, w, h, ob) => {
    box(c, x + 1, y + 1, w - 2, h - 2, '#7f1d1d', '#facc15', 4);
    c.fillStyle = '#111'; c.fillRect(x + 5, y + 5, w - 10, 12);
    const t = performance.now() / 300;
    ['#ef4444', '#facc15', '#22c55e'].forEach((col, i) => { c.fillStyle = (Math.floor(t + i + x) % 2) ? col : '#fff'; c.fillRect(x + 6 + i * 7, y + 7, 5, 8); });
    c.fillStyle = '#fde047'; c.beginPath(); c.arc(x + w / 2, y + h - 7, 3, 0, 7); c.fill();
  };
  draw.bjtable = (c, x, y, w, h) => {
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(x + w / 2 + 4, y + 6, w / 2, h, 0, 0, Math.PI); c.fill();
    c.fillStyle = '#5b3a1e'; c.beginPath(); c.ellipse(x + w / 2, y, w / 2, h, 0, 0, Math.PI); c.fill();
    c.fillStyle = '#0f6b3a'; c.beginPath(); c.ellipse(x + w / 2, y, w / 2 - 6, h - 6, 0, 0, Math.PI); c.fill();
    c.strokeStyle = '#facc15'; c.lineWidth = 1; c.beginPath(); c.ellipse(x + w / 2, y, w / 2 - 22, h - 24, 0, 0, Math.PI); c.stroke();
    for (let i = 0; i < 5; i++) { const a = 0.35 + i * 0.6; c.strokeStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.arc(x + w / 2 + Math.cos(a) * (w / 2 - 16), y + Math.sin(a) * (h - 16), 6, 0, 7); c.stroke(); }
    c.fillStyle = '#fff'; c.fillRect(x + w / 2 - 8, y + 6, 7, 10); c.fillRect(x + w / 2 + 2, y + 6, 7, 10);
  };
  draw.roulette = (c, x, y, w, h) => {
    box(c, x, y, w, h, '#5b3a1e', null, 10);
    c.fillStyle = '#0f6b3a'; U.roundRect(c, x + 5, y + 5, w - 10, h - 10, 8); c.fill();
    // betting grid
    for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) { c.fillStyle = (i + j) % 2 ? '#b91c1c' : '#111'; c.fillRect(x + 50 + i * 8, y + 14 + j * 8, 7, 7); }
    c.fillStyle = '#15803d'; c.fillRect(x + 42, y + 14, 7, 23);
    // wheel
    const cx = x + 25, cy = y + h / 2, a = performance.now() / 900;
    c.fillStyle = '#3f2a14'; c.beginPath(); c.arc(cx, cy, 18, 0, 7); c.fill();
    for (let i = 0; i < 18; i++) { c.fillStyle = i === 0 ? '#16a34a' : i % 2 ? '#b91c1c' : '#111'; c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, 15, a + i * 0.349, a + (i + 1) * 0.349); c.fill(); }
    c.fillStyle = '#d4af37'; c.beginPath(); c.arc(cx, cy, 5, 0, 7); c.fill();
  };
  draw.baccarat = (c, x, y, w, h) => { box(c, x, y, w, h, '#5b3a1e', null, 30); c.fillStyle = '#7f1d1d'; U.roundRect(c, x + 6, y + 6, w - 12, h - 12, 26); c.fill(); c.strokeStyle = '#facc15'; c.strokeRect(x + 30, y + 20, w - 60, h - 40); c.fillStyle = '#facc15'; c.font = 'bold 9px Georgia'; c.textAlign = 'center'; c.fillText('BACCARAT', x + w / 2, y + h / 2 + 3); };
  draw.vpoker = (c, x, y, w, h) => { box(c, x + 1, y + 1, w - 2, h - 2, '#1e3a8a', '#93c5fd', 3); c.fillStyle = '#0b1530'; c.fillRect(x + 5, y + 5, w - 10, 13); c.fillStyle = '#fff'; for (let i = 0; i < 5; i++) c.fillRect(x + 6 + i * 4, y + 8, 3, 6); };
  draw.bar = (c, x, y, w, h) => { box(c, x, y, w, h, '#3f2a14', '#d4af37', 6); for (let i = x + 12; i < x + w - 8; i += 22) { c.fillStyle = ['#fbbf24', '#ef4444', '#a7f3d0'][(i / 22) % 3 | 0]; c.beginPath(); c.arc(i, y + h / 2, 4, 0, 7); c.fill(); } };
  draw.cage = (c, x, y, w, h) => { box(c, x, y, w, h, '#78350f', '#d4af37', 3); c.strokeStyle = '#d4af37'; for (let i = x + 4; i < x + w; i += 8) { c.beginPath(); c.moveTo(i, y); c.lineTo(i, y + 10); c.stroke(); } c.fillStyle = '#facc15'; c.font = 'bold 9px Georgia'; c.textAlign = 'center'; c.fillText('CASHIER', x + w / 2, y + h - 10); };
  draw.pillar = (c, x, y, w, h) => { c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.arc(x + w / 2 + 3, y + h / 2 + 3, 14, 0, 7); c.fill(); c.fillStyle = '#d4af37'; c.beginPath(); c.arc(x + w / 2, y + h / 2, 14, 0, 7); c.fill(); c.fillStyle = '#b8902a'; c.beginPath(); c.arc(x + w / 2, y + h / 2, 9, 0, 7); c.fill(); };
  draw.tellers = (c, x, y, w, h) => { box(c, x, y, w, h, '#6b4f3a', '#3b2a1f', 2); c.fillStyle = 'rgba(186,230,253,0.5)'; c.fillRect(x, y - 4, w, 4); for (let i = x + 20; i < x + w; i += 64) { c.fillStyle = '#111'; c.fillRect(i, y + 8, 20, 12); } };
  draw.vault = (c, x, y, w, h) => { c.fillStyle = '#4b5563'; c.fillRect(x, y, w, h); c.fillStyle = '#9ca3af'; c.beginPath(); c.arc(x + w / 2, y + h / 2, Math.min(w, h) / 2 - 4, 0, 7); c.fill(); c.strokeStyle = '#374151'; c.lineWidth = 4; c.stroke(); c.lineWidth = 3; for (let i = 0; i < 6; i++) { const a = i * 1.047; c.beginPath(); c.moveTo(x + w / 2, y + h / 2); c.lineTo(x + w / 2 + Math.cos(a) * 18, y + h / 2 + Math.sin(a) * 18); c.stroke(); } c.fillStyle = '#e5e7eb'; c.beginPath(); c.arc(x + w / 2, y + h / 2, 6, 0, 7); c.fill(); };
  draw.rail = (c, x, y, w, h) => { c.fillStyle = '#d4af37'; c.fillRect(x, y, 5, h); };
  draw.atm = (c, x, y, w, h) => { box(c, x + 2, y + 2, w - 4, h - 4, '#0f172a', '#0ea5e9', 3); c.fillStyle = '#38bdf8'; c.fillRect(x + 8, y + 6, w - 16, 9); };
  draw.case = (c, x, y, w, h, ob) => { box(c, x, y, w, h, '#e5e7eb', '#9ca3af', 2); c.fillStyle = ob.broken ? 'rgba(80,80,80,0.6)' : 'rgba(186,230,253,0.55)'; c.fillRect(x + 3, y + 3, w - 6, h - 6); if (!ob.broken) for (let i = x + 8; i < x + w - 6; i += 12) { c.fillStyle = (i / 12) % 2 ? '#facc15' : '#e5e7eb'; c.beginPath(); c.arc(i, y + h / 2, 3, 0, 7); c.fill(); } };
  draw.conveyor = (c, x, y, w, h) => { box(c, x, y, w, h, '#1f2937', null, 2); const t = (performance.now() / 40) % 12; c.strokeStyle = '#4b5563'; for (let i = x + t; i < x + w; i += 12) { c.beginPath(); c.moveTo(i, y + 2); c.lineTo(i, y + h - 2); c.stroke(); } for (let i = 0; i < 6; i++) { c.fillStyle = '#c08a4a'; c.fillRect(x + ((i * 80 + performance.now() / 30) % (w - 20)), y + 6, 18, h - 12); } };
  draw.parcels = (c, x, y, w, h) => { for (let i = 0; i < 6; i++) box(c, x + (i % 3) * (w / 3) + 2, y + Math.floor(i / 3) * (h / 2) + 2, w / 3 - 4, h / 2 - 4, i % 2 ? '#c08a4a' : '#a8743c', '#7a5520', 1); };
  draw.van = (c, x, y, w, h) => W.drawCar(c, x + w / 2, y + h / 2, 0, { len: w, wid: h, color: '#f8fafc', kind: 'van' });
  draw.booth = (c, x, y, w, h) => { box(c, x, y, w, 10, '#b91c1c'); box(c, x, y + h - 10, w, 10, '#b91c1c'); box(c, x + 6, y + 14, w - 12, h - 28, '#e5e7eb', '#9ca3af'); };
  draw.stool = (c, x, y, w, h) => { c.fillStyle = '#b91c1c'; c.beginPath(); c.arc(x + w / 2, y + h / 2, 7, 0, 7); c.fill(); };
  draw.jukebox = (c, x, y, w, h) => { box(c, x + 2, y + 2, w - 4, h - 4, '#7c3aed', '#f472b6', 8); };

  /* ------------------------------------------------ floors */
  function floor(c, kind, w, h, rng) {
    const W2 = w * TS, H2 = h * TS;
    const fills = { wood: '#9a6b43', tile: '#e7e5df', carpet: '#5a1530', marble: '#e9e6e0', marble2: '#f1ece2', concrete: '#9ca3a5', lino: '#cfd6cf', lino2: '#dfe8ea', checker: '#f5f5f5' };
    c.fillStyle = fills[kind] || '#ccc'; c.fillRect(0, 0, W2, H2);
    if (kind === 'wood') { for (let y = 0; y < H2; y += 12) { c.fillStyle = y % 24 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.04)'; c.fillRect(0, y, W2, 12); c.strokeStyle = 'rgba(60,30,10,0.25)'; c.beginPath(); c.moveTo(0, y); c.lineTo(W2, y); c.stroke(); for (let x = (y * 7) % 90; x < W2; x += 90) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 12); c.stroke(); } } }
    if (kind === 'tile' || kind === 'lino' || kind === 'lino2') { c.strokeStyle = 'rgba(0,0,0,0.08)'; for (let i = 0; i < W2; i += 32) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, H2); c.stroke(); } for (let j = 0; j < H2; j += 32) { c.beginPath(); c.moveTo(0, j); c.lineTo(W2, j); c.stroke(); } }
    if (kind === 'checker') for (let j = 0; j < H2; j += 24) for (let i = 0; i < W2; i += 24) if (((i + j) / 24) % 2) { c.fillStyle = '#1f2937'; c.fillRect(i, j, 24, 24); }
    if (kind === 'carpet') { for (let j = 0; j < H2; j += 40) for (let i = 0; i < W2; i += 40) { c.fillStyle = 'rgba(212,175,55,0.18)'; c.beginPath(); c.moveTo(i + 20, j + 4); c.lineTo(i + 36, j + 20); c.lineTo(i + 20, j + 36); c.lineTo(i + 4, j + 20); c.closePath(); c.fill(); c.fillStyle = 'rgba(0,0,0,0.15)'; c.beginPath(); c.arc(i + 20, j + 20, 4, 0, 7); c.fill(); } }
    if (kind === 'marble' || kind === 'marble2') { c.strokeStyle = 'rgba(120,110,100,0.12)'; for (let i = 0; i < 40; i++) { c.beginPath(); const sx = rng() * W2, sy = rng() * H2; c.moveTo(sx, sy); c.bezierCurveTo(sx + 30, sy + rng() * 30, sx + 60, sy - 20, sx + 90, sy + rng() * 40); c.stroke(); } c.strokeStyle = 'rgba(0,0,0,0.07)'; for (let i = 0; i < W2; i += 64) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, H2); c.stroke(); } for (let j = 0; j < H2; j += 64) { c.beginPath(); c.moveTo(0, j); c.lineTo(W2, j); c.stroke(); } }
    if (kind === 'concrete') for (let i = 0; i < 300; i++) { c.fillStyle = 'rgba(0,0,0,0.06)'; c.fillRect(rng() * W2, rng() * H2, 2, 2); }
  }

  /* ------------------------------------------------ Interior scene object */
  const RS = 2;
  W.makeInterior = function (id, building) {
    const def = INTERIORS[id];
    const sc = { id, def, building, w: def.w * TS, h: def.h * TS, canvas: null, objects: def.objects.map((ob) => Object.assign({}, ob)) };
    const doorX = def.door;
    sc.doorRect = { x: doorX * TS, y: (def.h - 0.5) * TS, w: 2 * TS, h: TS };
    sc.spawn = { x: (doorX + 1) * TS, y: (def.h - 1.2) * TS };
    sc.solidPx = (px, py) => {
      if (px < TS * 0.5 || py < TS * 0.5 || px > sc.w - TS * 0.5) return true;
      if (py > sc.h - TS * 0.5) return !(px > doorX * TS + 4 && px < (doorX + 2) * TS - 4) || py > sc.h + 10;
      return false;
    };
    sc.rects = () => {
      const r = sc.objects.filter((ob) => ob.solid).map((ob) => ({ x: px(ob.x), y: px(ob.y), w: px(ob.w), h: px(ob.h) }));
      if (!sc.hideNPCs) sc.npcs.forEach((n) => r.push({ x: n.x - 7, y: n.y - 7, w: 14, h: 14 }));
      return r;
    };
    sc.render = function () {
      const cv = document.createElement('canvas');
      cv.width = sc.w * RS; cv.height = sc.h * RS;
      const c = cv.getContext('2d'); c.scale(RS, RS);
      const rng = U.seeded(id.length * 999);
      floor(c, def.floor, def.w, def.h, rng);
      // walls (thick border w/ top highlight), door gap
      const wall = def.wall, wt = TS * 0.5;
      c.fillStyle = U.shade(wall, -0.25);
      c.fillRect(0, 0, sc.w, wt); c.fillRect(0, 0, wt, sc.h); c.fillRect(sc.w - wt, 0, wt, sc.h);
      c.fillRect(0, sc.h - wt, doorX * TS, wt); c.fillRect((doorX + 2) * TS, sc.h - wt, sc.w - (doorX + 2) * TS, wt);
      c.fillStyle = wall; c.fillRect(wt, wt - 6, sc.w - wt * 2, 6);
      c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(wt, wt, sc.w - wt * 2, 8); c.fillRect(wt, wt, 8, sc.h - wt * 2);
      // door mat
      c.fillStyle = '#3f3f46'; c.fillRect(doorX * TS + 6, sc.h - wt - 14, 2 * TS - 12, 14);
      c.fillStyle = '#d4d4d8'; c.font = 'bold 9px Arial'; c.textAlign = 'center'; c.fillText('EXIT', (doorX + 1) * TS, sc.h - wt - 4);
      // windows on top wall
      for (let i = 2; i < def.w - 2; i += 4) { c.fillStyle = '#9bd0e8'; c.fillRect(i * TS, 2, TS * 1.6, 6); }
      sc.objects.forEach((ob) => { if (!ob.dynamic && draw[ob.type] && !['slot', 'alarm', 'conveyor', 'roulette', 'case'].includes(ob.type)) draw[ob.type](c, px(ob.x), px(ob.y), px(ob.w), px(ob.h), ob); });
      sc.canvas = cv;
    };
    sc.drawDynamic = function (c) {
      sc.objects.forEach((ob) => { if (['slot', 'alarm', 'conveyor', 'roulette', 'case'].includes(ob.type)) draw[ob.type](c, px(ob.x), px(ob.y), px(ob.w), px(ob.h), ob); });
    };
    sc.npcs = def.npcs;
    return sc;
  };

  W.drawInteriorNPCs = function (ctx, sc, hidden) {
    if (hidden) return;
    const t = performance.now() / 1000;
    sc.npcs.forEach((n, i) => {
      const bob = Math.sin(t * 1.5 + i) * 0.15;
      W.drawPerson(ctx, n.x, n.y, n.ang + bob, Object.assign({ moving: false }, n.look, { label: null }));
    });
  };
})();
