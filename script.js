
"use strict";
var $=function(id){return document.getElementById(id)};
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
var START_CASH=100000,TICKS_PER_CANDLE=5,KEY="tousi82-paper-trader";
var DEFS=[
 {sym:"TOUS",name:"Tousi Systems (fictional)",start:1240,vol:0.011,drift:0.0004,seed:8201},
 {sym:"NOVA",name:"Nova Circuits (fictional)",start:486,vol:0.016,drift:-0.0002,seed:8202},
 {sym:"ATLS",name:"Atlas Logistics (fictional)",start:2380,vol:0.008,drift:0.0003,seed:8203},
 {sym:"KITE",name:"Kite Foods (fictional)",start:172,vol:0.02,drift:0.0006,seed:8204},
 {sym:"ORBL",name:"Orbital Labs (fictional)",start:3650,vol:0.013,drift:0.0001,seed:8205},
 {sym:"FERN",name:"Fern Pharma (fictional)",start:640,vol:0.009,drift:-0.0001,seed:8206}
];
var market={},selected="TOUS",running=true,timer=null,tickCount=0;
var account=null;
function freshAccount(){return{cash:START_CASH,holdings:{},realised:0,orders:[]}}
function newCandle(p){return{o:p,h:p,l:p,c:p,ticks:0}}
function buildMarket(){
  market={};tickCount=0;
  DEFS.forEach(function(d){
    var rnd=mulberry32(d.seed),price=d.start,candles=[],cur=newCandle(price);
    /* 55 history candles so the chart is useful immediately */
    for(var i=0;i<55*TICKS_PER_CANDLE;i++){
      price=nextPrice(price,d,rnd);
      cur.h=Math.max(cur.h,price);cur.l=Math.min(cur.l,price);cur.c=price;cur.ticks++;
      if(cur.ticks>=TICKS_PER_CANDLE){candles.push(cur);cur=newCandle(price)}
    }
    market[d.sym]={def:d,price:price,open:price,candles:candles,cur:cur,rnd:rnd,dayOpen:candles[0].o};
  });
}
function nextPrice(price,d,rnd){
  /* approx-normal shock from 3 uniforms */
  var shock=((rnd()+rnd()+rnd())/3-0.5)*2;
  var p=price*(1+d.drift+shock*d.vol);
  return Math.max(1,Math.round(p*100)/100);
}
function tick(){
  tickCount++;
  DEFS.forEach(function(d){
    var m=market[d.sym];
    m.price=nextPrice(m.price,d,m.rnd);
    m.cur.h=Math.max(m.cur.h,m.price);m.cur.l=Math.min(m.cur.l,m.price);m.cur.c=m.price;m.cur.ticks++;
    if(m.cur.ticks>=TICKS_PER_CANDLE){m.candles.push(m.cur);if(m.candles.length>90)m.candles.shift();m.cur=newCandle(m.price)}
  });
  save();render();
}
function save(){
  try{
    var snap={account:account,selected:selected,tickCount:tickCount,market:{}};
    DEFS.forEach(function(d){var m=market[d.sym];snap.market[d.sym]={price:m.price,candles:m.candles,cur:m.cur,dayOpen:m.dayOpen}});
    localStorage.setItem(KEY,JSON.stringify(snap));
  }catch(e){}
}
function load(){
  buildMarket();account=freshAccount();
  try{
    var raw=localStorage.getItem(KEY);if(!raw)return;
    var s=JSON.parse(raw);
    if(s&&s.account&&isFinite(s.account.cash)&&s.account.holdings&&Array.isArray(s.account.orders)){
      account=s.account;if(!isFinite(account.realised))account.realised=0;
      if(market[s.selected])selected=s.selected;
      tickCount=s.tickCount||0;
      DEFS.forEach(function(d){var sm=s.market&&s.market[d.sym];
        if(sm&&isFinite(sm.price)&&Array.isArray(sm.candles)&&sm.candles.length){
          market[d.sym].price=sm.price;market[d.sym].candles=sm.candles;
          market[d.sym].cur=sm.cur||newCandle(sm.price);market[d.sym].dayOpen=sm.dayOpen||sm.candles[0].o;
          /* re-seed the walk from tick count so a reload does not replay identical moves */
          market[d.sym].rnd=mulberry32(d.seed+100000+tickCount*7);
        }});
    }
  }catch(e){account=freshAccount()}
}
function inr(n){var s=n<0?"-":"";return s+"₹"+Math.abs(n).toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2})}
function showError(t){var e=$("error");e.textContent=t||"";e.style.display=t?"block":"none"}
function validateQty(raw){
  var q=Number(raw);
  if(raw===""||raw===null||!isFinite(q))return{error:"Enter a quantity — a whole number of shares between 1 and 100000."};
  if(!Number.isInteger(q)||q<1||q>100000)return{error:"Quantity must be a whole number between 1 and 100000 (no fractions, zero or negatives)."};
  return{qty:q};
}
function trade(side,sym,rawQty){
  if(!market[sym]){showError("Unknown symbol: "+sym);return{ok:false,error:"unknown symbol"}}
  var v=validateQty(rawQty);
  if(v.error){showError(v.error);return{ok:false,error:v.error}}
  var qty=v.qty,price=market[sym].price,total=Math.round(price*qty*100)/100;
  if(side==="BUY"){
    if(total>account.cash){
      var msg="Insufficient paper funds: "+qty+" × "+sym+" costs "+inr(total)+" but cash is "+inr(account.cash)+". Max affordable: "+Math.floor(account.cash/price)+" shares.";
      showError(msg);return{ok:false,error:msg};
    }
    var h=account.holdings[sym]||{qty:0,avgCost:0};
    h.avgCost=(h.avgCost*h.qty+total)/(h.qty+qty);h.qty+=qty;account.holdings[sym]=h;
    account.cash=Math.round((account.cash-total)*100)/100;
  }else{
    var held=account.holdings[sym]?account.holdings[sym].qty:0;
    if(qty>held){
      var msg2="Insufficient shares: you hold "+held+" × "+sym+" but tried to sell "+qty+". Short selling is not allowed in this simulator.";
      showError(msg2);return{ok:false,error:msg2};
    }
    var hh=account.holdings[sym];
    account.realised=Math.round((account.realised+(price-hh.avgCost)*qty)*100)/100;
    hh.qty-=qty;if(hh.qty===0)delete account.holdings[sym];
    account.cash=Math.round((account.cash+total)*100)/100;
  }
  account.orders.unshift({time:new Date().toLocaleTimeString("en-IN"),side:side,sym:sym,qty:qty,price:price,total:total});
  if(account.orders.length>200)account.orders.pop();
  showError("");$("msg").textContent=side+" "+qty+" × "+sym+" @ "+inr(price)+" = "+inr(total)+" (paper).";
  save();render();
  return{ok:true,side:side,sym:sym,qty:qty,price:price,total:total};
}
function portfolio(){
  var value=0,unreal=0;
  Object.keys(account.holdings).forEach(function(sym){
    var h=account.holdings[sym],p=market[sym].price;
    value+=h.qty*p;unreal+=(p-h.avgCost)*h.qty;
  });
  return{holdingsValue:value,unrealised:unreal,equity:account.cash+value};
}
function resetAccount(){
  account=freshAccount();buildMarket();tickCount=0;
  showError("");$("msg").textContent="Account reset to "+inr(START_CASH)+" paper cash. Market regenerated.";
  save();render();
}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function render(){
  var pf=portfolio();
  var stats=[["Paper cash",inr(account.cash)],["Holdings value",inr(pf.holdingsValue)],["Equity",inr(pf.equity)],
    ["Realised P&L",inr(account.realised)],["Unrealised P&L",inr(pf.unrealised)],
    ["Total P&L vs start",inr(pf.equity-START_CASH)],["Market ticks",String(tickCount)],["Orders",String(account.orders.length)]];
  $("accountStats").innerHTML=stats.map(function(x){
    var cls=/P&L/.test(x[0])?(x[1].indexOf("-")===0?"down":"up"):"";
    return '<div class="stat"><span>'+x[0]+'</span><b class="'+cls+'">'+x[1]+"</b></div>"}).join("");
  $("watchlist").innerHTML=DEFS.map(function(d){
    var m=market[d.sym],chg=(m.price-m.dayOpen)/m.dayOpen*100;
    var cls=chg>0.005?"up":chg<-0.005?"down":"flat";
    return '<button class="sym'+(d.sym===selected?" active":"")+'" data-sym="'+d.sym+'"><span><b>'+d.sym+"</b><small>"+esc(d.name)+'</small></span><span style="text-align:right"><b>'+inr(m.price)+'</b><small class="'+cls+'">'+(chg>=0?"+":"")+chg.toFixed(2)+"%</small></span></button>";
  }).join("");
  Array.prototype.forEach.call(document.querySelectorAll(".sym"),function(b){
    b.addEventListener("click",function(){select(b.getAttribute("data-sym"))});
  });
  var m=market[selected],chg=(m.price-m.dayOpen)/m.dayOpen*100;
  $("chartTitle").textContent=selected+" — "+m.def.name;
  $("lastPrice").textContent=inr(m.price);
  $("dayChange").innerHTML='<span class="'+(chg>=0?"up":"down")+'">'+(chg>=0?"+":"")+chg.toFixed(2)+"% vs session open</span>";
  if($("orderSym").value!==selected)$("orderSym").value=selected;
  updateEstimate();
  var held=Object.keys(account.holdings);
  $("holdings").innerHTML=held.length?held.map(function(sym){
    var h=account.holdings[sym],p=market[sym].price,u=(p-h.avgCost)*h.qty;
    return "<tr><td><strong>"+sym+"</strong></td><td>"+h.qty+"</td><td>"+inr(h.avgCost)+"</td><td>"+inr(p)+"</td><td>"+inr(h.qty*p)+'</td><td class="'+(u>=0?"up":"down")+'">'+inr(u)+"</td></tr>";
  }).join(""):'<tr><td colspan="6" style="text-align:left">No holdings yet — place a paper buy order.</td></tr>';
  $("orders").innerHTML=account.orders.length?account.orders.map(function(o){
    return "<tr><td>"+esc(o.time)+'</td><td class="'+(o.side==="BUY"?"up":"down")+'"><strong>'+o.side+"</strong></td><td>"+o.sym+"</td><td>"+o.qty+"</td><td>"+inr(o.price)+"</td><td>"+inr(o.total)+"</td></tr>";
  }).join(""):'<tr><td colspan="6" style="text-align:left">No orders yet.</td></tr>';
  drawChart();
}
function updateEstimate(){
  var sym=$("orderSym").value||selected,price=market[sym].price,v=validateQty($("qty").value);
  var held=account.holdings[sym]?account.holdings[sym].qty:0;
  $("estimate").innerHTML=v.error?"At "+inr(price)+" / share · you hold "+held+" × "+sym+" · max affordable "+Math.floor(account.cash/price)+" shares."
    :"Estimated total: <strong>"+inr(price*v.qty)+"</strong> at "+inr(price)+" / share · you hold "+held+" × "+sym+" · max affordable "+Math.floor(account.cash/price)+" shares.";
}
function select(sym){if(market[sym]){selected=sym;save();render()}}
function drawChart(){
  var c=$("chart");if(!c||!c.getContext)return;var x=c.getContext("2d");if(!x)return;
  var W=c.width,H=c.height,padL=14,padR=78,padT=18,padB=30;
  x.clearRect(0,0,W,H);
  var m=market[selected],all=m.candles.concat([m.cur]);
  var hi=-Infinity,lo=Infinity;
  all.forEach(function(k){hi=Math.max(hi,k.h);lo=Math.min(lo,k.l)});
  var span=(hi-lo)||1;hi+=span*0.06;lo-=span*0.06;
  function Y(p){return padT+(H-padT-padB)*(1-(p-lo)/(hi-lo))}
  x.font="12px Verdana";x.fillStyle="#6b7263";x.strokeStyle="#ece5d2";x.lineWidth=1;
  for(var g=0;g<=4;g++){var p=lo+(hi-lo)*g/4,y=Y(p);
    x.beginPath();x.moveTo(padL,y);x.lineTo(W-padR,y);x.stroke();
    x.fillText(inr(p),W-padR+8,y+4);}
  var cw=(W-padL-padR)/all.length,bw=Math.max(3,cw*0.62);
  all.forEach(function(k,i){
    var cx=padL+cw*i+cw/2,up=k.c>=k.o,col=up?"#177245":"#b3372f";
    x.strokeStyle=col;x.lineWidth=1.4;
    x.beginPath();x.moveTo(cx,Y(k.h));x.lineTo(cx,Y(k.l));x.stroke();
    x.fillStyle=col;
    var y1=Y(Math.max(k.o,k.c)),y2=Y(Math.min(k.o,k.c));
    x.fillRect(cx-bw/2,y1,bw,Math.max(2,y2-y1));
  });
  x.strokeStyle="#123524";x.setLineDash([6,5]);x.beginPath();
  x.moveTo(padL,Y(m.price));x.lineTo(W-padR,Y(m.price));x.stroke();x.setLineDash([]);
  x.fillStyle="#123524";x.fillText("last "+inr(m.price),padL+4,Y(m.price)-6);
  x.fillStyle="#6b7263";x.fillText(all.length+" candles · 5 ticks each · simulated",padL,H-8);
}
$("orderSym").innerHTML=DEFS.map(function(d){return '<option value="'+d.sym+'">'+d.sym+" — "+esc(d.name)+"</option>"}).join("");
load();
$("buyBtn").addEventListener("click",function(){trade("BUY",$("orderSym").value,$("qty").value)});
$("sellBtn").addEventListener("click",function(){trade("SELL",$("orderSym").value,$("qty").value)});
$("qty").addEventListener("input",updateEstimate);
$("orderSym").addEventListener("change",function(){select($("orderSym").value)});
$("stepBtn").addEventListener("click",function(){tick()});
$("pauseBtn").addEventListener("click",function(){
  running=!running;$("pauseBtn").textContent=running?"Pause market":"Resume market";
  if(running)timer=setInterval(tick,900);else if(timer){clearInterval(timer);timer=null}
});
$("resetBtn").addEventListener("click",resetAccount);
render();
timer=setInterval(tick,900);
window.PaperTrader={tick:tick,trade:trade,select:select,resetAccount:resetAccount,portfolio:portfolio,
  getState:function(){return{account:account,market:market,selected:selected,tickCount:tickCount}}};
