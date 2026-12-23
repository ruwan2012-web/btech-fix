# BTech Fix — Workshop Management System

**Laptop Chip-Level Repair Workshop Management System** · Dehiwala, Sri Lanka
100% free · no server · no monthly cost · works on phone & laptop browsers (PWA).

🌐 **Live site (නොමිලේ hosting + නොමිලේ HTTPS domain):** **https://ruwan2012-web.github.io/btech-fix/**

> සියලු දත්ත ගබඩා වන්නේ **ඔබේ උපාංගයේ browser එකේ (localStorage + IndexedDB)** ය. අන්තර්ජාලය නැතිවත් වැඩ කරයි. දත්ත සුරැකීමට **JSON උපස්ථය** (Settings → Download JSON backup) හෝ **Telegram Cloud Storage** (Settings → Telegram — auto-save, Save now, Full backup, Restore) භාවිත කරන්න. **📦 Full backup** එකෙන් hosting files සියල්ල + database එක .zip එකක් ලෙස Telegram/TeleDrive වෙත යවයි.

---

## 1. ෆයිල් ව්‍යුහය

```text
btech app/
├─ index.html               ← app එකේ ඇතුල් වීම (double-click කළත් වැඩ කරයි)
├─ manifest.webmanifest     ← PWA (Add to Home Screen — PNG 192/512 + SVG maskable icons)
├─ sw.js                    ← offline app-shell cache (hosting එකේදී; OCR vendor files ද precache වේ)
├─ assets/                  ← icon.svg · icon-192.png · icon-512.png · apple-touch-icon.png
├─ css/app.css              ← styles + print (A5) layouts
├─ js/
│  ├─ i18n.js               ← සිංහල / English පද සහ WhatsApp පෙරනිමි ටෙම්ප්ලේට්
│  ├─ store.js              ← දත්ත ආකෘතිය, Job ID, invoices, warranty, customers, backup, Telegram
│  ├─ ui.js                 ← money/date formatting, phone normalization, WhatsApp, print helpers
│  ├─ lookup.js             ← Brand 30 · පොදු දෝෂ 30 · Board→Model දැනුම් පදනම · vendor URL · OCR cross-check
│  ├─ ocr.js                ← Tesseract.js wrapper + BarcodeDetector + sticker text parser
│  ├─ views.js              ← පිටු 7 + printable Job Card / Invoice / Receipt
│  └─ app.js                ← router + සියලු button actions (OCR, lookup, customers)
├─ vendor/tesseract/        ← Tesseract.js v5 + eng.traineddata (offline OCR engine, ~9 MB)
└─ tests/                   ← browser E2E suite (runE2E), local test server, web-facts.json
```

> **වැදගත්:** OCR (ඡායාරූපයෙන් Serial කියවීම) සහ කැමරාව සඳහා app එක `http://` හෝ `https://` හරහා විවෘත විය යුතුය (උදා: Cloudflare Pages / GitHub Pages — නොමිලේ). `index.html` එක double-click කර `file://` වලින් විවෘත කළ විට **අනෙක් සියලු දේ වැඩ කරයි**; OCR ස්කෑන් කිරීම පමණක් අක්‍රීය වී පැහැදිලි පණිවිඩයක් පෙන්වයි. එවිට Serial එක අතින් ලියා 🔎 lookup බොත්තම භාවිත කරන්න. `http(s)://` හරහා එක්වරක් විවෘත කළ පසු OCR engine එක (`vendor/tesseract/` ~10 MB) service worker cache එකට precache වන නිසා **අන්තර්ජාලය නැතිවත් OCR වැඩ කරයි**.

## 2. Modules (Modules 1–7)

| # | Module | විස්තර |
|---|--------|--------|
| 1 | **පුවරුව (Dashboard)** | KPI: Total, In Progress, Ready, Delivered, Warranty, Revenue. Search (Job ID / නම / phone / model / S/N / invoice), type + status filters. Quick actions: Open, WA, +W (delivered job → warranty claim). |
| 2 | **භාරගැනීම (Intake)** | Auto Job ID (`JOB-YYYY-NNN`), **සුරැකි පාරිභෝගිකයෙක් තේරීම (auto-fill)**, device, **Brand 30ක් (datalist)**, **📷 Serial/Service Tag ස්කෑන් (කැමරාව / පින්තූරය)**, **🔎 Serial එකෙන් brand/model lookup + ඡායාරූප පෙළ සමඟ cross-check**, **පොදු දෝෂ 30ක ලැයිස්තුව**, accessories checklist, fault, condition, check fee, advance, **per-job warranty days**. Save or Save + Print Job Card. |
| 3 | **තත්ත්වය (Status)** | Normal pipeline: Received → Diagnosing → Waiting Approval → Waiting Parts → Repairing → QC Testing → Ready for Collection → Delivered / Returned No Fix. Internal tech notes, customer-visible note, parts/IC log with **Billable vs COGS-only**, payments, status history. Job page header has 📷 scan + 🔎 lookup for the saved device. |
| 4 | **වොරන්ටි (Warranty)** | Parent job search by Job ID / S/N / invoice → linked claim `JOB-2026-001-W1`. Badge: `Valid · X days left` / `Expired`. Coverage: **Covered (same fault)** → total Rs. 0.00, receipt `WARRANTY CLAIM SETTLED`, COGS still logged; **Paid (new damage)** → normal invoice. Policy: keep original expiry OR reset from settlement date. |
| 5 | **බිල්පත (Invoice)** | Labor + billable parts + check fee − discount − advance − payments. Print Invoice / Payment Receipt / Warranty Credit Receipt (A5). |
| 6 | **පණිවිඩ (WhatsApp Hub)** | Editable templates (සිංහල / English) with `{job_id} {customer} {device} {status} {amount} {warranty_expiry} {note} {fault} {shop} {phone} {hours} {address}`. `077…` → `+94 77…` normalization, 1-click `wa.me` links, sent history log. |
| 7 | **👥 ගැනුම්කරුවන් (Customers)** | සුරැකි පාරිභෝගික database. මුලින්ම ෂොප් 7ක් සමඟ පිරී ඇත: Eworld (Wellawatta), Canocom (Rathmalana), Vision Technology (Battaramulla), Lanka Laptop House (Dehiwala), Modern Computer (Wattala), EPG Technology (Dehiwala), Laptop City (Unity Plaza). නම / දුරකථනය (local `011…` හෝ `+94…`) / ප්‍රදේශය / ID එකෙන් සෝයා, shop/individual filter, එකතු කිරීම / සංස්කරණය / මැකීම, **නව Job**, job ගණන + ගෙවූ මුදල + ණය. අලුත් පුද්ගලයෙක් Job එකකින් එන විට ස්වයංක්‍රීයව save වේ. |

**සැකසුම් (Settings):** business details (නම, tagline, ලිපිනය, දුරකථනය, email, **විවෘත වේලාවන් සිංහල/English**) for printouts, defaults, language, JSON backup/restore (replace or merge; customers සමඟ), **Telegram Cloud Storage** (Bot Token, Chat ID auto-detect, auto-save, Save now, **Full backup (site + DB) ZIP**, Restore, alerts, daily backup, last-save status), optional **vendor lookup proxy URL**, erase-all.

### 🏢 ව්‍යාපාරයේ තොරතුරු (අන්තර්ජාලයෙන් තහවුරු කළ)
2026-12-21 දින Google Maps / Google Business listing එකෙන් ලබාගත් තොරතුරු පද්ධතියේ පෙරනිමි අගයන් ලෙස ඇතුළත් කර ඇත. Settings → ව්‍යාපාරයේ විස්තර වලින් ඕනෑම වේලාවක වෙනස් කරන්න පුළුවන් (මූලාශ්‍රය: `tests/web-facts.json` → `businessProfile`):
- **දුරකථන / WhatsApp:** `+94 76 772 5492`
- **ලිපිනය:** Dehiwala, Colombo 10350, Sri Lanka (listing එකේ "Btechfix, Colombo 10350")
- **විවෘත වේලාවන්:** සඳුදා–සිකුරාදා 9:30 පෙ.ව. – 5:30 ප.ව. · සෙන–ඉරි නිවාඩු · English: Mon–Fri 9:30 AM – 5:30 PM · Sat–Sun closed
- **වර්ගය:** Computer repair service · Google rating 4.4 (14 reviews) — rating එක බිල්පත්වල යෙදෙන්නේ නැහැ.
- Listing එකේ සඳහන් `btechfix.com` වෙබ් අඩවිය 2026-12-21 වන විට resolve වූයේ නැහැ (DNS ENOTFOUND), ඒ නිසා live link එකක් ලෙස එකතු කර නැහැ.
- පැරණි local database එකක phone/ලිපිනය හිස් හෝ පැරණි පෙරනිමි අගයන් ("Dehiwala, Sri Lanka") නම් පමණක් එක්වරක් (`settings.businessInfoSeeded`) ස්වයංක්‍රීයව update වේ; ඔබ වෙනස් කර ඇති අගයන් ආරක්ෂා වේ.
- මේවා Job Card / Invoice / Receipt header එකේ මුද්‍රණය වේ. WhatsApp ටෙම්ප්ලේට් වල `{address}` සහ `{hours}` ලෙස භාවිත කරන්න පුළුවන් — පෙරනිමි `ready` ටෙම්ප්ලේට් එකේ විවෘත වේලාවන් ඉබේම යෙදේ.

### 📷 OCR Serial Scan + 🔎 Vendor Lookup (නව)
- **කැමරාවෙන් / පින්තූරයෙන් / Screenshot එකකින්** ලැප්ටොප් ස්ටිකරයේ හෝ BIOS තිරයේ Serial / Service Tag එක කියවා Serial කොටුවට දමයි (Tesseract.js v5 — app එකේම `vendor/tesseract/` තුළ, offline).
- හමු වූ අංක කිහිපයක් නම් chips වලින් තෝරාගන්න පුළුවන් (barcode/QR තිබේ නම් native `BarcodeDetector` එකෙන්ද කියවේ).
- **Brand list 30:** Dell, HP, Lenovo, Apple, Acer, ASUS, Samsung, Toshiba, Sony, MSI, Microsoft Surface, Fujitsu, LG, Huawei, Xiaomi, Razer, Google, Alienware, Compaq, Gateway, VAIO, Dynabook, Panasonic, Gigabyte, Honor, Redmi, Chuwi, Jumper, Infinix, Tecno.
- **පොදු දෝෂ 30** (සිංහල/English): තෝරන විට Fault කොටුවට එකතු වේ (තවත් දෝෂ කීපයක් එකින් එක තෝරන්න පුළුවන්).
- **Cross-check:** ඡායාරූපයේ පෙළ (brand / model / board අංකය) + Serial ආකෘතිය (Dell 7-char, HP `5CD/5CG/CND…`, Lenovo `PF/MP…`, Apple `C02…`) + Board දැනුම් පදනම සසඳා brand, model, device type ස්වයංක්‍රීයව පුරවයි. ගැලපේ නම් “Photo details match ✓”, නොගැලපේ නම් රතු අවවාදයක් + vendor page link එකක් පෙන්වයි.
- **Board දැනුම් පදනම (offline, public repair sources වලින් තහවුරු කළ):** `LA-K491P/GDF40` → Dell Latitude 5420 · `LA-L246P / LA-L241P` → Dell Inspiron 15 3511/3510 · `DAG74AMB8D0/G74A` → HP 15-cc050wm · `DAG7BFMB8D0/G7BF` → HP 15-cw0001ur · `LA-G07EP/G073P/G07CP/G07BP` → HP 15-da0xxx / HP 250 G7 · `DA0P5AMB6D0` → HP 15-da · `NM-D461` → Lenovo IdeaPad 3 15ITL05 · `NM-B501` → Lenovo ThinkPad T480 · `LA-K091P/K093P` → Acer Aspire 5 A515-56 · `820-01521` → MacBook Air 13" 2019 A1932 · `820-3437` → MacBook Air 13" A1466 (2013–14) · `820-00165` → MacBook Air 13" A1466 (2015–17). (තවත් board දැනුම් `js/lookup.js` හි `BOARD_KB` එකට එකතු කරන්න පුළුවන්.)
- **Vendor sites (Dell, HP, Lenovo, Apple, Acer, ASUS…):** browser එකේ **CORS නීතිය** නිසා වෙනත් vendor site එකක් කෙලින්ම කියවා ගන්න බැහැ. ඒ නිසා (a) lookup box එකේ **Vendor support page ↗** link එකෙන් නිල පිටුව නව tab එකක open වේ; (b) කැමති නම් Settings → *Vendor lookup proxy URL* එකට ඔබේම Cloudflare Worker එකක් (`https://your-worker.workers.dev/?url={url}`) දමා real online lookup සක්‍රීය කරන්න පුළුවන් (optional, නොමිලේ plan එකේ දිනකට 100,000 requests දක්වා). Proxy එකක් නැතිවත් ඉහත offline දැනුම් පදනම + ඡායාරූප පෙළ + Serial ආකෘතිය සමඟ සියලු දේ වැඩ කරයි.

## 3. ඉක්මන් ආරම්භය

1. **https://ruwan2012-web.github.io/btech-fix/** link එක open කරන්න (hosting නොමිලේ, HTTPS සමඟ — කැමරාව + OCR වැඩ කරයි). Local වශයෙන් `index.html` එකෙන් හෝ `node tests/serve.mjs 8787` → `http://127.0.0.1:8787/index.html` හරහාත් open කළ හැක.
2. **භාරගැනීම** → පළමු Job එක ඇතුළත් කරන්න → Job Card එක print කරන්න.
3. **සැකසුම්** → ව්‍යාපාරයේ නම, දුරකථන අංකය (`+94 76 772 5492`), ලිපිනය, විවෘත වේලාවන් දැනටමත් පිරී ඇත — අවශ්‍ය නම් වෙනස් කර Save කරන්න (බිල්පත්වල මුද්‍රණය වේ).
4. සෑම දිනකම වැසීමට පෙර **⤓ (top bar)** හෝ Settings → *Download JSON backup* → ලැබෙන `btech_fix_backup_YYYY-MM-DD_HHMM.json` එක Telegram (Saved Messages / Private Channel) වෙත යවන්න. නැත්නම් Settings → Telegram Cloud Storage → **Auto-save** සක්‍රීය කරන්න.
5. Hosting files + database එකේ සම්පූර්ණ පිටපතක් Telegram/TeleDrive වෙත තැන්පත් කිරීමට Settings → **📦 Full backup (site + DB)** ඔබන්න.

### 🌐 Live hosting — GitHub Pages (නොමිලේ, දැනටමත් online)
- **URL:** https://ruwan2012-web.github.io/btech-fix/ · **Repo:** https://github.com/ruwan2012-web/btech-fix (public, branch `main`, root folder)
- **Domain:** `ruwan2012-web.github.io` යනු GitHub Pages වල නොමිලේ ලැබෙන HTTPS subdomain එකයි (වෙනම domain එකකට මුදල් ගෙවීමට අවශ්‍ය නැහැ). GitHub Pages Settings → Pages → *Enforce HTTPS* සක්‍රීයයි.
- **Upload වී ඇති ෆයිල්:** `index.html`, `manifest.webmanifest`, `sw.js`, `.nojekyll`, `assets/`, `css/`, `js/`, `vendor/tesseract/` (OCR engine ~9 MB — අනිවාර්යයි), `README.md`. `tests/` hosting එකට අවශ්‍ය නැහැ.
- **අලුත් version එකක් දැමීමට:** ෆයිල් වෙනස් කර → `sw.js` හි `CACHE` bump කර → `git add -A && git commit -m "..." && git push` (branch `main`). Push කර විනාඩි 1–3 කින් site එක update වේ.
- **වෙනත් නොමිලේ විකල්පය:** Cloudflare Pages — [dash.cloudflare.com](https://dash.cloudflare.com) → Workers & Pages → Create → Pages → Upload assets → ෆෝල්ඩරයේ ෆයිල් සියල්ල (vendor/ සමඟ) drag & drop කර `https://<project>.pages.dev` link එකක් ලබාගන්න.

### උපාංග දෙකක් අතර මාරු වීම (Phone ↔ Laptop)
Browser data එක උපාංගයෙන් උපාංගයට ස්වයංක්‍රීයව යන්නේ නැහැ. එබැවින්:
1. පැරණි උපාංගයේ Settings → **Download JSON backup**.
2. අලුත් උපාංගයේ app open කර Settings → **Import JSON backup** → තෝරන්න.
3. **Replace everything** = සම්පූර්ණ ප්‍රතිස්ථාපනය · **Add jobs (keep existing)** = දැනට ඇති ඒවා තබා අලුත් Job එකතු කිරීම.

## 4. Telegram Cloud Storage (අමතර — පසුව සකසන්න පුළුවන්)

Telegram Bot API එකේම `sendDocument` / `getFile` / `getUpdates` භාවිත කරමින් ඔබේ **Private Channel එකක් (හෝ bot chat එක) Telegram storage එකක් ලෙස** පාවිච්චි කරයි. වෙනම server එකක්, database එකක් හෝ ගෙවීමක් අවශ්‍ය නැහැ.

### සකසන හැටි (වරක් පමණයි)
1. Telegram → `@BotFather` → `/newbot` → ලැබෙන **Bot Token** එක copy කරන්න.
2. Private Channel එකක් හදලා (නැත්නම් bot chat එකට `/start` යවලා) bot එක එහි **Admin** කරන්න. උපස්ථ සියල්ල එකම තැනක තියාගන්න Private Channel එකක් නිර්දේශ කරයි.
3. Channel එකේ පණිවිඩයක් දමන්න (හෝ bot ට `/start` යවන්න).
4. App → **Settings → Telegram Cloud Storage** → **Bot Token** දමා → **Chat ID හොයන්න** ඔබන්න. Chat ID (`-100…` හෝ ඔබේ chat id) ස්වයංක්‍රීයව පිරේ (හමු වූ chat නම toast එකේ පෙන්වයි). අවශ්‍ය නම් අතින්ද දමන්න පුළුවන්.
5. **සුරකින්න** → **සම්බන්ධතාවය පරීක්ෂා කරන්න** → **☁️ දැන් Telegram වෙත සුරකින්න**.

### දෛනික භාවිතය
- **Auto-save:** සක්‍රීය කර Save කළ විට Job / customer / payment / settings වැනි ඕනෑම දත්ත වෙනසක් තත්පර 3ක් පමණ නිශ්ශබ්දව ඉඳලා `btech_fix_backup_*.json` file එකක් ලෙස Telegram වෙත යවයි (silent, notification නැහැ). වෙනස්කම් ගොඩක් ඉක්මනින් සිදු වුවත් upload එකක් පමණක් යයි.
- **☁️ දැන් Telegram වෙත සුරකින්න:** ඕනෑම වේලාවක අතින් උපස්ථයක් යවයි.
- **📦 Full backup (site + DB):** hosting files සියල්ල (`index.html`, `manifest.webmanifest`, `sw.js`, `css/`, `js/`, `vendor/tesseract/`, `README.md`, `.nojekyll`) සහ `database/btech_fix_backup_YYYY-MM-DD_HHMM.json` එකතු කර `btechfix_full_backup_YYYY-MM-DD_HHMM.zip` (~10 MB) එකක් ලෙස Telegram channel එකට යවයි. Auto-save කරන්නේ කුඩා JSON එක පමණි. ZIP එක Telegram/TeleDrive වලින් බාගෙන extract කළ විට hosting files + database backup එක ලැබේ; Telegram වෙතින් restore කරන විට ZIP ඇතුළේ ඇති database එකද කියවයි.
- **Restore ක්‍රමය:** `Replace everything` (සම්පූර්ණ ප්‍රතිස්ථාපනය) හෝ `Add jobs (keep existing)` (දැනට ඇති දේ තබා ඒකාබද්ධ කිරීම) තෝරන්න.
- **☁️ Telegram වෙතින් restore කරන්න:** අන්තිම cloud save එකේ `file_id` එකෙන් backup එක ආපසු ගනී (`btech_fix_backup_*.json` හෝ full backup `.zip`). File එක කල් ඉකුත් වී ඇත්නම් හෝ වෙනත් උපාංගයක සිටිනවා නම්, Telegram හි තිබෙන backup file එක bot chat එකට **forward** කර → **📨 Forward කළ උපස්ථය restore කරන්න** ඔබන්න (recent bot updates වලින් අලුත්ම වලංගු backup file එක හොයාගනී).
- **Telegram status:** අවසන් cloud save වේලාව, job ගණන, file size, mode (auto / manual / daily / full), අවසන් උත්සාහය අසාර්ථක නම් error එක සහ අවසන් saves 3ක ඉතිහාසය Settings පිටුවේ පෙන්වයි.
- *Send status changes to Telegram* = Job status වෙනස් වන විට alert message · *One extra backup per day* = browser open තිබියදී දිනකට වරක් අමතර උපස්ථයක්.

### වැදගත් කරුණු සහ සීමා
- **Token ආරක්ෂාව:** Bot Token එක ගබඩා වන්නේ මෙම උපාංගයේ browser localStorage හි පමණි. Download / Telegram වෙත යවන **backup JSON file එකෙන් token එක ස්වයංක්‍රීයව ඉවත් (redact)** කර ඇත. Restore කළ විට මෙම උපාංගයේ දැනට ඇති token/chat ID ආරක්ෂා වේ. පොදු/බෙදාගත් උපාංගවල token නොදමන්න; Private Channel එකක් පමණක් භාවිත කරන්න.
- **Photos backup එකට ඇතුළත් නොවේ:** JSON එකේ jobs, customers, settings, counters, audit තිබේ; IndexedDB photos වෙනමයි. (Full backup ZIP එකෙත් photos නැහැ.)
- **TeleDrive + Bot API:** TeleDrive (PC app) එකේ private channel එකම (උදා. "TeleDrive") Bot API storage එක විදියට පාවිච්චි කරන්න පුළුවන් — bot එක channel එකට Admin කරන්න. TeleDrive වලින් channel එකේ files browse/download කරගන්න පුළුවන්. TeleDrive වල **local/public API එකක් නැහැ**; එහි තියෙන `api_id`/`api_hash` කියන්නේ ඔබේ personal Telegram account credentials (my.telegram.org) — ඒවා app එකට හෝ public repo එකට කිසිසේත් දාන්න එපා. App එකට ඕන වන්නේ Bot Token එක පමණි.
- **Hosting සහ Telegram:** Telegram වලින් static website එකක් serve කරන්න බැහැ (HTML hosting නැහැ). ඒ නිසා live website එක GitHub Pages හි තියාගෙන, Telegram/TeleDrive එක backup + file drive එකක් විදියට පාවිච්චි කරයි. Full backup ZIP එකෙන් hosting files ආපසු ගන්න පුළුවන්.
- **Full backup ප්‍රමාණය:** ~10 MB (OCR vendor files නිසා). Bot API හි upload 50 MB / download 20 MB සීමාව තුළ තිබේ; mobile data වලින් යැවීමට වඩා Wi-Fi පාවිච්චි කරන්න. 120 s timeout එකක් ඇත.
- **Bot API සීමා:** Bot එකකට තමන්ට ලැබෙන chat history එකක් "list" කිරීමේ method එකක් නැහැ. ඒ නිසා restore එක සඳහා (a) මෙම උපාංගයේ අවසන් upload එකේ `file_id` එක, නැත්නම් (b) bot ට ලැබී ඇති recent updates වල ඇති backup document එක භාවිත වේ. `getUpdates` history එක Telegram විසින් සීමිත කාලයකට (සාමාන්‍යයෙන් ~24 පැය) පමණක් තබා ගන්නා නිසා පැරණි backup එකක් වෙනත් උපාංගයකට restore කිරීමට එය channel එකෙන් bot chat එකට forward කරන්න. Backup file එකක් තැන්පත් කිරීම/බාගැනීම Bot API හි 20 MB සීමාව තුළ සිදු වේ (මෙම JSON උපස්ථ සාමාන්‍යයෙන් කිහිප KB පමණි).
- **Auto-save සඳහා browser එක විවෘතව හා අන්තර්ජාලය සමඟ තිබිය යුතුය.** අන්තර්ජාලය නැති විට සිදු කරන වෙනස්කම් browser එකේ localStorage හි සුරැකේ; නැවත online වූ විට අසාර්ථක වූ auto-save එක නැවත උත්සාහ කරයි. Telegram වෙත යැවීම අසාර්ථක වුවත් දත්ත උපාංගයෙන් මැකෙන්නේ නැහැ.
- **වඩාත් සම්පූර්ණ backup:** Telegram + දිනපතා **Download JSON backup** (Downloads folder / Google Drive) + වැදගත් photos වෙනම තැන්පත් කිරීම නිර්දේශිතයි.

## 5. දත්ත සහ Backup නීති

- **දෛනික උපස්ථය:** සෑම දිනකම වැසීමට පෙර JSON export එකක් ගන්න (තත්පර 10ක වැඩක්).
- **ආරක්ෂිත තැන්:** Telegram Private Channel (හෝ Saved Messages) + උපාංගයේ Downloads ෆෝල්ඩරය.
- **Browser data clear කිරීමෙන් දත්ත මැකේ** — “Clear site data / browsing data” නොකරන්න; අවශ්‍ය නම් පළමුව backup එකක් ගන්න.
- **Photos** (motherboard / condition) උපාංගයේම **IndexedDB** හි සුරැකේ. ඒවා JSON backup එකට ඇතුළත් නොවේ — වැදගත් photos Telegram/TeleDrive වෙතත් upload කරන්න.
- **Warranty logic:** භාරදෙන විට (`Delivered` හෝ `Closed (Warranty)`) `delivered_date + warranty_days` අනුව expiry ගණනය වේ. Claim එකකදී *keep* = මුල් expiry එකම, *reset* = අවසන් කළ දිනයේ සිට නැවත ගණන් කිරීම.
- **Revenue** = භාරදුන් Jobs වලට ලැබුණු මුදල් (advance + payments) පමණි. Covered warranty claims ආදායමට එකතු නොවේ; ඒවායේ කොටස් පිරිවැය (COGS) වාර්තා වේ.

## 6. Print

- **Job Card Claim Slip** — Intake save + print හෝ Job page → `🖨 Job Card`.
- **Invoice / Payment Receipt / Warranty Credit Receipt** — Job page → Invoice card හෝ Invoices page.
- A5 page size, black & white friendly. Browser print dialog එකෙන් “Save as PDF” තෝරා PDF එකක් ලෙස සුරැකිය හැක.
- Hosting එකේදී print කිරීමට header/footer (“Headers and footers”) ඉවත් කරන්න නම් print dialog → More settings → Headers and footers off.

## 7. Hosting එකකට අලුත් version එකක් දැමීම

`sw.js` තුළ `const CACHE = "btechfix-v10";` → ඊළඟ අංකය (`v11`) ලෙස වැඩි කර, commit කර push කරන්න (`git push origin main`). නැත්නම් browser එක පරණ cached ෆයිල් පෙන්විය හැක. Live site එකට යවන ෆෝල්ඩරය: `btech-fix` repo එකේ `main` branch එක (`index.html`, `manifest.webmanifest`, `sw.js`, `.nojekyll`, `assets/`, `css/`, `js/`, `vendor/`; `tests/` අවශ්‍ය නැහැ).

---

### Technical notes
- No framework, no build step; no third-party network requests at runtime (everything is bundled, including the OCR engine under `vendor/tesseract/`). Only optional Telegram API and the optional user-configured lookup proxy are ever contacted.
- Data key: `localStorage["btechfix.db.v1"]`; photos: IndexedDB `btechfix-photos`.
- Job IDs: `<PREFIX>-<YEAR>-<NNN>`; Warranty claims: `<PARENT>-W<n>`; Invoices: `INV-<YEAR>-<NNN>`; Customers: `CUS-<NNN>`.
- Customers: 7 seed shops are inserted once (`settings.customersSeeded`); every intake automatically creates/links the customer (`job.customerId`). Deleting a customer never deletes their jobs (the job keeps its own customer snapshot).
- Board knowledge base lives in `js/lookup.js` (`BOARD_KB`, `BRANDS`, `FAULTS`). Add new board numbers there as you meet them.
- Tests: `node tests/serve.mjs 8787` → open `http://127.0.0.1:8787/index.html`, then in DevTools console: fetch `tests/e2e.js`, eval it and `await window.runE2E()` (311 checks incl. real OCR on a generated sticker image, a mocked vendor proxy, and a mocked Telegram Bot API covering auto-save, offline retry, Chat ID detection, JSON + full-backup ZIP restore, and full backup upload). Run it with only one local app tab open: the suite deliberately triggers cross-tab storage sync and save-failure checks.
- Business profile: defaults (phone `+94 76 772 5492`, Dehiwala address, opening hours si/en) come from the public Google Maps listing recorded in `tests/web-facts.json`; `Store.init()` migrates untouched old placeholders once (`settings.businessInfoSeeded`). Theme colour is blue (`--brand:#1d4ed8`, `--brand-dark:#1e40af`, `theme_color:#1d4ed8`).
- Audit log: every create / status / payment / invoice / warranty / import action is appended to `audit[]` and included in every backup.
- **v10 hardening:** imports rebuild jobs/customers from a known schema (backups can never inject users, Telegram tokens or negative counters into this device); a corrupt local DB keeps a raw copy at `btechfix.db.v1.corrupt` and boots a fresh database with a notice; final statuses are locked and re-saving the same status never re-stamps delivery/warranty/invoice; warranty claims require a delivered parent with a valid warranty, block duplicate open claims and follow keep/reset rules safely; overpayments are tracked separately (`overpaid`) with `paid` capped at the total; editing a customer updates their linked jobs; other tabs' writes reload via the `storage` event without writing back; failed saves show a toast; Telegram backup downloads are capped at 50 MB; PNG 192/512/maskable + Apple touch icons are included and OCR vendor files are precached by the service worker for offline use.

## 8. Login (Device-local app lock)

- On first boot (no users yet) a **Setup screen** appears to create the first **Admin** account (name, username `a–z 0–9 . _ -` 3–32 chars, min 4-char password). Afterwards a login screen appears.
- Session lives in `sessionStorage` (`btechfix.session.v1`) — survives reload, ends when you close the tab.
- Passwords are never stored plaintext: salted **PBKDF2-HMAC-SHA256 (100,000 iterations)** pure-JS hashing works identically on `file://` and `https://`. පැරණි 30,000-iteration hashes සාර්ථක login එකකදී ස්වයංක්‍රීයව 100,000 ට upgrade වේ.
- Roles: **Admin** sees Settings, backup/restore/full backup, Telegram actions, user management; **Staff** sees Dashboard/Intake/Customers/Warranty/Invoices/Messages/job pages only.
- Guards: admin cannot delete/deactivate/demote self; at least one active Admin must remain; `importObject` replace and `reset()` keep this device's logins and never wipe them.
- **Auto-lock**: after configurable idle minutes (default 10 min; options 0=off, 1/5/10/15/30/60) the app locks and asks to sign in again. Auto-lock setting lives in `db.security` and is preserved across restore/reset.
- ⚠️ **Security caveat**: This is a device-local app lock only — no server-side security. It protects casual access to this device's app copy. It does not protect against someone with physical/device access who can clear browser storage.
