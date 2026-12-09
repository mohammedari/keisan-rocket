(function(root){
 const pools={1:[],2:[],3:[],4:[],5:[]};
 for(let a=1;a<=99;a++)for(let b=0;b<=99;b++){
  if(a<=9&&b<=9)pools[1].push({a,b,op:'+',answer:a+b});
  if(a>=b&&b<=9&&a-b<=9)pools[2].push({a,b,op:'−',answer:a-b});
  if(a+b<=99){const carry=a%10+b%10>=10;pools[carry?4:3].push({a,b,op:'+',answer:a+b});if(carry)pools[5].push({a,b,op:'+',answer:a+b});}
  if(a>=b){const borrow=a%10<b%10;pools[borrow?5:3].push({a,b,op:'−',answer:a-b});}
 }
 // Ten destinations; Mars keeps its original threshold of 115 points/question.
 const origin={ratio:0,height:0,name:'はっしゃだい',zone:0,asset:null};
 const stops=[
  {ratio:.08,height:.02,name:'きの てっぺん',zone:0,asset:'assets/tree.svg'},
  {ratio:.2,height:.3,name:'ビルの うえ',zone:1,asset:'assets/city.svg'},
  {ratio:.28,height:.6,name:'タワーの うえ',zone:1,asset:'assets/tower.svg'},
  {ratio:.35,height:3,name:'やまの うえ',zone:1,asset:'assets/mountain.svg'},
  {ratio:.4,height:8,name:'くもの うえ',zone:1,asset:'assets/clouds.svg'},
  {ratio:.45,height:12,name:'ひこうきの そら',zone:1,asset:'assets/plane.svg'},
  {ratio:.5,height:100,name:'たいきけん',zone:2,asset:'assets/earth.svg'},
  {ratio:.7,height:400,name:'うちゅうステーション',zone:2,asset:'assets/station.svg'},
  {ratio:.85,height:384400,name:'つき',zone:3,asset:'assets/moon.svg'},
  {ratio:1.15,height:78000000,name:'かせい',zone:4,asset:'assets/mars.svg'}
 ];
 function flight(score,count){
  const ratio=Math.max(0,Math.min(stops.at(-1).ratio,score/(count*100)));
  let index=-1;for(let i=0;i<stops.length;i++)if(ratio>=stops[i].ratio)index=i;
  const from=index<0?origin:stops[index],to=stops[Math.min(index+1,stops.length-1)];
  const t=to.ratio===from.ratio?0:(ratio-from.ratio)/(to.ratio-from.ratio);
  return {height:from.height+(to.height-from.height)*t,stop:from,index,ratio};
 }
 function evaluateFlight({score,count,duration,errors,fuel}){
  // Keep Mars eligibility exactly as before; spread all lower results by pace.
  if(score>=count*115)return flight(count*115,count);
  const seconds=Math.max(0,duration/1000-.7*(count-1));
  const comboBoost=1+.15*Math.max(0,Math.min(.5,fuel/(count*10)-1));
  const pace=(seconds+2*errors)/count/comboBoost;
  const perfectBonus=1.5-.75/count;
  const perfectBoost=1+.15*(perfectBonus-1);
  const marsPace=5*(perfectBonus/1.15-1)/perfectBoost;
  // Seconds per question (after animation, mistake penalty and modest combo boost).
  const limits=[30,10,6,4.3,3.6,2.9,2.4,2,1.6,marsPace];
  let ratio=stops[0].ratio;
  for(let i=1;i<limits.length;i++){
   if(pace<=limits[i]){ratio=stops[i].ratio;continue;}
   if(pace<limits[i-1]){
    const t=(limits[i-1]-pace)/(limits[i-1]-limits[i]);
    ratio=stops[i-1].ratio+(stops[i].ratio-stops[i-1].ratio)*t;
   }
   break;
  }
  // A very fast, uneven or error-prone round still needs the original Mars gate.
  return flight(Math.min(ratio,1.15-1e-9)*count*100,count);
 }
 root.RocketMath={pools,stops,flight,evaluateFlight,bonus:streak=>streak>=3?1.5:streak===2?1.25:1,points:(seconds,bonus)=>100*bonus*5/(seconds+5),question(level,previous){const pool=pools[level];let q;do{q=pool[Math.floor(Math.random()*pool.length)];}while(q===previous);return q;}};
})(typeof module!=='undefined'?module.exports:window);
