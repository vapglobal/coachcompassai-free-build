/* <ew-pricing> - the one pricing + purchase screen for every EngineWare app (2026-10-28, store mode 2026-10-31).
 *
 *   <script src="/api/v1/payments/assets/ew-pricing.js" defer></script>
 *   <ew-pricing tenant="coachcompass"></ew-pricing>
 *
 * Two modes, chosen automatically:
 *   web    Stripe Checkout redirect (default).
 *   store  Apple In-App Purchase, used INSIDE the Capacitor iOS app (App Review Guideline 3.1.1).
 *          Active when window.Capacitor.getPlatform() === "ios" and a StoreKit plugin is present
 *          (el.storeKit = NativePurchases, or window.Capacitor.Plugins.NativePurchases, i.e.
 *          @capgo/native-purchases). Prices come from StoreKit, the purchase runs through StoreKit,
 *          the signed transaction (JWS) is POSTed to <verify-url>, Restore Purchases is shown.
 *          Stripe is never shown, linked or called in store mode, and there is no fallback to it:
 *          on iOS without the plugin the screen says purchases are unavailable.
 *
 * Attributes (all optional except tenant):
 *   api-base      absolute payments base ("https://host/api/v1/payments"); the defaults below derive from it.
 *                 Needed in the native app, whose own origin is not the API.
 *   plans-url     GET  -> {label, mode, plans:{id:{label, unit_amount, currency, interval, lookup_key, summary, highlights[]}}, brand, store}
 *                 default <base>/<tenant>/plans
 *   checkout-url  POST {plan, customer_email, client_reference_id} -> {url}   (web mode)
 *   verify-url    POST {signed_transaction(s), client_reference_id} -> {plan, active, expires_at}   (store mode)
 *                 default <base>/<tenant>/apple/verify
 *   email, client-ref   passed through to Stripe Checkout / the verify call.
 *   account-token UUID tying the Apple purchase to your user (StoreKit appAccountToken).
 *   highlight     plan id to mark "Most popular".
 *   store         "auto" (default) | "off" (force web mode).
 *   demo-store    "ios": render store mode with mocked StoreKit products and no network or purchase
 *                 (screenshots, review captures). demo-json='{"plans":{...},"brand":{...}}' supplies the data.
 * Events: ew-checkout (web), ew-purchased {plan, active, expires_at} (store), ew-restored {count, active}.
 * Plan names and prices come from the pricing engine; brand name/colors/logo/legal links from the tenant kit.
 * Spec: docs/architecture/PAYMENTS_ENGINE_2026-10-28.md
 */
(() => {
  const CSS = `
:host { --bg: transparent; --card: #ffffff; --fg: #18201c; --muted: #4f5d56; --line: #cdd6d0;
  --brand: #1f6f5c; --brand-fg: #ffffff; --accent: #1f6f5c; --accent-fg: #ffffff; --btn: var(--brand); --btn-fg: var(--brand-fg);
  --warn-bg: #fff4dc; --warn-fg: #7a4f00; --err: #b03a2e; --ok: #1d6b3a;
  display: block; color: inherit; font: 16px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }
@media (prefers-color-scheme: dark) { :host { --card: #1a211e; --fg: #e6ece8; --muted: #a9b6af; --line: #2e3833;
  --btn: var(--accent); --btn-fg: var(--accent-fg); --warn-bg: #3a2f12; --warn-fg: #f0c869; --err: #ff8a7a; --ok: #7fd9a0; } }
* { box-sizing: border-box; }
/* Text outside the cards follows the host page (apps like CoachCompass set their own dark theme);
   cards carry their own background and foreground. */
.head, .brand, .fine, .legal, .empty { color: inherit; }
.head p, .brand .bn, .fine, .empty { opacity: .78; }
.card { color: var(--fg); }
.compact .card { padding: 16px 18px; gap: 8px; }
.compact .amt { font-size: 32px; }
.compact .wrap, .wrap.compact { gap: 12px; }
.compact .fine { font-size: 12px; }
.compact .head h2 { font-size: 26px; }
.compact .legal a { min-height: 44px; }
.wrap { display: grid; gap: 20px; container-type: inline-size; }
.brand { display: flex; align-items: center; gap: 12px; }
.brand img { width: 44px; height: 44px; border-radius: 10px; object-fit: cover; }
.brand .bn { font-size: 15px; font-weight: 600; }
.head h2 { margin: 0; font-size: clamp(24px, 6vw, 32px); line-height: 1.2; text-wrap: balance; }
.head p { margin: 6px 0 0; }
.banner { background: var(--warn-bg); color: var(--warn-fg); border-radius: 8px; padding: 8px 12px; font-size: 14px; }
/* Stacked by default. Sized from the room the component really has, not the window: the app's page is narrower
   than a desktop window, and auto-fit wrapped three plans into two rows there. */
.grid { display: grid; gap: 16px; grid-template-columns: minmax(0, 1fr); }
@container (min-width: 640px) {
  .grid.cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .grid.cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
.card { background: var(--card); border: 1px solid var(--line); border-radius: 16px; padding: 22px;
  display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; align-content: start; position: relative; }
.card.hl { border-color: var(--accent); box-shadow: 0 0 0 2px var(--accent); }
.tag { position: absolute; top: -12px; left: 18px; background: var(--accent); color: var(--accent-fg);
  font-size: 12px; font-weight: 700; border-radius: 999px; padding: 3px 10px; }
.name { font-size: 18px; font-weight: 600; margin: 0; }
.price { display: flex; align-items: baseline; flex-wrap: wrap; gap: 6px; margin: 0; }
.amt { font-size: 40px; font-weight: 700; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
.per { color: var(--muted); }
.renew { color: var(--muted); font-size: 13px; margin: -6px 0 0; }
.sum { margin: 0; color: var(--muted); font-size: 15px; line-height: 1.45; }
.feat { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; font-size: 15px; line-height: 1.4; }
.feat li { display: grid; grid-template-columns: 18px 1fr; gap: 8px; }
.feat li::before { content: "\\2713"; color: var(--accent); font-weight: 700; }
button, a.btn { min-height: 48px; min-width: 48px; border: 0; border-radius: 12px; background: var(--btn); color: var(--btn-fg);
  font-family: inherit; font-size: 16px; font-weight: 600; line-height: 1.2; cursor: pointer; padding: 0 18px;
  display: inline-flex; align-items: center; justify-content: center; text-decoration: none; }
button.ghost, a.ghost { background: transparent; color: inherit; border: 1px solid currentColor; }
button:focus-visible, a:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
button[disabled] { opacity: .6; cursor: progress; }
.fine { font-size: 13px; line-height: 1.45; margin: 0; }
.legal { display: flex; flex-wrap: wrap; gap: 4px 20px; margin: 0; }
.legal a { color: inherit; min-height: 44px; display: inline-flex; align-items: center; font-size: 14px; text-decoration: underline; }
.actions { display: flex; flex-wrap: wrap; gap: 12px; }
.err { color: var(--err); font-size: 14px; margin: 0; min-height: 1em; }
.ok { color: var(--ok); font-weight: 600; margin: 0; }
.empty { }
.trial { margin: 0; font-weight: 700; color: var(--accent); font-size: 16px; }
.terms { margin: 0; font-size: 13px; line-height: 1.45; color: var(--muted); display: grid; gap: 6px; overflow-wrap: anywhere; }
.terms p { margin: 0; }
.consent { display: grid; grid-template-columns: 24px 1fr; gap: 10px; align-items: start; font-size: 14px; line-height: 1.4; min-height: 44px; cursor: pointer; }
.consent input { width: 22px; height: 22px; margin: 0; accent-color: var(--accent); }
.consent a { color: inherit; text-decoration: underline; }
@media (prefers-reduced-motion: no-preference) { button { transition: opacity .15s; } }`;

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (cents, cur) => new Intl.NumberFormat(undefined, { style: "currency", currency: (cur || "usd").toUpperCase(),
    minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
  const hex = (c) => (/^#[0-9a-f]{6}$/i.test(c || "") ? c : "");
  const lum = (h) => { const n = parseInt(h.slice(1), 16); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255); };
  const fgOn = (h) => ((1.05 / (lum(h) + 0.05)) >= ((lum(h) + 0.05) / 0.055) ? "#ffffff" : "#0b0f0d");
  /* Trial terms come from the server (config/payments/trial.json); nothing about a trial is written here. */
  const introFreeTrial = (prod) => !!(prod && prod.introductoryPrice && Number(prod.introductoryPrice.price) === 0 && prod.introEligibility !== 1);
  const PERIOD = { month: "month", year: "year", week: "week", day: "day" };
  const DISCLOSURE = "Payment is charged to your Apple ID account at confirmation of purchase. The subscription renews automatically " +
    "unless it is canceled at least 24 hours before the end of the current period. Your account is charged for renewal within " +
    "24 hours before the end of the current period. You can manage or cancel in your Apple ID account settings after purchase.";

  class EwPricing extends HTMLElement {
    connectedCallback() {
      if (this._root) return;
      this._root = this.attachShadow({ mode: "open" });
      this._root.innerHTML = `<style>${CSS}</style><div class="wrap" aria-live="polite"><p class="empty">Loading plans…</p></div>`;
      this.load();
    }
    get tenant() { return this.getAttribute("tenant") || ""; }
    get demo() { return this.getAttribute("demo-store") === "ios"; }
    get kit() { return this.storeKit || (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.NativePurchases) || null; }
    get isIos() { return this.demo || !!(window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform() === "ios"); }
    get storeMode() { return this.getAttribute("store") === "required" || (this.getAttribute("store") !== "off" && this.isIos); }
    url(kind, path) {
      const own = this.getAttribute(`${kind}-url`);
      if (own) return own;
      const base = (this.getAttribute("api-base") || "/api/v1/payments").replace(/\/$/, "");
      return `${base}/${encodeURIComponent(this.tenant)}/${path || kind}`;
    }
    async load() {
      const wrap = this._root.querySelector(".wrap");
      try {
        let data;
        const demoJson = this.getAttribute("demo-json");
        if (this.demo && demoJson) data = JSON.parse(demoJson);
        else {
          const r = await fetch(this.url("plans"), { headers: { Accept: "application/json" }, credentials: "same-origin" });
          if (!r.ok) throw new Error(`plans ${r.status}`);
          data = await r.json();
        }
        this.data = data;
        this.theme(data.brand || {});
        if (this.storeMode) await this.loadStore(data);
        this.render(data);
      } catch (e) {
        wrap.innerHTML = `<p class="empty">Plans are unavailable right now. Please try again shortly.</p>`;
      }
    }
    theme(b) {
      const s = this.style, brand = hex(b.brand_color), accent = hex(b.accent_color);
      if (brand) { s.setProperty("--brand", brand); s.setProperty("--brand-fg", fgOn(brand)); }
      if (accent) { s.setProperty("--accent", accent); s.setProperty("--accent-fg", fgOn(accent)); }
    }
    logoUrl(b) {
      if (!b.logo_path) return "";
      // logo_path is the API-internal route ("/v1/payments/<t>/brand/logo"); the public plans URL
      // may sit behind a proxy prefix ("/api/v1/payments/..."), so resolve the tail relative to the
      // plans URL instead of the origin (2026-11-03: /upgrade showed a broken logo on CoachCompass).
      const tail = String(b.logo_path).replace(/^.*\/payments\/[^/]+\//, "");
      try { return new URL(tail, new URL(this.url("plans"), location.href)).href; } catch (e) { return ""; }
    }
    /* ---------- StoreKit (store mode) ---------- */
    async loadStore(data) {
      this.products = {};
      // A web-only plan has no App Store product, so it must never reach the iPhone purchase screen.
      Object.keys(data.plans || {}).forEach((k) => { if (data.plans[k].web_only) delete data.plans[k]; });
      const ids = Object.values(data.plans || {}).map((p) => p.lookup_key).filter(Boolean);
      if (this.demo) {
        Object.values(data.plans || {}).forEach((p) => { this.products[p.lookup_key] = { identifier: p.lookup_key, priceString: money(p.unit_amount, p.currency) }; });
        return;
      }
      if (!this.kit) { this.storeError = "Purchases are unavailable in this build."; return; }
      try {
        const r = await this.kit.getProducts({ productIdentifiers: ids, productType: "subs" });
        (r.products || []).forEach((p) => { this.products[p.identifier] = p; });
      } catch (e) { this.storeError = "Could not load App Store prices. Please try again."; }
    }
    accountContext() {
      return { member: this.getAttribute("client-ref"), token: this.getAttribute("account-token") };
    }
    assertAccount(context) {
      if (context.member !== this.getAttribute("client-ref") || context.token !== this.getAttribute("account-token")) {
        const error = new Error("Your signed-in account changed. Open billing again to continue.");
        error.accountRequired = true; throw error;
      }
    }
    async authorizeStoreMember(context) {
      try {
        if (!context.member || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(context.token || "") || typeof this.getAuthHeaders !== "function") {
          throw new Error("Sign in again to continue.");
        }
        await this.memberHeaders();
        this.assertAccount(context);
      } catch {
        const error = new Error("Sign in again and reopen billing to continue.");
        error.accountRequired = true; throw error;
      }
    }
    async postVerify(jws, context = this.accountContext()) {
      if (Array.isArray(jws) && jws.length > 10) {
        const responses = [];
        for (let start = 0; start < jws.length; start += 10) responses.push(await this.postVerify(jws.slice(start, start + 10), context));
        const last = responses[responses.length - 1];
        return { ...last, active: responses.some((response) => response.active), transactions: responses.flatMap((response) => response.transactions || []) };
      }
      const body = Array.isArray(jws) ? { signed_transactions: jws } : { signed_transaction: jws };
      body.client_reference_id = context.member || null;
      const headers = await this.memberHeaders();
      this.assertAccount(context);
      const r = await fetch(this.url("verify", "apple/verify"), { method: "POST", credentials: "same-origin",
        headers, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.detail || `verify ${r.status}`);
      return j;
    }
    // Finish a StoreKit transaction only after the server has verified it, so a failed verify is
    // redelivered by Apple instead of being lost (apps set autoFinishTransactions: false).
    async finish(txs) {
      const kit = this.kit;
      if (!kit || typeof kit.finishTransaction !== "function") return;
      for (const tx of [].concat(txs || [])) {
        const id = tx && (tx.transactionId || tx.id);
        if (id) { try { await kit.finishTransaction({ transactionId: String(id) }); } catch (e) { /* retried on next launch */ } }
      }
    }
    async verifyAndFinish(txs, context = this.accountContext()) {
      const list = [].concat(txs || []).filter((tx) => tx && tx.jwsRepresentation);
      if (!list.length) return null;
      this.assertAccount(context);
      const res = await this.postVerify(list.length === 1 ? list[0].jwsRepresentation : list.map((tx) => tx.jwsRepresentation), context);
      this.assertAccount(context);
      // HTTP 200 may contain partial rejection. Only the server's individually acknowledged IDs can finish.
      const acknowledged = new Set((res.transactions || [res]).map((tx) => String(tx.verified_transaction_id || "")).filter(Boolean));
      const verified = list.filter((tx) => acknowledged.has(String(tx.transactionId || tx.id || "")));
      if (!verified.length) throw new Error("Transaction verification needs attention. Use Restore Purchases to retry.");
      await this.finish(verified);
      return { ...res, verifiedCount: verified.length, rejectedCount: list.length - verified.length };
    }
    async recoverUnfinished() {
      const kit = this.kit;
      if (!kit || typeof kit.getUnfinishedTransactions !== "function") return;
      try {
        const out = await kit.getUnfinishedTransactions();
        const txs = (out && (out.transactions || out.purchases)) || [];
        // One at a time: a refused transaction must not keep the others unfinished.
        for (const tx of txs) { try { await this.verifyAndFinish(tx); } catch (e) { /* stays unfinished; retried next launch */ } }
      } catch (e) { /* the next launch retries */ }
    }
    async purchase(btn) {
      if (this.hasAttribute("purchase-disabled") || this.hasAttribute("buy-disabled")) return;
      if (this.hasAttribute("require-account") && !this.getAttribute("account-token")) return;
      const err = btn.closest(".card").querySelector(".err"), plan = this.data.plans[btn.dataset.plan];
      btn.disabled = true; err.textContent = "";
      try {
        let res;
        if (this.demo) { await new Promise((ok) => setTimeout(ok, 600)); res = { plan: btn.dataset.plan, active: true }; }
        else {
          const context = this.accountContext();
          await this.authorizeStoreMember(context);
          const tx = await this.kit.purchaseProduct({ productIdentifier: plan.lookup_key, productType: "subs", quantity: 1,
            autoAcknowledgePurchases: false, appAccountToken: context.token });
          if (!tx || !tx.jwsRepresentation) throw new Error("no signed transaction");
          res = await this.verifyAndFinish(tx, context);
        }
        if (!res.active) throw new Error("not active");
        this.dispatchEvent(new CustomEvent("ew-purchased", { detail: res, bubbles: true, composed: true }));
        this.done(`You're subscribed to ${plan.label || btn.dataset.plan}. Thank you!`);
      } catch (e) {
        const cancelled = /cancel/i.test(String(e && (e.message || e.code || e)));
        const pending = /pending/i.test(String(e && (e.message || e.code || e)));
        err.textContent = cancelled ? "" : e && e.accountRequired ? "Please sign in again and reopen billing to continue." : pending ?
          "Your purchase is pending approval. Access updates after Apple approves it; you can also use Restore Purchases." :
          "The purchase needs attention. If Apple charged you, use Restore Purchases to refresh your access.";
        btn.disabled = false;
      }
    }
    // Also used by the Apple platforms web kit outside this screen (for example, Settings).
    async restoreTransactions() {
      const context = this.accountContext();
      await this.authorizeStoreMember(context);
      await this.kit.restorePurchases();
      const { purchases } = await this.kit.getPurchases({ productType: "subs", onlyCurrentEntitlements: false,
        // SDK 8.9.6 compares against Swift UUID.uuidString case-sensitively (canonical uppercase).
        appAccountToken: context.token.toUpperCase() });
      this.assertAccount(context);
      const found = (purchases || []).filter((p) => p && p.jwsRepresentation);
      if (!found.length) return { active: false, count: 0 };
      const res = await this.verifyAndFinish(found, context);
      return { ...res, count: res.verifiedCount };
    }
    async restore(btn) {
      if (this.hasAttribute("purchase-disabled")) return;
      if (this.hasAttribute("require-account") && !this.getAttribute("account-token")) return;
      const out = this._root.querySelector(".restore-msg");
      btn.disabled = true; out.className = "fine restore-msg"; out.textContent = "Restoring…";
      try {
        let res = { active: this.demo, count: 0 };
        if (!this.demo) {
          res = await this.restoreTransactions();
          if (!res.count) { out.textContent = "No previous purchases were found for this Apple ID."; btn.disabled = false; return; }
        }
        this.dispatchEvent(new CustomEvent("ew-restored", { detail: res, bubbles: true, composed: true }));
        if (res.active) this.done("Your subscription has been restored.");
        else { out.textContent = "Your previous subscription is no longer active."; btn.disabled = false; }
      } catch (e) { out.className = "err restore-msg"; out.textContent = e && e.accountRequired ?
        "Please sign in again and reopen billing to restore purchases." : "Restore failed. Please try again."; btn.disabled = false; }
    }
    done(msg) {
      const wrap = this._root.querySelector(".wrap");
      wrap.insertAdjacentHTML("afterbegin", `<p class="ok" role="status">${esc(msg)}</p>`);
      wrap.querySelectorAll("button[data-plan]").forEach((b) => { b.disabled = true; });
    }
    /* ---------- render ---------- */
    /* The trial terms to show for a plan: web wording on the web, App Store wording only when StoreKit
       reports a free-trial introductory offer for this Apple ID (never claim a trial Apple will not give). */
    trialFor(p, store) {
      if (!p.trial) return null;
      if (!store) return p.trial.web || null;
      return (introFreeTrial((this.products || {})[p.lookup_key]) || this.demo) ? (p.trial.ios || null) : null;
    }
    header(data, store, hasTrial) {
      const b = data.brand || {}, logo = this.logoUrl(b), name = b.name || data.label || "";
      const firstTrial = Object.values(data.plans || {}).map((p) => p.trial && (p.trial.web || p.trial.ios)).find(Boolean) || {};
      const days = (data.trial || {}).trial_days || firstTrial.trial_days;
      const sub = hasTrial
        ? (store ? `Try every feature free for ${days} days. Cancel any time in your Apple ID settings.`
                 : `Try every feature free for ${days} days. Add a card to start; you are not charged until the trial ends, and you can cancel any time.`)
        : (store ? "Cancel any time in your Apple ID settings." : "Cancel any time. You pay on Stripe's secure checkout.");
      return `${logo || name ? `<div class="brand">${logo ? `<img src="${esc(logo)}" alt="" width="44" height="44">` : ""}<span class="bn">${esc(name)}</span></div>` : ""}
        <div class="head"><h2>Choose your ${esc(data.label || name)} plan</h2><p>${esc(sub)}</p></div>`;
    }
    /* The Terms a web buyer agrees to: the app's own page. brand.terms_url is the App Store link, used on iPhone only. */
    webTerms(data, tr) { return (tr && tr.terms_url) || (data.trial && data.trial.terms_url) || (data.brand || {}).terms_url || ""; }
    legal(b, store, data) {
      const link = (u, t) => (u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>` : "");
      const terms = store ? link(b.terms_url, b.terms_label || "Terms of Use") : link(this.webTerms(data), "Terms of Use");
      return `<p class="legal">${terms}${link(b.privacy_url, "Privacy Policy")}</p>`;
    }
    /* A free plan is shown for comparison and sold nowhere: no button, and not a section.card, which means a paid plan. */
    freeCard(free, cur) {
      return `<article class="card" aria-label="${esc(free.label)} plan">
          <p class="name">${esc(free.label)}</p>
          <p class="price"><span class="amt">${esc(money(0, cur))}</span></p>
          ${free.summary ? `<p class="sum">${esc(free.summary)}</p>` : ""}
          <ul class="feat" aria-label="Included in ${esc(free.label)}">${(free.highlights || []).map((h) => `<li>${esc(h)}</li>`).join("")}</ul>
        </article>`;
    }
    /* Web only: Apple's own purchase sheet takes the agreement on iPhone. Never pre-ticked. */
    consentBox(id, p, tr, shown, per, data) {
      const url = this.webTerms(data, tr), link = url ? ` and the <a href="${esc(url)}" target="_blank" rel="noopener">Terms</a>` : "";
      const what = tr ? "the free-trial and automatic renewal terms above" : (p.interval ? `automatic renewal at ${esc(shown)} a ${per} until I cancel` : "these terms");
      return `<label class="consent"><input type="checkbox" data-consent="${esc(id)}"><span>I agree to ${what}${link}.</span></label>`;
    }
    render(data) {
      const wrap = this._root.querySelector(".wrap"), store = this.storeMode, b = data.brand || {};
      const plans = Object.entries(data.plans || {}).sort((a, c) => a[1].unit_amount - c[1].unit_amount);
      const hl = this.getAttribute("highlight") || (plans.length > 1 ? plans[plans.length - 1][0] : "");
      const price = (p) => (store ? ((this.products || {})[p.lookup_key] || {}).priceString : money(p.unit_amount, p.currency));
      const anyTrial = plans.some(([, p]) => this.trialFor(p, store));
      const allTrial = plans.length > 0 && plans.every(([, p]) => this.trialFor(p, store)); // the page header speaks for every plan
      const free = data.free_plan && (data.free_plan.highlights || []).length ? data.free_plan : null;
      const count = plans.length + (free ? 1 : 0), cur = ((plans[0] || [])[1] || {}).currency;
      const cards = plans.map(([id, p]) => {
        const shown = price(p), per = PERIOD[p.interval] || "month", tr = this.trialFor(p, store);
        return `<section class="card${id === hl ? " hl" : ""}" aria-label="${esc(p.label)} plan">
            ${id === hl ? `<span class="tag">Most popular</span>` : ""}
            <p class="name">${esc(p.label || id)}</p>
            ${tr ? `<p class="trial">${esc(tr.trial_days)}-day free trial, every feature included</p>` : ""}
            ${shown ? `<p class="price"><span class="amt">${esc(shown)}</span><span class="per">/ ${per}${tr ? " after the trial" : ""}</span></p>
              ${store || (!tr && p.interval) ? `<p class="renew">Auto-renews every ${per} until canceled.</p>` : ""}` : `<p class="price per">Price unavailable</p>`}
            ${p.summary ? `<p class="sum">${esc(p.summary)}</p>` : ""}
            ${(p.highlights || []).length ? `<ul class="feat" aria-label="Included in ${esc(p.label || id)}">${p.highlights.map((h) => `<li>${esc(h)}</li>`).join("")}</ul>` : ""}
            ${tr ? `<div class="terms" data-terms="${esc(id)}">${tr.lines.map((l) => `<p>${esc(l)}</p>`).join("")}</div>` : ""}
            ${!store && (this.hasAttribute("require-consent") || (tr ? tr.consent_required : (data.trial || {}).consent_required !== false)) ? this.consentBox(id, p, tr, shown, per, data) : ""}
            <button type="button" data-plan="${esc(id)}"${shown ? "" : " disabled"}>${tr ? `Start ${esc(tr.trial_days)}-day free trial` : `${store ? "Subscribe" : "Subscribe to"} ${store ? "" : esc(p.label || id)}`}</button>
            <p class="err" role="alert"></p>
          </section>`;
      }).join("");
      const body = this.storeError ? `<p class="empty" role="alert">${esc(this.storeError)}</p>`
        : plans.length ? `<div class="grid cols-${Math.min(count, 3)}">${free ? this.freeCard(free, cur) : ""}${cards}</div>` : `<p class="empty">No plans are published yet.</p>`;
      wrap.classList.toggle("compact", store);
      wrap.innerHTML = `${this.header(data, store, allTrial)}
        ${!store && data.mode === "test" ? (this.hasAttribute("debug")
          ? `<div class="banner">Test mode: no real charge. Use card 4242 4242 4242 4242.</div>`
          : `<div class="banner">Payments are in preview: no real charge is made yet.</div>`) : ""}
        ${body}
        ${store ? `<p class="fine">${esc(DISCLOSURE)}</p>
          <div class="actions"><button type="button" class="ghost" data-restore>Restore Purchases</button></div>
          <p class="fine restore-msg" role="status"></p>`
          : `<p class="fine">${anyTrial ? "Your card is required to start the trial but is not charged until it ends. " : ""}Card, Apple Pay, Google Pay and Link where your device supports them. Prices in ${esc(((plans[0] || [])[1] || {}).currency || "usd").toUpperCase()}; tax may apply at checkout.</p>`}
        ${this.legal(b, store, data)}`;
      wrap.querySelectorAll("button[data-plan]").forEach((x) => x.addEventListener("click", () => (store ? this.purchase(x) : this.checkout(x))));
      if (this.hasAttribute("purchase-disabled")) {
        wrap.querySelectorAll("button[data-plan], button[data-restore]").forEach((button) => { button.disabled = true; });
      }
      if (this.hasAttribute("buy-disabled")) wrap.querySelectorAll("button[data-plan]").forEach((button) => { button.disabled = true; });
      const r = wrap.querySelector("[data-restore]");
      if (r) r.addEventListener("click", () => this.restore(r));
      if (store && !this.demo && this.kit && this.kit.addListener && !this._listening) {
        this._listening = true; // renewals and purchases finished outside this screen (Ask to Buy, offer codes)
        this.kit.addListener("transactionUpdated", (tx) => { if (tx && tx.jwsRepresentation) this.verifyAndFinish(tx).catch(() => {}); });
        this.recoverUnfinished();
      }
    }
    async memberHeaders() {
      const headers = { "Content-Type": "application/json", Accept: "application/json" };
      if (typeof this.getAuthHeaders === "function") {
        const supplied = await this.getAuthHeaders();
        const bearer = supplied && supplied.Authorization;
        if (typeof bearer !== "string" || !/^Bearer [^\r\n]+$/.test(bearer)) throw new Error("Sign in again to continue.");
        headers.Authorization = bearer;
      }
      return headers;
    }

    async checkout(btn) {
      if (this.hasAttribute("purchase-disabled") || this.hasAttribute("buy-disabled")) return;
      const err = btn.parentElement.querySelector(".err");
      const box = btn.parentElement.querySelector("input[data-consent]");
      err.textContent = "";
      if (box && !box.checked) { // affirmative consent to the renewal terms (California ARL): never pre-ticked
        err.textContent = "Please tick the box to agree to the terms.";
        box.focus();
        return;
      }
      btn.disabled = true;
      try {
        const r = await fetch(this.url("checkout"), {
          method: "POST", credentials: "same-origin",
          headers: await this.memberHeaders(),
          body: JSON.stringify({ plan: btn.dataset.plan, customer_email: this.getAttribute("email") || null,
                                 client_reference_id: this.getAttribute("client-ref") || null, consent: !!(box && box.checked) }),
        });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.url) throw new Error(j.detail || `checkout ${r.status}`);
        if (new URL(j.url).host !== "checkout.stripe.com") throw new Error("unexpected checkout address");
        this.dispatchEvent(new CustomEvent("ew-checkout", { detail: { plan: btn.dataset.plan, id: j.id }, bubbles: true }));
        window.location.assign(j.url);
      } catch (e) {
        err.textContent = "Checkout could not start. Please try again.";
        btn.disabled = false;
      }
    }
  }
  if (!customElements.get("ew-pricing")) customElements.define("ew-pricing", EwPricing);
})();
