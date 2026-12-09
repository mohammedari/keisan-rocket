const assert=require('node:assert/strict');
const {RocketMath:m}=require('./engine.js');
for(const level of [1,2,3]){assert(m.pools[level].length>0);for(const q of m.pools[level]){assert(q.answer>=0&&q.answer<=99);assert.equal(q.answer,q.op==='+'?q.a+q.b:q.a-q.b);const exchange=q.op==='+'?q.a%10+q.b%10>=10:q.a%10<q.b%10;if(level===1)assert(!exchange);else assert(exchange);if(level===2)assert.equal(q.op,'+');}let q=m.question(level);for(let i=0;i<100;i++){const next=m.question(level,q);assert.notEqual(q,next);q=next;}}
assert.equal(m.bonus(0),1);assert.equal(m.bonus(5),1.2);assert.equal(m.bonus(25),2);assert.equal(m.bonus(100),2);assert(m.points(1,1)>m.points(5,1));assert(m.points(5,2)>m.points(5,1));console.log('PASS: all problem pools, repeat avoidance, bonus limits and time-based scoring');
const vm=require('node:vm'),fs=require('node:fs'),elements={},saved={};let pending;
function element(){return {hidden:false,value:'10',textContent:'',style:{},classList:{toggle(){}},setAttribute(){},replaceChildren(){},append(){}};}
const context=vm.createContext({window:{RocketMath:m,scrollTo(){}},document:{getElementById(id){return elements[id]??=element();},querySelectorAll(){return [];},addEventListener(){},createElement:element},localStorage:{getItem:k=>saved[k]||null,setItem:(k,v)=>saved[k]=v},performance:{now:()=>1000},setInterval:()=>1,clearInterval(){},setTimeout:fn=>{pending=fn;return 1;},clearTimeout(){pending=null;},confirm:()=>true,console});
vm.runInContext(fs.readFileSync('app.js','utf8'),context);
vm.runInContext('sound=false;start();input=String((state.q.answer+1)%100);submit();',context);
assert.equal(vm.runInContext('state.errors',context),1);const original=vm.runInContext('state.q',context);pending();assert.equal(vm.runInContext('state.q',context),original);assert.equal(vm.runInContext('locked',context),false);
for(let i=0;i<10;i++){vm.runInContext('input=String(state.q.answer);submit();',context);pending();}
assert.equal(elements.result.hidden,false);const result=JSON.parse(saved['keisan-rocket-records-v1'])[0];assert.equal(result.count,10);assert.equal(result.errors,1);assert.equal(result.best,10);assert(result.score>0);assert.equal(elements.home.hidden,true);console.log('PASS: wrong-answer retry, session completion and local record persistence');
