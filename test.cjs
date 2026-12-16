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
  function element() { const e={hidden:false,value:'10',textContent:'',style:{},className:'',children:[],getAttribute(){return null;},setAttribute(){},replaceChildren(){this.children=[];},append(...nodes){this.children.push(...nodes);}};e.classList={toggle(){},add(n){e.className+=' '+n;},remove(n){e.className=e.className.split(' ').filter(x=>x!==n).join(' ');},contains(n){return e.className.split(' ').includes(n);}};return e; }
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
// Balance regression: the reference round must land at the tower regardless of
// which of its five questions had the three errors.
function referenceRound(errorsByQuestion,totalSeconds=20){
 const count=errorsByQuestion.length,seconds=(totalSeconds-.7*(count-1))/count;
 let streak=0,fuel=0,score=0;
 for(const errors of errorsByQuestion){if(errors)streak=0;streak++;const bonus=m.bonus(streak);fuel+=10*bonus;score+=m.points(seconds,bonus);}
 return {score,count,duration:totalSeconds*1000,errors:errorsByQuestion.reduce((a,b)=>a+b,0),fuel};
}
let placements=0;
function distributeErrors(prefix,remaining){
 if(prefix.length===4){const round=referenceRound([...prefix,remaining]);assert.equal(m.evaluateFlight(round).stop.name,'タワーの うえ');placements++;return;}
 for(let e=0;e<=remaining;e++)distributeErrors([...prefix,e],remaining-e);
}
distributeErrors([],3);assert.equal(placements,35);
const cleanExpected=[[7,9],[9,8],[12,7],[15,6],[18,5],[20,4],[25,3],[30,2],[40,1],[60,0]];
for(const [seconds,index] of cleanExpected)assert.equal(m.evaluateFlight(referenceRound([0,0,0,0,0],seconds)).index,index);
for(const count of [5,10,20]){
 const ratio=3.44,total=(ratio*count+.7*(count-1))*1000;
 assert.equal(m.evaluateFlight({score:count*70,count,duration:total,errors:count*3/5,fuel:count*12}).index,2);
 for(const score of [count*114.99,count*115,count*140]){const r=m.evaluateFlight({score,count,duration:count*1000,errors:0,fuel:count*13});assert.equal(r.index===9,score>=count*115);}
 let previous=Infinity;
 for(let errors=0;errors<20;errors++){const result=m.evaluateFlight({score:0,count,duration:20000,errors,fuel:count*12});assert(result.height<=previous);previous=result.height;}
 previous=Infinity;
 for(let seconds=3;seconds<=120;seconds++){const result=m.evaluateFlight({score:0,count,duration:seconds*1000,errors:0,fuel:count*12});assert(result.height<=previous);previous=result.height;}
}
console.log('PASS: 20s/3-error reference in all 35 placements, ten performance bands, count normalization, monotonic penalties and original Mars eligibility');
const balanced=harness();balanced.run(`sound=false;state=${JSON.stringify({...referenceRound([1,1,1,0,0]),level:1,best:3})};finish()`);const balancedRecord=JSON.parse(balanced.saved['keisan-rocket-records-v1'])[0];assert.equal(balancedRecord.distanceVersion,2);assert.equal(balancedRecord.height,Math.round(m.evaluateFlight(referenceRound([1,1,1,0,0])).height*1000)/1000);balanced.run('finishFlight()');assert(balanced.elements['arrival-name'].textContent.includes('タワー'));assert(balanced.elements['mission-badge'].textContent.includes('3 / 10'));console.log('PASS: balanced distance is used in the actual session result and saved record');

// Old records use their saved distance; new records use the actual reached name.
for(const stop of m.stops){const old=harness([{...sample,level:1,levelVersion:2,height:stop.height}]);const row=old.elements.history.children[0];assert.equal(row.children[3].children[0].textContent,stop.name);assert.equal(row.children[3].children[1].textContent,old.run(`heightText(${stop.height})`));}
const rounded=harness([{...sample,level:1,levelVersion:2,height:.6,destination:'ビルの うえ'}]);assert.equal(rounded.elements.history.children[0].children[3].children[0].textContent,'ビルの うえ');
const legacyDistance=harness([{...sample,level:1,levelVersion:2}]);assert.equal(legacyDistance.elements.history.children[0].children[3].children[1].textContent,legacyDistance.run('heightText(math.flight(100,5).height)'));
const savedName=harness();savedName.run(`sound=false;state=${JSON.stringify({...referenceRound([1,1,1,0,0]),level:1,best:3})};finish()`);const named=JSON.parse(savedName.saved['keisan-rocket-records-v1'])[0];assert.equal(named.destination,'タワーの うえ');const reopened=harness([named]);assert.equal(reopened.elements.history.children[0].children[3].children[0].textContent,'タワーの うえ');assert.equal(reopened.elements.history.children[0].children[2].textContent,'0:20.0');console.log('PASS: destinations in all ten historical distance bands, rounded-boundary preservation, legacy fallback and saved-name reload');
