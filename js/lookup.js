/* lookup.js — brand / model / common-fault knowledge base.
   Serial + OCR text matching: cross-checks the board number / model seen in a
   sticker or BIOS photo against a local knowledge base, and (optionally) an
   online vendor lookup through a user-configured CORS proxy.

   Board ↔ model facts were collected from public repair sources:
   - LA-K491P (GDF40)  → Dell Latitude 5420            (dr-bios.com, badcaps.net)
   - LA-L246P / LA-L241P → Dell Inspiron 15 3511/3510  (repair forums / schematic archives)
   - DAG74AMB8D0       → HP 15-cc050wm                 (diy-laptoprepair.com)
   - DAG7BFMB8D0       → HP 15-CW0001UR                (enginerys.com)
   - LA-G07EP/LA-G073P → HP 15-da0xxx / HP 250 G7      (chambersdesigninc.com)
   - DA0P5AMB6D0       → HP 15                         (schematic archive)
   - NM-D461           → Lenovo IdeaPad 3 15ITL05      (badcaps.net)
   - NM-B501           → Lenovo ThinkPad T480          (reniemarquet.com)
   - LA-K091P/LA-K093P → Acer Aspire 5 A515-56         (chambersdesigninc.com)
   - 820-01521         → MacBook Air 13" 2019 A1932    (boardrepair.me)
   - 820-3437          → MacBook Air 13" A1466 (2013–2014)
   - 820-00165         → MacBook Air 13" A1466 (2015–2017)
*/

const Lookup = (() => {
  "use strict";

  /* 30 laptop / computer brand names offered in the brand picker */
  const BRANDS = [
    "Dell", "HP", "Lenovo", "Apple", "Acer", "ASUS", "Samsung", "Toshiba", "Sony", "MSI",
    "Microsoft Surface", "Fujitsu", "LG", "Huawei", "Xiaomi", "Razer", "Google", "Alienware",
    "Compaq", "Gateway", "VAIO", "Dynabook", "Panasonic", "Gigabyte", "Honor", "Redmi",
    "Chuwi", "Jumper", "Infinix", "Tecno"
  ];

  /* Order matters: more specific sub-brands are checked before their parents */
  const BRAND_PATTERNS = [
    [/\balienware\b/i, "Alienware"],
    [/\b(redmi|redmibook|redmi\s*book)\b/i, "Redmi"],
    [/\b(vaio)\b/i, "VAIO"],
    [/\bdynabook\b/i, "Dynabook"],
    [/\bcompaq\b/i, "Compaq"],
    [/\bgateway\b/i, "Gateway"],
    [/\b(gigabyte|aorus)\b/i, "Gigabyte"],
    [/\b(honor|magicbook)\b/i, "Honor"],
    [/\bchuwi\b/i, "Chuwi"],
    [/\bjumper\b/i, "Jumper"],
    [/\binfinix\b/i, "Infinix"],
    [/\btecno\b/i, "Tecno"],
    [/\bpanasonic\b|\btoughbook\b|\blet'?s\s*note\b/i, "Panasonic"],
    [/\b(dell|inspiron|latitude|vostro|precision|optiplex|xps)\b/i, "Dell"],
    [/\b(hp|hewlett[-\s]?packard|elitebook|probook|pavilion|omen|victus|spectre|envy)\b/i, "HP"],
    [/\b(lenovo|thinkpad|ideapad|thinkbook|yoga|legion)\b/i, "Lenovo"],
    [/\b(apple|macbook|mac\s*book|imac|mac\s*mini)\b/i, "Apple"],
    [/\b(acer|aspire|nitro|predator|travelmate)\b/i, "Acer"],
    [/\b(asus|zenbook|vivobook|expertbook|republic\s*of\s*gamers|\brog\b|\btuf\b)/i, "ASUS"],
    [/\b(samsung|galaxy\s*book)\b/i, "Samsung"],
    [/\b(toshiba|satellite|tecra|portege)\b/i, "Toshiba"],
    [/\bsony\b/i, "Sony"],
    [/\b(msi|katana|prestige)\b|\bmodern\s+\d{2}\b/i, "MSI"],
    [/\b(microsoft|surface)\b/i, "Microsoft Surface"],
    [/\b(fujitsu|lifebook)\b/i, "Fujitsu"],
    [/\b(lg|gram)\b/i, "LG"],
    [/\b(huawei|matebook)\b/i, "Huawei"],
    [/\b(xiaomi|mi\s*notebook)\b/i, "Xiaomi"],
    [/\brazer\b/i, "Razer"],
    [/\b(google|pixelbook)\b/i, "Google"]
  ];

  const BOARD_KB = [
    { re: /\bLA-K491P\b|\bGDF40\b/i, board: "LA-K491P", brand: "Dell", model: "Latitude 5420", type: "Laptop" },
    { re: /\bLA-L24[16]P\b/i, board: "LA-L246P", brand: "Dell", model: "Inspiron 15 3511", type: "Laptop" },
    { re: /\bDAG74AMB8D0\b|\bG74A\b/i, board: "DAG74AMB8D0", brand: "HP", model: "15-cc050wm", type: "Laptop" },
    { re: /\bDAG7BFMB8D0\b|\bG7BF\b/i, board: "DAG7BFMB8D0", brand: "HP", model: "15-cw0001ur", type: "Laptop" },
    { re: /\bLA-G07[3CBE7]P\b/i, board: "LA-G07EP", brand: "HP", model: "15-da0xxx", type: "Laptop" },
    { re: /\bDA0P5AMB6D0\b/i, board: "DA0P5AMB6D0", brand: "HP", model: "15-da", type: "Laptop" },
    { re: /\bNM-D461\b/i, board: "NM-D461", brand: "Lenovo", model: "IdeaPad 3 15ITL05", type: "Laptop" },
    { re: /\bNM[-_]B501\b/i, board: "NM-B501", brand: "Lenovo", model: "ThinkPad T480", type: "Laptop" },
    { re: /\bLA-K09[13]P\b/i, board: "LA-K091P", brand: "Acer", model: "Aspire 5 A515-56", type: "Laptop" },
    { re: /\b820-01521\b/i, board: "820-01521", brand: "Apple", model: "MacBook Air 13\" 2019 A1932", type: "MacBook" },
    { re: /\b820-3437\b/i, board: "820-3437", brand: "Apple", model: "MacBook Air 13\" A1466 (2013–2014)", type: "MacBook" },
    { re: /\b820-00165\b/i, board: "820-00165", brand: "Apple", model: "MacBook Air 13\" A1466 (2015–2017)", type: "MacBook" }
  ];

  const BOARD_RE = /\b(?:LA-[A-Z]\d{3,4}P|DAG[A-Z0-9]{7,9}|DA0[A-Z0-9]{8,10}|NM[-_][A-Z]\d{3}|820-\d{5})\b/i;

  const MODEL_RES = [
    /\bLatitude\s+\d{4}(?:\s+2-in-1)?/i,
    /\bInspiron\s+(?:\d{2}\s+)?\d{4}/i,
    /\bVostro\s+(?:\d{2}\s+)?\d{4}/i,
    /\bXPS\s+\d{2}\s+\d{4}/i,
    /\bPrecision\s+\d{4}/i,
    /\bEliteBook\s+\d{3,4}(?:\s+G\d+)?/i,
    /\bProBook\s+\d{3,4}(?:\s+G\d+)?/i,
    /\bPavilion\s+(?:Gaming\s+)?\d{2}[\w-]*/i,
    /\bHP\s+(?:15|14|17)-\w{4,10}/i,
    /\bHP\s+(?:250|255)\s*G\d+/i,
    /\bThinkPad\s+X1\s+Carbon(?:\s+Gen\s*\d+)?/i,
    /\bThinkPad\s+[A-Z]\d{2,3}(?:\s+Gen\s*\d+)?/i,
    /\bIdeaPad\s+(?:Slim\s+|Gaming\s+)?\d(?:\s+\d{2}[A-Z]{2,4}\d{2})?/i,
    /\b(?:Yoga|Legion)\s+\d(?:\s+\d{2}[A-Z]{2,4}\d{2})?/i,
    /\bMacBook\s+(?:Air|Pro)(?:\s+\d{2}(?:\s*(?:["”]|inch))?)?(?:\s+(?:M\d(?:\s+(?:Pro|Max))?|20\d{2}))?(?:\s+A\d{4})?/i,
    /\bAspire\s+(?:[A-Z]\d{3}-\d{2}[\w]*|\d(?:\s+[A-Z]\d{3}-\d{2}[\w]*)?)/i,
    /\bNitro\s+\d(?:\s+[A-Z]\d{3}-\d{2}[\w]*)?/i,
    /\bVivobook\s+(?:Pro\s+)?\d{2}(?:\s+[A-Z]\d{3}[\w]*)?/i,
    /\bZenBook\s+(?:\d{2}\s+)?[A-Z]{1,2}\d{3}[\w]*/i,
    /\b(?:TUF\s+(?:Gaming\s+)?[A-Z]\d{2}|ROG\s+Strix\s+[A-Z]\d{2})/i,
    /\bSurface\s+(?:Laptop|Pro|Go|Book)(?:\s+\d+)?/i,
    /\b(?:Satellite|Tecra|Portege)\s+[A-Z]?\d{2,3}(?:-[\w]+)?/i
  ];

  const FAMILY = {
    latitude: "Latitude", inspiron: "Inspiron", vostro: "Vostro", xps: "XPS", precision: "Precision",
    elitebook: "EliteBook", probook: "ProBook", pavilion: "Pavilion", thinkpad: "ThinkPad",
    ideapad: "IdeaPad", yoga: "Yoga", legion: "Legion", macbook: "MacBook", aspire: "Aspire",
    nitro: "Nitro", vivobook: "Vivobook", zenbook: "ZenBook", tuf: "TUF", rog: "ROG",
    surface: "Surface", satellite: "Satellite", tecra: "Tecra", portege: "Portege", hp: "HP"
  };

  function cleanText(s) {
    return String(s || "")
      .replace(/[“”‘’|]/g, " ")
      .replace(/[ \t]+/g, " ")
      .replace(/\r/g, "\n");
  }

  function canonicalModel(m) {
    return String(m || "").replace(/\s+/g, " ").trim().split(" ").map((w, i) => {
      const lw = w.toLowerCase();
      if (FAMILY[lw]) return FAMILY[lw];
      if (i === 0) return w.charAt(0).toUpperCase() + w.slice(1);
      // Uppercase mixed letter+digit codes (15itl05 → 15ITL05, a1932 → A1932, x515 → X515)
      // but keep hyphenated HP style suffixes as printed (15-cc050wm).
      if (/[a-z]/i.test(w) && /\d/.test(w) && w.indexOf("-") < 0 &&
          !/^G\d+$/i.test(w) && !/^(?:Gen|M\d|Pro|Max|Air|Gaming|Slim|Carbon|2-in-1)$/i.test(w)) {
        return w.toUpperCase();
      }
      return w;
    }).join(" ");
  }

  /* Brand mentioned in free text (OCR text, vendor page, etc.) */
  function brandFromText(text) {
    const s = cleanText(text);
    if (!s) return "";
    for (const [re, brand] of BRAND_PATTERNS) {
      if (re.test(s)) return brand;
    }
    return "";
  }

  /* Look up a known board number inside free text */
  function boardFromText(text) {
    const s = cleanText(text);
    if (!s) return null;
    for (const kb of BOARD_KB) {
      if (kb.re.test(s)) return Object.assign({}, kb);
    }
    return null;
  }

  function genericBoard(text) {
    const m = BOARD_RE.exec(cleanText(text));
    return m ? m[0].toUpperCase() : "";
  }

  /* Model name from free text */
  function modelFromText(text, brandHint) {
    const s = cleanText(text);
    if (!s) return "";
    for (const re of MODEL_RES) {
      const m = re.exec(s);
      if (m) return canonicalModel(m[0]);
    }
    // MacBook with only A-number (e.g. "A1932") and brand Apple
    if ((brandHint || brandFromText(s)) === "Apple") {
      const a = /\bA\d{4}\b/.exec(s);
      if (a) {
        const air = /macbook\s*air/i.test(s) ? "MacBook Air " : (/macbook\s*pro/i.test(s) ? "MacBook Pro " : "MacBook ");
        return air + a[0].toUpperCase();
      }
    }
    return "";
  }

  /* Weak-format guess from the serial / service tag itself */
  function brandFromSerial(serial) {
    const s = String(serial || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!s) return "";
    if (/^(5CD|CND|CNU|MXL|USE|BCM)[A-Z0-9]{6,9}$/.test(s)) return "HP";
    if (/^(PF|MP|LR|R9|YB|SD|SL|MJ|PC)[A-Z0-9]{5,9}$/.test(s)) return "Lenovo";
    if (/^(C02|C1M|FVF|W80|W88|G8W|DLX|FHW|CO2)[A-Z0-9]{8,10}$/.test(s)) return "Apple";
    if (/^[A-Z0-9]{7}$/.test(s)) return "Dell"; // Dell service tag format (7 characters)
    return "";
  }

  function serialPattern(serial) {
    const s = String(serial || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (/^[A-Z0-9]{7}$/.test(s)) return "dell-tag";
    if (/^(5CD|CND|CNU|MXL|USE|BCM)/.test(s)) return "hp";
    if (/^(PF|MP|LR|R9|YB|SD|SL|MJ|PC)/.test(s)) return "lenovo";
    if (/^(C02|C1M|FVF|W80|W88|G8W|DLX|FHW|CO2)/.test(s)) return "apple";
    return "";
  }

  /* Official vendor product / warranty pages (opened in a new tab or via proxy) */
  function vendorUrl(brand, serial) {
    const sn = encodeURIComponent(String(serial || "").trim());
    if (!sn) return "";
    switch (brand) {
      case "Dell":
      case "Alienware":
        return "https://www.dell.com/support/home/en-lk/product-support/servicetag/" + sn + "/overview";
      case "HP":
      case "Compaq":
        return "https://support.hp.com/us-en/check-warranty";
      case "Lenovo":
        return "https://pcsupport.lenovo.com/us/en/search?query=" + sn;
      case "Apple":
        return "https://checkcoverage.apple.com/?sn=" + sn;
      case "Acer":
        return "https://www.acer.com/us-en/support/drivers-and-manuals?search=" + sn;
      case "ASUS":
        return "https://www.asus.com/support/Product-Search/?keyword=" + sn;
      case "Samsung":
        return "https://www.samsung.com/us/support/downloads/?q=" + sn;
      case "Microsoft Surface":
        return "https://support.microsoft.com/en-us/surface";
      case "MSI":
        return "https://www.msi.com/support";
      case "Toshiba":
      case "Dynabook":
        return "https://www.dynabook.com/support/";
      case "LG":
        return "https://www.lg.com/us/support";
      case "Huawei":
        return "https://consumer.huawei.com/en/support/";
      default:
        return "https://www.google.com/search?q=" + encodeURIComponent((brand || "") + " " + serial + " serial number lookup");
    }
  }

  /* Combine serial-format hints with OCR text (board KB + model keywords).
     online = optional { brand, model, board, type } from a vendor page. */
  function analyze(serial, ocrText, online) {
    const text = cleanText(ocrText);
    const sn = String(serial || "").trim();
    const ocrBrand = brandFromText(text);
    const ocrModel = modelFromText(text, ocrBrand);
    const board = boardFromText(text) || (online && online.board ? { board: online.board, brand: online.brand, model: online.model, type: online.type } : null);
    const serialBrand = brandFromSerial(sn);
    const on = online || null;

    const brand = ocrBrand || (board && board.brand) || (on && on.brand) || serialBrand || "";
    let model = ocrModel || "";
    let modelFrom = model ? "ocr" : "";
    if (board && board.model && board.brand === brand) {
      if (!model) { model = board.model; modelFrom = "kb"; }
      else if (brand === "Apple") {
        const a = /\bA\d{4}\b/i.exec(model);
        if (a && board.model.toUpperCase().indexOf(a[0].toUpperCase()) >= 0) { model = board.model; modelFrom = "kb"; }
      } else if (brand === "HP") {
        // Use the board KB spelling (e.g. "HP 15-cc050wm") when the photo text agrees
        const norm = x => String(x || "").toLowerCase().replace(/[^a-z0-9]/g, "");
        const ocrTail = model.replace(/^HP\s+/i, "");
        if (norm(ocrTail) === norm(board.model)) { model = "HP " + board.model; modelFrom = "kb"; }
      }
    }
    if (!model && on && on.model) { model = on.model; modelFrom = "online"; }

    let type = "";
    if (brand === "Apple") type = /macbook/i.test(text) || /macbook/i.test(model) || (board && board.type === "MacBook") ? "MacBook" : "Laptop";
    else if (/desktop|optiplex|all-in-one/i.test(model)) type = "Desktop";
    else if (brand || model) type = "Laptop";

    const serialVsLookup = serialBrand && brand && serialBrand !== brand ? { serial: serialBrand, lookup: brand } : null;
    const lookupBrand = (board && board.brand) || (on && on.brand) || "";

    let match = "unknown";
    if (ocrBrand && lookupBrand && ocrBrand !== lookupBrand) match = "mismatch";
    else if (ocrBrand && serialBrand && ocrBrand !== serialBrand && !lookupBrand) match = "mismatch";
    else if (ocrBrand && lookupBrand && ocrBrand === lookupBrand) match = "verified";      // photo brand agrees with lookup
    else if (ocrModel && board && board.model && ocrModel.toLowerCase().indexOf(board.model.toLowerCase().split(" ")[0].toLowerCase()) >= 0) match = "verified";
    else if (on && on.brand && on.model) match = "verified";                              // online vendor result supplied brand + model
    else if (model) match = "partial";

    const sources = [];
    if (ocrBrand || ocrModel) sources.push("ocr");
    if (board) sources.push("kb");
    if (on) sources.push("online");
    if (serialBrand) sources.push("serial");

    return {
      serial: sn,
      brand: brand,
      model: model,
      type: type,
      board: board ? board.board : genericBoard(text),
      boardInfo: board || null,
      modelFrom: modelFrom,
      ocrBrand: ocrBrand,
      ocrModel: ocrModel,
      serialBrand: serialBrand,
      serialPattern: serialPattern(sn),
      match: match,
      mismatch: match === "mismatch" ? { ocr: ocrBrand || ocrModel, lookup: lookupBrand || serialBrand } : null,
      serialVsLookup: serialVsLookup,
      sources: sources,
      vendorUrl: vendorUrl(brand, sn)
    };
  }

  /* Optional online lookup through a CORS proxy configured in Settings.
     `lookupProxy` is a URL template containing {url} (encoded target) or a prefix. */
  async function onlineLookup(serial, brand) {
    const sn = String(serial || "").trim();
    let proxy = "";
    try { proxy = String((Store.settings().lookupProxy) || "").trim(); } catch (e) { proxy = ""; }
    if (!proxy || !sn) return null;
    const target = proxy.indexOf("{brand}") >= 0 || proxy.indexOf("{serial}") >= 0
      ? proxy.replace("{brand}", encodeURIComponent(brand || "")).replace("{serial}", encodeURIComponent(sn))
      : (proxy.indexOf("{url}") >= 0 ? proxy.replace("{url}", encodeURIComponent(vendorUrl(brand, sn))) : proxy + encodeURIComponent(vendorUrl(brand, sn)));
    let timer = null;
    try {
      const ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
      if (ctrl) timer = setTimeout(() => ctrl.abort(), 8000);
      const res = await fetch(target, ctrl ? { signal: ctrl.signal } : undefined);
      if (!res.ok) return null;
      const body = await res.text();
      let text = body;
      let json = null;
      try { json = JSON.parse(body); } catch (e) { json = null; }
      if (json) {
        text = [json.brand, json.model, json.product, json.name, json.title, json.text, JSON.stringify(json)].filter(Boolean).join(" ");
        const b = json.brand || brandFromText(text);
        const m = json.model || modelFromText(text, b);
        if (!b && !m) return null;
        return { brand: b || "", model: m || "", board: json.board || "", type: json.type || (b === "Apple" ? "MacBook" : "Laptop") };
      }
      const info = analyze(sn, text);
      if (!info.brand && !info.model) return null;
      return { brand: info.brand, model: info.model, board: info.board, type: info.type };
    } catch (e) {
      return null;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  /* 30 common laptop faults (Sinhala / English) */
  const FAULTS = {
    si: [
      "Power නැහැ (කිසිම LED නැහැ)",
      "Display නැහැ (fan වැඩ කරයි)",
      "Charger දැම්මත් charge වෙන්නේ නැහැ",
      "Charging IC රත් වෙනවා / short",
      "දියර හානිය (Liquid damage)",
      "BIOS corrupt / boot වෙන්නේ නැහැ",
      "Blue screen / Windows crash",
      "Windows boot loop / repair screen",
      "Overheating / fan නිතර වැඩ කරයි",
      "Fan noise වැඩි / fan කැරකෙන්නේ නැහැ",
      "අහඹු ලෙස off වෙනවා (Random shutdown)",
      "Battery ඉක්මනින් අවසන් වෙනවා",
      "Battery detect වෙන්නේ නැහැ",
      "Screen crack / panel කැඩිලා",
      "Display flicker / lines",
      "Backlight නැහැ (අඳුරු තිරය)",
      "Hinge / casing කැඩිලා",
      "Keyboard keys නොවැඩ කරයි",
      "Touchpad නොවැඩ කරයි",
      "DC jack / power port ලිහිල්",
      "USB port නොවැඩ කරයි",
      "Wi-Fi නොවැඩ / network detect වෙන්නේ නැහැ",
      "Sound නැහැ / speaker නොවැඩ",
      "Camera නොවැඩ කරයි",
      "CMOS / දිනය සහ වේලාව reset වෙනවා",
      "SSD / HDD detect වෙන්නේ නැහැ",
      "Slow performance / hang වෙනවා",
      "Motherboard dead / short circuit",
      "GPU display නැහැ / artifacts",
      "Power button නොවැඩ කරයි"
    ],
    en: [
      "No power (no LEDs at all)",
      "No display (fan spins)",
      "Not charging with charger connected",
      "Charging IC overheating / short",
      "Liquid damage",
      "BIOS corrupt / no boot",
      "Blue screen / Windows crash",
      "Windows boot loop / repair screen",
      "Overheating / fan runs constantly",
      "Loud fan noise / fan not spinning",
      "Random shutdown",
      "Battery drains very fast",
      "Battery not detected",
      "Cracked screen / broken panel",
      "Display flicker / lines",
      "No backlight (dark screen)",
      "Broken hinge / casing",
      "Keyboard keys not working",
      "Touchpad not working",
      "Loose / damaged DC jack",
      "USB port not working",
      "No Wi-Fi / network not detected",
      "No sound / speaker not working",
      "Camera not working",
      "CMOS / date and time resets",
      "SSD / HDD not detected",
      "Slow performance / hanging",
      "Dead motherboard / short circuit",
      "No GPU display / artifacts",
      "Power button not working"
    ]
  };

  function faults(lang) {
    return (FAULTS[lang] || FAULTS.si).slice();
  }

  return {
    BRANDS, BOARD_KB, FAULTS,
    brandFromText, boardFromText, genericBoard, modelFromText,
    brandFromSerial, serialPattern, vendorUrl, analyze, onlineLookup, faults,
    canonicalModel
  };
})();
