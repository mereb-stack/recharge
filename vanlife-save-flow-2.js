/*! ============================================================================
 *  VanLife — Cancellation Save Flow (Recharge Affinity custom extension)
 *  ----------------------------------------------------------------------------
 *  A 4-step save flow (Multiplier → Winners → Impact → Perks) shown in a
 *  style-isolated overlay on the Affinity cancellation (deflection) page.
 *
 *  HOW IT PLUGS IN  (Web Component / custom-extension slot)
 *    - Host this file at an HTTPS URL (Shopify Files or a CDN) and register it
 *      in the Affinity page builder: Cancellation Prevention page → Add a
 *      section → Custom extensions → tag name `vanlife-save-flow`.
 *    - The deflection page only appears AFTER the customer clicks Cancel, so
 *      this extension renders its overlay as soon as it is MOUNTED — no global
 *      click interception is needed. (customElements.define at the bottom.)
 *
 *  DATA
 *    - On mount it fetches member data from CONFIG.endpointUrl (same origin as
 *      vanlife.us → no CORS), shows the flow immediately on safe defaults, and
 *      re-renders in place when the data arrives.
 *
 *  STATUS (Dec 14) — ready to host + test on the V9 Duplicate DRAFT flow.
 *    Visuals locked: desktop modal, back button, spread layout, Flow A, real
 *    winners, real photos, perks banner video.
 *    >>> REMAINING TODO[alejo] BEFORE GOING LIVE <<<
 *      a. executeCancellation(): complete the real cancel via the Recharge
 *         storefront SDK (section 7). The page's native "Continue to cancel"
 *         link was removed, so THIS is now the only cancel path — it MUST work
 *         before this goes live (see COMPLIANCE).
 *      b. Subscription context: confirm how the slot passes the subscription to
 *         the element (attribute / refresh()); wired best-effort in section 8.
 *      c. first_name on the endpoint response (impact screen greets by name).
 *      d. Confirm CONFIG.accountReturnUrl (where "Keep my subscription" sends
 *         the customer, since the native "Continue to account" link was removed).
 *
 *  COMPLIANCE
 *    Automatic Renewal Law ("click to cancel") requires cancelling to be at
 *    least as easy as subscribing. "Continue with cancellation" is present on
 *    every screen and always one click away — do not gate or hide it, and do
 *    not ship until executeCancellation() actually completes the cancel.
 * ==========================================================================*/
(function () {
  "use strict";

  /* ======================================================================
   * 1. CONFIG — the only block you normally touch
   * ==================================================================== */
  var CONFIG = {
    // Member-data endpoint. Same origin as the portal (vanlife.us) → no CORS.
    // Set to null to run on MOCK data for local dev.
    endpointUrl: "https://vanlife.us/apps/loyalty/save-flow",

    // Where "Keep my subscription" / close sends the customer (the native
    // "Continue to account" link was removed). TODO[alejo]: confirm this path.
    accountReturnUrl: "/tools/recurring/portal",

    // Color treatment per screen. Locked to Flow A.
    flow: "A",

    // Real media. Paste hosted HTTPS URLs (e.g. Shopify Files). Leave "" to keep the placeholder art.
    photos: {
      impact: "https://cdn.shopify.com/s/files/1/0907/5287/6824/files/Trees-In-The-Forest.png?v=1779632119",  // screen 3 hero
      perks: "",             // screen 4 banner image (leave "" when using perksVideo)
      perksVideo: "https://cdn.shopify.com/videos/c/vp/16ae436c374c4a4cb78bd435bee89aa8/16ae436c374c4a4cb78bd435bee89aa8.SD-480p-1.5Mbps-91265010.mp4",  // screen 4 banner video (autoplay/muted/loop)
      winners: [
        "https://cdn.shopify.com/s/files/1/0907/5287/6824/files/Cristina_E._1.webp?v=1782746819",
        "https://cdn.shopify.com/s/files/1/0907/5287/6824/files/Cayla.png?v=1786557852",
        "https://cdn.shopify.com/s/files/1/0907/5287/6824/files/Ben_S_-_polaroid_0.98.png?v=1787879896"
      ]  // screen 2 avatars, same order as CONTENT.winners
    },

    // Fire analytics on each step so we can measure save-rate per screen.
    track: function (event, data) {
      // TODO[alejo]: forward to GA4 / Shogun / internal. Left as a no-op console log.
      try { (window.dataLayer = window.dataLayer || []).push({ event: "vlsf_" + event, vlsf: data || {} }); } catch (e) {}
      if (CONFIG.debug) console.log("[VLSF]", event, data || "");
    },

    debug: false
  };

  var FLOWS = {
    A: ["t-ink", "t-forest", "t-ink", "t-forest"] // pages 2 & 4 forest (locked — only treatment)
  };

  /* ======================================================================
   * 2. CONTENT — store-wide values (not per member). Can later come from the
   *    endpoint too; kept here so the flow runs with nothing wired up.
   * ==================================================================== */
  var CONTENT = {
    // Reward schedule shown on screen 1. 3× is the cap (max at month 3).
    multiplierSchedule: [
      { label: "Month 1", value: "1.5×" },
      { label: "Month 2", value: "2.1×" },
      { label: "Month 3", value: "3×" }
    ],

    winnersStat: "$2.4M+",
    winners: [
      { name: "Cristina E.", loc: "New Jersey", prize: "Grand Prize Van" },
      { name: "Cayla B.", loc: "Florida", prize: "$25,000 cash" },
      { name: "Ben S.", loc: "Colorado", prize: "Overland rig" }
    ],
    nextDrawDays: 6,

    communityTrees: "2.1M",
    charitiesRaised: "$5.2M",
    charities: [
      { name: "Gabby Petito Foundation", svg: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M12 2 4 5v6c0 5 3.4 8.4 8 10.8C16.6 19.4 20 16 20 11V5Z" fill="#a78bfa"/><path d="M12 15.6 8.9 12.5a1.9 1.9 0 1 1 2.7-2.7l.4.4.4-.4a1.9 1.9 0 1 1 2.7 2.7Z" fill="#fff"/></svg>' },
      { name: "National Breast Cancer Foundation", svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#f48fb1" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.3 21 14 10.4M14.7 21 10 10.4M12 11c2-2.3 2.9-4.1 2.9-5.6a2.9 2.9 0 0 0-5.8 0C9.1 6.9 10 8.7 12 11Z"/></svg>' },
      { name: "Toys for Tots", svg: '<svg viewBox="0 0 24 24" width="18" height="18"><circle cx="7.5" cy="7" r="2.3" fill="#cf9b5a"/><circle cx="16.5" cy="7" r="2.3" fill="#cf9b5a"/><circle cx="12" cy="10.5" r="4.7" fill="#cf9b5a"/><circle cx="12" cy="17.6" r="4.3" fill="#cf9b5a"/><circle cx="10.2" cy="10" r=".8" fill="#3a2a1b"/><circle cx="13.8" cy="10" r=".8" fill="#3a2a1b"/><ellipse cx="12" cy="11.9" rx="1.1" ry=".8" fill="#3a2a1b"/></svg>' }
    ],

    perks: [
      { title: "Weekly $1,000 giveaway", desc: "A member wins $1,000 every single week.", svg: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="2.5" y="6.5" width="19" height="11" rx="2" stroke="#FFDD00" stroke-width="1.8"/><circle cx="12" cy="12" r="2.3" stroke="#FFDD00" stroke-width="1.8"/><path d="M5.5 9.7v4.6M18.5 9.7v4.6" stroke="#FFDD00" stroke-width="1.8" stroke-linecap="round"/></svg>' },
      { title: "VIP-only giveaways", desc: "Surprise members-only prizes and trips.", svg: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M20 8h-2.1a3 3 0 0 0-5-3.3A3 3 0 0 0 8.1 8H6a2 2 0 0 0-2 2v2h7V8.8c0-.3 0-.5.1-.8H11a1 1 0 1 1 1-1v1h.9c.1.3.1.5.1.8V12h7v-2a2 2 0 0 0-2-2Zm-9-1a1 1 0 1 1-1 1 1 1 0 0 1 1-1Zm4 1a1 1 0 1 1 1-1 1 1 0 0 1-1 1ZM4 14v5a2 2 0 0 0 2 2h5v-7Zm9 7h5a2 2 0 0 0 2-2v-5h-7Z" fill="#FFDD00"/></svg>' },
      { title: "A tree planted monthly", desc: "We plant a tree in your name every month.", svg: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M12 2 6.5 10 H9 L5 16 H11 V20 H13 V16 H19 L15 10 H17.5 Z" fill="#FFDD00"/></svg>' },
      { title: "Up to 15% off", desc: "Member pricing across the whole store.", svg: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M20.6 11.6 12.4 3.4A2 2 0 0 0 11 3H4a1 1 0 0 0-1 1v7a2 2 0 0 0 .6 1.4l8.2 8.2a2 2 0 0 0 2.8 0l6-6a2 2 0 0 0 0-2.8ZM7.5 9A1.5 1.5 0 1 1 9 7.5 1.5 1.5 0 0 1 7.5 9Z" fill="#FFDD00"/></svg>' }
    ]
  };

  /* ======================================================================
   * 3. MEMBER — per-member data. Populated by the endpoint; MOCK until then.
   *    Shape documented in the integration spec.
   * ==================================================================== */
  var MOCK_MEMBER = {
    firstName: "there",
    currentMonth: 2,     // 1-based position in the reward schedule (from tenure_months)
    maxed: false,        // true at the 3× cap (next_month_entries <= monthly_entries)
    treesPlanted: 136,   // from trees_planted (nullable → keep this estimate)
    entryCount: 240,     // from monthly_entries
    tier: "Explorer",    // from tier
    nextDrawDays: null   // from active_giveaway.days_left; null → use CONTENT default
  };
  var MEMBER = null;              // filled by initMemberData()
  var subscriptionIds = [];       // captured from the slot context (section 8)

  // Map Alejo's endpoint payload → the fields the screens read.
  // Payload: monthly_entries, base_entries, multiplier, next_month_entries,
  // trees_planted (nullable), active_giveaway{ title,url,image_url,closes_at,
  // closes_label,days_left,hours_left,entries }, tier, tenure_months,
  // has_membership, open_giveaways, first_name, error.
  function mapMember(raw) {
    var m = clone(MOCK_MEMBER);
    if (!raw || raw.error) { m._error = (raw && raw.error) || true; return m; } // run on safe defaults
    if (raw.first_name) m.firstName = raw.first_name;
    if (typeof raw.tenure_months === "number") {
      m.currentMonth = Math.max(1, Math.min(raw.tenure_months, CONTENT.multiplierSchedule.length));
    }
    // Alejo's rule: only show the "grows every month" framing when they can still grow.
    if (typeof raw.next_month_entries === "number" && typeof raw.monthly_entries === "number") {
      m.maxed = raw.next_month_entries <= raw.monthly_entries;
    } else {
      m.maxed = m.currentMonth >= CONTENT.multiplierSchedule.length;
    }
    if (raw.trees_planted != null) m.treesPlanted = raw.trees_planted; // null → keep estimate
    if (raw.monthly_entries != null) m.entryCount = raw.monthly_entries;
    if (raw.tier) m.tier = raw.tier;
    if (raw.active_giveaway && typeof raw.active_giveaway.days_left === "number") {
      m.nextDrawDays = raw.active_giveaway.days_left;
    }
    return m;
  }

  function initMemberData() {
    if (!CONFIG.endpointUrl) { MEMBER = clone(MOCK_MEMBER); return; }
    fetch(CONFIG.endpointUrl, { credentials: "include" })
      .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
      .then(function (data) { MEMBER = mapMember(data); if (host) renderStep(); }) // re-render with real data
      .catch(function (err) {
        CONFIG.track("member_fetch_failed", { err: String(err) });
        MEMBER = mapMember(null); // graceful fallback — flow still works on defaults
        if (host) renderStep();
      });
  }

  /* ======================================================================
   * 4. STYLES — scoped inside a Shadow DOM so nothing touches the store's CSS
   *    (and the store's CSS can't touch the flow). Honors "never global styles".
   * ==================================================================== */
  var CSS = `
  :host{all:initial}
  *{box-sizing:border-box;margin:0;font-family:"Work Sans",-apple-system,BlinkMacSystemFont,sans-serif}
  .t-ink{--bg:radial-gradient(130% 60% at 50% -4%,#243029,#17201b 42%,#0e1411);--fg:#eef3ee;--fg-strong:#fff;--muted:#c3cabf;--soft:#7fa389;--chip-bg:rgba(255,221,0,.12);--chip-border:rgba(255,221,0,.42);--chip-fg:#ffe873;--card-bg:rgba(255,255,255,.05);--card-border:rgba(255,255,255,.12);--card-num:#FFDD00;--card-label:#9fb0a4;--icon-bg:rgba(255,221,0,.13);--icon-border:rgba(255,221,0,.3);--cta-bg:#FFDD00;--cta-fg:#131714;--cta-glow:rgba(255,221,0,.38);--ring:#4E6766;--divider:rgba(255,255,255,.08)}
  .t-forest{--bg:radial-gradient(125% 65% at 50% -5%,#5e7a76,#45605d 44%,#30484a);--fg:#eef3ee;--fg-strong:#fff;--muted:#d4e0d8;--soft:#bfe0cb;--chip-bg:rgba(255,221,0,.14);--chip-border:rgba(255,221,0,.44);--chip-fg:#ffe873;--card-bg:rgba(255,255,255,.08);--card-border:rgba(255,255,255,.16);--card-num:#FFDD00;--card-label:#c3d6c9;--icon-bg:rgba(255,221,0,.16);--icon-border:rgba(255,221,0,.34);--cta-bg:#FFDD00;--cta-fg:#131714;--cta-glow:rgba(255,221,0,.38);--ring:#9ec3ac;--divider:rgba(255,255,255,.12)}

  .ov{position:fixed;inset:0;z-index:2147483000;background:var(--bg);color:var(--fg);overflow-y:auto;-webkit-overflow-scrolling:touch;display:flex;flex-direction:column;align-items:center;animation:vfade .25s ease}
  @keyframes vfade{from{opacity:0}to{opacity:1}}
  .x{position:fixed;top:14px;right:14px;z-index:5;width:34px;height:34px;border-radius:50%;border:none;background:rgba(127,127,127,.18);color:var(--fg);font-size:20px;line-height:1;cursor:pointer}
  .bk{position:fixed;top:14px;left:14px;z-index:5;width:34px;height:34px;border-radius:50%;border:none;background:rgba(127,127,127,.18);color:var(--fg);font-size:23px;line-height:1;cursor:pointer;padding:0}
  .prog{display:flex;gap:7px;justify-content:center;padding:18px 0 0}
  .prog i{width:7px;height:7px;border-radius:50%;background:var(--fg);opacity:.28;transition:opacity .2s,transform .2s}
  .prog i.on{opacity:1;transform:scale(1.25)}
  .stage{width:100%;flex:1 1 auto;display:flex;flex-direction:column;animation:vslide .32s cubic-bezier(.2,.7,.2,1)}
  @keyframes vslide{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}

  .screen{width:100%;max-width:432px;margin:0 auto;flex:1 1 auto;display:flex;flex-direction:column;padding:30px 26px 34px}
  .vlsf-inner{width:100%;flex:1 1 auto;margin:0;display:flex;flex-direction:column}
  .brand{font-family:"Rubik";font-weight:700;font-size:18px;color:var(--fg-strong);text-align:center}
  .eyebrow{font-size:12px;letter-spacing:.2em;text-transform:uppercase;font-weight:700;color:var(--soft);text-align:center}
  .headline{font-family:"Rubik";font-weight:700;font-size:25px;line-height:1.15;color:var(--fg-strong)}
  .seclabel{font-size:11px;letter-spacing:.16em;text-transform:uppercase;font-weight:700;color:var(--soft)}
  .cta-wrap{width:100%;margin-top:auto;padding-top:26px}
  .cta{display:block;background:var(--cta-bg);color:var(--cta-fg);font-family:"Rubik";font-weight:700;font-size:17px;padding:16px;border-radius:999px;text-decoration:none;text-align:center;border:none;width:100%;cursor:pointer;box-shadow:0 14px 34px var(--cta-glow)}
  .skip{display:block;background:none;border:none;width:100%;color:var(--muted);font-size:14px;margin-top:12px;text-decoration:underline;text-align:center;cursor:pointer}
  svg.cover{width:100%;height:100%;display:block}
  .photo-tag{position:absolute;top:8px;left:8px;z-index:3;background:rgba(19,23,20,.6);color:#d7e0d8;font-size:9px;font-weight:700;letter-spacing:.05em;padding:3px 8px;border-radius:999px;text-transform:uppercase}

  .pm{align-items:center;text-align:center}
  .mpanel{width:100%;background:#1a221d;border:1px solid rgba(255,255,255,.1);border-radius:20px;padding:16px 14px}
  .t-forest .mpanel{background:rgba(18,26,22,.55)}
  .ptitle{font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#9fb0a4;margin-bottom:12px}
  .months{display:flex;gap:10px;width:100%}
  .mcard{flex:1;border-radius:16px;padding:14px 6px 12px;text-align:center;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12)}
  .mcard .ml{font-size:11px;font-weight:700;letter-spacing:.04em;color:#9fb0a4;text-transform:uppercase}
  .mcard .mv{font-family:"Rubik";font-weight:900;font-size:30px;line-height:1;color:#FFDD00;margin-top:8px}
  .mcard .ms{font-size:10px;margin-top:7px;color:#8a9a90;font-weight:700;text-transform:uppercase;letter-spacing:.04em;min-height:12px}
  .mcard.done{opacity:.78}.mcard.done .mv{color:#cfe0d2}.mcard.done .ms{color:#8fd19e}
  .mcard.current{border-color:#FFDD00;background:rgba(255,221,0,.1);box-shadow:0 0 0 2px rgba(255,221,0,.28),0 10px 26px rgba(255,221,0,.18)}
  .mcard.current .ms{color:#ffe873}
  .mcard.locked .mv{color:#7f8f85}.mcard.locked .ms{color:#7f8f85}
  .lossbox{background:rgba(255,120,80,.1);border:1px solid rgba(255,140,100,.3);border-radius:14px;padding:12px 15px}
  .loss{font-size:14.5px;line-height:1.5;color:#ffd9c2}.loss b{color:#fff}

  .p2{align-items:center;text-align:center}
  .stat{font-family:"Rubik";font-weight:900;font-size:66px;line-height:1;color:var(--card-num);text-shadow:0 8px 40px rgba(255,221,0,.32)}
  .cap{font-size:14px;line-height:1.5;color:var(--muted)}.cap b{color:var(--fg-strong)}
  .chipU{display:inline-block;background:var(--chip-bg);border:1px solid var(--chip-border);color:var(--chip-fg);font-weight:700;font-size:13px;padding:8px 14px;border-radius:999px}
  .wlist{width:100%;display:flex;flex-direction:column}
  .wrow{display:flex;align-items:center;gap:14px;padding:15px 0;border-bottom:1px solid var(--divider);text-align:left}
  .wav{width:52px;height:52px;border-radius:50%;flex:0 0 auto;position:relative;overflow:hidden;background:radial-gradient(120% 120% at 50% 18%,#38493f,#212d27 60%,#17201b);box-shadow:0 0 0 2px var(--ring)}
  .wav .h{position:absolute;top:19%;left:50%;transform:translateX(-50%);width:30%;padding-bottom:30%;border-radius:50%;background:rgba(170,186,176,.55)}
  .wav .s{position:absolute;bottom:-6%;left:50%;transform:translateX(-50%);width:72%;height:46%;border-radius:50% 50% 0 0;background:rgba(170,186,176,.55)}
  .wn{font-family:"Rubik";font-weight:700;font-size:17px;color:var(--fg-strong)}
  .wp{font-size:13px;color:#9fb0a4;margin-top:2px}
  .wtag{margin-left:auto;flex:0 0 auto;background:var(--chip-bg);border:1px solid var(--chip-border);color:var(--chip-fg);font-size:11px;font-weight:700;padding:6px 11px;border-radius:999px;text-transform:uppercase;letter-spacing:.03em}

  .p3{align-items:center;text-align:center}
  .phero{position:relative;width:100%;height:132px;border-radius:16px;overflow:hidden}
  .phero .scrim{position:absolute;inset:0;background:linear-gradient(transparent 36%,rgba(10,14,11,.9))}
  .phero .ovl{position:absolute;left:12px;right:12px;bottom:10px;text-align:center}
  .bignum{font-family:"Rubik";font-weight:900;font-size:50px;line-height:1;color:#FFDD00;text-shadow:0 6px 24px rgba(255,221,0,.32)}
  .numlab{font-size:12.5px;color:#dbe4dc}.numlab b{color:#fff}
  .tiles{display:flex;gap:10px;width:100%}
  .tile{flex:1;background:var(--card-bg);border:1px solid var(--card-border);border-radius:14px;padding:12px 8px}
  .tile .n{font-family:"Rubik";font-weight:900;font-size:23px;color:var(--card-num);line-height:1}
  .tile .l{font-size:10.5px;color:var(--card-label);margin-top:5px;line-height:1.3}
  .clist{width:100%;display:flex;flex-direction:column}
  .crow2{display:flex;align-items:center;gap:11px;padding:9px 0;border-bottom:1px solid var(--divider);text-align:left}
  .clogo{width:34px;height:34px;border-radius:9px;flex:0 0 auto;background:var(--card-bg);border:1px solid var(--card-border);display:flex;align-items:center;justify-content:center}
  .cname{font-size:13.5px;color:var(--fg);font-weight:600}

  .p4{text-align:left}
  .pbanner{position:relative;width:100%;height:122px;border-radius:16px;overflow:hidden}
  .ic{width:42px;height:42px;border-radius:12px;display:flex;align-items:center;justify-content:center;flex:0 0 auto;background:var(--icon-bg);border:1px solid var(--icon-border)}
  .rtt{font-family:"Rubik";font-weight:700;font-size:15.5px;color:var(--fg-strong)}
  .rtd{font-size:13px;color:var(--muted);margin-top:3px;line-height:1.4}
  .row{display:flex;gap:13px;align-items:flex-start;padding:14px 0;border-bottom:1px solid var(--divider)}
  img.cover{width:100%;height:100%;display:block;object-fit:cover}
  video.cover{width:100%;height:100%;display:block;object-fit:cover}
  .wav img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
  /* Desktop: show as a centered pop-up modal instead of full-screen */
  @media (min-width:640px){
    :host{position:fixed;inset:0;z-index:2147483000;display:block;background:rgba(8,12,10,.72)}
    .ov{inset:auto;left:50%;top:50%;transform:translate(-50%,-50%);width:min(468px,94vw);height:min(86vh,788px);border-radius:24px;box-shadow:0 30px 90px rgba(0,0,0,.55);overflow-y:auto}
    .x,.bk{position:absolute}
  }
  `;

  /* ======================================================================
   * 5. SCREEN TEMPLATES — each returns the inner HTML of a .screen
   * ==================================================================== */
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]; }); }
  function photoLayer(url, fallbackSvg) { return url ? '<img class="cover" src="' + esc(url) + '" alt="" loading="lazy">' : fallbackSvg; }
  function mediaLayer(videoUrl, imageUrl, fallbackSvg) { return videoUrl ? '<video class="cover" src="' + esc(videoUrl) + '" autoplay muted loop playsinline></video>' : photoLayer(imageUrl, fallbackSvg); }

  function screenMultiplier() {
    var cur = Math.max(1, Math.min(MEMBER.currentMonth, CONTENT.multiplierSchedule.length));
    var curValue = CONTENT.multiplierSchedule[cur - 1].value;
    // Honor Alejo's rule: only use the "grows every month" framing when they can still grow.
    var headline = MEMBER.maxed
      ? ("You’re at your max<br>" + curValue + " multiplier")
      : "Your multiplier grows<br>every month";
    var cards = CONTENT.multiplierSchedule.map(function (m, i) {
      var pos = i + 1, cls, note;
      if (pos < cur) { cls = "done"; note = "Unlocked"; }
      else if (pos === cur) { cls = "current"; note = "You’re here"; }
      else { cls = "locked"; note = (pos === CONTENT.multiplierSchedule.length) ? "Locked" : ""; }
      return '<div class="mcard ' + cls + '"><div class="ml">' + esc(m.label) + '</div><div class="mv">' + m.value + '</div><div class="ms">' + note + '</div></div>';
    }).join("");
    return '' +
      '<div class="brand">VanLife</div>' +
      '<div class="headline" style="margin-top:22px;text-align:center">' + headline + '</div>' +
      '<div class="mpanel" style="margin-top:22px"><div class="ptitle">Stay a member, keep multiplying</div><div class="months">' + cards + '</div></div>' +
      '<div class="lossbox" style="margin-top:20px"><div class="loss">Cancel now and the whole thing resets to <b>1×</b>.</div></div>' +
      ctaBlock("Keep my " + curValue + " multiplier");
  }

  function screenWinners() {
    var rows = CONTENT.winners.map(function (w, i) {
      var last = i === CONTENT.winners.length - 1;
      return '<div class="wrow"' + (last ? ' style="border-bottom:none"' : '') + '><span class="wav">' + (CONFIG.photos.winners && CONFIG.photos.winners[i] ? '<img src="' + esc(CONFIG.photos.winners[i]) + '" alt="">' : '<span class="h"></span><span class="s"></span>') + '</span><span><div class="wn">' + esc(w.name) + '</div><div class="wp">' + esc(w.loc) + '</div></span><span class="wtag">' + esc(w.prize) + '</span></div>';
    }).join("");
    var names = CONTENT.winners.map(function (w) { return "<b>" + esc(w.name.split(" ")[0]) + "</b>"; });
    var nameList = names.slice(0, -1).join(", ") + ", and " + names[names.length - 1];
    return '' +
      '<div class="brand">VanLife</div>' +
      '<div class="eyebrow" style="margin-top:20px">Members have won</div>' +
      '<div class="stat" style="margin-top:10px">' + esc(CONTENT.winnersStat) + '</div>' +
      '<div class="seclabel" style="margin-top:28px;align-self:flex-start;font-size:13px">Recent winners</div>' +
      '<div class="wlist" style="margin-top:4px">' + rows + '</div>' +
      '<div class="cap" style="margin-top:18px">' + nameList + ' were members just like you.</div>' +
      '<div class="chipU" style="margin-top:16px">Next draw closes in ' + esc(MEMBER.nextDrawDays != null ? MEMBER.nextDrawDays : CONTENT.nextDrawDays) + ' days</div>' +
      ctaBlock("Keep my subscription");
  }

  function screenImpact() {
    var forest = '<svg class="cover" viewBox="0 0 390 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="sk3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9cc4d6"/><stop offset=".55" stop-color="#cfe3d6"/><stop offset="1" stop-color="#e7efd9"/></linearGradient></defs><rect width="390" height="240" fill="url(#sk3)"/><circle cx="84" cy="52" r="24" fill="#fff4cf" opacity=".9"/><path d="M0 150 L40 120 L80 140 L130 108 L180 136 L230 110 L290 138 L340 116 L390 140 L390 240 L0 240 Z" fill="#7ba588" opacity=".9"/><path d="M0 176 L50 150 L110 170 L170 144 L230 172 L300 148 L360 172 L390 160 L390 240 L0 240 Z" fill="#4f7a60"/><path d="M0 210 L30 180 L45 205 L80 176 L100 206 L140 182 L160 210 L210 184 L235 210 L285 182 L310 210 L350 186 L390 208 L390 240 L0 240 Z" fill="#2f5341"/></svg>';
    var charityRows = CONTENT.charities.map(function (c, i) {
      var last = i === CONTENT.charities.length - 1;
      return '<div class="crow2"' + (last ? ' style="border-bottom:none"' : '') + '><span class="clogo">' + c.svg + '</span><span class="cname">' + esc(c.name) + '</span></div>';
    }).join("");
    return '' +
      '<div class="brand">VanLife</div>' +
      '<div class="eyebrow" style="margin-top:16px">Your impact</div>' +
      '<div class="headline" style="margin-top:8px;text-align:center;font-size:23px">You’re growing a real forest, ' + esc(MEMBER.firstName) + '</div>' +
      '<div class="phero" style="margin-top:16px">' + (CONFIG.photos.impact ? '' : '<span class="photo-tag">Photo</span>') + photoLayer(CONFIG.photos.impact, forest) + '<div class="scrim"></div><div class="ovl"><div class="bignum">' + esc(MEMBER.treesPlanted) + '</div><div class="numlab"><b>trees planted by you</b></div></div></div>' +
      '<div class="tiles" style="margin-top:14px"><div class="tile"><div class="n">' + esc(CONTENT.communityTrees) + '</div><div class="l">trees planted by the community</div></div><div class="tile"><div class="n">' + esc(CONTENT.charitiesRaised) + '</div><div class="l">raised for US Charities</div></div></div>' +
      '<div class="seclabel" style="margin-top:18px;align-self:flex-start">Charities we love and support</div>' +
      '<div class="clist" style="margin-top:4px">' + charityRows + '</div>' +
      ctaBlock("Keep my subscription");
  }

  function screenPerks() {
    var banner = '<svg class="cover" viewBox="0 0 390 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="sk4" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9cc4d6"/><stop offset=".55" stop-color="#cfe3d6"/><stop offset="1" stop-color="#e7efd9"/></linearGradient></defs><rect width="390" height="160" fill="url(#sk4)"/><circle cx="70" cy="40" r="20" fill="#fff4cf" opacity=".9"/><path d="M0 90 L40 66 L90 86 L150 58 L210 86 L270 60 L330 86 L390 66 L390 160 L0 160 Z" fill="#7ba588" opacity=".9"/><path d="M0 112 L60 92 L130 110 L200 88 L270 112 L340 92 L390 106 L390 160 L0 160 Z" fill="#4f7a60"/><path d="M0 138 L30 116 L46 136 L82 112 L104 138 L146 114 L168 138 L214 114 L238 138 L286 114 L312 138 L352 116 L390 136 L390 160 L0 160 Z" fill="#2f5341"/></svg>';
    var rows = CONTENT.perks.map(function (p) {
      return '<div class="row"><div class="ic">' + p.svg + '</div><div><div class="rtt">' + esc(p.title) + '</div><div class="rtd">' + esc(p.desc) + '</div></div></div>';
    }).join("");
    return '' +
      '<div class="brand">VanLife</div>' +
      '<div class="headline" style="margin-top:20px">Cancel now and you give up:</div>' +
      '<div class="pbanner" style="margin-top:16px">' + (CONFIG.photos.perksVideo || CONFIG.photos.perks ? '' : '<span class="photo-tag">Photo</span>') + mediaLayer(CONFIG.photos.perksVideo, CONFIG.photos.perks, banner) + '</div>' +
      '<div style="margin-top:14px">' + rows + '</div>' +
      ctaBlock("Keep my subscription");
  }

  // Primary = stay. Skip = continue to next deflection screen (or cancel on last).
  function ctaBlock(primaryLabel) {
    return '<div class="cta-wrap"><button type="button" class="cta" data-vlsf="stay">' + esc(primaryLabel) + '</button>' +
           '<button type="button" class="skip" data-vlsf="continue">Continue with cancellation</button></div>';
  }

  var PAGES = [
    { key: "multiplier", render: screenMultiplier, cls: "pm" },
    { key: "winners",    render: screenWinners,    cls: "p2" },
    { key: "impact",     render: screenImpact,     cls: "p3" },
    { key: "perks",      render: screenPerks,      cls: "p4" }
  ];

  /* ======================================================================
   * 6. OVERLAY — open / render / navigate / close
   * ==================================================================== */
  var host = null, root = null, stageEl = null, step = 0, prevOverflow = "";

  function themeForStep(i) {
    var t = Array.isArray(CONFIG.flow) ? CONFIG.flow : FLOWS[CONFIG.flow] || FLOWS.A;
    return t[i] || "t-ink";
  }

  function ensureFonts() {
    if (document.getElementById("vlsf-fonts")) return;
    var faces = [
      "https://cdn.jsdelivr.net/npm/@fontsource/rubik@5/700.css",
      "https://cdn.jsdelivr.net/npm/@fontsource/rubik@5/900.css",
      "https://cdn.jsdelivr.net/npm/@fontsource/work-sans@5/400.css",
      "https://cdn.jsdelivr.net/npm/@fontsource/work-sans@5/600.css",
      "https://cdn.jsdelivr.net/npm/@fontsource/work-sans@5/700.css"
    ];
    var frag = document.createDocumentFragment();
    faces.forEach(function (href, i) {
      var l = document.createElement("link");
      l.rel = "stylesheet"; l.href = href; if (i === 0) l.id = "vlsf-fonts";
      frag.appendChild(l);
    });
    document.head.appendChild(frag);
  }

  function open() {
    if (host) return;                 // already open
    if (!MEMBER) MEMBER = clone(MOCK_MEMBER);
    ensureFonts();
    step = 0;

    host = document.createElement("div");
    host.setAttribute("data-vlsf-host", "");
    root = host.attachShadow({ mode: "open" });
    var style = document.createElement("style"); style.textContent = CSS; root.appendChild(style);

    var ov = document.createElement("div");
    ov.className = "ov " + themeForStep(0);
    ov.setAttribute("role", "dialog");
    ov.setAttribute("aria-modal", "true");
    ov.setAttribute("aria-label", "Before you cancel");
    ov.innerHTML =
      '<button type="button" class="bk" data-vlsf="back" aria-label="Go back" style="display:none">‹</button>' +
      '<button type="button" class="x" data-vlsf="stay" aria-label="Close and keep my subscription">×</button>' +
      '<div class="prog">' + PAGES.map(function (_, i) { return '<i' + (i === 0 ? ' class="on"' : '') + '></i>'; }).join("") + '</div>' +
      '<div class="stage"></div>';
    root.appendChild(ov);
    stageEl = ov.querySelector(".stage");

    ov.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey, true);

    prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.body.appendChild(host);

    renderStep();
    CONFIG.track("open", { flow: typeof CONFIG.flow === "string" ? CONFIG.flow : "custom", subs: subscriptionIds });
  }

  function renderStep() {
    var page = PAGES[step];
    var ov = root.querySelector(".ov");
    ov.className = "ov " + themeForStep(step);
    // re-trigger the slide animation
    var fresh = document.createElement("div");
    fresh.className = "stage";
    fresh.innerHTML = '<div class="screen ' + page.cls + ' ' + themeForStep(step) + '"><div class="vlsf-inner">' + page.render() + '</div></div>';
    stageEl.replaceWith(fresh); stageEl = fresh;
    var dots = ov.querySelectorAll(".prog i");
    for (var i = 0; i < dots.length; i++) dots[i].className = i === step ? "on" : "";
    var bk = ov.querySelector(".bk"); if (bk) bk.style.display = step === 0 ? "none" : "block";
    ov.scrollTop = 0;
    CONFIG.track("view", { step: step, key: page.key });
  }

  function onClick(e) {
    var el = e.target.closest ? e.target.closest("[data-vlsf]") : null;
    if (!el) return;
    e.preventDefault();
    var action = el.getAttribute("data-vlsf");
    if (action === "stay") return stay();
    if (action === "continue") return next();
    if (action === "back") return prev();
  }

  function onKey(e) {
    if (e.key === "Escape") { e.preventDefault(); stay(); }
  }

  function next() {
    CONFIG.track("continue", { from: PAGES[step].key });
    if (step < PAGES.length - 1) { step++; renderStep(); }
    else { executeCancellation(); }     // last screen → really cancel
  }

  function prev() {
    if (step > 0) { step--; renderStep(); CONFIG.track("back", { to: PAGES[step].key }); }
  }

  function stay() {
    CONFIG.track("saved", { at: PAGES[step].key });
    close();
    // The member kept their subscription — nothing was cancelled. Send them back
    // to their account (the native "Continue to account" link was removed).
    try {
      if (CONFIG.accountReturnUrl) window.location.assign(CONFIG.accountReturnUrl);
      else document.dispatchEvent(new CustomEvent("Affinity:refresh"));
    } catch (e) {}
  }

  function close() {
    document.removeEventListener("keydown", onKey, true);
    document.documentElement.style.overflow = prevOverflow;
    if (host && host.parentNode) host.parentNode.removeChild(host);
    host = root = stageEl = null;
  }

  /* ======================================================================
   * 7. CANCELLATION — runs after the customer declines every save screen.
   *    >>> TODO[alejo]: this is now the ONLY cancel path (the page's native
   *    "Continue to cancel" link was removed). It MUST complete the cancel via
   *    the Recharge storefront SDK before this goes live. Example shape
   *    (verify method + args against the SDK):
   *
   *      var session = await recharge.auth.getSession();
   *      for (const id of subscriptionIds) {
   *        await recharge.subscription.cancelSubscription(session, {
   *          subscriptionId: id,
   *          cancellationReason: "...",          // pass through from Affinity
   *          cancellationReasonComments: "..."
   *        });
   *      }
   *      window.location.assign("/tools/recurring/portal"); // or Affinity confirmation
   *
   *    ARL: this path must stay one-click reachable. Do not add steps here.
   * ==================================================================== */
  function executeCancellation() {
    CONFIG.track("cancel_proceed", { subs: subscriptionIds });

    var sdk = window.recharge;
    if (!sdk) {
      // Not wired yet: show a holding state instead of silently failing.
      showTerminal("Finishing your cancellation…", "Just a moment while we update your subscription.");
      console.warn("[VLSF] executeCancellation(): wire the Recharge SDK cancel call here before go-live.");
      return;
    }

    // --- real path (to be completed by Alejo) ---
    showTerminal("Finishing your cancellation…", "Just a moment while we update your subscription.");
    console.warn("[VLSF] executeCancellation(): wire the Recharge SDK cancel call here before go-live.");
  }

  function showTerminal(title, body) {
    if (!root) return;
    var ov = root.querySelector(".ov");
    var fresh = document.createElement("div");
    fresh.className = "stage";
    fresh.innerHTML = '<div class="screen pm ' + themeForStep(PAGES.length - 1) + '" style="justify-content:center;text-align:center">' +
      '<div class="brand">VanLife</div>' +
      '<div class="headline" style="margin-top:20px;text-align:center">' + esc(title) + '</div>' +
      '<div class="cap" style="margin-top:14px">' + esc(body) + '</div>' +
      '<div class="cta-wrap"><button type="button" class="cta" data-vlsf="stay">Close</button></div></div>';
    stageEl.replaceWith(fresh); stageEl = fresh;
    ov.querySelectorAll(".prog i").forEach(function (d) { d.className = ""; });
  }

  /* ======================================================================
   * 8. MOUNT — the Recharge custom-extension slot mounts <vanlife-save-flow>
   *    on the deflection page (which only appears after the customer clicks
   *    Cancel), so we render on connect. No global click interception.
   * ==================================================================== */
  function captureSubscription(el) {
    // Best-effort: read a subscription id from the element's attributes.
    // TODO[alejo]: confirm exactly how the slot passes subscription context
    // (attribute name, or a refresh(ctx) call) and map it here.
    try {
      var id = el && (el.getAttribute("subscription-id") || el.getAttribute("data-subscription-id"));
      if (id) subscriptionIds = [id];
    } catch (e) {}
  }

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  if (window.customElements && !customElements.get("vanlife-save-flow")) {
    customElements.define("vanlife-save-flow", class extends HTMLElement {
      connectedCallback() {
        captureSubscription(this);
        initMemberData();   // fetch (async); open() shows immediately, re-renders on arrival
        open();
      }
      disconnectedCallback() { close(); }
      // Recharge may call refresh() on relevant events; re-read context + data.
      refresh() { captureSubscription(this); initMemberData(); }
    });
  }

  /* ======================================================================
   * 9. PUBLIC API — for QA / manual testing from the console
   *    window.VanLifeSaveFlow.open() / .close()
   * ==================================================================== */
  window.VanLifeSaveFlow = {
    open: open,
    close: close,
    config: CONFIG,
    setMember: function (m) { MEMBER = Object.assign(clone(MOCK_MEMBER), m || {}); if (host) renderStep(); }
  };
})();
