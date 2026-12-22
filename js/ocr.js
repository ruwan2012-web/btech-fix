/* ocr.js — Serial / Service Tag extraction from camera photos or pictures.
   Combines native BarcodeDetector (when available) with vendored Tesseract.js OCR
   (vendor/tesseract, no network needed once hosted). */

const OCR = (() => {
  "use strict";

  const NOISE = new Set([
    "SERVICE", "SERVICETAG", "SERIAL", "NUMBER", "MODEL", "LAPTOP", "NOTEBOOK", "COMPUTER",
    "MADE", "CHINA", "INPUT", "RATING", "VOLTAGE", "WARNING", "PRODUCT", "EXPRESS", "CODE",
    "TYPE", "POWER", "ADAPTER", "DELL", "LENOVO", "APPLE", "MACBOOK", "IDEAPAD", "LATITUDE",
    "INSPIRON", "THINKPAD", "ELITEBOOK", "PROBOOK", "PAVILION", "WINDOWS", "INTEL", "CORE",
    "WWW", "HTTP", "HTTPS", "NONE"
  ]);

  // Labels that reliably precede a serial / service tag
  const LABEL_RE = /(?:SERVICE\s*TAG|S\/?N|SERIAL(?:\s*(?:NO\.?|NUMBER|#))?|SER\.?\s*NO\.?|SNO|EXPRESS\s*SERVICE\s*CODE)[\s:;.#=\-]*([A-Z0-9][A-Z0-9\-]{4,20})/gi;

  function cleanToken(t) {
    return String(t || "")
      .toUpperCase()
      .replace(/[^A-Z0-9\-]/g, "")
      .replace(/^-+|-+$/g, "");
  }

  function isJunk(v) {
    if (!v || v.length < 5 || v.length > 20) return true;
    if (!/[0-9]/.test(v)) return true;               // every serial has at least one digit
    if (NOISE.has(v)) return true;
    if (/^(19|20)\d{2}$/.test(v)) return true;       // a year
    if (/^\d+(\.\d+)?(V|W|A|MAH|GHZ|MHZ|GB|MB)?$/.test(v) && v.length <= 5) return true;
    return false;
  }

  function score(f) {
    const v = f.value;
    let s = 0;
    if (f.source === "barcode") s += 60;
    if (f.source === "label") s += 40;
    if (v.length === 7) s += 15;                      // Dell service tag
    if (v.length >= 8 && v.length <= 12) s += 10;     // HP / Lenovo / Apple serials
    if (/^[A-Z0-9]+$/.test(v)) s += 3;
    s -= Math.max(0, v.length - 14);
    return s;
  }

  /* Extract candidate serials from OCR text. Returns ordered array of strings. */
  function parseSerialText(text) {
    const raw = String(text || "").toUpperCase().replace(/[“”‘’|]/g, " ");
    const found = [];
    const seen = new Set();
    const add = (value, source) => {
      const v = cleanToken(value);
      if (seen.has(v) || isJunk(v)) return;
      seen.add(v);
      found.push({ value: v, source: source });
    };

    let m;
    LABEL_RE.lastIndex = 0;
    while ((m = LABEL_RE.exec(raw))) add(m[1], "label");

    const tokens = raw.match(/[A-Z0-9][A-Z0-9\-]{4,19}/g) || [];
    for (const tk of tokens) {
      if (/^\d{1,2}$/.test(tk)) continue;
      add(tk, "token");
    }

    found.sort((a, b) => score(b) - score(a));
    return found.map(f => f.value);
  }

  /* Candidate serials from a decoded barcode / QR value. */
  function extractFromBarcode(raw) {
    const text = String(raw || "").trim();
    if (!text) return [];
    const out = [];
    const seen = new Set();
    const push = v => {
      const c = cleanToken(v);
      if (isJunk(c) || seen.has(c)) return;
      seen.add(c); out.push(c);
    };
    (text.toUpperCase().match(/[A-Z0-9][A-Z0-9\-]{4,19}/g) || []).forEach(push);
    parseSerialText(text).forEach(push);
    return out;
  }

  /* ---------- image preparation ---------- */
  function enhance(srcCanvas) {
    const maxSide = 1800;
    const scale = Math.min(1, maxSide / Math.max(srcCanvas.width, srcCanvas.height));
    const w = Math.max(1, Math.round(srcCanvas.width * scale));
    const h = Math.max(1, Math.round(srcCanvas.height * scale));
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const ctx = c.getContext("2d");
    ctx.drawImage(srcCanvas, 0, 0, w, h);
    try {
      const img = ctx.getImageData(0, 0, w, h);
      const d = img.data;
      // grayscale + contrast stretch
      let min = 255, max = 0;
      const gray = new Uint8ClampedArray(w * h);
      for (let i = 0, p = 0; i < d.length; i += 4, p++) {
        const g = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) | 0;
        gray[p] = g;
        if (g < min) min = g;
        if (g > max) max = g;
      }
      const range = Math.max(1, max - min);
      for (let i = 0, p = 0; i < d.length; i += 4, p++) {
        const v = Math.max(0, Math.min(255, ((gray[p] - min) * 255 / range - 128) * 1.35 + 128));
        d[i] = d[i + 1] = d[i + 2] = v;
      }
      ctx.putImageData(img, 0, 0);
    } catch (e) { /* keep unenhanced */ }
    return c;
  }

  /* Draw any image-like source (Image / ImageBitmap / canvas / video) to a canvas. */
  function toCanvas(source) {
    const w = source.videoWidth || source.naturalWidth || source.width;
    const h = source.videoHeight || source.naturalHeight || source.height;
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    c.getContext("2d").drawImage(source, 0, 0, w, h);
    return c;
  }

  /* ---------- barcodes (native, optional) ---------- */
  async function detectBarcodes(canvas) {
    try {
      if (!("BarcodeDetector" in window)) return [];
      const supported = await window.BarcodeDetector.getSupportedFormats();
      const want = ["qr_code", "code_128", "code_39", "data_matrix", "pdf417", "itf", "codabar"].filter(f => supported.indexOf(f) >= 0);
      if (!want.length) return [];
      const det = new window.BarcodeDetector({ formats: want });
      const codes = await det.detect(canvas);
      return codes.map(c => c.rawValue).filter(Boolean);
    } catch (e) { return []; }
  }

  /* ---------- Tesseract worker ---------- */
  let workerPromise = null;
  let progressCb = null;

  function setProgress(fn) { progressCb = fn; }

  function assetPaths() {
    const base = location.href.replace(/[?#].*$/, "").replace(/[^/]*$/, "");
    return {
      workerPath: base + "vendor/tesseract/worker.min.js",
      corePath: base + "vendor/tesseract/",
      langPath: base + "vendor/tesseract"
    };
  }

  /* Reject when a worker startup / recognition stalls, so the UI can show a clear message. */
  function withTimeout(promise, ms, label) {
    let timer = null;
    const guard = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(label || "ocr-timeout")), ms);
    });
    return Promise.race([promise, guard]).then(
      v => { clearTimeout(timer); return v; },
      e => { clearTimeout(timer); throw e; }
    );
  }

  function getWorker() {
    if (workerPromise) return workerPromise;
    if (typeof Tesseract === "undefined") return Promise.reject(new Error("ocr-lib-missing"));
    const opts = Object.assign({
      workerBlobURL: true,
      logger: m => { if (progressCb && m) progressCb(m); },
      errorHandler: e => console.warn("OCR worker:", e)
    }, assetPaths());
    workerPromise = withTimeout(Tesseract.createWorker("eng", 1, opts), 40000, "ocr-init-timeout").then(async w => {
      try { await w.setParameters({ tessedit_pageseg_mode: "11", preserve_interword_spaces: "1" }); } catch (e) { /* ignore */ }
      return w;
    }).catch(err => { workerPromise = null; throw err; });
    return workerPromise;
  }

  /* Full pipeline: canvas → barcodes + OCR → candidate list.
     Returns { text, barcodes, candidates }. */
  async function recognize(sourceCanvas) {
    const prepared = enhance(sourceCanvas);
    const barcodes = await detectBarcodes(sourceCanvas);
    let text = "";
    let ocrError = "";
    if (!/^https?:$/.test(location.protocol)) {
      // Browsers refuse to compile the OCR WebAssembly worker from file:// / custom pages.
      // Barcodes above may still have been read; report a clear, non-blocking error for OCR.
      ocrError = "ocr-file-protocol";
    } else {
      try {
        const w = await getWorker();
        const res = await withTimeout(w.recognize(prepared), 45000, "ocr-timeout");
        text = (res && res.data && res.data.text) || "";
      } catch (e) {
        ocrError = String((e && e.message) || e);
      }
    }
    const candidates = [];
    const seen = new Set();
    const push = v => { if (v && !seen.has(v)) { seen.add(v); candidates.push(v); } };
    barcodes.forEach(b => extractFromBarcode(b).forEach(push));
    parseSerialText(text).forEach(push);
    return { text, barcodes, candidates, ocrError, image: prepared.toDataURL("image/jpeg", 0.82) };
  }

  function isAvailable() {
    return typeof Tesseract !== "undefined" || ("BarcodeDetector" in window);
  }

  return { parseSerialText, extractFromBarcode, enhance, toCanvas, detectBarcodes, recognize, isAvailable, setProgress };
})();
