/* ============================================================
   RECLAIM — Dental Growth AI · app.js (self-contained)
   ============================================================ */
(function () {
  "use strict";
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- toast ---------- */
  const toastWrap = $("#toasts");
  function toast({ title, msg = "", type = "ok", icon } = {}) {
    const ic = icon || (type === "err" ? "i-x" : "i-check");
    const t = document.createElement("div");
    t.className = "toast toast--" + type;
    t.setAttribute("role", type === "err" ? "alert" : "status");
    t.innerHTML = `<span class="toast__ic"><svg class="ic"><use href="#${ic}"/></svg></span><div><strong>${title}</strong>${msg ? `<small>${msg}</small>` : ""}</div>`;
    toastWrap.appendChild(t);
    requestAnimationFrame(() => t.classList.add("is-in"));
    setTimeout(() => { t.classList.remove("is-in"); setTimeout(() => t.remove(), 450); }, 4000);
  }

  /* ---------- nav: sticky, burger, scrollspy, theme ---------- */
  const nav = $("#nav");
  const onScroll = () => nav.classList.toggle("is-stuck", window.scrollY > 8);
  onScroll(); window.addEventListener("scroll", onScroll, { passive: true });

  const burger = $("#navBurger"), navLinks = $("#navLinks");
  burger.addEventListener("click", () => {
    const open = navLinks.classList.toggle("is-open");
    burger.setAttribute("aria-expanded", String(open));
    burger.innerHTML = `<svg class="ic"><use href="#${open ? "i-x" : "i-menu"}"/></svg>`;
  });
  navLinks.addEventListener("click", (e) => {
    if (e.target.tagName === "A") {
      navLinks.classList.remove("is-open");
      burger.setAttribute("aria-expanded", "false");
      burger.innerHTML = `<svg class="ic"><use href="#i-menu"/></svg>`;
    }
  });

  const spyLinks = $$(".nav__links a");
  const sections = spyLinks.map((a) => $(a.getAttribute("href"))).filter(Boolean);
  if (sections.length) {
    const spy = new IntersectionObserver((ents) => {
      ents.forEach((en) => {
        if (en.isIntersecting) {
          const id = "#" + en.target.id;
          spyLinks.forEach((a) => a.classList.toggle("is-active", a.getAttribute("href") === id));
        }
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    sections.forEach((s) => spy.observe(s));
  }

  const root = document.documentElement, themeToggle = $("#themeToggle");
  const savedTheme = localStorage.getItem("fullchair-theme");
  if (savedTheme) root.setAttribute("data-theme", savedTheme);
  themeToggle.addEventListener("click", () => {
    const next = root.getAttribute("data-theme") === "light" ? "dark" : "light";
    root.setAttribute("data-theme", next);
    localStorage.setItem("fullchair-theme", next);
    $('meta[name="theme-color"]').setAttribute("content", next === "light" ? "#F7F3EA" : "#14110B");
  });

  $("#announceClose").addEventListener("click", () => $("#announce").classList.add("is-hidden"));
  $("#year").textContent = new Date().getFullYear();
  $("#scrollScripts").addEventListener("click", () =>
    $("#scripts").scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth" })
  );

  /* ---------- reveal on scroll ---------- */
  const revealEls = $$(".section__head,.leak,.pillar,.step,.insurance__copy,.flow,.tabs,.msg-grid,.results__copy,.roi-card,.plan,.quote,.faq__item,.cta-final__inner,.marquee-sec");
  if (!prefersReduced) {
    revealEls.forEach((el, i) => { el.classList.add("reveal"); el.style.transitionDelay = (i % 4) * 65 + "ms"; });
    const ro = new IntersectionObserver((ents, obs) => {
      ents.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("is-in"); obs.unobserve(en.target); } });
    }, { threshold: 0.1, rootMargin: "0px 0px -40px 0px" });
    revealEls.forEach((el) => ro.observe(el));
  }

  /* ---------- counters ---------- */
  function animateCount(el) {
    const target = parseFloat(el.dataset.count), suffix = el.dataset.suffix || "", dur = 1400, start = performance.now();
    (function tick(now) {
      const p = Math.min((now - start) / dur, 1), eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased).toLocaleString("en-US") + suffix;
      if (p < 1) requestAnimationFrame(tick);
    })(start);
  }
  const co = new IntersectionObserver((ents, obs) => {
    ents.forEach((en) => {
      if (en.isIntersecting) {
        if (prefersReduced) en.target.textContent = parseFloat(en.target.dataset.count).toLocaleString("en-US") + (en.target.dataset.suffix || "");
        else animateCount(en.target);
        obs.unobserve(en.target);
      }
    });
  }, { threshold: 0.5 });
  $$("[data-count]").forEach((el) => co.observe(el));

  /* ============================================================
     NO-SHOW LOSS CALCULATOR (interactive hero)
     ============================================================ */
  const sAppts = $("#sAppts"), sValue = $("#sValue"), sNoshow = $("#sNoshow");
  const oAppts = $("#oAppts"), oValue = $("#oValue"), oNoshow = $("#oNoshow");
  const calcNum = $("#calcMonthly"), calcLost = $("#calcLost"), calcRoi = $("#calcRoi");
  const cmpNow = $("#cmpNow"), cmpAfter = $("#cmpAfter");
  const barBad = $(".cmp__bar--bad"), barGood = $(".cmp__bar--good");
  const FEE = 20000;     // monthly fee, KSh
  const REDUCE = 0.6;    // reminders + confirmations cut no-shows by ~60%
  const kes = (n) => "KSh " + Math.round(n).toLocaleString("en-US");

  function sliderFill(input) {
    const min = +input.min, max = +input.max, val = +input.value;
    input.style.setProperty("--fill", ((val - min) / (max - min)) * 100 + "%");
  }

  let calcAnim = null, calcTimer = null;
  function compute() {
    const a = +sAppts.value, v = +sValue.value, ns = +sNoshow.value / 100;
    const noShowsNow = a * ns;        // empty chairs / month today
    const lost = noShowsNow * v;       // money walking out
    const recovered = lost * REDUCE;   // what reminders win back
    const after = noShowsNow * (1 - REDUCE);
    return { lost, recovered, noShowsNow, after };
  }
  function roundTo(n, step) { return Math.round(n / step) * step; }

  function render(animate) {
    oAppts.textContent = (+sAppts.value).toLocaleString("en-US");
    oValue.textContent = kes(+sValue.value);
    oNoshow.textContent = sNoshow.value + "%";
    [sAppts, sValue, sNoshow].forEach(sliderFill);

    const r = compute();
    const monthly = roundTo(r.recovered, 1000);
    calcLost.textContent = kes(roundTo(r.lost, 1000));
    calcRoi.textContent = (monthly / FEE).toFixed(1) + "×";
    cmpNow.textContent = Math.round(r.noShowsNow) + "/mo";
    cmpAfter.textContent = Math.round(r.after) + "/mo";
    barBad.style.setProperty("--w", "100%");
    barGood.style.setProperty("--w", (r.noShowsNow ? (r.after / r.noShowsNow) * 100 : 0) + "%");

    // animate big number — setTimeout fallback keeps the final value correct
    // even if rAF is throttled (e.g. backgrounded tab).
    if (calcAnim) cancelAnimationFrame(calcAnim);
    if (calcTimer) clearTimeout(calcTimer);
    const from = parseInt(calcNum.textContent.replace(/[^0-9]/g, ""), 10) || 0;
    if (prefersReduced || !animate || from === monthly) { calcNum.textContent = monthly.toLocaleString("en-US"); return; }
    const start = performance.now(), dur = 500;
    const step = (now) => {
      const pr = Math.min((now - start) / dur, 1), e = 1 - Math.pow(1 - pr, 3);
      calcNum.textContent = Math.round(from + (monthly - from) * e).toLocaleString("en-US");
      if (pr < 1) calcAnim = requestAnimationFrame(step);
    };
    calcAnim = requestAnimationFrame(step);
    calcTimer = setTimeout(() => { if (calcAnim) cancelAnimationFrame(calcAnim); calcNum.textContent = monthly.toLocaleString("en-US"); }, dur + 250);
  }
  [sAppts, sValue, sNoshow].forEach((s) => s.addEventListener("input", () => render(true)));
  render(false);
  // first reveal animation when hero in view
  const heroCalcObs = new IntersectionObserver((ents, obs) => {
    ents.forEach((en) => { if (en.isIntersecting) { render(true); obs.disconnect(); } });
  }, { threshold: 0.3 });
  heroCalcObs.observe($("#calc"));

  /* ============================================================
     SCRIPT TABS + COPY
     ============================================================ */
  const tabs = $$(".tab"), panels = $$(".tabpanel");
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      tabs.forEach((t) => { t.classList.remove("is-active"); t.setAttribute("aria-selected", "false"); });
      tab.classList.add("is-active"); tab.setAttribute("aria-selected", "true");
      const key = tab.dataset.tab;
      panels.forEach((p) => {
        const on = p.dataset.panel === key;
        p.classList.toggle("is-active", on);
        p.hidden = !on;
      });
    });
  });

  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-copy]");
    if (!btn) return;
    const bubble = btn.closest(".bubble");
    const text = bubble.querySelector("[data-copytext]").textContent.trim();
    const done = () => {
      const orig = btn.innerHTML;
      btn.classList.add("is-done");
      btn.innerHTML = `<svg class="ic"><use href="#i-check"/></svg> Copied`;
      toast({ title: "Message copied", msg: "Paste it anywhere — swap the {fields}." });
      setTimeout(() => { btn.classList.remove("is-done"); btn.innerHTML = orig; }, 1800);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else fallbackCopy(text, done);
  });
  function fallbackCopy(text, cb) {
    const ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); cb(); } catch (e) { toast({ title: "Couldn't copy", type: "err" }); }
    ta.remove();
  }

  /* ============================================================
     DEMO MODAL
     ============================================================ */
  const modal = $("#demoModal"), dmBody = $("#dmBody");
  let lastFocus = null;

  function formHTML() {
    return `
      <div class="dm__head">
        <span class="eyebrow"><svg class="ic"><use href="#i-phone"/></svg> Free 10-min call</span>
        <h2>See how many no-shows you can stop.</h2>
        <p>A quick 10-minute call. We'll look at your numbers and show you what fewer no-shows is worth for your clinic — no pressure, no jargon.</p>
      </div>
      <div class="dm__perks">
        <span><svg class="ic"><use href="#i-check"/></svg> 10 minutes</span>
        <span><svg class="ic"><use href="#i-check"/></svg> No app to install</span>
        <span><svg class="ic"><use href="#i-check"/></svg> Real numbers</span>
      </div>
      <form id="demoForm" novalidate>
        <div class="field">
          <label for="dName">Your name</label>
          <input id="dName" type="text" autocomplete="name" placeholder="Dr. Aisha Mwangi">
          <span class="field__err" data-err="dName"></span>
        </div>
        <div class="field">
          <label for="dPractice">Clinic name</label>
          <input id="dPractice" type="text" autocomplete="organization" placeholder="Westlands Dental Clinic">
          <span class="field__err" data-err="dPractice"></span>
        </div>
        <div class="field-row">
          <div class="field">
            <label for="dEmail">Email</label>
            <input id="dEmail" type="email" autocomplete="email" placeholder="you@clinic.co.ke">
            <span class="field__err" data-err="dEmail"></span>
          </div>
          <div class="field">
            <label for="dPhone">Phone</label>
            <input id="dPhone" type="tel" inputmode="tel" autocomplete="tel" placeholder="07xx xxx xxx">
            <span class="field__err" data-err="dPhone"></span>
          </div>
        </div>
        <div class="field">
          <label for="dSize">How many patients do you see a month?</label>
          <select id="dSize">
            <option value="">Select a range…</option>
            <option>Under 100</option><option>100–250</option><option>250–500</option><option>500+</option>
          </select>
          <span class="field__err" data-err="dSize"></span>
        </div>
        <button class="btn btn--primary btn--block btn--lg" type="submit">Book my call <svg class="ic"><use href="#i-arrow"/></svg></button>
      </form>`;
  }

  function openModal() {
    lastFocus = document.activeElement;
    dmBody.innerHTML = formHTML();
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("no-scroll");
    bindForm();
    setTimeout(() => $("#dName")?.focus(), 80);
  }
  function closeModal() {
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("no-scroll");
    if (lastFocus) lastFocus.focus();
  }
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-demo]")) { e.preventDefault(); openModal(); }
    else if (e.target.closest("[data-close]") && e.target.closest("#demoModal")) closeModal();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && modal.classList.contains("is-open")) closeModal(); });

  function bindForm() {
    const form = $("#demoForm");
    if (!form) return;
    const fields = ["dName", "dPractice", "dEmail", "dPhone", "dSize"];
    const setErr = (id, msg) => {
      const f = $("#" + id).closest(".field");
      const err = form.querySelector(`[data-err="${id}"]`);
      f.classList.toggle("is-invalid", !!msg);
      if (err) err.textContent = msg || "";
    };
    fields.forEach((id) => $("#" + id).addEventListener("input", () => setErr(id, "")));

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      let ok = true;
      const val = (id) => $("#" + id).value.trim();
      if (!val("dName")) { setErr("dName", "Please enter your name"); ok = false; }
      if (!val("dPractice")) { setErr("dPractice", "Please enter your clinic"); ok = false; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val("dEmail"))) { setErr("dEmail", "Enter a valid email"); ok = false; }
      if (!/^[+]?[\d\s()-]{7,}$/.test(val("dPhone"))) { setErr("dPhone", "Enter a valid phone"); ok = false; }
      if (!val("dSize")) { setErr("dSize", "Pick a range"); ok = false; }
      if (!ok) { form.querySelector(".is-invalid input,.is-invalid select")?.focus(); return; }

      const CONTACT_EMAIL = "vengencecalled@proton.me";
      const name = val("dName");
      const lead = { name, clinic: val("dPractice"), email: val("dEmail"), phone: val("dPhone"), size: val("dSize") };
      try {
        const all = JSON.parse(localStorage.getItem("fullchair-demos") || "[]");
        all.push({ ...lead, at: Date.now() });
        localStorage.setItem("fullchair-demos", JSON.stringify(all));
      } catch (e) {}

      // Build an email to ourselves with the lead details pre-filled.
      const subject = `New booking — ${lead.clinic || "FullChair website"}`;
      const body =
        `New booking request from the FullChair website:\n\n` +
        `Name: ${lead.name}\n` +
        `Clinic: ${lead.clinic}\n` +
        `Email: ${lead.email}\n` +
        `Phone: ${lead.phone}\n` +
        `Patients per month: ${lead.size}\n`;
      const mailto = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

      const btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      btn.innerHTML = `<span class="spinner"></span> Opening email…`;
      setTimeout(() => {
        dmBody.innerHTML = `
          <div class="dm__success">
            <div class="dm__check"><svg class="ic"><use href="#i-check"/></svg></div>
            <h3>Almost there, ${name.split(" ").slice(-1)[0] || "there"}! 🎉</h3>
            <p>Your email app is opening with your details ready — just hit send and we'll reply within a day.</p>
            <div class="dm__next">
              <div><svg class="ic"><use href="#i-mail"/></svg> Or email us directly: ${CONTACT_EMAIL}</div>
              <div><svg class="ic"><use href="#i-trend"/></svg> We'll work out your no-show numbers</div>
              <div><svg class="ic"><use href="#i-clock"/></svg> The call takes just 10 minutes</div>
            </div>
            <a class="btn btn--primary btn--block btn--lg" href="${mailto}">Open my email <svg class="ic"><use href="#i-mail"/></svg></a>
            <button class="btn btn--ghost btn--block" data-close style="margin-top:.6rem">Done</button>
          </div>`;
        // trigger the mail client without navigating the page away
        const a = document.createElement("a");
        a.href = mailto; a.style.display = "none";
        document.body.appendChild(a); a.click(); a.remove();
        toast({ title: "Email ready ✓", msg: "Hit send in your mail app to reach us." });
      }, 900);
    });
  }
})();
