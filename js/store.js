/* store.js — data model, persistence and business rules */

const STORE_KEY = "btechfix.db.v1";

const STATUS_FLOW = {
  NORMAL: ["Received", "Diagnosing", "Waiting Approval", "Waiting Parts", "Repairing",
           "QC Testing", "Ready for Collection", "Delivered", "Returned No Fix"],
  WARRANTY: ["Warranty Claim Received", "Warranty Diagnosing", "Warranty Repairing",
             "Warranty QC", "Ready (Warranty)", "Closed (Warranty)"]
};
const FINAL_STATUS = ["Delivered", "Returned No Fix", "Closed (Warranty)"];
const READY_STATUS = ["Ready for Collection", "Ready (Warranty)"];

const STATUS_BADGE = {
  "Received": "badge-neutral",
  "Diagnosing": "badge-info",
  "Waiting Approval": "badge-warn",
  "Waiting Parts": "badge-warn",
  "Repairing": "badge-info",
  "QC Testing": "badge-info",
  "Ready for Collection": "badge-ok",
  "Delivered": "badge-brand",
  "Returned No Fix": "badge-danger",
  "Warranty Claim Received": "badge-violet",
  "Warranty Diagnosing": "badge-violet",
  "Warranty Repairing": "badge-violet",
  "Warranty QC": "badge-violet",
  "Ready (Warranty)": "badge-ok",
  "Closed (Warranty)": "badge-brand"
};

const DEFAULT_TEMPLATES = {
  si: {
    intake:
      "ආයුබෝවන් {customer} 👋\n\n" +
      "ඔබගේ {device} උපාංගය {shop} වෙත භාරගෙන ඇත.\n\n" +
      "🔖 Job ID: {job_id}\n" +
      "🛠 දෝෂය: {fault}\n" +
      "💰 ඇස්තමේන්තුව: {amount}\n\n" +
      "අලුත්වැඩියාවේ තත්ත්වය පිළිබඳව අපි ඔබට දැනුම් දෙන්නෙමු.\n\n" +
      "{shop} | {phone}",
    status:
      "ආයුබෝවන් {customer} 👋\n\n" +
      "{job_id} — {device}\n" +
      "📌 වර්තමාන තත්ත්වය: {status}\n" +
      "{note}\n\n" +
      "{shop} | {phone}",
    ready:
      "ආයුබෝවන් {customer} 👋\n\n" +
      "ඔබගේ {device} ({job_id}) එකතු කරගැනීමට සූදානම් ✅\n" +
      "💰 ගෙවීමට ඇති මුදල: {amount}\n\n" +
      "🕘 වැඩපොළ විවෘත වේලාවන්: {hours}\n" +
      "එම වේලාවන් තුළ එකතු කරගන්න.\n\n" +
      "{shop} | {phone}",
    invoice:
      "ආයුබෝවන් {customer} 👋\n\n" +
      "{job_id} සඳහා බිල්පත:\n" +
      "💰 මුළු එකතුව: {amount}\n\n" +
      "ඔබගේ විශ්වාසයට ස්තූතියි!\n" +
      "{shop} | {phone}",
    warranty:
      "ආයුබෝවන් {customer} 👋\n\n" +
      "{job_id} ({device}) සඳහා වොරන්ටි {warranty_expiry} දක්වා වලංගුයි 🛡\n\n" +
      "වොරන්ටි ආවරණය අලුත්වැඩියා කළ දෝෂයට පමණක් අදාළ වේ.\n\n" +
      "{shop} | {phone}",
    delivered:
      "ආයුබෝවන් {customer} 👋\n\n" +
      "{device} ({job_id}) භාරදීම සම්පූර්ණයි ✅\n" +
      "🛡 වොරන්ටි: {warranty_expiry} දක්වා\n\n" +
      "ස්තූතියි!\n" +
      "{shop} | {phone}"
  },
  en: {
    intake:
      "Hello {customer} 👋\n\n" +
      "Your {device} has been received at {shop}.\n\n" +
      "🔖 Job ID: {job_id}\n" +
      "🛠 Reported fault: {fault}\n" +
      "💰 Estimate: {amount}\n\n" +
      "We will keep you updated on the repair status.\n\n" +
      "{shop} | {phone}",
    status:
      "Hello {customer} 👋\n\n" +
      "{job_id} — {device}\n" +
      "📌 Current status: {status}\n" +
      "{note}\n\n" +
      "{shop} | {phone}",
    ready:
      "Hello {customer} 👋\n\n" +
      "Your {device} ({job_id}) is ready for collection ✅\n" +
      "💰 Amount due: {amount}\n\n" +
      "🕘 Workshop hours: {hours}\n" +
      "Please collect it during these hours.\n\n" +
      "{shop} | {phone}",
    invoice:
      "Hello {customer} 👋\n\n" +
      "Invoice for {job_id}:\n" +
      "💰 Total: {amount}\n\n" +
      "Thank you for your trust!\n" +
      "{shop} | {phone}",
    warranty:
      "Hello {customer} 👋\n\n" +
      "Warranty for {job_id} ({device}) is valid until {warranty_expiry} 🛡\n\n" +
      "Coverage applies only to the repaired fault.\n\n" +
      "{shop} | {phone}",
    delivered:
      "Hello {customer} 👋\n\n" +
      "{device} ({job_id}) has been delivered ✅\n" +
      "🛡 Warranty: valid until {warranty_expiry}\n\n" +
      "Thank you!\n" +
      "{shop} | {phone}"
  }
};

/* Shops / dealers that bring devices in (editable in the Customers page) */
const SEED_CUSTOMERS = [
  { name: "Eworld", area: "Wellawatta" },
  { name: "Canocom", area: "Rathmalana" },
  { name: "Vision Technology", area: "Battaramulla" },
  { name: "Lanka Laptop House", area: "Dehiwala" },
  { name: "Modern Computer", area: "Wattala" },
  { name: "EPG Technology", area: "Dehiwala" },
  { name: "Laptop City", area: "Unity Plaza" }
];

/* Public business details (Google Maps / Business Profile listing for "BTech",
   Computer repair service, Dehiwala · collected 2026-12-21; see tests/web-facts.json).
   Everything stays editable in Settings. */
const DEFAULT_SETTINGS = {
  shopName: "BTech Fix",
  tagline: "Laptop Chip-Level Repair",
  address: "Dehiwala, Colombo 10350, Sri Lanka",
  shopPhone: "+94 76 772 5492",
  email: "",
  hoursSi: "සඳුදා–සිකුරාදා 9:30 පෙ.ව. – 5:30 ප.ව. · සෙන–ඉරි නිවාඩු",
  hoursEn: "Mon–Fri 9:30 AM – 5:30 PM · Sat–Sun closed",
  currency: "Rs.",
  defaultWarrantyDays: 30,
  jobPrefix: "JOB",
  laborDefault: 0,
  checkFeeDefault: 0,
  lang: "si",
  telegram: {
    token: "", chatId: "", alerts: false,
    autoSave: false, autoBackup: false,
    lastSyncAt: "", lastSyncMode: "", lastSyncStatus: "", lastSyncError: "", lastSyncAttemptAt: "",
    lastSyncMessageId: null, lastSyncFileId: "", lastSyncBytes: 0, lastSyncJobs: 0, lastSyncKind: "json",
    lastRestoreAt: "", syncLog: []
  },
  lookupProxy: "",
  templates: DEFAULT_TEMPLATES,
  lastBackupAt: "",
  lastAutoBackupDate: "",
  customersSeeded: false,
  businessInfoSeeded: false
};

/* Device-local security: auto-lock idle minutes. Users live in db.users and are
   never written into backups (see exportObject/importObject). */
const DEFAULT_SECURITY = { autoLockMinutes: 10 };
const AUTO_LOCK_CHOICES = [0, 1, 5, 10, 15, 30, 60];

function blankDB() {
  return {
    app: "BTechFix",
    schema: 1,
    createdAt: new Date().toISOString(),
    settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),
    security: JSON.parse(JSON.stringify(DEFAULT_SECURITY)),
    users: [],
    counters: {},
    jobs: [],
    customers: [],
    audit: []
  };
}

const Store = (() => {
  let db = null;
  let changeCb = null;
  let lastSig = "";

  /* Telegram sync metadata changes on every upload; never let it count as a data change. */
  const TG_META_KEYS = [
    "lastSyncAt", "lastSyncMode", "lastSyncStatus", "lastSyncError", "lastSyncAttemptAt",
    "lastSyncMessageId", "lastSyncFileId", "lastSyncBytes", "lastSyncJobs", "lastSyncKind",
    "lastRestoreAt", "syncLog", "lastAutoBackupDate"
  ];

  function cloudSignature() {
    if (!db) return "";
    const srcSettings = db.settings || {};
    const settings = {};
    Object.keys(srcSettings).sort().forEach(k => {
      if (k === "telegram" || k === "lastBackupAt" || k === "lastAutoBackupDate") return;
      settings[k] = srcSettings[k];
    });
    const tg = {};
    const srcTg = srcSettings.telegram || {};
    Object.keys(srcTg).sort().forEach(k => {
      if (TG_META_KEYS.indexOf(k) >= 0) return;
      tg[k] = srcTg[k];
    });
    return JSON.stringify({
      jobs: db.jobs || [],
      customers: db.customers || [],
      counters: db.counters || {},
      settings: settings,
      telegram: tg
    });
  }

  function setChangeHandler(fn) {
    changeCb = typeof fn === "function" ? fn : null;
    lastSig = cloudSignature();
  }

  function deepMerge(base, extra) {
    const out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
    if (!extra || typeof extra !== "object") return out;
    for (const k of Object.keys(extra)) {
      if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
      if (extra[k] && typeof extra[k] === "object" && !Array.isArray(extra[k]) &&
          base && typeof base[k] === "object" && base[k] !== null) {
        out[k] = deepMerge(base[k], extra[k]);
      } else {
        out[k] = extra[k];
      }
    }
    return out;
  }

  function cleanPrefix(v) {
    const p = String(v == null ? "" : v).toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 16);
    return p || "JOB";
  }

  function isPlainObject(v) {
    return !!v && typeof v === "object" && !Array.isArray(v);
  }
  function safeKeys(o) {
    return Object.keys(o).filter(k => k !== "__proto__" && k !== "constructor" && k !== "prototype");
  }
  function strVal(v) { return v == null ? "" : String(v); }
  function numVal(v, d) { const n = Number(v); return isFinite(n) ? n : (d || 0); }
  function isoVal(v) {
    const s = strVal(v);
    if (!s) return "";
    return isNaN(new Date(s).getTime()) ? "" : s;
  }
  function copyAccessories(v) {
    const out = {};
    if (isPlainObject(v)) safeKeys(v).forEach(k => { if (typeof v[k] === "boolean" || typeof v[k] === "string" || typeof v[k] === "number") out[k] = v[k]; });
    return out;
  }

  /* Rebuild every stored job from a known schema so restored / hand-edited data
     can never crash rendering, totals or status updates. */
  function sanitizeJob(raw) {
    if (!isPlainObject(raw)) return null;
    const id = strVal(raw.id).trim();
    if (!id) return null;
    const now = new Date().toISOString();
    const isW = raw.type === "WARRANTY";
    const flow = isW ? STATUS_FLOW.WARRANTY : STATUS_FLOW.NORMAL;
    const status = flow.indexOf(raw.status) >= 0 ? raw.status : flow[0];
    const cc = isPlainObject(raw.customer) ? raw.customer : {};
    const cd = isPlainObject(raw.device) ? raw.device : {};
    const createdAt = isoVal(raw.createdAt) || now;
    const history = (Array.isArray(raw.statusHistory) ? raw.statusHistory : []).filter(isPlainObject)
      .filter(h => flow.indexOf(h.status) >= 0)
      .map(h => ({ status: h.status, note: strVal(h.note), at: isoVal(h.at) || createdAt }));
    const parts = (Array.isArray(raw.parts) ? raw.parts : []).filter(isPlainObject).map(p => ({
      name: strVal(p.name),
      qty: Math.max(0, numVal(p.qty, 0)),
      cost: Math.max(0, numVal(p.cost, 0)),
      price: Math.max(0, numVal(p.price, 0)),
      billable: p.billable !== false
    }));
    const payments = (Array.isArray(raw.payments) ? raw.payments : []).filter(isPlainObject).map(p => ({
      amount: numVal(p.amount, 0), method: strVal(p.method) || "Cash", at: isoVal(p.at) || ""
    }));
    const waLog = (Array.isArray(raw.waLog) ? raw.waLog : []).filter(isPlainObject).map(w => ({
      at: isoVal(w.at) || "", type: strVal(w.type), phone: strVal(w.phone), text: strVal(w.text).slice(0, 4000)
    }));
    const photos = (Array.isArray(raw.photos) ? raw.photos : []).filter(isPlainObject).map(p => ({
      id: strVal(p.id), dataUrl: strVal(p.dataUrl), at: isoVal(p.at) || ""
    })).filter(p => p.id && p.dataUrl);
    const w = isPlainObject(raw.warranty) ? raw.warranty : {};
    const inv = isPlainObject(raw.invoice) && strVal(raw.invoice.no)
      ? { no: strVal(raw.invoice.no), issuedAt: isoVal(raw.invoice.issuedAt) } : null;
    const job = {
      id: id,
      type: isW ? "WARRANTY" : "NORMAL",
      parentId: raw.parentId ? strVal(raw.parentId) : null,
      coverage: isW ? (raw.coverage === "paid" ? "paid" : "covered") : "",
      warrantyPolicy: raw.warrantyPolicy === "reset" ? "reset" : "keep",
      createdAt: createdAt,
      updatedAt: isoVal(raw.updatedAt) || createdAt,
      customer: { name: strVal(cc.name), phone: strVal(cc.phone), altPhone: strVal(cc.altPhone), address: strVal(cc.address) },
      device: { brand: strVal(cd.brand), model: strVal(cd.model), serial: strVal(cd.serial), type: strVal(cd.type) || "Laptop" },
      accessories: copyAccessories(raw.accessories),
      fault: strVal(raw.fault),
      condition: strVal(raw.condition),
      checkFee: Math.max(0, numVal(raw.checkFee, 0)),
      advance: Math.max(0, numVal(raw.advance, 0)),
      status: status,
      statusHistory: history.length ? history : [{ status: status, note: "", at: createdAt }],
      techNotes: strVal(raw.techNotes),
      customerNote: strVal(raw.customerNote),
      parts: parts,
      labor: Math.max(0, numVal(raw.labor, 0)),
      discount: Math.max(0, numVal(raw.discount, 0)),
      payments: payments,
      invoice: inv,
      warranty: { days: Math.max(0, numVal(w.days, 0)), start: isoVal(w.start), expiry: isoVal(w.expiry) },
      deliveredAt: isoVal(raw.deliveredAt),
      photos: photos,
      waLog: waLog
    };
    if (raw.customerId) job.customerId = strVal(raw.customerId);
    return job;
  }

  function sanitizeCustomer(raw) {
    if (!isPlainObject(raw)) return null;
    const id = strVal(raw.id).trim();
    if (!id) return null;
    return {
      id: id,
      name: strVal(raw.name).trim(),
      phone: strVal(raw.phone).trim(),
      altPhone: strVal(raw.altPhone).trim(),
      address: strVal(raw.address).trim(),
      area: strVal(raw.area).trim(),
      type: raw.type === "individual" ? "individual" : "shop",
      notes: strVal(raw.notes).trim(),
      createdAt: isoVal(raw.createdAt) || new Date().toISOString()
    };
  }

  function sanitizeAudit(raw) {
    if (!isPlainObject(raw)) return null;
    const text = strVal(raw.text);
    if (!text) return null;
    return {
      at: isoVal(raw.at) || "",
      type: strVal(raw.type),
      text: text.slice(0, 1000),
      jobId: strVal(raw.jobId)
    };
  }

  function sanitizeCounters(raw) {
    const out = {};
    if (isPlainObject(raw)) safeKeys(raw).forEach(k => {
      const n = Number(raw[k]);
      if (isFinite(n) && n >= 0) out[k] = Math.floor(n);
    });
    return out;
  }

  function sanitizeList(raw, fn) {
    const out = [], seen = new Set();
    (Array.isArray(raw) ? raw : []).forEach(item => {
      const v = fn(item);
      if (!v || seen.has(v.id)) return;
      seen.add(v.id);
      out.push(v);
    });
    return out;
  }

  function normalizeDb(d) {
    if (!isPlainObject(d)) d = blankDB();
    if (!isPlainObject(d.settings)) d.settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
    if (!isPlainObject(d.settings.telegram)) d.settings.telegram = {};
    d.jobs = sanitizeList(d.jobs, sanitizeJob);
    d.customers = sanitizeList(d.customers, sanitizeCustomer);
    d.audit = (Array.isArray(d.audit) ? d.audit : []).map(sanitizeAudit).filter(Boolean);
    d.counters = sanitizeCounters(d.counters);
    return d;
  }

  let recoveryInfo = null;

  function parseStoredDb(raw) {
    if (!raw) return blankDB();
    let parsed = null;
    let bad = false;
    try { parsed = JSON.parse(raw); } catch (e) { bad = true; }
    if (!bad && (!isPlainObject(parsed))) bad = true;
    if (bad) {
      const at = new Date().toISOString();
      try {
        localStorage.setItem(STORE_KEY + ".corrupt", raw);
        localStorage.setItem(STORE_KEY + ".corrupt.at", at);
      } catch (e) { /* storage unavailable/full */ }
      recoveryInfo = { at: at, bytes: String(raw).length, key: STORE_KEY + ".corrupt" };
      console.error("Database was corrupt — raw copy kept at " + STORE_KEY + ".corrupt; starting with a fresh copy", parsed);
      return blankDB();
    }
    return normalizeDb(deepMerge(blankDB(), parsed));
  }

  /* skipSave=true is used when re-reading another tab's write: a tab must never
     write back (e.g. while seeding defaults) over what the active tab just saved. */
  function ensureDefaults(skipSave) {
    if (!isPlainObject(db.settings)) db.settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
    if (db.settings.jobPrefix !== cleanPrefix(db.settings.jobPrefix)) {
      db.settings.jobPrefix = cleanPrefix(db.settings.jobPrefix);
    }
    if (!db.settings.templates) db.settings.templates = JSON.parse(JSON.stringify(DEFAULT_TEMPLATES));
    for (const l of ["si", "en"]) {
      if (!isPlainObject(db.settings.templates[l])) db.settings.templates[l] = {};
      for (const k in DEFAULT_TEMPLATES[l]) {
        if (!db.settings.templates[l][k]) db.settings.templates[l][k] = DEFAULT_TEMPLATES[l][k];
      }
    }
    if (!Array.isArray(db.jobs)) db.jobs = [];
    if (!Array.isArray(db.customers)) db.customers = [];
    if (!Array.isArray(db.audit)) db.audit = [];
    if (!Array.isArray(db.users)) db.users = [];
    db.users = db.users.filter(u => u && u.id && u.username);
    if (!db.security || typeof db.security !== "object") db.security = JSON.parse(JSON.stringify(DEFAULT_SECURITY));
    if (typeof db.security.autoLockMinutes !== "number" || isNaN(db.security.autoLockMinutes)) db.security.autoLockMinutes = DEFAULT_SECURITY.autoLockMinutes;
    if (!db.settings.customersSeeded) {
      SEED_CUSTOMERS.forEach(c => insertCustomer({ name: c.name, area: c.area, type: "shop" }));
      db.settings.customersSeeded = true;
      if (!skipSave) save();
    }
    if (!db.settings.businessInfoSeeded) {
      // Existing local databases from before the public listing lookup: fill only
      // untouched blanks / old placeholder values; never overwrite custom details.
      if (!String(db.settings.shopPhone || "").trim()) db.settings.shopPhone = DEFAULT_SETTINGS.shopPhone;
      if (!String(db.settings.address || "").trim() || db.settings.address === "Dehiwala, Sri Lanka") {
        db.settings.address = DEFAULT_SETTINGS.address;
      }
      db.settings.businessInfoSeeded = true;
      if (!skipSave) save();
    }
  }

  function init() {
    recoveryInfo = null;
    let raw = null;
    try { raw = localStorage.getItem(STORE_KEY); } catch (e) { raw = null; }
    db = parseStoredDb(raw);
    ensureDefaults();
    return db;
  }

  /* Re-read the database after another tab wrote to localStorage. */
  function reloadFromStorage() {
    recoveryInfo = null;
    let raw = null;
    try { raw = localStorage.getItem(STORE_KEY); } catch (e) { raw = null; }
    db = parseStoredDb(raw);
    ensureDefaults(true);
    lastSig = cloudSignature();
    return db;
  }

  function recovery() { return recoveryInfo ? Object.assign({}, recoveryInfo) : null; }

  let saveErrCb = null;
  function setSaveErrorHandler(fn) { saveErrCb = typeof fn === "function" ? fn : null; }

  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(db));
      const sig = cloudSignature();
      if (sig !== lastSig) {
        lastSig = sig;
        if (changeCb) {
          try { changeCb(); } catch (e) { console.warn("Change handler failed", e); }
        }
      }
      return true;
    } catch (e) {
      console.error("Save failed", e);
      if (saveErrCb) { try { saveErrCb(e); } catch (e2) { /* ignore */ } }
      return false;
    }
  }

  function data() { return db; }
  function settings() { return db.settings; }

  function audit(type, text, jobId) {
    db.audit.unshift({ at: new Date().toISOString(), type: type, text: text, jobId: jobId || "" });
    if (db.audit.length > 4000) db.audit.length = 4000;
  }

  /* ---------- ids ---------- */
  function year() { return String(new Date().getFullYear()); }

  function nextJobId() {
    const y = year();
    const prefix = cleanPrefix(db.settings.jobPrefix);
    let seq = Number(db.counters["job" + y] || 0);
    let id;
    do {
      seq += 1;
      id = prefix + "-" + y + "-" + String(seq).padStart(3, "0");
    } while (db.jobs.some(j => j.id === id));
    db.counters["job" + y] = seq;
    return id;
  }

  function peekJobId() {
    const y = year();
    const prefix = cleanPrefix(db.settings.jobPrefix);
    let seq = Number(db.counters["job" + y] || 0);
    let id;
    do {
      seq += 1;
      id = prefix + "-" + y + "-" + String(seq).padStart(3, "0");
    } while (db.jobs.some(j => j.id === id));
    return id;
  }

  function nextInvoiceNo() {
    const y = year();
    let seq = Number(db.counters["inv" + y] || 0);
    let no;
    do {
      seq += 1;
      no = "INV-" + y + "-" + String(seq).padStart(3, "0");
    } while (db.jobs.some(j => j.invoice && j.invoice.no === no));
    db.counters["inv" + y] = seq;
    return no;
  }

  function nextClaimId(parentId) {
    const existing = db.jobs.filter(j => j.parentId === parentId).length;
    let n = existing + 1;
    let id;
    do {
      id = parentId + "-W" + n;
      n += 1;
    } while (db.jobs.some(j => j.id === id));
    return id;
  }

  /* ---------- jobs ---------- */
  function jobs() {
    return db.jobs.slice().sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
  }

  function job(id) { return db.jobs.find(j => j.id === id) || null; }

  function addJob(input) {
    const now = new Date().toISOString();
    const base = Object.assign({
      id: nextJobId(),
      type: "NORMAL",
      parentId: null,
      coverage: "",
      warrantyPolicy: "keep",
      createdAt: now,
      updatedAt: now,
      customer: { name: "", phone: "", altPhone: "", address: "" },
      device: { brand: "", model: "", serial: "", type: "Laptop" },
      accessories: {},
      fault: "",
      condition: "",
      checkFee: 0,
      advance: 0,
      status: "Received",
      statusHistory: [{ status: "Received", note: "", at: now }],
      techNotes: "",
      customerNote: "",
      parts: [],
      labor: 0,
      discount: 0,
      payments: [],
      invoice: null,
      warranty: { days: Number(db.settings.defaultWarrantyDays) || 0, start: "", expiry: "" },
      deliveredAt: "",
      photos: [],
      waLog: []
    }, input || {});
    const j = sanitizeJob(base) || base;
    if (input && input.customerId) j.customerId = String(input.customerId);
    j.statusHistory = j.statusHistory || [{ status: j.status, note: "", at: now }];
    db.jobs.push(j);
    audit("job.create", "Job created: " + j.id + " — " + (j.customer.name || ""), j.id);
    upsertCustomerForJob(j);
    save();
    return j;
  }

  function updateJob(id, patch) {
    const j = job(id);
    if (!j) return null;
    Object.assign(j, patch);
    j.updatedAt = new Date().toISOString();
    save();
    return j;
  }

  function deleteJob(id) {
    const idx = db.jobs.findIndex(j => j.id === id);
    if (idx < 0) return false;
    const j = db.jobs[idx];
    db.jobs.splice(idx, 1);
    audit("job.delete", "Job deleted: " + j.id, j.id);
    save();
    try {
      if (typeof PhotoStore !== "undefined" && PhotoStore && PhotoStore.remove) {
        PhotoStore.remove(id).catch(function () { /* ignore */ });
      }
    } catch (e) { /* ignore */ }
    return true;
  }

  /* ---------- customers ---------- */
  function nextCustomerId() {
    let seq = Number(db.counters.customer || 0);
    let id;
    do {
      seq += 1;
      id = "CUS-" + String(seq).padStart(3, "0");
    } while (db.customers.some(c => c.id === id));
    db.counters.customer = seq;
    return id;
  }

  function insertCustomer(d) {
    const now = new Date().toISOString();
    const c = {
      id: nextCustomerId(),
      name: String((d && d.name) || "").trim(),
      phone: String((d && d.phone) || "").trim(),
      altPhone: String((d && d.altPhone) || "").trim(),
      address: String((d && d.address) || "").trim(),
      area: String((d && d.area) || "").trim(),
      type: (d && d.type) || "shop",
      notes: String((d && d.notes) || "").trim(),
      createdAt: now
    };
    if (!Array.isArray(db.customers)) db.customers = [];
    db.customers.push(c);
    return c;
  }

  function customers() {
    return (db.customers || []).slice().sort((a, b) => a.name.localeCompare(b.name));
  }

  function customer(id) {
    return (db.customers || []).find(c => c.id === id) || null;
  }

  function addCustomer(d) {
    const c = insertCustomer(d);
    audit("customer.add", "Customer added: " + c.name + (c.area ? " (" + c.area + ")" : ""), "");
    save();
    return c;
  }

  function updateCustomer(id, patch) {
    const c = customer(id);
    if (!c) return null;
    const p = patch || {};
    // Capture matching jobs before changing name/phone (matching may rely on them).
    const affected = customerJobs(c);
    ["name", "phone", "altPhone", "address", "area", "type", "notes"].forEach(k => {
      if (p[k] !== undefined) c[k] = String(p[k] || "").trim();
    });
    const now = new Date().toISOString();
    affected.forEach(match => {
      const j = db.jobs.find(x => x.id === match.id);
      if (!j) return;
      let changed = false;
      ["name", "phone", "altPhone", "address"].forEach(k => {
        if (p[k] !== undefined && j.customer[k] !== c[k]) { j.customer[k] = c[k]; changed = true; }
      });
      if (j.customerId !== c.id) { j.customerId = c.id; changed = true; }
      if (changed) j.updatedAt = now;
    });
    save();
    return c;
  }

  function deleteCustomer(id) {
    const idx = (db.customers || []).findIndex(c => c.id === id);
    if (idx < 0) return false;
    const c = db.customers[idx];
    db.customers.splice(idx, 1);
    audit("customer.delete", "Customer deleted: " + c.name, "");
    save();
    return true;
  }

  function findCustomerMatch(name, phone) {
    const n = String(name || "").trim().toLowerCase();
    const p = digits(phone);
    return (db.customers || []).find(c =>
      (p && p.length >= 9 && digits(c.phone) === p) ||
      (n && c.name.trim().toLowerCase() === n)) || null;
  }

  function upsertCustomerForJob(job) {
    let c = job.customerId ? customer(job.customerId) : null;
    if (!c) c = findCustomerMatch(job.customer.name, job.customer.phone);
    if (c) {
      if (!c.phone && job.customer.phone) c.phone = job.customer.phone;
      if (!c.address && job.customer.address) c.address = job.customer.address;
      job.customerId = c.id;
      save();
      return c;
    }
    c = insertCustomer({
      name: job.customer.name, phone: job.customer.phone, altPhone: job.customer.altPhone,
      address: job.customer.address, type: "individual"
    });
    job.customerId = c.id;
    audit("customer.add", "Customer auto-added from job " + job.id + ": " + c.name, job.id);
    save();
    return c;
  }

  function customerJobs(c) {
    if (!c) return [];
    const cp = digits(c.phone);
    const cn = String(c.name || "").trim().toLowerCase();
    return jobs().filter(j =>
      j.customerId === c.id ||
      (cp && cp.length >= 9 && digits(j.customer.phone) === cp) ||
      (cn && String(j.customer.name || "").trim().toLowerCase() === cn));
  }

  function customerStats(c) {
    const list = customerJobs(c);
    let paid = 0, due = 0;
    list.forEach(j => { const tt = totals(j); paid += tt.paid; due += tt.balance; });
    return { jobs: list.length, paid: paid, due: due };
  }

  /* ---------- totals ---------- */
  function totals(j) {
    const parts = Array.isArray(j.parts) ? j.parts : [];
    const partsBillable = parts.reduce((s, p) => s + (p.billable === false ? 0 : (Number(p.qty) || 0) * (Number(p.price) || 0)), 0);
    const partsCogs = parts.reduce((s, p) => s + (Number(p.qty) || 0) * (Number(p.cost) || 0), 0);
    const labor = Number(j.labor) || 0;
    const discount = Number(j.discount) || 0;
    const checkFee = Number(j.checkFee) || 0;
    const covered = j.type === "WARRANTY" && j.coverage === "covered";
    const subtotal = partsBillable + labor + checkFee;
    const total = covered ? 0 : Math.max(0, subtotal - discount);
    const advance = Number(j.advance) || 0;
    const payments = (j.payments || []).reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const received = covered ? 0 : advance + payments;
    const paid = covered ? 0 : Math.min(Math.max(0, received), total);
    const overpaid = covered ? 0 : Math.max(0, received - total);
    const balance = covered ? 0 : Math.max(0, total - paid);
    const profit = covered ? 0 - partsCogs : paid - partsCogs;
    return { partsBillable, partsCogs, labor, checkFee, discount, subtotal, total, advance, payments, received, paid, overpaid, balance, profit, covered };
  }

  function isFinal(j) { return FINAL_STATUS.indexOf(j.status) >= 0; }
  function isReady(j) { return READY_STATUS.indexOf(j.status) >= 0; }

  function localMonthKey(value) {
    const d = value ? new Date(value) : new Date();
    if (isNaN(d.getTime())) return "";
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
  }

  function kpis() {
    const all = db.jobs;
    const month = localMonthKey();
    let revenue = 0, monthRevenue = 0, warrantyOpen = 0, inProgress = 0, ready = 0, delivered = 0, claims = 0;
    for (const j of all) {
      const tt = totals(j);
      if (j.type === "WARRANTY") claims += 1;
      if (j.type === "WARRANTY" && !isFinal(j)) warrantyOpen += 1;
      if (isReady(j)) ready += 1;
      else if (!isFinal(j)) inProgress += 1;
      if (j.status === "Delivered" || j.status === "Closed (Warranty)") {
        delivered += 1;
        revenue += tt.paid;
        if (localMonthKey(j.deliveredAt) === month) monthRevenue += tt.paid;
      }
    }
    return { total: all.length, inProgress, ready, delivered, claims, warrantyOpen, revenue, monthRevenue };
  }

  /* ---------- status ---------- */
  function setStatus(id, status, note, opts) {
    const j = job(id);
    if (!j) return null;
    const flow = j.type === "WARRANTY" ? STATUS_FLOW.WARRANTY : STATUS_FLOW.NORMAL;
    const curIdx = flow.indexOf(j.status);
    const nextIdx = flow.indexOf(status);
    if (nextIdx < 0) return null;
    // Never change a job after it reached a final status (e.g. Delivered → Returned No Fix).
    if (j.status !== status && curIdx >= 0 && isFinal(j)) return null;
    // Never move a job backwards through its pipeline (e.g. Delivered → Repairing).
    if (curIdx >= 0 && nextIdx < curIdx) return null;
    const now = new Date().toISOString();
    // Re-saving the same status must not re-stamp deliveredAt / reset warranty / re-issue invoice.
    if (j.status === status) {
      j.updatedAt = now;
      if (note != null) j.customerNote = note;
      if (note) j.statusHistory.push({ status: status, note: note, at: now });
      audit("job.status", j.id + " → " + status, j.id);
      save();
      return j;
    }
    j.status = status;
    j.updatedAt = now;
    if (note != null) j.customerNote = note;
    j.statusHistory.push({ status: status, note: note || "", at: now });

    if (status === "Delivered" || status === "Closed (Warranty)") {
      if (!j.deliveredAt) j.deliveredAt = now;
      const deliveredAt = j.deliveredAt;
      const days = Math.max(0, Number(j.warranty && j.warranty.days) || 0);
      if (!isPlainObject(j.warranty)) j.warranty = { days: days, start: "", expiry: "" };
      if (j.type === "WARRANTY") {
        const parent = j.parentId ? job(j.parentId) : null;
        const parentW = parent && parent.warranty ? parent.warranty : null;
        if (j.warrantyPolicy === "reset") {
          // Reset policy: only a positive day count creates a new warranty window.
          if (days > 0) {
            j.warranty.start = deliveredAt;
            j.warranty.expiry = addDays(deliveredAt, days);
          } else {
            j.warranty.start = "";
            j.warranty.expiry = "";
          }
        } else {
          // Keep policy: inherit the parent's window; if the parent (or its
          // expiry) is missing, never invent a fresh warranty for the claim.
          if (parentW && parentW.expiry) {
            j.warranty.start = parentW.start || "";
            j.warranty.expiry = parentW.expiry;
          } else {
            j.warranty.start = "";
            j.warranty.expiry = "";
          }
        }
      } else if (days > 0) {
        j.warranty.start = deliveredAt;
        j.warranty.expiry = addDays(deliveredAt, days);
      } else {
        j.warranty.start = "";
        j.warranty.expiry = "";
      }
      // Paid jobs get an auto invoice on delivery; a covered warranty claim is Rs. 0.00 (credit receipt only).
      if (!j.invoice && !(j.type === "WARRANTY" && j.coverage === "covered")) {
        j.invoice = { no: nextInvoiceNo(), issuedAt: now };
      }
    }
    audit("job.status", j.id + " → " + status, j.id);
    save();
    return j;
  }

  function addDays(iso, days) {
    const d = new Date(iso);
    d.setDate(d.getDate() + Number(days || 0));
    return d.toISOString();
  }

  function warrantyInfo(j) {
    const w = j.warranty || {};
    if (!w.expiry) return { state: "none", daysLeft: 0, expiry: "" };
    const ms = new Date(w.expiry).getTime() - Date.now();
    const daysLeft = Math.ceil(ms / 86400000);
    return { state: daysLeft >= 0 ? "valid" : "expired", daysLeft: daysLeft, expiry: w.expiry };
  }

  /* ---------- warranty claims ---------- */
  function spawnClaim(parentId, coverage, policy) {
    const parent = job(parentId);
    if (!parent) return { ok: false, error: "parent" };
    if (parent.status !== "Delivered") return { ok: false, error: "delivered" };
    if (warrantyInfo(parent).state !== "valid") return { ok: false, error: "warranty" };
    if (db.jobs.some(j => j.type === "WARRANTY" && j.parentId === parentId && !isFinal(j))) {
      return { ok: false, error: "open-claim" };
    }
    const now = new Date().toISOString();
    const id = nextClaimId(parentId);
    const claim = {
      id: id,
      type: "WARRANTY",
      parentId: parentId,
      coverage: coverage === "paid" ? "paid" : "covered",
      warrantyPolicy: policy === "reset" ? "reset" : "keep",
      createdAt: now,
      updatedAt: now,
      customer: JSON.parse(JSON.stringify(parent.customer)),
      device: JSON.parse(JSON.stringify(parent.device)),
      accessories: {},
      fault: coverage === "paid"
        ? "Warranty claim — new damage (parent " + parentId + ")"
        : "Warranty claim — same fault (parent " + parentId + ")",
      condition: "",
      checkFee: 0,
      advance: 0,
      status: "Warranty Claim Received",
      statusHistory: [{ status: "Warranty Claim Received", note: "", at: now }],
      techNotes: "",
      customerNote: "",
      parts: [],
      labor: 0,
      discount: 0,
      payments: [],
      invoice: null,
      warranty: {
        days: Number(parent.warranty && parent.warranty.days) || Number(db.settings.defaultWarrantyDays) || 0,
        start: "",
        expiry: policy === "reset" ? "" : ((parent.warranty && parent.warranty.expiry) || "")
      },
      deliveredAt: "",
      photos: [],
      waLog: []
    };
    db.jobs.push(claim);
    audit("warranty.create", "Warranty claim " + id + " from " + parentId + " (" + claim.coverage + ")", id);
    save();
    return { ok: true, job: claim };
  }

  function claimsFor(parentId) {
    return db.jobs.filter(j => j.parentId === parentId)
      .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
  }

  /* ---------- search ---------- */
  function digits(s) { return String(s || "").replace(/\D/g, ""); }

  function matches(j, q) {
    if (!q) return true;
    const needle = q.toLowerCase().trim();
    const dq = digits(needle);
    const hay = [
      j.id, j.customer.name, j.customer.phone, j.customer.altPhone,
      j.device.brand, j.device.model, j.device.serial,
      (j.invoice && j.invoice.no) || "", j.fault
    ].join(" ").toLowerCase();
    if (hay.indexOf(needle) >= 0) return true;
    if (dq && dq.length >= 3) {
      const phones = digits(j.customer.phone) + " " + digits(j.customer.altPhone) + " " + digits(j.device.serial);
      if (phones.indexOf(dq) >= 0) return true;
      // Staff usually type local format (0771234567) while numbers are stored as +94 77 123 4567
      if (dq.indexOf("0") === 0 && phones.indexOf("94" + dq.slice(1)) >= 0) return true;
    }
    return false;
  }

  function findParentCandidates(q) {
    return db.jobs.filter(j => j.type === "NORMAL" && j.status === "Delivered" && matches(j, q));
  }

  /* ---------- users, roles & local device lock ----------------
     This is a device-local app lock (no server). Passwords are stored only as
     PBKDF2-HMAC-SHA256 hashes with a random salt. The hashing code is pure JS so
     an account created on https:// can also sign in when the app is opened from
     file:// (where crypto.subtle is unavailable). */
  const SESSION_KEY = "btechfix.session.v1";
  const PW_ITER = 100000;
  const LEGACY_PW_ITER = 30000;
  const PW_MIN = 4;
  let sessionUser = null;

  const SHA_K = new Uint32Array([
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
  ]);

  function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }

  function sha256(msg) {
    const len = msg.length;
    const bitLen = len * 8;
    const buf = new Uint8Array(((len + 9 + 63) >> 6) << 6);
    buf.set(msg);
    buf[len] = 0x80;
    const dv = new DataView(buf.buffer);
    dv.setUint32(buf.length - 8, Math.floor(bitLen / 0x100000000), false);
    dv.setUint32(buf.length - 4, bitLen >>> 0, false);
    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a,
        h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Uint32Array(64);
    for (let off = 0; off < buf.length; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const x15 = w[i - 15], x2 = w[i - 2];
        const s0 = rotr(x15, 7) ^ rotr(x15, 18) ^ (x15 >>> 3);
        const s1 = rotr(x2, 17) ^ rotr(x2, 19) ^ (x2 >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + SHA_K[i] + w[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }
    const out = new Uint8Array(32);
    const ov = new DataView(out.buffer);
    [h0, h1, h2, h3, h4, h5, h6, h7].forEach((v, i) => ov.setUint32(i * 4, v, false));
    return out;
  }

  /* PBKDF2-HMAC-SHA256, 1 output block (32 bytes). */
  function pbkdf2Sha256(password, salt, iterations) {
    const pw = new TextEncoder().encode(String(password == null ? "" : password));
    const key = pw.length > 64 ? sha256(pw) : pw;
    const iter = Math.max(1, Number(iterations) || PW_ITER);
    const firstIn = new Uint8Array(64 + salt.length + 4);
    const stepIn = new Uint8Array(64 + 32);
    const stepOut = new Uint8Array(64 + 32);
    for (let i = 0; i < 64; i++) {
      const b = i < key.length ? key[i] : 0;
      firstIn[i] = b ^ 0x36;
      stepIn[i] = b ^ 0x36;
      stepOut[i] = b ^ 0x5c;
    }
    firstIn.set(salt, 64);
    firstIn[64 + salt.length + 3] = 1;
    const firstOut = new Uint8Array(64 + 32);
    for (let i = 0; i < 64; i++) firstOut[i] = firstIn[i] ^ 0x6a;
    firstOut.set(sha256(firstIn), 64);
    let u = sha256(firstOut);
    const t = new Uint8Array(u);
    for (let it = 1; it < iter; it++) {
      stepIn.set(u, 64);
      stepOut.set(sha256(stepIn), 64);
      u = sha256(stepOut);
      for (let j = 0; j < 32; j++) t[j] ^= u[j];
    }
    return t;
  }

  function toHex(bytes) {
    let s = "";
    for (let i = 0; i < bytes.length; i++) s += bytes[i].toString(16).padStart(2, "0");
    return s;
  }
  function fromHex(hex) {
    const h = String(hex || "");
    const out = new Uint8Array(h.length >> 1);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(h.substr(i * 2, 2), 16);
    return out;
  }
  function randomSalt() {
    const b = new Uint8Array(16);
    if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(b);
    else for (let i = 0; i < b.length; i++) b[i] = Math.floor(Math.random() * 256);
    return toHex(b);
  }
  function hashPassword(password, saltHex, iterations) {
    return toHex(pbkdf2Sha256(password, fromHex(saltHex), iterations || PW_ITER));
  }
  function sameHash(a, b) {
    a = String(a || ""); b = String(b || "");
    if (!a.length || a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  }
  function cleanUsername(v) { return String(v == null ? "" : v).trim().toLowerCase(); }
  function validUsername(u) { return /^[a-z0-9._-]{3,32}$/.test(u); }
  function cleanRole(v) { return v === "staff" ? "staff" : "admin"; }

  function publicUser(u) {
    if (!u) return null;
    return {
      id: u.id, name: u.name, username: u.username, role: cleanRole(u.role),
      active: u.active !== false, createdAt: u.createdAt || "",
      updatedAt: u.updatedAt || "", lastLoginAt: u.lastLoginAt || ""
    };
  }
  function rawUser(id) { return (db.users || []).find(u => u.id === id) || null; }
  function rawUserByUsername(username) {
    const un = cleanUsername(username);
    return (db.users || []).find(u => cleanUsername(u.username) === un) || null;
  }
  function users() {
    return (db.users || []).slice().sort((a, b) => {
      if (a.role !== b.role) return a.role === "admin" ? -1 : 1;
      return String(a.name || a.username || "").localeCompare(String(b.name || b.username || ""));
    }).map(publicUser);
  }
  function user(id) { return publicUser(rawUser(id)); }
  function userByUsername(username) { return publicUser(rawUserByUsername(username)); }
  function hasUsers() { return Array.isArray(db.users) && db.users.length > 0; }
  function otherActiveAdmins(exceptId) {
    return (db.users || []).filter(u => u.role === "admin" && u.active !== false && u.id !== exceptId);
  }
  function userIterations(u) {
    const n = Number(u && u.iterations);
    return isFinite(n) && n > 0 ? n : LEGACY_PW_ITER;
  }
  function verifyPassword(u, password) {
    if (!u || !u.salt || !u.hash) return false;
    return sameHash(hashPassword(password, u.salt, userIterations(u)), u.hash);
  }

  function createUser(input) {
    const inp = input || {};
    const name = String(inp.name || "").trim();
    const username = cleanUsername(inp.username);
    const role = cleanRole(inp.role);
    const password = String(inp.password == null ? "" : inp.password);
    if (!name) return { ok: false, error: "name-required" };
    if (!validUsername(username)) return { ok: false, error: "username-invalid" };
    if (rawUserByUsername(username)) return { ok: false, error: "username-exists" };
    if (password.length < PW_MIN) return { ok: false, error: "password-short" };
    const now = new Date().toISOString();
    const salt = randomSalt();
    const u = {
      id: "u-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8),
      name: name.slice(0, 60), username: username, role: role, active: true,
      salt: salt, hash: hashPassword(password, salt, PW_ITER), iterations: PW_ITER,
      createdAt: now, updatedAt: now, lastLoginAt: ""
    };
    db.users.push(u);
    audit("user.create", "User created: @" + u.username + " (" + u.role + ")" + (sessionUser ? " by @" + sessionUser.username : ""));
    save();
    return { ok: true, user: publicUser(u) };
  }

  function updateUser(id, patch) {
    const u = rawUser(id);
    if (!u) return { ok: false, error: "not-found" };
    const p = patch || {};
    const nextName = p.name != null ? String(p.name).trim() : u.name;
    const nextUsername = p.username != null ? cleanUsername(p.username) : u.username;
    const nextRole = p.role != null ? cleanRole(p.role) : u.role;
    const nextActive = p.active != null ? !!p.active : u.active !== false;
    if (!nextName) return { ok: false, error: "name-required" };
    if (!validUsername(nextUsername)) return { ok: false, error: "username-invalid" };
    const other = rawUserByUsername(nextUsername);
    if (other && other.id !== u.id) return { ok: false, error: "username-exists" };
    if (sessionUser && sessionUser.id === u.id) {
      if (nextRole !== u.role) return { ok: false, error: "self" };
      if (!nextActive) return { ok: false, error: "self" };
    }
    const wasActiveAdmin = u.role === "admin" && u.active !== false;
    if (wasActiveAdmin && !(nextRole === "admin" && nextActive) && otherActiveAdmins(u.id).length === 0) {
      return { ok: false, error: "last-admin" };
    }
    u.name = nextName.slice(0, 60);
    u.username = nextUsername;
    u.role = nextRole;
    u.active = nextActive;
    u.updatedAt = new Date().toISOString();
    audit("user.update", "User updated: @" + u.username + " (" + u.role + (u.active ? "" : ", disabled") + ")");
    if (sessionUser && sessionUser.id === u.id) sessionUser = publicUser(u);
    save();
    return { ok: true, user: publicUser(u) };
  }

  function deleteUser(id) {
    const u = rawUser(id);
    if (!u) return { ok: false, error: "not-found" };
    if (sessionUser && sessionUser.id === u.id) return { ok: false, error: "self" };
    if (u.role === "admin" && u.active !== false && otherActiveAdmins(u.id).length === 0) {
      return { ok: false, error: "last-admin" };
    }
    db.users = db.users.filter(x => x.id !== id);
    audit("user.delete", "User removed: @" + u.username);
    save();
    return { ok: true };
  }

  function resetPassword(id, newPassword) {
    const u = rawUser(id);
    if (!u) return { ok: false, error: "not-found" };
    const pw = String(newPassword == null ? "" : newPassword);
    if (pw.length < PW_MIN) return { ok: false, error: "password-short" };
    const salt = randomSalt();
    u.salt = salt;
    u.hash = hashPassword(pw, salt, PW_ITER);
    u.iterations = PW_ITER;
    u.updatedAt = new Date().toISOString();
    audit("user.password", "Password reset: @" + u.username + (sessionUser ? " by @" + sessionUser.username : ""));
    save();
    return { ok: true };
  }

  function changePassword(id, currentPassword, newPassword) {
    const u = rawUser(id);
    if (!u) return { ok: false, error: "not-found" };
    if (!verifyPassword(u, currentPassword)) return { ok: false, error: "current-password" };
    const pw = String(newPassword == null ? "" : newPassword);
    if (pw.length < PW_MIN) return { ok: false, error: "password-short" };
    const salt = randomSalt();
    u.salt = salt;
    u.hash = hashPassword(pw, salt, PW_ITER);
    u.iterations = PW_ITER;
    u.updatedAt = new Date().toISOString();
    audit("user.password", "Password changed: @" + u.username);
    save();
    return { ok: true };
  }

  /* ---------- session (per browser tab) ---------- */
  function clearSession() {
    sessionUser = null;
    try { sessionStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ }
  }
  function writeSession(u) {
    sessionUser = publicUser(u);
    try { sessionStorage.setItem(SESSION_KEY, JSON.stringify({ userId: u.id })); } catch (e) { /* ignore */ }
  }
  function login(username, password) {
    const uname = cleanUsername(username);
    const u = rawUserByUsername(uname);
    if (!u || !verifyPassword(u, password)) {
      if (uname) {
        audit("auth.fail", "Failed login: @" + uname.slice(0, 32));
        save();
      }
      return { ok: false, error: "invalid" };
    }
    if (u.active === false) return { ok: false, error: "inactive" };
    // Transparently upgrade hashes created with an older (lower) iteration count.
    if (userIterations(u) < PW_ITER) {
      const salt = randomSalt();
      u.salt = salt;
      u.hash = hashPassword(password, salt, PW_ITER);
      u.iterations = PW_ITER;
    }
    u.lastLoginAt = new Date().toISOString();
    audit("auth.login", "Login: @" + u.username + " (" + cleanRole(u.role) + ")");
    writeSession(u);
    save();
    return { ok: true, user: publicUser(u) };
  }
  function logout() {
    if (sessionUser) {
      audit("auth.logout", "Logout: @" + sessionUser.username);
      save();
    }
    clearSession();
  }
  function lock() {
    if (sessionUser) {
      audit("auth.lock", "Locked: @" + sessionUser.username);
      save();
    }
    clearSession();
  }
  function restoreSession() {
    let raw = null;
    try { raw = sessionStorage.getItem(SESSION_KEY); } catch (e) { raw = null; }
    if (!raw) { sessionUser = null; return null; }
    try {
      const s = JSON.parse(raw);
      const u = s && s.userId ? rawUser(s.userId) : null;
      if (!u || u.active === false) { clearSession(); return null; }
      sessionUser = publicUser(u);
      return Object.assign({}, sessionUser);
    } catch (e) { clearSession(); return null; }
  }
  /* Re-check the database on every call so disabling/removing a user (or a data
     restore from another tab) takes effect immediately. */
  function currentUser() {
    if (!sessionUser) return null;
    const raw = rawUser(sessionUser.id);
    if (!raw || raw.active === false) { clearSession(); return null; }
    sessionUser = publicUser(raw);
    return Object.assign({}, sessionUser);
  }
  function isAdmin() { const u = currentUser(); return !!(u && u.role === "admin"); }

  function autoLockMinutes() {
    const v = db && db.security ? Number(db.security.autoLockMinutes) : DEFAULT_SECURITY.autoLockMinutes;
    return isNaN(v) ? DEFAULT_SECURITY.autoLockMinutes : Math.max(0, Math.min(240, v));
  }
  function setAutoLock(minutes) {
    const v = Math.max(0, Math.min(240, Math.round(Number(minutes) || 0)));
    if (!db.security || typeof db.security !== "object") db.security = {};
    db.security.autoLockMinutes = v;
    save();
    return v;
  }

  /* ---------- backup ---------- */
  function exportObject() {
    db.settings.lastBackupAt = new Date().toISOString();
    save();
    // Deep copy so callers (and tests) hold an independent snapshot.
    // Device secrets (bot token, user accounts / password hashes) are never written
    // into a backup file.
    const settingsCopy = JSON.parse(JSON.stringify(db.settings));
    if (settingsCopy.telegram) settingsCopy.telegram.token = "";
    return JSON.parse(JSON.stringify({
      app: "BTechFix",
      schema: 1,
      exportedAt: new Date().toISOString(),
      settings: settingsCopy,
      counters: db.counters,
      jobs: db.jobs,
      customers: db.customers,
      audit: db.audit
    }));
  }

  function backupJSON() { return JSON.stringify(exportObject(), null, 2); }

  function backupFilename() {
    const d = new Date();
    const pad = n => String(n).padStart(2, "0");
    return "btech_fix_backup_" + d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) +
      "_" + pad(d.getHours()) + pad(d.getMinutes()) + ".json";
  }

  function importObject(obj, mode) {
    const src = obj && Array.isArray(obj.jobs) ? obj : (obj && obj.data && Array.isArray(obj.data.jobs) ? obj.data : null);
    if (!src) return { ok: false, error: "invalid" };
    const incomingJobs = sanitizeList(src.jobs, sanitizeJob);
    if (src.jobs.length > 0 && incomingJobs.length === 0) return { ok: false, error: "invalid" };
    const incomingCustomers = sanitizeList(src.customers, sanitizeCustomer);
    if (mode === "merge") {
      let added = 0;
      const ids = new Set(db.jobs.map(j => j.id));
      for (const j of incomingJobs) {
        if (!ids.has(j.id)) { db.jobs.push(j); ids.add(j.id); added += 1; }
      }
      const cids = new Set(db.customers.map(c => c.id));
      incomingCustomers.forEach(c => { if (!cids.has(c.id)) { db.customers.push(c); cids.add(c.id); } });
      if (isPlainObject(src.counters)) db.counters = Object.assign({}, sanitizeCounters(src.counters), db.counters);
      audit("data.import", "Merged backup: " + added + " jobs added");
      save();
      return { ok: true, count: added };
    }
    const fresh = normalizeDb(deepMerge(blankDB(), src));
    fresh.settings = deepMerge(blankDB().settings, isPlainObject(src.settings) ? src.settings : {});
    fresh.settings.jobPrefix = cleanPrefix(fresh.settings.jobPrefix);
    fresh.app = "BTechFix";
    fresh.schema = 1;
    // User accounts and the auto-lock setting are device-local: backups never
    // contain them, so restoring must never wipe (or replace) this device's logins.
    fresh.users = db.users;
    fresh.security = db.security;
    // Telegram: never import a bot token from an untrusted backup file. When this
    // device already has a token, keep its own connection settings; otherwise clear
    // token/chatId from the backup so a crafted file cannot redirect future uploads.
    const curTg = db.settings.telegram || {};
    if (curTg.token) {
      const keepTg = {};
      ["token", "chatId", "autoSave", "autoBackup", "alerts"].concat(TG_META_KEYS).forEach(k => {
        if (curTg[k] !== undefined) keepTg[k] = curTg[k];
      });
      fresh.settings.telegram = Object.assign({}, fresh.settings.telegram || {}, keepTg, { token: curTg.token });
    } else {
      fresh.settings.telegram = Object.assign({}, fresh.settings.telegram || {}, { token: "", chatId: "" });
    }
    db = fresh;
    audit("data.import", "Restored backup: " + db.jobs.length + " jobs");
    save();
    return { ok: true, count: db.jobs.length };
  }

  function reset() {
    // "Erase all data" clears workshop data only; the device's logins and
    // auto-lock setting stay so the signed-in admin is not locked out.
    const keepUsers = Array.isArray(db.users) ? db.users : [];
    const keepSecurity = db.security && typeof db.security === "object" ? db.security : JSON.parse(JSON.stringify(DEFAULT_SECURITY));
    db = blankDB();
    db.users = keepUsers;
    db.security = keepSecurity;
    save();
    try {
      if (typeof PhotoStore !== "undefined" && PhotoStore && PhotoStore.clear) {
        PhotoStore.clear().catch(function () { /* ignore */ });
      }
    } catch (e) { /* ignore */ }
  }

  /* ---------- full backup archive (hosting files + database, stored as ZIP) ---------- */
  const FULL_BACKUP_FILES = [
    "index.html", "manifest.webmanifest", "sw.js", "README.md",
    "css/app.css", "assets/icon.svg", "assets/icon-192.png", "assets/icon-512.png", "assets/apple-touch-icon.png",
    "js/i18n.js", "js/store.js", "js/ui.js", "js/lookup.js", "js/ocr.js", "js/views.js", "js/app.js",
    "vendor/tesseract/tesseract.min.js", "vendor/tesseract/worker.min.js",
    "vendor/tesseract/tesseract-core-lstm.wasm.js", "vendor/tesseract/tesseract-core-simd-lstm.wasm.js",
    "vendor/tesseract/eng.traineddata.gz"
  ];
  const FULL_BACKUP_OPTIONAL = ["README.md"];
  let crcTable = null;

  function crc32(bytes) {
    if (!crcTable) {
      crcTable = new Uint32Array(256);
      for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        crcTable[n] = c >>> 0;
      }
    }
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  /* Minimal ZIP writer (method 0 = stored). Telegram accepts it as a normal document
     and any unzip tool can extract the hosting files and the database backup. */
  function buildZip(entries, when) {
    const enc = new TextEncoder();
    const d = when || new Date();
    const dosTime = ((d.getHours() & 31) << 11) | ((d.getMinutes() & 63) << 5) | ((d.getSeconds() >> 1) & 31);
    const dosDate = (((Math.max(1980, d.getFullYear()) - 1980) & 127) << 9) | (((d.getMonth() + 1) & 15) << 5) | (d.getDate() & 31);
    const chunks = [];
    const central = [];
    let offset = 0, cdSize = 0;
    entries.forEach(entry => {
      const name = enc.encode(entry.name);
      const data = entry.data instanceof Uint8Array ? entry.data : enc.encode(String(entry.data || ""));
      const crc = crc32(data);
      const local = new Uint8Array(30 + name.length);
      const lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true); lv.setUint16(10, dosTime, true); lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true); lv.setUint32(18, data.length, true); lv.setUint32(22, data.length, true);
      lv.setUint16(26, name.length, true); lv.setUint16(28, 0, true);
      local.set(name, 30);
      chunks.push(local, data);
      const cd = new Uint8Array(46 + name.length);
      const cv = new DataView(cd.buffer);
      cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true); cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true); cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true); cv.setUint16(28, name.length, true);
      cv.setUint32(42, offset, true);
      cd.set(name, 46);
      central.push(cd);
      cdSize += cd.length;
      offset += local.length + data.length;
    });
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, entries.length, true); ev.setUint16(10, entries.length, true);
    ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true);
    return new Blob(chunks.concat(central, [eocd]), { type: "application/zip" });
  }

  /* Read one file out of a ZIP backup. Stored entries (our writer) work everywhere;
     deflated entries are supported when the browser has DecompressionStream. */
  async function zipExtractAsync(bytes, test) {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let eocd = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65535); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) return null;
    const count = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);
    const dec = new TextDecoder();
    for (let n = 0; n < count; n++) {
      if (p + 46 > bytes.length || dv.getUint32(p, true) !== 0x02014b50) return null;
      const method = dv.getUint16(p + 10, true);
      const compSize = dv.getUint32(p + 20, true);
      const nameLen = dv.getUint16(p + 28, true);
      const extraLen = dv.getUint16(p + 30, true);
      const commentLen = dv.getUint16(p + 32, true);
      const localOff = dv.getUint32(p + 42, true);
      const name = dec.decode(bytes.subarray(p + 46, p + 46 + nameLen));
      if (test(name)) {
        if (localOff + 30 > bytes.length || dv.getUint32(localOff, true) !== 0x04034b50) return null;
        const lnLen = dv.getUint16(localOff + 26, true);
        const leLen = dv.getUint16(localOff + 28, true);
        const start = localOff + 30 + lnLen + leLen;
        const raw = bytes.subarray(start, start + compSize);
        if (method === 0) return raw.slice();
        if (method === 8 && typeof DecompressionStream !== "undefined") {
          const ds = new DecompressionStream("deflate-raw");
          const stream = new Blob([raw]).stream().pipeThrough(ds);
          return new Uint8Array(await new Response(stream).arrayBuffer());
        }
        return null;
      }
      p += 46 + nameLen + extraLen + commentLen;
    }
    return null;
  }

  function fullBackupStamp() {
    const d = new Date();
    const pad = n => String(n).padStart(2, "0");
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "_" + pad(d.getHours()) + pad(d.getMinutes());
  }

  function hostingBaseURL() {
    return location.href.split("#")[0].split("?")[0];
  }

  /* ---------- telegram cloud storage (Bot API) ---------- */
  function tgConfigured() {
    const tg = db.settings.telegram || {};
    return !!(tg.token && tg.chatId);
  }

  async function tgFetch(url, opts, ms) {
    const ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), ms || 25000) : null;
    try {
      const init = Object.assign({}, opts || {});
      if (ctrl) init.signal = ctrl.signal;
      return await fetch(url, init);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function tgCall(method, payload, isForm, tokenOverride, timeoutMs) {
    const tg = db.settings.telegram || {};
    const token = String(tokenOverride || tg.token || "").trim();
    if (!token) throw new Error("no-token");
    const url = "https://api.telegram.org/bot" + token + "/" + method;
    const res = await tgFetch(url, isForm
      ? { method: "POST", body: payload }
      : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload || {}) }, timeoutMs || 25000);
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.ok === false) throw new Error((json && json.description) || ("HTTP " + res.status));
    return json;
  }

  /* Per current Bot API docs: link_preview_options.is_disabled replaces the old
     disable_web_page_preview parameter; sendDocument uploads use multipart/form-data. */
  async function tgSendMessage(text) {
    const tg = db.settings.telegram || {};
    return tgCall("sendMessage", {
      chat_id: tg.chatId,
      text: text,
      link_preview_options: { is_disabled: true }
    });
  }

  async function tgMe(tokenOverride) {
    const j = await tgCall("getMe", {}, false, tokenOverride);
    return (j && j.result) || {};
  }

  /* Read recent bot updates (never consumed: no offset is sent) to find the chat
     the user just added the bot to / started. Works for private chats, groups and
     channels (channel_post / my_chat_member). */
  async function tgDetectChat(tokenOverride) {
    const token = String(tokenOverride || (db.settings.telegram || {}).token || "").trim();
    if (!token) throw new Error("no-token");
    const me = await tgMe(token);
    const up = await tgCall("getUpdates", { timeout: 0, limit: 100 }, false, token);
    const updates = (Array.isArray(up.result) ? up.result.slice() : [])
      .sort((a, b) => (Number(b.update_id) || 0) - (Number(a.update_id) || 0));
    let chat = null;
    for (const u of updates) {
      const raw = u.channel_post || u.message || u.edited_message || u.my_chat_member || u.chat_member || u.edited_channel_post;
      const c = raw && raw.chat;
      if (!c || c.id == null) continue;
      chat = {
        chatId: String(c.id),
        title: c.title || c.username || [c.first_name, c.last_name].filter(Boolean).join(" ") || "",
        type: c.type || "private",
        updateId: u.update_id
      };
      break;
    }
    if (!chat) {
      const err = new Error("tg-no-chat");
      err.botUsername = me.username || "";
      throw err;
    }
    return { ok: true, botUsername: me.username || "", botName: me.first_name || "", chat: chat };
  }

  function tgParseBackupText(text) {
    let obj = null;
    try { obj = JSON.parse(String(text || "")); } catch (e) { return null; }
    if (!obj || obj.app !== "BTechFix" || !Array.isArray(obj.jobs)) return null;
    return obj;
  }

  /* A Telegram backup document can be a plain JSON backup or a full-backup ZIP
     (which carries database/btech_fix_backup_*.json next to the hosting files). */
  async function tgParseBackupBytes(bytes) {
    if (!bytes || !bytes.length) return null;
    if (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b) {
      const dbBytes = await zipExtractAsync(bytes, name =>
        /(^|\/)database\/btech_fix_backup_[^/]*\.json$/i.test(name) ||
        /(^|\/)btech_fix_backup_[^/]*\.json$/i.test(name));
      if (!dbBytes) return null;
      return tgParseBackupText(new TextDecoder().decode(dbBytes));
    }
    return tgParseBackupText(new TextDecoder().decode(bytes));
  }

  const TG_MAX_BACKUP_BYTES = 50 * 1024 * 1024;

  async function tgDownloadFile(fileId) {
    const tg = db.settings.telegram || {};
    if (!tg.token) throw new Error("no-token");
    const info = await tgCall("getFile", { file_id: fileId });
    const f = (info && info.result) || {};
    if (!f.file_path) throw new Error("tg-no-file");
    if (Number(f.file_size) > TG_MAX_BACKUP_BYTES) throw new Error("tg-too-large");
    const res = await tgFetch("https://api.telegram.org/file/bot" + tg.token + "/" + f.file_path, { method: "GET" }, 120000);
    if (!res.ok) throw new Error("HTTP " + res.status);
    let cl = 0;
    try { cl = Number(res.headers && res.headers.get ? res.headers.get("content-length") : 0) || 0; } catch (e) { cl = 0; }
    if (cl > TG_MAX_BACKUP_BYTES) throw new Error("tg-too-large");
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.length > TG_MAX_BACKUP_BYTES) throw new Error("tg-too-large");
    return { bytes: bytes, filePath: f.file_path, size: bytes.length };
  }

  function tgRememberSync(mode, ok, info) {
    const tg = db.settings.telegram;
    if (!tg) return;
    const now = new Date().toISOString();
    if (ok) {
      tg.lastSyncAt = now;
      tg.lastSyncMode = mode;
      tg.lastSyncStatus = "ok";
      tg.lastSyncError = "";
      tg.lastSyncKind = (info && info.kind) || "json";
      if (info) {
        tg.lastSyncMessageId = info.messageId == null ? null : info.messageId;
        tg.lastSyncFileId = info.fileId || "";
        tg.lastSyncBytes = Number(info.bytes) || 0;
        tg.lastSyncJobs = Number(info.jobs) || 0;
      }
      if (!Array.isArray(tg.syncLog)) tg.syncLog = [];
      tg.syncLog.unshift({
        at: now, mode: mode, kind: tg.lastSyncKind,
        jobs: Number(info && info.jobs) || 0,
        bytes: Number(info && info.bytes) || 0,
        messageId: info && info.messageId != null ? info.messageId : null
      });
      if (tg.syncLog.length > 10) tg.syncLog.length = 10;
    } else {
      tg.lastSyncStatus = "error";
      tg.lastSyncError = String((info && info.error) || "error");
      tg.lastSyncAttemptAt = now;
    }
    save();
  }

  async function tgSendBackup(mode) {
    const tg = db.settings.telegram || {};
    const m = (mode === "auto" || mode === "daily") ? mode : "manual";
    const tag = m === "auto" ? "auto-save" : (m === "daily" ? "daily backup" : "backup");
    const json = backupJSON();
    const blob = new Blob([json], { type: "application/json" });
    const fd = new FormData();
    fd.append("chat_id", tg.chatId);
    fd.append("caption", "BTech Fix backup (" + tag + ") — " + new Date().toLocaleString() + " — " + db.jobs.length + " jobs");
    fd.append("document", blob, backupFilename());
    if (m === "auto") fd.append("disable_notification", "true");
    try {
      const res = await tgCall("sendDocument", fd, true);
      const msg = (res && res.result) || {};
      const doc = msg.document || {};
      tgRememberSync(m, true, {
        messageId: msg.message_id == null ? null : msg.message_id,
        fileId: doc.file_id || "",
        bytes: blob.size,
        jobs: db.jobs.length,
        kind: "json"
      });
      return res;
    } catch (e) {
      tgRememberSync(m, false, { error: e.message });
      throw e;
    }
  }

  /* Full backup: hosting files + database inside one .zip, uploaded to the same
     Telegram channel. The database part is also restorable from Telegram. */
  async function tgSendFullBackup() {
    const tg = db.settings.telegram || {};
    if (!tg.token || !tg.chatId) throw new Error("no-token");
    if (!/^https?:$/.test(location.protocol)) throw new Error("tg-full-needs-http");
    const base = hostingBaseURL();
    const dbName = backupFilename();
    const dbJson = backupJSON();
    const enc = new TextEncoder();
    const entries = [];
    for (const name of FULL_BACKUP_FILES) {
      let res;
      try {
        res = await fetch(new URL(name, base).href, { cache: "no-store" });
      } catch (e) {
        if (FULL_BACKUP_OPTIONAL.indexOf(name) >= 0) continue;
        throw new Error("tg-full-fetch:" + name);
      }
      if (!res || !res.ok) {
        if (FULL_BACKUP_OPTIONAL.indexOf(name) >= 0) continue;
        throw new Error("tg-full-fetch:" + name);
      }
      entries.push({ name: name, data: new Uint8Array(await res.arrayBuffer()) });
    }
    entries.push({ name: ".nojekyll", data: new Uint8Array(0) });
    entries.push({ name: "database/" + dbName, data: enc.encode(dbJson) });
    const zipBlob = buildZip(entries, new Date());
    const zipName = "btechfix_full_backup_" + fullBackupStamp() + ".zip";
    const fd = new FormData();
    fd.append("chat_id", tg.chatId);
    fd.append("caption", "BTech Fix FULL backup (hosting + DB) — " + new Date().toLocaleString() + " — " + db.jobs.length + " jobs");
    fd.append("document", zipBlob, zipName);
    try {
      const res = await tgCall("sendDocument", fd, true, null, 120000);
      const msg = (res && res.result) || {};
      const doc = msg.document || {};
      tgRememberSync("full", true, {
        messageId: msg.message_id == null ? null : msg.message_id,
        fileId: doc.file_id || "",
        bytes: zipBlob.size,
        jobs: db.jobs.length,
        kind: "zip"
      });
      return res;
    } catch (e) {
      tgRememberSync("full", false, { error: e.message });
      throw e;
    }
  }

  /* Restore a backup from Telegram storage.
     source "auto":    same device uses the saved file_id first, then recent bot updates
     source "updates": always look through recent bot updates (forwarded backup file) */
  async function tgRestore(mode, source) {
    const tg = db.settings.telegram || {};
    if (!tg.token) throw new Error("no-token");
    const importMode = mode === "merge" ? "merge" : "replace";
    const src = source === "updates" ? "updates" : "auto";
    let found = null;
    let tooLarge = false;

    if (src === "auto" && tg.lastSyncFileId) {
      try {
        const got = await tgDownloadFile(tg.lastSyncFileId);
        const obj = await tgParseBackupBytes(got.bytes);
        if (obj) {
          found = {
            obj: obj, source: "file_id", fileName: "",
            fileKind: tg.lastSyncKind || "json",
            messageId: tg.lastSyncMessageId == null ? null : tg.lastSyncMessageId,
            date: 0
          };
        }
      } catch (e) { if (e && e.message === "tg-too-large") tooLarge = true; /* stale file_id → try recent updates below */ }
    }

    if (!found) {
      const up = await tgCall("getUpdates", { timeout: 0, limit: 100 });
      const docs = [];
      (Array.isArray(up.result) ? up.result : []).forEach(u => {
        const m = u.message || u.channel_post || u.edited_message || u.edited_channel_post;
        const dcm = m && m.document;
        if (!dcm || !dcm.file_id) return;
        const name = String(dcm.file_name || "");
        const mime = String(dcm.mime_type || "").toLowerCase();
        const isJson = /\.json$/i.test(name) || mime.indexOf("json") >= 0;
        const isZip = /\.zip$/i.test(name) || mime.indexOf("zip") >= 0;
        if (!isJson && !isZip) return;
        docs.push({
          fileId: dcm.file_id, fileName: name, fileKind: isZip ? "zip" : "json",
          messageId: m.message_id == null ? null : m.message_id,
          date: Number(m.date) || 0, updateId: Number(u.update_id) || 0
        });
      });
      docs.sort((a, b) => (b.date - a.date) || (b.updateId - a.updateId));
      for (const d of docs) {
        try {
          const got = await tgDownloadFile(d.fileId);
          const obj = await tgParseBackupBytes(got.bytes);
          if (obj) { found = { obj: obj, source: "updates", fileName: d.fileName, fileKind: d.fileKind, messageId: d.messageId, date: d.date }; break; }
        } catch (e) { if (e && e.message === "tg-too-large") tooLarge = true; /* try the next candidate file */ }
      }
    }

    if (!found) throw new Error(tooLarge ? "tg-too-large" : "tg-no-backup");
    const res = importObject(found.obj, importMode);
    if (!res.ok) throw new Error("tg-invalid-backup");
    if (db.settings.telegram) {
      db.settings.telegram.lastRestoreAt = new Date().toISOString();
      save();
    }
    return {
      ok: true, count: res.count, source: found.source,
      fileName: found.fileName || "", fileKind: found.fileKind || "json",
      messageId: found.messageId,
      date: found.date || 0, exportedAt: found.obj.exportedAt || ""
    };
  }

  /* ---------- audit ---------- */
  function auditLog(limit) {
    return db.audit.slice(0, limit || 200);
  }

  function storageSizeKB() {
    try { return Math.round((localStorage.getItem(STORE_KEY) || "").length / 1024); }
    catch (e) { return 0; }
  }

  return {
    init, save, setChangeHandler, reloadFromStorage, recovery, setSaveErrorHandler,
    data, settings, audit,
    nextJobId, nextInvoiceNo, peekJobId,
    jobs, job, addJob, updateJob, deleteJob,
    customers, customer, addCustomer, updateCustomer, deleteCustomer,
    findCustomerMatch, upsertCustomerForJob, customerJobs, customerStats,
    totals, kpis, isFinal, isReady,
    setStatus, warrantyInfo, addDays,
    spawnClaim, claimsFor,
    matches, findParentCandidates,
    users, user, userByUsername, hasUsers, createUser, updateUser, deleteUser,
    resetPassword, changePassword, login, logout, lock, restoreSession, currentUser, isAdmin,
    autoLockMinutes, setAutoLock,
    exportObject, backupJSON, backupFilename, importObject, reset,
    tgConfigured, tgSendMessage, tgSendBackup, tgSendFullBackup, tgMe, tgDetectChat, tgRestore,
    auditLog, storageSizeKB
  };
})();

/* ---------- photo storage (IndexedDB, with graceful fallback) ---------- */
const PhotoStore = (() => {
  const DB_NAME = "btechfix-photos";
  const STORE = "photos";
  let dbp = null;
  let failed = false;

  function open() {
    return new Promise((resolve, reject) => {
      if (dbp) return resolve(dbp);
      if (failed || !window.indexedDB) return reject(new Error("no-idb"));
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE, { keyPath: "jobId" });
      };
      req.onsuccess = () => { dbp = req.result; resolve(dbp); };
      req.onerror = () => { failed = true; reject(req.error); };
    });
  }

  function tx(mode, fn) {
    return open().then(d => new Promise((resolve, reject) => {
      const t = d.transaction(STORE, mode);
      const store = t.objectStore(STORE);
      const req = fn(store);
      t.oncomplete = () => resolve(req && req.result);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    }));
  }

  function get(jobId) {
    return tx("readonly", s => s.get(jobId)).then(r => (r && r.items) || []).catch(() => []);
  }

  function put(jobId, items) {
    return tx("readwrite", s => s.put({ jobId: jobId, items: items })).then(() => true).catch(() => false);
  }

  function remove(jobId) {
    return tx("readwrite", s => s.delete(jobId)).then(() => true).catch(() => false);
  }

  function clear() {
    return tx("readwrite", s => s.clear()).then(() => true).catch(() => false);
  }

  return { get, put, remove, clear };
})();
