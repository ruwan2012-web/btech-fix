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
    lastSyncMessageId: null, lastSyncFileId: "", lastSyncBytes: 0, lastSyncJobs: 0,
    lastRestoreAt: "", syncLog: []
  },
  lookupProxy: "",
  templates: DEFAULT_TEMPLATES,
  lastBackupAt: "",
  lastAutoBackupDate: "",
  customersSeeded: false,
  businessInfoSeeded: false
};

function blankDB() {
  return {
    app: "BTechFix",
    schema: 1,
    createdAt: new Date().toISOString(),
    settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),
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
    "lastSyncMessageId", "lastSyncFileId", "lastSyncBytes", "lastSyncJobs",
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
    for (const k in extra) {
      if (extra[k] && typeof extra[k] === "object" && !Array.isArray(extra[k]) &&
          base && typeof base[k] === "object" && base[k] !== null) {
        out[k] = deepMerge(base[k], extra[k]);
      } else {
        out[k] = extra[k];
      }
    }
    return out;
  }

  function init() {
    let raw = null;
    try { raw = localStorage.getItem(STORE_KEY); } catch (e) { raw = null; }
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        db = deepMerge(blankDB(), parsed);
      } catch (e) {
        console.error("Corrupt database, starting fresh", e);
        db = blankDB();
      }
    } else {
      db = blankDB();
    }
    if (!db.settings.templates) db.settings.templates = JSON.parse(JSON.stringify(DEFAULT_TEMPLATES));
    for (const l of ["si", "en"]) {
      if (!db.settings.templates[l]) db.settings.templates[l] = {};
      for (const k in DEFAULT_TEMPLATES[l]) {
        if (!db.settings.templates[l][k]) db.settings.templates[l][k] = DEFAULT_TEMPLATES[l][k];
      }
    }
    if (!Array.isArray(db.jobs)) db.jobs = [];
    if (!Array.isArray(db.customers)) db.customers = [];
    if (!Array.isArray(db.audit)) db.audit = [];
    if (!db.settings.customersSeeded) {
      SEED_CUSTOMERS.forEach(c => insertCustomer({ name: c.name, area: c.area, type: "shop" }));
      db.settings.customersSeeded = true;
      save();
    }
    if (!db.settings.businessInfoSeeded) {
      // Existing local databases from before the public listing lookup: fill only
      // untouched blanks / old placeholder values; never overwrite custom details.
      if (!String(db.settings.shopPhone || "").trim()) db.settings.shopPhone = DEFAULT_SETTINGS.shopPhone;
      if (!String(db.settings.address || "").trim() || db.settings.address === "Dehiwala, Sri Lanka") {
        db.settings.address = DEFAULT_SETTINGS.address;
      }
      db.settings.businessInfoSeeded = true;
      save();
    }
    return db;
  }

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
    const prefix = (db.settings.jobPrefix || "JOB").toUpperCase();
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
    const prefix = (db.settings.jobPrefix || "JOB").toUpperCase();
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
    const j = Object.assign({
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
    ["name", "phone", "altPhone", "address", "area", "type", "notes"].forEach(k => {
      if (p[k] !== undefined) c[k] = String(p[k] || "").trim();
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
    const paid = covered ? 0 : advance + payments;
    const balance = covered ? 0 : Math.max(0, total - paid);
    const profit = covered ? 0 - partsCogs : paid - partsCogs;
    return { partsBillable, partsCogs, labor, checkFee, discount, subtotal, total, advance, payments, paid, balance, profit, covered };
  }

  function isFinal(j) { return FINAL_STATUS.indexOf(j.status) >= 0; }
  function isReady(j) { return READY_STATUS.indexOf(j.status) >= 0; }

  function kpis() {
    const all = db.jobs;
    const month = new Date().toISOString().slice(0, 7);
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
        if ((j.deliveredAt || "").slice(0, 7) === month) monthRevenue += tt.paid;
      }
    }
    return { total: all.length, inProgress, ready, delivered, claims, warrantyOpen, revenue, monthRevenue };
  }

  /* ---------- status ---------- */
  function setStatus(id, status, note, opts) {
    const j = job(id);
    if (!j) return null;
    const now = new Date().toISOString();
    j.status = status;
    j.updatedAt = now;
    if (note != null) j.customerNote = note;
    j.statusHistory.push({ status: status, note: note || "", at: now });

    if (status === "Delivered" || status === "Closed (Warranty)") {
      j.deliveredAt = now;
      const days = Number(j.warranty && j.warranty.days) || 0;
      if (j.type === "WARRANTY" && j.parentId) {
        const parent = job(j.parentId);
        if (j.warrantyPolicy === "reset" && days > 0) {
          j.warranty.start = now;
          j.warranty.expiry = addDays(now, days);
        } else if (parent && parent.warranty && parent.warranty.expiry) {
          j.warranty.start = j.warranty.start || (parent.warranty.start || "");
          j.warranty.expiry = parent.warranty.expiry;
        } else if (days > 0) {
          j.warranty.start = now;
          j.warranty.expiry = addDays(now, days);
        }
      } else if (days > 0) {
        j.warranty.start = now;
        j.warranty.expiry = addDays(now, days);
      }
      // Paid jobs get an auto invoice on delivery; a covered warranty claim is Rs. 0.00 (credit receipt only).
      if ((status === "Delivered" || status === "Closed (Warranty)") && !j.invoice &&
          !(j.type === "WARRANTY" && j.coverage === "covered")) {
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

  /* ---------- backup ---------- */
  function exportObject() {
    db.settings.lastBackupAt = new Date().toISOString();
    save();
    // Deep copy so callers (and tests) hold an independent snapshot.
    // The bot token is a device secret: never write it into a backup file.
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
    const src = obj && obj.jobs ? obj : (obj && obj.data && obj.data.jobs ? obj.data : null);
    if (!src || !Array.isArray(src.jobs)) return { ok: false, error: "invalid" };
    if (mode === "merge") {
      let added = 0;
      const ids = new Set(db.jobs.map(j => j.id));
      for (const j of src.jobs) {
        if (!ids.has(j.id)) { db.jobs.push(j); ids.add(j.id); added += 1; }
      }
      if (Array.isArray(src.customers)) {
        const cids = new Set(db.customers.map(c => c.id));
        src.customers.forEach(c => { if (c && c.id && !cids.has(c.id)) { db.customers.push(c); cids.add(c.id); } });
      }
      if (src.counters) db.counters = Object.assign({}, src.counters, db.counters);
      audit("data.import", "Merged backup: " + added + " jobs added");
      save();
      return { ok: true, count: added };
    }
    const fresh = deepMerge(blankDB(), src);
    fresh.settings = deepMerge(blankDB().settings, src.settings || {});
    // Keep this device connected to Telegram when it already has a bot token:
    // backup files intentionally do not carry the token.
    const curTg = db.settings.telegram || {};
    if (curTg.token) {
      const keepTg = {};
      ["token", "chatId", "autoSave", "autoBackup", "alerts"].concat(TG_META_KEYS).forEach(k => {
        if (curTg[k] !== undefined) keepTg[k] = curTg[k];
      });
      fresh.settings.telegram = Object.assign({}, fresh.settings.telegram || {}, keepTg);
    }
    db = fresh;
    audit("data.import", "Restored backup: " + db.jobs.length + " jobs");
    save();
    return { ok: true, count: db.jobs.length };
  }

  function reset() {
    db = blankDB();
    save();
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

  async function tgCall(method, payload, isForm, tokenOverride) {
    const tg = db.settings.telegram || {};
    const token = String(tokenOverride || tg.token || "").trim();
    if (!token) throw new Error("no-token");
    const url = "https://api.telegram.org/bot" + token + "/" + method;
    const res = await tgFetch(url, isForm
      ? { method: "POST", body: payload }
      : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload || {}) }, 25000);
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

  async function tgDownloadFile(fileId) {
    const tg = db.settings.telegram || {};
    if (!tg.token) throw new Error("no-token");
    const info = await tgCall("getFile", { file_id: fileId });
    const f = (info && info.result) || {};
    if (!f.file_path) throw new Error("tg-no-file");
    const res = await tgFetch("https://api.telegram.org/file/bot" + tg.token + "/" + f.file_path, { method: "GET" }, 30000);
    if (!res.ok) throw new Error("HTTP " + res.status);
    return { text: await res.text(), filePath: f.file_path, size: Number(f.file_size) || 0 };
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
      if (info) {
        tg.lastSyncMessageId = info.messageId == null ? null : info.messageId;
        tg.lastSyncFileId = info.fileId || "";
        tg.lastSyncBytes = Number(info.bytes) || 0;
        tg.lastSyncJobs = Number(info.jobs) || 0;
      }
      if (!Array.isArray(tg.syncLog)) tg.syncLog = [];
      tg.syncLog.unshift({
        at: now, mode: mode,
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
        jobs: db.jobs.length
      });
      return res;
    } catch (e) {
      tgRememberSync(m, false, { error: e.message });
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

    if (src === "auto" && tg.lastSyncFileId) {
      try {
        const got = await tgDownloadFile(tg.lastSyncFileId);
        const obj = tgParseBackupText(got.text);
        if (obj) {
          found = {
            obj: obj, source: "file_id", fileName: "",
            messageId: tg.lastSyncMessageId == null ? null : tg.lastSyncMessageId,
            date: 0
          };
        }
      } catch (e) { /* stale file_id → try recent updates below */ }
    }

    if (!found) {
      const up = await tgCall("getUpdates", { timeout: 0, limit: 100 });
      const docs = [];
      (Array.isArray(up.result) ? up.result : []).forEach(u => {
        const m = u.message || u.channel_post || u.edited_message || u.edited_channel_post;
        const dcm = m && m.document;
        if (!dcm || !dcm.file_id) return;
        const name = String(dcm.file_name || "");
        const mime = String(dcm.mime_type || "");
        if (!/\.json$/i.test(name) && mime.toLowerCase().indexOf("json") < 0) return;
        docs.push({
          fileId: dcm.file_id, fileName: name,
          messageId: m.message_id == null ? null : m.message_id,
          date: Number(m.date) || 0, updateId: Number(u.update_id) || 0
        });
      });
      docs.sort((a, b) => (b.date - a.date) || (b.updateId - a.updateId));
      for (const d of docs) {
        try {
          const got = await tgDownloadFile(d.fileId);
          const obj = tgParseBackupText(got.text);
          if (obj) { found = { obj: obj, source: "updates", fileName: d.fileName, messageId: d.messageId, date: d.date }; break; }
        } catch (e) { /* try the next candidate file */ }
      }
    }

    if (!found) throw new Error("tg-no-backup");
    const res = importObject(found.obj, importMode);
    if (!res.ok) throw new Error("tg-invalid-backup");
    if (db.settings.telegram) {
      db.settings.telegram.lastRestoreAt = new Date().toISOString();
      save();
    }
    return {
      ok: true, count: res.count, source: found.source,
      fileName: found.fileName || "", messageId: found.messageId,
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
    init, save, setChangeHandler, data, settings, audit,
    nextJobId, nextInvoiceNo, peekJobId,
    jobs, job, addJob, updateJob, deleteJob,
    customers, customer, addCustomer, updateCustomer, deleteCustomer,
    findCustomerMatch, upsertCustomerForJob, customerJobs, customerStats,
    totals, kpis, isFinal, isReady,
    setStatus, warrantyInfo, addDays,
    spawnClaim, claimsFor,
    matches, findParentCandidates,
    exportObject, backupJSON, backupFilename, importObject, reset,
    tgConfigured, tgSendMessage, tgSendBackup, tgMe, tgDetectChat, tgRestore,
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
    return tx("readwrite", s => s.put({ jobId: jobId, items: items })).catch(() => null);
  }

  return { get, put };
})();
