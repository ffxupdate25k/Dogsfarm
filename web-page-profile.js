import{openTelegramLink}from"./web-telegram.js";import{api}from"./web-api.js";import{getUser,getDisplayName,haptic,notify}from"./web-telegram.js";import{esc,avatarHTML,fail}from"./web-utils.js";import{bottom}from"./web-page-dashboard.js";import{pinSheet,biometricManager,bmInit,bmRequest,bmAuth,bmUpdateToken}from"./web-security.js";import{onActivity}from"./web-live.js";
export default{async render(el,{go}){const me=await api.getMe(),u=getUser(),name=getDisplayName();let sec={has_pin:false,has_biometric:false};try{sec=await api.getSecurity();}catch(e){fail(e);}
 el.innerHTML=`<section class="page"><div class="top"><button class="page-back">‹</button><div class="top-copy"><h1>Profile</h1></div></div><div class="body"><div class="card xm-me"><div class="avatar lg">${avatarHTML(u,name)}</div><div><b>${esc(name)}</b><small>@${esc(u.username||"-")} · ID ${me.id}</small></div><em>Level ${me.level}</em></div><div class="card xm-stats"><div><small>Balance</small><b>${Number(me.balance).toLocaleString()}</b></div><div><small>Friends</small><b>${me.referrals}</b></div><div><small>Earned</small><b>${Number(me.total_earned).toLocaleString()}</b></div></div><div class="card xm-menu"><button data-to="wallet"><i>👛</i><span><b>Wallet</b><small>Balance and withdrawals</small></span><em>›</em></button><button data-to="history"><i>📜</i><span><b>History</b><small>Your transactions</small></span><em>›</em></button><button data-to="leaderboard"><i>🏆</i><span><b>Leaderboard</b><small>Top farmers</small></span><em>›</em></button><button data-to="support"><i>💬</i><span><b>Support</b><small>Chat with our team</small></span><em>›</em></button></div><div class="card listcard" id="securityCard"><h3>Security</h3><div>🔒 <span>Transaction PIN</span><button class="btn ghost sm" id="pinBtn">${sec.has_pin?"Change":"Set PIN"}</button></div><label>☝ <span>Biometric Login</span><input type="checkbox" id="bio" ${sec.has_biometric?"checked":""} ${sec.has_pin?"":"disabled"}></label>${sec.has_pin?"":'<div class="hint">Set a Transaction PIN first to enable biometrics.</div>'}<div class="hint">Your PIN (or biometrics, once turned on here) is required to confirm withdrawals and DOGS transfers.</div></div><div class="card settings-list"><label>🔔 <span>Notifications</span><input type="checkbox" id="notif" ${me.notifications_enabled?"checked":""}></label><div>🌐 <span>Language</span><b>English</b></div><div>⌁ <span>Help & Support</span><b>›</b></div></div><p class="xm-tag">Dogs Farm · Invite friends. Unwrap DOGS. 🎄</p><button class="xm-credit" id="dev">Made and developed by <b>Vandal Tech</b><svg viewBox="0 0 24 24" aria-label="Verified"><path fill="#2a9df4" d="M12 1l3 2.5 4-.2 1 3.800 3.300 2.200-1.400 3.700 1.400 3.700-3.300 2.200-1 3.800-4-.2-3 2.500-3-2.500-4 .2-1-3.800-3.300-2.200L2.100 13 .7 9.300 4 7.100l1-3.8 4 .2z"/><path fill="none" stroke="#fff" stroke-width="2.4" d="M7.5 12.5l3 3 6-6.500"/></svg></button></div>${bottom("profile")}</section>`;
 el.querySelectorAll("[data-to]").forEach(b=>b.onclick=()=>go(b.dataset.to));el.querySelector("#dev").onclick=()=>openTelegramLink("https://t.me/VandalTechX");
 el.querySelector("#notif").onchange=async e=>{try{await api.setNotifications(e.target.checked);haptic("success");notify(e.target.checked?"Notifications enabled.":"Notifications disabled.")}catch(err){e.target.checked=!e.target.checked;fail(err)}};
 el.querySelector("#pinBtn").onclick=async()=>{
  if(!sec.has_pin){
   const made=await pinSheet(el,{title:"Set Transaction PIN",hint:"Create a 4-digit PIN. You will use it to authorize withdrawals and DOGS transfers.",canUseBio:false,needSetup:true});
   if(!made)return;
   try{await api.setPin(made.pin,"");haptic("success");notify("Transaction PIN set.");this.render(el,{go});}catch(e){fail(e)}
  }else{
   const cur=await pinSheet(el,{title:"Current PIN",hint:"Enter your current 4-digit PIN.",canUseBio:false,needSetup:false});
   if(!cur)return;
   const made=await pinSheet(el,{title:"New PIN",hint:"Create your new 4-digit PIN.",canUseBio:false,needSetup:true});
   if(!made)return;
   try{await api.setPin(made.pin,cur.pin);haptic("success");notify("Transaction PIN updated.");}catch(e){fail(e)}
  }
 };
 el.querySelector("#bio").onchange=async e=>{
  const turnOn=e.target.checked;
  if(turnOn){
   const bm=await bmInit(biometricManager());
   if(!bm||!bm.isBiometricAvailable){e.target.checked=false;return notify("Biometrics are not available on this device.");}
   if(!bm.isAccessGranted){const ok=await bmRequest(bm,"Use biometrics to confirm DOGS transfers and withdrawals.");if(!ok){e.target.checked=false;return notify("Biometric access was not granted.");}}
   const pinEntry=await pinSheet(el,{title:"Confirm PIN",hint:"Enter your Transaction PIN to enable biometrics.",canUseBio:false,needSetup:false});
   if(!pinEntry){e.target.checked=false;return;}
   // Create a per-user secret, store it in Telegram's biometric secure
   // storage, then register the same secret's hash with the Dogs Farm backend.
   let token="";
   try{
    const bytes=new Uint8Array(32);crypto.getRandomValues(bytes);
    token=Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
   }catch(_){e.target.checked=false;return notify("Secure token generation is unavailable on this device.");}
   const saved=await bmUpdateToken(bm,token);
   if(!saved){e.target.checked=false;return notify("Telegram could not securely save your biometric token. Please try again.");}
   try{await api.registerBiometric(token,pinEntry.pin);haptic("success");notify("Biometrics enabled. You can now use them to confirm transfers and withdrawals.");sec.has_biometric=true;}
   catch(err){await bmUpdateToken(bm,"");e.target.checked=false;fail(err);}
  }else{
   try{
    await api.revokeBiometric();
    const bm=await bmInit(biometricManager());
    if(bm)await bmUpdateToken(bm,"");
    notify("Biometrics disabled.");sec.has_biometric=false;
   }catch(err){e.target.checked=true;fail(err);}
  }
 };
 // Stats (Total Earned, Tasks Completed) refresh instantly after watching an ad,
 // completing a task, redeeming a promo code, or converting.
 onActivity(()=>{if(!el.querySelector(".security-sheet"))this.render(el,{go});});
}};
