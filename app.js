const $ = id => document.getElementById(id);
const math = window.RocketMath, storageKey = 'keisan-rocket-records-v1';
let level = 1, state = null, input = '', locked = false, sound = true, audio = null;
let tick = null, advance = null, frame = null, flightStart = 0, flightPhase = -1, records = [];
let musicTimer = null, musicBus = null, musicVoices = new Set(), musicBeat = 0, musicNext = 0, activeFlight = null;
const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
  if (Array.isArray(saved)) {
    records = saved.filter(r => r && (r.levelVersion === 2 ? [1,2,3,4,5] : [1,2,3]).includes(r.level) && Number.isFinite(r.score) && Number.isFinite(r.duration) && Number.isFinite(r.count) && Number.isFinite(r.date)).slice(0,100);
    const needsMigration = records.some(r => r.levelVersion !== 2);
    records = records.map(r => r.levelVersion === 2 ? r : {...r,level:r.level+2,levelVersion:2});
    if (needsMigration) { try { localStorage.setItem(storageKey,JSON.stringify(records)); } catch {} }
  }
} catch {}
function show(id) {
  ['home','play','launch'].forEach(x => $(x).hidden = x !== id);
  document.body.dataset.screen = id;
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
function note(ctx,frequency,delay,duration,volume,type='triangle',output=ctx.destination) {
  const osc = ctx.createOscillator(), gain = ctx.createGain(), t = ctx.currentTime + delay;
  osc.type = type; osc.frequency.setValueAtTime(frequency,t);
  gain.gain.setValueAtTime(0,t);
  gain.gain.linearRampToValueAtTime(volume,t+.015);
  gain.gain.exponentialRampToValueAtTime(.001,t+duration);
  osc.connect(gain); gain.connect(output); osc.start(t); osc.stop(t+duration+.02);
  return osc;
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
// An original, looping chiptune: melody, bass, chords and a soft kick.
function stopMusic() {
  clearInterval(musicTimer); musicTimer = null;
  if (musicBus) { musicBus.disconnect(); musicBus = null; }
  musicVoices.forEach(voice => { try { voice.stop(); } catch {} }); musicVoices.clear();
}
function startMusic() {
  stopMusic(); const ctx = audioReady(); if (!ctx) return;
  musicBus = ctx.createGain(); musicBus.gain.value = .52; musicBus.connect(ctx.destination);
  musicBeat = 0; musicNext = ctx.currentTime + .04;
  const melody = [72,76,79,84,79,76,74,79,71,74,79,83,79,74,72,76,69,72,76,81,76,72,74,77,67,71,74,79,83,79,76,79];
  function schedule() {
    if (!musicBus || !sound) return;
    while (musicNext < ctx.currentTime + .35) {
      const i = musicBeat % 32, delay = Math.max(0,musicNext-ctx.currentTime);
      const chord = Math.floor(i/8), root = [48,47,45,43][chord];
      const add = (midi,duration,volume,type) => {
        const voice = note(ctx,440*2**((midi-69)/12),delay,duration,volume,type,musicBus);
        musicVoices.add(voice); voice.onended = () => musicVoices.delete(voice);
      };
      add(melody[i],.16,.12,'square');
      if (i%2 === 0) { add(root,.28,.22,'triangle'); add(31,.08,.12,'sine'); }
      if (i%8 === 0) [root+12,root+16,root+19].forEach(n => add(n,1.1,.055,'triangle'));
      musicBeat++; musicNext += 60/148/2;
    }
  }
  schedule(); musicTimer = setInterval(schedule,120);
}
$('sound').onclick = () => {
  sound = !sound; $('sound').textContent = `♪ おと ${sound ? 'ON' : 'OFF'}`;
  $('sound').setAttribute('aria-pressed',sound);
  if (sound) {
    audioReady();
    if (!$('launch').hidden && $('launch-scene').classList.contains('flying') && !$('launch-scene').classList.contains('arrived')) startMusic();
  } else { stopMusic(); if (audio) audio.suspend().catch(() => {}); }
};
document.querySelectorAll('.level').forEach(btn => btn.onclick = () => {
  level = Number(btn.dataset.level);
  document.querySelectorAll('.level').forEach(b => {
    b.classList.toggle('selected',b===btn); b.setAttribute('aria-pressed',b===btn);
  });
});
function recordFlight(record) {
  const height = Number.isFinite(record.height) ? Math.max(0,record.height) : math.flight(record.score,record.count).height;
  let destination = 'はっしゃだい';
  for (const stop of math.stops) if (height >= stop.height) destination = stop.name;
  // Save the actual destination for new rounds; older rounds retain their stored
  // distance rather than being rescored with the current difficulty settings.
  if (typeof record.destination === 'string' && record.destination.trim()) destination = record.destination;
  const asset = math.stops.find(stop => stop.name === destination)?.asset || 'assets/rocket.svg';
  return {height,destination,asset};
}
function renderHistory() {
  const host = $('history'); host.replaceChildren();
  if (!records.length) { host.className = 'empty-history'; host.textContent = 'まだ きろくは ないよ。さいしょの フライトに でかけよう！'; return; }
  host.className = 'records';
  records.slice(0,20).forEach(r => {
    const row = document.createElement('div'); row.className = 'record';
    const flight = recordFlight(r);
    const fields = [['record-date',new Date(r.date).toLocaleDateString('ja-JP')],['record-level',`LEVEL ${r.level} · ${r.count}もん`],['record-time',format(r.duration)]];
    for (const [className,value] of fields) {
      const cell = document.createElement('span'); cell.className = className; cell.textContent = value; row.append(cell);
    }
    const reached = document.createElement('div'); reached.className = 'record-flight';
    const destination = document.createElement('span'); destination.className = 'record-destination'; destination.textContent = flight.destination;
    const distance = document.createElement('span'); distance.className = 'record-distance'; distance.textContent = heightText(flight.height);
    const icon = document.createElement('img'); icon.className = 'record-icon'; icon.src = flight.asset; icon.alt = ''; icon.width = 44; icon.height = 44;
    reached.append(destination,distance,icon); row.append(reached);
    host.append(row);
  });
}
function stopTimers() { clearTimeout(advance); clearInterval(tick); cancelAnimationFrame(frame); stopMusic(); }
function start() {
  stopTimers(); audioReady(); activeFlight = null;
  state = {level,count:Number($('count').value),done:0,streak:0,best:0,errors:0,score:0,fuel:0,start:null,qStart:null,q:null};
  locked = true; show('play'); $('level-tag').textContent = `LEVEL ${level}`;
  $('fuel-station').classList.remove('pumping'); $('fuel-pop').textContent = '';
  $('timer').textContent = '0:00.0'; $('feedback').textContent = '';
  $('expression').textContent = ''; $('answer').textContent = '?'; $('question-number').textContent = `1 / ${state.count} もん`;
  $('play').classList.add('preparing'); $('ready-overlay').hidden = false; $('ready-number').textContent = '3';
  $('numpad').inert = true; meter();
  const began = performance.now(); let last = -1;
  function ready(now) {
    const elapsed = now-began;
    if (elapsed >= 3000) {
      $('ready-overlay').hidden = true; $('play').classList.remove('preparing'); $('numpad').inert = false;
      state.start = state.qStart = performance.now(); next(); tone('launch');
      tick = setInterval(() => $('timer').textContent = format(performance.now()-state.start),100); return;
    }
    const phase = Math.floor(elapsed/1000);
    if (phase !== last) { last = phase; $('ready-number').textContent = String(3-phase); tone('count'); }
    frame = requestAnimationFrame(ready);
  }
  frame = requestAnimationFrame(ready);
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
  $('answer').textContent = '?'; $('feedback').textContent = ''; meter();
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
  const flight = math.evaluateFlight(state);
  const r = {date:Date.now(),levelVersion:2,distanceVersion:2,level:state.level,count:state.count,duration:state.duration,score:Math.round(state.score),best:state.best,errors:state.errors,fuel:state.fuel,height:Math.round(flight.height*1000)/1000,destination:flight.stop.name};
  records.unshift(r); records = records.slice(0,100);
  try { localStorage.setItem(storageKey,JSON.stringify(records)); $('save-status').textContent = '✓ このブラウザーに きろくを ほぞんしたよ'; }
  catch { $('save-status').textContent = 'きろくを保存できませんでした。ブラウザーの保存設定を確認してください。'; }
  $('result-time').textContent = format(r.duration);
  $('result-combo').textContent = `${r.best}もん`; $('result-errors').textContent = `${r.errors}かい`;
  $('result-message').textContent = `LEVEL ${r.level} · ${r.count}もん クリア！`;
  renderHistory(); launch(flight);
}
function updateLandmark(stop) {
  $('flight-planet').hidden = !stop.asset;
  if (stop.asset && $('flight-planet').getAttribute('src') !== stop.asset) $('flight-planet').setAttribute('src',stop.asset);
  $('landmark-name').textContent = stop.asset ? stop.name : '';
}
function finishFlight() {
  if (!activeFlight) return;
  cancelAnimationFrame(frame); stopMusic();
  const target = activeFlight;
  $('countdown').hidden = true; $('skip-launch').hidden = true;
  $('launch-scene').className = `launch-scene flying zone-${target.stop.zone} arrived`;
  $('flight-height').textContent = heightText(target.height); $('flight-label').textContent = 'とうたつ きょり';
  $('flight-fuel').textContent = `ねんりょう ${state.fuel} L の パワー！`;
  updateLandmark(target.stop);
  $('mission-badge').textContent = `とうたつ ${Math.max(0,target.index+1)} / ${math.stops.length}`;
  $('next-destination').textContent = target.index < math.stops.length-1 ? `つぎは ${math.stops[target.index+1].name} を めざそう！` : '10この もくひょうを コンプリート！';
  $('arrival-name').textContent = `${target.stop.name} まで とんだよ！`;
  $('flight-arrival').hidden = false; tone('arrive');
}
function launch(target) {
  show('launch'); activeFlight = target; flightStart = performance.now(); flightPhase = -1; stopMusic();
  $('skip-launch').hidden = false;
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
      const travel = reduceMotion ? 1800 : 10000, p = Math.min(1,(elapsed-3000)/travel);
      if (flightPhase < 3) { flightPhase = 3; $('countdown').hidden = true; tone('launch'); startMusic(); }
      const current = math.flight(target.ratio*state.count*100*p,state.count), zone = current.stop.zone;
      $('launch-scene').className = `launch-scene flying zone-${zone}`;
      $('flight-height').textContent = heightText(current.height);
      $('flight-label').textContent = p < .2 ? 'はっしゃ！ フルパワー！' : p < .55 ? 'ぐんぐん じょうしょう！' : p < .85 ? 'ワープ！ うちゅうの かなたへ！' : 'どこまで とどくかな！？';
      $('flight-fuel').textContent = `のこり ねんりょう ${Math.max(0,Math.round(state.fuel*(1-p)))} L`;
      updateLandmark(current.stop);
      if (p === 1) { finishFlight(); return; }
    }
    frame = requestAnimationFrame(animate);
  }
  frame = requestAnimationFrame(animate);
}
$('skip-launch').onclick = finishFlight;
$('numpad').onclick = e => { const b = e.target.closest('button'); if (b) key(b.dataset.key); };
document.addEventListener('keydown',e => {
  if ($('play').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = /^\d$/.test(e.key) ? e.key : ({Enter:'enter',Backspace:'back',Delete:'clear',Escape:'clear'})[e.key];
  if (k) { e.preventDefault(); if (!e.repeat) key(k); }
});
$('start').onclick = start; $('again').onclick = start; $('back-home').onclick = () => { stopTimers(); show('home'); };
$('quit').onclick = () => {
  if (confirm('れんしゅうを おわりにする？ とちゅうの きろくは ほぞんされないよ。')) { stopTimers(); state = null; show('home'); }
};
renderHistory();
