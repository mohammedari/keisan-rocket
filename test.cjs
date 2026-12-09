const assert = require('node:assert/strict');
const {RocketMath:m} = require('./engine.js');
for (const level of [1,2,3]) {
  assert(m.pools[level].length > 0);
  for (const q of m.pools[level]) {
    assert(q.answer >= 0 && q.answer <= 99);
    assert.equal(q.answer,q.op==='+'?q.a+q.b:q.a-q.b);
    const exchange = q.op==='+'?q.a%10+q.b%10>=10:q.a%10<q.b%10;
    assert.equal(exchange,level!==1);
    if (level===2) assert.equal(q.op,'+');
  }
}
assert.equal(m.bonus(0),1); assert.equal(m.bonus(1),1);
assert.equal(m.bonus(2),1.25); assert.equal(m.bonus(3),1.5); assert.equal(m.bonus(20),1.5);
assert(m.points(1,1)>m.points(5,1));
for (const count of [5,10,20]) {
  assert.equal(m.flight(count*100*.5,count).index,2);
  assert.equal(m.flight(count*100*.85,count).index,3);
  assert.equal(m.flight(count*100*1.15,count).index,4);
}
let last = -1;
for (let s=0;s<1600;s++) { const f=m.flight(s,10);assert(f.height>=last);last=f.height; }
const vm=require('node:vm'),fs=require('node:fs');
function harness() {
  const elements={},saved={};let pending,raf,now=1000;
  function element() { return {hidden:false,value:'10',textContent:'',style:{},classList:{toggle(){},add(){},remove(){}},getAttribute(){return null;},setAttribute(){},replaceChildren(){},append(){}}; }
  const context=vm.createContext({window:{RocketMath:m,scrollTo(){}},document:{getElementById(id){return elements[id]??=element();},querySelectorAll(){return [];},addEventListener(){},createElement:element},localStorage:{getItem:k=>saved[k]||null,setItem:(k,v)=>saved[k]=v},performance:{now:()=>now},requestAnimationFrame:fn=>{raf=fn;return 1;},cancelAnimationFrame(){raf=null;},setInterval:()=>1,clearInterval(){},setTimeout:fn=>{pending=fn;return 1;},clearTimeout(){pending=null;},confirm:()=>true,console});
  vm.runInContext(fs.readFileSync('app.js','utf8'),context);
  const run = code=>vm.runInContext(code,context);
  return {elements,saved,run,delay(){const fn=pending;pending=null;fn();},step(ms){now+=ms;const fn=raf;raf=null;fn(now);},time(ms){now+=ms;}};
}
for (const count of [5,10,20]) for (const level of [1,2,3]) {
  const h=harness();h.run(`$("count").value="${count}";sound=false;level=${level};start();`);
  assert.equal(h.elements.footer.hidden,true);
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
  h.step(6500);assert.equal(h.elements['flight-arrival'].hidden,false);h.delay();
  assert.equal(h.elements.result.hidden,false);assert.equal(h.elements.footer.hidden,false);
  h.run('start()');assert.equal(h.run('state.fuel'),0);assert.equal(h.elements.result.hidden,true);
}
const h=harness();h.run('sound=false;start();');h.run('input=String(state.q.answer);submit();');h.delay();h.run('input=String(state.q.answer);submit();');h.delay();assert.equal(h.run('state.fuel'),22.5);h.run('input=String((state.q.answer+1)%100);submit();');h.delay();assert.equal(h.run('state.fuel'),22.5);assert.equal(h.run('state.streak'),0);
console.log('PASS: question constraints, 2/3 streak bonuses, fuel retention, height mapping, all 9 count/level sessions, retry, countdown, launch, records and restart');


const audioTest=harness();audioTest.run("let notes=[];audioReady=()=>({});note=(...args)=>notes.push(args);state={streak:1};tone();");assert.equal(audioTest.run('notes.length'),2);audioTest.run('notes=[];state.streak=2;tone()');assert.equal(audioTest.run('notes.length'),8);audioTest.run('notes=[];state.streak=3;tone()');assert.equal(audioTest.run('notes.length'),15);audioTest.run('notes=[];state.streak=4;tone()');assert.equal(audioTest.run('notes.length'),15);
const skip=harness();skip.run('sound=false;start();');for(let i=0;i<10;i++){skip.time(1000);skip.run('input=String(state.q.answer);submit()');skip.delay();}skip.run('$("skip-launch").onclick()');assert.equal(skip.elements.result.hidden,false);skip.run('start()');assert.equal(skip.elements.play.hidden,false);console.log('PASS: distinct 1/2/3 streak sound patterns and launch skip');
