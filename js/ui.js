/* ui.js — shared helpers: formatting, phone, WhatsApp, toast, modal, printing */

const UI = (() => {

  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#039;");
  }

  /* Translate a dynamic key (e.g. "pay." + method) and fall back to the raw
     value when the key is unknown — t() alone returns the key itself. */
  function labelOr(key, fallback) {
    const s = t(key);
    return s === key ? String(fallback == null ? "" : fallback) : s;
  }

  function attr(v) { return esc(v).replace(/\n/g, "&#10;"); }

  function money(n) {
    const v = Number(n) || 0;
    const cur = (Store.settings() && Store.settings().currency) || "Rs.";
    const sign = v < 0 ? "-" : "";
    return sign + cur + " " + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }

  function pad(n) { return String(n).padStart(2, "0"); }

  function fmtDate(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    return pad(d.getDate()) + " " + months[d.getMonth()] + " " + d.getFullYear();
  }

  function fmtDateTime(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    return fmtDate(iso) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }

  function todayInput() {
    const d = new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  /* Sri Lankan phone normalization: 0771234567 / +94771234567 / 94771234567 -> 94771234567 */
  function normalizePhone(raw) {
    if (!raw) return "";
    let d = String(raw).replace(/[^\d+]/g, "");
    if (d.startsWith("+")) d = d.slice(1);
    if (d.startsWith("00")) d = d.slice(2);
    if (d.startsWith("0")) d = "94" + d.slice(1);
    else if (d.length === 9) d = "94" + d;
    return d;
  }

  function prettyPhone(raw) {
    const d = normalizePhone(raw);
    if (!d) return "";
    if (d.startsWith("94") && d.length === 11) {
      return "+94 " + d.slice(2, 4) + " " + d.slice(4, 7) + " " + d.slice(7);
    }
    return "+" + d;
  }

  function waLink(rawPhone, text) {
    const p = normalizePhone(rawPhone);
    return "https://wa.me/" + p + "?text=" + encodeURIComponent(text || "");
  }

  function deviceLabel(j) {
    const dv = j.device || {};
    const parts = [dv.brand, dv.model].filter(Boolean);
    return parts.length ? parts.join(" ") : (dv.type || "Device");
  }

  /* ---------- business profile (localized for print & messages) ---------- */
  function businessHours(lang) {
    const s = Store.settings() || {};
    const si = String(s.hoursSi || "").trim();
    const en = String(s.hoursEn || "").trim();
    return (lang || LANG) === "en" ? (en || si) : (si || en);
  }

  /* ---------- templates ---------- */
  function templateVars(j, lang) {
    const s = Store.settings();
    const tt = Store.totals(j);
    const wi = Store.warrantyInfo(j);
    const L = lang || LANG;
    return {
      job_id: j.id,
      customer: (j.customer && j.customer.name) || "",
      device: deviceLabel(j),
      status: tIn(L, "st." + j.status),
      amount: money(tt.total),
      balance: money(tt.balance),
      warranty_expiry: wi.expiry ? fmtDate(wi.expiry) : "—",
      note: j.customerNote || "",
      fault: j.fault || "",
      shop: s.shopName || "BTech Fix",
      phone: s.shopPhone || "",
      address: s.address || "",
      hours: businessHours(L)
    };
  }

  function renderTemplate(tpl, j, type, lang) {
    const vars = templateVars(j, lang || LANG);
    // "Ready for collection" always quotes what is still due: a fully paid job
    // shows Rs. 0.00, never the old total.
    if (type === "ready") vars.amount = money(Store.totals(j).balance);
    return String(tpl || "").replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
  }

  function getTemplate(lang, type) {
    const tpls = Store.settings().templates || {};
    return (tpls[lang] && tpls[lang][type]) || (DEFAULT_TEMPLATES[lang] && DEFAULT_TEMPLATES[lang][type]) || "";
  }

  function buildMessage(jobId, type, lang) {
    const j = Store.job(jobId);
    if (!j) return "";
    const L = lang || LANG;
    return renderTemplate(getTemplate(L, type), j, type, L);
  }

  function logWhatsApp(jobId, type, text) {
    const j = Store.job(jobId);
    if (!j) return;
    j.waLog = j.waLog || [];
    j.waLog.unshift({ at: new Date().toISOString(), type: type, phone: j.customer.phone || "", text: text });
    Store.save();
  }

  function openWhatsApp(jobId, type, lang) {
    const j = Store.job(jobId);
    if (!j) return;
    const phone = j.customer.phone;
    if (!normalizePhone(phone)) { toast(t("toast.noPhone"), "err"); return; }
    const text = buildMessage(jobId, type, lang || LANG);
    logWhatsApp(jobId, type, text);
    window.open(waLink(phone, text), "_blank", "noopener");
    toast(t("toast.waLogged"), "ok");
  }

  /* ---------- toast ---------- */
  let toastTimer = null;
  function toast(msg, kind) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.className = "toast show " + (kind || "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.className = "toast " + (kind || ""); }, 2600);
  }

  /* ---------- modal ---------- */
  function openModal(html) {
    const m = document.getElementById("modal");
    document.getElementById("modalBody").innerHTML = html;
    m.hidden = false;
    document.body.style.overflow = "hidden";
  }
  function closeModal() {
    const m = document.getElementById("modal");
    m.hidden = true;
    document.getElementById("modalBody").innerHTML = "";
    document.body.style.overflow = "";
  }
  function modalHead(title) {
    return '<div class="modal-head"><h3>' + esc(title) + '</h3>' +
      '<button class="x-btn" type="button" data-action="modal-close" aria-label="Close">×</button></div>';
  }

  /* ---------- clipboard / download ---------- */
  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement("textarea");
        ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      toast(t("toast.copied"), "ok");
      return true;
    } catch (e) {
      toast(t("toast.err"), "err");
      return false;
    }
  }

  function download(filename, text, mime) {
    const blob = new Blob([text], { type: mime || "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 400);
  }

  /* ---------- printing ---------- */
  function printHTML(html) {
    const area = document.getElementById("print-area");
    area.innerHTML = html;
    setTimeout(() => { window.print(); }, 60);
  }

  function printHeader(title, docRight) {
    const s = Store.settings();
    const contact = [s.shopPhone, s.email].filter(Boolean).join(" · ");
    const hours = businessHours(LANG);
    return '<div class="p-head">' +
      '<div><div class="p-shop">' + esc(s.shopName || "BTech Fix") + '</div>' +
      '<div class="p-shop-sub">' + esc(s.tagline || "") + '</div>' +
      '<div class="p-shop-sub">' + esc(s.address || "") + (contact ? " · " + esc(contact) : "") + '</div>' +
      (hours ? '<div class="p-shop-sub">' + esc(t("print.hours")) + ': ' + esc(hours) + '</div>' : '') +
      '</div>' +
      '<div class="p-doc"><div class="t">' + esc(title) + '</div>' + (docRight || "") + '</div>' +
      '</div>';
  }

  function printSign() {
    return '<div class="p-sign"><div>' + esc(t("print.customerSign")) + '</div><div>' + esc(t("print.shopSign")) + '</div></div>';
  }

  function printFooterNote() {
    return '<div class="p-terms">' + esc(t("print.terms")) + '</div>' +
      '<div class="p-watermark">' + esc(t("print.thanks")) + '</div>';
  }

  return {
    esc, attr, labelOr, money, round2, pad, fmtDate, fmtDateTime, todayInput,
    normalizePhone, prettyPhone, waLink, deviceLabel, businessHours,
    templateVars, renderTemplate, getTemplate, buildMessage, logWhatsApp, openWhatsApp,
    toast, openModal, closeModal, modalHead, copyText, download,
    printHTML, printHeader, printSign, printFooterNote
  };
})();
