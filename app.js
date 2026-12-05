'use strict';
// Lootlabbet: the probability, percent and money behind loot boxes, for åk 7–9.
// core.js (stations, stars, sound, result) stays as it is; this file is the content.
// Every number shown is computed here from the same few constants – nothing is typed in by hand.

const TIERS = [
  { id: 'v', name: 'Vanlig', pl: 'vanliga', item: 'Däckspår', p: 0.79, col: '#7b8496', value: 2, yr: [0.6, 1], yt: [0.6, 0.7, 0.8, 0.9, 1] },
  { id: 'o', name: 'Ovanlig', pl: 'ovanliga', item: 'Neonfälgar', p: 0.15, col: '#23885d', value: 10, yr: [0, 0.4], yt: [0, 0.1, 0.2, 0.3, 0.4] },
  { id: 's', name: 'Sällsynt', pl: 'sällsynta', item: 'Plasmaspoiler', p: 0.05, col: '#3463d1', value: 40, yr: [0, 0.15], yt: [0, 0.05, 0.1, 0.15] },
  { id: 'l', name: 'Legendarisk', pl: 'legendariska', item: 'Kometlack', p: 0.01, col: '#b07800', value: 400, yr: [0, 0.04], yt: [0, 0.01, 0.02, 0.03, 0.04] },
];
const BOX = 280;                 // ◆ per Stjärnlåda
const BASE = 10;                 // ◆ per krona in the 1 000 ◆ bundle
const BOXKR = BOX / BASE;        // 28 kr
const BUNDLES = [{ g: 450, k: 50 }, { g: 1000, k: 100 }, { g: 2750, k: 250 }, { g: 6000, k: 500 }];

const R = (a) => a[Math.floor(Math.random() * a.length)];
const NB = ' ';
const num = (x, d) => fmt(x, d ?? (Number.isInteger(x) ? 0 : (Math.abs(x * 10 - Math.round(x * 10)) < 1e-9 ? 1 : 2)));
const pcb = (x) => (x > 0.9995 ? '>' + NB + '99,9' + NB + '%' : x < 0.0005 && x > 0 ? '<' + NB + '0,1' + NB + '%' : pc(x, 1));
const pc = (x, d) => num(Math.round(x * 100 * 1e6) / 1e6, d) + NB + '%';
const kr = (x, d) => num(Math.round(x * 100) / 100, d) + NB + 'kr';
const krx = (x) => fmt(x, 2) + NB + 'kr';
const gl = (x) => fmt(x) + NB + '◆';
const pow = (b, e) => `${num(b)}<sup>${e}</sup>`;
const atLeast = (p, n) => 1 - (1 - p) ** n;
const nFor = (p, goal) => Math.ceil(Math.log(1 - goal) / Math.log(1 - p) - 1e-9);
const pityMean = (p, N) => (1 - (1 - p) ** N) / p;
const draw = () => { let r = Math.random(); for (let i = 0; i < 3; i++) { if (r < TIERS[i].p) return i; r -= TIERS[i].p; } return 3; };
// options: the right one first, then distinct wrong ones (at most four in all)
function opts(right, ...wrongs) { const out = [right]; for (const w of wrongs) if (w != null && w !== '' && !out.includes(w) && out.length < 4) out.push(w); return out; }
function task(q, answers, why, extra = {}) { return { q, right: answers[0], wrong: answers.slice(1), why, hint: extra.hint || why, miss: extra.miss || {}, tag: extra.tag }; }

const G = game({ id: 'lootlabbet', stations: [
  { id: 'open', max: 6, start: startOpen },
  { id: 'once', max: 6, start: startOnce },
  { id: 'streak', max: 6, start: startStreak },
  { id: 'coins', max: 6, start: startCoins },
  { id: 'house', max: 6, start: startHouse },
  { id: 'quiz', max: 8, start: startQuiz },
] });
const { feedback, finish } = G;
let redraw = null;
let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => redraw?.(), 120); });

// ---------- shared pieces ----------

// "Predict first": a question with choices; the model below opens when the pupil has guessed
function predict(sid, q, answers, after) {
  const box = $(sid + '-predict'); const ctrl = $(sid + '-ctrl'); ctrl.disabled = true; box.hidden = false;
  box.innerHTML = `<p class="ptitle">Gissa först</p><p class="pq">${q}</p><div class="choices"></div>`;
  const ch = box.querySelector('.choices');
  for (const a of answers) {
    const b = document.createElement('button'); b.type = 'button'; b.innerHTML = a;
    b.onclick = () => { box.innerHTML = `<p class="ptitle">Din gissning: <b>${a}</b></p><p class="pq">${after}</p>`; box.dataset.guess = a; ctrl.disabled = false; G.audio(); };
    ch.append(b);
  }
}
function settle(sid, text) { const box = $(sid + '-predict'); if (box.dataset.guess && !box.dataset.done) { box.dataset.done = '1'; box.innerHTML = `<p class="ptitle">Du gissade: <b>${box.dataset.guess}</b></p><p class="pq">${text}</p>`; } }
function resetStation(sid) {
  $(sid + '-explore').hidden = false; $(sid + '-round').hidden = true; $(sid + '-round').innerHTML = '';
  const pb = $(sid + '-predict'); delete pb.dataset.guess; delete pb.dataset.done;
  $(sid + '-go').onclick = () => { $(sid + '-explore').hidden = true; const box = $(sid + '-round'); box.hidden = false; redraw = null; window.scrollTo(0, 0); ROUNDS[sid](box); };
}
const tabs = (el, items, active, onPick) => {
  el.innerHTML = ''; for (const [val, label] of items) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'tab'; b.textContent = label; b.setAttribute('aria-pressed', String(val === active));
    b.onclick = () => { el.querySelectorAll('.tab').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); onPick(val); }; el.append(b);
  }
};

// A challenge round: tasks from generators. A miss gets an explanation of that mistake first, then the
// worked solution; a task missed on the first try comes back as a similar one at the end of the round.
function round(sid, plan, box, learned, closing) {
  const n = plan.length; const marks = Array(n).fill(''); let got = 0; let cur = -1;
  const queue = plan.map((g, i) => ({ g, i, again: false }));
  box.innerHTML = `<div class="dots" aria-hidden="true"></div><p class="tag"></p><div class="question"></div><div class="choices"></div><div class="feedback" aria-live="polite"></div><button class="primary next" type="button" hidden>Nästa</button>`;
  const [dots, tag, q, ch, fb, next] = ['.dots', '.tag', '.question', '.choices', '.feedback', '.next'].map((s) => box.querySelector(s));
  const paint = () => { dots.innerHTML = marks.map((m, i) => `<span class="dot ${m} ${i === cur ? 'now' : ''}">${m === 'ok' ? '✓' : m === 'miss' ? '↻' : i + 1}</span>`).join(''); };
  const show = () => {
    const it = queue.shift(); const t = it.g(); let tries = 0; let done = false; cur = it.i; paint();
    tag.textContent = it.again ? 'Repris – en liknande uppgift' : `Uppgift ${it.i + 1} av ${n}${t.tag ? ' · ' + t.tag : ''}`;
    q.innerHTML = t.q; fb.className = 'feedback'; fb.innerHTML = ''; next.hidden = true; ch.innerHTML = '';
    for (const a of shuffle([t.right, ...t.wrong])) {
      const b = document.createElement('button'); b.type = 'button'; b.innerHTML = a;
      b.onclick = () => {
        if (done || b.classList.contains('wrong')) return;
        if (a === t.right) {
          done = true; b.classList.add('right'); b.innerHTML = '✓ ' + a;
          if (!it.again) { marks[it.i] = tries ? 'miss' : 'ok'; if (!tries) got++; }
          paint(); feedback(fb, true, `<b>✓ Rätt!</b> ${t.why}`);
          next.hidden = false; next.textContent = queue.length ? 'Nästa' : 'Se resultatet'; next.focus({ preventScroll: true });
        } else {
          tries++; b.classList.add('wrong'); b.innerHTML = '✗ ' + a; sk('hint');
          if (tries === 1 && !it.again) queue.push({ ...it, again: true });
          const why = tries === 1 ? (t.miss[a] || t.hint) : `<b>Så här:</b> ${t.why}`;
          feedback(fb, false, `<b>✗ Inte riktigt.</b> ${why} ${tries === 1 ? 'Prova igen.' : 'Välj det rätta svaret.'}`);
        }
      };
      ch.append(b);
    }
  };
  next.onclick = () => {
    if (queue.length) { show(); box.scrollIntoView?.({ block: 'start' }); return; }
    cur = -1; paint();
    finish(sid, got, n, box, `rätt på första försöket.<br><span class="stars" aria-hidden="true">${'★'.repeat(got)}${'☆'.repeat(n - got)}</span>${closing ? ' ' + closing(got, n) : ''}<p class="learned"><b>Det här kan du nu:</b> ${learned}</p>`);
  };
  show();
}

// a line chart in SVG, drawn at the width it gets so the text stays readable on a phone
function lineChart(el, o) {
  const W = Math.max(260, Math.round(el.clientWidth || 600)); const H = o.h || Math.round(Math.min(250, Math.max(190, W * 0.46)));
  const L = 50; const Rm = 14; const T = 12; const B = 30;
  const lx = (v) => (o.xlog ? Math.log10(Math.max(v, o.x[0])) : v);
  const X = (v) => L + (lx(v) - lx(o.x[0])) / (lx(o.x[1]) - lx(o.x[0]) || 1) * (W - L - Rm);
  const Y = (v) => T + (1 - (Math.min(Math.max(v, o.y[0]), o.y[1]) - o.y[0]) / (o.y[1] - o.y[0])) * (H - T - B);
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="${o.label}">`;
  for (const [v, lab] of o.yt) s += `<line x1="${L}" x2="${W - Rm}" y1="${Y(v)}" y2="${Y(v)}" class="grid"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" class="ax">${lab}</text>`;
  for (const [v, lab] of o.xt) s += `<text x="${X(v)}" y="${H - 9}" text-anchor="middle" class="ax">${lab}</text>`;
  s += `<line x1="${L}" x2="${L}" y1="${T}" y2="${H - B}" class="axis"/><line x1="${L}" x2="${W - Rm}" y1="${H - B}" y2="${H - B}" class="axis"/>`;
  for (const h of o.hl || []) s += `<line x1="${L}" x2="${W - Rm}" y1="${Y(h.y)}" y2="${Y(h.y)}" stroke="${h.col}" stroke-width="2" stroke-dasharray="6 5"/><text x="${L + 6}" y="${Y(h.y) - 6}" class="lab" fill="${h.col}">${h.label}</text>`;
  for (const se of o.series) if (se.pts.length) s += `<polyline fill="none" stroke="${se.col}" stroke-width="${se.w || 3}" ${se.dash ? `stroke-dasharray="${se.dash}"` : ''} stroke-linejoin="round" points="${se.pts.map(([x, y]) => `${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join(' ')}"/>`;
  for (const p of o.pts || []) s += `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="7" fill="${p.col}" stroke="#fff" stroke-width="2"/>`;
  el.innerHTML = s + '</svg>' + (o.legend ? `<p class="legend">${o.legend.map(([col, dash, lab]) => `<span><svg width="28" height="10" aria-hidden="true"><line x1="0" x2="28" y1="5" y2="5" stroke="${col}" stroke-width="3" ${dash ? `stroke-dasharray="${dash}"` : ''}/></svg>${lab}</span>`).join('')}</p>` : '');
}
// horizontal bars with a mark for the stated value
function hbars(el, rows, max) {
  el.innerHTML = rows.map((r) => `<div class="hrow"><span class="hlab">${r.label}</span><span class="htrack"><span class="hfill" style="width:${Math.min(100, 100 * r.v / max)}%;background:${r.col}"></span>${r.mark != null ? `<span class="hmark" style="left:${Math.min(100, 100 * r.mark / max)}%"></span>` : ''}</span><span class="hval">${r.text}</span></div>`).join('');
}

// ---------- Station 1: open packs ----------
function startOpen() {
  resetStation('open');
  let counts = [0, 0, 0, 0]; let total = 0; let samples = []; let nextSample = 1; let show = 3;
  predict('open', 'Du öppnar 100 lådor. Chansen för <b>sällsynt</b> är 5 %. Hur många sällsynta får du?', ['exakt 5', 'ungefär 5', 'ungefär 20', 'minst 10'],
    'Öppna 100 lådor och se.');
  const record = () => { while (total >= nextSample) { samples.push([total, ...counts]); nextSample = Math.max(nextSample + 1, Math.ceil(nextSample * 1.04)); } };
  const openN = (k) => {
    const got = [0, 0, 0, 0]; const items = [];
    for (let i = 0; i < k; i++) { const t = draw(); counts[t]++; got[t]++; total++; record(); if (k <= 10) items.push(t); }
    if (samples.at(-1)?.[0] !== total) samples.push([total, ...counts]);
    const rev = $('open-reveal');
    rev.innerHTML = k <= 10 ? items.map((t, i) => `<span class="loot t-${TIERS[t].id}" style="animation-delay:${i * 60}ms"><b>${TIERS[t].name}</b>${TIERS[t].item}</span>`).join('')
      : `<p class="small">${fmt(k)} lådor öppnade: ${TIERS.map((t, i) => `${fmt(got[i])} ${t.pl}`).join(', ')}.</p>`;
    if (got[3]) G.fanfare(); else G.tone(520, 0.08, 0.12);
    if (k === 100) settle('open', `Det blev <b>${got[2]}</b> sällsynta. I genomsnitt blir det 5 (100 × 5 %), men sällan exakt 5 – slumpen varierar. Prova 100 några gånger till.`);
    if (k === 10000) $('open-insight').innerHTML = `Efter ${fmt(total)} lådor: legendariska ${pc(counts[3] / total, 2)}, sällsynta ${pc(counts[2] / total, 2)}. Ju fler lådor, desto närmare de angivna chanserna hamnar andelarna – <b>de stora talens lag</b>. Med bara 10 lådor kan andelen legendariska bara bli 0 %, 10 %, 20 % … aldrig 1 %.`;
    paint();
  };
  const paint = () => {
    $('open-total').innerHTML = total ? `<b>${fmt(total)}</b> lådor · ${gl(total * BOX)} ≈ ${kr(total * BOXKR)}` : 'Inga lådor öppnade än.';
    hbars($('open-bars'), TIERS.map((t, i) => ({ label: t.name, v: total ? counts[i] / total : 0, col: t.col, mark: t.p,
      text: `${total ? pc(counts[i] / total, 1) : '–'} <small>anges ${pc(t.p, 0)}</small>` })), 1);
    const t = TIERS[show]; const xmax = Math.max(10, total);
    const xt = [1, 10, 100, 1000, 10000, 100000].filter((v) => v <= xmax).map((v) => [v, fmt(v)]);
    const yt = t.yt.map((v) => [v, pc(v, 0)]);
    lineChart($('open-line'), { x: [1, xmax], xlog: true, y: t.yr, xt, yt, label: `Andel ${t.pl} efter antal lådor`,
      hl: [{ y: t.p, col: '#1d1b33', label: `anges ${pc(t.p, 0)}` }],
      series: [{ pts: samples.map((s) => [s[0], s[show + 1] / s[0]]), col: t.col }],
      legend: [[t.col, '', `andel ${t.pl} hittills`], ['#1d1b33', '6 5', 'angiven chans']] });
  };
  tabs($('open-tabs'), TIERS.map((t, i) => [i, t.name]), show, (v) => { show = v; paint(); });
  document.querySelectorAll('#open-ctrl [data-n]').forEach((b) => { b.onclick = () => openN(Number(b.dataset.n)); });
  $('open-reset').onclick = () => { counts = [0, 0, 0, 0]; total = 0; samples = []; nextSample = 1; $('open-reveal').innerHTML = ''; $('open-insight').innerHTML = ''; paint(); };
  $('open-reveal').innerHTML = ''; $('open-insight').innerHTML = ''; paint(); redraw = paint;
}

const S1 = {
  count() {
    const t = R(TIERS.slice(1)); const n = R([100, 200, 300, 500, 1000, 2000]); const e = Math.round(n * t.p);
    return task(`Du öppnar <b>${fmt(n)}</b> lådor. Chansen för <b>${t.name.toLowerCase()}</b> är ${pc(t.p, 0)}. Ungefär hur många ${t.pl} väntar du dig?`,
      opts(`ungefär ${fmt(e)}`, `ungefär ${fmt(e * 10)}`, `ungefär ${fmt(e * 2)}`, `ungefär ${fmt(Math.round(t.p * 100))}`, `ungefär ${fmt(e + 7)}`),
      `Väntat antal = antal × sannolikhet: ${fmt(n)} × ${fmt(t.p, 2)} = ${fmt(e)}. Det blir sällan exakt så många, men ungefär.`,
      { hint: 'Väntat antal = antal lådor × sannolikheten (skriv procenten som decimaltal).' });
  },
  freq() {
    const [N, k] = R([[20, 1], [40, 2], [40, 3], [50, 5], [80, 6], [200, 15], [400, 10], [80, 2]]); const r = k / N;
    return task(`Du öppnade <b>${N}</b> lådor och fick <b>${k}</b> sällsynta. Vilken är den relativa frekvensen för sällsynt?`,
      opts(pc(r), pc(k / 100), pc(N / k / 100), '5' + NB + '%', pc(r * 10)),
      `Relativ frekvens = antal gånger / antal försök: ${k} / ${N} = ${num(r)} = ${pc(r)}. Den angivna chansen är 5 %${Math.abs(r - 0.05) < 1e-9 ? ' – precis lika.' : '. Skillnaden är slumpen; med få lådor blir den ofta stor.'}`,
      { hint: 'Dela antalet sällsynta med antalet lådor och skriv svaret i procent.', miss: { ['5' + NB + '%']: 'Det är den angivna chansen – frågan gäller vad du faktiskt fick.' } });
  },
  large() {
    return R([
      () => task('Fyra spelare öppnar olika många lådor. Vems andel legendariska hamnar troligen <b>närmast 1 %</b>?',
        ['Den som öppnar 10 000', 'Den som öppnar 10', 'Den som öppnar 100', 'Alla hamnar lika nära'],
        'Ju fler försök, desto närmare hamnar den relativa frekvensen sannolikheten – de stora talens lag. Med 10 lådor kan andelen bara bli 0 %, 10 %, 20 % …'),
      () => task('Mia öppnade 10 lådor och fick <b>ingen</b> legendarisk (1 % chans). Vad säger det?',
        ['Inget konstigt – noll är det vanligaste på 10 lådor', 'Lådan är riggad – hon borde fått en', 'Chansen har sjunkit', 'Nästa låda blir legendarisk'],
        `Chansen att få noll på 10 lådor är 0,99<sup>10</sup> ≈ ${pc(0.99 ** 10, 0)}. Det troligaste är alltså att man inte får någon.`),
      () => task('Sam fick 3 legendariska på 20 lådor, alltså 15 %. Vad är rimligast?',
        ['Tur – på få lådor varierar andelen mycket', 'Den verkliga chansen är 15 %', 'Nästa låda blir säkert vanlig', 'Spelet har höjt chansen för Sam'],
        'På 20 lådor är varje legendarisk 5 procentenheter. Slumpen ger stora utslag på få försök; den angivna 1 % gäller i längden, över väldigt många lådor.'),
    ])();
  },
  addOr() {
    return R([
      () => task('Hur stor är chansen att en låda <b>inte</b> blir vanlig (79 %)?', ['21' + NB + '%', '79' + NB + '%', '1' + NB + '%', '6' + NB + '%'],
        '100 % − 79 % = 21 %. Det stämmer med 15 % + 5 % + 1 % = 21 %.', { hint: 'Alla chanser i en låda blir tillsammans 100 %.' }),
      () => task('Hur stor är chansen att en låda blir <b>sällsynt eller legendarisk</b>?', ['6' + NB + '%', '5' + NB + '%', '0,05' + NB + '%', '1' + NB + '%'],
        'En låda kan inte bli både och, så chanserna adderas: 5 % + 1 % = 6 %.', { hint: '”Eller” i samma låda: lägg ihop chanserna.', miss: { ['0,05' + NB + '%']: 'Du multiplicerade. Det gör man för ”både … och” i två olika lådor. ”Eller” i samma låda: addera.' } }),
    ])();
  },
  twice() {
    return task('Hur stor är chansen att <b>två lådor i rad</b> båda blir legendariska (1 % var)?', ['0,01' + NB + '%', '2' + NB + '%', '1' + NB + '%', '0,1' + NB + '%'],
      'Två steg i rad: multiplicera. 0,01 × 0,01 = 0,0001 = 0,01 %. Alltså ungefär en gång på 10 000 par.', { tag: 'Kluring', hint: 'Båda ska hända – en efter en. Multiplicera chanserna som decimaltal.', miss: { ['2' + NB + '%']: 'Adderar gör man för ”eller” i samma låda. Här ska båda hända: multiplicera.' } });
  },
};

// ---------- Station 2: at least once ----------
function startOnce() {
  resetStation('once');
  let p = 0.01; const slider = $('once-n');
  predict('once', 'Chansen är 1 % per låda. Du öppnar 100 lådor. Hur stor är chansen att få <b>minst en</b> legendarisk?', ['100 %', 'ungefär 63 %', 'ungefär 50 %', '1 %'],
    'Dra reglaget eller använd piltangenterna – se kurvan.');
  const paint = () => {
    const n = Number(slider.value); const P = atLeast(p, n); $('once-nv').textContent = n;
    $('once-out').innerHTML = `<div><span>Minst en</span><b>${pcb(P)}</b></div><div><span>Ingen alls</span><b>${pcb(1 - P)}</b></div><div><span>Kostnad</span><b>${kr(n * BOXKR)}</b></div><div><span>Väntat antal</span><b>${num(Math.round(n * p * 100) / 100)}</b></div>`;
    const pts = []; for (let k = 0; k <= 500; k += 2) pts.push([k, atLeast(p, k)]);
    const naive = [[0, 0], [Math.min(500, 1 / p), 1], [500, 1]];
    const n50 = nFor(p, 0.5); const n90 = nFor(p, 0.9);
    lineChart($('once-chart'), { x: [0, 500], y: [0, 1], xt: [0, 100, 200, 300, 400, 500].map((v) => [v, String(v)]), yt: [0, 0.5, 0.9, 1].map((v) => [v, pc(v, 0)]),
      label: `Chans för minst en på n lådor med ${pc(p)} per låda`, series: [{ pts: naive, col: '#c0502a', dash: '7 6', w: 2 }, { pts, col: '#4a2c9b' }],
      pts: [{ x: n, y: P, col: '#4a2c9b' }], legend: [['#4a2c9b', '', '1 − (1 − p)ⁿ'], ['#c0502a', '7 6', 'fel sätt: n · p']] });
    $('once-keys').innerHTML = `Med ${pc(p)}: 50 % chans kräver <b>${n50}</b> lådor (${kr(n50 * BOXKR)}), 90 % kräver <b>${n90}</b> (${kr(n90 * BOXKR)}). I genomsnitt behövs <b>${fmt(1 / p)}</b> lådor till den första (${kr(BOXKR / p)}).`;
    if (n === 100 && p === 0.01) settle('once', `Svaret är ${pc(atLeast(0.01, 100), 1)} – inte 100 %. Det röda strecket visar det vanliga misstaget att lägga ihop chanserna.`);
  };
  tabs($('once-p'), [[0.005, '0,5 %'], [0.01, '1 %'], [0.02, '2 %'], [0.05, '5 %']], p, (v) => { p = v; paint(); });
  slider.value = 100; slider.oninput = paint;
  paint(); redraw = paint;
}

const S2 = {
  atLeast() {
    const [p, n] = R([[0.01, 10], [0.01, 50], [0.01, 100], [0.01, 200], [0.02, 20], [0.02, 50], [0.02, 100], [0.05, 10], [0.05, 20], [0.1, 10], [0.1, 20]]);
    const P = atLeast(p, n); const naive = n * p >= 1 ? '100' + NB + '%' : pc(n * p, 1);
    return task(`Chansen är <b>${pc(p)}</b> per låda. Du öppnar <b>${n}</b> lådor. Hur stor är chansen att få <b>minst en</b>?`,
      opts(pc(P, 1), naive, pc(1 - P, 1), pc(p, 1), pc(Math.min(1, P + 0.15), 1)),
      `Chans att missa en låda: ${num(1 - p)}. Att missa alla ${n}: ${pow(1 - p, n)} ≈ ${fmt(1 - P, 3)}. Minst en: 1 − ${fmt(1 - P, 3)} ≈ ${pc(P, 1)}.`,
      { hint: 'Räkna först chansen att ALLA lådor missar: (1 − p)ⁿ. Ta sedan 1 minus det.',
        miss: { [naive]: 'Chanser kan inte bara läggas ihop – då skulle 100 lådor à 1 % ge 100 %, alltså säkert. Men du kan ju missa alla.', [pc(1 - P, 1)]: 'Det där är chansen att INTE få någon. Minst en = 1 minus den.' } });
  },
  none() {
    const [p, n] = R([[0.01, 50], [0.01, 100], [0.02, 50], [0.05, 20], [0.05, 50], [0.1, 10]]); const Q = (1 - p) ** n;
    return task(`Chansen är <b>${pc(p)}</b> per låda. Hur stor är chansen att <b>inte få någon alls</b> på ${n} lådor?`,
      opts(pc(Q, 1), pc(1 - Q, 1), pc(Math.max(0, 1 - n * p), 1), pc(1 - p, 1)),
      `Varje låda missar med chansen ${num(1 - p)}. Alla ${n} ska missa: ${pow(1 - p, n)} ≈ ${pc(Q, 1)}.`,
      { hint: 'Alla lådor ska missa. Multiplicera chansen att missa en låda med sig själv, en gång per låda.' });
  },
  mean() {
    const p = R([0.005, 0.01, 0.02, 0.04, 0.05, 0.1]); const e = Math.round(1 / p);
    return task(`Chansen är <b>${pc(p)}</b> per låda. Hur många lådor behöver du <b>i genomsnitt</b> för att få den första?`,
      opts(fmt(e), fmt(e / 2), fmt(e * 2), num(p * 100), fmt(e + 10)),
      `I genomsnitt behövs 1 / p lådor: 1 / ${num(p)} = ${fmt(e)}. Det är ett genomsnitt – vissa får den direkt, andra behöver betydligt fler.`,
      { hint: 'Är chansen 1 på 20 behövs i genomsnitt 20 försök. Räkna 1 / p.' });
  },
  cost() {
    const p = R([0.01, 0.02, 0.05]); const price = R([20, 25, 28, 30]); const c = price / p;
    return task(`En låda kostar <b>${price} kr</b> och chansen för skinnet är <b>${pc(p)}</b>. Vad kostar det i genomsnitt att få det?`,
      opts(kr(c), kr(price * p * 100), kr(c / 2), kr(c * 2)),
      `I genomsnitt ${fmt(1 / p)} lådor (1 / ${num(p)}). ${fmt(1 / p)} × ${price} kr = ${kr(c)}.`,
      { hint: 'Räkna först hur många lådor som behövs i genomsnitt (1 / p), sedan gånger priset.' });
  },
  half() {
    const p = R([0.01, 0.02, 0.05]); const h = nFor(p, 0.5);
    return task(`Chansen är <b>${pc(p)}</b> per låda. Hur många lådor behövs för att ha <b>minst 50 % chans</b> att få minst en?`,
      opts(fmt(h), fmt(Math.round(0.5 / p)), fmt(Math.round(1 / p)), fmt(Math.round(2 / p))),
      `Pröva med 1 − (1 − p)ⁿ: ${h - 1} lådor ger ${pc(atLeast(p, h - 1), 1)}, ${h} lådor ger ${pc(atLeast(p, h), 1)}. Alltså ${h} lådor – färre än genomsnittet ${fmt(Math.round(1 / p))}, eftersom några få behöver väldigt många.`,
      { tag: 'Kluring', hint: 'Pröva olika n i 1 − (1 − p)ⁿ tills du når 50 %. Halva genomsnittet räcker inte att gissa på.',
        miss: { [fmt(Math.round(0.5 / p))]: `Med ${fmt(Math.round(0.5 / p))} lådor blir chansen bara ${pc(atLeast(p, Math.round(0.5 / p)), 1)} – man kan inte räkna n · p.` } });
  },
};

// ---------- Station 3: does the box remember? and pity timers ----------
function startStreak() {
  resetStation('streak');
  predict('streak', 'Du har öppnat 50 lådor i rad utan legendarisk (1 % per låda, ingen garanti). Hur stor är chansen att nästa blir legendarisk?',
    ['1 %', 'mer än 1 % – den måste snart komma', 'mindre än 1 % – du har otur'], 'Simulera och se vad som hände efter långa svitar.');
  const KS = [0, 20, 50, 100, 200];
  $('streak-table').innerHTML = '';
  $('streak-sim').onclick = () => {
    const seen = KS.map(() => 0); const hit = KS.map(() => 0); let dry = 0;
    for (let i = 0; i < 200000; i++) {
      const leg = Math.random() < 0.01;
      KS.forEach((k, j) => { if (dry >= k) { seen[j]++; if (leg) hit[j]++; } });
      dry = leg ? 0 : dry + 1;
    }
    hbars($('streak-table'), KS.map((k, j) => ({ label: k ? `efter ${k}+ tomma` : 'alla lådor', v: hit[j] / seen[j], col: TIERS[3].col, mark: 0.01,
      text: `${pc(hit[j] / seen[j], 2)} <small>${fmt(hit[j])} av ${fmt(seen[j])}</small>` })), 0.02);
    $('streak-table').insertAdjacentHTML('beforeend', '<p class="small">Strecket = 1 %. Skalan går till 2 %.</p>');
    G.tone(600, 0.08, 0.15);
    settle('streak', 'Efter långa svitar blev nästa låda legendarisk ungefär 1 % av gångerna – precis som annars. Lådan minns ingenting. Att tro att ”nu måste den komma” kallas <b>spelarens felslut</b>.');
  };
  const slider = $('streak-n');
  const paint = () => {
    const N = Number(slider.value); $('streak-nv').textContent = N; const E = pityMean(0.01, N);
    $('streak-out').innerHTML = `<div><span>Utan garanti: minst en på ${N}</span><b>${pc(atLeast(0.01, N), 1)}</b></div><div><span>Med garanti</span><b>100 %</b></div><div><span>Snitt till första</span><b>${num(Math.round(E * 10) / 10)} lådor</b></div><div><span>Värsta fall</span><b>${kr(N * BOXKR)}</b></div>`;
    const without = []; const withP = [];
    for (let k = 0; k <= 200; k += 2) without.push([k, atLeast(0.01, k)]);
    for (let k = 0; k < N; k++) withP.push([k, atLeast(0.01, k)]); withP.push([N - 1, atLeast(0.01, N - 1)], [N, 1], [200, 1]);
    lineChart($('streak-chart'), { x: [0, 200], y: [0, 1], xt: [0, 50, 100, 150, 200].map((v) => [v, String(v)]), yt: [0, 0.5, 1].map((v) => [v, pc(v, 0)]),
      label: `Chans att ha fått den legendariska efter k lådor, med garanti vid ${N}`,
      series: [{ pts: without, col: '#7b8496', dash: '7 6', w: 2 }, { pts: withP, col: '#4a2c9b' }], pts: [{ x: N, y: 1, col: '#4a2c9b' }],
      legend: [['#4a2c9b', '', `med garanti vid ${N}`], ['#7b8496', '7 6', 'utan garanti']] });
  };
  slider.value = 90; slider.oninput = paint; paint(); redraw = paint;
}

const TF = [
  ['Har du fått tre vanliga i rad är chansen större att nästa blir ovanlig.', false, 'Lådorna lottas var för sig. Chansen för ovanlig är 15 % i varje låda, oavsett vad som kom innan.'],
  ['Varje låda lottas oberoende av de tidigare lådorna.', true, 'Ja – därför ändras inte chansen av en lång svit utan träff (om spelet inte har en garanti).'],
  ['Efter fem klave i rad är krona mer sannolik på nästa slantsingling.', false, 'Myntet minns inget: 50 % krona varje gång. Det är spelarens felslut.'],
  ['Med garanti vid låda 90 behöver du aldrig öppna mer än 90 lådor för att få den.', true, 'Ja, garantin sätter ett tak: senast låda 90. Det är också den högsta kostnaden: 90 × 28 kr = 2 520 kr.'],
  ['Med 1 % chans per låda får man alltid en legendarisk på 100 lådor.', false, `Nej – chansen för minst en på 100 lådor är ${pc(atLeast(0.01, 100), 1)}. Ungefär var tredje får ingen.`],
  ['En garanti vid låda 90 ändrar inte chansen i låda 10.', true, 'Ja. Före garantin gäller samma 1 % som vanligt; garantin slår bara till i låda 90 om ingen kommit innan.'],
];
const S3 = {
  fallacy() {
    const k = R([10, 30, 50, 99, 150]);
    return task(`Du har öppnat <b>${k}</b> lådor i rad utan legendarisk (1 % per låda, ingen garanti). Chansen att nästa blir legendarisk?`,
      opts('1' + NB + '%', 'mer än 1 % – den måste snart komma', 'mindre än 1 % – du har otur', pc(Math.min(1, (k + 1) / 100), 0)),
      'Varje låda lottas för sig och minns inget. Chansen är fortfarande 1 % – precis som simuleringen visade.',
      { miss: { 'mer än 1 % – den måste snart komma': 'Det är spelarens felslut. Tidigare missar gör inte nästa låda mer sannolik; simuleringen gav ungefär 1 % även efter 200 tomma.' }, hint: 'Minns lådan vad som hänt tidigare?' });
  },
  tf() {
    const [s, truth, why] = R(TF);
    return task(`Sant eller falskt?<br><b>${s}</b>`, truth ? ['Sant', 'Falskt'] : ['Falskt', 'Sant'], why);
  },
  max() {
    const N = R([50, 80, 90, 100]);
    return task(`Spelet har garanti: senast låda <b>${N}</b> blir legendarisk. En låda kostar 28 kr. Vad kostar det <b>som mest</b> att få den?`,
      opts(kr(N * BOXKR), kr(100 * BOXKR), kr(Math.round(N / 2) * BOXKR), kr(N)),
      `Värsta fallet är att den kommer först i låda ${N}: ${N} × 28 kr = ${kr(N * BOXKR)}.`, { hint: 'Tänk på värsta fallet: hur många lådor kan du behöva som mest?' });
  },
  two() {
    const k = R([40, 80, 89, 89]); const B = k === 89;
    return task(`Garanti vid låda 90, annars 1 %. Alex har öppnat 0 lådor. Bo har öppnat <b>${k}</b> tomma. Vem har störst chans i sin nästa låda?`,
      opts(B ? 'Bo – nästa är hans låda 90' : 'Lika – båda 1 %', B ? 'Lika – båda 1 %' : 'Bo – han har väntat längst', 'Alex – han har inte haft otur', 'Det går inte att säga'),
      B ? 'Bos nästa låda är nummer 90, och där slår garantin till: 100 %. Alex har 1 %.' : `Bos nästa låda är nummer ${k + 1}; garantin gäller först låda 90. Före det har båda 1 %.`,
      { hint: 'Räkna vilken låda i ordningen Bos nästa låda är. Garantin gäller bara låda 90.' });
  },
  mean() {
    const N = R([50, 90, 100]); const E = Math.round(pityMean(0.01, N));
    return task(`1 % per låda och garanti vid låda <b>${N}</b>. Ungefär hur många lådor behövs <b>i genomsnitt</b> till den första?`,
      opts(`ungefär ${E}`, `ungefär ${N}`, 'ungefär 100', `ungefär ${Math.round(N / 2)}`),
      `Utan garanti är snittet 100 lådor. Garantin kapar de långa svitarna, men ${pc(atLeast(0.01, N - 1), 0)} får den redan före låda ${N}. Snittet blir (1 − 0,99<sup>${N}</sup>) / 0,01 ≈ ${E} – lägre än både ${N} och 100.`,
      { tag: 'Kluring', hint: 'Många får den långt före garantin, ingen efter. Snittet hamnar alltså under garantigränsen – men hur långt under?' });
  },
};

// ---------- Station 4: Glimmer back to kronor ----------
function bestBuy(need) {
  let best = null;
  for (let a = 0; a <= 14; a++) for (let b = 0; b <= 6; b++) for (let c = 0; c <= 3; c++) for (let d = 0; d <= 2; d++) {
    const n = [a, b, c, d]; const g = n.reduce((s, x, i) => s + x * BUNDLES[i].g, 0); if (g < need) continue;
    const k = n.reduce((s, x, i) => s + x * BUNDLES[i].k, 0); const parts = n.reduce((s, x) => s + x, 0);
    if (!best || k < best.k || (k === best.k && parts < best.parts)) best = { n, g, k, parts };
  }
  best.text = best.n.map((x, i) => (x ? `${x > 1 ? x + ' × ' : ''}${fmt(BUNDLES[i].g)} ◆` : '')).filter(Boolean).join(' + ');
  return best;
}
function startCoins() {
  resetStation('coins');
  let cart = [0, 0, 0, 0];
  predict('coins', 'Du vill öppna <b>en</b> låda (280 ◆). Paketen finns nedan. Vad måste du minst betala i kronor?', ['28 kr', '50 kr', '25 kr'], 'Lägg paket i korgen och se.');
  const shop = $('coins-shop'); shop.innerHTML = '';
  BUNDLES.forEach((b, i) => {
    const bonus = b.g / (b.k * BASE) - 1;
    const el = document.createElement('button'); el.type = 'button'; el.className = 'bundle';
    el.innerHTML = `<b>${gl(b.g)}</b><span>${kr(b.k)}</span><small>1 ◆ = ${krx(b.k / b.g)}</small><small>${bonus ? `${pc(Math.abs(bonus), 0)} ${bonus > 0 ? 'fler' : 'färre'} ◆ per krona` : 'grundpris: 10 ◆ per krona'}</small>`;
    el.setAttribute('aria-label', `Lägg till ${fmt(b.g)} Glimmer för ${b.k} kronor`);
    el.onclick = () => { cart[i]++; G.tone(700, 0.07, 0.1); paint(); }; shop.append(el);
  });
  const paint = () => {
    const g = cart.reduce((s, x, i) => s + x * BUNDLES[i].g, 0); const k = cart.reduce((s, x, i) => s + x * BUNDLES[i].k, 0);
    const boxes = Math.floor(g / BOX); const left = g - boxes * BOX;
    $('coins-out').innerHTML = `<div><span>Betalt</span><b>${kr(k)}</b></div><div><span>Glimmer</span><b>${gl(g)}</b></div><div><span>Räcker till</span><b>${boxes} ${boxes === 1 ? 'låda' : 'lådor'}</b></div><div><span>Över</span><b>${gl(left)}</b></div><div class="wide"><span>Verkligt pris per låda</span><b>${boxes ? krx(k / boxes) : '–'}</b></div>`;
    $('coins-stack').innerHTML = g ? `<span class="used" style="width:${100 * boxes * BOX / g}%">${boxes * BOX / g > 0.2 ? 'i lådor' : ''}</span><span class="left" style="width:${100 * left / g}%">${left / g > 0.15 ? 'över' : ''}</span>` : '';
    if (g && cart[0] === 1 && g === 450) settle('coins', 'Minsta paketet är 450 ◆ för 50 kr. Lådan ”kostar” 280 ◆ ≈ 28 kr, men du betalar 50 kr – och 170 ◆ blir över och lockar till nästa köp.');
  };
  $('coins-reset').onclick = () => { cart = [0, 0, 0, 0]; paint(); };
  paint();
}
const S4 = {
  convert() {
    const i = R([0, 1, 2, 3]); const b = BUNDLES[i]; const P = R([[180, 360, 720, 900], [250, 750, 1200, 1500], [220, 330, 550, 1100], [240, 360, 600, 1200]][i]); const v = P * b.k / b.g;
    return task(`Paketet <b>${gl(b.g)}</b> kostar <b>${kr(b.k)}</b>. Vad kostar en sak för <b>${gl(P)}</b> i kronor, räknat med det paketet?`,
      opts(kr(v), kr(P / 10), kr(P / 100), kr(v + 5), kr(b.k)),
      `1 ◆ kostar ${b.k} / ${fmt(b.g)} kr. ${fmt(P)} ◆ kostar ${fmt(P)} × ${b.k} / ${fmt(b.g)} = ${kr(v)}.`,
      { hint: 'Räkna ut vad 1 ◆ kostar i just det paketet: pris / antal ◆.', miss: i === 1 ? {} : { [kr(P / 10)]: 'Du räknade med 10 ◆ per krona, men det här paketet har ett annat pris per ◆.' } });
  },
  left() {
    const b = R(BUNDLES); const n = Math.floor(b.g / BOX); const left = b.g - n * BOX;
    return task(`Du köper <b>${gl(b.g)}</b> och öppnar så många lådor (280 ◆) som möjligt. Hur många ◆ blir över?`,
      opts(gl(left), gl(BOX - left), gl(b.g - BOX), gl(left + 100)),
      `${fmt(b.g)} / 280 = ${n} hela lådor (${fmt(n * BOX)} ◆). ${fmt(b.g)} − ${fmt(n * BOX)} = ${fmt(left)} ◆ över – för nästa låda krävs ett nytt köp.`,
      { hint: 'Hur många hela 280 får plats i paketet? Resten blir över.' });
  },
  bonus() {
    const b = R([BUNDLES[0], BUNDLES[2], BUNDLES[3]]); const f = b.g / (b.k * BASE); const ch = Math.round((f - 1) * 100);
    const say = (x) => (x > 0 ? `${x} % fler ◆` : x < 0 ? `${-x} % färre ◆` : 'lika många ◆');
    return task(`Grundpriset är 10 ◆ per krona (1 000 ◆ för 100 kr). Paketet <b>${gl(b.g)}</b> kostar <b>${kr(b.k)}</b>. Jämfört med grundpriset ger det …`,
      opts(say(ch), say(-ch), say(ch * 2), say(0), say(ch + 10)),
      `Till grundpriset ger ${b.k} kr ${fmt(b.k * BASE)} ◆. Förändringsfaktor: ${fmt(b.g)} / ${fmt(b.k * BASE)} = ${num(f)} → ${say(ch)}.`,
      { hint: 'Räkna hur många ◆ samma kronor ger till grundpriset. Dela sedan.' });
  },
  real() {
    const n = R([1, 1, 2, 4, 5]); const best = bestBuy(n * BOX);
    return task(`Du vill öppna <b>${n} ${n === 1 ? 'låda' : 'lådor'}</b> (${gl(n * BOX)}). Paketen: 450 ◆ 50 kr, 1 000 ◆ 100 kr, 2 750 ◆ 250 kr, 6 000 ◆ 500 kr. Vad måste du <b>minst</b> betala?`,
      opts(kr(best.k), kr(n * BOXKR), kr(best.k + 50), kr(best.k - 50 > n * BOXKR ? best.k - 50 : best.k + 100)),
      `Billigast: ${best.text} = ${kr(best.k)} (${gl(best.g - n * BOX)} blir över). Det blir ${krx(best.k / n)} per låda – inte ${kr(BOXKR)}.`,
      { hint: 'Du kan bara köpa hela paket. Pröva vilka paket som räcker till och jämför priserna.', miss: { [kr(n * BOXKR)]: `${kr(n * BOXKR)} är priset om du kunde köpa exakt ${fmt(n * BOX)} ◆. Men du måste köpa hela paket.` } });
  },
  cheapest() {
    const n = R([9, 21]); const best = bestBuy(n * BOX);
    const alts = n === 9 ? [[best.text, best.k], ['3 × 1 000 ◆', 300], ['6 × 450 ◆', 300], ['6 000 ◆', 500]] : [[best.text, best.k], ['2 × 2 750 ◆ + 450 ◆', 550], ['6 × 1 000 ◆', 600], ['3 × 2 750 ◆', 750]];
    return task(`Du vill ha <b>${n} lådor</b> (${gl(n * BOX)}). Vilket köp är billigast?`, alts.map(([t]) => t),
      `${alts.map(([t, k]) => `${t}: ${kr(k)}`).join(' · ')}. Det största paketet som räcker vinner här – men bara för att du ville ha så många lådor.`,
      { tag: 'Kluring', hint: 'Räkna priset för varje köp och kolla att det räcker till alla lådor.' });
  },
};

// ---------- Station 5: expected value and the house edge ----------
function startHouse() {
  resetStation('house');
  const rates = [0.79, 0.15, 0.05, 0.01];
  predict('house', 'Standardlådan kostar 28 kr. 1 000 spelare öppnar 20 lådor var. Vem har tjänat pengar när de är klara?', ['företaget', 'de flesta spelarna', 'ungefär lika'],
    'Ändra lådan om du vill och kör simuleringen.');
  const box = $('house-tiers'); box.innerHTML = '';
  TIERS.forEach((t, i) => {
    if (i === 0) { box.insertAdjacentHTML('beforeend', `<p class="small tierrow"><b>${t.name}</b> (värd ${kr(t.value)}): <b id="house-r0"></b> – resten upp till 100 %</p>`); return; }
    box.insertAdjacentHTML('beforeend', `<label class="slider" for="house-r${i}"><span><b>${t.name}</b> (värd ${kr(t.value)}):</span> <b id="house-r${i}v"></b></label><input type="range" id="house-r${i}" min="0" max="${[0, 40, 20, 10][i]}" step="0.5" value="${rates[i] * 100}">`);
  });
  const EV = () => rates.reduce((s, p, i) => s + p * TIERS[i].value, 0);
  const paint = () => {
    const price = Number($('house-price').value); $('house-price-v').textContent = kr(price);
    for (let i = 1; i < 4; i++) $(`house-r${i}v`).textContent = pc(rates[i], 1); $('house-r0').textContent = pc(rates[0], 1);
    const ev = EV(); const edge = price - ev;
    $('house-out').innerHTML = `<div><span>Väntevärde per låda</span><b>${krx(ev)}</b></div><div><span>Pris</span><b>${kr(price)}</b></div><div class="wide"><span>${edge >= 0 ? 'Företaget behåller i genomsnitt' : 'Spelaren vinner i genomsnitt'}</span><b>${krx(Math.abs(edge))} per låda (${pc(Math.abs(edge) / price, 0)} av priset)</b></div>`;
  };
  for (let i = 1; i < 4; i++) {
    $(`house-r${i}`).oninput = (e) => {
      let v = Number(e.target.value) / 100; const others = rates[1] + rates[2] + rates[3] - rates[i];
      if (others + v > 1) { v = 1 - others; e.target.value = v * 100; }
      rates[i] = Math.round(v * 1000) / 1000; rates[0] = Math.round((1 - rates[1] - rates[2] - rates[3]) * 1000) / 1000; paint();
    };
  }
  $('house-price').value = 28; $('house-price').oninput = paint;
  let last = null;
  const sim = () => {
    const price = Number($('house-price').value); const nets = [];
    for (let pl = 0; pl < 1000; pl++) {
      let v = 0; for (let j = 0; j < 20; j++) { let r = Math.random(); let t = 0; while (t < 3 && r >= rates[t]) { r -= rates[t]; t++; } v += TIERS[t].value; }
      nets.push(v - 20 * price);
    }
    last = { nets, price }; G.tone(560, 0.08, 0.15); chart();
    const plus = nets.filter((x) => x > 0).length; const house = -nets.reduce((s, x) => s + x, 0); const exp = 20000 * (price - EV());
    $('house-insight').innerHTML = `<b>${fmt(plus)}</b> av 1 000 spelare gick plus${plus ? ' (oftast tack vare en legendarisk)' : ''}. Företaget: <b>${house >= 0 ? '+' : '−'}${kr(Math.abs(Math.round(house)))}</b>. Väntat: 20 000 lådor × ${krx(price - EV())} = ${exp >= 0 ? '+' : '−'}${kr(Math.abs(Math.round(exp)))}. Några vinner stort – i längden vinner den som har priset över väntevärdet.`;
    settle('house', house > 0 ? `Företaget tjänade ${kr(Math.round(house))}, och bara ${fmt(plus)} av 1 000 spelare gick plus.` : `Den här gången vann spelarna – din låda har ${EV() >= price ? 'ett väntevärde över priset' : 'haft tur'}.`);
  };
  const chart = () => {
    const el = $('house-chart'); if (!last) { el.innerHTML = ''; return; }
    const { nets } = last; const lo = Math.min(...nets, 0); const hi = Math.max(...nets, 0); const nb = 18; const w = (hi - lo) / nb || 1;
    const bins = Array(nb).fill(0); for (const x of nets) bins[Math.min(nb - 1, Math.floor((x - lo) / w))]++;
    const W = Math.max(260, Math.round(el.clientWidth || 600)); const H = 200; const L = 12; const Rm = 12; const T = 14; const B = 44; const top = Math.max(...bins);
    const X = (v) => L + (v - lo) / (hi - lo || 1) * (W - L - Rm); const bw = (W - L - Rm) / nb;
    let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="Hur det gick för 1 000 spelare: förlust till vänster om noll, vinst till höger">`;
    bins.forEach((c, i) => { const h = c / top * (H - T - B); const mid = lo + (i + 0.5) * w; s += `<rect x="${L + i * bw + 1}" y="${H - B - h}" width="${bw - 2}" height="${h}" rx="2" fill="${mid < 0 ? '#c0502a' : '#23885d'}"/>`; });
    s += `<line x1="${X(0)}" x2="${X(0)}" y1="${T - 6}" y2="${H - B + 4}" stroke="#1d1b33" stroke-width="2"/><line x1="${L}" x2="${W - Rm}" y1="${H - B}" y2="${H - B}" class="axis"/>`;
    s += `<text x="${L}" y="${H - B + 18}" class="ax">${kr(Math.round(lo))}</text><text x="${W - Rm}" y="${H - B + 18}" text-anchor="end" class="ax">${hi > 0 ? '+' : ''}${kr(Math.round(hi))}</text><text x="${X(0)}" y="${T + 2}" text-anchor="middle" class="lab">0</text>`;
    s += `<text x="${Math.max(L + 50, X(lo / 2))}" y="${H - 8}" text-anchor="middle" class="lab">← förlust</text>${hi > 0 ? `<text x="${Math.min(W - Rm - 40, X(0) + 50)}" y="${H - 8}" text-anchor="middle" class="lab">vinst →</text>` : ''}`;
    el.innerHTML = s + '</svg><p class="small">Varje stapel: hur många spelare som hamnade på det resultatet efter 20 lådor.</p>';
  };
  $('house-sim').onclick = sim; $('house-chart').innerHTML = ''; $('house-insight').innerHTML = '';
  paint(); redraw = chart;
}
const BOXES = [
  { p: [0.9, 0.1], v: [5, 100] }, { p: [0.8, 0.2], v: [10, 50] }, { p: [0.95, 0.05], v: [2, 200] },
  { p: [0.7, 0.25, 0.05], v: [4, 20, 100] }, { p: [0.5, 0.5], v: [10, 30] }, { p: [0.6, 0.3, 0.1], v: [5, 15, 80] },
];
const evOf = (b) => Math.round(b.p.reduce((s, p, i) => s + p * b.v[i], 0) * 100) / 100;
const descr = (b) => b.p.map((p, i) => `${pc(p, 0)} en sak värd ${kr(b.v[i])}`).join(', ');
const evWhy = (b) => `Väntevärde = summan av sannolikhet × värde: ${b.p.map((p, i) => `${num(p)} × ${b.v[i]}`).join(' + ')} = ${krx(evOf(b))}.`;
const S5 = {
  ev() {
    const b = R(BOXES); const e = evOf(b); const avg = b.v.reduce((s, x) => s + x, 0) / b.v.length;
    return task(`En låda ger: ${descr(b)}. Vilket är lådans <b>väntevärde</b> (genomsnittligt värde per låda)?`,
      opts(krx(e), krx(avg), krx(Math.max(...b.v)), krx(b.v.reduce((s, x) => s + x, 0)), krx(e * 2)), evWhy(b),
      { hint: 'Multiplicera varje värde med sin sannolikhet och lägg ihop.', miss: { [krx(avg)]: 'Du tog medelvärdet av sakerna utan att väga in hur ofta de kommer. Den dyra saken kommer bara sällan.' } });
  },
  edge() {
    const b = R(BOXES); const e = evOf(b); const price = R([25, 30, 40]);
    return task(`En låda ger: ${descr(b)}. Den kostar <b>${kr(price)}</b>. Hur mycket förlorar en köpare <b>i genomsnitt</b> per låda?`,
      opts(krx(price - e), krx(e), krx(price), krx(price + e)),
      `${evWhy(b)} Förlust i genomsnitt: ${price} − ${num(e)} = ${krx(price - e)}.`, { hint: 'Räkna väntevärdet först. Jämför sedan med priset.' });
  },
  who() {
    const [price, e] = R([[10, 14.5], [25, 14.5], [18, 18], [40, 12.8], [12, 20], [30, 20]]);
    const right = price > e ? 'Företaget' : price < e ? 'Spelarna' : 'Ingen – det går jämnt ut';
    return task(`En låda kostar <b>${kr(price)}</b> och har väntevärdet <b>${krx(e)}</b>. Vem vinner i genomsnitt om väldigt många köper?`,
      opts(right, 'Företaget', 'Spelarna', 'Ingen – det går jämnt ut', 'Den som köper flest'),
      price > e ? `Priset är ${krx(price - e)} högre än väntevärdet. Varje låda ger i genomsnitt plus till företaget, och med många köpare blir det nästan säkert.`
        : price < e ? `Väntevärdet är ${krx(e - price)} högre än priset – i längden går spelarna plus. Sådana lådor är ovanliga.` : 'Pris = väntevärde: i genomsnitt vinner ingen. En sådan låda kallas rättvis.',
      { hint: 'Jämför priset med väntevärdet. Det som är högst bestämmer vem som vinner i längden.' });
  },
  share() {
    const [price, b] = R([[25, BOXES[4]], [20, BOXES[0]], [30, BOXES[1]], [40, BOXES[3]], [25, BOXES[2]]]); const e = evOf(b); const s = (price - e) / price;
    return task(`Lådan kostar <b>${kr(price)}</b> och väntevärdet är <b>${krx(e)}</b>. Hur stor andel av priset behåller företaget i genomsnitt?`,
      opts(pc(s, 1), pc(e / price, 1), pc((price - e) / e, 1), pc(s / 2, 1)),
      `Företaget behåller ${price} − ${num(e)} = ${krx(price - e)} per låda. Andel: ${num(Math.round((price - e) * 100) / 100)} / ${price} = ${pc(s, 1)}.`,
      { hint: 'Andel = delen / det hela. Delen är pris − väntevärde, det hela är priset.', miss: { [pc((price - e) / e, 1)]: 'Du delade med väntevärdet. Frågan gäller andelen av priset: dela med priset.' } });
  },
  fair() {
    const b = R(BOXES.filter((x) => x.p.length === 3)); const e = evOf(b);
    return task(`En låda ger: ${descr(b)}. Vilket pris gör lådan <b>rättvis</b> – ingen vinner i genomsnitt?`,
      opts(krx(e), krx(b.v.reduce((s, x) => s + x, 0) / 3), krx(Math.max(...b.v)), krx(e * 1.5)),
      `Rättvist pris = väntevärdet. ${evWhy(b)}`, { tag: 'Kluring', hint: 'Ingen vinner i genomsnitt när priset är lika med …?' });
  },
  long() {
    const loss = R([4, 8, 12.5, 18.92]); const n = R([50, 100, 200]);
    return task(`Du förlorar i genomsnitt <b>${krx(loss)}</b> per låda. Ungefär hur mycket har du förlorat efter <b>${n}</b> lådor?`,
      opts(kr(Math.round(loss * n)), krx(loss), kr(Math.round(loss * n / 2)), kr(Math.round(loss * n * 2))),
      `${n} × ${krx(loss)} ≈ ${kr(Math.round(loss * n))}. Enstaka lådor kan gå plus, men genomsnittet växer med varje låda.`, { hint: 'Genomsnittlig förlust per låda gånger antalet lådor.' });
  },
};

// the rounds: a fixed order of ideas, each task drawn anew; the last combines ideas
const ROUNDS = {
  open: (box) => round('open', [S1.count, S1.freq, S1.large, S1.addOr, S1.large, S1.twice], box,
    'skilja på sannolikhet och relativ frekvens, räkna väntat antal och se varför fler försök ger säkrare andelar (MA.7-9.4.1, 4.3).'),
  once: (box) => round('once', [S2.mean, S2.atLeast, S2.none, S2.atLeast, S2.cost, S2.half], box,
    'räkna chansen för minst en träff med 1 − (1 − p)ⁿ och den väntade kostnaden (MA.7-9.4.1, 6.3).'),
  streak: (box) => round('streak', [S3.fallacy, S3.tf, S3.max, S3.tf, S3.two, S3.mean], box,
    'känna igen spelarens felslut och räkna på vad en garanti betyder (MA.7-9.4.1).'),
  coins: (box) => round('coins', [S4.convert, S4.left, S4.bonus, S4.real, S4.convert, S4.cheapest], box,
    'räkna tillbaka spelvaluta till kronor, med procent och förändringsfaktor (MA.7-9.5.3, SH.7-9.2.1).'),
  house: (box) => round('house', [S5.ev, S5.who, S5.edge, S5.share, S5.long, S5.fair], box,
    'räkna väntevärde och se varför den som säljer lådorna vinner i längden (MA.7-9.4.1, 6.3, SH.7-9.2.1).'),
};

// ---------- The final quiz: [question, right, three wrong, explanation] ----------
const BANK = [
  ['En låda anger 2 % chans för ett skinn. Vad betyder det?', 'I längden får ungefär 2 av 100 lådor skinnet', 'Var 50:e låda ger säkert skinnet', 'Efter 50 lådor är det garanterat', '2 % av spelarna får det', 'Sannolikhet säger hur ofta något händer i genomsnitt över många försök – inte när det händer.'],
  ['Chansen är 1 % per låda. Hur stor är chansen att få minst en på 100 lådor?', `ungefär ${pc(atLeast(0.01, 100), 0)}`, '100 %', 'ungefär 50 %', '1 %', `1 − 0,99<sup>100</sup> ≈ ${pc(atLeast(0.01, 100), 1)}. Chanserna kan inte läggas ihop.`],
  ['Vilken formel ger chansen för minst en träff på n försök?', '1 − (1 − p)ⁿ', 'n · p', 'pⁿ', '(1 − p)ⁿ', '(1 − p)ⁿ är chansen att alla missar. Minst en träff = 1 minus den.'],
  ['Du har fått 0 legendariska på 30 lådor. Chansen i nästa (1 %, ingen garanti)?', '1 %', '31 %', 'mer än 1 %', '0 %', 'Lådan minns inget. Varje låda har samma 1 %.'],
  ['Vad kallas tron att ”nu måste den komma” efter många missar?', 'Spelarens felslut', 'De stora talens lag', 'Väntevärde', 'Relativ frekvens', 'Spelarens felslut. De stora talens lag handlar om andelen över väldigt många försök – inte om nästa försök.'],
  ['Du fick 12 ovanliga på 80 lådor. Relativ frekvens?', '15 %', '12 %', '6,7 %', '80 %', '12 / 80 = 0,15 = 15 %.'],
  ['Vad händer med andelen legendariska när du öppnar fler och fler lådor?', 'Den närmar sig den angivna chansen', 'Den blir exakt 1 % efter 100 lådor', 'Den ökar hela tiden', 'Den sjunker mot 0 %', 'De stora talens lag: andelen hamnar allt närmare sannolikheten – men blir sällan exakt.'],
  ['1 000 ◆ kostar 100 kr. Vad kostar en sak för 750 ◆?', '75 kr', '750 kr', '7,50 kr', '100 kr', '1 ◆ = 100 / 1 000 = 0,10 kr. 750 × 0,10 = 75 kr.'],
  ['Vad blir en effekt av att ett spel säljer en egen valuta i stället för att visa kronor?', 'Det blir svårare att se vad saker kostar i kronor', 'Sakerna blir billigare', 'Man kan alltid använda varje ◆', 'Priset i kronor syns tydligare', 'Mellansteget kronor → ◆ → låda gör priset otydligt, och udda paketstorlekar lämnar ofta ◆ över. Räkna tillbaka till kronor.'],
  ['Grundpriset är 10 ◆ per krona. 2 750 ◆ kostar 250 kr. Hur mycket bonus är det?', '10 %', '27,5 %', '25 %', '2,75 %', '250 kr × 10 = 2 500 ◆. 2 750 / 2 500 = 1,10 – förändringsfaktorn 1,10 betyder 10 % mer.'],
  ['En låda kostar 280 ◆. Du köper 1 000 ◆ och öppnar så många lådor som möjligt. Hur många ◆ blir över?', '160 ◆', '720 ◆', '0 ◆', '280 ◆', '3 lådor = 840 ◆. 1 000 − 840 = 160 ◆ över.'],
  ['En låda ger 90 % en sak värd 5 kr och 10 % en sak värd 100 kr. Väntevärde?', '14,50 kr', '52,50 kr', '105 kr', '10 kr', '0,9 × 5 + 0,1 × 100 = 4,50 + 10 = 14,50 kr.'],
  ['Lådan kostar 30 kr och väntevärdet är 12 kr. Vad förlorar en köpare i genomsnitt per låda?', '18 kr', '12 kr', '30 kr', '42 kr', '30 − 12 = 18 kr per låda i genomsnitt.'],
  ['Varför vinner den som säljer lådorna nästan alltid i längden?', 'Priset är högre än lådans väntevärde', 'Spelarna har otur', 'Lådorna blir sämre med tiden', 'De flesta spelar för lite', 'När priset ligger över väntevärdet ger varje låda i genomsnitt plus till säljaren. Med många köpare blir resultatet nästan säkert.'],
  ['En spelare vann stort på en låda. Vad säger det om lådan?', 'Inte mycket – enstaka utfall varierar', 'Lådan är lönsam för alla', 'Chansen har höjts', 'Nästa låda blir också bra', 'Ett enda utfall säger lite. Väntevärdet visar vad som händer i genomsnitt.'],
  ['Garanti vid låda 90, annars 1 %. Hur många lådor kan du som mest behöva?', '90', '100', '89', 'hur många som helst', 'Garantin sätter taket: senast låda 90.'],
  ['Garanti vid låda 90. Du har öppnat 40 tomma. Chansen i nästa?', '1 %', '41 %', '50 %', '100 %', 'Garantin slår till först vid låda 90. Innan dess gäller 1 %.'],
  ['Chansen är 5 % per låda. Hur många lådor behövs i genomsnitt till den första?', '20', '5', '50', '100', '1 / 0,05 = 20 lådor i genomsnitt.'],
  ['Två lådor, 10 % chans var. Chansen att båda blir träff?', '1 %', '20 %', '10 %', '5 %', 'Båda ska hända: 0,1 × 0,1 = 0,01 = 1 %.'],
  ['Sällsynt 5 % och legendarisk 1 %. Chansen för sällsynt eller legendarisk i en låda?', '6 %', '5 %', '0,05 %', '1 %', 'En låda kan inte bli båda, så chanserna adderas: 5 % + 1 % = 6 %.'],
  ['En låda kostar 25 kr och skinnet har 2 % chans. Vad kostar det i genomsnitt att få det?', '1 250 kr', '50 kr', '500 kr', '2 500 kr', '1 / 0,02 = 50 lådor. 50 × 25 kr = 1 250 kr.'],
  ['Ett spel visar ”1 % chans”. Hur kan man undersöka om det verkar stämma?', 'Samla resultat från väldigt många öppningar', 'Öppna 10 lådor', 'Fråga en kompis som fick en', 'Titta på spelets reklam', 'Bara många försök ger en relativ frekvens som går att jämföra med 1 %.'],
  ['Chansen är 1 %. Hur många lådor behövs för minst 90 % chans att få minst en?', String(nFor(0.01, 0.9)), '90', '100', '900', `1 − 0,99<sup>${nFor(0.01, 0.9) - 1}</sup> ≈ ${pc(atLeast(0.01, nFor(0.01, 0.9) - 1), 2)} räcker inte, 1 − 0,99<sup>${nFor(0.01, 0.9)}</sup> ≈ ${pc(atLeast(0.01, nFor(0.01, 0.9)), 1)} gör det.`],
  ['Paketet 6 000 ◆ kostar 500 kr. Hur många ◆ får du per krona?', '12', '10', '20', '6', '6 000 / 500 = 12 ◆ per krona – 20 % fler än grundpriset 10.'],
];
function startQuiz() {
  const plan = shuffle(BANK).slice(0, 8).map(([q, right, a, b, c, why]) => () => task(q, [right, a, b, c], why));
  round('quiz', plan, $('quiz-round'), 'sannolikhet, procent och väntevärde bakom lootlådor – och kan räkna själv nästa gång ett spel visar ”1 % chans”.',
    (got, n) => `<br><b>Din lootradar: ${got}/${n}</b> – ${got === n ? 'full pott!' : got >= 6 ? 'du ser igenom lådorna.' : 'kör igen, frågorna blandas.'}`);
}
