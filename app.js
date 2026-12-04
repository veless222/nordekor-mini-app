(() => {
  "use strict";
  const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
  const steps = Array.from(document.querySelectorAll(".step"));
  const progress = document.getElementById("progress");
  const fallback = document.getElementById("fallback");
  const fallbackBtn = document.getElementById("fallbackBtn");
  const browserNote = document.getElementById("browserNote");
  const state = { step: 0, name: "", company: "", process: "", contact: "", consent: false, topics: [] };
  const TOTAL = 6;
  const SUCCESS = 6;

  if (tg) {
    tg.ready();
    tg.expand();
    try { tg.setHeaderColor("#0f1115"); tg.setBackgroundColor("#0f1115"); } catch (e) {}
    if (tg.themeParams) {
      const p = tg.themeParams;
      const root = document.documentElement.style;
      if (p.bg_color) root.setProperty("--bg", p.bg_color);
      if (p.secondary_bg_color) root.setProperty("--panel", p.secondary_bg_color);
      if (p.text_color) root.setProperty("--text", p.text_color);
      if (p.hint_color) root.setProperty("--muted", p.hint_color);
      if (p.link_color) root.setProperty("--link", p.link_color);
    }
    if (tg.BackButton) tg.BackButton.onClick(() => go(state.step - 1));
  } else {
    browserNote.hidden = false;
  }

  for (let i = 0; i < TOTAL; i++) {
    const dot = document.createElement("i");
    progress.appendChild(dot);
  }

  const $ = (id) => document.getElementById(id);
  const nameEl = $("name"), companyEl = $("company"), processEl = $("process"), contactEl = $("contact"), consentEl = $("consent");

  function haptic(type) {
    try { if (tg && tg.HapticFeedback) tg.HapticFeedback.impactOccurred(type || "light"); } catch (e) {}
  }

  function setStep(n) {
    state.step = Math.max(0, Math.min(SUCCESS, n));
    steps.forEach((el, i) => { el.hidden = i !== state.step; });
    Array.from(progress.children).forEach((el, i) => { el.classList.toggle("on", i <= state.step); });
    if (tg && tg.BackButton) {
      if (state.step > 0 && state.step < SUCCESS) tg.BackButton.show(); else tg.BackButton.hide();
    }
    if (state.step === 5) renderSummary();
    updateMain();
  }

  function sync() {
    state.name = nameEl.value.trim();
    state.company = companyEl.value.trim();
    state.process = processEl.value.trim();
    state.contact = contactEl.value.trim();
    state.consent = consentEl.checked;
    updateMain();
  }

  function valid() {
    if (state.step === 1) return state.name.length > 0;
    if (state.step === 2) return true;
    if (state.step === 3) return state.topics.length > 0 || state.process.length > 0;
    if (state.step === 4) return true;
    if (state.step === 5) return state.consent;
    return true;
  }

  function label() {
    if (state.step === 0) return "Начать";
    if (state.step === 5) return "Отправить заявку";
    return "Далее";
  }

  function updateMain() {
    const ok = valid();
    if (tg && tg.MainButton) {
      tg.MainButton.setText(label());
      tg.MainButton.show();
      if (ok) tg.MainButton.enable(); else tg.MainButton.disable();
    }
    fallbackBtn.textContent = label();
    fallbackBtn.disabled = !ok;
    fallback.hidden = state.step === SUCCESS;
  }

  function updateSelected() {
    const el = $("selectedCount");
    if (el) {
      el.textContent = state.topics.length
        ? "Выбрано: " + state.topics.join(" · ")
        : "Можно выбрать несколько";
    }
    Array.from(document.querySelectorAll(".chip")).forEach((b) => {
      const on = state.topics.includes(b.dataset.value || "");
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  }

  function renderSummary() {
    const box = $("summary");
    if (!box) return;
    const tags = state.topics.map((t) => `<span class="summary-tag">${escapeHtml(t)}</span>`).join("");
    const custom = state.process ? `<div class="summary-text">${escapeHtml(state.process)}</div>` : "";
    box.innerHTML = (tags || '<span class="muted">Темы не выбраны</span>') + custom;
  }

  function go(n) {
    if (n < 0) return;
    if (n > state.step && !valid()) return;
    haptic("light");
    if (n === SUCCESS) { submit(); return; }
    setStep(n);
  }

  function payload() {
    return {
      v: 1,
      name: state.name.slice(0, 120),
      company: state.company.slice(0, 160),
      process: state.process.slice(0, 1000),
      topics: state.topics.slice(0, 10),
      contact: state.contact.slice(0, 200),
      consent: state.consent === true,
      source: "mini_diag",
    };
  }

  function submit() {
    const data = payload();
    if (!data.name || (!data.process && !data.topics.length) || !data.consent) return;
    if (tg && tg.MainButton) tg.MainButton.showProgress();
    haptic("medium");
    if (tg && tg.sendData) {
      try {
        tg.sendData(JSON.stringify(data));
        setStep(SUCCESS);
        if (tg.MainButton) tg.MainButton.hide();
        if (tg.BackButton) tg.BackButton.hide();
      } catch (e) {
        if (tg.MainButton) tg.MainButton.hideProgress();
        alert("Не удалось отправить. Попробуйте ещё раз.");
      }
    } else {
      setStep(SUCCESS);
      fallback.hidden = true;
    }
  }

  $("chips").addEventListener("click", (e) => {
    const btn = e.target.closest(".chip");
    if (!btn) return;
    const value = btn.dataset.value || "";
    const idx = state.topics.indexOf(value);
    if (idx >= 0) state.topics.splice(idx, 1);
    else if (state.topics.length < 10) state.topics.push(value);
    haptic("light");
    updateSelected();
    updateMain();
  });

  [nameEl, companyEl, processEl, contactEl, consentEl].forEach((el) => el.addEventListener("input", sync));
  consentEl.addEventListener("change", sync);

  if (tg && tg.MainButton) tg.MainButton.onClick(() => go(state.step + 1));
  fallbackBtn.addEventListener("click", () => go(state.step + 1));

  sync();
  updateSelected();
  setStep(0);
})();
