/* WOLER — jobs: supermarket cashier, parcel courier, police officer (exam + 24/7 dispatch) */
'use strict';
(function () {
  const { U, UI } = W;
  const TS = W.TS;
  const Jobs = (W.Jobs = { call: null, callT: 20, suspect: null });
  const S = () => W.S;

  const JOB_INFO = {
    cashier: { name: 'Cashier at FreshMart', wage: 130, need: '8 customers served correctly, fewer than 3 mistakes' },
    courier: { name: 'Courier at SwiftParcel', wage: 165, need: 'all 5 parcels delivered undamaged before 17:00' },
    police: { name: 'Police officer', wage: 110, need: 'answer at least 3 dispatch calls per day (+ bonus per call)' },
  };
  Jobs.INFO = JOB_INFO;
  const isWorkday = () => (S().day - 1) % 7 < 6; // Mon–Sat
  Jobs.onShift = () => !!(S().shift && S().shift.active);
  Jobs.carryingParcel = () => Jobs.onShift() && S().shift.job === 'courier' && S().shift.parcels.some((p) => !p.done && !p.broken);

  /* ---------------- applying / quitting / firing */
  Jobs.apply = function (job) {
    const s = S();
    if (s.job === job) return UI.toast('You already work here.', 'info');
    if (s.firedFrom[job] != null) return UI.alert('Application rejected', `“We don't rehire people we had to fire. Sorry.”`);
    const go = () => {
      s.job = job; s.shift = null; s.strikes = 0; s.jobDay = s.day; s.jobMin = s.minutes;
      UI.alert('📝 Contract signed', `You are now <b>${JOB_INFO[job].name}</b>.<br><br>Hours: <b>09:00 – 17:00, Monday to Saturday</b>. Clock in between 08:00 and 09:15.<br>Salary: <b>${U.money(JOB_INFO[job].wage)}</b> per day — only if you finish the work (${JOB_INFO[job].need}).<br>Leave during your shift and you lose the day's pay. Three no-shows and you're fired.`);
      W.Audio.sfx('notify');
    };
    if (s.job) UI.confirm('Change jobs?', `You currently work as ${JOB_INFO[s.job].name}. Quit that job and sign here?`, () => { Jobs.quit(true); go(); });
    else go();
  };
  Jobs.quit = function (silent) {
    const s = S();
    if (!s.job) return;
    if (s.job === 'police') s.policeDuty = false;
    s.job = null; s.shift = null; Jobs.call = null; Jobs.suspect = null;
    if (!silent) UI.toast('You quit your job.', 'info');
  };
  Jobs.fire = function (job, reason) {
    const s = S();
    if (s.job !== job) return;
    s.firedFrom[job] = s.day;
    s.job = null; s.shift = null; s.policeDuty = false; Jobs.call = null; Jobs.suspect = null;
    UI.closeAll();
    UI.alert('🔥 Fired', reason);
  };

  /* ---------------- shifts */
  Jobs.clockIn = function (job) {
    const s = S(), m = s.minutes;
    if (s.job !== job) return false;
    if (!isWorkday()) { UI.toast('It is Sunday — the shop is closed for staff. Enjoy your day off.', 'info'); return false; }
    if (s.shift && s.shift.day === s.day) {
      if (s.shift.active) return true;
      UI.toast(s.shift.result || 'Your shift for today is over.', 'info'); return false;
    }
    if (m < 8 * 60) { UI.toast('Too early. Clock-in opens at 08:00.', 'info'); return false; }
    if (m > 9 * 60 + 15) { UI.toast('Too late — clock-in closed at 09:15. No shift today.', 'bad'); return false; }
    s.shift = { job, day: s.day, active: true, served: 0, mistakes: 0, parcels: [] };
    if (job === 'courier') {
      const targets = U.shuffle(W.World.deliveryTargets.slice()).slice(0, 5);
      s.shift.parcels = targets.map((b) => ({ bid: b.id, address: b.address, done: false, broken: false, fragile: Math.random() < 0.4 }));
    }
    W.Audio.sfx('notify');
    UI.toast('⏱️ Clocked in. Shift runs until 17:00.', 'good');
    return true;
  };
  function endShift(abandon) {
    const s = S(), sh = s.shift;
    if (!sh || !sh.active) return;
    sh.active = false;
    let ok = false, txt;
    if (abandon) txt = 'You left during your shift. No pay today.';
    else if (sh.job === 'cashier') { ok = sh.served >= 8 && sh.mistakes < 3; txt = `Shift over: ${sh.served} customers served, ${sh.mistakes} mistakes.`; }
    else if (sh.job === 'courier') { const d = sh.parcels.filter((p) => p.done).length; ok = d === sh.parcels.length; txt = `Shift over: ${d}/${sh.parcels.length} parcels delivered.`; }
    sh.result = txt;
    if (ok) {
      const wage = JOB_INFO[sh.job].wage;
      W.addMoney(wage, 'salary'); s.stats.earnedJobs += wage;
      UI.toast(`💼 ${txt} Salary paid: <b>${U.money(wage)}</b>`, 'good', 6000);
    } else UI.toast(`💼 ${txt} <b>No salary today.</b>`, 'bad', 6000);
    if (sh.job === 'cashier') UI.closeAll();
  }
  Jobs.abandon = () => endShift(true);
  // returns true if the player may leave/enter (asks for confirmation when on shift)
  Jobs.guardLeave = function (proceed, context) {
    if (!Jobs.onShift()) return proceed();
    UI.confirm('Leave your shift?', `${context || 'Leaving now'} means you abandon your shift and <b>lose today's salary</b>.`, () => { endShift(true); proceed(); }, null, 'Leave anyway', 'Stay at work');
  };

  /* ---------------- cashier mini-game */
  const PRODUCTS = [
    ['🥛', 'Milk 1L', 1.19], ['🍞', 'Bread', 2.29], ['🧀', 'Gouda 500g', 5.49], ['🍎', 'Apples 1kg', 2.49], ['🥚', 'Eggs (10)', 3.29], ['🍫', 'Chocolate', 1.89],
    ['☕', 'Coffee beans', 7.99], ['🍝', 'Pasta', 1.09], ['🥫', 'Tomato soup', 1.69], ['🧻', 'Toilet paper', 4.99], ['🍌', 'Bananas', 1.79], ['🥔', 'Potatoes 2kg', 2.99],
    ['🍗', 'Chicken 500g', 6.49], ['🧃', 'Orange juice', 2.39], ['🍪', 'Stroopwafels', 2.19], ['🧴', 'Shampoo', 3.79], ['🥦', 'Broccoli', 1.39], ['🍕', 'Frozen pizza', 3.49],
  ];
  const ALCOHOL = [['🍺', 'Beer 6-pack', 6.99, true], ['🍷', 'Red wine', 8.49, true]];
  const NAMES = ['Mrs. de Vries', 'Mr. Jansen', 'Fatima', 'Lars', 'Mrs. Bakker', 'Kevin (16?)', 'Sanne', 'Mr. Yilmaz', 'Opa Henk', 'Noor', 'Daan', 'Emma'];
  const cashRound = (v) => Math.round(v * 20) / 20; // Dutch cash rounding to 5 cents
  const DENOMS = [50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05];

  Jobs.cashier = function () {
    const s = S();
    if (s.job !== 'cashier') return UI.toast('Only FreshMart staff can use the register. Talk to the manager about a job.', 'info');
    if (!Jobs.clockIn('cashier')) return;
    const html = document.createElement('div');
    html.className = 'cashier';
    let cust = null;
    const m = UI.modal({ title: '🛒 FreshMart — Register 1', html, wide: true, timeFlows: true, cls: 'work', buttons: [{ label: 'Step away from register', onClick: (mm) => mm.close() }] });
    function newCustomer() {
      const n = U.randi(2, 6);
      const items = [];
      for (let i = 0; i < n; i++) { const p = U.pick(PRODUCTS); items.push({ e: p[0], name: p[1], price: p[2], scanned: false }); }
      let minor = false;
      if (Math.random() < 0.3) { const a = U.pick(ALCOHOL); items.push({ e: a[0], name: a[1], price: a[2], scanned: false, alcohol: true }); minor = Math.random() < 0.4; }
      const age = minor ? U.randi(15, 17) : U.randi(19, 78);
      cust = { name: U.pick(NAMES), items, age, idChecked: false, card: Math.random() < 0.35, paid: null, given: 0, stage: 'scan', refused: false };
      render();
    }
    const total = () => cust.items.filter((i) => i.scanned && !i.removed).reduce((a, b) => a + b.price, 0);
    function render() {
      const sh = s.shift;
      const t = total();
      const allScanned = cust.items.every((i) => i.scanned || i.removed);
      html.innerHTML = `
        <div class="work-top"><span>👤 <b>${cust.name}</b></span><span>Served: <b>${sh.served}</b>/8 · Mistakes: <b class="${sh.mistakes ? 'bad' : ''}">${sh.mistakes}</b>/3</span><span>⏱️ ${U.fmtTime(s.minutes)} (shift ends 17:00)</span></div>
        <div class="belt">${cust.items.map((it, i) => `<button class="item-btn ${it.scanned ? 'scanned' : ''} ${it.removed ? 'removed' : ''}" data-i="${i}" ${it.scanned || it.removed ? 'disabled' : ''}><span class="emo">${it.e}</span><small>${it.name}</small>${it.alcohol ? '<i class="age">18+</i>' : ''}</button>`).join('')}</div>
        <div class="till">
          <div class="receipt">${cust.items.filter((i) => i.scanned).map((i) => `<div><span>${i.name}</span><span>€${i.price.toFixed(2)}</span></div>`).join('') || '<div class="muted">Click products to scan them</div>'}<div class="tot"><span>TOTAL</span><span>€${t.toFixed(2)}</span></div>${!cust.card && allScanned ? `<div class="muted small">Cash total (rounded to 5 ct): €${cashRound(t).toFixed(2)}</div>` : ''}</div>
          <div class="pay-area" id="pay"></div>
        </div>
        ${cust.items.some((i) => i.alcohol && !i.scanned && !i.removed) ? `<div class="row"><button class="btn" id="idbtn">🪪 Ask for ID${cust.idChecked ? ' (age ' + cust.age + ')' : ''}</button>${cust.idChecked && cust.age < 18 ? '<button class="btn danger" id="refuse">Refuse alcohol</button>' : ''}</div>` : ''}`;
      html.querySelectorAll('.item-btn').forEach((b) => (b.onclick = () => {
        const it = cust.items[+b.dataset.i];
        if (it.alcohol && !cust.idChecked) { mistake('You sold alcohol without checking ID! (Dutch law: 18+)'); }
        else if (it.alcohol && cust.age < 18) { mistake(`${cust.name} is only ${cust.age}! Selling alcohol to minors is illegal.`); }
        it.scanned = true; W.Audio.sfx('beep'); render();
      }));
      const idb = html.querySelector('#idbtn');
      if (idb) idb.onclick = () => { cust.idChecked = true; W.Audio.sfx('click'); render(); };
      const rf = html.querySelector('#refuse');
      if (rf) rf.onclick = () => { cust.items.forEach((i) => { if (i.alcohol && !i.scanned) i.removed = true; }); UI.toast('Good call. Alcohol removed from the sale.', 'good', 2000); render(); };
      if (allScanned) payStage();
    }
    function payStage() {
      const pay = html.querySelector('#pay');
      const t = total();
      if (t <= 0) { pay.innerHTML = '<p>Nothing to pay.</p><button class="btn primary" id="nxt">Next customer</button>'; pay.querySelector('#nxt').onclick = serveOk; return; }
      if (cust.card) {
        pay.innerHTML = `<p>💳 ${cust.name} pays by debit card.</p><button class="btn primary" id="pin">Start PIN payment €${t.toFixed(2)}</button>`;
        pay.querySelector('#pin').onclick = () => { pay.innerHTML = '<p>⌛ Customer enters PIN…</p>'; setTimeout(() => { if (m.closed) return; W.Audio.sfx('beep'); pay.innerHTML = '<p class="good">✔ Payment approved</p>'; setTimeout(() => !m.closed && serveOk(), 600); }, 1400); };
        return;
      }
      const due = cashRound(t);
      if (cust.paid == null) {
        const opts = [5, 10, 20, 50, 100].filter((v) => v >= due);
        cust.paid = Math.random() < 0.25 && due > 3 ? Math.ceil(due) + (Math.random() < 0.5 ? 0.5 : 0) : opts[Math.random() < 0.7 ? 0 : Math.min(1, opts.length - 1)] || 100;
        if (cust.paid < due) cust.paid = opts[0] || 100;
        cust.given = 0;
      }
      const change = Math.round((cust.paid - due) * 100) / 100;
      pay.innerHTML = `<p>💶 ${cust.name} hands you <b>€${cust.paid.toFixed(2)}</b>. Total €${due.toFixed(2)}.</p>
        <p>Change to give: <b>?</b> &nbsp; You are giving: <b class="giving">€${cust.given.toFixed(2)}</b></p>
        <div class="denoms">${DENOMS.map((d) => `<button class="den ${d >= 5 ? 'note' : 'coin'}" data-d="${d}">${d >= 1 ? '€' + d : d * 100 + 'c'}</button>`).join('')}</div>
        <div class="row"><button class="btn" id="reset">Take back</button><button class="btn primary" id="give">Give change</button></div>`;
      pay.querySelectorAll('.den').forEach((b) => (b.onclick = () => { cust.given = Math.round((cust.given + +b.dataset.d) * 100) / 100; W.Audio.sfx('coin'); pay.querySelector('.giving').textContent = '€' + cust.given.toFixed(2); }));
      pay.querySelector('#reset').onclick = () => { cust.given = 0; pay.querySelector('.giving').textContent = '€0.00'; };
      pay.querySelector('#give').onclick = () => {
        if (Math.abs(cust.given - change) < 0.001) serveOk();
        else { mistake(`Wrong change! You gave €${cust.given.toFixed(2)} but it should be €${change.toFixed(2)}.`); serveOk(true); }
      };
    }
    function mistake(txt) {
      const sh = s.shift; sh.mistakes++;
      UI.toast('😠 Manager: ' + txt + ` (${sh.mistakes}/3)`, 'bad', 4500);
      if (sh.mistakes >= 3) { UI.toast('Three mistakes — the manager sends you home without pay.', 'bad', 6000); endShift(false); m.close(); }
    }
    function serveOk(wrong) {
      if (!s.shift || !s.shift.active) return;
      if (!wrong) { s.shift.served++; s.stats.customers++; W.Audio.sfx('cash'); }
      newCustomer();
    }
    newCustomer();
    // refresh header clock while open
    const iv = setInterval(() => { if (m.closed || !s.shift || !s.shift.active) { clearInterval(iv); return; } const top = html.querySelector('.work-top span:last-child'); if (top) top.textContent = `⏱️ ${U.fmtTime(s.minutes)} (shift ends 17:00)`; }, 500);
  };

  /* ---------------- courier */
  Jobs.dispatch = function () {
    const s = S();
    if (s.job !== 'courier') {
      return UI.modal({
        title: '📦 SwiftParcel — Dispatch', html: `<p>“We need couriers! You walk (or drive) parcels to addresses all over Woler. Signatures required, fragile parcels must arrive undamaged.”</p><p>Pay: <b>${U.money(JOB_INFO.courier.wage)}</b>/day if all 5 parcels are delivered before 17:00. Mon–Sat, clock in 08:00–09:15.</p>`,
        buttons: [{ label: 'Not now' }, { label: 'Sign contract', cls: 'primary', onClick: (m) => { m.close(true); Jobs.apply('courier'); } }],
      });
    }
    if (Jobs.onShift() && s.shift.job === 'courier') return UI.alert('📦 Your route', routeHTML());
    if (Jobs.clockIn('courier')) UI.alert('📦 Today\'s route', routeHTML() + '<p class="muted">Purple markers on your map show the addresses. Press <kbd>E</kbd> at the front door to deliver. Getting hit by a car will break fragile parcels!</p>');
  };
  function routeHTML() {
    return '<ul class="route">' + S().shift.parcels.map((p) => `<li class="${p.done ? 'good' : p.broken ? 'bad' : ''}">${p.done ? '✔' : p.broken ? '✘' : '📦'} ${p.address}${p.fragile ? ' <small>(FRAGILE)</small>' : ''}</li>`).join('') + '</ul>';
  }
  Jobs.tryDeliver = function (b) {
    const s = S();
    if (!Jobs.onShift() || s.shift.job !== 'courier') return false;
    const p = s.shift.parcels.find((q) => q.bid === b.id && !q.done && !q.broken);
    if (!p) return false;
    p.done = true; s.stats.deliveries++;
    W.Audio.sfx('notify');
    const left = s.shift.parcels.filter((q) => !q.done && !q.broken).length;
    UI.toast(`📦 Delivered to ${b.address}. ✍️ Signed for. ${left ? left + ' to go.' : 'All parcels delivered! Salary will be paid at 17:00.'}`, 'good');
    W.Clock.advance(3);
    return true;
  };
  Jobs.onHit = function () {
    const s = S();
    if (Jobs.onShift() && s.shift.job === 'courier') {
      s.shift.parcels.forEach((p) => { if (!p.done && p.fragile) p.broken = true; });
      if (s.shift.parcels.some((p) => p.broken)) UI.toast('💥 Fragile parcels were destroyed in the accident.', 'bad');
    }
  };

  /* ---------------- police: exam, duty, dispatch */
  const EXAM = [
    ['What is the general emergency number in the Netherlands?', ['112', '911', '999', '110'], 0],
    ['Maximum speed in a built-up area (unless signed otherwise)?', ['50 km/h', '30 km/h', '70 km/h', '80 km/h'], 0],
    ['A pedestrian light shows a red hand. The pedestrian…', ['must wait', 'may cross if no car is coming', 'must run', 'has priority'], 0],
    ['The legal age to buy alcohol in the Netherlands is…', ['18', '16', '21', '17'], 0],
    ['When can an officer arrest someone without a warrant?', ['When caught in the act of a crime', 'Never', 'Only on Sundays', 'When the person is rude'], 0],
    ['A driver must yield at a zebra crossing to…', ['pedestrians who are crossing or about to cross', 'nobody', 'only children', 'only cyclists'], 0],
    ['What does "proportionality" mean for police force?', ['Use no more force than necessary', 'Always use maximum force', 'Match the suspect\'s weapon', 'Never use force'], 0],
    ['Blood alcohol limit for an experienced driver (NL)?', ['0.5 ‰', '0.0 ‰', '0.8 ‰', '1.0 ‰'], 0],
    ['At a traffic light, amber (yellow) means…', ['stop, unless you cannot stop safely', 'speed up', 'go', 'turn only'], 0],
    ['Someone is injured in an accident. First you…', ['secure the scene and call for medical help', 'take photos', 'move the cars', 'leave'], 0],
    ['Which ID may an officer ask a person over 14 to show?', ['A valid ID document', 'A bank card', 'A library card', 'Nothing'], 0],
    ['Pickpocketing is a form of…', ['theft', 'fraud', 'vandalism', 'a traffic offence'], 0],
    ['Who has priority at an equal crossing without signs?', ['Traffic from the right', 'Traffic from the left', 'The fastest car', 'The biggest vehicle'], 0],
    ['When writing a police report, it must be…', ['factual and truthful', 'short and funny', 'written by the suspect', 'optional'], 0],
    ['A suspect has the right to…', ['remain silent', 'drive the police car', 'a free lunch', 'leave whenever he wants'], 0],
    ['Using a hand-held phone while driving is…', ['not allowed', 'allowed at red lights', 'allowed below 30 km/h', 'allowed for calls only'], 0],
    ['Burglary at night is generally punished…', ['more severely than during the day', 'less severely', 'the same as littering', 'never'], 0],
    ['What should you do with found stolen goods during a search?', ['Seize and register them as evidence', 'Keep them', 'Give them to a friend', 'Throw them away'], 0],
    ['Hit-and-run (leaving the scene of an accident) is…', ['a criminal offence', 'allowed if nobody saw it', 'a civil matter only', 'legal at night'], 0],
    ['The "Wet wapens en munitie" regulates…', ['weapons and ammunition', 'parking', 'casinos', 'taxes'], 0],
    ['Gambling is only legal in the Netherlands…', ['at licensed operators', 'everywhere', 'on the street', 'never'], 0],
    ['When you stop a car, you first…', ['make sure the situation is safe and identify yourself', 'shout', 'draw your weapon', 'check your phone'], 0],
  ];
  Jobs.policeDesk = function () {
    const s = S();
    const opts = [];
    if (s.job === 'police') {
      return UI.modal({ title: '🚓 Politiebureau', html: `<p>“Morning, officer.” You can go on or off duty at your locker (bottom left).</p><p>Calls answered today: <b>${s.policeCallsToday}</b> (3 needed for your daily salary of ${U.money(JOB_INFO.police.wage)}, +€25–€60 per call).</p>`, buttons: [{ label: 'OK', cls: 'primary' }] });
    }
    const why = s.record > 0 ? 'You have a <b>criminal record</b>. The police will not hire you.' : W.Police.wanted > 0 ? 'You are <b>wanted</b>! Leave… quickly.' : s.heat >= 40 ? 'Your name is in too many reports lately (<b>suspicion ' + Math.round(s.heat) + '%</b>). Come back when things calm down.' : s.firedFrom.police != null ? 'You were fired from the police. No second chances.' : s.examFailedDay === s.day ? 'You already failed the exam today. Try again tomorrow.' : null;
    UI.modal({
      title: '🚓 Politiebureau — Recruitment', html: `<p>“Want to join the police? Pass the entrance exam (10 questions, at least 7 correct). Pass it and you can join the academy fast-track and start <b>today</b>.”</p><p>Officers work <b>24/7</b>: go on duty at your locker and answer dispatch calls around the city.</p>${why ? '<p class="bad">' + why + '</p>' : ''}`,
      buttons: [{ label: 'Not now' }, { label: 'Take the exam', cls: 'primary', disabled: !!why, onClick: (m) => { m.close(true); exam(); } }],
    });
  };
  function exam() {
    const qs = U.shuffle(EXAM.slice()).slice(0, 10).map(([q, a, c]) => { const order = U.shuffle([0, 1, 2, 3]); return { q, a: order.map((i) => a[i]), c: order.indexOf(c) }; });
    let i = 0, score = 0;
    const html = document.createElement('div');
    const m = UI.modal({ title: '📝 Police entrance exam', html, wide: true, noClose: true });
    const show = () => {
      if (i >= qs.length) return finish();
      const q = qs[i];
      html.innerHTML = `<div class="exam"><div class="muted">Question ${i + 1} of 10 · score ${score}</div><h3>${q.q}</h3>${q.a.map((a, k) => `<button class="btn ans" data-k="${k}">${'ABCD'[k]}. ${a}</button>`).join('')}</div>`;
      m.setButtons([]);
      html.querySelectorAll('.ans').forEach((b) => (b.onclick = () => {
        const k = +b.dataset.k;
        html.querySelectorAll('.ans').forEach((x) => (x.disabled = true));
        if (k === q.c) { score++; b.classList.add('right'); W.Audio.sfx('coin'); } else { b.classList.add('wrong'); html.querySelectorAll('.ans')[q.c].classList.add('right'); W.Audio.sfx('error'); }
        setTimeout(() => { i++; show(); }, 900);
      }));
    };
    const finish = () => {
      W.Clock.advance(45);
      const s = S();
      if (score >= 7) {
        html.innerHTML = `<div class="exam center"><h3 class="good">PASSED — ${score}/10</h3><p>You are sent straight to the academy fast-track: a full afternoon of training in arrest technique, traffic control, law and de-escalation.</p><p>🎖️ At the end of the day the commissioner swears you in. <b>Welcome to the force, officer!</b></p><p class="muted">Go to the locker (bottom-left of the station) to go on duty.</p></div>`;
        s.job = 'police'; s.policeDuty = false; s.shift = null; s.policeCallsToday = 0;
        W.Clock.advance(120);
        W.Audio.sfx('win');
      } else {
        s.examFailedDay = s.day;
        html.innerHTML = `<div class="exam center"><h3 class="bad">FAILED — ${score}/10</h3><p>You need at least 7 correct answers. You may retake the exam tomorrow.</p></div>`;
        W.Audio.sfx('lose');
      }
      m.setButtons([{ label: 'Continue', cls: 'primary', onClick: () => m.close() }]);
    };
    show();
  }
  Jobs.locker = function () {
    const s = S();
    if (s.job !== 'police') return UI.toast('This locker room is for officers only.', 'info');
    s.policeDuty = !s.policeDuty;
    if (s.policeDuty) { Jobs.callT = 8; UI.toast('👮 You put on your uniform. <b>On duty</b> — dispatch will send you calls.', 'good'); }
    else { Jobs.call = null; Jobs.suspect = null; UI.toast('You are now off duty.', 'info'); }
    W.Audio.sfx('door');
  };

  const SUSPECT_LOOK = { shirt: '#111', pants: '#334155', skin: '#e0b58f', hair: '#111', cap: '#7f1d1d' };
  function newCall() {
    const WD = W.World;
    const r = Math.random();
    const P = W.Player;
    let call;
    if (r < 0.35) {
      const shop = U.pick(['market', 'hardware', 'diner', 'jewelry'].map((id) => WD.byId(id)));
      call = { type: 'theft', title: `Shoplifter fleeing ${shop.name}`, x: (shop.out.x + 0.5) * TS, y: (shop.out.y + 0.5) * TS, pay: 60, t: 75, started: false };
    } else if (r < 0.65) {
      const it = U.pick(WD.intersections);
      const corner = [[it.vx - 1, it.hy - 1], [it.vx + 2, it.hy + 2]][U.randi(0, 1)];
      call = { type: 'traffic', title: 'Traffic lights malfunction — direct traffic', x: (corner[0] + 0.5) * TS, y: (corner[1] + 0.5) * TS, pay: 35, t: 80, hold: 0 };
    } else if (r < 0.85) {
      const h = U.pick(WD.buildings.filter((b) => b.type === 'house'));
      call = { type: 'noise', title: `Noise complaint at ${h.address}`, bid: h.id, x: (h.out.x + 0.5) * TS, y: (h.out.y + 0.5) * TS, pay: 30, t: 90 };
    } else {
      call = { type: 'patrol', title: 'Patrol the park — reports of suspicious activity', x: 35 * TS, y: 46.5 * TS, pay: 25, t: 90, hold: 0 };
    }
    if (U.dist(call.x, call.y, P.x, P.y) < 4 * TS) return newCall();
    Jobs.call = call;
    W.Audio.sfx('radio');
    UI.toast('📻 <b>Dispatch:</b> ' + call.title + ` (${call.t}s)`, 'info', 5000);
  }
  function callDone(ok, msg) {
    const s = S(), c = Jobs.call;
    Jobs.call = null; Jobs.suspect = null; Jobs.callT = U.rand(22, 40);
    if (ok) {
      s.policeCallsToday++; s.stats.calls++;
      W.addMoney(c.pay, 'call'); s.stats.earnedJobs += c.pay;
      UI.toast('✅ ' + msg + ` (+${U.money(c.pay)}, calls today: ${s.policeCallsToday})`, 'good');
    } else UI.toast('❌ ' + msg, 'bad');
  }
  Jobs.noiseCall = function (b) {
    const c = Jobs.call;
    if (!c || c.type !== 'noise' || c.bid !== b.id) return false;
    W.Clock.advance(10);
    callDone(true, `You talk to the residents of ${b.address}. The music goes down.`);
    return true;
  };

  /* ---------------- per-frame update */
  Jobs.update = function (dt) {
    const s = S(), m = s.minutes;
    // shift end
    if (s.shift && s.shift.active && (m >= 17 * 60 || s.shift.day !== s.day)) endShift(false);
    // no-show
    const hiredBefore = s.jobDay == null || s.jobDay < s.day || s.jobMin < 9 * 60 + 15;
    if ((s.job === 'cashier' || s.job === 'courier') && hiredBefore && isWorkday() && m > 9 * 60 + 15 && m < 17 * 60 && (!s.shift || s.shift.day !== s.day) && s.noShowDay !== s.day) {
      s.noShowDay = s.day;
      s.strikes = (s.strikes || 0) + 1;
      if (s.strikes >= 3) Jobs.fire(s.job, 'You did not show up for work three times. You are fired.');
      else UI.toast(`⚠️ You didn't show up for work today. Warning ${s.strikes}/3.`, 'bad', 5000);
    }
    // police dispatch (city only)
    if (s.job === 'police' && s.policeDuty && W.Game.sceneId === 'city' && W.Police.wanted === 0) {
      if (!Jobs.call) { Jobs.callT -= dt; if (Jobs.callT <= 0) newCall(); }
      else {
        const c = Jobs.call, P = W.Player;
        c.t -= dt;
        const d = U.dist(c.x, c.y, P.x, P.y);
        if (c.type === 'theft') {
          if (!c.started && d < 9 * TS) {
            c.started = true;
            Jobs.suspect = { x: c.x, y: c.y, tx: Math.floor(c.x / TS), ty: Math.floor(c.y / TS), dx: 0, dy: 0, phase: 0, angle: 0 };
            UI.toast('🏃 The suspect is running! Catch him!', 'info');
          }
          const sp = Jobs.suspect;
          if (sp) {
            moveSuspect(sp, dt);
            if (U.dist(sp.x, sp.y, P.x, P.y) < 22) callDone(true, 'Suspect caught and handcuffed. Stolen goods returned.');
          }
        } else if (c.type === 'traffic' || c.type === 'patrol') {
          if (d < 40) { c.hold += dt; if (c.hold >= (c.type === 'traffic' ? 7 : 6)) callDone(true, c.type === 'traffic' ? 'Traffic flowing again until the technicians arrive.' : 'Park patrolled. All quiet.'); }
          else c.hold = Math.max(0, c.hold - dt);
        }
        if (Jobs.call && Jobs.call.t <= 0) callDone(false, 'You were too late for the call. Dispatch is not impressed.');
      }
    }
  };
  function moveSuspect(p, dt) {
    const P = W.Player, T = W.T;
    const ok = (x, y) => { const t = W.World.tile(x, y); return t === T.WALK || t === T.PLAZA || t === T.PARK; };
    const gx = p.tx * TS + 16, gy = p.ty * TS + 16;
    const dx = gx - p.x, dy = gy - p.y, d = Math.hypot(dx, dy);
    const sp = 112;
    if (d < 2) {
      p.x = gx; p.y = gy;
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => ok(p.tx + a, p.ty + b));
      // run away from the player
      dirs.sort((a, b) => U.dist((p.tx + b[0]) * TS, (p.ty + b[1]) * TS, P.x, P.y) - U.dist((p.tx + a[0]) * TS, (p.ty + a[1]) * TS, P.x, P.y));
      const pick = Math.random() < 0.75 ? dirs[0] : U.pick(dirs);
      if (pick) { p.tx += pick[0]; p.ty += pick[1]; }
    } else {
      p.x += (dx / d) * Math.min(d, sp * dt); p.y += (dy / d) * Math.min(d, sp * dt);
      p.angle = Math.atan2(dy, dx); p.phase += dt * 22;
    }
  }
  Jobs.draw = function (ctx) {
    const c = Jobs.call;
    if (!c) return;
    const t = performance.now() / 1000;
    if (c.type === 'traffic' || c.type === 'patrol') {
      ctx.strokeStyle = `rgba(59,130,246,${0.5 + Math.sin(t * 4) * 0.3})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(c.x, c.y, 40, 0, 7); ctx.stroke();
      if (c.hold > 0) { ctx.strokeStyle = '#22c55e'; ctx.beginPath(); ctx.arc(c.x, c.y, 44, -Math.PI / 2, -Math.PI / 2 + (c.hold / 7) * Math.PI * 2); ctx.stroke(); }
    }
    if (Jobs.suspect) W.drawPerson(ctx, Jobs.suspect.x, Jobs.suspect.y, Jobs.suspect.angle, Object.assign({ moving: true, phase: Jobs.suspect.phase, label: 'SUSPECT', labelColor: '#fca5a5' }, SUSPECT_LOOK));
  };
  Jobs.markers = function () {
    const s = S(), out = [];
    if (Jobs.onShift() && s.shift.job === 'courier') s.shift.parcels.forEach((p) => { if (!p.done && !p.broken) { const b = W.World.byId(p.bid); out.push({ x: (b.out.x + 0.5) * TS, y: (b.out.y + 0.5) * TS, color: '#a855f7', label: p.address }); } });
    if (Jobs.call) out.push({ x: Jobs.suspect ? Jobs.suspect.x : Jobs.call.x, y: Jobs.suspect ? Jobs.suspect.y : Jobs.call.y, color: '#3b82f6', label: Jobs.call.title });
    return out;
  };
  Jobs.panel = function () {
    const s = S();
    if (Jobs.onShift() && s.shift.job === 'courier') return '<b>📦 Courier route</b>' + routeHTML() + '<small>Deliver all before 17:00</small>';
    if (Jobs.onShift() && s.shift.job === 'cashier') return `<b>🛒 Cashier shift</b><br>Served ${s.shift.served}/8 · mistakes ${s.shift.mistakes}/3<br><small>Go to register 1 to work</small>`;
    if (s.job === 'police' && s.policeDuty) return `<b>👮 On duty</b><br>Calls today: ${s.policeCallsToday}/3${Jobs.call ? `<br>📻 ${Jobs.call.title}<br><small>${Math.ceil(Jobs.call.t)}s left${Jobs.call.hold ? ' · hold position ' + Math.round(Jobs.call.hold) + 's' : ''}</small>` : '<br><small>Waiting for dispatch…</small>'}`;
    if ((s.job === 'cashier' || s.job === 'courier') && isWorkday() && s.minutes >= 6 * 60 && s.minutes < 9 * 60 + 15 && (!s.shift || s.shift.day !== s.day)) return `<b>💼 Work today</b><br>Clock in at ${s.job === 'cashier' ? 'FreshMart (register 1)' : 'SwiftParcel (dispatch desk)'} before 09:15`;
    return '';
  };
  Jobs.endOfDay = function () {
    const s = S();
    if (s.job === 'police') {
      if (s.policeCallsToday >= 3) { W.addMoney(JOB_INFO.police.wage, 'police salary'); s.stats.earnedJobs += JOB_INFO.police.wage; UI.toast(`👮 Daily police salary paid: ${U.money(JOB_INFO.police.wage)}`, 'good'); }
      else if (s.policeDuty || s.policeCallsToday > 0) UI.toast(`👮 Only ${s.policeCallsToday}/3 calls answered — no daily salary.`, 'bad');
    }
    s.policeCallsToday = 0;
    if (s.shift && s.shift.active) endShift(false);
  };
})();
