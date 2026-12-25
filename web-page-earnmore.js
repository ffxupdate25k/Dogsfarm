import {api} from "./web-api.js";
import {playEarnCampaignAd} from "./web-ads.js";
import {pageTop,esc} from "./web-utils.js";
import {notify,haptic} from "./web-telegram.js";
function progress(label,n,target){const p=Math.min(100,target?100*n/target:0);return `<div class="ad-progress-row"><div class="ad-progress-label"><span>${label}</span><b>${Number(n).toLocaleString()} / ${Number(target).toLocaleString()}</b></div><div class="ad-progress"><span style="width:${p}%"></span></div></div>`;}
export default {async render(el){let s=await api.earnCampaign.status();const draw=()=>{el.innerHTML=`<section class="page">${pageTop("Earn More","Complete both ad targets to claim DOGS")}
<div class="body ads-page-body"><div class="ad-main-card"><div class="section-title"><b>2,000,000 DOGS campaign</b><small>One-time reward · paid in DOGS</small></div>
${!s.enabled?'<div class="ad-unlimited">This campaign is currently paused.</div>':`<div class="ad-stats"><div><b>${Number(s.adsgram_count).toLocaleString()}</b><small>Adsgram ads</small></div><div><b>${Number(s.monetag_count).toLocaleString()}</b><small>Monetag ads</small></div><div><b>${Number(s.reward).toLocaleString()}</b><small>DOGS reward</small></div></div>`}
${progress("Adsgram completed",s.adsgram_count,s.adsgram_target)}${progress("Monetag completed",s.monetag_count,s.monetag_target)}
<div class="how-row"><i>1</i><span><b>Complete ${Number(s.adsgram_target).toLocaleString()} Adsgram rewarded ads</b><small>Each completed ad adds one to your Adsgram progress.</small></span></div>
<button class="btn" id="adsgram" ${!s.enabled||s.claimed||s.adsgram_count>=s.adsgram_target||!s.adsgram_block_id?"disabled":""}>▶ Watch Adsgram ad</button>
<div class="how-row"><i>2</i><span><b>Complete ${Number(s.monetag_target).toLocaleString()} Monetag rewarded ads</b><small>Each completed ad adds one to your Monetag progress.</small></span></div>
<button class="btn" id="monetag" ${!s.enabled||s.claimed||s.monetag_count>=s.monetag_target?"disabled":""}>▶ Watch Monetag ad</button>
${s.claimed?'<div class="requirement-done">✓ You have already claimed this campaign reward.</div>':`<button class="btn" id="claim" ${s.eligible?'':'disabled'}>Claim ${Number(s.reward).toLocaleString()} DOGS</button>`}
<p class="ad-note">The reward can be claimed once after both targets are completed. Do not close the app while a rewarded ad is running.</p>
</div></div></section>`;
for(const [id,provider] of [["adsgram","adsgram"],["monetag","monetag"]]) el.querySelector("#"+id)?.addEventListener("click",async()=>{await playEarnCampaignAd(provider,el.querySelector("#"+id));s=await api.earnCampaign.status();draw();});
el.querySelector("#claim")?.addEventListener("click",async()=>{const b=el.querySelector("#claim");b.disabled=true;try{const r=await api.earnCampaign.claim();notify(`Claimed ${Number(r.reward).toLocaleString()} DOGS!`);haptic("success");s=await api.earnCampaign.status();draw();}catch(e){notify(e.message||"Claim failed.");b.disabled=false;}});
};draw();}};
