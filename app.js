const $ = id => document.getElementById(id);
const math = window.RocketMath, storageKey = 'keisan-rocket-records-v1';
let level = 1, state = null, input = '', locked = false, sound = true, audio = null;
let tick = null, advance = null, frame = null, flightStart = 0, flightPhase = -1, records = [];
const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
  if (Array.isArray(saved)) records = saved.filter(r => r && [1,2,3].includes(r.level) && Number.isFinite(r.score) && Number.isFinite(r.duration) && Number.isFinite(r.count) && Number.isFinite(r.date)).slice(0,100);
} catch {}
function show(id) {
  ['home','play','launch','result'].forEach(x => $(x).hidden = x !== id);
  $('footer').hidden = id === 'play' || id === 'launch';
  window.scrollTo(0,0);
}
function format(ms) {
  const s = ms / 1000;
  return `${Math.floor(s/60)}:${(s%60).toFixed(1).padStart(4,'0')}`;
}
function heightText(km) {
  return km < 1 ? `${Math.round(km*1000).toLocaleString()} m` : `${Math.round(km).toLocaleString()} km`;
}
function audioReady() {
  if (!sound) return null;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume().catch(() => {});
    return audio;
  } catch { return null; }
}
function note(ctx,frequency,delay,duration,volume,type='triangle') {
  const osc = ctx.createOscillator(), gain = ctx.createGain(), t = ctx.currentTime + delay;
  osc.type = type; osc.frequency.setValueAtTime(frequency,t);
  gain.gain.setValueAtTime(0,t);
  gain.gain.linearRampToValueAtTime(volume,t+.015);
  gain.gain.exponentialRampToValueAtTime(.001,t+duration);
  osc.connect(gain); gain.connect(ctx.destination); osc.start(t); osc.stop(t+duration+.02);
}
function tone(kind='correct') {
  const ctx = audioReady(); if (!ctx) return;
  if (kind === 'wrong') { note(ctx,196,0,.18,.16,'sine'); note(ctx,165,.12,.23,.14,'sine'); return; }
  if (kind === 'count') { note(ctx,440,0,.22,.23,'square'); return; }
  if (kind === 'launch') {
    [261,329,392,523,659,784,1047].forEach((f,i) => note(ctx,f,i*.09,.5,.16,'sawtooth')); return;
  }
  if (kind === 'arrive') { [523,659,784,1047].forEach((f,i) => note(ctx,f,i*.12,.65,.19)); return; }
  const n = Math.min(3,state?.streak || 1);
  const melody = n === 1 ? [659,880] : n === 2 ? [523,659,784,1047] : [523,659,784,1047,1319,1568];
  melody.forEach((f,i) => {
    note(ctx,f,i*.065,.28,.19);
    if (n >= 2) note(ctx,f/2,i*.065,.25,.09,'sine');
  });
  if (n >= 3) [523,659,784].forEach(f => note(ctx,f,.38,.45,.075,'triangle'));
}
$('sound').onclick = () => {
  sound = !sound; $('sound').textContent = `♪ おと ${sound ? 'ON' : 'OFF'}`;
  $('sound').setAttribute('aria-pressed',sound);
  if (sound) audioReady(); else if (audio) audio.suspend().catch(() => {});
};
document.querySelectorAll('.level').forEach(btn => btn.onclick = () => {
  level = Number(btn.dataset.level);
  document.querySelectorAll('.level').forEach(b => {
    b.classList.toggle('selected',b===btn); b.setAttribute('aria-pressed',b===btn);
  });
});
function renderHistory() {
  const host = $('history'); host.replaceChildren();
  if (!records.length) { host.className = 'empty-history'; host.textContent = 'まだ きろくは ないよ。さいしょの フライトに でかけよう！'; return; }
  host.className = 'records';
  records.slice(0,20).forEach(r => {
    const row = document.createElement('div'); row.className = 'record';
    const destination = Number.isFinite(r.height) ? ` · ${heightText(r.height)}` : '';
    for (const value of [new Date(r.date).toLocaleDateString('ja-JP'),`LEVEL ${r.level} · ${r.count}もん`,format(r.duration),`${Math.round(r.score).toLocaleString()} pt${destination}`]) {
      const cell = document.createElement('span'); cell.textContent = value; row.append(cell);
    }
    host.append(row);
  });
}
function stopTimers() { clearTimeout(advance); clearInterval(tick); cancelAnimationFrame(frame); }
function start() {
  stopTimers(); audioReady();
  state = {level,count:Number($('count').value),done:0,streak:0,best:0,errors:0,score:0,fuel:0,start:performance.now(),qStart:performance.now(),q:null};
  locked = false; show('play'); $('level-tag').textContent = `LEVEL ${level}`;
  $('fuel-station').classList.remove('pumping'); $('fuel-pop').textContent = '';
  next(); tick = setInterval(() => $('timer').textContent = format(performance.now()-state.start),100);
  $('timer').textContent = '0:00.0';
}
function meter() {
  const b = math.bonus(state.streak), percent = Math.round(state.fuel/(state.count*15-7.5)*100);
  $('combo').textContent = state.streak ? `${state.streak}もん れんぞく！` : 'じゅんび OK！';
  $('bonus').textContent = `ねんりょう ×${b.toFixed(2).replace(/0$/,'')}`;
  $('fuel-total').textContent = `${state.fuel.toLocaleString()} L`;
  $('fuel-fill').style.width = `${percent}%`; $('fuel-gauge').setAttribute('aria-valuenow',percent);
  $('fuel-message').textContent = state.streak >= 3 ? 'スーパー きゅうゆ！ ねんりょう 1.5ばい！' : state.streak === 2 ? 'ダブル せいかい！ ねんりょう 1.25ばい！' : 'せいかいで ロケットに ねんりょうを おくろう';
}
function next() {
  state.q = math.question(state.level,state.q); input = ''; locked = false;
  $('card').className = 'flashcard'; $('expression').textContent = `${state.q.a} ${state.q.op} ${state.q.b} =`;
  $('question-number').textContent = `${state.done+1} / ${state.count} もん`;
  $('answer').textContent = '?'; $('feedback').textContent = 'すうじを おしてね'; meter();
}
function key(k) {
  if (!state || $('play').hidden || locked) return;
  if (/^\d$/.test(k)) { if (input.length < 2) input = input === '0' ? k : input+k; }
  else if (k === 'clear') input = ''; else if (k === 'back') input = input.slice(0,-1);
  else if (k === 'enter') { if (input) submit(); return; }
  $('answer').textContent = input || '?';
}
function submit() {
  locked = true;
  if (Number(input) === state.q.answer) {
    state.streak++; state.best = Math.max(state.best,state.streak);
    const b = math.bonus(state.streak), added = 10*b;
    state.fuel += added; state.score += math.points((performance.now()-state.qStart)/1000,b); state.done++;
    if (state.done === state.count) { state.duration = performance.now()-state.start; clearInterval(tick); $('timer').textContent = format(state.duration); }
    $('card').className = 'flashcard correct';
    $('feedback').textContent = state.streak >= 3 ? 'せいかい！ スーパー きゅうゆ！' : state.streak === 2 ? 'せいかい！ ダブル パワー！' : 'せいかい！ ねんりょうを おくるよ！';
    $('fuel-pop').textContent = `+${added} L ✦`; $('fuel-station').classList.remove('pumping');
    void $('fuel-station').offsetWidth;
    $('fuel-station').classList.add('pumping'); meter(); tone();
    advance = setTimeout(() => {
      $('fuel-station').classList.remove('pumping');
      if (state.done === state.count) finish(); else { state.qStart = performance.now(); next(); }
    },700);
  } else {
    state.errors++; state.streak = 0; meter(); tone('wrong');
    $('card').className = 'flashcard wrong'; $('feedback').textContent = 'おしい！ もういちど やってみよう';
    advance = setTimeout(() => { input = ''; $('answer').textContent = '?'; $('card').className = 'flashcard'; locked = false; },650);
  }
}
function finish() {
  clearInterval(tick);
  const flight = math.flight(state.score,state.count);
  const r = {date:Date.now(),level:state.level,count:state.count,duration:state.duration,score:Math.round(state.score),best:state.best,errors:state.errors,fuel:state.fuel,height:Math.round(flight.height*1000)/1000};
  records.unshift(r); records = records.slice(0,100);
  try { localStorage.setItem(storageKey,JSON.stringify(records)); $('save-status').textContent = '✓ このブラウザーに きろくを ほぞんしたよ'; }
  catch { $('save-status').textContent = 'きろくを保存できませんでした。ブラウザーの保存設定を確認してください。'; }
  $('result-score').textContent = `${r.score.toLocaleString()} pt`; $('result-time').textContent = format(r.duration);
  $('result-combo').textContent = `${r.best}もん`; $('result-errors').textContent = `${r.errors}かい`;
  $('result-message').textContent = `LEVEL ${r.level} の ${r.count}もんを クリア！`;
  $('result-destination').textContent = `${flight.stop.icon} ${flight.stop.name} に とうちゃく！`;
  $('result-height').textContent = heightText(flight.height); $('result-fuel').textContent = `ためた ねんりょう ${r.fuel} L`;
  renderHistory(); launch(flight);
}
function launch(target) {
  show('launch'); flightStart = performance.now(); flightPhase = -1;
  $('launch-scene').className = 'launch-scene'; $('flight-arrival').hidden = true;
  $('flight-planet').hidden = true; $('countdown').hidden = false; $('countdown').textContent = '3';
  $('flight-height').textContent = '0 m'; $('flight-fuel').textContent = `ねんりょう ${state.fuel} L`;
  $('flight-label').textContent = 'はっしゃ じゅんび！'; $('landmark-name').textContent = '';
  function animate(now) {
    const elapsed = now-flightStart;
    if (elapsed < 3000) {
      const phase = Math.floor(elapsed/1000);
      if (phase !== flightPhase) { flightPhase = phase; $('countdown').textContent = String(3-phase); tone('count'); }
    } else {
      const travel = reduceMotion ? 1800 : 6500, p = Math.min(1,(elapsed-3000)/travel);
      if (flightPhase < 3) { flightPhase = 3; $('countdown').hidden = true; tone('launch'); }
      const current = math.flight(target.ratio*state.count*100*p,state.count), zone = current.index;
      $('launch-scene').className = `launch-scene flying zone-${Math.min(4,zone)}`;
      $('flight-height').textContent = heightText(current.height);
      $('flight-label').textContent = p === 1 ? 'フライト せいこう！' : 'ぐんぐん じょうしょうちゅう！';
      $('flight-fuel').textContent = `のこり ねんりょう ${Math.max(0,Math.round(state.fuel*(1-p)))} L`;
      $('landmark-name').textContent = zone >= 1 ? current.stop.name : '';
      $('flight-planet').hidden = zone < 3;
      if (zone >= 3) {
        const src = zone >= 4 ? 'assets/mars.svg' : 'assets/moon.svg';
        if ($('flight-planet').getAttribute('src') !== src) $('flight-planet').setAttribute('src',src);
      }
      if (p === 1) {
        $('flight-height').textContent = heightText(target.height);
        $('arrival-name').textContent = `${target.stop.name} まで とんだよ！`;
        $('flight-arrival').hidden = false; $('launch-scene').classList.add('arrived'); tone('arrive');
        advance = setTimeout(() => show('result'),2200); return;
      }
    }
    frame = requestAnimationFrame(animate);
  }
  frame = requestAnimationFrame(animate);
}
$('skip-launch').onclick = () => { stopTimers(); show('result'); };
$('numpad').onclick = e => { const b = e.target.closest('button'); if (b) key(b.dataset.key); };
document.addEventListener('keydown',e => {
  if ($('play').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = /^\d$/.test(e.key) ? e.key : ({Enter:'enter',Backspace:'back',Delete:'clear',Escape:'clear'})[e.key];
  if (k) { e.preventDefault(); if (!e.repeat) key(k); }
});
$('start').onclick = start; $('again').onclick = start; $('back-home').onclick = () => show('home');
$('quit').onclick = () => {
  if (confirm('れんしゅうを おわりにする？ とちゅうの きろくは ほぞんされないよ。')) { stopTimers(); state = null; show('home'); }
};
renderHistory();
