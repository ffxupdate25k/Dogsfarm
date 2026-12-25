import { api } from "./web-api.js";
import { notify, haptic, getUser } from "./web-telegram.js";
import { emitActivity } from "./web-live.js";

const MONETAG_ZONE_ID = "11878092";
const MONETAG_SDK_SRC = "https://libtl.com/sdk.js";

let sdkPromise = null;
let inAppStarted = false;
let busy = false;

function zoneId() {
  return MONETAG_ZONE_ID;
}

function showFn() {
  const fn = window["show_" + MONETAG_ZONE_ID];
  return typeof fn === "function" ? fn : null;
}

export async function loadMonetag() {
  if (showFn()) return true;

  if (!sdkPromise) {
    sdkPromise = new Promise((resolve) => {
      const existing = document.querySelector('script[data-gpx-monetag="1"]');
      if (existing) {
        if (showFn()) return resolve(true);
        existing.addEventListener("load", () => resolve(!!showFn()), { once: true });
        existing.addEventListener("error", () => resolve(false), { once: true });
        setTimeout(() => resolve(!!showFn()), 7000);
        return;
      }

      const script = document.createElement("script");
      script.src = MONETAG_SDK_SRC;
      script.async = true;
      script.dataset.gpxMonetag = "1";
      script.dataset.zone = MONETAG_ZONE_ID;
      script.dataset.sdk = "show_" + MONETAG_ZONE_ID;
      script.onload = () => resolve(!!showFn());
      script.onerror = () => resolve(false);
      document.head.appendChild(script);
      setTimeout(() => resolve(!!showFn()), 7000);
    });
  }

  return sdkPromise;
}

export async function watchAd(button) {
  if (busy) return false;
  busy = true;

  const old = button?.textContent;
  if (button) {
    button.disabled = true;
    button.textContent = "Loading ad…";
  }

  try {
    const status = await api.ads.status();

    if (status.max_ads_per_day > 0 && status.remaining <= 0) {
      notify("You have reached today's ad limit. Come back tomorrow.");
      return false;
    }

    const ready = await loadMonetag();
    const show = showFn();

    if (!ready || !show) {
      notify("Monetag is still loading. Please try again in a few seconds.");
      return false;
    }

    const session = await api.ads.start();
    if (button) button.textContent = "Showing ad…";

    // Rewarded Interstitial: reward is granted by our server only after
    // this Promise resolves successfully.
    await show();

    const reward = await api.ads.reward(session.nonce);
    haptic("success");
    notify(`Ad completed! +${Number(reward.reward).toLocaleString()} DOGS`);
    window.dispatchEvent(new CustomEvent("gpx:ad-reward", { detail: reward }));
    emitActivity({ type: "ad", reward: reward.reward });
    return true;
  } catch (e) {
    notify(e?.message || "The ad could not be completed. Please try again.");
    return false;
  } finally {
    busy = false;
    if (button) {
      button.disabled = false;
      button.textContent = old || "Watch Ad";
    }
  }
}

export async function startInAppInterstitial(options = {}) {
  if (inAppStarted || busy) return;
  const frequency = Math.max(0, Number(options.frequency ?? 5));
  const delay = Math.max(0, Number(options.delay ?? 300));
  if (!frequency) return;
  try {
    const visits = Number(localStorage.getItem("dogs_farm_ad_visits") || 0) + 1;
    localStorage.setItem("dogs_farm_ad_visits", String(visits));
    if (visits % frequency !== 0) return;
    const last = Number(localStorage.getItem("dogs_farm_last_popup") || 0);
    if (Date.now() - last < delay * 1000) return;
  } catch (_) { /* Storage may be unavailable; continue with session-only frequency. */ }
  inAppStarted = true;
  const ready = await loadMonetag();
  const show = showFn();
  if (!ready || !show || busy) return;
  try {
    await show({type:"inApp",inAppSettings:{frequency:1,capping:1,interval:delay,timeout:5,everyPage:false}});
    try { localStorage.setItem("dogs_farm_last_popup", String(Date.now())); } catch (_) {}
  } catch (_) { /* Automatic ads must never break the Mini App UI. */ }
}


// Earn More campaign rewarded ads. SDK completion is checked before the server
// session is consumed; server nonce prevents duplicate claims, but providers must
// be configured with their own server-side postback for stronger verification.
export async function playEarnCampaignAd(provider, button) {
  if (busy) return false;
  busy = true;
  const old = button?.textContent;
  if (button) { button.disabled = true; button.textContent = "Loading ad…"; }
  try {
    const session = await api.earnCampaign.start(provider);
    let completed = false;
    if (provider === "adsgram") {
      const block = await api.earnCampaign.status();
      if (!block.adsgram_block_id) throw new Error("Adsgram Block ID has not been added by the admin yet.");
      if (!window.Adsgram || typeof window.Adsgram.init !== "function") {
        await new Promise((resolve,reject)=>{
          let sc=document.querySelector('script[data-adsgram-sdk="1"]');
          if(sc){ if(window.Adsgram) return resolve(); sc.addEventListener('load',resolve,{once:true}); sc.addEventListener('error',reject,{once:true}); return; }
          sc=document.createElement('script'); sc.src='https://sad.adsgram.ai/js/sad.min.js'; sc.async=true; sc.dataset.adsgramSdk='1'; sc.onload=resolve; sc.onerror=()=>reject(new Error('Could not load Adsgram SDK.')); document.head.appendChild(sc);
        });
      }
      if (!window.Adsgram) throw new Error("Adsgram SDK is unavailable. Try again.");
      if(button) button.textContent="Showing Adsgram…";
      const controller=window.Adsgram.init({blockId:block.adsgram_block_id});
      const result=await controller.show();
      completed=!!(result && (result.done===true || result.status==='reward'));
    } else {
      const ready=await loadMonetag(), show=showFn();
      if(!ready||!show) throw new Error("Monetag is still loading. Try again.");
      if(button) button.textContent="Showing Monetag…";
      await show(); completed=true;
    }
    if(!completed) { notify("The ad was not completed, so no progress was added."); return false; }
    await api.earnCampaign.complete(provider,session.nonce);
    haptic("success"); notify("Ad completed! Your Earn More progress has been updated.");
    return true;
  } catch(e) { notify(e?.message || (e?.description ? "Adsgram: " + e.description : "Could not complete this ad.")); return false; }
  finally { busy=false; if(button){button.disabled=false;button.textContent=old||"Watch ad";} }
}

// Adsgram interstitial at natural breaks: no reward, at most once every 3 minutes.
let lastBreakAd = 0;
export async function showBreakAd() {
  if (busy || Date.now() - lastBreakAd < 180000) return;
  busy = true;
  try {
    const me = await api.getMe();
    const id = String(me.adsgram_interstitial_id || "");
    if (me.is_admin || me.automatic_ads_enabled === false || !id.startsWith("int-")) return;
    if (!window.Adsgram) await new Promise((resolve, reject) => {
      const sc = document.createElement("script");
      sc.src = "https://sad.adsgram.ai/js/sad.min.js";
      sc.onload = resolve; sc.onerror = reject;
      document.head.appendChild(sc);
    });
    lastBreakAd = Date.now();
    await window.Adsgram.init({ blockId: id }).show();
  } catch (_) { /* No ad or closed early: stay silent. */ }
  finally { busy = false; }
}
