import{api}from"./web-api.js";
import{notify,haptic}from"./web-telegram.js";
import{esc,fail}from"./web-utils.js";

export default{async render(el){
  const s=await api.admin.getSettings();
  el.innerHTML=`
  <div class="card">
    <b>Dogs Farm Economy</b>
    <label>Campaign price (DOGS per user)</label><input id="campprice" type="number" min="1" step="1" value="${s.campaign_dogs_per_user}"><label class="check"><input id="ipcheck" type="checkbox" ${s.ip_check_enabled?"checked":""}> Ban extra accounts on the same IP address</label><label>Daily check-in reward (DOGS)</label><input id="checkinreward" type="number" min="0" step="1" value="${s.daily_checkin_reward}">
    
    <label>Referral reward (DOGS)</label><input id="ref" type="number" value="${s.referral_reward}">
    <label class="check"><input id="withdrawals-enabled" type="checkbox" ${s.withdrawals_enabled!==false?"checked":""}> Withdrawals unlocked (untick to lock)</label>
    <p class="hint">Turn OFF to temporarily stop all new withdrawal requests. Existing pending withdrawals are not cancelled.</p>
    <label>Maximum withdrawals per day</label><input id="wdlimit" type="number" value="${s.withdrawals_per_day}">
    <label>Minimum withdrawal (DOGS)</label><input id="minwd" type="number" step="0.00000001" value="${s.min_withdraw}">
    <label>Maximum withdrawal (DOGS, 0 = no limit)</label><input id="maxwd" type="number" step="0.00000001" value="${s.max_withdraw}">
    <label>Withdrawal fee (DOGS)</label><input id="wdf" type="number" min="0" step="0.00000001" value="${s.withdrawal_fee}">
    <p class="hint">The withdrawal fee is an admin-only setting and is not shown to users.</p>
  </div>

  <div class="card">
    <b>Referral reward message</b>
    <p class="hint">This is the Telegram message sent to the referrer after a referral is successfully completed.</p>
    <textarea id="refmsg" rows="10" maxlength="3500">${esc(s.referral_reward_message||"")}</textarea>
    <p class="hint">
      Variables:
      <b>{{name}}</b>, <b>{{username}}</b>, <b>{{first_name}}</b>, <b>{{last_name}}</b>,
      <b>{{user_id}}</b>, <b>{{reward}}</b>, <b>{{referrals}}</b>, <b>{{level}}</b>,
      <b>{{date}}</b>, <b>{{milestone}}</b>.
      You can use single braces too, e.g. <b>{name}</b>.
    </p>
  </div>

  <div class="card">
    <b>Monetag Rewards</b>
    <p class="hint">Users receive the DOGS reward only after the Monetag rewarded ad Promise completes.</p>
    <p class="hint">Monetag is built into this version (Zone 11878092). The SDK URL is fixed in the app and is not editable here.</p>
    <label class="check"><input id="auto-ads" type="checkbox" ${s.automatic_ads_enabled!==false?"checked":""}> Enable automatic interstitial ads</label>
    <p class="hint">OFF stops automatic ads from appearing when users open Dogs Farm. Rewarded ads on the Watch Ads page remain available.</p>
    <label>DOGS reward per completed ad</label><input id="adreward" type="number" min="0" step="1" value="${s.ad_reward_gpx}">
    <label>Maximum ads per user per day</label><input id="admax" type="number" min="0" step="1" value="${s.max_ads_per_day}">
    <label>Ads required before withdrawal</label><input id="adreq" type="number" min="0" step="1" value="${s.required_ads_before_withdrawal}">
    <label>Tasks required before withdrawal</label><input id="taskreq" type="number" min="0" step="1" value="${s.required_tasks_before_withdrawal}">
    <label class="check"><input id="cooldown-enabled" type="checkbox" ${s.withdrawal_cooldown_enabled!==false?"checked":""}> Enable withdrawal cooldown</label>
    <label>Withdrawal cooldown duration (hours)</label><input id="cooldown" type="number" min="0" step="0.1" value="${s.withdrawal_cooldown_hours}">
    <p class="hint">When OFF, users can withdraw without waiting for the cooldown period. Daily withdrawal limits and other requirements still apply.</p>
  </div>

  <div class="card">
    <b>Earn More campaign (Adsgram + Monetag)</b>
    <p class="hint">Users must complete both rewarded-ad targets before they can claim the one-time DOGS reward. Enter the Adsgram Block ID after Adsgram approves your app.</p>
    <label class="check"><input id="earn-enabled" type="checkbox" ${s.earn_campaign_enabled!==false?"checked":""}> Enable Earn More campaign</label>
    <label>Adsgram Interstitial Block ID (starts with int-)</label><input id="adsgram-int" value="${esc(s.adsgram_interstitial_id||"")}" placeholder="int-12345"><label>Adsgram Reward Block ID</label><input id="adsgram-block" value="${esc(s.adsgram_block_id||"")}" placeholder="Paste Adsgram Block ID">
    <p class="hint">Adsgram setup: <a href="https://partner.adsgram.ai/registration" target="_blank" rel="noopener">Adsgram Publisher</a> · <a href="https://docs.adsgram.ai/publisher/get-block-id" target="_blank" rel="noopener">Block ID guide</a>. Create a Reward block and paste its Block ID above.</p>
    <label>Adsgram completed ads required</label><input id="earn-adsgram-target" type="number" min="1" step="1" value="${s.earn_adsgram_target||1250}">
    <label>Monetag completed ads required</label><input id="earn-monetag-target" type="number" min="1" step="1" value="${s.earn_monetag_target||1250}">
    <label>One-time campaign reward (DOGS)</label><input id="earn-reward" type="number" min="0" step="1" value="${s.earn_campaign_reward||2000000}">
    <label>Automatic popup frequency (page visits)</label><input id="popup-frequency" type="number" min="0" step="1" value="${s.popup_ad_frequency||5}">
    <label>Automatic popup delay (seconds)</label><input id="popup-delay" type="number" min="0" step="1" value="${s.popup_ad_delay||300}">
    <p class="hint">Set popup frequency to 0 to disable automatic popup ads. Popup ads should never interrupt a rewarded ad.</p>
  </div>

  <div class="card">
    <b>Referral milestones</b>
    <p class="hint">JSON format: [{"referrals":100,"reward":500},{"referrals":500,"reward":2500},{"referrals":1000,"reward":10000}]</p>
    <textarea id="milestones" rows="6">${esc(JSON.stringify(s.referral_milestones,null,2))}</textarea>
  </div>

  <div class="card">
    <b>Wallet & notifications</b>
    <label class="check"><input id="notify" type="checkbox" ${s.notifications_default?"checked":""}> Notifications enabled by default</label>
    <p class="hint">New referrals, successful withdrawals and incoming DOGS transfers are sent by the bot to the user's Telegram chat.</p>
  </div>

  <div class="card">
    <b>Withdrawal payout service</b>
    <p class="hint">Choose whether withdrawals must be approved manually or sent automatically through the payout API.</p>
    <label>Payout API address</label><input id="url" value="${esc(s.payout_api_url)}">
    <label>Payout API key</label><input id="key" type="password" placeholder="${s.has_api_key?"Saved ("+s.api_key_hint+")":"Paste API key"}">
    <p class="hint">Request body sent to your payout API: api_key, to_address, jetton_symbol (DOGS), amount and comment (Dogs Farm).</p>
    <label class="check"><input id="approval" type="checkbox" ${s.withdrawal_approval_required!==false?"checked":""}> Require admin approval before sending withdrawals</label>
    <p class="hint">ON: requests wait for an admin to approve. OFF: the app sends the DOGS payout request immediately and shows users a live receipt. Make sure your payout API is configured for native DOGS before switching this off.</p>
    <label class="check"><input id="pch" type="checkbox" ${s.payout_channel_enabled?"checked":""}> Post approved withdrawals to payout channel</label>
    <label>Payout channel (@username or numeric ID)</label><input id="pchannel" value="${esc(s.payout_channel||"")}" placeholder="@your_payout_channel">
  </div>

  <div class="card">
    <b>Campaigns</b>
    
    
    
    <p class="hint">Add the bot as an administrator in the broadcast channel. The channel must allow the bot to post messages.</p>
  </div>

  <div class="card">
    <b>Campaign / Support</b>
    <p class="hint">Shown on the user-facing "Create Campaign" page and used as the "Contact Support" link. Users are warned there not to DM this contact for anything other than campaign creation.</p>
    <label>Support Telegram link (https://t.me/...)</label><input id="supportlink" value="${esc(s.support_telegram_link||"")}" placeholder="https://t.me/gpxlivesupport">
  </div>

  <div class="card">
    <b>Bot start message</b>
    <p class="hint">Generate a ready-to-use Dogs Farm welcome message, or write and edit your own message manually. Supported variables: {firstname}, {fullname}, {username}, {userid}.</p>
    <div class="welcome-tools">
      <select id="welcomestyle" aria-label="Welcome message style">
        <option value="premium">Premium & energetic</option>
        <option value="friendly">Friendly & welcoming</option>
        <option value="short">Short & simple</option>
      </select>
      <button type="button" class="btn sm" id="generatewelcome">✨ Auto-generate message</button>
    </div>
    <textarea id="welcome" rows="7" placeholder="Write your own start message here...">${esc(s.welcome_text)}</textarea>
    <label>Welcome photo URL</label><input id="photo" value="${esc(s.welcome_photo_url||"")}">
    <label>Premium emoji IDs</label><input id="emojis" value="${esc(s.welcome_emoji_ids||"")}">
  </div>

  <button class="btn" id="save">Save all settings</button>`;

  const welcomeTemplates={
    premium:`👑 Welcome to Dogs Farm, {firstname}!\n\n🚀 Your earning journey starts here. Complete tasks, watch ads, invite friends and grow your DOGS rewards.\n\n🦴 Earn DOGS and withdraw your eligible rewards in DOGS.\n🎯 Explore campaigns and discover more ways to earn.\n\n👇 Tap Open Dogs Farm below to launch the app.`,
    friendly:`Hey {firstname}! 👋\n\nWelcome to Dogs Farm! We're glad you're here. 💜\n\n✨ Complete tasks, invite friends and explore rewards at your own pace.\n💰 Build your DOGS balance and withdraw eligible rewards in DOGS.\n\nTap Open Dogs Farm below and let's get started! 🚀`,
    short:`Welcome to Dogs Farm, {firstname}! 💜\n\nComplete tasks, invite friends and earn DOGS rewards. Withdraw eligible rewards in DOGS.\n\nTap Open Dogs Farm below to get started. 🚀`
  };
  el.querySelector("#generatewelcome").onclick=()=>{
    const style=el.querySelector("#welcomestyle").value;
    el.querySelector("#welcome").value=welcomeTemplates[style]||welcomeTemplates.premium;
    notify("Start message generated. You can still edit it manually.");
    haptic("success");
  };

  el.querySelector("#save").onclick=async()=>{
    const btn=el.querySelector("#save");
    btn.disabled=true;
    try{
      let ms;
      try{ms=JSON.parse(el.querySelector("#milestones").value)}
      catch(_){throw new Error("Referral milestones JSON is invalid.")}
      await api.admin.saveSettings({
        daily_checkin_reward:el.querySelector("#checkinreward").value,
        campaign_dogs_per_user:el.querySelector("#campprice").value,
        ip_check_enabled:el.querySelector("#ipcheck").checked,
        referral_reward:el.querySelector("#ref").value,
        referral_reward_message:el.querySelector("#refmsg").value,
        withdrawals_enabled:el.querySelector("#withdrawals-enabled").checked,
        withdrawals_per_day:el.querySelector("#wdlimit").value,
        min_withdraw:el.querySelector("#minwd").value,
        max_withdraw:el.querySelector("#maxwd").value,
        withdrawal_fee:el.querySelector("#wdf").value,
        automatic_ads_enabled:el.querySelector("#auto-ads").checked,
        earn_campaign_enabled:el.querySelector("#earn-enabled").checked,
        adsgram_block_id:el.querySelector("#adsgram-block").value,
        adsgram_interstitial_id:el.querySelector("#adsgram-int").value,
        earn_adsgram_target:el.querySelector("#earn-adsgram-target").value,
        earn_monetag_target:el.querySelector("#earn-monetag-target").value,
        earn_campaign_reward:el.querySelector("#earn-reward").value,
        popup_ad_frequency:el.querySelector("#popup-frequency").value,
        popup_ad_delay:el.querySelector("#popup-delay").value,
        ad_reward_gpx:el.querySelector("#adreward").value,
        max_ads_per_day:el.querySelector("#admax").value,
        required_ads_before_withdrawal:el.querySelector("#adreq").value,
        required_tasks_before_withdrawal:el.querySelector("#taskreq").value,
        withdrawal_cooldown_hours:el.querySelector("#cooldown").value,
        withdrawal_cooldown_enabled:el.querySelector("#cooldown-enabled").checked,
        referral_milestones:ms,
        notifications_default:el.querySelector("#notify").checked,
        withdrawal_approval_required:el.querySelector("#approval").checked,
        payout_api_url:el.querySelector("#url").value,
        payout_api_key:el.querySelector("#key").value,
        payout_channel_enabled:el.querySelector("#pch").checked,
        payout_channel:el.querySelector("#pchannel").value,
        welcome_text:el.querySelector("#welcome").value,
        welcome_photo_url:el.querySelector("#photo").value,
        welcome_emoji_ids:el.querySelector("#emojis").value,
        support_telegram_link:el.querySelector("#supportlink").value,
      });
      el.querySelector("#key").value="";
      notify("Settings saved.");
      haptic("success");
    }catch(e){fail(e)}
    btn.disabled=false;
  };
}};
