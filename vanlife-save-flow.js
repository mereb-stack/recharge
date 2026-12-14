/*! ============================================================================
 *  VanLife — Cancellation Save Flow
 *  Recharge Affinity "custom extension" (Web Component, ES module)
 *  ----------------------------------------------------------------------------
 *  Renders the 4-screen save flow (Multiplier → Winners → Impact → Perks) as a
 *  section on the Cancellation Prevention (deflection) page. Because this page
 *  only appears AFTER the customer clicks cancel, there is no global click
 *  interception — the component simply renders when the portal mounts it.
 *
 *  HOW IT INSTALLS (per Recharge's custom-extensions guide)
 *    - Host this file at an HTTPS URL (CDN, or upload via Recharge → Shopify
 *      Files). Must load within 5s.
 *    - In the Affinity page builder: Cancellation Prevention page → Add a
 *      section → Custom extensions → Create a custom extension.
 *        File URL:  <the hosted URL of this file>
 *        Tag name:  vanlife-save-flow   (must match EXTENSION_TAG below)
 *        Events:    (optional) add events that should call refresh()
 *    - Enable "Make this extension visible to customers" to publish.
 *
 *  STAY / CANCEL WIRING
 *    This page already provides "Continue to account" (stay) and
 *    "Continue to cancel" (proceed) controls. By default the flow hands off to
 *    those — no storefront token required, and it cancels exactly the right
 *    subscription. Set CONFIG.cancelMode = "sdk" to cancel via the Recharge
 *    storefront SDK instead (see executeCancellation + TODO[alejo]).
 *
 *  DATA
 *    The component fetches its own member data from CONFIG.endpointUrl
 *    (Alejo's endpoint, same origin as the portal → no CORS). Falls back to
 *    safe defaults on error / not-logged-in.
 *
 *  COMPLIANCE
 *    Automatic Renewal Law ("click to cancel"): "Continue with cancellation"
 *    is present and one click away on every screen — do not gate or hide it.
 * ==========================================================================*/

const EXTENSION_TAG = "vanlife-save-flow";

/* ======================================================================
 * 1. CONFIG — the block you normally touch
 * ==================================================================== */
const CONFIG = {
  // Member-data endpoint (same origin as the portal → no CORS). Confirmed live.
  // Set to null to run on MOCK data for local dev.
  endpointUrl: "https://vanlife.us/apps/loyalty/save-flow",

  // Color treatment per screen: "A" | "B" | "C", or a custom 4-item theme array.
  flow: "A",

  // How "Continue with cancellation" finishes:
  //   "native" → click this page's own "Continue to cancel" control (default; no token)
  //   "sdk"    → cancel via the Recharge storefront SDK (needs the fields below)
  cancelMode: "native",

  // Text of the deflection page's native controls (used in "native" mode).
  nativeCancelText: "continue to cancel",
  nativeStayText: "continue to account",

  // Only needed when cancelMode === "sdk". TODO[alejo]:
  storeIdentifier: "vanlife.us",
  storefrontAccessToken: "",
  sdkUrl: "https://static.rechargecdn.com/assets/storefront/recharge-client-1.89.0.min.js",
  cancellationReason: "Proceeded through the save flow",

  // Analytics — fires on ready / view / continue / saved / cancel_proceed.
  track: function (event, data) {
    try { (window.dataLayer = window.dataLayer || []).push({ event: "vlsf_" + event, vlsf: data || {} }); } catch (e) {}
    if (CONFIG.debug) console.log("[VLSF]", event, data || "");
  },
  debug: false
};

const FLOWS = {
  A: ["t-ink", "t-forest", "t-ink", "t-forest"], // pages 2 & 4 forest
  B: ["t-ink", "t-ink", "t-ink", "t-ink"],       // all ink
  C: ["t-ink", "t-forest", "t-yellow", "t-ink"]  // alternating
};

/* ======================================================================
 * 2. CONTENT — store-wide values (not per member)
 * ==================================================================== */
const CONTENT = {
  multiplierSchedule: [
    { label: "Month 1", value: "1.5×" },
    { label: "Month 2", value: "2.1×" },
    { label: "Month 3", value: "3×" }
  ],
  winnersStat: "$2.4M+",
  winners: [
    { name: "Jordan M.", loc: "Minnesota", prize: "Grand Prize Van" },
    { name: "Alicia R.", loc: "Texas", prize: "$25,000 cash" },
    { name: "Marcus T.", loc: "Oregon", prize: "Overland rig" }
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
 * 3. MEMBER — mapped from Alejo's endpoint payload
 * ==================================================================== */
const MOCK_MEMBER = {
  firstName: "Jess",
  currentMonth: 2,     // from tenure_months
  maxed: false,        // next_month_entries <= monthly_entries (at the 3× cap)
  treesPlanted: 136,   // from trees_planted (nullable → keep estimate)
  entryCount: 240,     // from monthly_entries
  tier: "Explorer",    // from tier
  nextDrawDays: null   // from active_giveaway.days_left; null → CONTENT default
};

function clone(o) { return JSON.parse(JSON.stringify(o)); }

// Map Alejo's payload → the fields the screens read.
// Payload: monthly_entries, base_entries, multiplier, next_month_entries,
// trees_planted (nullable), active_giveaway{days_left,...}, tier, tenure_months,
// has_membership, first_name, error.
function mapMember(raw) {
  const m = clone(MOCK_MEMBER);
  if (!raw || raw.error) { m._error = (raw && raw.error) || true; return m; }
  if (raw.first_name) m.firstName = raw.first_name;
  if (typeof raw.tenure_months === "number") {
    m.currentMonth = Math.max(1, Math.min(raw.tenure_months, CONTENT.multiplierSchedule.length));
  }
  if (typeof raw.next_month_entries === "number" && typeof raw.monthly_entries === "number") {
    m.maxed = raw.next_month_entries <= raw.monthly_entries;
  } else {
    m.maxed = m.currentMonth >= CONTENT.multiplierSchedule.length;
  }
  if (raw.trees_planted != null) m.treesPlanted = raw.trees_planted;
  if (raw.monthly_entries != null) m.entryCount = raw.monthly_entries;
  if (raw.tier) m.tier = raw.tier;
  if (raw.active_giveaway && typeof raw.active_giveaway.days_left === "number") {
    m.nextDrawDays = raw.active_giveaway.days_left;
  }
  return m;
}

/* ======================================================================
 * 4. STYLES — scoped inside the element's Shadow DOM (never touches store CSS)
 * ==================================================================== */
const CSS = `
:host{all:initial}
*{box-sizing:border-box;margin:0;font-family:"Work Sans",-apple-system,BlinkMacSystemFont,sans-serif}
.t-ink{--bg:radial-gradient(130% 60% at 50% -4%,#243029,#17201b 42%,#0e1411);--fg:#eef3ee;--fg-strong:#fff;--muted:#c3cabf;--soft:#7fa389;--chip-bg:rgba(255,221,0,.12);--chip-border:rgba(255,221,0,.42);--chip-fg:#ffe873;--card-bg:rgba(255,255,255,.05);--card-border:rgba(255,255,255,.12);--card-num:#FFDD00;--card-label:#9fb0a4;--icon-bg:rgba(255,221,0,.13);--icon-border:rgba(255,221,0,.3);--cta-bg:#FFDD00;--cta-fg:#131714;--cta-glow:rgba(255,221,0,.38);--ring:#4E6766;--divider:rgba(255,255,255,.08)}
.t-forest{--bg:radial-gradient(125% 65% at 50% -5%,#5e7a76,#45605d 44%,#30484a);--fg:#eef3ee;--fg-strong:#fff;--muted:#d4e0d8;--soft:#bfe0cb;--chip-bg:rgba(255,221,0,.14);--chip-border:rgba(255,221,0,.44);--chip-fg:#ffe873;--card-bg:rgba(255,255,255,.08);--card-border:rgba(255,255,255,.16);--card-num:#FFDD00;--card-label:#c3d6c9;--icon-bg:rgba(255,221,0,.16);--icon-border:rgba(255,221,0,.34);--cta-bg:#FFDD00;--cta-fg:#131714;--cta-glow:rgba(255,221,0,.38);--ring:#9ec3ac;--divider:rgba(255,255,255,.12)}
.t-yellow{--bg:radial-gradient(120% 70% at 50% -2%,#FFE75C,#FFDD00 48%,#F3CE00);--fg:#4E6766;--fg-strong:#45605a;--muted:#4e6762;--soft:#45605a;--chip-bg:#4E6766;--chip-border:#4E6766;--chip-fg:#FFDD00;--card-bg:#4E6766;--card-border:#4E6766;--card-num:#FFDD00;--card-label:#e7efe8;--icon-bg:#4E6766;--icon-border:#4E6766;--cta-bg:#45605a;--cta-fg:#fff;--cta-glow:rgba(69,96,90,.4);--ring:#2f5341;--divider:rgba(78,103,102,.3)}

.ov{position:fixed;inset:0;z-index:2147483000;background:var(--bg);color:var(--fg);overflow-y:auto;-webkit-overflow-scrolling:touch;display:flex;flex-direction:column;align-items:center;animation:vfade .25s ease}
@keyframes vfade{from{opacity:0}to{opacity:1}}
.x{position:fixed;top:14px;right:14px;z-index:5;width:34px;height:34px;border-radius:50%;border:none;background:rgba(127,127,127,.18);color:var(--fg);font-size:20px;line-height:1;cursor:pointer}
.prog{display:flex;gap:7px;justify-content:center;padding:18px 0 0}
.prog i{width:7px;height:7px;border-radius:50%;background:var(--fg);opacity:.28;transition:opacity .2s,transform .2s}
.prog i.on{opacity:1;transform:scale(1.25)}
.stage{width:100%;flex:1 1 auto;display:flex;flex-direction:column;animation:vslide .32s cubic-bezier(.2,.7,.2,1)}
@keyframes vslide{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
.screen{width:100%;max-width:432px;margin:0 auto;flex:1 1 auto;display:flex;flex-direction:column;padding:30px 26px 34px}
.vlsf-inner{width:100%;margin:auto 0;display:flex;flex-direction:column}
.brand{font-family:"Rubik";font-weight:700;font-size:18px;color:var(--fg-strong);text-align:center}
.eyebrow{font-size:12px;letter-spacing:.2em;text-transform:uppercase;font-weight:700;color:var(--soft);text-align:center}
.headline{font-family:"Rubik";font-weight:700;font-size:25px;line-height:1.15;color:var(--fg-strong)}
.seclabel{font-size:11px;letter-spacing:.16em;text-transform:uppercase;font-weight:700;color:var(--soft)}
.cta-wrap{width:100%;margin-top:26px}
.cta{display:block;background:var(--cta-bg);color:var(--cta-fg);font-family:"Rubik";font-weight:700;font-size:17px;padding:16px;border-radius:999px;text-decoration:none;text-align:center;border:none;width:100%;cursor:pointer;box-shadow:0 14px 34px var(--cta-glow)}
.skip{display:block;background:none;border:none;width:100%;color:var(--muted);font-size:14px;margin-top:12px;text-decoration:underline;text-align:center;cursor:pointer}
svg.cover{width:100%;height:100%;display:block}
.photo-tag{position:absolute;top:8px;left:8px;z-index:3;background:rgba(19,23,20,.6);color:#d7e0d8;font-size:9px;font-weight:700;letter-spacing:.05em;padding:3px 8px;border-radius:999px;text-transform:uppercase}
.pm{align-items:center;text-align:center}
.mpanel{width:100%;background:#1a221d;border:1px solid rgba(255,255,255,.1);border-radius:20px;padding:16px 14px}
.t-forest .mpanel{background:rgba(18,26,22,.55)}.t-yellow .mpanel{background:#3c5150;border-color:#3c5150}
.ptitle{font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#9fb0a4;margin-bottom:12px}
.t-yellow .ptitle{color:#d4e2dc}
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
.t-yellow .stat{color:#45605a;text-shadow:none}
.cap{font-size:14px;line-height:1.5;color:var(--muted)}.cap b{color:var(--fg-strong)}
.chipU{display:inline-block;background:var(--chip-bg);border:1px solid var(--chip-border);color:var(--chip-fg);font-weight:700;font-size:13px;padding:8px 14px;border-radius:999px}
.wlist{width:100%;display:flex;flex-direction:column}
.wrow{display:flex;align-items:center;gap:14px;padding:15px 0;border-bottom:1px solid var(--divider);text-align:left}
.wav{width:52px;height:52px;border-radius:50%;flex:0 0 auto;position:relative;overflow:hidden;background:radial-gradient(120% 120% at 50% 18%,#38493f,#212d27 60%,#17201b);box-shadow:0 0 0 2px var(--ring)}
.wav .h{position:absolute;top:19%;left:50%;transform:translateX(-50%);width:30%;padding-bottom:30%;border-radius:50%;background:rgba(170,186,176,.55)}
.wav .s{position:absolute;bottom:-6%;left:50%;transform:translateX(-50%);width:72%;height:46%;border-radius:50% 50% 0 0;background:rgba(170,186,176,.55)}
.wn{font-family:"Rubik";font-weight:700;font-size:17px;color:var(--fg-strong)}
.wp{font-size:13px;color:#9fb0a4;margin-top:2px}.t-yellow .wp{color:#4e6762}
.wtag{margin-left:auto;flex:0 0 auto;background:var(--chip-bg);border:1px solid var(--chip-border);color:var(--chip-fg);font-size:11px;font-weight:700;padding:6px 11px;border-radius:999px;text-transform:uppercase;letter-spacing:.03em}
.p3{align-items:center;text-align:center}
.phero{position:relative;width:100%;height:132px;border-radius:16px;overflow:hidden}
.phero .scrim{position:absolute;inset:0;background:linear-gradient(transparent 36%,rgba(10,14,11,.9))}
.phero .ovl{position:absolute;left:12px;right:12px;bottom:10px;text-align:left}
.bignum{font-family:"Rubik";font-weight:900;font-size:50px;line-height:1;color:#FFDD00;text-shadow:0 6px 24px rgba(255,221,0,.32)}
.numlab{font-size:12.5px;color:#dbe4dc}.numlab b{color:#fff}
.tiles{display:flex;gap:10px;width:100%}
.tile{flex:1;background:var(--card-bg);border:1px solid var(--card-border);border-radius:14px;padding:12px 8px}
.tile .n{font-family:"Rubik";font-weight:900;font-size:23px;color:var(--card-num);line-height:1}
.tile .l{font-size:10.5px;color:var(--card-label);margin-top:5px;line-height:1.3}
.t-yellow .tile:nth-child(2){background:#243a34;border-color:#243a34}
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
`;

/* ======================================================================
 * 5. SCREEN TEMPLATES — each returns the inner HTML of a .screen
 * ==================================================================== */
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]; }); }

function ctaBlock(primaryLabel) {
  return '<div class="cta-wrap"><button type="button" class="cta" data-vlsf="stay">' + esc(primaryLabel) + '</button>' +
         '<button type="button" class="skip" data-vlsf="continue">Continue with cancellation</button></div>';
}

function screenMultiplier(member) {
  const cur = Math.max(1, Math.min(member.currentMonth, CONTENT.multiplierSchedule.length));
  const curValue = CONTENT.multiplierSchedule[cur - 1].value;
  const headline = member.maxed
    ? ("You’re at your max<br>" + curValue + " multiplier")
    : "Your multiplier grows<br>every month";
  const cards = CONTENT.multiplierSchedule.map(function (m, i) {
    const pos = i + 1; let cls, note;
    if (pos < cur) { cls = "done"; note = "Unlocked"; }
    else if (pos === cur) { cls = "current"; note = "You’re here"; }
    else { cls = "locked"; note = (pos === CONTENT.multiplierSchedule.length) ? "Locked" : ""; }
    return '<div class="mcard ' + cls + '"><div class="ml">' + esc(m.label) + '</div><div class="mv">' + m.value + '</div><div class="ms">' + note + '</div></div>';
  }).join("");
  return '<div class="brand">VanLife</div>' +
    '<div class="headline" style="margin-top:22px;text-align:center">' + headline + '</div>' +
    '<div class="mpanel" style="margin-top:22px"><div class="ptitle">Stay a member, keep multiplying</div><div class="months">' + cards + '</div></div>' +
    '<div class="lossbox" style="margin-top:20px"><div class="loss">Cancel now and the whole thing resets to <b>1×</b>.</div></div>' +
    ctaBlock("Keep my " + curValue + " multiplier");
}

function screenWinners(member) {
  const rows = CONTENT.winners.map(function (w, i) {
    const last = i === CONTENT.winners.length - 1;
    return '<div class="wrow"' + (last ? ' style="border-bottom:none"' : '') + '><span class="wav"><span class="h"></span><span class="s"></span></span><span><div class="wn">' + esc(w.name) + '</div><div class="wp">' + esc(w.loc) + '</div></span><span class="wtag">' + esc(w.prize) + '</span></div>';
  }).join("");
  const names = CONTENT.winners.map(function (w) { return "<b>" + esc(w.name.split(" ")[0]) + "</b>"; });
  const nameList = names.slice(0, -1).join(", ") + ", and " + names[names.length - 1];
  const days = member.nextDrawDays != null ? member.nextDrawDays : CONTENT.nextDrawDays;
  return '<div class="brand">VanLife</div>' +
    '<div class="eyebrow" style="margin-top:20px">Members have won</div>' +
    '<div class="stat" style="margin-top:10px">' + esc(CONTENT.winnersStat) + '</div>' +
    '<div class="seclabel" style="margin-top:28px;align-self:flex-start;font-size:13px">Recent winners</div>' +
    '<div class="wlist" style="margin-top:4px">' + rows + '</div>' +
    '<div class="cap" style="margin-top:18px">' + nameList + ' were members just like you.</div>' +
    '<div class="chipU" style="margin-top:16px">Next draw closes in ' + esc(days) + ' days</div>' +
    ctaBlock("Keep my subscription");
}

function screenImpact(member) {
  const forest = '<svg class="cover" viewBox="0 0 390 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="sk3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9cc4d6"/><stop offset=".55" stop-color="#cfe3d6"/><stop offset="1" stop-color="#e7efd9"/></linearGradient></defs><rect width="390" height="240" fill="url(#sk3)"/><circle cx="84" cy="52" r="24" fill="#fff4cf" opacity=".9"/><path d="M0 150 L40 120 L80 140 L130 108 L180 136 L230 110 L290 138 L340 116 L390 140 L390 240 L0 240 Z" fill="#7ba588" opacity=".9"/><path d="M0 176 L50 150 L110 170 L170 144 L230 172 L300 148 L360 172 L390 160 L390 240 L0 240 Z" fill="#4f7a60"/><path d="M0 210 L30 180 L45 205 L80 176 L100 206 L140 182 L160 210 L210 184 L235 210 L285 182 L310 210 L350 186 L390 208 L390 240 L0 240 Z" fill="#2f5341"/></svg>';
  const charityRows = CONTENT.charities.map(function (c, i) {
    const last = i === CONTENT.charities.length - 1;
    return '<div class="crow2"' + (last ? ' style="border-bottom:none"' : '') + '><span class="clogo">' + c.svg + '</span><span class="cname">' + esc(c.name) + '</span></div>';
  }).join("");
  return '<div class="brand">VanLife</div>' +
    '<div class="eyebrow" style="margin-top:16px">Your impact</div>' +
    '<div class="headline" style="margin-top:8px;text-align:center;font-size:23px">You’re growing a real forest, ' + esc(member.firstName) + '</div>' +
    '<div class="phero" style="margin-top:16px"><span class="photo-tag">Photo</span>' + forest + '<div class="scrim"></div><div class="ovl"><div class="bignum">' + esc(member.treesPlanted) + '</div><div class="numlab"><b>trees planted by you</b></div></div></div>' +
    '<div class="tiles" style="margin-top:14px"><div class="tile"><div class="n">' + esc(CONTENT.communityTrees) + '</div><div class="l">trees planted by the community</div></div><div class="tile"><div class="n">' + esc(CONTENT.charitiesRaised) + '</div><div class="l">raised for US Charities</div></div></div>' +
    '<div class="seclabel" style="margin-top:18px;align-self:flex-start">Charities we love and support</div>' +
    '<div class="clist" style="margin-top:4px">' + charityRows + '</div>' +
    ctaBlock("Keep my subscription");
}

function screenPerks(member) {
  const banner = '<svg class="cover" viewBox="0 0 390 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="sk4" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9cc4d6"/><stop offset=".55" stop-color="#cfe3d6"/><stop offset="1" stop-color="#e7efd9"/></linearGradient></defs><rect width="390" height="160" fill="url(#sk4)"/><circle cx="70" cy="40" r="20" fill="#fff4cf" opacity=".9"/><path d="M0 90 L40 66 L90 86 L150 58 L210 86 L270 60 L330 86 L390 66 L390 160 L0 160 Z" fill="#7ba588" opacity=".9"/><path d="M0 112 L60 92 L130 110 L200 88 L270 112 L340 92 L390 106 L390 160 L0 160 Z" fill="#4f7a60"/><path d="M0 138 L30 116 L46 136 L82 112 L104 138 L146 114 L168 138 L214 114 L238 138 L286 114 L312 138 L352 116 L390 136 L390 160 L0 160 Z" fill="#2f5341"/></svg>';
  const rows = CONTENT.perks.map(function (p) {
    return '<div class="row"><div class="ic">' + p.svg + '</div><div><div class="rtt">' + esc(p.title) + '</div><div class="rtd">' + esc(p.desc) + '</div></div></div>';
  }).join("");
  return '<div class="brand">VanLife</div>' +
    '<div class="headline" style="margin-top:20px">Cancel now and you give up:</div>' +
    '<div class="pbanner" style="margin-top:16px"><span class="photo-tag">Photo</span>' + banner + '</div>' +
    '<div style="margin-top:14px">' + rows + '</div>' +
    ctaBlock("Keep my subscription");
}

const PAGES = [
  { key: "multiplier", render: screenMultiplier, cls: "pm" },
  { key: "winners",    render: screenWinners,    cls: "p2" },
  { key: "impact",     render: screenImpact,     cls: "p3" },
  { key: "perks",      render: screenPerks,      cls: "p4" }
];

/* ======================================================================
 * 6. Fonts — font-face is global; declaring the links in <head> is fine and
 *    they still apply inside the shadow root.
 * ==================================================================== */
function ensureFonts() {
  if (document.getElementById("vlsf-fonts")) return;
  const faces = [
    "https://cdn.jsdelivr.net/npm/@fontsource/rubik@5/700.css",
    "https://cdn.jsdelivr.net/npm/@fontsource/rubik@5/900.css",
    "https://cdn.jsdelivr.net/npm/@fontsource/work-sans@5/400.css",
    "https://cdn.jsdelivr.net/npm/@fontsource/work-sans@5/600.css",
    "https://cdn.jsdelivr.net/npm/@fontsource/work-sans@5/700.css"
  ];
  const frag = document.createDocumentFragment();
  faces.forEach(function (href, i) {
    const l = document.createElement("link");
    l.rel = "stylesheet"; l.href = href; if (i === 0) l.id = "vlsf-fonts";
    frag.appendChild(l);
  });
  document.head.appendChild(frag);
}

// Find one of the deflection page's own controls by its visible text.
function findNativeControl(text) {
  const needle = String(text || "").toLowerCase();
  const nodes = document.querySelectorAll("a,button");
  for (let i = 0; i < nodes.length; i++) {
    const t = (nodes[i].textContent || "").trim().toLowerCase();
    if (t.indexOf(needle) > -1) return nodes[i];
  }
  return null;
}

/* ======================================================================
 * 7. THE WEB COMPONENT
 * ==================================================================== */
class VanLifeSaveFlow extends HTMLElement {
  connectedCallback() {
    ensureFonts();
    this._step = 0;
    this._member = clone(MOCK_MEMBER);
    this._root = this.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = CSS;
    this._root.appendChild(style);

    const ov = document.createElement("div");
    ov.className = "ov " + this._theme(0);
    ov.setAttribute("role", "dialog");
    ov.setAttribute("aria-modal", "true");
    ov.setAttribute("aria-label", "Before you cancel");
    ov.innerHTML =
      '<button type="button" class="x" data-vlsf="stay" aria-label="Keep my subscription">×</button>' +
      '<div class="prog">' + PAGES.map(function (_, i) { return '<i' + (i === 0 ? ' class="on"' : '') + '></i>'; }).join("") + '</div>' +
      '<div class="stage"></div>';
    this._root.appendChild(ov);
    this._ov = ov;
    this._stage = ov.querySelector(".stage");

    this._onClick = this._onClick.bind(this);
    this._onKey = this._onKey.bind(this);
    ov.addEventListener("click", this._onClick);
    document.addEventListener("keydown", this._onKey, true);

    this._render();
    CONFIG.track("ready", { flow: CONFIG.flow });
    this._fetchMember();
  }

  disconnectedCallback() {
    document.removeEventListener("keydown", this._onKey, true);
  }

  // Called by the portal on configured events; re-pull data.
  refresh() { this._fetchMember(); }

  _theme(i) {
    const t = Array.isArray(CONFIG.flow) ? CONFIG.flow : (FLOWS[CONFIG.flow] || FLOWS.A);
    return t[i] || "t-ink";
  }

  _fetchMember() {
    if (!CONFIG.endpointUrl) { this._member = clone(MOCK_MEMBER); return; }
    const self = this;
    fetch(CONFIG.endpointUrl, { credentials: "include" })
      .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
      .then(function (data) { self._member = mapMember(data); self._render(); })
      .catch(function (err) {
        CONFIG.track("member_fetch_failed", { err: String(err) });
        self._member = mapMember(null); self._render();
      });
  }

  _render() {
    if (!this._ov) return;
    const page = PAGES[this._step];
    this._ov.className = "ov " + this._theme(this._step);
    const fresh = document.createElement("div");
    fresh.className = "stage";
    fresh.innerHTML = '<div class="screen ' + page.cls + ' ' + this._theme(this._step) + '"><div class="vlsf-inner">' + page.render(this._member) + '</div></div>';
    this._stage.replaceWith(fresh);
    this._stage = fresh;
    const dots = this._ov.querySelectorAll(".prog i");
    for (let i = 0; i < dots.length; i++) dots[i].className = i === this._step ? "on" : "";
    this._ov.scrollTop = 0;
    CONFIG.track("view", { step: this._step, key: page.key });
  }

  _onClick(e) {
    const el = e.target.closest ? e.target.closest("[data-vlsf]") : null;
    if (!el) return;
    e.preventDefault();
    const action = el.getAttribute("data-vlsf");
    if (action === "stay") return this._stay();
    if (action === "continue") return this._next();
  }

  _onKey(e) { if (e.key === "Escape") { e.preventDefault(); this._stay(); } }

  _next() {
    CONFIG.track("continue", { from: PAGES[this._step].key });
    if (this._step < PAGES.length - 1) { this._step++; this._render(); }
    else { this._executeCancellation(); }
  }

  _teardown() {
    document.removeEventListener("keydown", this._onKey, true);
    if (this._ov) this._ov.remove();
    this._ov = null;
  }

  // "Keep my subscription" / X / Esc — leave the cancel flow.
  _stay() {
    CONFIG.track("saved", { at: PAGES[this._step].key });
    const acct = findNativeControl(CONFIG.nativeStayText);
    this._teardown();
    if (acct) { acct.click(); return; }            // back to account via the page's own link
    try { document.dispatchEvent(new CustomEvent("Affinity:refresh")); } catch (e) {}
  }

  // Final "Continue with cancellation" — hand off to the real cancel.
  _executeCancellation() {
    CONFIG.track("cancel_proceed", {});
    if (CONFIG.cancelMode === "sdk") { this._cancelViaSDK(); return; }
    // Default: hand off to the deflection page's own "Continue to cancel" control.
    const cancel = findNativeControl(CONFIG.nativeCancelText);
    this._teardown();
    if (cancel) { cancel.click(); return; }
    // Fallback if the native control isn't found.
    console.warn("[VLSF] Native 'Continue to cancel' control not found. Set CONFIG.cancelMode='sdk' or check nativeCancelText.");
  }

  // Optional SDK cancel path (modeled on Recharge's rc-cancel-subscription example).
  // TODO[alejo]: set CONFIG.storeIdentifier + CONFIG.storefrontAccessToken to use this.
  async _cancelViaSDK() {
    try {
      if (!window.recharge) await this._loadSDK();
      await window.recharge.init({
        storeIdentifier: CONFIG.storeIdentifier,
        storefrontAccessToken: CONFIG.storefrontAccessToken,
        appName: "VanLifeSaveFlow",
        appVersion: "1.0.0"
      });
      const session = await window.recharge.auth.loginCustomerPortal();
      const resp = await window.recharge.subscription.listSubscriptions(session, { status: "Active", limit: 100, include: ["address"] });
      const subs = (resp && resp.subscriptions) || [];
      for (const s of subs) {
        await window.recharge.subscription.updateSubscriptions(session, s.address_id, [{
          id: Number(s.id), status: "CANCELLED",
          cancellation_reason: CONFIG.cancellationReason, cancellation_reason_comments: ""
        }], { commit: true });
      }
      this._teardown();
      try { document.dispatchEvent(new CustomEvent("Affinity:refresh")); } catch (e) {}
    } catch (err) {
      console.error("[VLSF] SDK cancel failed:", err);
    }
  }

  _loadSDK() {
    return new Promise(function (resolve, reject) {
      const s = document.createElement("script");
      s.src = CONFIG.sdkUrl; s.async = true;
      s.addEventListener("load", resolve, { once: true });
      s.addEventListener("error", function () { reject(new Error("Failed to load Recharge SDK")); }, { once: true });
      document.head.appendChild(s);
    });
  }
}

if (!customElements.get(EXTENSION_TAG)) {
  customElements.define(EXTENSION_TAG, VanLifeSaveFlow);
}

export default VanLifeSaveFlow;
