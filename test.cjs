const assert = require('node:assert/strict');
const {RocketMath:m} = require('./engine.js');
for (const level of [1,2,3,4,5]) {
  assert(m.pools[level].length > 0);
  for (const q of m.pools[level]) {
    assert(q.a >= 1 && q.a <= 99);
    assert(q.answer >= 0 && q.answer <= 99);
    assert.equal(q.answer,q.op==='+'?q.a+q.b:q.a-q.b);
    const exchange = q.op==='+'?q.a%10+q.b%10>=10:q.a%10<q.b%10;
    if (level===1) { assert.equal(q.op,'+');assert(q.a<=9&&q.b<=9); }
    if (level===2) { assert.equal(q.op,'−');assert(q.b<=9&&q.answer<=9); }
    if (level>=3) assert.equal(exchange,level!==3);
    if (level===4) assert.equal(q.op,'+');
  }
}
assert.equal(m.bonus(0),1); assert.equal(m.bonus(1),1);
assert.equal(m.bonus(2),1.25); assert.equal(m.bonus(3),1.5); assert.equal(m.bonus(20),1.5);
assert(m.points(1,1)>m.points(5,1));
for (const count of [5,10,20]) {
  assert.equal(m.flight(count*100*.5,count).index,6);
  assert.equal(m.flight(count*100*.85,count).index,8);
  assert.equal(m.flight(count*100*1.15,count).index,9);
}
let last = -1;
for (let s=0;s<1600;s++) { const f=m.flight(s,10);assert(f.height>=last);last=f.height; }
const vm=require('node:vm'),fs=require('node:fs');
function harness(initial=[]) {
  const elements={},saved={'keisan-rocket-records-v1':JSON.stringify(initial)};let pending,raf,now=1000;
  function element() { const e={hidden:false,value:'10',textContent:'',style:{},className:'',getAttribute(){return null;},setAttribute(){},replaceChildren(){},append(){}};e.classList={toggle(){},add(n){e.className+=' '+n;},remove(n){e.className=e.className.split(' ').filter(x=>x!==n).join(' ');},contains(n){return e.className.split(' ').includes(n);}};return e; }
  const context=vm.createContext({window:{RocketMath:m,scrollTo(){}},document:{body:{dataset:{}},getElementById(id){return elements[id]??=element();},querySelectorAll(){return [];},addEventListener(){},createElement:element},localStorage:{getItem:k=>saved[k]||null,setItem:(k,v)=>saved[k]=v},performance:{now:()=>now},requestAnimationFrame:fn=>{raf=fn;return 1;},cancelAnimationFrame(){raf=null;},setInterval:()=>1,clearInterval(){},setTimeout:fn=>{pending=fn;return 1;},clearTimeout(){pending=null;},confirm:()=>true,console});
  vm.runInContext(fs.readFileSync('app.js','utf8'),context);
  const run = code=>vm.runInContext(code,context);
  return {elements,saved,run,delay(){const fn=pending;pending=null;fn();},step(ms){now+=ms;const fn=raf;raf=null;fn(now);},time(ms){now+=ms;}};
}
for (const count of [5,10,20]) for (const level of [1,2,3,4,5]) {
  const h=harness();h.run(`$("count").value="${count}";sound=false;level=${level};start();`);
  assert.equal(h.elements.footer.hidden,true);
  assert.equal(h.run('state.start'),null);h.run('key("1");key("enter")');assert.equal(h.run('input'),'');
  h.step(0);assert.equal(h.elements['ready-number'].textContent,'3');h.step(1000);assert.equal(h.elements['ready-number'].textContent,'2');h.step(1000);assert.equal(h.elements['ready-number'].textContent,'1');h.step(1000);assert.equal(h.elements['ready-overlay'].hidden,true);assert.equal(h.run('state.start'),4000);
  h.run('input=String((state.q.answer+1)%100);submit();');const original=h.run('state.q');h.delay();
  assert.equal(h.run('state.q'),original);assert.equal(h.run('state.fuel'),0);
  for(let i=0;i<count;i++) {
    h.time(1000);h.run('for(const d of String(state.q.answer)) key(d);key("enter");');
    const expectedFuel=i===0?10:i===1?22.5:22.5+(i-1)*15;
    assert.equal(h.run('state.fuel'),expectedFuel);
    h.run('key("enter")');assert.equal(h.run('state.done'),i+1);h.delay();
  }
  assert.equal(h.elements.launch.hidden,false);
  const record=JSON.parse(h.saved['keisan-rocket-records-v1'])[0];
  assert.equal(record.count,count);assert.equal(record.errors,1);assert.equal(record.best,count);
  assert.equal(record.duration,count*1000);assert(record.height>0);assert(record.fuel>0);
  h.step(0);assert.equal(h.elements.countdown.textContent,'3');
  h.step(1000);assert.equal(h.elements.countdown.textContent,'2');
  h.step(1000);assert.equal(h.elements.countdown.textContent,'1');
  h.step(1000);assert.equal(h.elements.countdown.hidden,true);
  h.step(10000);assert.equal(h.elements['flight-arrival'].hidden,false);
  assert.equal(h.elements.launch.hidden,false);assert.equal(h.elements.footer.hidden,true);assert.equal(h.elements['skip-launch'].hidden,true);
  h.run('start()');assert.equal(h.run('state.fuel'),0);assert.equal(h.elements.launch.hidden,true);
}
const h=harness();h.run('sound=false;start();');h.step(3000);h.run('input=String(state.q.answer);submit();');h.delay();h.run('input=String(state.q.answer);submit();');h.delay();assert.equal(h.run('state.fuel'),22.5);h.run('input=String((state.q.answer+1)%100);submit();');h.delay();assert.equal(h.run('state.fuel'),22.5);assert.equal(h.run('state.streak'),0);
console.log('PASS: question constraints, 2/3 streak bonuses, fuel retention, height mapping, all 15 count/level sessions, retry, countdown, launch, records and restart');


const audioTest=harness();audioTest.run("let notes=[];audioReady=()=>({});note=(...args)=>notes.push(args);state={streak:1};tone();");assert.equal(audioTest.run('notes.length'),2);audioTest.run('notes=[];state.streak=2;tone()');assert.equal(audioTest.run('notes.length'),8);audioTest.run('notes=[];state.streak=3;tone()');assert.equal(audioTest.run('notes.length'),15);audioTest.run('notes=[];state.streak=4;tone()');assert.equal(audioTest.run('notes.length'),15);
const skip=harness();skip.run('sound=false;start();');skip.step(3000);for(let i=0;i<10;i++){skip.time(1000);skip.run('input=String(state.q.answer);submit()');skip.delay();}skip.run('$("skip-launch").onclick()');assert.equal(skip.elements.launch.hidden,false);assert.equal(skip.elements['flight-arrival'].hidden,false);skip.run('start()');assert.equal(skip.elements.play.hidden,false);console.log('PASS: distinct 1/2/3 streak sound patterns and launch skip');

const music=harness();music.run(`
let played=0,stopped=0,disconnected=0;
const fake={currentTime:0,destination:{},createGain:()=>({gain:{value:0,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){disconnected++}}),createOscillator:()=>({frequency:{setValueAtTime(){}},connect(){},start(){played++},stop(){stopped++}})};
audioReady=()=>fake;startMusic();
`);assert(music.run('played')>3);assert(music.run('musicVoices.size')>0);music.run('stopMusic()');assert.equal(music.run('musicVoices.size'),0);assert.equal(music.run('musicTimer'),null);assert.equal(music.run('disconnected'),1);
const source=fs.readFileSync('index.html','utf8');assert(!source.includes('id="result"'));assert(!source.includes('result-score'));assert(!source.includes('ねんりょうを ためよう'));assert(!source.includes('こたえは いくつ'));assert(!source.includes('すうじを おしてね'));assert(source.includes('ready-overlay'));console.log('PASS: start countdown blocks input/time, results remain on flight screen, BGM starts/stops, removed prompts and points');

assert.equal(m.pools[1].length,90);assert.equal(m.pools[2].length,99);assert(m.pools[1].some(q=>q.a===9&&q.b===9&&q.answer===18));assert(m.pools[2].some(q=>q.a===18&&q.b===9&&q.answer===9));assert(m.pools[2].some(q=>q.a===14&&q.b===8&&q.answer===6));
const sample={date:1,score:100,duration:1000,count:5};const legacy=harness([1,2,3].map(level=>({...sample,level})));assert.deepEqual(JSON.parse(legacy.saved['keisan-rocket-records-v1']).map(r=>r.level),[3,4,5]);const reloaded=harness(JSON.parse(legacy.saved['keisan-rocket-records-v1']));assert.deepEqual(JSON.parse(reloaded.run('JSON.stringify(records.map(r=>r.level))')),[3,4,5]);const current=harness([1,2,3,4,5].map(level=>({...sample,level,levelVersion:2})));assert.deepEqual(JSON.parse(current.run('JSON.stringify(records.map(r=>r.level))')),[1,2,3,4,5]);console.log('PASS: beginner question coverage and idempotent legacy level migration');

assert.equal(m.stops.length,10);assert.equal(m.stops.at(-1).ratio,1.15);assert.equal(m.stops.at(-1).name,'かせい');assert.equal(m.flight(0,10).index,-1);assert.equal(m.flight(1500,10).height,78000000);
for(let i=0;i<m.stops.length;i++){const stop=m.stops[i];assert(fs.existsSync(stop.asset));for(const count of [5,10,20]){const boundary=stop.ratio*count*100;const exact=m.flight(boundary,count);assert.equal(exact.index,i);assert.equal(exact.height,stop.height);assert.equal(m.flight(boundary-.00001,count).index,i-1);}if(i>0){assert(stop.ratio>m.stops[i-1].ratio);assert(stop.height>m.stops[i-1].height);}}
const visual=harness();visual.run('sound=false;start()');visual.step(3000);for(let i=0;i<10;i++){visual.run(`activeFlight=math.flight(${m.stops[i].ratio}*1000,10);finishFlight()`);assert.equal(visual.elements['landmark-name'].textContent,m.stops[i].name);assert.equal(visual.elements['mission-badge'].textContent,`とうたつ ${i+1} / 10`);assert.equal(visual.elements['flight-planet'].hidden,false);assert(visual.elements['launch-scene'].className.includes(`zone-${m.stops[i].zone}`));}console.log('PASS: all ten destinations, threshold boundaries, stage art, result ranks and unchanged Mars difficulty');
