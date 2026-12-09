(function(root){
 const pools={1:[],2:[],3:[]};
 for(let a=0;a<=99;a++)for(let b=0;b<=99;b++){
  if(a+b<=99){const carry=a%10+b%10>=10;pools[carry?2:1].push({a,b,op:'+',answer:a+b});if(carry)pools[3].push({a,b,op:'+',answer:a+b});}
  if(a>=b){const borrow=a%10<b%10;pools[borrow?3:1].push({a,b,op:'−',answer:a-b});}
 }
 root.RocketMath={pools,bonus:streak=>1+Math.min(5,Math.floor(streak/5))*.2,points:(seconds,bonus)=>100*bonus*5/(seconds+5),question(level,previous){const pool=pools[level];let q;do{q=pool[Math.floor(Math.random()*pool.length)];}while(q===previous);return q;}};
})(typeof module!=='undefined'?module.exports:window);
