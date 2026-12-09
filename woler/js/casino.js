/* WOLER — Grand Lion Casino: Slots, Blackjack, Roulette, Video Poker, Baccarat (real rules) */
'use strict';
(function () {
  const { U, UI } = W;
  const Casino = (W.Casino = {});
  const S = () => W.S;

  /* ---------------- shared helpers */
  function canBet(amount) {
    if (amount > S().cash) { UI.toast('Not enough cash. The casino only accepts cash — visit the bank first.', 'bad'); return false; }
    return true;
  }
  function settle(net, label) {
    const st = S().stats;
    if (net > 0) st.wonCasino += net; else st.lostCasino += -net;
    W.Clock.advance(2);
    if (!W.hourIn(12, 4)) {
      UI.closeAll();
      UI.alert('Closing time', 'It is 04:00. Security politely escorts everyone out — the Grand Lion is closed until 12:00.', () => W.Game.exitInterior());
      return false;
    }
    return true;
  }
  function chipBar(values, cur, id) {
    return `<div class="chips" id="${id}">${values.map((v) => `<button class="chip c${v} ${v === cur ? 'sel' : ''}" data-v="${v}">€${v}</button>`).join('')}</div>`;
  }
  function wireChips(root, id, onPick) {
    root.querySelectorAll('#' + id + ' .chip').forEach((b) => (b.onclick = () => {
      W.Audio.sfx('chip');
      root.querySelectorAll('#' + id + ' .chip').forEach((x) => x.classList.remove('sel'));
      b.classList.add('sel'); onPick(+b.dataset.v);
    }));
  }
  const SUITS = ['♠', '♥', '♦', '♣'];
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  function makeShoe(decks) {
    const a = [];
    for (let d = 0; d < decks; d++) for (const s of SUITS) for (const r of RANKS) a.push({ r, s });
    return U.shuffle(a);
  }
  function cardHTML(c, hidden, delay = 0) {
    if (hidden) return `<div class="card back" style="animation-delay:${delay}ms"></div>`;
    const red = c.s === '♥' || c.s === '♦';
    return `<div class="card ${red ? 'red' : ''}" style="animation-delay:${delay}ms"><span class="tl">${c.r}<br>${c.s}</span><span class="mid">${c.s}</span><span class="br">${c.r}<br>${c.s}</span></div>`;
  }
  const balanceLine = () => `<div class="balance">Cash: <b>${U.money(S().cash)}</b></div>`;

  Casino.open = function (game) {
    const S0 = S();
    if (W.Police.wanted > 0) return UI.toast('Security refuses you. You are wanted by the police.', 'bad');
    if (S0.job === 'police' && S0.policeDuty) return UI.toast('Officers on duty are not allowed to gamble.', 'bad');
    if (W.Jobs.onShift()) return UI.toast('You are on shift! Gambling now would cost you your salary.', 'bad');
    ({ slots: Slots, blackjack: Blackjack, roulette: Roulette, poker: Poker, baccarat: Baccarat }[game])();
  };

  Casino.rules = function () {
    UI.modal({
      title: '🦁 Grand Lion Casino — House rules', wide: true, html: `<div class="help">
      <p>Open daily <b>12:00 – 04:00</b>. Minimum age 18. Cash only (withdraw at the bank). Officers on duty, wanted persons and anyone on a work shift are refused.</p>
      <table class="rules"><tr><th>Game</th><th>Limits</th><th>Pays</th></tr>
      <tr><td>Slots</td><td>€1 – €50 per spin</td><td>3× 7 pays 500×, 3× 💎 150×, two 🍒 2.5× … (RTP ≈ 96%)</td></tr>
      <tr><td>Blackjack</td><td>€10 – €500</td><td>Blackjack 3:2 · win 1:1 · 6 decks · dealer stands on all 17 · double on any first two cards · one split · no insurance</td></tr>
      <tr><td>Roulette</td><td>€5 – €1000 total</td><td>European single-zero wheel · straight 35:1 · dozens/columns 2:1 · red/black, odd/even, 1-18/19-36 1:1</td></tr>
      <tr><td>Baccarat</td><td>€10 – €1000</td><td>Player 1:1 · Banker 0.95:1 (5% commission) · Tie 8:1 · Punto Banco third-card rules</td></tr>
      <tr><td>Video Poker</td><td>€5 per coin, 1–5 coins</td><td>Jacks or Better 9/6 · Royal flush with 5 coins pays 4000 coins</td></tr></table>
      <p class="muted">Every round takes a few minutes of in-game time. Gamble responsibly — the house has an edge in every game.</p></div>`,
      buttons: [{ label: 'Got it', cls: 'primary' }],
    });
  };

  /* ================= SLOTS ================= */
  const SYM = [
    { s: '🍒', w: 8, pay: 10 }, { s: '🍋', w: 7, pay: 12 }, { s: '🍊', w: 6, pay: 15 }, { s: '🔔', w: 4, pay: 30 },
    { s: '⭐', w: 3, pay: 60 }, { s: '💎', w: 2, pay: 150 }, { s: '7️⃣', w: 1, pay: 500 },
  ];
  const TOTALW = SYM.reduce((a, b) => a + b.w, 0);
  function spinSym() { let r = Math.random() * TOTALW; for (const x of SYM) { if ((r -= x.w) < 0) return x; } return SYM[0]; }
  function Slots() {
    let bet = 5, spinning = false;
    const html = document.createElement('div');
    html.className = 'slots';
    html.innerHTML = `
      <div class="slot-cab">
        <div class="slot-title">🦁 LUCKY LION 🦁</div>
        <div class="reels"><div class="reel" id="r0">🍒</div><div class="reel" id="r1">🔔</div><div class="reel" id="r2">7️⃣</div><div class="payline"></div></div>
        <div class="slot-msg" id="smsg">Pick a bet and pull the lever</div>
      </div>
      ${chipBar([1, 2, 5, 10, 25, 50], bet, 'sbet')}
      <div class="paytable">${SYM.slice().reverse().map((x) => `<span>${x.s}${x.s}${x.s} <b>${x.pay}×</b></span>`).join('')}<span>🍒🍒 any <b>2.5×</b></span></div>
      <div id="sbal">${balanceLine()}</div>`;
    const m = UI.modal({ title: '🎰 Slot machine', html, wide: true, cls: 'casino', buttons: [{ label: 'Rules', onClick: () => Casino.rules() }, { label: '🎰 SPIN', cls: 'primary big', onClick: () => spin() }, { label: 'Leave' }] });
    wireChips(html, 'sbet', (v) => (bet = v));
    const onKey = (e) => { if (e.code === 'Space' && !m.closed) { e.preventDefault(); spin(); } };
    window.addEventListener('keydown', onKey);
    m.opts.onClose = () => window.removeEventListener('keydown', onKey);
    function spin() {
      if (spinning) return;
      if (!canBet(bet)) return;
      spinning = true;
      W.S.cash -= bet;
      html.querySelector('#sbal').innerHTML = balanceLine();
      const res = [spinSym(), spinSym(), spinSym()];
      const reels = [0, 1, 2].map((i) => html.querySelector('#r' + i));
      reels.forEach((r) => r.classList.add('spinning'));
      html.querySelector('#smsg').textContent = 'Spinning…';
      W.Audio.sfx('spin');
      const iv = setInterval(() => { reels.forEach((r, i) => { if (r.classList.contains('spinning')) r.textContent = U.pick(SYM).s; }); W.Audio.sfx('tick'); }, 70);
      [700, 1100, 1500].forEach((t, i) => setTimeout(() => { reels[i].classList.remove('spinning'); reels[i].textContent = res[i].s; W.Audio.sfx('click'); }, t));
      setTimeout(() => {
        clearInterval(iv);
        let mult = 0;
        if (res[0].s === res[1].s && res[1].s === res[2].s) mult = res[0].pay;
        else if (res.filter((x) => x.s === '🍒').length === 2) mult = 2.5;
        const win = Math.floor(bet * mult);
        const msg = html.querySelector('#smsg');
        if (win > 0) { W.S.cash += win; msg.innerHTML = `<span class="good">WIN ${U.money(win)}!</span>`; W.Audio.sfx(mult >= 30 ? 'bigwin' : 'win'); html.querySelector('.slot-cab').classList.add('flash'); setTimeout(() => html.querySelector('.slot-cab').classList.remove('flash'), 1200); }
        else { msg.textContent = 'No luck. Try again?'; }
        html.querySelector('#sbal').innerHTML = balanceLine();
        spinning = false;
        settle(win - bet);
      }, 1600);
    }
  }

  /* ================= BLACKJACK ================= */
  let bjShoe = makeShoe(6);
  const bjVal = (cards) => {
    let t = 0, aces = 0;
    cards.forEach((c) => { if (c.r === 'A') { aces++; t += 11; } else if (['K', 'Q', 'J', '10'].includes(c.r)) t += 10; else t += +c.r; });
    while (t > 21 && aces) { t -= 10; aces--; }
    return { t, soft: aces > 0 };
  };
  const isBJ = (cards) => cards.length === 2 && bjVal(cards).t === 21;
  const tenVal = (c) => ['10', 'J', 'Q', 'K'].includes(c.r);
  function Blackjack() {
    let bet = 25, state = 'bet', dealer = [], hands = [], active = 0, msg = 'Place your bet';
    const html = document.createElement('div');
    html.className = 'bj';
    const m = UI.modal({ title: '🃏 Blackjack — €10 to €500', html, wide: true, cls: 'casino felt' });
    const draw = () => { if (bjShoe.length < 78) { bjShoe = makeShoe(6); UI.toast('The dealer shuffles a fresh 6-deck shoe.', 'info', 2000); } W.Audio.sfx('card'); return bjShoe.pop(); };
    function render() {
      const dv = state === 'player' ? '?' : bjVal(dealer).t;
      html.innerHTML = `
        <div class="table-area">
          <div class="hand-row"><div class="lbl">Dealer ${dealer.length ? `<b>${dv}</b>` : ''}</div><div class="cards">${dealer.map((c, i) => cardHTML(c, state === 'player' && i === 1, i * 80)).join('')}</div></div>
          <div class="bj-msg">${msg}</div>
          ${hands.map((h, i) => `<div class="hand-row ${i === active && state === 'player' ? 'active' : ''}"><div class="lbl">You${hands.length > 1 ? ' (hand ' + (i + 1) + ')' : ''} <b>${bjVal(h.cards).t}</b> · bet ${U.money(h.bet)}${h.result ? ' · ' + h.result : ''}</div><div class="cards">${h.cards.map((c, j) => cardHTML(c, false, j * 80)).join('')}</div></div>`).join('')}
        </div>
        ${state === 'bet' || state === 'done' ? chipBar([10, 25, 50, 100, 250, 500], bet, 'bjb') : ''}
        ${balanceLine()}`;
      if (state === 'bet' || state === 'done') wireChips(html, 'bjb', (v) => (bet = v));
      const h = hands[active];
      const btns = [];
      if (state === 'bet' || state === 'done') btns.push({ label: 'Rules', onClick: () => Casino.rules() }, { label: 'Deal (' + U.money(bet) + ')', cls: 'primary big', onClick: deal }, { label: 'Leave' });
      if (state === 'player') {
        btns.push({ label: 'Hit', cls: 'primary', onClick: hit }, { label: 'Stand', onClick: stand });
        if (h.cards.length === 2 && W.S.cash >= h.bet) btns.push({ label: 'Double', onClick: dbl });
        if (h.cards.length === 2 && hands.length === 1 && bjVal([h.cards[0]]).t === bjVal([h.cards[1]]).t && W.S.cash >= h.bet) btns.push({ label: 'Split', onClick: split });
      }
      m.setButtons(btns);
    }
    function deal() {
      if (!canBet(bet)) return;
      W.S.cash -= bet;
      dealer = [draw(), draw()];
      hands = [{ cards: [draw(), draw()], bet, done: false }];
      active = 0; state = 'player'; msg = '';
      // dealer peek
      if ((dealer[0].r === 'A' || tenVal(dealer[0])) && isBJ(dealer)) { finish(); return; }
      if (isBJ(hands[0].cards)) { finish(); return; }
      render();
    }
    function hit() {
      const h = hands[active];
      h.cards.push(draw());
      if (bjVal(h.cards).t > 21) { h.result = '<span class="bad">BUST</span>'; next(); }
      else if (bjVal(h.cards).t === 21 || h.splitAces) next();
      else render();
    }
    function stand() { next(); }
    function dbl() { const h = hands[active]; W.S.cash -= h.bet; h.bet *= 2; h.cards.push(draw()); if (bjVal(h.cards).t > 21) h.result = '<span class="bad">BUST</span>'; next(); }
    function split() {
      const h = hands[0]; W.S.cash -= h.bet;
      const aces = h.cards[0].r === 'A';
      hands = [{ cards: [h.cards[0], draw()], bet: h.bet, splitAces: aces, split: true }, { cards: [h.cards[1], draw()], bet: h.bet, splitAces: aces, split: true }];
      if (aces) { active = 1; next(); return; } // split aces get one card each
      render();
    }
    function next() {
      active++;
      if (active >= hands.length) dealerPlay(); else render();
    }
    function dealerPlay() {
      state = 'dealer';
      const allBust = hands.every((h) => bjVal(h.cards).t > 21);
      const step = () => {
        if (!allBust && bjVal(dealer).t < 17) { dealer.push(draw()); render(); setTimeout(step, 550); }
        else finish();
      };
      render(); setTimeout(step, 500);
    }
    function finish() {
      state = 'done';
      const dv = bjVal(dealer).t, dBJ = isBJ(dealer);
      let total = 0, staked = 0;
      hands.forEach((h) => {
        staked += h.bet;
        const pv = bjVal(h.cards).t, pBJ = isBJ(h.cards) && !h.split;
        let pay = 0, r;
        if (pv > 21) { r = '<span class="bad">BUST</span>'; }
        else if (pBJ && !dBJ) { pay = h.bet * 2.5; r = '<span class="good">BLACKJACK! 3:2</span>'; }
        else if (dBJ && !pBJ) { r = '<span class="bad">Dealer blackjack</span>'; }
        else if (pBJ && dBJ) { pay = h.bet; r = 'Push'; }
        else if (dv > 21 || pv > dv) { pay = h.bet * 2; r = '<span class="good">WIN</span>'; }
        else if (pv === dv) { pay = h.bet; r = 'Push'; }
        else r = '<span class="bad">Lose</span>';
        h.result = r; total += pay;
      });
      W.S.cash += total;
      const net = total - staked;
      msg = net > 0 ? `<span class="good">You win ${U.money(net)}</span>` : net < 0 ? `<span class="bad">You lose ${U.money(-net)}</span>` : 'Push — bet returned';
      if (net > 0) W.Audio.sfx('win'); else if (net < 0) W.Audio.sfx('lose');
      render();
      settle(net);
    }
    render();
  }

  /* ================= ROULETTE ================= */
  const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
  const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
  const numColor = (n) => (n === 0 ? 'green' : REDS.has(n) ? 'red' : 'black');
  const rouletteHistory = [];
  function Roulette() {
    let chip = 10, bets = {}, spinning = false;
    const html = document.createElement('div');
    html.className = 'roulette';
    let cells = '';
    for (let row = 0; row < 3; row++) for (let col = 0; col < 12; col++) {
      const n = col * 3 + (3 - row);
      cells += `<div class="rc ${numColor(n)}" data-b="n${n}" style="grid-row:${row + 1};grid-column:${col + 2}">${n}</div>`;
    }
    cells += `<div class="rc green zero" data-b="n0" style="grid-row:1/4;grid-column:1">0</div>`;
    [0, 1, 2].forEach((r) => (cells += `<div class="rc out" data-b="col${3 - r}" style="grid-row:${r + 1};grid-column:14">2to1</div>`));
    const outs = [['d1', '1st 12', '2/6'], ['d2', '2nd 12', '6/10'], ['d3', '3rd 12', '10/14']];
    outs.forEach(([k, l, c]) => (cells += `<div class="rc out" data-b="${k}" style="grid-row:4;grid-column:${c}">${l}</div>`));
    [['low', '1-18', '2/4'], ['even', 'EVEN', '4/6'], ['red', '◆ RED', '6/8'], ['black', '◆ BLACK', '8/10'], ['odd', 'ODD', '10/12'], ['high', '19-36', '12/14']].forEach(([k, l, c]) => (cells += `<div class="rc out ${k === 'red' ? 'redtxt' : ''}" data-b="${k}" style="grid-row:5;grid-column:${c}">${l}</div>`));
    html.innerHTML = `<div class="rl-top"><canvas id="wheel" width="260" height="260"></canvas><div class="rl-info"><div class="rl-msg" id="rmsg">Place your chips. Right-click removes a chip.</div><div class="hist" id="rhist"></div><div id="rbal"></div><div id="rtot"></div></div></div>
      <div class="rboard">${cells}</div>${chipBar([5, 10, 25, 100, 500], chip, 'rchip')}`;
    const m = UI.modal({ title: '🎡 European Roulette — total bet €5 to €1000', html, wide: true, cls: 'casino felt' });
    wireChips(html, 'rchip', (v) => (chip = v));
    const total = () => Object.values(bets).reduce((a, b) => a + b, 0);
    const wheelCv = html.querySelector('#wheel');
    let wheelAng = 0, ballAng = 0, ballR = 112;
    function drawWheel() {
      const c = wheelCv.getContext('2d'), cx = 130, cy = 130;
      c.clearRect(0, 0, 260, 260);
      c.fillStyle = '#3f2a14'; c.beginPath(); c.arc(cx, cy, 128, 0, 7); c.fill();
      c.fillStyle = '#6b4423'; c.beginPath(); c.arc(cx, cy, 120, 0, 7); c.fill();
      const seg = (Math.PI * 2) / 37;
      WHEEL.forEach((n, i) => {
        const a0 = wheelAng + i * seg - seg / 2;
        c.fillStyle = n === 0 ? '#15803d' : REDS.has(n) ? '#b91c1c' : '#111';
        c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, 104, a0, a0 + seg); c.closePath(); c.fill();
        c.strokeStyle = '#d4af37'; c.lineWidth = 0.6; c.stroke();
        c.save(); c.translate(cx, cy); c.rotate(a0 + seg / 2); c.fillStyle = '#fff'; c.font = 'bold 9px Arial'; c.textAlign = 'center'; c.fillText(n, 92, 3); c.restore();
      });
      c.fillStyle = '#5b3a1e'; c.beginPath(); c.arc(cx, cy, 66, 0, 7); c.fill();
      c.fillStyle = '#d4af37'; c.beginPath(); c.arc(cx, cy, 14, 0, 7); c.fill();
      for (let i = 0; i < 4; i++) { c.save(); c.translate(cx, cy); c.rotate(wheelAng + i * Math.PI / 2); c.fillStyle = '#d4af37'; c.fillRect(0, -3, 40, 6); c.restore(); }
      c.fillStyle = '#fff'; c.beginPath(); c.arc(cx + Math.cos(ballAng) * ballR, cy + Math.sin(ballAng) * ballR, 5, 0, 7); c.fill();
      c.strokeStyle = '#999'; c.lineWidth = 1; c.stroke();
    }
    function refresh() {
      html.querySelectorAll('.rc').forEach((el) => {
        const v = bets[el.dataset.b];
        let chipEl = el.querySelector('.pchip');
        if (v) { if (!chipEl) { chipEl = document.createElement('span'); chipEl.className = 'pchip'; el.appendChild(chipEl); } chipEl.textContent = v >= 1000 ? (v / 1000) + 'k' : v; }
        else if (chipEl) chipEl.remove();
      });
      html.querySelector('#rbal').innerHTML = balanceLine();
      html.querySelector('#rtot').innerHTML = `Total bet: <b>${U.money(total())}</b>`;
      html.querySelector('#rhist').innerHTML = rouletteHistory.slice(-12).map((n) => `<span class="hn ${numColor(n)}">${n}</span>`).join('');
      m.setButtons([{ label: 'Rules', onClick: () => Casino.rules() }, { label: 'Clear bets', onClick: () => { if (!spinning) { bets = {}; refresh(); } } }, { label: '🎡 SPIN', cls: 'primary big', onClick: spin }, { label: 'Leave', onClick: () => { if (!spinning) m.close(); } }]);
    }
    html.querySelectorAll('.rc').forEach((el) => {
      el.onclick = () => {
        if (spinning) return;
        if (total() + chip > 1000) return UI.toast('Table maximum is €1000 in total.', 'bad');
        if (total() + chip > W.S.cash) return UI.toast('Not enough cash for that chip.', 'bad');
        bets[el.dataset.b] = (bets[el.dataset.b] || 0) + chip; W.Audio.sfx('chip'); refresh();
      };
      el.oncontextmenu = (e) => { e.preventDefault(); if (spinning) return; const k = el.dataset.b; if (bets[k]) { bets[k] = Math.max(0, bets[k] - chip); if (!bets[k]) delete bets[k]; refresh(); } };
    });
    function payout(n) {
      let won = 0;
      for (const [k, v] of Object.entries(bets)) {
        let mult = 0;
        if (k[0] === 'n' && +k.slice(1) === n) mult = 36;
        else if (n !== 0) {
          if (k === 'red' && REDS.has(n)) mult = 2;
          if (k === 'black' && !REDS.has(n)) mult = 2;
          if (k === 'odd' && n % 2) mult = 2;
          if (k === 'even' && n % 2 === 0) mult = 2;
          if (k === 'low' && n <= 18) mult = 2;
          if (k === 'high' && n >= 19) mult = 2;
          if (k === 'd1' && n <= 12) mult = 3;
          if (k === 'd2' && n > 12 && n <= 24) mult = 3;
          if (k === 'd3' && n > 24) mult = 3;
          if (k.startsWith('col') && n % 3 === +k.slice(3) % 3) mult = 3;
        }
        won += v * mult;
      }
      return won;
    }
    function spin() {
      if (spinning) return;
      const t = total();
      if (t < 5) return UI.toast('Minimum total bet is €5.', 'bad');
      if (!canBet(t)) return;
      spinning = true;
      W.S.cash -= t;
      const result = WHEEL[Math.floor(Math.random() * 37)];
      html.querySelector('#rmsg').textContent = 'No more bets! Rien ne va plus…';
      W.Audio.sfx('spin');
      const dur = 5200, start = performance.now();
      const seg = (Math.PI * 2) / 37, idx = WHEEL.indexOf(result);
      const w0 = wheelAng, wTurns = 3 * Math.PI * 2;
      const finalWheel = w0 + wTurns;
      const ballFinal = finalWheel + idx * seg; // ball sits on pocket idx
      const b0 = ballFinal + 7 * Math.PI * 2;
      let lastTick = 0;
      const anim = (now) => {
        if (m.closed) return;
        const p = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - p, 3);
        wheelAng = w0 + wTurns * e;
        ballAng = b0 - (b0 - ballFinal) * e;
        ballR = 112 - Math.max(0, (p - 0.55) / 0.45) * 24 + (p > 0.55 && p < 0.9 ? Math.sin(p * 90) * 3 * (1 - p) : 0);
        drawWheel();
        if (now - lastTick > 60 + p * 300) { W.Audio.sfx('tick'); lastTick = now; }
        if (p < 1) requestAnimationFrame(anim); else done();
      };
      requestAnimationFrame(anim);
      function done() {
        const won = payout(result);
        W.S.cash += won;
        rouletteHistory.push(result);
        const net = won - t;
        html.querySelector('#rmsg').innerHTML = `<span class="hn big ${numColor(result)}">${result}</span> ${numColor(result).toUpperCase()} — ${won > 0 ? `<span class="good">you win ${U.money(won)}</span>` : '<span class="bad">no win</span>'}`;
        W.Audio.sfx(net > 0 ? 'win' : 'lose');
        spinning = false;
        if (settle(net)) refresh();
      }
      refresh();
    }
    drawWheel(); refresh();
  }

  /* ================= VIDEO POKER (Jacks or Better 9/6) ================= */
  const VP_PAY = [['Royal Flush', 250], ['Straight Flush', 50], ['Four of a Kind', 25], ['Full House', 9], ['Flush', 6], ['Straight', 4], ['Three of a Kind', 3], ['Two Pair', 2], ['Jacks or Better', 1]];
  const rankNum = (r) => ({ A: 14, K: 13, Q: 12, J: 11 }[r] || +r);
  function evalPoker(cards) {
    const ns = cards.map((c) => rankNum(c.r)).sort((a, b) => a - b);
    const flush = cards.every((c) => c.s === cards[0].s);
    const uniq = [...new Set(ns)];
    let straight = uniq.length === 5 && (ns[4] - ns[0] === 4 || ns.join() === '2,3,4,5,14');
    const counts = {}; ns.forEach((n) => (counts[n] = (counts[n] || 0) + 1));
    const cv = Object.values(counts).sort((a, b) => b - a);
    if (straight && flush && ns[0] === 10) return 0;
    if (straight && flush) return 1;
    if (cv[0] === 4) return 2;
    if (cv[0] === 3 && cv[1] === 2) return 3;
    if (flush) return 4;
    if (straight) return 5;
    if (cv[0] === 3) return 6;
    if (cv[0] === 2 && cv[1] === 2) return 7;
    if (cv[0] === 2) { const pr = +Object.keys(counts).find((k) => counts[k] === 2); if (pr >= 11) return 8; }
    return -1;
  }
  function Poker() {
    let coins = 5, state = 'bet', hand = [], held = [false, false, false, false, false], deck = [], msg = 'Choose coins (€5 each) and press DEAL';
    const html = document.createElement('div');
    html.className = 'vpoker';
    const m = UI.modal({ title: '🂡 Video Poker — Jacks or Better', html, wide: true, cls: 'casino vp' });
    function render(hl = -1) {
      html.innerHTML = `<table class="vp-pay">${VP_PAY.map(([n, p], i) => `<tr class="${i === hl ? 'hl' : ''}"><td>${n}</td>${[1, 2, 3, 4, 5].map((c) => `<td class="${c === coins ? 'cur' : ''}">${i === 0 && c === 5 ? 4000 : p * c}</td>`).join('')}</tr>`).join('')}</table>
        <div class="vp-cards">${(hand.length ? hand : [null, null, null, null, null]).map((c, i) => `<div class="vp-slot" data-i="${i}">${c ? cardHTML(c, false, 0) : cardHTML(null, true)}<div class="held">${held[i] ? 'HELD' : ''}</div></div>`).join('')}</div>
        <div class="vp-msg">${msg}</div>
        <div class="row center">${[1, 2, 3, 4, 5].map((c) => `<button class="chip ${c === coins ? 'sel' : ''}" data-c="${c}" ${state === 'draw' ? 'disabled' : ''}>${c} coin${c > 1 ? 's' : ''}<br><small>€${c * 5}</small></button>`).join('')}</div>
        ${balanceLine()}`;
      html.querySelectorAll('.vp-slot').forEach((el) => (el.onclick = () => { if (state !== 'draw') return; const i = +el.dataset.i; held[i] = !held[i]; W.Audio.sfx('click'); render(); }));
      html.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => { if (state === 'draw') return; coins = +b.dataset.c; W.Audio.sfx('chip'); render(); }));
      m.setButtons([{ label: 'Rules', onClick: () => Casino.rules() }, { label: state === 'draw' ? 'DRAW' : 'DEAL', cls: 'primary big', onClick: act }, { label: 'Leave', onClick: () => { if (state !== 'draw') m.close(); else UI.toast('Finish the hand first.', 'bad'); } }]);
    }
    function act() {
      if (state !== 'draw') {
        const bet = coins * 5;
        if (!canBet(bet)) return;
        W.S.cash -= bet;
        deck = makeShoe(1); hand = [deck.pop(), deck.pop(), deck.pop(), deck.pop(), deck.pop()];
        held = [false, false, false, false, false]; state = 'draw';
        const r = evalPoker(hand);
        msg = r >= 0 ? `Dealt: <b>${VP_PAY[r][0]}</b> — click cards to HOLD, then DRAW` : 'Click the cards you want to HOLD, then DRAW';
        W.Audio.sfx('card'); render(r);
      } else {
        hand = hand.map((c, i) => (held[i] ? c : deck.pop()));
        W.Audio.sfx('card');
        const r = evalPoker(hand), bet = coins * 5;
        let win = 0;
        if (r >= 0) win = (r === 0 && coins === 5 ? 4000 : VP_PAY[r][1] * coins) * 5;
        W.S.cash += win;
        msg = r >= 0 ? `<span class="good">${VP_PAY[r][0]}! You win ${U.money(win)}</span>` : '<span class="bad">No winning hand</span>';
        W.Audio.sfx(win > bet * 10 ? 'bigwin' : win > 0 ? 'win' : 'lose');
        state = 'bet'; render(r);
        settle(win - bet);
      }
    }
    render();
  }

  /* ================= BACCARAT (Punto Banco) ================= */
  let bacShoe = makeShoe(8);
  const bacVal = (cards) => cards.reduce((a, c) => a + (['10', 'J', 'Q', 'K'].includes(c.r) ? 0 : c.r === 'A' ? 1 : +c.r), 0) % 10;
  function Baccarat() {
    let side = 'banker', bet = 50, state = 'bet', P = [], B = [], msg = 'Bet on Player, Banker or Tie';
    const html = document.createElement('div');
    html.className = 'bac';
    const m = UI.modal({ title: '🎴 Baccarat — €10 to €1000', html, wide: true, cls: 'casino felt red' });
    const draw = () => { if (bacShoe.length < 30) bacShoe = makeShoe(8); W.Audio.sfx('card'); return bacShoe.pop(); };
    function render() {
      html.innerHTML = `<div class="bac-table">
        <div class="bac-side"><div class="lbl">PLAYER ${P.length ? '<b>' + bacVal(P) + '</b>' : ''}</div><div class="cards">${P.map((c, i) => cardHTML(c, false, i * 100)).join('')}</div></div>
        <div class="bac-side"><div class="lbl">BANKER ${B.length ? '<b>' + bacVal(B) + '</b>' : ''}</div><div class="cards">${B.map((c, i) => cardHTML(c, false, i * 100)).join('')}</div></div></div>
        <div class="bj-msg">${msg}</div>
        <div class="row center bac-bets">${[['player', 'PLAYER 1:1'], ['banker', 'BANKER 0.95:1'], ['tie', 'TIE 8:1']].map(([k, l]) => `<button class="btn ${side === k ? 'primary' : ''}" data-s="${k}">${l}</button>`).join('')}</div>
        ${chipBar([10, 25, 50, 100, 250, 500, 1000], bet, 'bacb')}${balanceLine()}`;
      wireChips(html, 'bacb', (v) => (bet = v));
      html.querySelectorAll('[data-s]').forEach((b) => (b.onclick = () => { side = b.dataset.s; W.Audio.sfx('click'); render(); }));
      m.setButtons([{ label: 'Rules', onClick: () => Casino.rules() }, { label: 'Deal (' + U.money(bet) + ' on ' + side + ')', cls: 'primary big', onClick: deal }, { label: 'Leave' }]);
    }
    function deal() {
      if (state === 'dealing') return;
      if (!canBet(bet)) return;
      W.S.cash -= bet; state = 'dealing';
      P = [draw(), draw()]; B = [draw(), draw()];
      let p3 = null;
      const pv = bacVal(P), bv = bacVal(B);
      if (pv < 8 && bv < 8) {
        if (pv <= 5) { const c = draw(); P.push(c); p3 = ['10', 'J', 'Q', 'K'].includes(c.r) ? 0 : c.r === 'A' ? 1 : +c.r; }
        const b = bacVal(B);
        let bDraw;
        if (p3 === null) bDraw = b <= 5;
        else bDraw = b <= 2 || (b === 3 && p3 !== 8) || (b === 4 && p3 >= 2 && p3 <= 7) || (b === 5 && p3 >= 4 && p3 <= 7) || (b === 6 && (p3 === 6 || p3 === 7));
        if (bDraw) B.push(draw());
      }
      const fp = bacVal(P), fb = bacVal(B);
      const winner = fp > fb ? 'player' : fb > fp ? 'banker' : 'tie';
      let pay = 0;
      if (winner === 'tie') pay = side === 'tie' ? bet * 9 : bet; // player/banker bets push on tie
      else if (side === winner) pay = side === 'banker' ? bet + bet * 0.95 : bet * 2;
      pay = Math.floor(pay);
      W.S.cash += pay;
      const net = pay - bet;
      msg = `${winner === 'tie' ? 'TIE' : winner.toUpperCase() + ' WINS'} ${fp} – ${fb} · ${net > 0 ? `<span class="good">+${U.money(net)}</span>` : net < 0 ? `<span class="bad">−${U.money(-net)}</span>` : 'bet returned'}`;
      W.Audio.sfx(net > 0 ? 'win' : net < 0 ? 'lose' : 'click');
      state = 'bet'; render();
      settle(net);
    }
    render();
  }

  /* ---------------- bar & cage */
  Casino.bar = function () {
    UI.modal({
      title: '🍸 The Lion Bar', html: '<p>“What can I get you?”</p>',
      buttons: [
        { label: 'Espresso €3', onClick: (m) => { if (W.S.cash < 3) return UI.toast('Not enough cash.', 'bad'); W.addMoney(-3); W.Player.boostUntil = W.S.day * 1440 + W.S.minutes + 180; UI.toast('☕ Energised: better stamina for 3 hours.', 'good'); m.close(); } },
        { label: 'Cola €4', onClick: (m) => { if (W.S.cash < 4) return UI.toast('Not enough cash.', 'bad'); W.addMoney(-4); W.Player.stamina = 100; m.close(); } },
        { label: 'Nothing, thanks' },
      ],
    });
  };
})();
