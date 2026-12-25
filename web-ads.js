import { api } from "./web-api.js";
import { notify, haptic } from "./web-telegram.js";
import { emitActivity } from "./web-live.js";

const MONETAG_ZONE_ID = "11878092";
const MONETAG_SDK_SRC = "https://libtl.com/sdk.js";
const ADSGRAM_SDK_SRC = "https://sad.adsgram.ai/js/sad.min.js";

let monetagPromise = null;
let adsgramPromise = null;
let inAppStarted = false;
let busy = false;

function showFn() {
  const fn = window["show_" + MONETAG_ZONE_ID];
  return typeof fn === "function" ? fn : null;
}

export async function loadMonetag() {
  if (showFn()) return true;
  if (!monetagPromise) {
    monetagPromise = new Promise((resolve) => {
      let settled = false;
      const finish = (ok) => { if (!settled) { settled = true; resolve(!!ok); } };
      let script = document.querySelector('script[data-gpx-monetag="1"]');
      if (script) {
        if (showFn()) return finish(true);
        script.addEventListener("load", () => finish(!!showFn()), { once: true });
        script.addEventListener("error", () => finish(false), { once: true });
      } else {
        script = document.createElement("script");
        script.src = MONETAG_SDK_SRC;
        script.async = true;
        script.dataset.gpxMonetag = "1";
        script.dataset.zone = MONETAG_ZONE_ID;
        script.dataset.sdk = "show_" + MONETAG_ZONE_ID;
        script.onload = () => finish(!!showFn());
        script.onerror = () => finish(false);
        document.head.appendChild(script);
      }
      setTimeout(() => finish(!!showFn()), 10000);
    }).then(ok => { if (!ok) monetagPromise = null; return ok; });
  }
  return monetagPromise;
}

export async function loadAdsgram() {
  if (window.Adsgram && typeof window.Adsgram.init === "function") return true;
  if (!adsgramPromise) {
    adsgramPromise = new Promise((resolve) => {
      let settled = false;
      const finish = (ok) => { if (!settled) { settled = true; resolve(!!ok); } };
      let script = document.querySelector('script[data-adsgram-sdk="1"]');
      if (script) {
        if (window.Adsgram) return finish(true);
        script.addEventListener("load", () => finish(!!window.Adsgram), { once: true });
        script.addEventListener("error", () => finish(false), { once: true });
      } else {
        script = document.createElement("script");
        script.src = ADSGRAM_SDK_SRC;
        script.async = true;
        script.dataset.adsgramSdk = "1";
        script.onload = () => finish(!!window.Adsgram);
        script.onerror = () => finish(false);
        document.head.appendChild(script);
      }
      setTimeout(() => finish(!!window.Adsgram), 10000);
    }).then(ok => { if (!ok) adsgramPromise = null; return ok; });
  }
  return adsgramPromise;
}

function adsgramCompleted(result) {
  // Adsgram resolves with { done: true } only after a rewarded view.
  return !!(result && (result.done === true || result.status === "reward"));
}

async function showAdsgram(blockId, options = {}) {
  const id = String(blockId || "").trim();
  if (!/^int-\\d+$/.test(id) && !/^\\d+$/.test(id)) {
    throw new Error("Invalid Adsgram Block ID. Reward IDs must contain digits only; Interstitial IDs must start with int-.");
  }
  if (!(await loadAdsgram())) throw new Error("Could not load Adsgram. Check your connection and try again.");
  const controller = window.Adsgram.init({ blockId: id, debug: false });
  if (!controller || typeof controller.show !== "function") throw new Error("Adsgram could not initialize this block. Check the Block ID.");

  // Adsgram normally displays its own alert for empty inventory. Subscribe to
  // its documented events so we can present a calm in-app message instead.
  let notFound = false;
  const onBannerNotFound = () => {
    notFound = true;
    notify("Ads are temporarily unavailable from Adsgram. Please try again later or use Monetag.");
  };
  const onError = () => {
    notify("Adsgram couldn't load an ad. Please try again shortly.");
  };
  try {
    controller.addEventListener?.("onBannerNotFound", onBannerNotFound);
    controller.addEventListener?.("onError", onError);
    const result = await controller.show();
    if (options.requireReward && !(result && result.done === true)) {
      throw new Error("Adsgram did not confirm a completed rewarded ad.");
    }
    return result;
  } catch (error) {
    if (!notFound && !options.silent) {
      const description = String(error?.description || error?.message || "");
      if (/banner.?not.?found|no ads|no banner/i.test(description)) {
        notify("No Adsgram ads are available right now. Please try again later or use Monetag.");
      } else if (description) {
        notify("Adsgram couldn't show an ad: " + description.slice(0, 180));
      }
    }
    throw error;
  } finally {
    try { controller.removeEventListener?.("onBannerNotFound", onBannerNotFound); } catch (_) {}
    try { controller.removeEventListener?.("onError", onError); } catch (_) {}
  }
}

export async function watchAd(button) {
  if (busy) return false;
  busy = true;
  const old = button?.textContent;
  if (button) { button.disabled = true; button.textContent = "Loading ad…"; }
  try {
    const status = await api.ads.status();
    if (status.max_ads_per_day > 0 && status.remaining <= 0) {
      notify("You have reached today's ad limit. Come back tomorrow.");
      return false;
    }
    if (!(await loadMonetag()) || !showFn()) throw new Error("Monetag is unavailable right now. Please try again.");
    const session = await api.ads.start();
    if (button) button.textContent = "Showing ad…";
    await showFn()();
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
    if (button) { button.disabled = false; button.textContent = old || "Watch Ad"; }
  }
}

// The automatic popup uses the configured Adsgram interstitial block first.
// Monetag remains a fallback for installations without an Adsgram interstitial.
export async function startInAppInterstitial(options = {}) {
  if (inAppStarted || busy) return;
  const frequency = Math.max(0, Number(options.frequency ?? 5));
  const delay = Math.max(0, Number(options.delay ?? 300));
  if (!frequency) return;
  let visits = 0, last = 0;
  try {
    visits = Number(localStorage.getItem("dogs_farm_ad_visits") || 0) + 1;
    localStorage.setItem("dogs_farm_ad_visits", String(visits));
    last = Number(localStorage.getItem("dogs_farm_last_popup") || 0);
  } catch (_) { visits = 1; }
  if (visits % frequency !== 0 || Date.now() - last < delay * 1000) return;

  inAppStarted = true;
  busy = true;
  try {
    const me = await api.getMe();
    if (me.is_admin || me.automatic_ads_enabled === false) return;
    const id = String(me.adsgram_interstitial_id || "").trim();
    if (id.startsWith("int-")) {
      await showAdsgram(id);
    } else if (await loadMonetag()) {
      const show = showFn();
      if (show) await show({ type: "inApp", inAppSettings: { frequency: 1, capping: 1, interval: delay, timeout: 5, everyPage: false } });
    }
    try { localStorage.setItem("dogs_farm_last_popup", String(Date.now())); } catch (_) {}
  } catch (_) {
    // Popup failures must never block the Mini App.
  } finally { busy = false; }
}

// Optional rewarded break ad after a user action. No reward is issued here.
let lastBreakAd = 0;
export async function showBreakAd() {
  if (busy || Date.now() - lastBreakAd < 180000) return;
  busy = true;
  try {
    const me = await api.getMe();
    const id = String(me.adsgram_interstitial_id || "").trim();
    if (me.is_admin || me.automatic_ads_enabled === false || !id.startsWith("int-")) return;
    lastBreakAd = Date.now();
    await showAdsgram(id);
  } catch (_) {
    // A failed/closed interstitial must not interrupt the user's action.
  } finally { busy = false; }
}

// Earn More: count progress only when Adsgram confirms a completed rewarded view.
export async function playEarnCampaignAd(provider, button) {
  if (busy) return false;
  busy = true;
  const old = button?.textContent;
  if (button) { button.disabled = true; button.textContent = "Loading ad…"; }
  try {
    const config = provider === "adsgram" ? await api.earnCampaign.status() : null;
    if (provider === "adsgram") {
      if (!config?.adsgram_block_id) throw new Error("Adsgram Reward Block ID has not been added by the admin yet.");
      if (!/^\\d+$/.test(String(config.adsgram_block_id).trim())) throw new Error("Invalid Adsgram Reward Block ID. It must contain digits only. Do not use an int- Interstitial ID here.");
      if (button) button.textContent = "Opening Adsgram…";
      // Load and validate the SDK before creating a server session.
      if (!(await loadAdsgram())) throw new Error("Could not load Adsgram. Check your connection and try again.");
    } else if (provider === "monetag") {
      if (!(await loadMonetag()) || !showFn()) throw new Error("Monetag is unavailable right now. Please try again.");
    } else {
      throw new Error("Unknown ad network.");
    }

    const session = await api.earnCampaign.start(provider);
    if (button) button.textContent = provider === "adsgram" ? "Showing Adsgram…" : "Showing Monetag…";
    let completed = false;
    if (provider === "adsgram") {
      const rewardBlockId = String(config.adsgram_block_id).trim();
      if (!/^\\d+$/.test(rewardBlockId)) {
        throw new Error("The Adsgram Reward Block ID is invalid. Use the digits-only ID from a Reward ad block, not an int- Interstitial ID.");
      }
      const result = await showAdsgram(rewardBlockId, { requireReward: true });
      completed = adsgramCompleted(result);
    } else {
      await showFn()();
      completed = true;
    }
    if (!completed) {
      notify("The ad was closed or not completed. No progress was added.");
      return false;
    }
    await api.earnCampaign.complete(provider, session.nonce);
    haptic("success");
    notify("Ad completed! Your Earn More progress has been updated.");
    return true;
  } catch (e) {
    notify(e?.message || "Could not complete this ad. Please try again.");
    return false;
  } finally {
    busy = false;
    if (button) { button.disabled = false; button.textContent = old || "Watch ad"; }
  }
}
