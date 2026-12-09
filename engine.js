(function(root){
 const pools={1:[],2:[],3:[],4:[],5:[]};
 for(let a=1;a<=99;a++)for(let b=0;b<=99;b++){
  if(a<=9&&b<=9)pools[1].push({a,b,op:'+',answer:a+b});
  if(a>=b&&b<=9&&a-b<=9)pools[2].push({a,b,op:'−',answer:a-b});
  if(a+b<=99){const carry=a%10+b%10>=10;pools[carry?4:3].push({a,b,op:'+',answer:a+b});if(carry)pools[5].push({a,b,op:'+',answer:a+b});}
  if(a>=b){const borrow=a%10<b%10;pools[borrow?5:3].push({a,b,op:'−',answer:a-b});}
 }
 const stops=[{ratio:0,height:0,name:'はっしゃだい',icon:'✦'},{ratio:.2,height:.3,name:'ビルの うえ',icon:'🏙️'},{ratio:.5,height:100,name:'たいきけん',icon:'🌎'},{ratio:.85,height:384400,name:'つき',icon:'🌙'},{ratio:1.15,height:78000000,name:'かせい',icon:'🪐'},{ratio:1.5,height:120000000,name:'かせいの むこう',icon:'✦'}];
 function flight(score,count){const ratio=Math.max(0,Math.min(1.5,score/(count*100)));let index=0;for(let i=1;i<stops.length;i++)if(ratio>=stops[i].ratio)index=i;const from=stops[index],to=stops[Math.min(index+1,stops.length-1)];const t=to.ratio===from.ratio?0:(ratio-from.ratio)/(to.ratio-from.ratio);return {height:from.height+(to.height-from.height)*t,stop:from,index,ratio};}
 root.RocketMath={pools,stops,flight,bonus:streak=>streak>=3?1.5:streak===2?1.25:1,points:(seconds,bonus)=>100*bonus*5/(seconds+5),question(level,previous){const pool=pools[level];let q;do{q=pool[Math.floor(Math.random()*pool.length)];}while(q===previous);return q;}};
})(typeof module!=='undefined'?module.exports:window);
