import { isTelegram, initTelegram, backButton, tap, tg, askWriteAccess } from "./web-telegram.js";
import { api } from "./web-api.js";
import { esc } from "./web-utils.js";
import gate from "./web-page-gate.js";
import dashboard from "./web-page-dashboard.js";
import profile from "./web-page-profile.js";
import invite from "./web-page-invite.js";

import onchain from "./web-page-onchain.js";
import wallet from "./web-page-wallet.js";
import task from "./web-page-task.js";
import leaderboard from "./web-page-leaderboard.js";
import promo from "./web-page-promo.js";
import support from "./web-page-support.js";
import campaign from "./web-page-campaign.js";
import watchads from "./web-page-watchads.js";
import earnmore from "./web-page-earnmore.js";
import withdrawal from "./web-page-withdrawal.js";
import history from "./web-page-history.js";
const admin={render:async(el,ctx)=>(await import("./web-page-admin.js")).default.render(el,ctx)}; import {startInAppInterstitial} from "./web-ads.js";
const routes={home:dashboard,profile,invite,onchain,wallet,task,leaderboard,promo,withdrawal,history,support,watchads,earnmore,admin,campaign};
function hideBootLoader(){
 const loader=document.getElementById("boot-loader");
 if(loader){loader.classList.add("hide");setTimeout(()=>loader.remove(),280);}
}
if(!isTelegram()){hideBootLoader();document.getElementById("blocked").hidden=false;document.getElementById("app").remove();} else boot();
async function boot(){
 initTelegram();
 // Referral deep links open the Mini App directly. Ask Telegram for PM permission
 // immediately; the bot sends the welcome message after write_access_allowed arrives.
 const launchParam = (tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param) || "";
 if (/^ref_?\d{1,15}$/.test(launchParam)) {
  // Don't wait for the answer: some Telegram clients never reply.
  askWriteAccess().then(allowed => { if (allowed) api.welcome().catch(() => {}); });
 }
 const app=document.getElementById("app"); app.hidden=false;

 let onGate=false;
 function showError(err){hideBootLoader();app.innerHTML=`<div class="empty">${esc(err.message)}<div class="gap"></div><button class="btn" id="retry">Try again</button></div>`;app.querySelector("#retry").onclick=enter;}
 async function enter(){
  backButton.hide(); app.innerHTML="";
  let g;
  try{g=await api.getGate();}
  catch(e){onGate=false;showError(e);return;}
  if(!g.passed){
   // The user still has channels to join: show the gate and take the loading screen away.
   onGate=true;
   try{await gate.render(app,{gate:g,onPass:enter});hideBootLoader();}
   catch(e){onGate=false;showError(e);return;}
   
   return;
  }
  onGate=false;
  try{await go("home",true);}
  finally{
   // Automatic interstitials are only for the main user app. Never show ads
   // to admin accounts; rewarded ads remain available from the Watch Ads page.
   try {
    const me = await api.getMe();
    if (!me.is_admin && me.automatic_ads_enabled !== false) setTimeout(() => startInAppInterstitial({frequency:me.popup_ad_frequency,delay:me.popup_ad_delay}), 2500);
   } catch (_) {}
   
  }
 }
 const stack=[]; let current="home";
 async function go(name,silent=false){
  if(name==="home")stack.length=0;else if(!silent&&current!==name)stack.push(current);
  current=name;window.dispatchEvent(new Event("gpx:page-change"));const page=routes[name]||routes.home;window.scrollTo(0,0);name==="home"?backButton.hide():backButton.show();
  
  try{await page.render(app,{go});hideBootLoader();
app.querySelectorAll(".page-back").forEach(b=>b.onclick=()=>go(stack.pop()||"home",true));app.querySelectorAll("[data-go]").forEach(b=>{if(!b.onclick)b.onclick=()=>{tap();go(b.dataset.go);};});}catch(e){hideBootLoader();if(e.gate)return enter();app.innerHTML=`<div class="empty">Couldn’t load this page.<br>${esc(e.message)}</div>`;}}
 backButton.onClick(()=>go(stack.pop()||"home",true)); window.addEventListener("gpx:gate",enter); enter(); setInterval(async()=>{if(document.hidden||current==="admin"||onGate||!app.firstChild)return;try{await api.getMe();}catch(e){if(e&&e.gate)enter();}},15000);
}

;(()=>{const root=document.documentElement,tg=window.Telegram&&window.Telegram.WebApp;let t;try{t=localStorage.getItem("xm-theme")}catch(_){}
const b=document.createElement("button");b.className="xm-theme";b.type="button";
const set=v=>{t=v;root.dataset.theme=v;b.textContent=v==="dark"?"☀️":"🌙";b.setAttribute("aria-label",v==="dark"?"Switch to light mode":"Switch to dark mode");try{tg.setHeaderColor(v==="dark"?"#0c1a2e":"#a5192b")}catch(_){}};
set(t||(tg&&tg.colorScheme)||"light");b.onclick=()=>{set(t==="dark"?"light":"dark");try{localStorage.setItem("xm-theme",t)}catch(_){}};
const sn=document.createElement("div");sn.className="xm-snow";sn.setAttribute("aria-hidden","true");
for(let i=0;i<22;i++){const f=document.createElement("i");f.textContent=i%3?"•":"❄";f.style.cssText=`left:${(i*47)%100}%;font-size:${9+i%5*3}px;animation-duration:${8+i%7}s;animation-delay:-${i*1.3%11}s`;sn.append(f)}
document.body.append(sn,b)})();
