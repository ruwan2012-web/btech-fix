/* app.js — router, events, actions */
(function () {
  "use strict";

  const $ = id => document.getElementById(id);
  const app = $("app");

  const NAV = [
    { route: "dashboard", key: "nav.dashboard", icon: "▦" },
    { route: "intake", key: "nav.intake", icon: "＋" },
    { route: "customers", key: "nav.customers", icon: "👥" },
    { route: "warranty", key: "nav.warranty", icon: "🛡" },
    { route: "invoices", key: "nav.invoices", icon: "🧾" },
    { route: "messages", key: "nav.messages", icon: "💬" },
    { route: "settings", key: "nav.settings", icon: "⚙", admin: true }
  ];

  /* Actions that only an Admin may run. Settings is also route-guarded, this is
     defence in depth for handlers reached through stale DOM / keyboard shortcuts. */
  const ADMIN_ACTIONS = {
    "settings-save": 1, "tg-save": 1, "tg-detect": 1, "tg-test": 1, "tg-backup": 1,
    "tg-full-backup": 1, "tg-restore": 1, "backup-export": 1, "backup-import": 1,
    "data-reset": 1, "quick-backup": 1, "autolock-save": 1,
    "user-new": 1, "user-edit": 1, "user-save": 1, "user-del": 1, "user-toggle": 1,
    "user-resetpw": 1, "user-resetpw-save": 1
  };
  const AUTH_ERR_KEYS = {
    "invalid": "auth.errInvalid", "inactive": "auth.errInactive",
    "username-invalid": "auth.errUsername", "name-required": "auth.errName",
    "password-short": "auth.errPass", "username-exists": "auth.errExists",
    "last-admin": "auth.errLastAdmin", "self": "auth.errSelf",
    "current-password": "auth.errCurrent"
  };
  function authErrText(code) { return t(AUTH_ERR_KEYS[code] || "auth.errGeneric"); }

  const TEMPLATE_TYPES = ["intake", "status", "ready", "invoice", "warranty", "delivered"];

  function num(id) {
    const el = $(id);
    const v = el ? parseFloat(el.value) : 0;
    return isNaN(v) ? 0 : v;
  }
  function str(id) {
    const el = $(id);
    return el ? String(el.value || "").trim() : "";
  }

  /* ================= ROUTER ================= */
  function currentRoute() {
    const raw = location.hash.replace(/^#\/?/, "");
    const parts = raw.split("/");
    let param = "";
    try { param = decodeURIComponent(parts[1] || ""); } catch (e) { param = parts[1] || ""; }
    return { name: parts[0] || "dashboard", param: param };
  }

  function navigate(hash) {
    if (location.hash === hash) render();
    else location.hash = hash;
  }

  function renderNav(active) {
    const nav = $("nav");
    const admin = Store.isAdmin();
    nav.innerHTML = NAV.filter(n => !n.admin || admin).map(n =>
      '<a class="tab' + (n.route === active ? " active" : "") + '" href="#/' + n.route + '">' +
      '<span>' + n.icon + '</span>' + UI.esc(t(n.key)) + '</a>').join("");
  }

  function applyBrand() {
    const s = Store.settings();
    $("brandName").textContent = s.shopName || "BTech Fix";
    $("brandSub").textContent = s.tagline || "";
    if ($("authShopName")) $("authShopName").textContent = s.shopName || "BTech Fix";
    if ($("authShopTag")) $("authShopTag").textContent = s.tagline || "";
    document.title = (s.shopName || "BTech Fix") + " — Workshop";
    document.documentElement.lang = LANG;
  }

  function renderChrome() {
    const u = Store.currentUser();
    const admin = Store.isAdmin();
    const qb = $("btnQuickBackup");
    if (qb) qb.hidden = !admin;
    const chip = $("userChip");
    const ub = $("btnUser");
    if (ub && u) {
      const label = u.name || u.username;
      if (chip) chip.textContent = label;
      ub.title = label + " · " + t("role." + (u.role === "admin" ? "admin" : "staff"));
    }
    const lockBtn = $("btnLock");
    if (lockBtn) lockBtn.title = t("acc.lock");
  }

  function render() {
    if (!Store.currentUser()) { showAuthScreen(); return; }
    let r = currentRoute();
    if (r.name === "settings" && !Store.isAdmin()) {
      UI.toast(t("auth.adminOnly"), "err");
      if (location.hash !== "#/dashboard") { location.hash = "#/dashboard"; return; }
      r = { name: "dashboard", param: "" };
    }
    applyBrand();
    renderChrome();
    document.body.classList.remove("is-job");
    if (r.name === "job") {
      renderNav("");
      app.innerHTML = Views.jobDetail(r.param);
      loadPhotos(r.param);
    } else if (r.name === "intake") {
      renderNav("intake");
      autoFilled = { brand: "", model: "", type: "" };
      lastOcr = { target: "", jobId: "", text: "", result: null };
      app.innerHTML = Views.intake(r.param);
    } else if (r.name === "customers") {
      renderNav("customers");
      app.innerHTML = Views.customers();
    } else if (r.name === "warranty") {
      renderNav("warranty");
      app.innerHTML = Views.warranty();
    } else if (r.name === "invoices") {
      renderNav("invoices");
      app.innerHTML = Views.invoices();
    } else if (r.name === "messages") {
      renderNav("messages");
      app.innerHTML = Views.messages();
      loadTemplateEditor();
    } else if (r.name === "settings") {
      renderNav("settings");
      app.innerHTML = Views.settings();
    } else {
      renderNav("dashboard");
      app.innerHTML = Views.dashboard();
      refreshJobList();
    }
    window.scrollTo(0, 0);
  }

  /* ================= DASHBOARD LIST ================= */
  function refreshJobList() {
    const el = $("jobList");
    if (!el) return;
    const list = Views.filteredJobs();
    el.innerHTML = Views.jobListHTML(list);
  }

  /* ================= PHOTOS ================= */
  function compressImage(file, maxSide, quality) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("read"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("img"));
        img.onload = () => {
          let w = img.width, h = img.height;
          const scale = Math.min(1, maxSide / Math.max(w, h));
          w = Math.round(w * scale); h = Math.round(h * scale);
          const c = document.createElement("canvas");
          c.width = w; c.height = h;
          const ctx = c.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          resolve(c.toDataURL("image/jpeg", quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function loadPhotos(jobId) {
    const el = $("photoGrid");
    if (!el) return;
    const items = await PhotoStore.get(jobId);
    if (!items.length) {
      el.innerHTML = '<div class="tiny muted">' + UI.esc(t("c.none")) + '</div>';
      return;
    }
    el.innerHTML = items.filter(p => p && typeof p.dataUrl === "string" && /^data:image\//i.test(p.dataUrl)).map(p =>
      '<figure><img src="' + UI.attr(p.dataUrl) + '" alt="">' +
      '<button type="button" data-action="photo-del" data-id="' + UI.esc(jobId) + '" data-photo="' + UI.esc(p.id) + '">✕</button></figure>').join("")
      || '<div class="tiny muted">' + UI.esc(t("c.none")) + '</div>';
  }

  function pickPhoto(jobId) {
    const inp = document.createElement("input");
    inp.type = "file";
    inp.accept = "image/*";
    inp.multiple = true;
    inp.onchange = async () => {
      const files = Array.from(inp.files || []);
      if (!files.length) return;
      try {
        const items = await PhotoStore.get(jobId);
        for (const f of files) {
          const dataUrl = await compressImage(f, 1200, 0.72);
          items.push({ id: Date.now() + "-" + Math.random().toString(36).slice(2, 7), dataUrl: dataUrl, at: new Date().toISOString() });
        }
        const saved = await PhotoStore.put(jobId, items);
        if (!saved) { UI.toast(t("toast.photoFail"), "err"); return; }
        UI.toast(t("toast.photoAdded"), "ok");
        loadPhotos(jobId);
      } catch (e) {
        UI.toast(t("toast.photoFail"), "err");
      }
    };
    inp.click();
  }

  async function deletePhoto(jobId, photoId) {
    const items = await PhotoStore.get(jobId);
    const saved = await PhotoStore.put(jobId, items.filter(p => p.id !== photoId));
    if (!saved) { UI.toast(t("toast.photoFail"), "err"); return; }
    loadPhotos(jobId);
  }

  /* ================= OCR + SERIAL / VENDOR LOOKUP ================= */
  let lastOcr = { target: "", jobId: "", text: "", result: null };
  let autoFilled = { brand: "", model: "", type: "" };

  function fileToImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { resolve({ img: img, url: url }); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("image")); };
      img.src = url;
    });
  }

  function lookupBoxHTML(info) {
    if (!info || (!info.brand && !info.model && !info.board && !info.serialPattern)) {
      return '<div class="small muted">' + UI.esc(t("lookup.unknown")) + '</div>';
    }
    const bm = [info.brand, info.model].filter(Boolean).join(" ") || "—";
    let html = '<div class="small"><strong>' + UI.esc(t("lookup.brandModel")) + ':</strong> ' + UI.esc(bm) +
      (info.type ? ' · ' + UI.esc(info.type) : '') + '</div>';
    if (info.board) html += '<div class="small"><strong>' + UI.esc(t("lookup.board")) + ':</strong> <span class="mono">' + UI.esc(info.board) + '</span></div>';
    if (info.sources && info.sources.length) html += '<div class="tiny muted">' + UI.esc(t("lookup.source")) + ': ' +
      UI.esc(info.sources.map(s => t("lookup.sources." + s)).join(" + ")) + '</div>';
    if (info.match === "verified") {
      html += '<div class="small" style="color:#15803d;font-weight:700;margin-top:4px">' + UI.esc(t("lookup.verified")) + '</div>';
    } else if (info.match === "mismatch" && info.mismatch) {
      html += '<div class="small" style="color:var(--danger);font-weight:700;margin-top:4px">' +
        UI.esc(t("lookup.mismatch", { ocr: info.mismatch.ocr, lookup: info.mismatch.lookup })) + '</div>';
    }
    if (info.vendorUrl) {
      html += '<div class="small" style="margin-top:6px"><a href="' + UI.attr(info.vendorUrl) +
        '" target="_blank" rel="noopener">' + UI.esc(t("lookup.vendorPage")) + ' ↗</a></div>';
    }
    return html;
  }

  async function analyzeSerial(serial, ocrText) {
    let info = Lookup.analyze(serial, ocrText);
    const brandForProxy = info.brand || info.serialBrand || "";
    const online = await Lookup.onlineLookup(serial, brandForProxy);
    if (online) info = Lookup.analyze(serial, ocrText, online);
    return info;
  }

  function fillAuto(inputId, value, key) {
    if (!value) return;
    const el = $(inputId);
    if (!el) return;
    const cur = String(el.value || "").trim();
    if (!cur || cur === autoFilled[key]) {
      el.value = value;
      autoFilled[key] = value;
    }
  }

  function iconBtnLabel(key) { return t(key); }

  /* Apply a lookup result to the intake form or to a job's device record. */
  async function applyLookup(info, target, jobId, serial, opts) {
    const o = opts || {};
    if (!info) return;
    if (target === "job-serial" && jobId) {
      const j = Store.job(jobId);
      if (!j) return;
      const dv = Object.assign({}, j.device || {});
      if (serial) dv.serial = serial;
      if (info.brand) dv.brand = info.brand;
      if (info.model) dv.model = info.model;
      if (info.type) dv.type = info.type;
      Store.updateJob(jobId, { device: dv });
      Store.audit("job.lookup", "Serial/lookup updated " + jobId + ": " + [dv.brand, dv.model, dv.serial].filter(Boolean).join(" / "), jobId);
      Store.save();
      if (o.toast !== false) UI.toast(t("lookup.filled", { brand: info.brand || "", model: info.model || "" }).trim(), "ok");
      if (o.rerender !== false) render();
      return;
    }
    if (serial && $("iSerial") && (o.serialFromScan || String(target || "").indexOf("iSerial") === 0)) {
      $("iSerial").value = serial;
    }
    if (info.brand) fillAuto("iBrand", info.brand, "brand");
    if (info.model) fillAuto("iModel", info.model, "model");
    if (info.type) {
      const sel = $("iDevType");
      if (sel && Array.from(sel.options).some(op => op.value === info.type)) {
        if (!sel.dataset.auto || sel.dataset.auto === "1" || sel.value === autoFilled.type) {
          sel.value = info.type;
          sel.dataset.auto = "1";
          autoFilled.type = info.type;
        }
      }
    }
    const box = $("lookupBox");
    if (box) {
      box.style.display = "block";
      box.innerHTML = lookupBoxHTML(info);
    }
  }

  async function applySerial(serial, target, jobId, ocrText, opts) {
    const o = opts || {};
    const info = await analyzeSerial(serial, ocrText || "");
    if (target === "job-serial") {
      await applyLookup(info, target, jobId, serial, o);
      return info;
    }
    if (serial && $("iSerial")) $("iSerial").value = serial;
    await applyLookup(info, target, jobId, "", Object.assign({}, o, { serialFromScan: false }));
    return info;
  }

  function renderOcrCandidates(cands, target, jobId) {
    const el = $("ocrCands");
    if (!el) return;
    if (!cands || !cands.length) { el.innerHTML = ""; return; }
    el.innerHTML = '<div class="small" style="font-weight:700;margin-bottom:6px">' + UI.esc(t("ocr.candidates")) + '</div>' +
      '<div class="row">' + cands.slice(0, 8).map((c, i) =>
        '<button type="button" class="btn btn-sm' + (i === 0 ? ' btn-primary' : '') + '" data-action="ocr-pick" data-value="' +
        UI.attr(c) + '" data-target="' + UI.attr(target) + '" data-id="' + UI.attr(jobId || "") + '">' + UI.esc(c) + '</button>').join("") + '</div>';
  }

  function ocrModalHTML() {
    return UI.modalHead(t("ocr.title")) +
      '<div class="modal-body">' +
      '<div class="small muted" style="margin-bottom:10px">' + UI.esc(t("ocr.sub")) + '</div>' +
      '<div class="row">' +
      '<button class="btn btn-primary" type="button" data-action="ocr-camera">' + UI.esc(t("ocr.camera")) + '</button>' +
      '<button class="btn" type="button" data-action="ocr-photo">' + UI.esc(t("ocr.photo")) + '</button>' +
      '</div>' +
      '<input type="file" id="ocrCamInput" accept="image/*" capture="environment" hidden>' +
      '<input type="file" id="ocrFileInput" accept="image/*" hidden>' +
      '<div id="ocrStatus" class="small muted" style="margin-top:12px">' + UI.esc(t("ocr.tip")) + '</div>' +
      '<div id="ocrPreview" style="margin-top:10px"></div>' +
      '<div id="ocrCands" style="margin-top:10px"></div>' +
      '</div>' +
      '<div class="modal-foot"><button class="btn" type="button" data-action="modal-close">' + UI.esc(t("c.close")) + '</button></div>';
  }

  function openOcr(target, jobId) {
    if (typeof OCR === "undefined" || !OCR.isAvailable()) { UI.toast(t("ocr.err"), "err"); return; }
    UI.openModal(ocrModalHTML());
    const cam = $("ocrCamInput"), file = $("ocrFileInput");
    if (cam) cam.addEventListener("change", function () { if (cam.files && cam.files[0]) runOcrFile(cam.files[0], target, jobId); });
    if (file) file.addEventListener("change", function () { if (file.files && file.files[0]) runOcrFile(file.files[0], target, jobId); });
  }

  async function runOcrFile(file, target, jobId) {
    const statusEl = $("ocrStatus"), prevEl = $("ocrPreview"), candEl = $("ocrCands");
    if (!statusEl || !/^image\//.test(file.type || "")) { if (statusEl) statusEl.textContent = t("ocr.err"); return; }
    statusEl.textContent = t("ocr.reading");
    if (candEl) candEl.innerHTML = "";
    let objectUrl = "";
    try {
      const loaded = await fileToImage(file);
      objectUrl = loaded.url;
      const canvas = OCR.toCanvas(loaded.img);
      if (prevEl) {
        prevEl.innerHTML = '<img alt="" style="max-width:100%;max-height:170px;border-radius:8px;border:1px solid var(--line)" src="' +
          canvas.toDataURL("image/jpeg", 0.7) + '">';
      }
      OCR.setProgress(function (m) {
        const s = $("ocrStatus");
        if (s && m && m.status) s.textContent = (m.status === "recognizing text" ? t("ocr.working") + "… " : t("ocr.init") + " ") + Math.round((m.progress || 0) * 100) + "%";
      });
      const res = await OCR.recognize(canvas);
      if (prevEl && res.image) {
        prevEl.innerHTML = '<img alt="" style="max-width:100%;max-height:170px;border-radius:8px;border:1px solid var(--line)" src="' + res.image + '">';
      }
      lastOcr = { target: target, jobId: jobId || "", text: res.text || "", result: null };
      renderOcrCandidates(res.candidates, target, jobId);
      if (res.candidates && res.candidates.length) {
        const info = await applySerial(res.candidates[0], target, jobId, res.text, { serialFromScan: true });
        lastOcr.result = info;
        if (statusEl) statusEl.textContent = t("ocr.found") + (info && (info.brand || info.model) ? ": " + [info.brand, info.model].filter(Boolean).join(" ") : "");
      } else if (res.ocrError) {
        if (statusEl) statusEl.textContent = res.ocrError === "ocr-file-protocol" ? t("ocr.needHttp") : t("ocr.err");
      } else {
        if (statusEl) statusEl.textContent = t("ocr.none");
        const info = await analyzeSerial("", res.text);
        lastOcr.result = info;
        applyLookup(info, target, jobId, "", {});
      }
    } catch (e) {
      if (statusEl) statusEl.textContent = t("ocr.err");
    } finally {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    }
  }

  async function manualLookup(target, jobId) {
    let serial = "";
    if (target === "job-serial" && jobId) { const j = Store.job(jobId); serial = j && j.device ? j.device.serial || "" : ""; }
    else serial = str(target || "iSerial");
    if (!serial) { UI.toast(t("lookup.needSerial"), "err"); return; }
    const text = (lastOcr && lastOcr.text && (lastOcr.target === target)) ? lastOcr.text : "";
    const info = await applySerial(serial, target, jobId, text, {});
    if (target !== "job-serial") {
      if (!info.brand && !info.model && !info.board && !info.serialPattern) UI.toast(t("lookup.unknown"), "err");
      else if (info.brand || info.model) UI.toast(t("lookup.filled", { brand: info.brand || "", model: info.model || "" }).trim(), "ok");
    }
  }

  /* ================= INTAKE ================= */
  function intakeSave(doPrint) {
    const name = str("iName"), phone = str("iPhone"), fault = str("iFault");
    if (!name || !phone || !fault) { UI.toast(t("intake.needFields"), "err"); return; }
    const accessories = {};
    document.querySelectorAll(".acc:checked").forEach(c => { accessories[c.value] = true; });
    const pretty = UI.prettyPhone(phone) || phone;
    const job = Store.addJob({
      customer: { name: name, phone: pretty, altPhone: str("iAltPhone"), address: str("iAddress") },
      device: { brand: str("iBrand"), model: str("iModel"), serial: str("iSerial"), type: str("iDevType") || "Laptop" },
      accessories: accessories,
      fault: fault,
      condition: str("iCondition"),
      checkFee: num("iCheckFee"),
      advance: num("iAdvance"),
      warranty: { days: num("iWarranty"), start: "", expiry: "" }
    });
    UI.toast(t("intake.saved", { id: job.id }), "ok");
    if (doPrint) setTimeout(() => Views.printJobCard(job.id), 350);
    autoFilled = { brand: "", model: "", type: "" };
    navigate("#/job/" + job.id);
  }

  /* ================= WARRANTY ================= */
  function warrantySearch() {
    const q = str("wSearch");
    const box = $("wResults");
    if (!box) return;
    box.innerHTML = q ? Views.wResultsHTML(Store.findParentCandidates(q)) : "";
  }

  function refreshCustList() {
    const el = $("custList");
    if (el) el.innerHTML = Views.custListHTML();
  }

  /* ================= JOB ACTIONS ================= */
  async function statusSave(jobId) {
    const j = Store.job(jobId);
    if (!j) return;
    const status = str("jStatus");
    const note = str("jNote");
    if (!Store.setStatus(jobId, status, note)) { UI.toast(t("job.statusBlocked"), "err"); return; }
    UI.toast(t("job.statusUpdated"), "ok");
    const s = Store.settings();
    if (s.telegram && s.telegram.alerts && Store.tgConfigured()) {
      try {
        await Store.tgSendMessage("🔧 " + jobId + "\n" + t("c.status") + ": " + t("st." + status) + (note ? "\n" + note : ""));
        UI.toast(t("toast.statusTg"), "ok");
      } catch (e) { console.warn("Telegram alert failed", e); }
    }
    render();
  }

  function spawnModal(parentId) {
    const j = Store.job(parentId);
    if (!j) return;
    if (j.status !== "Delivered") { UI.toast(t("w.needDelivered"), "err"); return; }
    const wi = Store.warrantyInfo(j);
    if (wi.state !== "valid") { UI.toast(t("w.expiredNoClaim"), "err"); return; }
    const wText = wi.state === "valid" ? (t("w.valid") + " · " + t("w.left", { n: wi.daysLeft })) : (wi.state === "expired" ? t("w.expired") : t("c.none"));
    UI.openModal(
      UI.modalHead(t("job.spawnClaim") + " — " + parentId) +
      '<div class="modal-body">' +
      '<div class="field"><label>' + UI.esc(t("job.coverage")) + '</label>' +
      '<label class="check" style="margin-bottom:6px;align-items:flex-start"><input type="radio" name="cov" value="covered" checked> ' +
      '<span><strong>' + UI.esc(t("job.covered")) + '</strong><br><span class="tiny muted">' + UI.esc(t("job.coveredHint")) + '</span></span></label>' +
      '<label class="check" style="align-items:flex-start"><input type="radio" name="cov" value="paid"> ' +
      '<span><strong>' + UI.esc(t("job.paidCoverage")) + '</strong><br><span class="tiny muted">' + UI.esc(t("job.paidCoverageHint")) + '</span></span></label>' +
      '</div>' +
      '<div class="field"><label>' + UI.esc(t("job.policy")) + '</label>' +
      '<select id="mPolicy"><option value="keep">' + UI.esc(t("job.policyKeep")) + '</option>' +
      '<option value="reset">' + UI.esc(t("job.policyReset")) + '</option></select>' +
      '<div class="hint">' + UI.esc(t("c.warranty")) + ': ' + UI.esc(wText) + '</div></div>' +
      '</div>' +
      '<div class="modal-foot">' +
      '<button class="btn" type="button" data-action="modal-close">' + UI.esc(t("c.cancel")) + '</button>' +
      '<button class="btn btn-primary" type="button" data-action="spawn-confirm" data-id="' + UI.esc(parentId) + '">' + UI.esc(t("w.spawn")) + '</button>' +
      '</div>'
    );
  }

  function spawnConfirm(parentId) {
    const cov = (document.querySelector('input[name="cov"]:checked') || {}).value || "covered";
    const policy = ($("mPolicy") || {}).value || "keep";
    const res = Store.spawnClaim(parentId, cov, policy);
    UI.closeModal();
    if (!res.ok) {
      const msg = res.error === "delivered" ? t("w.needDelivered")
        : res.error === "open-claim" ? t("w.openClaim")
        : t("w.expiredNoClaim");
      UI.toast(msg, "err");
      return;
    }
    UI.toast(t("job.claimCreated", { id: res.job.id }), "ok");
    navigate("#/job/" + res.job.id);
  }

  /* ================= TEMPLATES & MESSAGES ================= */
  function loadTemplateEditor() {
    const typeSel = $("tplType"), langSel = $("tplLang"), body = $("tplBody");
    if (!typeSel || !body) return;
    if (langSel) langSel.value = LANG;
    body.value = UI.getTemplate(langSel ? langSel.value : LANG, typeSel.value);
    msgGenerate();
  }

  function msgGenerate() {
    const jobId = ($("pvJob") || {}).value;
    const type = ($("pvType") || {}).value || "status";
    const out = $("pvBody");
    if (!out) return;
    if (!jobId) { out.value = ""; return; }
    out.value = UI.buildMessage(jobId, type, LANG);
  }

  /* ================= SETTINGS ================= */
  function settingsSave() {
    const s = Store.settings();
    s.shopName = str("sShopName") || "BTech Fix";
    s.tagline = str("sTagline");
    s.address = str("sAddress");
    s.shopPhone = str("sPhone");
    s.email = str("sEmail");
    s.hoursSi = str("sHoursSi");
    s.hoursEn = str("sHoursEn");
    s.defaultWarrantyDays = Math.max(0, Math.round(num("sWarranty")));
    s.jobPrefix = (str("sPrefix") || "JOB").toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 16) || "JOB";
    s.laborDefault = num("sLabor");
    s.checkFeeDefault = num("sCheckFee");
    const lang = ($("sLang") || {}).value || LANG;
    s.lang = lang;
    s.lookupProxy = str("sLookupProxy");
    Store.save();
    setLang(lang);
    applyBrand();
    UI.toast(t("toast.saved"), "ok");
    render();
  }

  function tgSave() {
    const s = Store.settings();
    s.telegram = s.telegram || {};
    s.telegram.token = str("sTgToken");
    s.telegram.chatId = str("sTgChat");
    s.telegram.alerts = !!($("sTgAlerts") && $("sTgAlerts").checked);
    s.telegram.autoBackup = !!($("sTgAuto") && $("sTgAuto").checked);
    s.telegram.autoSave = !!($("sTgAutoSave") && $("sTgAutoSave").checked);
    Store.save();
    UI.toast(t("set.tgSaved"), "ok");
  }

  async function tgDetect() {
    const token = str("sTgToken");
    if (!token) { UI.toast(t("set.tgDetectNeedToken"), "err"); return; }
    try {
      const res = await Store.tgDetectChat(token);
      if ($("sTgChat")) $("sTgChat").value = res.chat.chatId;
      UI.toast(t("set.tgDetectOk", { title: res.chat.title || res.chat.type || "chat", id: res.chat.chatId }), "ok");
    } catch (e) {
      if (e && e.message === "tg-no-chat") UI.toast(t("set.tgDetectNone"), "err");
      else UI.toast(t("set.tgDetectErr") + ": " + ((e && e.message) || e), "err");
    }
  }

  async function tgTest() {
    if (!Store.tgConfigured()) { UI.toast(t("toast.noTg"), "err"); return; }
    try {
      await Store.tgSendMessage("✅ BTech Fix — connection test successful. " + new Date().toLocaleString());
      UI.toast(t("set.testOk"), "ok");
    } catch (e) {
      UI.toast(t("set.testFail") + ": " + e.message, "err");
    }
  }

  async function tgBackup() {
    if (!Store.tgConfigured()) { UI.toast(t("toast.noTg"), "err"); return; }
    try {
      await Store.tgSendBackup("manual");
      UI.toast(t("toast.backupSent"), "ok");
      if (currentRoute().name === "settings") render();
    } catch (e) {
      UI.toast(t("toast.backupFail") + ": " + e.message, "err");
      if (currentRoute().name === "settings") render();
    }
  }

  async function tgFullBackup() {
    if (!Store.tgConfigured()) { UI.toast(t("toast.noTg"), "err"); return; }
    if (!/^https?:$/.test(location.protocol)) { UI.toast(t("toast.fullNeedsHttp"), "err"); return; }
    const btn = document.querySelector('[data-action="tg-full-backup"]');
    if (btn) { btn.disabled = true; btn.dataset.busy = "1"; }
    try {
      UI.toast(t("set.fullBackupWait"), "info");
      await Store.tgSendFullBackup();
      UI.toast(t("toast.fullBackupSent"), "ok");
    } catch (e) {
      UI.toast(t("toast.fullBackupFail") + ": " + ((e && e.message) || e), "err");
    } finally {
      if (btn) { btn.disabled = false; delete btn.dataset.busy; }
      if (currentRoute().name === "settings") render();
    }
  }

  async function tgRestore(source) {
    if (!Store.tgConfigured()) { UI.toast(t("toast.noTg"), "err"); return; }
    const mode = ($("tgRestoreMode") || {}).value === "merge" ? "merge" : "replace";
    if (!confirm(t("set.tgRestoreConfirm"))) return;
    try {
      const res = await Store.tgRestore(mode, source || "auto");
      LANG = Store.settings().lang === "en" ? "en" : "si";
      setLang(LANG);
      UI.toast(t("set.tgRestored", { n: res.count }), "ok");
      render();
    } catch (e) {
      const msg = (e && e.message) || "";
      if (msg === "tg-no-backup") UI.toast(t("set.tgRestoreNone"), "err");
      else if (msg === "tg-invalid-backup") UI.toast(t("set.tgRestoreBad"), "err");
      else if (msg === "tg-too-large") UI.toast(t("set.tgRestoreTooBig"), "err");
      else UI.toast(t("set.tgRestoreFail") + ": " + msg, "err");
    }
  }

  /* Telegram auto-save: every real data change is uploaded once, after a short pause.
     Sync metadata (lastSyncAt etc.) is ignored by Store.cloudSignature(), so an upload
     never schedules another upload. */
  let tgAutoTimer = null;
  let tgAutoBusy = false;
  let tgAutoAgain = false;
  let tgAutoFailShown = false;

  function tgStatusRefresh() {
    const el = $("tgCloudStatus");
    if (el && Views.tgStatusHTML) el.innerHTML = Views.tgStatusHTML(Store.settings());
  }

  function tgAutoSchedule() {
    if (tgAutoTimer) { clearTimeout(tgAutoTimer); tgAutoTimer = null; }
    const tg = Store.settings().telegram || {};
    if (!tg.autoSave || !Store.tgConfigured()) return;
    tgAutoTimer = setTimeout(function () { tgAutoTimer = null; tgAutoRun(); }, 3000);
  }

  async function tgAutoRun() {
    const tg = Store.settings().telegram || {};
    if (!tg.autoSave || !Store.tgConfigured()) return;
    if (tgAutoBusy) { tgAutoAgain = true; return; }
    tgAutoBusy = true;
    try {
      await Store.tgSendBackup("auto");
      tgAutoFailShown = false;
      tgStatusRefresh();
    } catch (e) {
      console.warn("Telegram auto-save failed", e);
      tgStatusRefresh();
      if (!tgAutoFailShown) {
        tgAutoFailShown = true;
        UI.toast(t("toast.autoSaveFail") + ": " + ((e && e.message) || e), "err");
      }
    } finally {
      tgAutoBusy = false;
      if (tgAutoAgain) { tgAutoAgain = false; tgAutoSchedule(); }
    }
  }

  /* When a save failed because the device was offline, retry as soon as the
     browser reports that connectivity is back. */
  window.addEventListener("online", function () {
    const tg = Store.settings().telegram || {};
    if (tg.autoSave && Store.tgConfigured() && tg.lastSyncStatus === "error") tgAutoSchedule();
  });

  function settingsRefreshTelegram() {
    const s = Store.settings();
    if (s.telegram && s.telegram.autoBackup && Store.tgConfigured()) {
      const today = new Date().toISOString().slice(0, 10);
      if (s.lastAutoBackupDate !== today) {
        s.lastAutoBackupDate = today;
        Store.save();
        Store.tgSendBackup("daily").then(() => {
          tgStatusRefresh();
          UI.toast(t("toast.backupSent"), "ok");
        }).catch(e => {
          tgStatusRefresh();
          console.warn("Auto backup failed", e);
        });
      }
    }
  }

  /* ================= AUTH (device-local login + auto-lock) ================= */
  let authPrefill = "";
  let lastActivity = Date.now();

  function showAuthError(msgOrCode, isCode) {
    const msg = isCode === false ? msgOrCode : authErrText(msgOrCode);
    const box = $("authErr");
    if (box) { box.textContent = msg; box.hidden = false; }
    UI.toast(msg, "err");
  }

  function renderAuth() {
    const mode = Store.hasUsers() ? "login" : "setup";
    applyBrand();
    if ($("authLocalNote")) $("authLocalNote").textContent = t("auth.localOnly");
    const body = $("authBody");
    if (body) body.innerHTML = Views.authHTML(mode, authPrefill);
    const focusId = mode === "setup" ? "auName" : (authPrefill ? "auPass" : "auUsername");
    const f = $(focusId);
    if (f) { try { f.focus(); } catch (e) { /* ignore */ } }
  }

  function showAuthScreen() {
    document.body.classList.add("auth-locked");
    $("authScreen").hidden = false;
    UI.closeModal();
    // Always re-render so a changed user list / language / first-run state
    // never leaves a stale setup or login form on screen.
    renderAuth();
  }

  function refreshAuthGate() {
    const u = Store.currentUser();
    if (!u) { showAuthScreen(); return; }
    document.body.classList.remove("auth-locked");
    $("authScreen").hidden = true;
    $("authBody").innerHTML = "";
    renderChrome();
    render();
  }

  function onLoggedIn(user) {
    lastActivity = Date.now();
    authPrefill = "";
    document.body.classList.remove("auth-locked");
    $("authScreen").hidden = true;
    $("authBody").innerHTML = "";
    UI.toast(t("auth.loginOk", { name: user.name || user.username }), "ok");
    if (Store.isAdmin()) settingsRefreshTelegram();
    render();
  }

  function submitAuth() {
    const form = $("authForm");
    if (!form) return;
    const mode = form.getAttribute("data-mode");
    const username = str("auUsername");
    const pass = ($("auPass") || {}).value || "";
    if (mode === "setup") {
      const name = str("auName");
      const pass2 = ($("auPass2") || {}).value || "";
      if (!name) { showAuthError("name-required"); return; }
      if (!/^[a-z0-9._-]{3,32}$/.test(username.toLowerCase())) { showAuthError("username-invalid"); return; }
      if (pass.length < 4) { showAuthError("password-short"); return; }
      if (pass !== pass2) { showAuthError("auth.errPassMatch", false); return; }
      const res = Store.createUser({ name: name, username: username, role: "admin", password: pass });
      if (!res.ok) { showAuthError(res.error); return; }
      const lg = Store.login(res.user.username, pass);
      if (!lg.ok) { showAuthError(lg.error); return; }
      onLoggedIn(lg.user);
      return;
    }
    if (!username || !pass) { showAuthError("invalid"); return; }
    const res = Store.login(username, pass);
    if (!res.ok) { showAuthError(res.error); return; }
    onLoggedIn(res.user);
  }

  function lockApp(reason) {
    const u = Store.currentUser();
    if (!u) { showAuthScreen(); return; }
    authPrefill = u.username;
    Store.lock();
    lastActivity = Date.now();
    document.body.classList.remove("is-job");
    showAuthScreen();
    UI.toast(t(reason === "auto" ? "auth.lockedToast" : "auth.lockToast"), "ok");
  }

  function logoutApp() {
    const u = Store.currentUser();
    authPrefill = "";
    Store.logout();
    lastActivity = Date.now();
    document.body.classList.remove("is-job");
    showAuthScreen();
    UI.toast(t("auth.logoutToast"), "ok");
  }

  function checkIdleLock(idleOverride) {
    if (!Store.currentUser()) return false;
    const mins = Store.autoLockMinutes();
    if (mins <= 0) return false;
    const idle = idleOverride != null ? idleOverride : (Date.now() - lastActivity);
    if (idle >= mins * 60000) { lockApp("auto"); return true; }
    return false;
  }

  function noteActivity() {
    if (Store.currentUser()) lastActivity = Date.now();
  }

  function startIdleWatch() {
    ["pointerdown", "keydown", "input", "touchstart", "wheel"].forEach(function (evName) {
      document.addEventListener(evName, noteActivity, { passive: true });
    });
    setInterval(function () { checkIdleLock(); }, 15000);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) checkIdleLock(); });
    /* Small automation hook (used by tests): lets a test ask the idle checker to
       evaluate as if the user had been idle for a given time, and re-run the gate
       after calling Store directly. Not a security boundary. */
    window.__btechAuth = {
      refresh: refreshAuthGate,
      checkIdle: function (idleMs) { return checkIdleLock(idleMs); },
      idleMs: function () { return Date.now() - lastActivity; }
    };
  }

  function toggleLang() {
    LANG = LANG === "si" ? "en" : "si";
    Store.settings().lang = LANG;
    Store.save();
    setLang(LANG);
    applyBrand();
    if (Store.currentUser()) render();
    else renderAuth();
  }

  document.addEventListener("submit", function (ev) {
    if (ev.target && ev.target.id === "authForm") { ev.preventDefault(); submitAuth(); }
  });
  window.addEventListener("btech-auth", refreshAuthGate);

  /* ================= GLOBAL CLICK HANDLER ================= */
  document.addEventListener("click", async function (ev) {
    const el = ev.target.closest("[data-action]");
    if (!el) return;
    const act = el.getAttribute("data-action");
    const id = el.getAttribute("data-id") || "";
    if (!Store.currentUser()) return;
    if (ADMIN_ACTIONS[act] && !Store.isAdmin()) { UI.toast(t("auth.adminOnly"), "err"); return; }

    switch (act) {
      case "go": navigate(el.getAttribute("data-href")); break;
      case "open-job": navigate("#/job/" + id); break;
      case "modal-close": UI.closeModal(); break;

      case "account-open": {
        const u = Store.currentUser();
        if (u) UI.openModal(Views.accountModalHTML(u));
        break;
      }
      case "auth-lock": lockApp("manual"); break;
      case "auth-logout": logoutApp(); break;
      case "pw-change-save": {
        const u = Store.currentUser();
        if (!u) break;
        const cur = ($("pwCur") || {}).value || "";
        const nw = ($("pwNew") || {}).value || "";
        const nw2 = ($("pwNew2") || {}).value || "";
        if (nw.length < 4) { UI.toast(t("auth.errPass"), "err"); break; }
        if (nw !== nw2) { UI.toast(t("auth.errPassMatch"), "err"); break; }
        const res = Store.changePassword(u.id, cur, nw);
        if (!res.ok) { UI.toast(authErrText(res.error), "err"); break; }
        UI.closeModal();
        UI.toast(t("auth.pwChanged"), "ok");
        break;
      }

      case "intake-save": intakeSave(el.getAttribute("data-print") === "1"); break;

      case "ocr-scan": openOcr(el.getAttribute("data-target") || "iSerial", id); break;
      case "ocr-camera": if ($("ocrCamInput")) $("ocrCamInput").click(); break;
      case "ocr-photo": if ($("ocrFileInput")) $("ocrFileInput").click(); break;
      case "ocr-pick": {
        const value = el.getAttribute("data-value") || "";
        const target = el.getAttribute("data-target") || "iSerial";
        const jid = el.getAttribute("data-id") || "";
        if (value) {
          await applySerial(value, target, jid, (lastOcr && lastOcr.text) || "", { serialFromScan: true, toast: false });
          UI.closeModal();
          UI.toast(t("ocr.found") + ": " + value, "ok");
        }
        break;
      }
      case "serial-lookup": await manualLookup(el.getAttribute("data-target") || "iSerial", id); break;

      case "cust-new": UI.openModal(Views.customerFormHTML(null)); break;
      case "cust-edit": {
        const c = Store.customer(id);
        if (c) UI.openModal(Views.customerFormHTML(c));
        break;
      }
      case "cust-save": {
        const name = str("cName");
        if (!name) { UI.toast(t("cust.needName"), "err"); break; }
        const ph = str("cPhone"), alt = str("cAltPhone");
        const data = {
          name: name, type: str("cType") || "shop",
          phone: ph ? (UI.prettyPhone(ph) || ph) : "",
          altPhone: alt ? (UI.prettyPhone(alt) || alt) : "",
          area: str("cArea"), address: str("cAddress"), notes: str("cNotes")
        };
        if (id) Store.updateCustomer(id, data); else Store.addCustomer(data);
        UI.closeModal();
        UI.toast(t("cust.saved"), "ok");
        if (currentRoute().name === "customers") render();
        break;
      }
      case "cust-del": {
        const c = Store.customer(id);
        if (!c) break;
        if (!confirm(t("cust.deleteWarn") + "\n" + c.name)) break;
        Store.deleteCustomer(id);
        UI.toast(t("cust.deleted"), "ok");
        if (currentRoute().name === "customers") render(); else refreshCustList();
        break;
      }
      case "cust-newjob": navigate("#/intake/" + encodeURIComponent(id)); break;

      case "status-save": await statusSave(id); break;

      case "notes-save": {
        Store.updateJob(id, { techNotes: str("jTech") });
        UI.toast(t("toast.saved"), "ok"); render(); break;
      }

      case "part-add": {
        const name = str("pName");
        if (!name) { UI.toast(t("intake.needFields"), "err"); break; }
        const j = Store.job(id); if (!j) break;
        j.parts = j.parts || [];
        j.parts.push({
          name: name, qty: Math.max(0, num("pQty")), cost: Math.max(0, num("pCost")),
          price: Math.max(0, num("pPrice")), billable: !!($("pBillable") && $("pBillable").checked)
        });
        Store.updateJob(id, { parts: j.parts });
        Store.audit("job.part", "Part added to " + id + ": " + name, id);
        Store.save();
        render(); break;
      }

      case "part-del": {
        const j = Store.job(id); if (!j) break;
        const idx = parseInt(el.getAttribute("data-index"), 10);
        if (!isFinite(idx) || idx < 0 || !j.parts || idx >= j.parts.length) break;
        j.parts.splice(idx, 1);
        Store.updateJob(id, { parts: j.parts });
        render(); break;
      }

      case "charges-save": {
        Store.updateJob(id, { labor: num("jLabor"), discount: num("jDiscount"), advance: num("jAdvance") });
        UI.toast(t("toast.saved"), "ok"); render(); break;
      }

      case "pay-add": {
        const amt = num("payAmt");
        if (amt <= 0) { UI.toast(t("toast.err"), "err"); break; }
        const j = Store.job(id); if (!j) break;
        j.payments = j.payments || [];
        j.payments.push({ amount: amt, method: str("payMethod") || "Cash", at: new Date().toISOString() });
        Store.updateJob(id, { payments: j.payments });
        Store.audit("job.payment", "Payment " + amt + " (" + str("payMethod") + ") on " + id, id);
        Store.save();
        UI.toast(t("toast.saved"), "ok"); render(); break;
      }

      case "pay-del": {
        const j = Store.job(id); if (!j) break;
        const idx = parseInt(el.getAttribute("data-index"), 10);
        if (!isFinite(idx) || idx < 0 || !j.payments || idx >= j.payments.length) break;
        j.payments.splice(idx, 1);
        Store.updateJob(id, { payments: j.payments });
        render(); break;
      }

      case "invoice-issue": {
        const j = Store.job(id); if (!j) break;
        if (!j.invoice) {
          j.invoice = { no: Store.nextInvoiceNo(), issuedAt: new Date().toISOString() };
          Store.audit("invoice.issue", "Invoice " + j.invoice.no + " issued for " + id, id);
          Store.save();
        }
        UI.toast(t("toast.saved"), "ok"); render(); break;
      }

      case "invoice-bulk": {
        let n = 0;
        const now = new Date().toISOString();
        Store.jobs().forEach(j => {
          if (!j.invoice && j.status === "Delivered") {
            j.invoice = { no: Store.nextInvoiceNo(), issuedAt: now };
            Store.audit("invoice.issue", "Invoice " + j.invoice.no + " issued for " + j.id, j.id);
            n += 1;
          }
        });
        Store.save();
        UI.toast(t("toast.saved") + (n ? " (" + n + ")" : ""), "ok");
        render(); break;
      }

      case "print-jobcard": Views.printJobCard(id); break;
      case "print-invoice": Views.printInvoice(id, el.getAttribute("data-mode") || "invoice"); break;

      case "warranty-save": {
        const j = Store.job(id); if (!j) break;
        const days = Math.max(0, Math.round(num("jWdays")));
        const policy = ($("jPolicy") || {}).value || j.warrantyPolicy || "keep";
        const w = j.warranty && typeof j.warranty === "object" ? j.warranty : { days: days, start: "", expiry: "" };
        w.days = days;
        j.warranty = w;
        j.warrantyPolicy = policy;
        if (j.status === "Delivered" || j.status === "Closed (Warranty)") {
          const base = j.deliveredAt || new Date().toISOString();
          if (j.type === "WARRANTY" && policy === "keep") {
            const p = j.parentId ? Store.job(j.parentId) : null;
            const pw = p && p.warranty ? p.warranty : null;
            if (pw && pw.expiry) { w.start = pw.start || ""; w.expiry = pw.expiry; }
            else { w.start = ""; w.expiry = ""; }
          } else {
            w.start = days > 0 ? base : "";
            w.expiry = days > 0 ? Store.addDays(base, days) : "";
          }
        } else if (days === 0) {
          w.start = ""; w.expiry = "";
        }
        Store.updateJob(id, {});
        UI.toast(t("toast.saved"), "ok"); render(); break;
      }

      case "spawn-claim": spawnModal(id); break;
      case "spawn-confirm": spawnConfirm(id); break;

      case "job-delete": {
        if (!confirm(t("c.delete") + " " + id + " ?")) break;
        Store.deleteJob(id);
        UI.toast(t("job.deleted"), "ok");
        navigate("#/dashboard"); break;
      }

      case "wa-job": UI.openWhatsApp(id, el.getAttribute("data-type") || "status"); break;

      case "photo-pick": pickPhoto(id); break;
      case "photo-del": await deletePhoto(id, el.getAttribute("data-photo")); break;

      case "w-search": warrantySearch(); break;

      case "tpl-save": {
        const type = ($("tplType") || {}).value;
        const lang = ($("tplLang") || {}).value || LANG;
        const body = ($("tplBody") || {}).value || "";
        if (!type || !lang) break;
        const s = Store.settings();
        s.templates = s.templates || {};
        s.templates[lang] = s.templates[lang] || {};
        s.templates[lang][type] = body;
        Store.save();
        UI.toast(t("toast.saved"), "ok"); break;
      }

      case "tpl-reset": {
        const type = ($("tplType") || {}).value;
        const lang = ($("tplLang") || {}).value || LANG;
        const s = Store.settings();
        s.templates[lang][type] = DEFAULT_TEMPLATES[lang][type];
        Store.save();
        if ($("tplBody")) $("tplBody").value = DEFAULT_TEMPLATES[lang][type];
        UI.toast(t("toast.saved"), "ok"); break;
      }

      case "msg-generate": msgGenerate(); break;

      case "msg-send": {
        const jobId = ($("pvJob") || {}).value;
        if (!jobId) { UI.toast(t("msg.pickJobFirst"), "err"); break; }
        const j = Store.job(jobId);
        if (!j || !UI.normalizePhone(j.customer.phone)) { UI.toast(t("toast.noPhone"), "err"); break; }
        const type = ($("pvType") || {}).value || "status";
        let text = ($("pvBody") || {}).value || "";
        if (!text.trim()) text = UI.buildMessage(jobId, type, LANG);
        UI.logWhatsApp(jobId, type, text);
        window.open(UI.waLink(j.customer.phone, text), "_blank", "noopener");
        UI.toast(t("toast.waLogged"), "ok");
        break;
      }

      case "msg-copy": {
        const text = ($("pvBody") || {}).value || "";
        if (text) UI.copyText(text);
        break;
      }

      case "settings-save": settingsSave(); break;

      case "autolock-save": {
        const v = parseInt(($("sAutoLock") || {}).value, 10);
        Store.setAutoLock(isNaN(v) ? 10 : v);
        lastActivity = Date.now();
        UI.toast(t("set.autoLockSaved"), "ok");
        break;
      }

      case "user-new": UI.openModal(Views.userFormHTML(null)); break;
      case "user-edit": {
        const u = Store.user(id);
        if (u) UI.openModal(Views.userFormHTML(u));
        break;
      }
      case "user-save": {
        const name = str("uName");
        const username = str("uUsername");
        const role = ($("uRole") || {}).value === "staff" ? "staff" : "admin";
        if (id) {
          const existing = Store.user(id);
          if (!existing) break;
          const me = Store.currentUser();
          const isSelf = !!(me && me.id === id);
          const patch = {
            name: name, role: role,
            active: $("uActive") ? !!$("uActive").checked : existing.active
          };
          if (!isSelf) patch.username = username;
          const res = Store.updateUser(id, patch);
          if (!res.ok) { UI.toast(authErrText(res.error), "err"); break; }
          UI.closeModal();
          UI.toast(t("user.saved"), "ok");
          render();
        } else {
          const pass = ($("uPass") || {}).value || "";
          const pass2 = ($("uPass2") || {}).value || "";
          if (pass.length < 4) { UI.toast(t("auth.errPass"), "err"); break; }
          if (pass !== pass2) { UI.toast(t("auth.errPassMatch"), "err"); break; }
          const res = Store.createUser({ name: name, username: username, role: role, password: pass });
          if (!res.ok) { UI.toast(authErrText(res.error), "err"); break; }
          UI.closeModal();
          UI.toast(t("user.saved"), "ok");
          render();
        }
        break;
      }
      case "user-resetpw": {
        const u = Store.user(id);
        if (u) UI.openModal(Views.userResetPwHTML(u));
        break;
      }
      case "user-resetpw-save": {
        const u = Store.user(id);
        if (!u) break;
        const pass = ($("rpPass") || {}).value || "";
        const pass2 = ($("rpPass2") || {}).value || "";
        if (pass.length < 4) { UI.toast(t("auth.errPass"), "err"); break; }
        if (pass !== pass2) { UI.toast(t("auth.errPassMatch"), "err"); break; }
        const res = Store.resetPassword(id, pass);
        if (!res.ok) { UI.toast(authErrText(res.error), "err"); break; }
        UI.closeModal();
        UI.toast(t("auth.pwReset", { name: u.name || u.username }), "ok");
        break;
      }
      case "user-toggle": {
        const u = Store.user(id);
        if (!u) break;
        const makeActive = el.getAttribute("data-active") !== "1";
        if (!makeActive && !confirm(t("user.deleteWarn") + "\n" + (u.name || u.username))) break;
        const res = Store.updateUser(id, { active: makeActive });
        if (!res.ok) { UI.toast(authErrText(res.error), "err"); break; }
        UI.toast(t(makeActive ? "user.toggleOn" : "user.toggleOff", { name: u.name || u.username }), "ok");
        render();
        break;
      }
      case "user-del": {
        const u = Store.user(id);
        if (!u) break;
        if (!confirm(t("user.deleteWarn") + "\n" + (u.name || u.username) + " (@" + u.username + ")")) break;
        const res = Store.deleteUser(id);
        if (!res.ok) { UI.toast(authErrText(res.error), "err"); break; }
        UI.toast(t("user.deleted"), "ok");
        render();
        break;
      }

      case "tg-save": tgSave(); break;
      case "tg-detect": await tgDetect(); break;
      case "tg-test": await tgTest(); break;
      case "tg-backup": await tgBackup(); break;
      case "tg-full-backup": await tgFullBackup(); break;
      case "tg-restore": await tgRestore(el.getAttribute("data-source") || "auto"); break;

      case "backup-export": {
        const json = Store.backupJSON();
        UI.download(Store.backupFilename(), json, "application/json");
        UI.toast(t("set.downloadOk"), "ok");
        if (currentRoute().name === "settings") render();
        break;
      }

      case "backup-import": {
        const inp = $("importFile");
        if (inp) inp.click();
        break;
      }

      case "data-reset": {
        if (str("resetWord") !== "DELETE") { UI.toast(t("set.resetConfirm"), "err"); break; }
        if (!confirm(t("set.resetWarn"))) break;
        Store.reset();
        Store.init();
        UI.toast(t("set.resetDone"), "ok");
        navigate("#/dashboard");
        render();
        break;
      }

      case "quick-backup": {
        UI.download(Store.backupFilename(), Store.backupJSON(), "application/json");
        UI.toast(t("set.downloadOk"), "ok");
        break;
      }
    }
  });

  /* ================= INPUT / CHANGE EVENTS ================= */
  document.addEventListener("input", function (ev) {
    const id = ev.target.id;
    if (id === "dashSearch") refreshJobList();
    if (id === "custSearch") refreshCustList();
    if (id === "wSearch") warrantySearch();
  });

  document.addEventListener("change", function (ev) {
    const id = ev.target.id;
    if (id === "dashType" || id === "dashStatus") refreshJobList();
    if (id === "custTypeFilter") refreshCustList();

    /* intake: pick a saved customer / auto-fill from a typed customer name */
    if (id === "iCustomerPick") {
      const c = Store.customer(ev.target.value);
      if (c) {
        if ($("iName")) $("iName").value = c.name;
        if ($("iPhone")) $("iPhone").value = c.phone ? (UI.prettyPhone(c.phone) || c.phone) : "";
        if ($("iAltPhone")) $("iAltPhone").value = c.altPhone ? (UI.prettyPhone(c.altPhone) || c.altPhone) : "";
        if ($("iAddress")) $("iAddress").value = c.address || (c.area ? c.area + ", Sri Lanka" : "");
      }
    }
    if (id === "iName") {
      const nm = str("iName");
      if (nm) {
        const c = Store.findCustomerMatch(nm, "");
        if (c) {
          if ($("iPhone") && !str("iPhone") && c.phone) $("iPhone").value = UI.prettyPhone(c.phone) || c.phone;
          if ($("iAltPhone") && !str("iAltPhone") && c.altPhone) $("iAltPhone").value = UI.prettyPhone(c.altPhone) || c.altPhone;
          if ($("iAddress") && !str("iAddress") && (c.address || c.area)) $("iAddress").value = c.address || (c.area + ", Sri Lanka");
          if ($("iCustomerPick")) $("iCustomerPick").value = c.id;
        }
      }
    }

    /* intake: serial typed manually → analyze serial format / board + optional vendor proxy */
    if (id === "iSerial") {
      const sn = str("iSerial");
      if (sn.length >= 5) {
        const text = (lastOcr && lastOcr.text && lastOcr.target === "iSerial") ? lastOcr.text : "";
        analyzeSerial(sn, text).then(info => applyLookup(info, "iSerial", "", "", {}));
      }
    }

    /* intake: common fault picker appends to the Reported Fault box */
    if (id === "iFaultPick") {
      const idx = ev.target.value;
      if (idx !== "" && idx != null) {
        const txt = Lookup.faults(LANG)[Number(idx)];
        const box = $("iFault");
        if (box && txt && box.value.indexOf(txt) < 0) {
          const cur = box.value.trim().replace(/[;\s]+$/, "");
          box.value = cur ? cur + "; " + txt : txt;
        }
        ev.target.value = "";
      }
    }

    if (id === "tplType" || id === "tplLang") {
      const type = ($("tplType") || {}).value;
      const lang = ($("tplLang") || {}).value || LANG;
      if ($("tplBody")) $("tplBody").value = UI.getTemplate(lang, type);
    }
    if (id === "pvJob" || id === "pvType") msgGenerate();

    if (id === "importFile") {
      if (!Store.isAdmin()) { ev.target.value = ""; UI.toast(t("auth.adminOnly"), "err"); return; }
      const file = ev.target.files && ev.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        let parsed = null;
        try { parsed = JSON.parse(reader.result); } catch (e) { parsed = null; }
        if (!parsed || !Array.isArray(parsed.jobs)) { UI.toast(t("set.importBad"), "err"); ev.target.value = ""; return; }
        const mode = ($("importMode") || {}).value || "replace";
        if (!confirm(t("set.importWarn"))) { ev.target.value = ""; return; }
        const res = Store.importObject(parsed, mode);
        if (!res.ok) { UI.toast(t("set.importBad"), "err"); }
        else {
          UI.toast(t("set.importDone", { n: res.count }), "ok");
          const s = Store.settings();
          LANG = s.lang === "en" ? "en" : "si";
          setLang(LANG);
          render();
        }
        ev.target.value = "";
      };
      reader.readAsText(file);
    }

    if (ev.target.classList && ev.target.classList.contains("check")) {
      // updates handled on click of label checkbox natively
    }
  });

  document.addEventListener("change", function (ev) {
    if (ev.target && ev.target.type === "checkbox" && ev.target.closest("label.check")) {
      ev.target.closest("label.check").classList.toggle("on", ev.target.checked);
    }
  });

  /* modal backdrop close */
  document.addEventListener("click", function (ev) {
    const m = $("modal");
    if (ev.target === m) UI.closeModal();
  });

  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") UI.closeModal();
    if (ev.key === "Enter" && ev.target && ev.target.id === "wSearch") {
      ev.preventDefault();
      warrantySearch();
    }
  });

  /* language toggle (top bar + login screen) */
  $("btnLang").addEventListener("click", toggleLang);
  if ($("btnAuthLang")) $("btnAuthLang").addEventListener("click", function () {
    if (!Store.currentUser() && $("auUsername")) authPrefill = String($("auUsername").value || authPrefill || "").trim();
    toggleLang();
  });
  if ($("btnUser")) $("btnUser").addEventListener("click", function () {
    const u = Store.currentUser();
    if (u) UI.openModal(Views.accountModalHTML(u));
  });
  if ($("btnLock")) $("btnLock").addEventListener("click", function () { lockApp("manual"); });

  /* ================= BOOT ================= */
  window.addEventListener("hashchange", render);

  /* Another tab wrote to the same device database: reload it so this tab never
     saves stale state over the newer data. While a modal or a field is being
     edited the screen is left alone (memory is already refreshed), otherwise
     the view is re-rendered with the new data. */
  window.addEventListener("storage", function (ev) {
    if (ev.key !== "btechfix.db.v1") return;
    Store.reloadFromStorage();
    const desiredLang = Store.settings().lang === "en" ? "en" : "si";
    if (desiredLang !== LANG) { LANG = desiredLang; setLang(LANG); }
    if (!Store.currentUser()) { document.body.classList.remove("is-job"); showAuthScreen(); return; }
    const m = $("modal");
    const ae = document.activeElement;
    const editing = ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && ae.closest && ae.closest("#app, #modal");
    renderChrome();
    applyBrand();
    if ((m && !m.hidden) || editing) return;
    render();
  });

  Store.init();
  Store.setChangeHandler(tgAutoSchedule);
  Store.setSaveErrorHandler(function () { UI.toast(t("toast.saveFail"), "err"); });
  const savedLang = Store.settings().lang;
  if (savedLang === "en") LANG = "en";
  setLang(LANG);
  const recovered = Store.recovery();
  if (recovered) {
    setTimeout(function () { UI.toast(t("toast.dbRecovered"), "err"); }, 500);
  }
  Store.restoreSession();
  if (!location.hash) location.hash = "#/dashboard";

  startIdleWatch();
  refreshAuthGate();
  if (Store.currentUser() && Store.isAdmin()) settingsRefreshTelegram();

  /* PWA service worker (only when served over http/https) */
  if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () { /* offline cache optional */ });
    });
  }
})();
