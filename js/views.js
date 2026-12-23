/* views.js — page renderers and printable documents */

const Views = (() => {
  const esc = UI.esc;
  const money = UI.money;
  const fmtDate = UI.fmtDate;
  const fmtDateTime = UI.fmtDateTime;

  function statusLabel(s) { return t("st." + s); }
  function statusBadge(s) {
    return '<span class="badge ' + (STATUS_BADGE[s] || "badge-neutral") + '">' + esc(statusLabel(s)) + '</span>';
  }

  function warrantyBadge(j) {
    const wi = Store.warrantyInfo(j);
    if (wi.state === "none") return "";
    if (wi.state === "valid") {
      return '<span class="badge badge-ok">🛡 ' + esc(t("w.valid")) + ' · ' + esc(t("w.left", { n: wi.daysLeft })) + '</span>';
    }
    return '<span class="badge badge-danger">🛡 ' + esc(t("w.expired")) + '</span>';
  }

  function typeBadge(j) {
    if (j.type === "WARRANTY") {
      return '<span class="badge badge-violet">' + esc(t("c.warranty")) +
        (j.coverage === "covered" ? " · " + esc(t("print.covered")) : "") + '</span>';
    }
    return "";
  }

  function head(title, sub, actions) {
    return '<div class="page-head"><div><h1 class="page-title">' + esc(title) + '</h1>' +
      (sub ? '<div class="page-sub">' + esc(sub) + '</div>' : '') + '</div>' +
      (actions ? '<div class="row">' + actions + '</div>' : '') + '</div>';
  }

  function card(title, body, opts) {
    const o = opts || {};
    return '<section class="card">' +
      (title ? '<div class="card-head"><h3>' + esc(title) + '</h3>' + (o.actions || '') + '</div>' : '') +
      '<div class="' + (o.flush ? '' : 'card-body') + '">' + body + '</div>' +
      (o.foot ? '<div class="card-foot">' + o.foot + '</div>' : '') +
      '</section>';
  }

  /* ================= DASHBOARD ================= */
  function dashboard() {
    const k = Store.kpis();
    const s = Store.settings();
    return head(t("dash.title"), t("dash.sub"),
      '<button class="btn btn-primary" data-action="go" data-href="#/intake">' + esc(t("dash.addJob")) + '</button>') +
      '<div class="kpis">' +
      kpi(t("dash.totalJobs"), k.total, "", "") +
      kpi(t("dash.inProgress"), k.inProgress, "k-brand", "") +
      kpi(t("dash.ready"), k.ready, "k-ok", "") +
      kpi(t("dash.delivered"), k.delivered, "", "") +
      kpi(t("dash.warranty"), k.claims, "k-warn", k.warrantyOpen + " " + t("dash.warrantyOpen")) +
      kpi(t("dash.revenue"), money(k.revenue), "k-brand", t("dash.thisMonth") + ": " + money(k.monthRevenue)) +
      '</div>' +
      card(t("dash.recent"), toolbar() +
        '<div id="jobList" class="list" style="margin-top:12px"></div>', { flush: false });
  }

  function kpi(label, value, cls, foot) {
    return '<div class="kpi ' + (cls || '') + '">' +
      '<div class="k-label">' + esc(label) + '</div>' +
      '<div class="k-value">' + esc(value) + '</div>' +
      (foot ? '<div class="k-foot">' + esc(foot) + '</div>' : '') +
      '</div>';
  }

  function toolbar() {
    const allStatuses = STATUS_FLOW.NORMAL.concat(STATUS_FLOW.WARRANTY);
    return '<div class="row">' +
      '<input type="search" id="dashSearch" placeholder="' + esc(t("c.searchHint")) + '" style="flex:1;min-width:200px">' +
      '<select id="dashType" style="width:auto">' +
      '<option value="">' + esc(t("c.all")) + '</option>' +
      '<option value="NORMAL">' + esc(t("c.normal")) + '</option>' +
      '<option value="WARRANTY">' + esc(t("c.warranty")) + '</option>' +
      '</select>' +
      '<select id="dashStatus" style="width:auto">' +
      '<option value="">' + esc(t("dash.filterStatus")) + ': ' + esc(t("c.all")) + '</option>' +
      allStatuses.map(s => '<option value="' + esc(s) + '">' + esc(statusLabel(s)) + '</option>').join("") +
      '</select>' +
      '</div>';
  }

  function filteredJobs() {
    const q = (document.getElementById("dashSearch") || {}).value || "";
    const ty = (document.getElementById("dashType") || {}).value || "";
    const st = (document.getElementById("dashStatus") || {}).value || "";
    return Store.jobs().filter(j =>
      Store.matches(j, q) && (!ty || j.type === ty) && (!st || j.status === st));
  }

  function jobListHTML(list) {
    if (!list.length) {
      return '<div class="empty"><div class="big">🗂️</div><div>' + esc(t("dash.empty")) + '</div></div>';
    }
    return list.map(j => {
      const tt = Store.totals(j);
      const canSpawn = j.type === "NORMAL" && j.status === "Delivered";
      const cls = (j.type === "WARRANTY" ? " warranty" : "") + (Store.isFinal(j) ? " delivered" : "");
      return '<div class="job-card' + cls + '" data-action="open-job" data-id="' + esc(j.id) + '">' +
        '<div>' +
        '<div class="job-id">' + esc(j.id) + '</div>' +
        '<div class="job-sub">' + esc(fmtDate(j.createdAt)) + ' · ' + esc(j.type === "WARRANTY" ? t("c.warranty") : t("c.normal")) + '</div>' +
        '</div>' +
        '<div class="job-cust-wrap">' +
        '<div class="job-cust">' + esc(j.customer.name || t("c.unknown")) + '</div>' +
        '<div class="job-device">' + esc(UI.deviceLabel(j)) +
        (j.device.serial ? ' · ' + esc(j.device.serial) : '') + '</div>' +
        '</div>' +
        '<div class="job-money">' +
        statusBadge(j.status) +
        '<div class="amt">' + esc(money(tt.total)) + '</div>' +
        (tt.balance > 0 ? '<div class="bal">' + esc(t("c.due")) + ' ' + esc(money(tt.balance)) + '</div>' : '') +
        '</div>' +
        '<div class="job-actions">' +
        '<button class="btn btn-sm" type="button" data-action="open-job" data-id="' + esc(j.id) + '">' + esc(t("c.open")) + '</button>' +
        '<button class="btn btn-sm btn-wa" type="button" data-action="wa-job" data-id="' + esc(j.id) + '" data-type="status">WA</button>' +
        (canSpawn ? '<button class="btn btn-sm" type="button" data-action="spawn-claim" data-id="' + esc(j.id) + '">+W</button>' : '') +
        '</div>' +
        '</div>';
    }).join("");
  }

  /* ================= INTAKE ================= */
  function intake(pickId) {
    const s = Store.settings();
    const accessories = ["Charger", "Battery", "Bag", "RAM", "SSD/HDD", "Other"];
    const allCustomers = Store.customers();
    const pick = pickId ? Store.customer(pickId) : null;
    const custOptions = (type) => allCustomers.filter(c => c.type === type).map(c =>
      '<option value="' + UI.attr(c.id) + '"' + (pick && pick.id === c.id ? " selected" : "") + '>' +
      esc(c.name + (c.area ? " — " + c.area : "") + (c.phone ? " · " + UI.prettyPhone(c.phone) : "")) + '</option>').join("");
    return head(t("intake.title"), t("intake.sub")) +
      '<form id="intakeForm" onsubmit="return false">' +
      '<div class="grid cols-2">' +

      card(t("intake.customer"),
        '<div class="field"><label>' + esc(t("intake.selectCustomer")) + '</label>' +
        '<select id="iCustomerPick"><option value="">' + esc(t("intake.walkin")) + '</option>' +
        '<optgroup label="' + UI.attr(t("cust.shop")) + '">' + custOptions("shop") + '</optgroup>' +
        '<optgroup label="' + UI.attr(t("cust.individual")) + '">' + custOptions("individual") + '</optgroup>' +
        '</select></div>' +
        field(t("intake.name"), '<input type="text" id="iName" autocomplete="name" list="customerNames" required value="' + UI.attr(pick ? pick.name : "") + '">' +
          '<datalist id="customerNames">' + allCustomers.map(c => '<option value="' + UI.attr(c.name) + '"></option>').join("") + '</datalist>',
          t("intake.customerAuto")) +
        '<div class="field-row">' +
        field(t("intake.phone"), '<input type="tel" id="iPhone" placeholder="' + esc(t("set.phoneExample")) + '" inputmode="tel" required value="' + UI.attr(pick ? pick.phone : "") + '">') +
        field(t("intake.altPhone"), '<input type="tel" id="iAltPhone" inputmode="tel" value="' + UI.attr(pick ? pick.altPhone : "") + '">') +
        '</div>' +
        field(t("intake.address"), '<input type="text" id="iAddress" value="' + UI.attr(pick ? (pick.address || (pick.area ? pick.area + ", Sri Lanka" : "")) : "") + '">')
      ) +

      card(t("intake.device"),
        '<div class="field-row">' +
        field(t("intake.brand"), '<input type="text" id="iBrand" list="brandNames" autocomplete="off" placeholder="Dell / HP / Lenovo">' +
          '<datalist id="brandNames">' + Lookup.BRANDS.map(b => '<option value="' + UI.attr(b) + '"></option>').join("") + '</datalist>') +
        field(t("intake.deviceType"), '<select id="iDevType">' +
          ["Laptop", "Desktop", "MacBook", "All-in-One", "Tablet", "Other"].map(x => '<option>' + x + '</option>').join("") +
          '</select>') +
        '</div>' +
        '<div class="field-row">' +
        field(t("intake.model"), '<input type="text" id="iModel" placeholder="Inspiron 15 3511 / LA-K491P">') +
        field(t("intake.serial"),
          '<div class="row" style="flex-wrap:nowrap;gap:6px">' +
          '<input type="text" id="iSerial" style="flex:1;min-width:0">' +
          '<button class="btn btn-sm" type="button" data-action="ocr-scan" data-target="iSerial" data-id="" style="white-space:nowrap">📷 ' + esc(t("ocr.scanShort")) + '</button>' +
          '<button class="btn btn-sm" type="button" data-action="serial-lookup" data-target="iSerial" data-id="" title="' + UI.attr(t("lookup.run")) + '" style="white-space:nowrap">🔎</button>' +
          '</div>', t("ocr.camHint")) +
        '</div>' +
        '<div id="lookupBox" class="info-box" style="margin-top:-2px;display:none"></div>'
      ) +

      card(t("intake.fault"),
        '<div class="field"><label>' + esc(t("intake.commonFaults")) + '</label>' +
        '<select id="iFaultPick"><option value="">' + esc(t("intake.pickFault")) + '</option>' +
        Lookup.faults(LANG).map((f, i) => '<option value="' + i + '">' + esc(f) + '</option>').join("") +
        '</select></div>' +
        field(t("intake.reportedFault"), '<textarea id="iFault" required placeholder="' + esc(t("intake.reportedFault")) + '"></textarea>') +
        field(t("intake.condition"), '<textarea id="iCondition" placeholder="' + esc(t("intake.condition")) + '"></textarea>')
      ) +

      card(t("intake.accessories"),
        '<div class="checks">' + accessories.map(a =>
          '<label class="check"><input type="checkbox" class="acc" value="' + esc(a) + '"> ' + esc(t("acc." + a)) + '</label>').join("") +
        '</div>'
      ) +

      card(t("intake.charges"),
        '<div class="field-row-3">' +
        field(t("intake.checkFee"), '<input type="number" id="iCheckFee" min="0" step="0.01" value="' + (Number(s.checkFeeDefault) || 0) + '">') +
        field(t("intake.advance"), '<input type="number" id="iAdvance" min="0" step="0.01" value="0">') +
        field(t("intake.warrantyDays"), '<input type="number" id="iWarranty" min="0" step="1" value="' + (Number(s.defaultWarrantyDays) || 0) + '">') +
        '</div>' +
        '<div class="info-box">' + esc(t("intake.newJobId")) + ': <strong class="mono">' + esc(Store.peekJobId()) + '</strong></div>',
        { foot: '<div class="row"><button class="btn btn-primary" type="button" data-action="intake-save" data-print="0">' + esc(t("intake.save")) + '</button>' +
          '<button class="btn" type="button" data-action="intake-save" data-print="1">' + esc(t("intake.saveAndPrint")) + '</button></div>' }
      ) +

      '</div></form>';
  }

  function field(label, input, hint) {
    return '<div class="field"><label>' + esc(label) + '</label>' + input +
      (hint ? '<div class="hint">' + esc(hint) + '</div>' : '') + '</div>';
  }

  /* ================= JOB DETAIL ================= */
  function jobDetail(id) {
    const j = Store.job(id);
    if (!j) return head(t("job.notFound")) + '<div class="empty">404</div>';
    const tt = Store.totals(j);
    const wi = Store.warrantyInfo(j);
    const claims = Store.claimsFor(j.id);
    const parent = j.parentId ? Store.job(j.parentId) : null;
    const flow = STATUS_FLOW[j.type] || STATUS_FLOW.NORMAL;

    const headerCard = '<section class="card card-pad" style="margin-bottom:14px">' +
      '<div class="row" style="margin-bottom:8px">' +
      '<a class="btn btn-sm btn-ghost" href="#/dashboard">← ' + esc(t("c.back")) + '</a>' +
      '<span class="job-id" style="font-size:15px">' + esc(j.id) + '</span>' +
      typeBadge(j) + statusBadge(j.status) + warrantyBadge(j) +
      '<span class="spacer"></span>' +
      '<button class="btn btn-sm btn-wa" data-action="wa-job" data-id="' + esc(j.id) + '" data-type="status">💬 WA</button>' +
      '<button class="btn btn-sm" data-action="print-jobcard" data-id="' + esc(j.id) + '">🖨 ' + esc(t("c.printJobCard")) + '</button>' +
      '</div>' +
      '<div class="grid cols-3" style="gap:14px">' +
      '<div><div class="tiny muted">' + esc(t("c.customer")) + '</div>' +
      '<div style="font-weight:700">' + esc(j.customer.name || t("c.unknown")) + '</div>' +
      '<div class="small">' + esc(UI.prettyPhone(j.customer.phone)) + '</div>' +
      (j.customer.address ? '<div class="tiny muted">' + esc(j.customer.address) + '</div>' : '') +
      '</div>' +
      '<div><div class="tiny muted">' + esc(t("c.device")) + '</div>' +
      '<div style="font-weight:700">' + esc(UI.deviceLabel(j)) + '</div>' +
      '<div class="small">' + (j.device.serial ? 'S/N: ' + esc(j.device.serial) : '') +
      ' <button class="btn btn-sm btn-ghost" type="button" data-action="ocr-scan" data-target="job-serial" data-id="' + esc(j.id) + '" style="padding:2px 7px;font-size:11px">📷 ' + esc(t("ocr.scanShort")) + '</button>' +
      ' <button class="btn btn-sm btn-ghost" type="button" data-action="serial-lookup" data-target="job-serial" data-id="' + esc(j.id) + '" title="' + UI.attr(t("lookup.run")) + '" style="padding:2px 7px;font-size:11px">🔎</button></div>' +
      (parent ? '<div class="tiny"><a href="#/job/' + esc(parent.id) + '">' + esc(t("job.parentJob")) + ': ' + esc(parent.id) + '</a></div>' : '') +
      '</div>' +
      '<div><div class="tiny muted">' + esc(t("c.fault")) + '</div>' +
      '<div class="small">' + esc(j.fault || "—") + '</div>' +
      '</div>' +
      '</div></section>';

    const statusCard = card(t("job.statusUpdate"),
      field(t("job.selectStatus"), '<select id="jStatus">' +
        flow.map(s => '<option value="' + esc(s) + '"' + (s === j.status ? " selected" : "") + '>' + esc(statusLabel(s)) + '</option>').join("") +
        '</select>') +
      field(t("job.customerNote"), '<textarea id="jNote" placeholder="' + esc(t("job.customerNoteHint")) + '">' + esc(j.customerNote || "") + '</textarea>', t("job.customerNoteHint")),
      {
        foot: '<div class="row"><button class="btn btn-primary" data-action="status-save" data-id="' + esc(j.id) + '">' + esc(t("job.updateStatus")) + '</button>' +
          '<button class="btn btn-wa" data-action="wa-job" data-id="' + esc(j.id) + '" data-type="status">' + esc(t("job.waSend")) + '</button>' +
          (j.type === "NORMAL" && j.status === "Delivered" ? '<button class="btn" data-action="spawn-claim" data-id="' + esc(j.id) + '">' + esc(t("job.spawnClaim")) + '</button>' : '') +
          '</div>'
      });

    const notesCard = card(t("job.internalNotes"),
      '<textarea id="jTech" placeholder="' + esc(t("job.internalHint")) + '" style="min-height:110px">' + esc(j.techNotes || "") + '</textarea>',
      {
        foot: '<div class="row"><button class="btn" data-action="notes-save" data-id="' + esc(j.id) + '">' + esc(t("job.saveNotes")) + '</button>' +
          '<span class="tiny muted">' + esc(t("job.customerNoteEmpty")) + ': ' + esc(j.customerNote || "—") + '</span></div>'
      });

    const partsRows = (j.parts || []).map((p, i) =>
      '<tr>' +
      '<td class="wrap">' + esc(p.name) + '</td>' +
      '<td class="num">' + esc(p.qty) + '</td>' +
      '<td class="num">' + esc(money(p.cost)) + '</td>' +
      '<td class="num">' + esc(money(p.price)) + '</td>' +
      '<td>' + (p.billable === false ? '<span class="badge badge-warn">' + esc(t("c.cogs")) + '</span>' : '<span class="badge badge-ok">' + esc(t("c.billable")) + '</span>') + '</td>' +
      '<td class="num">' + esc(money((p.billable === false ? 0 : p.qty * p.price))) + '</td>' +
      '<td><button class="btn btn-sm btn-ghost" data-action="part-del" data-id="' + esc(j.id) + '" data-index="' + i + '">✕</button></td>' +
      '</tr>').join("");

    const partsCard = card(t("job.parts"),
      (partsRows ?
        '<div class="table-wrap"><table><thead><tr>' +
        '<th>' + esc(t("job.partName")) + '</th><th class="num">' + esc(t("c.qty")) + '</th>' +
        '<th class="num">' + esc(t("c.cost")) + '</th><th class="num">' + esc(t("c.price")) + '</th>' +
        '<th></th><th class="num">' + esc(t("c.amount")) + '</th><th></th>' +
        '</tr></thead><tbody>' + partsRows + '</tbody></table></div>'
        : '<div class="empty" style="padding:20px">' + esc(t("job.partsEmpty")) + '</div>') +
      '<div class="sep"></div>' +
      '<div class="field-row-3">' +
      field(t("job.partName"), '<input type="text" id="pName">') +
      field(t("c.qty"), '<input type="number" id="pQty" value="1" min="0" step="1">') +
      field(t("c.billable"), '<label class="check"><input type="checkbox" id="pBillable" checked> ' + esc(t("c.billable")) + '</label>') +
      '</div>' +
      '<div class="field-row">' +
      field(t("c.cost"), '<input type="number" id="pCost" value="0" min="0" step="0.01">') +
      field(t("c.price"), '<input type="number" id="pPrice" value="0" min="0" step="0.01">') +
      '</div>' +
      '<div class="tiny muted">' + esc(t("job.billableHint")) + '</div>',
      {
        foot: '<button class="btn btn-primary" data-action="part-add" data-id="' + esc(j.id) + '">' + esc(t("job.addPart")) + '</button>' +
          '<span class="tiny muted" style="margin-left:8px">' + esc(t("c.cogs")) + ': ' + esc(money(tt.partsCogs)) + '</span>'
      });

    const payRows = (j.payments || []).map((p, i) =>
      '<tr><td>' + esc(fmtDateTime(p.at)) + '</td><td class="num">' + esc(money(p.amount)) + '</td>' +
      '<td>' + esc(UI.labelOr("pay." + p.method, p.method)) + '</td>' +
      '<td><button class="btn btn-sm btn-ghost" data-action="pay-del" data-id="' + esc(j.id) + '" data-index="' + i + '">✕</button></td></tr>').join("");

    const chargesCard = card(t("job.charges"),
      '<div class="field-row-3">' +
      field(t("job.labor"), '<input type="number" id="jLabor" value="' + (Number(j.labor) || 0) + '" min="0" step="0.01">') +
      field(t("job.discount"), '<input type="number" id="jDiscount" value="' + (Number(j.discount) || 0) + '" min="0" step="0.01">') +
      field(t("job.advancePaid"), '<input type="number" id="jAdvance" value="' + (Number(j.advance) || 0) + '" min="0" step="0.01">') +
      '</div>' +
      '<div class="row"><button class="btn" data-action="charges-save" data-id="' + esc(j.id) + '">' + esc(t("job.saveCharges")) + '</button></div>' +
      '<div class="sep"></div>' +
      '<div class="small" style="font-weight:700;margin-bottom:6px">' + esc(t("job.payments")) + '</div>' +
      (payRows ? '<div class="table-wrap"><table><tbody>' + payRows + '</tbody></table></div>' :
        '<div class="tiny muted">' + esc(t("c.none")) + '</div>') +
      '<div class="field-row" style="margin-top:10px">' +
      field(t("job.paymentAmount"), '<input type="number" id="payAmt" value="0" min="0" step="0.01">') +
      field(t("job.paymentMethod"), '<select id="payMethod">' +
        ["Cash", "Bank Transfer", "Card", "Warranty"].map(m => '<option value="' + m + '">' + esc(t("pay." + m)) + '</option>').join("") +
        '</select>') +
      '</div>' +
      '<button class="btn btn-sm" data-action="pay-add" data-id="' + esc(j.id) + '">' + esc(t("job.addPayment")) + '</button>' +
      '<div class="sep"></div>' +
      totalsHTML(tt, j),
      { actions: '<span class="badge badge-brand">' + esc(j.type === "WARRANTY" ? t("c.warranty") : t("c.normal")) + '</span>' });

    const invoiceCard = card(t("c.invoice"),
      (j.invoice
        ? '<div class="kv"><dt>' + esc(t("job.invoiceNo")) + '</dt><dd class="mono">' + esc(j.invoice.no) + '</dd>' +
        '<dt>' + esc(t("inv.issued")) + '</dt><dd>' + esc(fmtDate(j.invoice.issuedAt)) + '</dd></div>'
        : '<div class="warn-box">' + esc(t("job.noInvoice")) + '</div>') +
      (tt.covered ? '<div class="info-box" style="margin-top:10px">' + esc(t("job.coveredHint")) + '</div>' : ''),
      {
        foot: '<div class="row">' +
          (!j.invoice ? '<button class="btn btn-primary" data-action="invoice-issue" data-id="' + esc(j.id) + '">' + esc(t("job.issueInvoice")) + '</button>' : '') +
          '<button class="btn" data-action="print-invoice" data-id="' + esc(j.id) + '" data-mode="invoice">' + esc(t("job.printInvoice")) + '</button>' +
          '<button class="btn" data-action="print-invoice" data-id="' + esc(j.id) + '" data-mode="receipt">' + esc(t("job.printReceipt")) + '</button>' +
          (tt.covered ? '<button class="btn" data-action="print-invoice" data-id="' + esc(j.id) + '" data-mode="warranty">' + esc(t("print.warrantyReceipt")) + '</button>' : '') +
          '</div>'
      });

    const warrantyCard = card(t("job.warrantyInfo"),
      '<div class="field-row">' +
      field(t("job.setWarranty"), '<input type="number" id="jWdays" min="0" step="1" value="' + (Number(j.warranty && j.warranty.days) || 0) + '">') +
      (j.type === "WARRANTY"
        ? field(t("job.policy"), '<select id="jPolicy">' +
          '<option value="keep"' + (j.warrantyPolicy !== "reset" ? " selected" : "") + '>' + esc(t("job.policyKeep")) + '</option>' +
          '<option value="reset"' + (j.warrantyPolicy === "reset" ? " selected" : "") + '>' + esc(t("job.policyReset")) + '</option>' +
          '</select>')
        : '<div></div>') +
      '</div>' +
      (j.type === "WARRANTY" && j.coverage === "covered"
        ? '<div class="info-box">' + esc(t("job.coveredHint")) + '</div>' : '') +
      '<div class="kv" style="margin-top:8px">' +
      '<dt>' + esc(t("job.warrantyStart")) + '</dt><dd>' + esc(j.warranty.start ? fmtDate(j.warranty.start) : "—") + '</dd>' +
      '<dt>' + esc(t("job.warrantyEnd")) + '</dt><dd>' + esc(j.warranty.expiry ? fmtDate(j.warranty.expiry) : "—") + '</dd>' +
      '</div>' +
      '<div class="row" style="margin-top:10px">' + warrantyBadge(j) + '</div>' +
      (claims.length ? '<div class="sep"></div><div class="small" style="font-weight:700">' + esc(t("job.claims")) + '</div>' +
        claims.map(c => '<div class="row" style="margin-top:4px"><a href="#/job/' + esc(c.id) + '" class="mono small">' + esc(c.id) + '</a>' + statusBadge(c.status) + '</div>').join("") : ''),
      {
        foot: '<div class="row"><button class="btn" data-action="warranty-save" data-id="' + esc(j.id) + '">' + esc(t("job.saveWarranty")) + '</button>' +
          (j.type === "NORMAL" && j.status === "Delivered" ? '<button class="btn btn-primary" data-action="spawn-claim" data-id="' + esc(j.id) + '">' + esc(t("job.spawnClaim")) + '</button>' : '') +
          '</div>'
      });

    const photosCard = card(t("job.photos"),
      '<div id="photoGrid" class="photo-grid"><div class="tiny muted">…</div></div>' +
      '<div class="tiny muted" style="margin-top:8px">' + esc(t("job.photoHint")) + '</div>',
      {
        actions: '<button class="btn btn-sm" data-action="photo-pick" data-id="' + esc(j.id) + '">' + esc(t("job.addPhoto")) + '</button>'
      });

    const historyCard = card(t("job.history"),
      '<div class="timeline">' + (j.statusHistory || []).slice().reverse().map(h =>
        '<div class="tl-item"><div class="tl-title">' + esc(statusLabel(h.status)) + '</div>' +
        '<div class="tl-meta">' + esc(fmtDateTime(h.at)) + '</div>' +
        (h.note ? '<div class="tl-note">' + esc(h.note) + '</div>' : '') +
        '</div>').join("") + '</div>');

    const waCard = card(t("job.waLog"),
      (j.waLog && j.waLog.length
        ? '<div class="timeline">' + j.waLog.map(w =>
          '<div class="tl-item"><div class="tl-title">' + esc(UI.labelOr("msg.tpl." + w.type, w.type)) + '</div>' +
          '<div class="tl-meta">' + esc(fmtDateTime(w.at)) + ' · ' + esc(w.phone) + '</div>' +
          '<div class="tl-note">' + esc(String(w.text || "").slice(0, 160)) + '</div></div>').join("") + '</div>'
        : '<div class="tiny muted">' + esc(t("job.noWa")) + '</div>'),
      {
        actions: '<div class="row">' +
          '<button class="btn btn-sm" data-action="wa-job" data-id="' + esc(j.id) + '" data-type="status">' + esc(t("msg.tpl.status")) + '</button>' +
          '<button class="btn btn-sm" data-action="wa-job" data-id="' + esc(j.id) + '" data-type="ready">' + esc(t("msg.tpl.ready")) + '</button>' +
          '<button class="btn btn-sm" data-action="wa-job" data-id="' + esc(j.id) + '" data-type="invoice">' + esc(t("msg.tpl.invoice")) + '</button>' +
          '<button class="btn btn-sm" data-action="wa-job" data-id="' + esc(j.id) + '" data-type="warranty">' + esc(t("msg.tpl.warranty")) + '</button>' +
          '</div>'
      });

    const dangerCard = card("",
      '<div class="row"><span class="small muted">' + esc(j.id) + '</span><span class="spacer"></span>' +
      '<button class="btn btn-sm btn-danger" data-action="job-delete" data-id="' + esc(j.id) + '">' + esc(t("c.delete")) + '</button></div>');

    return headerCard +
      '<div class="grid cols-2">' +
      '<div class="stack">' + statusCard + notesCard + partsCard + photosCard + '</div>' +
      '<div class="stack">' + chargesCard + invoiceCard + warrantyCard + historyCard + waCard + dangerCard + '</div>' +
      '</div>';
  }

  function totalsHTML(tt, j) {
    return '<div class="totals">' +
      '<div class="t-row"><span>' + esc(t("print.parts")) + '</span><span>' + esc(money(tt.partsBillable)) + '</span></div>' +
      '<div class="t-row"><span>' + esc(t("job.labor")) + '</span><span>' + esc(money(tt.labor)) + '</span></div>' +
      (tt.checkFee ? '<div class="t-row"><span>' + esc(t("intake.checkFee")) + '</span><span>' + esc(money(tt.checkFee)) + '</span></div>' : '') +
      (tt.discount ? '<div class="t-row"><span>' + esc(t("c.discount")) + '</span><span>− ' + esc(money(tt.discount)) + '</span></div>' : '') +
      '<div class="t-row grand"><span>' + esc(t("c.total")) + '</span><span>' + esc(money(tt.total)) + '</span></div>' +
      '<div class="t-row"><span>' + esc(t("c.paid")) + '</span><span>' + esc(money(tt.paid)) + '</span></div>' +
      (tt.overpaid > 0 ? '<div class="t-row"><span>' + esc(t("c.overpaid")) + '</span><span>' + esc(money(tt.overpaid)) + '</span></div>' : '') +
      '<div class="t-row ' + (tt.balance > 0 ? "due" : "pay") + '"><span>' + esc(t("c.balance")) + '</span><span>' + esc(money(tt.balance)) + '</span></div>' +
      '<div class="t-row tiny muted"><span>' + esc(t("c.cogs")) + '</span><span>' + esc(money(tt.partsCogs)) + '</span></div>' +
      (j.type !== "WARRANTY" ? '<div class="t-row tiny muted"><span>' + esc(t("c.profit")) + '</span><span>' + esc(money(tt.profit)) + '</span></div>' : '') +
      '</div>';
  }

  /* ================= WARRANTY ================= */
  function warranty() {
    const all = Store.jobs();
    const claims = all.filter(j => j.type === "WARRANTY");
    const active = all.filter(j => j.type === "NORMAL" && j.status === "Delivered" && Store.warrantyInfo(j).state === "valid");
    const open = claims.filter(c => !Store.isFinal(c));
    const covered = claims.filter(c => c.coverage === "covered");
    return head(t("w.title"), t("w.sub")) +
      '<div class="kpis" style="grid-template-columns:repeat(3,minmax(0,1fr))">' +
      kpi(t("w.active"), active.length, "k-ok", "") +
      kpi(t("w.claimsOpen"), open.length, "k-warn", "") +
      kpi(t("w.coveredCount"), covered.length, "k-brand", "") +
      '</div>' +
      '<div class="stack">' +
      card(t("w.findParent"),
        '<div class="row"><input type="search" id="wSearch" placeholder="' + esc(t("w.findHint")) + '" style="flex:1;min-width:220px">' +
        '<button class="btn" data-action="w-search">' + esc(t("c.search")) + '</button></div>' +
        '<div id="wResults" class="list" style="margin-top:12px"></div>') +
      card(t("w.claims"),
        '<div id="claimList">' + claimsHTML(claims) + '</div>') +
      '</div>';
  }

  function claimsHTML(claims) {
    if (!claims.length) return '<div class="empty"><div class="big">🛡</div>' + esc(t("w.empty")) + '</div>';
    return claims.map(c => {
      const tt = Store.totals(c);
      return '<div class="job-card warranty" data-action="open-job" data-id="' + esc(c.id) + '">' +
        '<div><div class="job-id">' + esc(c.id) + '</div>' +
        '<div class="job-sub">' + esc(t("w.parent")) + ': ' + esc(c.parentId || "—") + '</div></div>' +
        '<div class="job-cust-wrap"><div class="job-cust">' + esc(c.customer.name) + '</div>' +
        '<div class="job-device">' + esc(UI.deviceLabel(c)) + '</div></div>' +
        '<div class="job-money">' + statusBadge(c.status) +
        '<div class="amt">' + esc(money(tt.total)) + '</div>' +
        '<div class="tiny muted">' + esc(c.coverage === "covered" ? t("job.covered") : t("job.paidCoverage")) + '</div></div>' +
        '<div class="job-actions"><button class="btn btn-sm" data-action="open-job" data-id="' + esc(c.id) + '">' + esc(t("c.open")) + '</button></div>' +
        '</div>';
    }).join("");
  }

  function wResultsHTML(list) {
    if (!list.length) return '<div class="empty" style="padding:22px">' + esc(t("w.noParent")) + '</div>';
    return list.map(j => {
      const wi = Store.warrantyInfo(j);
      return '<div class="job-card" data-action="open-job" data-id="' + esc(j.id) + '">' +
        '<div><div class="job-id">' + esc(j.id) + '</div><div class="job-sub">' + esc(fmtDate(j.deliveredAt)) + '</div></div>' +
        '<div class="job-cust-wrap"><div class="job-cust">' + esc(j.customer.name) + '</div>' +
        '<div class="job-device">' + esc(UI.deviceLabel(j)) + (j.device.serial ? ' · ' + esc(j.device.serial) : '') + '</div></div>' +
        '<div class="job-money">' + warrantyBadge(j) + '</div>' +
        '<div class="job-actions"><button class="btn btn-sm btn-primary" data-action="spawn-claim" data-id="' + esc(j.id) + '">' + esc(t("w.spawn")) + '</button></div>' +
        '</div>';
    }).join("");
  }

  /* ================= CUSTOMERS ================= */
  const AREAS = ["Wellawatta", "Dehiwala", "Rathmalana", "Battaramulla", "Wattala", "Unity Plaza",
    "Colombo", "Nugegoda", "Maharagama", "Boralesgamuwa", "Malabe", "Mount Lavinia", "Moratuwa",
    "Piliyandala", "Kottawa", "Rajagiriya", "Nawala", "Bambalapitiya", "Kiribathgoda", "Kaduwela",
    "Kelaniya", "Negombo", "Gampaha", "Panadura", "Kalutara", "Kandy", "Galle"];

  function customerFormHTML(c) {
    const v = c || { name: "", type: "shop", phone: "", altPhone: "", area: "", address: "", notes: "" };
    return UI.modalHead(c ? t("cust.edit") : t("cust.add")) +
      '<div class="modal-body">' +
      field(t("cust.name"), '<input type="text" id="cName" value="' + UI.attr(v.name) + '" autocomplete="off">') +
      '<div class="field-row">' +
      field(t("cust.type"), '<select id="cType">' +
        '<option value="shop"' + (v.type !== "individual" ? " selected" : "") + '>' + esc(t("cust.shop")) + '</option>' +
        '<option value="individual"' + (v.type === "individual" ? " selected" : "") + '>' + esc(t("cust.individual")) + '</option>' +
        '</select>') +
      field(t("cust.area"), '<input type="text" id="cArea" list="areaList" value="' + UI.attr(v.area) + '">' +
        '<datalist id="areaList">' + AREAS.map(a => '<option value="' + UI.attr(a) + '"></option>').join("") + '</datalist>') +
      '</div>' +
      '<div class="field-row">' +
      field(t("c.phone"), '<input type="tel" id="cPhone" inputmode="tel" value="' + UI.attr(v.phone) + '" placeholder="' + esc(t("set.phoneExample")) + '">') +
      field(t("cust.altPhone"), '<input type="tel" id="cAltPhone" inputmode="tel" value="' + UI.attr(v.altPhone) + '">') +
      '</div>' +
      field(t("cust.address"), '<input type="text" id="cAddress" value="' + UI.attr(v.address) + '">') +
      field(t("cust.notes"), '<textarea id="cNotes">' + esc(v.notes || "") + '</textarea>') +
      '</div>' +
      '<div class="modal-foot">' +
      '<button class="btn" type="button" data-action="modal-close">' + esc(t("c.cancel")) + '</button>' +
      '<button class="btn btn-primary" type="button" data-action="cust-save" data-id="' + UI.attr(c ? c.id : "") + '">' + esc(t("c.save")) + '</button>' +
      '</div>';
  }

  function custMatches(c, q) {
    if (!q) return true;
    const hay = [c.id, c.name, c.phone, c.altPhone, c.area, c.address, c.notes, UI.prettyPhone(c.phone)]
      .join(" ").toLowerCase();
    const dq = String(q).replace(/[^\d]/g, "");
    if (hay.indexOf(String(q).trim().toLowerCase()) >= 0) return true;
    if (dq.length >= 3 && hay.replace(/[^\d]/g, "").indexOf(dq) >= 0) return true;
    if (/^0\d+/.test(dq) && dq.length >= 4 && hay.replace(/[^\d]/g, "").indexOf("94" + dq.slice(1)) >= 0) return true;
    return false;
  }

  function custListHTML() {
    const q = (document.getElementById("custSearch") || {}).value || "";
    const ty = (document.getElementById("custTypeFilter") || {}).value || "";
    const list = Store.customers().filter(c => (!ty || c.type === ty) && custMatches(c, q));
    if (!list.length) {
      return '<div class="empty"><div class="big">👥</div><div>' + esc(t("cust.empty")) + '</div></div>';
    }
    const rows = list.map(c => {
      const st = Store.customerStats(c);
      return '<tr>' +
        '<td><div style="font-weight:700">' + esc(c.name) + '</div>' +
        '<div class="tiny muted"><span class="badge ' + (c.type === "shop" ? "badge-brand" : "badge-neutral") + '">' +
        esc(c.type === "shop" ? t("cust.shop") : t("cust.individual")) + '</span> ' +
        '<span class="mono">' + esc(c.id) + '</span>' + (c.area ? ' · ' + esc(c.area) : '') + '</div>' +
        (c.notes ? '<div class="tiny muted">' + esc(c.notes) + '</div>' : '') + '</td>' +
        '<td>' + (c.phone ? esc(UI.prettyPhone(c.phone)) : '<span class="muted">—</span>') +
        (c.altPhone ? '<div class="tiny muted">' + esc(UI.prettyPhone(c.altPhone)) + '</div>' : '') +
        (c.address ? '<div class="tiny muted">' + esc(c.address) + '</div>' : '') + '</td>' +
        '<td class="num">' + esc(st.jobs) + '</td>' +
        '<td class="num">' + esc(money(st.paid)) + '</td>' +
        '<td class="num">' + (st.due > 0 ? '<strong style="color:var(--danger)">' + esc(money(st.due)) + '</strong>' : esc(money(0))) + '</td>' +
        '<td class="nowrap">' +
        '<button class="btn btn-sm btn-primary" type="button" data-action="cust-newjob" data-id="' + esc(c.id) + '">' + esc(t("cust.newJob")) + '</button> ' +
        '<button class="btn btn-sm" type="button" data-action="cust-edit" data-id="' + esc(c.id) + '">' + esc(t("cust.edit")) + '</button> ' +
        '<button class="btn btn-sm btn-ghost" type="button" data-action="cust-del" data-id="' + esc(c.id) + '">✕</button>' +
        '</td></tr>';
    }).join("");
    return '<div class="table-wrap"><table><thead><tr>' +
      '<th>' + esc(t("c.customer")) + '</th><th>' + esc(t("c.phone")) + ' / ' + esc(t("cust.area")) + '</th>' +
      '<th class="num">' + esc(t("cust.jobs")) + '</th><th class="num">' + esc(t("cust.paid")) + '</th>' +
      '<th class="num">' + esc(t("cust.due")) + '</th><th></th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>';
  }

  function customers() {
    const all = Store.customers();
    const shops = all.filter(c => c.type === "shop").length;
    return head(t("cust.title"), t("cust.sub"),
      '<button class="btn btn-primary" type="button" data-action="cust-new">＋ ' + esc(t("cust.add")) + '</button>') +
      '<div class="kpis" style="grid-template-columns:repeat(3,minmax(0,1fr))">' +
      kpi(t("cust.total"), all.length, "k-brand", "") +
      kpi(t("cust.shop"), shops, "", "") +
      kpi(t("cust.individual"), all.length - shops, "", "") +
      '</div>' +
      card("",
        '<div class="row" style="margin-bottom:12px">' +
        '<input type="search" id="custSearch" placeholder="' + esc(t("cust.searchHint")) + '" style="flex:1;min-width:200px">' +
        '<select id="custTypeFilter" style="width:auto">' +
        '<option value="">' + esc(t("c.all")) + '</option>' +
        '<option value="shop">' + esc(t("cust.shop")) + '</option>' +
        '<option value="individual">' + esc(t("cust.individual")) + '</option>' +
        '</select></div>' +
        '<div id="custList">' + custListHTML() + '</div>');
  }

  /* ================= INVOICES ================= */
  function invoices() {
    const list = Store.jobs().filter(j => j.invoice);
    let total = 0, paid = 0, bal = 0;
    list.forEach(j => { const tt = Store.totals(j); total += tt.total; paid += tt.paid; bal += tt.balance; });
    const rows = list.map(j => {
      const tt = Store.totals(j);
      return '<tr>' +
        '<td class="mono">' + esc(j.invoice.no) + '</td>' +
        '<td><a href="#/job/' + esc(j.id) + '">' + esc(j.id) + '</a></td>' +
        '<td>' + esc(j.customer.name) + '</td>' +
        '<td>' + esc(fmtDate(j.invoice.issuedAt)) + '</td>' +
        '<td class="num">' + esc(money(tt.total)) + '</td>' +
        '<td class="num">' + esc(money(tt.paid)) + '</td>' +
        '<td class="num">' + (tt.balance > 0 ? '<strong style="color:var(--danger)">' + esc(money(tt.balance)) + '</strong>' : esc(money(0))) + '</td>' +
        '<td class="nowrap">' +
        '<button class="btn btn-sm" data-action="print-invoice" data-id="' + esc(j.id) + '" data-mode="invoice">🖨</button> ' +
        '<button class="btn btn-sm" data-action="print-invoice" data-id="' + esc(j.id) + '" data-mode="receipt">' + esc(t("inv.receipt")) + '</button>' +
        '</td>' +
        '</tr>';
    }).join("");

    return head(t("inv.title"), t("inv.sub"),
      '<button class="btn" data-action="invoice-bulk">' + esc(t("inv.issueAll")) + '</button>') +
      '<div class="info-box" style="margin-bottom:12px">' +
      esc(t("inv.summary", { n: list.length, total: money(total), paid: money(paid), bal: money(bal) })) + '</div>' +
      card(t("inv.title"),
        list.length
          ? '<div class="table-wrap"><table><thead><tr>' +
          '<th>' + esc(t("inv.no")) + '</th><th>' + esc(t("inv.job")) + '</th><th>' + esc(t("c.customer")) + '</th>' +
          '<th>' + esc(t("inv.issued")) + '</th><th class="num">' + esc(t("inv.total")) + '</th>' +
          '<th class="num">' + esc(t("inv.paid")) + '</th><th class="num">' + esc(t("inv.balance")) + '</th><th></th>' +
          '</tr></thead><tbody>' + rows + '</tbody></table></div>'
          : '<div class="empty"><div class="big">🧾</div>' + esc(t("inv.empty")) + '</div>');
  }

  /* ================= MESSAGES ================= */
  function messages() {
    const tplTypes = ["intake", "status", "ready", "invoice", "warranty", "delivered"];
    const jobs = Store.jobs().slice(0, 80);
    const log = [];
    Store.jobs().forEach(j => (j.waLog || []).forEach(w => log.push({ job: j, w: w })));
    log.sort((a, b) => (b.w.at || "").localeCompare(a.w.at || ""));

    return head(t("msg.title"), t("msg.sub")) +
      '<div class="grid cols-2">' +
      card(t("msg.templates"),
        '<div class="field-row">' +
        field(t("msg.templateType"), '<select id="tplType">' + tplTypes.map(x =>
          '<option value="' + x + '">' + esc(t("msg.tpl." + x)) + '</option>').join("") + '</select>') +
        field(t("set.lang"), '<select id="tplLang">' +
          '<option value="si"' + (LANG === "si" ? " selected" : "") + '>' + esc(t("set.langSi")) + '</option>' +
          '<option value="en"' + (LANG === "en" ? " selected" : "") + '>' + esc(t("set.langEn")) + '</option>' +
          '</select>') +
        '</div>' +
        '<div class="field"><label>' + esc(t("msg.body")) + '</label>' +
        '<textarea id="tplBody" style="min-height:180px"></textarea>' +
        '<div class="hint">' + esc(t("msg.vars")) + '</div></div>',
        {
          foot: '<div class="row"><button class="btn btn-primary" data-action="tpl-save">' + esc(t("msg.saveTemplate")) + '</button>' +
            '<button class="btn" data-action="tpl-reset">↺</button></div>'
        }) +
      card(t("msg.preview"),
        '<div class="field-row">' +
        field(t("msg.pickJob"), '<select id="pvJob">' + jobs.map(j =>
          '<option value="' + esc(j.id) + '">' + esc(j.id + " — " + (j.customer.name || "")) + '</option>').join("") + '</select>') +
        field(t("msg.pickTemplate"), '<select id="pvType">' + tplTypes.map(x =>
          '<option value="' + x + '"' + (x === "status" ? " selected" : "") + '>' + esc(t("msg.tpl." + x)) + '</option>').join("") + '</select>') +
        '</div>' +
        '<button class="btn" data-action="msg-generate">' + esc(t("msg.generate")) + '</button>' +
        '<textarea id="pvBody" style="margin-top:10px;min-height:170px" readonly></textarea>',
        {
          foot: '<div class="row">' +
            '<button class="btn btn-wa" data-action="msg-send">' + esc(t("msg.send")) + '</button>' +
            '<button class="btn" data-action="msg-copy">' + esc(t("msg.copy")) + '</button>' +
            '</div>'
        }) +
      '</div>' +
      card(t("msg.log"),
        (log.length
          ? '<div class="table-wrap"><table><thead><tr><th>' + esc(t("c.date")) + '</th><th>' + esc(t("inv.job")) + '</th>' +
          '<th>' + esc(t("c.phone")) + '</th><th>' + esc(t("c.type")) + '</th><th class="wrap">' + esc(t("c.notes")) + '</th></tr></thead><tbody>' +
          log.slice(0, 120).map(x => '<tr><td>' + esc(fmtDateTime(x.w.at)) + '</td>' +
            '<td><a href="#/job/' + esc(x.job.id) + '">' + esc(x.job.id) + '</a></td>' +
            '<td>' + esc(UI.prettyPhone(x.w.phone)) + '</td>' +
            '<td>' + esc(UI.labelOr("msg.tpl." + x.w.type, x.w.type)) + '</td>' +
            '<td class="wrap">' + esc(String(x.w.text || "").slice(0, 90)) + '</td></tr>').join("") +
          '</tbody></table></div>'
          : '<div class="empty"><div class="big">💬</div>' + esc(t("msg.logEmpty")) + '</div>'));
  }

  /* ================= AUTH / ACCOUNT / USERS ================= */
  function authHTML(mode, prefill) {
    const errBox = '<div class="auth-err" id="authErr" role="alert" hidden></div>';
    if (mode === "setup") {
      return '<form id="authForm" data-mode="setup" autocomplete="off" novalidate>' +
        '<h2 class="auth-title">' + esc(t("auth.setupTitle")) + '</h2>' +
        '<p class="auth-sub">' + esc(t("auth.setupSub")) + '</p>' +
        errBox +
        field(t("auth.name"), '<input type="text" id="auName" maxlength="60" autocomplete="name">') +
        field(t("auth.username"), '<input type="text" id="auUsername" maxlength="32" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="admin">', t("auth.usernameHint")) +
        field(t("auth.password"), '<input type="password" id="auPass" maxlength="128" autocomplete="new-password">', t("auth.passwordHint")) +
        field(t("auth.password2"), '<input type="password" id="auPass2" maxlength="128" autocomplete="new-password">') +
        '<button class="btn btn-primary btn-block auth-submit" type="submit">' + esc(t("auth.setupBtn")) + '</button>' +
        '<div class="auth-note">' + esc(t("auth.setupNote")) + '</div>' +
        '</form>';
    }
    return '<form id="authForm" data-mode="login" autocomplete="on" novalidate>' +
      '<h2 class="auth-title">' + esc(t("auth.loginTitle")) + '</h2>' +
      '<p class="auth-sub">' + esc(t("auth.loginSub")) + '</p>' +
      errBox +
      field(t("auth.username"), '<input type="text" id="auUsername" value="' + UI.attr(prefill || "") + '" maxlength="32" autocomplete="username" autocapitalize="none" spellcheck="false">') +
      field(t("auth.password"), '<input type="password" id="auPass" maxlength="128" autocomplete="current-password">') +
      '<button class="btn btn-primary btn-block auth-submit" type="submit">' + esc(t("auth.loginBtn")) + '</button>' +
      '<div class="auth-note">' + esc(t("auth.loginNote")) + '</div>' +
      '</form>';
  }

  function accountModalHTML(u) {
    const mins = Store.autoLockMinutes();
    return UI.modalHead(t("acc.title")) +
      '<div class="modal-body">' +
      '<div class="account-box">' +
        '<div class="account-avatar">' + esc(String(u.name || u.username || "?").trim().charAt(0).toUpperCase()) + '</div>' +
        '<div style="min-width:0"><div class="account-name">' + esc(u.name || u.username) + '</div>' +
        '<div class="small muted">@' + esc(u.username) + ' · <span class="badge ' + (u.role === "admin" ? "badge-brand" : "badge-neutral") + '">' + esc(t("role." + (u.role === "admin" ? "admin" : "staff"))) + '</span></div></div>' +
      '</div>' +
      '<div class="tiny muted" style="margin-top:8px">' + esc(mins ? t("acc.autoLockOn", { n: mins }) : t("acc.autoLockOff")) + '</div>' +
      '<div class="sep"></div>' +
      '<h4 class="sub-h">' + esc(t("acc.changePw")) + '</h4>' +
      field(t("auth.currentPw"), '<input type="password" id="pwCur" maxlength="128" autocomplete="current-password">') +
      field(t("auth.newPw"), '<input type="password" id="pwNew" maxlength="128" autocomplete="new-password">', t("auth.passwordHint")) +
      field(t("auth.password2"), '<input type="password" id="pwNew2" maxlength="128" autocomplete="new-password">') +
      '<button class="btn btn-primary" type="button" data-action="pw-change-save">' + esc(t("acc.changePwBtn")) + '</button>' +
      '</div>' +
      '<div class="modal-foot">' +
      '<button class="btn" type="button" data-action="auth-lock">🔒 ' + esc(t("acc.lock")) + '</button>' +
      '<button class="btn btn-danger" type="button" data-action="auth-logout">' + esc(t("auth.logoutBtn")) + '</button>' +
      '</div>';
  }

  function userRowHTML(u) {
    const me = Store.currentUser();
    const self = !!(me && me.id === u.id);
    const roleBadge = u.role === "admin" ? "badge-brand" : "badge-neutral";
    return '<div class="user-row' + (u.active ? "" : " user-off") + '" data-user="' + UI.attr(u.id) + '">' +
      '<div class="user-avatar">' + esc(String(u.name || u.username || "?").trim().charAt(0).toUpperCase()) + '</div>' +
      '<div class="user-main">' +
        '<div class="user-name">' + esc(u.name || u.username) + (self ? ' <span class="user-you">(' + esc(t("acc.you")) + ')</span>' : '') + '</div>' +
        '<div class="tiny muted">@' + esc(u.username) + ' · <span class="badge ' + roleBadge + '">' + esc(t("role." + u.role)) + '</span>' +
          (u.active ? '' : ' <span class="badge badge-danger">' + esc(t("user.inactive")) + '</span>') + '</div>' +
        '<div class="tiny muted">' + esc(u.lastLoginAt ? t("user.lastLogin", { d: fmtDateTime(u.lastLoginAt) }) : t("user.never")) + '</div>' +
      '</div>' +
      '<div class="user-actions">' +
        '<button class="btn btn-sm" type="button" data-action="user-edit" data-id="' + UI.attr(u.id) + '">' + esc(t("cust.edit")) + '</button>' +
        '<button class="btn btn-sm" type="button" data-action="user-resetpw" data-id="' + UI.attr(u.id) + '">' + esc(t("user.resetPw")) + '</button>' +
        (self ? '' :
          '<button class="btn btn-sm" type="button" data-action="user-toggle" data-id="' + UI.attr(u.id) + '" data-active="' + (u.active ? "1" : "0") + '">' + esc(u.active ? t("user.disable") : t("user.enable")) + '</button>' +
          '<button class="btn btn-sm btn-ghost" type="button" data-action="user-del" data-id="' + UI.attr(u.id) + '">✕</button>') +
      '</div>' +
    '</div>';
  }

  function usersCardHTML() {
    const list = Store.users();
    const mins = Store.autoLockMinutes();
    const choices = (typeof AUTO_LOCK_CHOICES !== "undefined" && AUTO_LOCK_CHOICES) ? AUTO_LOCK_CHOICES : [0, 1, 5, 10, 15, 30, 60];
    const opts = choices.map(m =>
      '<option value="' + m + '"' + (Number(mins) === Number(m) ? ' selected' : '') + '>' +
      esc(m === 0 ? t("set.autoLockOff") : t("set.autoLockMin", { n: m })) + '</option>').join("");
    return card(t("set.users"),
      '<div class="info-box">' + esc(t("set.usersHint")) + '</div>' +
      '<div class="sep"></div>' +
      '<div class="field-row">' +
      field(t("set.autoLock"), '<select id="sAutoLock">' + opts + '</select>', t("set.autoLockHint")) +
      '<div class="field"><label>&nbsp;</label><div class="row"><button class="btn btn-sm btn-primary" type="button" data-action="autolock-save">' + esc(t("c.save")) + '</button>' +
      '<button class="btn btn-sm" type="button" data-action="user-new">＋ ' + esc(t("user.add")) + '</button></div></div>' +
      '</div>' +
      '<div class="sep"></div>' +
      '<div class="user-list" id="userList">' + list.map(userRowHTML).join("") + '</div>' +
      '<div class="tiny muted" style="margin-top:10px">' + esc(t("set.usersBackupNote")) + '</div>'
    );
  }

  function userFormHTML(u) {
    const me = Store.currentUser();
    const self = !!(u && me && u.id === me.id);
    const v = u || { name: "", username: "", role: "staff", active: true };
    return UI.modalHead(u ? t("user.edit") : t("user.add")) +
      '<div class="modal-body">' +
      field(t("user.name"), '<input type="text" id="uName" maxlength="60" value="' + UI.attr(v.name || "") + '" autocomplete="off">') +
      field(t("user.username"), '<input type="text" id="uUsername" maxlength="32" value="' + UI.attr(v.username || "") + '" autocomplete="off" autocapitalize="none" spellcheck="false"' + (self ? ' disabled' : '') + '>', t("auth.usernameHint")) +
      '<div class="field"><label>' + esc(t("user.role")) + '</label>' +
        '<select id="uRole"' + (self ? ' disabled' : '') + '>' +
          '<option value="admin"' + (v.role === "admin" ? ' selected' : '') + '>' + esc(t("role.admin")) + '</option>' +
          '<option value="staff"' + (v.role !== "admin" ? ' selected' : '') + '>' + esc(t("role.staff")) + '</option>' +
        '</select>' +
        '<div class="hint">' + esc(t("user.roleHint")) + '</div></div>' +
      (u ? '<label class="check" style="margin-bottom:12px"><input type="checkbox" id="uActive"' + (v.active !== false ? ' checked' : '') + (self ? ' disabled' : '') + '> ' + esc(t("user.active")) + '</label>' : '') +
      (u ? '' :
        field(t("auth.password"), '<input type="password" id="uPass" maxlength="128" autocomplete="new-password">', t("auth.passwordHint")) +
        field(t("auth.password2"), '<input type="password" id="uPass2" maxlength="128" autocomplete="new-password">')) +
      '</div>' +
      '<div class="modal-foot">' +
      '<button class="btn" type="button" data-action="modal-close">' + esc(t("c.cancel")) + '</button>' +
      '<button class="btn btn-primary" type="button" data-action="user-save" data-id="' + UI.attr(u ? u.id : "") + '">' + esc(t("c.save")) + '</button>' +
      '</div>';
  }

  function userResetPwHTML(u) {
    return UI.modalHead(t("user.resetPwTitle", { name: u.name || u.username })) +
      '<div class="modal-body">' +
      field(t("auth.newPw"), '<input type="password" id="rpPass" maxlength="128" autocomplete="new-password">', t("auth.passwordHint")) +
      field(t("auth.password2"), '<input type="password" id="rpPass2" maxlength="128" autocomplete="new-password">') +
      '</div>' +
      '<div class="modal-foot">' +
      '<button class="btn" type="button" data-action="modal-close">' + esc(t("c.cancel")) + '</button>' +
      '<button class="btn btn-primary" type="button" data-action="user-resetpw-save" data-id="' + UI.attr(u.id) + '">' + esc(t("user.resetPwBtn")) + '</button>' +
      '</div>';
  }

  /* ================= SETTINGS ================= */
  function tgModeLabel(m) {
    const k = "set.tgMode." + (m || "manual");
    const label = t(k);
    return label === k ? (m || "manual") : label;
  }

  function tgStatusHTML(s) {
    const tg = s.telegram || {};
    const lines = [];
    if (tg.lastSyncAt) {
      lines.push('<div class="small">' + esc(t("set.tgLastSync", {
        d: fmtDateTime(tg.lastSyncAt),
        jobs: Number(tg.lastSyncJobs) || 0,
        kb: Math.max(1, Math.round((Number(tg.lastSyncBytes) || 0) / 1024)),
        mode: tgModeLabel(tg.lastSyncMode)
      })) + '</div>');
    } else if (!tg.lastSyncStatus) {
      lines.push('<div class="small muted">' + esc(t("set.tgNever")) + '</div>');
    }
    if (tg.lastSyncStatus === "error") {
      lines.push('<div class="warn-box" style="margin-top:8px">' + esc(t("set.tgLastError", { err: tg.lastSyncError || "error" })) + '</div>');
    }
    if (tg.lastRestoreAt) {
      lines.push('<div class="tiny muted" style="margin-top:6px">' + esc(t("set.tgLastRestore", { d: fmtDateTime(tg.lastRestoreAt) })) + '</div>');
    }
    const log = Array.isArray(tg.syncLog) ? tg.syncLog.slice(0, 3) : [];
    if (log.length) {
      lines.push('<div class="tiny muted" style="margin-top:8px">' + esc(t("set.tgHistory")) + ':</div>' +
        log.map(x => '<div class="tiny muted">• ' + esc(fmtDateTime(x.at) + " — " + (Number(x.jobs) || 0) + " jobs · " + tgModeLabel(x.mode) + (x.kind === "zip" ? " ZIP" : "")) + '</div>').join(""));
    }
    return '<div id="tgCloudStatus">' + lines.join("") + '</div>';
  }

  function settings() {
    const s = Store.settings();
    const tg = s.telegram || {};
    const db = Store.data();
    const claims = db.jobs.filter(j => j.type === "WARRANTY").length;
    return head(t("set.title"), t("set.sub")) +
      '<div class="grid cols-2">' +

      card(t("set.shop"),
        field(t("set.shopName"), '<input type="text" id="sShopName" value="' + UI.attr(s.shopName) + '">') +
        field(t("set.tagline"), '<input type="text" id="sTagline" value="' + UI.attr(s.tagline) + '">') +
        field(t("set.address"), '<input type="text" id="sAddress" value="' + UI.attr(s.address) + '">') +
        '<div class="field-row">' +
        field(t("set.phone"), '<input type="tel" id="sPhone" value="' + UI.attr(s.shopPhone) + '" placeholder="' + esc(t("set.phoneExample")) + '">') +
        field(t("set.email"), '<input type="email" id="sEmail" value="' + UI.attr(s.email) + '">') +
        '</div>' +
        field(t("set.hoursSi"), '<input type="text" id="sHoursSi" value="' + UI.attr(s.hoursSi || "") + '">') +
        field(t("set.hoursEn"), '<input type="text" id="sHoursEn" value="' + UI.attr(s.hoursEn || "") + '">') +
        '<div class="hint" style="margin:-4px 0 12px">' + esc(t("set.hoursHint")) + '</div>' +
        field(t("set.lang"), '<select id="sLang">' +
          '<option value="si"' + (s.lang !== "en" ? " selected" : "") + '>' + esc(t("set.langSi")) + '</option>' +
          '<option value="en"' + (s.lang === "en" ? " selected" : "") + '>' + esc(t("set.langEn")) + '</option>' +
          '</select>'),
        { foot: '<button class="btn btn-primary" data-action="settings-save">' + esc(t("c.save")) + '</button>' +
          '<span class="tiny muted" style="margin-left:8px">' + esc(t("set.autoSaved")) + '</span>' }) +

      card(t("set.defaults"),
        '<div class="field-row-3">' +
        field(t("set.warrantyDefault"), '<input type="number" id="sWarranty" min="0" step="1" value="' + (Number(s.defaultWarrantyDays) || 0) + '">') +
        field(t("set.jobPrefix"), '<input type="text" id="sPrefix" value="' + UI.attr(s.jobPrefix) + '">') +
        field(t("set.laborDefault"), '<input type="number" id="sLabor" min="0" step="0.01" value="' + (Number(s.laborDefault) || 0) + '">') +
        '</div>' +
        field(t("set.checkFeeDefault"), '<input type="number" id="sCheckFee" min="0" step="0.01" value="' + (Number(s.checkFeeDefault) || 0) + '">') +
        '<div class="info-box">' + esc(t("set.storageText", { jobs: db.jobs.length, claims: claims, kb: Store.storageSizeKB() })) + '</div>',
        { foot: '<button class="btn btn-primary" data-action="settings-save">' + esc(t("c.save")) + '</button>' }) +

      (Store.isAdmin() ? usersCardHTML() : '') +

      card(t("set.data"),
        '<div class="info-box">' + esc(t("set.backupHint")) + '</div>' +
        '<div class="row" style="margin-top:10px">' +
        '<button class="btn btn-primary" data-action="backup-export">⬇ ' + esc(t("set.export")) + '</button>' +
        '<button class="btn" data-action="backup-import">⬆ ' + esc(t("set.import")) + '</button>' +
        '<input type="file" id="importFile" accept="application/json,.json" hidden>' +
        '</div>' +
        '<div class="small muted" style="margin-top:8px">' +
        esc(s.lastBackupAt ? t("set.lastBackup", { d: fmtDateTime(s.lastBackupAt) }) : t("set.neverBacked")) + '</div>' +
        '<div class="sep"></div>' +
        '<div class="field"><label>' + esc(t("set.importMode")) + '</label>' +
        '<select id="importMode">' +
        '<option value="replace">' + esc(t("set.importReplace")) + '</option>' +
        '<option value="merge">' + esc(t("set.importMerge")) + '</option>' +
        '</select></div>' +
        '<div class="warn-box">' + esc(t("set.importWarn")) + '</div>') +

      card(t("set.telegram"),
        '<div class="info-box" style="margin-bottom:12px">' +
          '<strong>' + esc(t("set.tgGuide")) + '</strong><br>' +
          esc(t("set.tgStep1")) + '<br>' + esc(t("set.tgStep2")) + '<br>' + esc(t("set.tgStep3")) + '<br>' + esc(t("set.tgStep4")) +
          '<div style="margin-top:6px"><a href="https://t.me/BotFather" target="_blank" rel="noopener">@BotFather ↗</a></div>' +
        '</div>' +
        field(t("set.token"), '<input type="password" id="sTgToken" value="' + UI.attr(tg.token || "") + '" placeholder="123456789:AA..." autocomplete="off">') +
        field(t("set.chatId"), '<div class="row" style="flex-wrap:nowrap"><input type="text" id="sTgChat" value="' + UI.attr(tg.chatId || "") + '" placeholder="-100..." style="flex:1;min-width:0;width:auto"><button class="btn btn-sm" type="button" data-action="tg-detect">' + esc(t("set.detectChat")) + '</button></div>') +
        '<label class="check" style="margin-bottom:8px"><input type="checkbox" id="sTgAutoSave"' + (tg.autoSave ? " checked" : "") + '> ' + esc(t("set.autoSave")) + '</label>' +
        '<label class="check" style="margin-bottom:8px"><input type="checkbox" id="sTgAlerts"' + (tg.alerts ? " checked" : "") + '> ' + esc(t("set.alerts")) + '</label>' +
        '<label class="check" style="margin-bottom:8px"><input type="checkbox" id="sTgAuto"' + (tg.autoBackup ? " checked" : "") + '> ' + esc(t("set.autoBackup")) + '</label>' +
        '<div class="sep"></div>' +
        tgStatusHTML(s) +
        '<div class="tiny muted" style="margin-top:8px">' + esc(t("set.fullBackupHint")) + '</div>' +
        '<div class="sep"></div>' +
        field(t("set.tgRestoreMode"), '<select id="tgRestoreMode">' +
          '<option value="replace">' + esc(t("set.importReplace")) + '</option>' +
          '<option value="merge">' + esc(t("set.importMerge")) + '</option>' +
          '</select>', t("set.tgRestoreHint")) +
        '<div class="row">' +
          '<button class="btn btn-sm" type="button" data-action="tg-restore" data-source="auto">☁️ ' + esc(t("set.tgRestore")) + '</button>' +
          '<button class="btn btn-sm" type="button" data-action="tg-restore" data-source="updates">📨 ' + esc(t("set.tgRestoreFwd")) + '</button>' +
        '</div>' +
        '<div class="warn-box" style="margin-top:10px">' + esc(t("set.tokenWarn")) + '</div>',
        {
          foot: '<div class="row">' +
            '<button class="btn btn-primary" data-action="tg-save">' + esc(t("c.save")) + '</button>' +
            '<button class="btn" data-action="tg-test">' + esc(t("set.test")) + '</button>' +
            '<button class="btn" data-action="tg-backup">☁️ ' + esc(t("set.sendBackup")) + '</button>' +
            '<button class="btn" data-action="tg-full-backup" title="' + UI.attr(t("set.fullBackupHint")) + '">📦 ' + esc(t("set.fullBackup")) + '</button>' +
            '</div>'
        }) +

      card(t("set.lookup"),
        field(t("set.lookupProxy"), '<input type="url" id="sLookupProxy" value="' + UI.attr(s.lookupProxy || "") + '" placeholder="https://your-worker.workers.dev/?url={url}">', t("set.lookupProxyHint")) +
        '<div class="info-box">' + esc(t("set.lookupKb")) + '</div>',
        { foot: '<button class="btn btn-primary" data-action="settings-save">' + esc(t("c.save")) + '</button>' }) +

      card(t("set.reset"),
        '<div class="danger-box">' + esc(t("set.resetWarn")) + '</div>' +
        '<div class="field" style="margin-top:10px"><label>' + esc(t("set.resetConfirm")) + '</label>' +
        '<input type="text" id="resetWord" placeholder="DELETE"></div>',
        {
          foot: '<button class="btn btn-danger" data-action="data-reset">' + esc(t("set.reset")) + '</button>'
        }) +

      card(t("set.about"),
        '<div class="kv">' +
        '<dt>' + esc(t("app.name")) + '</dt><dd>v1.0</dd>' +
        '<dt>Schema</dt><dd class="mono">1</dd>' +
        '<dt>' + esc(t("set.storage")) + '</dt><dd>' + esc(Store.storageSizeKB()) + ' KB</dd>' +
        '</div>' +
        '<div class="tiny muted" style="margin-top:8px">Local-first · localStorage + IndexedDB · Cloudflare/GitHub Pages ready · Telegram Cloud Storage optional</div>') +

      '</div>';
  }

  /* ================= PRINT DOCUMENTS ================= */
  function printJobCard(id) {
    const j = Store.job(id);
    if (!j) return;
    const s = Store.settings();
    const acc = Object.keys(j.accessories || {}).filter(k => j.accessories[k]);
    const tt = Store.totals(j);
    const html =
      '<div class="print-sheet">' +
      UI.printHeader(t("print.jobCard"),
        '<div class="mono" style="font-weight:800;font-size:13px">' + esc(j.id) + '</div>' +
        '<div>' + esc(fmtDate(j.createdAt)) + '</div>') +
      '<div class="p-grid">' +
      '<div class="p-box"><div class="h">' + esc(t("print.customer")) + '</div>' +
      '<div class="v">' + esc(j.customer.name) + '</div>' +
      '<div>' + esc(UI.prettyPhone(j.customer.phone)) + '</div>' +
      (j.customer.address ? '<div class="p-shop-sub">' + esc(j.customer.address) + '</div>' : '') + '</div>' +
      '<div class="p-box"><div class="h">' + esc(t("print.device")) + '</div>' +
      '<div class="v">' + esc(UI.deviceLabel(j)) + '</div>' +
      '<div>' + (j.device.serial ? 'S/N: ' + esc(j.device.serial) : '') + '</div>' +
      '<div class="p-shop-sub">' + esc(j.device.type || "") + '</div></div>' +
      '</div>' +
      '<div class="p-box"><div class="h">' + esc(t("print.fault")) + '</div><div>' + esc(j.fault || "—") + '</div></div>' +
      (j.condition ? '<div class="p-box" style="margin-top:6px"><div class="h">' + esc(t("print.condition")) + '</div><div>' + esc(j.condition) + '</div></div>' : '') +
      '<div class="p-box" style="margin-top:6px"><div class="h">' + esc(t("print.accessories")) + '</div>' +
      '<div>' + (acc.length ? acc.map(a => esc(t("acc." + a) || a)).join(", ") : "—") + '</div></div>' +
      '<table class="p-table"><tbody>' +
      '<tr><td>' + esc(t("print.advance")) + '</td><td class="num" style="text-align:right">' + esc(money(tt.advance + tt.checkFee)) + '</td></tr>' +
      '<tr><td>' + esc(t("print.balance")) + '</td><td class="num" style="text-align:right">' + esc(money(tt.balance)) + '</td></tr>' +
      '</tbody></table>' +
      '<div class="p-note">' + esc(t("print.warrantyUntil")) + ': ' + esc(t("job.deliverWarranty")) +
      ' (' + esc(String((j.warranty && j.warranty.days) || 0)) + ' ' + esc(t("c.days")) + ')</div>' +
      '<div class="p-terms">' + esc(t("print.terms")) + '</div>' +
      '<div class="p-sign"><div>' + esc(t("print.customerSign")) + '</div><div>' + esc(t("print.received")) + '</div></div>' +
      '<div class="p-watermark">' + esc(s.shopName) + ' · ' + esc(s.shopPhone || "") + '</div>' +
      '</div>';
    UI.printHTML(html);
  }

  function printInvoice(id, mode) {
    const j = Store.job(id);
    if (!j) return;
    const s = Store.settings();
    const tt = Store.totals(j);
    const covered = tt.covered;
    const title = mode === "warranty" ? t("print.warrantyReceipt") : (mode === "receipt" ? t("print.receipt") : t("print.invoice"));
    const invNo = (j.invoice && j.invoice.no) || "—";
    const dateStr = j.invoice ? fmtDate(j.invoice.issuedAt) : fmtDate(new Date().toISOString());

    let rows = "";
    if (tt.labor) rows += '<tr><td>' + esc(t("print.labor")) + '</td><td class="num" style="text-align:right">1</td><td class="num" style="text-align:right">' + esc(money(tt.labor)) + '</td><td class="num" style="text-align:right">' + esc(money(tt.labor)) + '</td></tr>';
    (j.parts || []).forEach(p => {
      if (p.billable === false) return;
      rows += '<tr><td>' + esc(p.name) + '</td><td class="num" style="text-align:right">' + esc(p.qty) + '</td>' +
        '<td class="num" style="text-align:right">' + esc(money(p.price)) + '</td>' +
        '<td class="num" style="text-align:right">' + esc(money(p.qty * p.price)) + '</td></tr>';
    });
    if (tt.checkFee) rows += '<tr><td>' + esc(t("intake.checkFee")) + '</td><td class="num" style="text-align:right">1</td><td class="num" style="text-align:right">' + esc(money(tt.checkFee)) + '</td><td class="num" style="text-align:right">' + esc(money(tt.checkFee)) + '</td></tr>';
    if (!rows) rows = '<tr><td colspan="4">' + esc(t("print.settledNote")) + '</td></tr>';

    const payments = (j.payments || []).map(p =>
      '<tr><td>' + esc(fmtDate(p.at)) + '</td><td>' + esc(t("pay." + p.method)) + '</td><td class="num" style="text-align:right">' + esc(money(p.amount)) + '</td></tr>').join("");

    const html =
      '<div class="print-sheet">' +
      UI.printHeader(title,
        '<div class="mono" style="font-weight:800;font-size:13px">' + esc(mode === "warranty" ? j.id : invNo) + '</div>' +
        '<div>' + esc(dateStr) + '</div>' +
        '<div>' + esc(t("print.job")) + ': ' + esc(j.id) + '</div>') +
      '<div class="p-grid">' +
      '<div class="p-box"><div class="h">' + esc(t("print.customer")) + '</div>' +
      '<div class="v">' + esc(j.customer.name) + '</div><div>' + esc(UI.prettyPhone(j.customer.phone)) + '</div></div>' +
      '<div class="p-box"><div class="h">' + esc(t("print.device")) + '</div>' +
      '<div class="v">' + esc(UI.deviceLabel(j)) + '</div>' +
      '<div>' + (j.device.serial ? 'S/N: ' + esc(j.device.serial) : '') + '</div></div>' +
      '</div>' +
      (covered ? '<div class="p-watermark" style="border:2px solid #000;padding:6px;margin:8px 0">' + esc(t("print.settled")) + '</div>' : '') +
      '<table class="p-table"><thead><tr><th>' + esc(t("print.desc")) + '</th><th style="text-align:right">' + esc(t("print.qty")) + '</th>' +
      '<th style="text-align:right">' + esc(t("print.unit")) + '</th><th style="text-align:right">' + esc(t("print.amt")) + '</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table>' +
      '<table class="p-table" style="width:60%;margin-left:auto"><tbody>' +
      '<tr><td>' + esc(t("c.subtotal")) + '</td><td style="text-align:right">' + esc(money(tt.subtotal)) + '</td></tr>' +
      (tt.discount ? '<tr><td>' + esc(t("print.discount")) + '</td><td style="text-align:right">−' + esc(money(tt.discount)) + '</td></tr>' : '') +
      '<tr><td style="font-weight:800">' + esc(t("print.total")) + '</td><td style="text-align:right;font-weight:800">' + esc(money(tt.total)) + '</td></tr>' +
      '<tr><td>' + esc(t("print.paid")) + '</td><td style="text-align:right">' + esc(money(tt.paid)) + '</td></tr>' +
      '<tr><td style="font-weight:800">' + esc(t("print.due")) + '</td><td style="text-align:right;font-weight:800">' + esc(money(tt.balance)) + '</td></tr>' +
      '</tbody></table>' +
      (payments ? '<div class="p-box" style="margin-top:6px"><div class="h">' + esc(t("job.payments")) + '</div>' +
        '<table class="p-table" style="margin:0"><tbody>' + payments + '</tbody></table></div>' : '') +
      '<div class="p-note">' + esc(t("print.method")) + ': ' +
      esc(((j.payments && j.payments.length) ? t("pay." + j.payments[j.payments.length - 1].method) : (covered ? t("pay.Warranty") : "—"))) +
      ' · ' + esc(t("print.warrantyUntil")) + ': ' + esc(j.warranty && j.warranty.expiry ? fmtDate(j.warranty.expiry) : "—") + '</div>' +
      (covered ? '<div class="p-terms">' + esc(t("print.settledNote")) + '</div>' : '<div class="p-terms">' + esc(t("print.terms")) + '</div>') +
      '<div class="p-sign"><div>' + esc(t("print.customerSign")) + '</div><div>' + esc(t("print.shopSign")) + '</div></div>' +
      '<div class="p-watermark">' + esc(s.shopName) + ' · ' + esc(s.shopPhone || "") + ' · ' + esc(s.address || "") + '</div>' +
      '</div>';
    UI.printHTML(html);
  }

  return {
    dashboard, jobListHTML, filteredJobs, intake, jobDetail,
    customers, custListHTML, customerFormHTML,
    warranty, wResultsHTML, claimsHTML, invoices, messages, settings, tgStatusHTML,
    authHTML, accountModalHTML, usersCardHTML, userRowHTML, userFormHTML, userResetPwHTML,
    printJobCard, printInvoice, statusBadge, warrantyBadge
  };
})();
