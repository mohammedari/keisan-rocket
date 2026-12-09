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
 root.RocketMath={pools,stops,flight,bonus:streak=>streak>=3?1.5:streak===2?1.25:1,points:(seconds,bonus)=>100*bonus*5/(seconds+5),question(level,previous){const pool=pools[level];let q;do{q=pool[Math.floor(Math.random()*pool.length)];}while(q===previous);return q;}};
})(typeof module!=='undefined'?module.exports:window);
