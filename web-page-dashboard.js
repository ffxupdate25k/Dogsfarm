import {showBreakAd} from "./web-ads.js";
import {api} from "./web-api.js";
import {getUser,getDisplayName,tap,notify} from "./web-telegram.js";
import {santaDog} from "./web-icons.js";
import {icons} from "./web-icons.js";
import {esc,avatarHTML} from "./web-utils.js";
import {onActivity} from "./web-live.js";

export default{async render(el,{go}){
 const draw=async()=>{
  const me=await api.getMe(),u=getUser(),name=getDisplayName();
  const admin=me.is_admin?`<button class="banner admin" data-go="admin"><span class="btxt"><b>Admin Panel</b><small>Manage users, tasks, payouts & settings</small></span><span class="bbtn">Open ›</span></button>`:"";
  const balance=Number(me.balance).toLocaleString(undefined,{maximumFractionDigits:2});
  const row=(go,icon,title,text)=>`<button class="plot" data-go="${go}"><i>${icon}</i><span><b>${title}</b><small>${text}</small></span></button>`;
  el.innerHTML=`<section class="page farm-home">
   <header class="barn"><div class="barn-who"><div class="nb-brand-avatar">${avatarHTML(u,name)}</div><span>${esc(name)}</span></div><h1>Dogs Farm 🦴</h1></header>
   <div class="body">
    <div class="xm-deco" aria-hidden="true">🎄${santaDog}🎁</div>
    <section class="sign"><small>Your harvest</small><strong>${balance}</strong><em>DOGS</em><button class="btn" data-go="withdrawal">🦴 Withdraw DOGS</button></section>
    ${admin}
    <button class="btn feed" data-checkin ${me.checked_in_today?"disabled":""}>${me.checked_in_today?"🐶 Pup fed today":`🍖 Feed your pup, get ${Number(me.daily_checkin_reward||25)} DOGS`}</button>
    <div class="field">${row("task","🌾","Farm tasks","Complete tasks, earn DOGS")}${row("watchads","📺","Watch ads","DOGS for every ad")}${row("earnmore","🎁","Earn More","Complete both ad networks & claim 2M DOGS")}${row("invite","🐕","Grow the pack","Invite friends")}${row("campaign","📣","Campaign","Promote your link")}${row("promo","🎟️","Promo code","Redeem a code")}${row("leaderboard","🏆","Top farmers","See the ranking")}</div>
   </div>${bottom("home")}
  </section>`;
  bind(el,go);
  el.querySelectorAll("[data-checkin]").forEach(checkin=>{
   if(checkin.disabled)return;
   checkin.onclick=async()=>{checkin.disabled=true;try{const r=await api.dailyCheckin();tap();notify(`Daily reward claimed: +${Number(r.reward).toLocaleString()} DOGS`);await draw();showBreakAd();}catch(e){checkin.disabled=false;notify(e.message||"Daily check-in failed.");}};
  });
 };
 await draw();
 onActivity(()=>draw());
}};
export function bottom(active){
 const n=(id,label,ic)=>`<button data-go="${id}" class="${active===id?"on":""}">${icons[ic]}<span>${label}</span></button>`;
 return `<nav class="bottom nb-bottom">
  ${n("home","Home","home")}
  ${n("invite","Invite","invite")}
  <button class="nb-bottom-bonus" data-go="promo" aria-label="Gifts">🎁</button>
  ${n("wallet","Wallet","wallet")}
  ${n("profile","Profile","profile")}
 </nav>`;
}
export function bind(el,go){el.querySelectorAll("[data-go]").forEach(b=>{b.onclick=()=>{tap();go(b.dataset.go);};});}
