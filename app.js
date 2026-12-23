"use strict";

const STORAGE_KEY = "card_router_merged_v4";
const TAXONOMY = {
  fuel: ["Petrol"],
  telecom: ["Jio Mobile (1st)", "Vodafone (1st)", "Jio Fiber (6th)", "Airtel (6th)"],
  utilities: ["MGL (9th)", "Tata Power (13th)"],
  living: ["Grocery", "Medicines", "Shopping & Dining"],
  subscriptions: ["Netflix (8th)", "Microsoft Office", "Prime (Dec 28)", "YouTube (Sep 6)", "ET (Feb 2031)", "Mint Light"],
  insurance: ["TATA AIA Life", "PPMJY", "Aditya Birla", "Niva Bupa Health"],
  i20: ["i20 Insurance", "i20 Maintenance"]
};
const CATEGORY_LABELS = {
  fuel: "Fuel", telecom: "Telecom", utilities: "Utilities", living: "Monthly spends",
  subscriptions: "Subscriptions", insurance: "Insurance", i20: "i20"
};
const DEFAULT_STATE = {
  target: 67000,
  cards: [
    { id: "icici", name: "ICICI Adani One Platinum", cycle: 11, annualSpend: 180000, annualWaiver: 300000, feeGST: 885, qSpend: 35000, qTarget: 75000, utilSpend: 1382, utilCap: 50000, renewalDate: "2027-06-15" },
    { id: "indusind", name: "IndusInd Tiger", cycle: 12, annualSpend: 125000, annualWaiver: 300000, feeGST: 0, qSpend: 28000, qTarget: 0, utilSpend: 2000, utilCap: 25000, renewalDate: "2027-08-10" },
    { id: "hdfc", name: "HDFC Regalia Gold", cycle: 17, annualSpend: 265000, annualWaiver: 400000, feeGST: 2950, qSpend: 42000, qTarget: 60000, utilSpend: 2000, utilCap: 50000, renewalDate: "2027-04-20" }
  ],
  capped: {
    fuel: { label: "Fuel · Petrol", spend: 3000, cap: 9000 },
    grocery: { label: "Monthly spends · Grocery", spend: 15000, cap: 15000 },
    meds: { label: "Monthly spends · Medicines", spend: 2000, cap: 10000 },
    living: { label: "Monthly spends · Shopping & Dining", spend: 6500, cap: 10000 }
  },
  telecom: [
    { name: "Jio Mobile (1st)", amt: 350, alert: "EOM" },
    { name: "Vodafone (1st)", amt: 532, alert: "EOM" },
    { name: "Jio Fiber (6th)", amt: 1200, alert: "4th" },
    { name: "Airtel (6th)", amt: 300, alert: "4th" }
  ],
  utilities: [
    { name: "MGL (9th)", amt: 0, alert: "7th" },
    { name: "Tata Power (13th)", amt: 3000, alert: "11th" }
  ],
  subs: [
    { name: "Netflix (8th)", mo: 199, alert: "6th" },
    { name: "Microsoft Office", mo: 689, alert: "D-2" },
    { name: "Prime (Dec 28)", mo: 125, alert: "Dec 26" },
    { name: "YouTube (Sep 6)", mo: 124, alert: "Sep 4" },
    { name: "ET (Feb 2031)", mo: 125, alert: "2031" },
    { name: "Mint Light", mo: 125, alert: "Annual" }
  ],
  extra: {
    insurance: [
      { name: "TATA AIA Life", amt: 0 }, { name: "PPMJY", amt: 0 },
      { name: "Aditya Birla", amt: 0 }, { name: "Niva Bupa Health", amt: 0 }
    ],
    i20: [{ name: "i20 Insurance", amt: 0 }, { name: "i20 Maintenance", amt: 0 }]
  },
  doneAlerts: {}
};

const cloneDefault = () => JSON.parse(JSON.stringify(DEFAULT_STATE));
const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[char]);
const number = value => Number.isFinite(Number(value)) ? Number(value) : 0;
const formatMoney = value => "₹" + Math.round(number(value)).toLocaleString("en-IN");
const floatDays = (cycle, day) => (cycle >= day ? cycle - day : 30 - day + cycle) + 20;

function normalizeState(incoming) {
  if (!incoming || typeof incoming !== "object" || !Array.isArray(incoming.cards) || !incoming.capped) {
    throw new Error("This file is not a valid Card Router backup.");
  }
  const base = cloneDefault();
  const cards = base.cards.map(card => {
    const saved = incoming.cards.find(item => item && item.id === card.id) || {};
    return { ...card, ...saved, id: card.id, name: card.name };
  });
  const capped = Object.fromEntries(Object.entries(base.capped).map(([key, value]) => [
    key, { ...value, ...(incoming.capped[key] || {}) }
  ]));
  const mergeRows = (key, valueKey) => base[key].map(row => {
    const saved = Array.isArray(incoming[key]) && incoming[key].find(item => item && item.name === row.name);
    return saved ? { ...row, ...saved, name: row.name, [valueKey]: number(saved[valueKey]) } : row;
  });
  const extraGroup = key => base.extra[key].map(row => {
    const saved = Array.isArray(incoming.extra?.[key]) && incoming.extra[key].find(item => item && item.name === row.name);
    return saved ? { ...row, ...saved, name: row.name, amt: number(saved.amt) } : row;
  });
  return {
    ...base,
    target: Math.max(0, number(incoming.target ?? base.target)),
    cards: cards.map(card => Object.fromEntries(Object.entries(card).map(([key, value]) =>
      ["annualSpend", "qSpend", "qTarget", "utilSpend", "annualWaiver", "utilCap"].includes(key)
        ? [key, Math.max(0, number(value))] : [key, value]
    ))),
    capped: Object.fromEntries(Object.entries(capped).map(([key, item]) => [
      key, { ...item, spend: Math.max(0, number(item.spend)), cap: Math.max(0, number(item.cap)) }
    ])),
    telecom: mergeRows("telecom", "amt"),
    utilities: mergeRows("utilities", "amt"),
    subs: mergeRows("subs", "mo"),
    extra: { insurance: extraGroup("insurance"), i20: extraGroup("i20") },
    doneAlerts: incoming.doneAlerts && typeof incoming.doneAlerts === "object" ? incoming.doneAlerts : {}
  };
}

function readState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  return raw ? normalizeState(JSON.parse(raw)) : cloneDefault();
}

let state;
try {
  state = readState();
} catch (error) {
  state = cloneDefault();
  setTimeout(() => setBackupStatus(`Saved data could not be read: ${error.message}`, true), 0);
}

function setBackupStatus(message, isError = false) {
  const status = document.getElementById("backup-status");
  if (!status) return;
  status.textContent = message;
  status.style.color = isError ? "#fb7185" : "";
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (error) {
    setBackupStatus(`Could not save on this device: ${error.message}`, true);
    return false;
  }
}

function dateMinusTwo(isoDate) {
  if (!isoDate) return "Set date";
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day - 2));
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
}

function fillSelect(select, options, currentValue) {
  select.innerHTML = options.map(({ value, label }) =>
    `<option value="${escapeHTML(value)}">${escapeHTML(label)}</option>`
  ).join("");
  if (options.some(option => option.value === currentValue)) select.value = currentValue;
}

function syncEditorInputs() {
  const card = state.cards.find(item => item.id === document.getElementById("edit-card").value) || state.cards[0];
  if (!card) return;
  document.getElementById("edit-qspend").value = card.qSpend;
  document.getElementById("edit-qtarget").value = card.qTarget;
  document.getElementById("edit-renewal").value = card.renewalDate || "";
}

function initSelectors() {
  const categories = Object.entries(CATEGORY_LABELS).map(([value, label]) => ({ value, label }));
  fillSelect(document.getElementById("adv-cat"), categories);
  fillSelect(document.getElementById("log-cat"), categories);
  const cardOptions = state.cards.map(card => ({
    value: card.id, label: `${card.name} (${card.cycle}th)`
  }));
  fillSelect(document.getElementById("log-card"), cardOptions);
  fillSelect(document.getElementById("edit-card"), cardOptions);
  const updateSubcategories = (categoryId, subcategoryId) => {
    const category = document.getElementById(categoryId).value;
    fillSelect(document.getElementById(subcategoryId), (TAXONOMY[category] || []).map(name => ({ value: name, label: name })));
  };
  document.getElementById("adv-cat").onchange = () => {
    updateSubcategories("adv-cat", "adv-sub");
    renderAdvisor();
  };
  document.getElementById("log-cat").onchange = () => updateSubcategories("log-cat", "log-sub");
  document.getElementById("edit-card").onchange = syncEditorInputs;
  updateSubcategories("adv-cat", "adv-sub");
  updateSubcategories("log-cat", "log-sub");
  syncEditorInputs();
}

function renderAdvisor() {
  const category = document.getElementById("adv-cat").value;
  const fee = Math.max(0, number(document.getElementById("adv-fee").value));
  const day = Math.min(31, Math.max(1, number(document.getElementById("adv-day").value) || 23));
  const cards = state.cards;
  const hdfc = cards.find(card => card.id === "hdfc") || cards[0];
  let winner = hdfc;
  let reason;
  const quarterEnd = [3, 6, 9, 12].includes(new Date().getMonth() + 1) && day >= 21;
  if (category === "fuel") {
    winner = cards.find(card => card.id === "icici") || cards[0];
    reason = "Primary fuel waiver specialist (₹400–₹4,000 band; ₹9,000 monthly cap).";
  } else if (quarterEnd && hdfc?.qTarget > 0 && hdfc.qSpend < hdfc.qTarget && ["living", "i20"].includes(category)) {
    winner = hdfc;
    reason = `Quarter-end override: ${formatMoney(hdfc.qTarget - hdfc.qSpend)} left toward ${formatMoney(hdfc.qTarget)} lounge gate.`;
  } else {
    winner = [...cards].sort((a, b) => floatDays(b.cycle, day) - floatDays(a.cycle, day))[0];
    reason = `Highest billing float (~${floatDays(winner.cycle, day)} days) on day ${day}.`;
  }
  document.getElementById("adv-winner").textContent = winner?.name || "No cards configured";
  document.getElementById("adv-why").textContent = reason || "";
  const guard = document.getElementById("adv-guard");
  guard.className = "pill" + (fee > 0 && ["telecom", "utilities", "insurance"].includes(category) ? " warn" : "");
  guard.textContent = fee > 0
    ? `${["telecom", "utilities", "insurance"].includes(category) ? "Fee + 18% GST" : "Portal fee incl. GST"}: ${formatMoney(fee * 1.18)}`
    : "Zero portal fee on check";

  document.getElementById("adv-cards").innerHTML = cards.map(card => {
    const waiver = Math.max(1, card.annualWaiver);
    const progress = Math.min(100, Math.round(card.annualSpend / waiver * 100));
    const remaining = Math.max(0, card.annualWaiver - card.annualSpend);
    const quarterly = card.qTarget > 0
      ? `Lounge gate: ${formatMoney(card.qSpend)} / ${formatMoney(card.qTarget)} (${Math.min(100, Math.round(card.qSpend / card.qTarget * 100))}%)`
      : `Lounge gate: no spend target (${formatMoney(card.qSpend)} logged)`;
    return `<article class="card">
      <div class="row"><strong>${escapeHTML(card.name)}</strong><span class="muted">Cycle ${card.cycle}th · ~${floatDays(card.cycle, day)}d float</span></div>
      <p class="muted">${formatMoney(card.annualSpend)} annual spend · ${formatMoney(remaining)} to waiver (${progress}%)</p>
      <div class="bar"><i style="width:${progress}%"></i></div>
      <p class="muted">${quarterly} · Renewal: ${escapeHTML(card.renewalDate || "TBD")} (D-2: ${dateMinusTwo(card.renewalDate)})</p>
    </article>`;
  }).join("");
}

function renderTracker() {
  const cappedTotal = Object.values(state.capped).reduce((sum, item) => sum + number(item.spend), 0);
  const utilityTotal = [...state.telecom, ...state.utilities].reduce((sum, item) => sum + number(item.amt), 0);
  const subscriptionTotal = state.subs.reduce((sum, item) => sum + number(item.mo), 0);
  const extraTotal = [...state.extra.insurance, ...state.extra.i20].reduce((sum, item) => sum + number(item.amt), 0);
  const total = cappedTotal + utilityTotal + subscriptionTotal + extraTotal;
  document.getElementById("trk-total-label").textContent = `${formatMoney(total)} / ${formatMoney(state.target)}`;
  document.getElementById("trk-target").value = state.target;
  document.getElementById("trk-target-bar").style.width = `${Math.min(100, total / Math.max(1, state.target) * 100)}%`;
  document.getElementById("trk-capped").innerHTML = Object.values(state.capped).map(item => {
    const ratio = item.spend / Math.max(1, item.cap);
    const className = ratio >= 1 ? "bad" : ratio >= .8 ? "warn" : "";
    return `<article class="card">
      <div class="row"><strong>${escapeHTML(item.label)}</strong><span class="muted">${formatMoney(item.spend)} / ${formatMoney(item.cap)}</span></div>
      <div class="bar ${className}"><i style="width:${Math.min(100, ratio * 100)}%"></i></div>
    </article>`;
  }).join("");
  const rowMarkup = (item, amount, suffix = "") =>
    `<div class="sub-row"><span>${escapeHTML(item.name)}</span><span class="muted">${formatMoney(amount)}${suffix}</span></div>`;
  document.getElementById("trk-util").innerHTML = [...state.telecom, ...state.utilities]
    .map(item => rowMarkup(item, item.amt, ` · D-2 ${escapeHTML(item.alert)}`)).join("");
  document.getElementById("trk-subs").innerHTML = state.subs
    .map(item => rowMarkup(item, item.mo, `/mo · D-2 ${escapeHTML(item.alert)}`)).join("");
  document.getElementById("trk-extra").innerHTML = [
    ...state.extra.insurance.map(item => ({ ...item, group: "Insurance" })),
    ...state.extra.i20.map(item => ({ ...item, group: "i20" }))
  ].map(item => `<div class="sub-row"><span>${item.group} · ${escapeHTML(item.name)}</span><span class="muted">${formatMoney(item.amt)}</span></div>`).join("");
}

function renderAlerts() {
  const items = [
    ["eom_jio_vi", "EOM", "Jio Mobile & Vodafone D-2"],
    ["d4_jio_air", "4th", "Jio Fiber & Airtel D-2"],
    ["d6_nf", "6th", "Netflix D-2"],
    ["d7_mgl", "7th", "MGL Gas D-2"],
    ["d9_icici", "9th", "ICICI Adani One Platinum cycle D-2"],
    ["d10_tiger", "10th", "IndusInd Tiger cycle D-2"],
    ["d11_tp", "11th", "Tata Power due 13th D-2"],
    ["d15_hdfc", "15th", "HDFC Regalia Gold cycle D-2"],
    ["dec26_prime", "Dec 26", "Amazon Prime due Dec 28 D-2"]
  ];
  state.cards.forEach(card => {
    if (card.renewalDate) items.push([`ren_${card.id}`, dateMinusTwo(card.renewalDate), `${card.name} renewal (${card.renewalDate}) D-2`]);
  });
  Object.entries(state.capped).forEach(([key, item]) => {
    const ratio = item.spend / Math.max(1, item.cap);
    if (ratio >= .8) items.push([`cap_${key}`, ratio >= 1 ? "CAP HIT" : "80% CAP", `${item.label}: ${formatMoney(item.spend)} / ${formatMoney(item.cap)}`]);
  });
  document.getElementById("alerts-list").innerHTML = items.map(([id, tag, label]) => {
    const checked = Boolean(state.doneAlerts[id]);
    const tagClass = tag.includes("CAP") ? " warn" : "";
    return `<div class="alert-item">
      <label class="${checked ? "done" : ""}"><span class="pill${tagClass}">${escapeHTML(tag)}</span>${escapeHTML(label)}</label>
      <input type="checkbox" data-aid="${escapeHTML(id)}" aria-label="Acknowledge ${escapeHTML(label)}" ${checked ? "checked" : ""} />
    </div>`;
  }).join("");
  document.querySelectorAll("#alerts-list input[type=checkbox]").forEach(checkbox => {
    checkbox.onchange = () => {
      state.doneAlerts[checkbox.dataset.aid] = checkbox.checked;
      saveState();
      renderAlerts();
    };
  });
}

function renderAll() {
  initSelectors();
  renderAdvisor();
  renderTracker();
  renderAlerts();
}

function downloadFile(filename, content, mimeType) {
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvCell(value) {
  const text = value == null ? "" : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function exportCSV() {
  const rows = [["record_type", "category", "subcategory", "cycle_or_alert", "amount_inr", "cap_or_target_inr", "annual_spend_inr", "annual_waiver_inr", "quarterly_spend_inr", "quarterly_target_inr", "renewal_date"]];
  state.cards.forEach(card => rows.push(["card", "cards", card.name, `${card.cycle}th`, card.utilSpend, card.utilCap, card.annualSpend, card.annualWaiver, card.qSpend, card.qTarget, card.renewalDate || ""]));
  Object.values(state.capped).forEach(item => rows.push(["capped", "capped", item.label, "80/100_cap", item.spend, item.cap, "", "", "", "", ""]));
  state.telecom.forEach(item => rows.push(["uncapped", "telecom", item.name, item.alert, item.amt, "", "", "", "", "", ""]));
  state.utilities.forEach(item => rows.push(["uncapped", "utilities", item.name, item.alert, item.amt, "", "", "", "", "", ""]));
  state.subs.forEach(item => rows.push(["uncapped", "subscriptions", item.name, item.alert, item.mo, "", "", "", "", "", ""]));
  state.extra.insurance.forEach(item => rows.push(["uncapped", "insurance", item.name, "", item.amt, "", "", "", "", "", ""]));
  state.extra.i20.forEach(item => rows.push(["uncapped", "i20", item.name, "", item.amt, "", "", "", "", "", ""]));
  downloadFile("card-router-expenses.csv", "\uFEFF" + rows.map(row => row.map(csvCell).join(",")).join("\n"), "text/csv;charset=utf-8");
  setBackupStatus("Exported card-router-expenses.csv.");
}

function setTab(tab) {
  ["advisor", "tracker", "alerts"].forEach(name => {
    document.getElementById(`tab-${name}`).classList.toggle("hidden", name !== tab);
  });
  const activeButton = { advisor: "t-adv", tracker: "t-trk", alerts: "t-alt" }[tab];
  ["t-adv", "t-trk", "t-alt"].forEach(id => {
    const button = document.getElementById(id);
    const active = id === activeButton;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  window.scrollTo({ top: 0, behavior: "instant" });
}

document.getElementById("btn-log").onclick = () => {
  const amount = number(document.getElementById("log-amt").value);
  const fee = number(document.getElementById("log-fee").value);
  const card = state.cards.find(item => item.id === document.getElementById("log-card").value);
  const category = document.getElementById("log-cat").value;
  const subcategory = document.getElementById("log-sub").value;
  if (!Number.isFinite(amount) || amount <= 0 || fee < 0 || !card) {
    setBackupStatus("Enter a valid amount and select a card.", true);
    return;
  }
  card.annualSpend += amount;
  const trackedAmount = amount + fee;
  if (category === "fuel") state.capped.fuel.spend += trackedAmount;
  else if (category === "living") {
    const key = subcategory === "Grocery" ? "grocery" : subcategory === "Medicines" ? "meds" : "living";
    state.capped[key].spend += trackedAmount;
    card.qSpend += amount;
  } else if (category === "telecom" || category === "utilities") {
    const row = state[category].find(item => item.name === subcategory);
    if (!row) return setBackupStatus("Choose a valid subcategory.", true);
    row.amt += trackedAmount;
    card.utilSpend += amount;
  } else if (category === "subscriptions") {
    const row = state.subs.find(item => item.name === subcategory);
    if (!row) return setBackupStatus("Choose a valid subcategory.", true);
    row.mo += trackedAmount;
  } else if (category === "insurance" || category === "i20") {
    const row = state.extra[category].find(item => item.name === subcategory);
    if (!row) return setBackupStatus("Choose a valid subcategory.", true);
    row.amt += trackedAmount;
    if (category === "i20") card.qSpend += amount;
  }
  document.getElementById("log-amt").value = "";
  const saved = saveState();
  renderAdvisor();
  renderTracker();
  renderAlerts();
  syncEditorInputs();
  if (saved) setBackupStatus("Expense recorded.");
};

document.getElementById("btn-save-card").onclick = () => {
  const card = state.cards.find(item => item.id === document.getElementById("edit-card").value);
  if (!card) return;
  card.qSpend = Math.max(0, number(document.getElementById("edit-qspend").value));
  card.qTarget = Math.max(0, number(document.getElementById("edit-qtarget").value));
  const renewal = document.getElementById("edit-renewal").value;
  if (renewal) card.renewalDate = renewal;
  const saved = saveState();
  renderAdvisor();
  renderAlerts();
  if (saved) setBackupStatus("Card settings saved.");
};

document.getElementById("trk-target").oninput = event => {
  state.target = Math.max(0, number(event.target.value));
  saveState();
  renderTracker();
};
["adv-fee", "adv-day"].forEach(id => document.getElementById(id).oninput = renderAdvisor);
document.getElementById("btn-export").onclick = () => {
  downloadFile("card-router-backup.json", JSON.stringify({ schemaVersion: 4, exportedAt: new Date().toISOString(), state }, null, 2), "application/json");
  setBackupStatus("Exported card-router-backup.json.");
};
document.getElementById("btn-export-csv").onclick = exportCSV;
const fileInput = document.getElementById("file-import");
document.getElementById("btn-import").onclick = () => fileInput.click();
fileInput.onchange = async () => {
  const file = fileInput.files?.[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    state = normalizeState(parsed?.state && typeof parsed.state === "object" ? parsed.state : parsed);
    const saved = saveState();
    renderAll();
    if (saved) setBackupStatus(`Imported ${file.name}.`);
  } catch (error) {
    setBackupStatus(`Import failed: ${error.message}`, true);
  } finally {
    fileInput.value = "";
  }
};
document.getElementById("btn-reset").onclick = () => {
  if (!window.confirm("Reset all local data to the original demo values?")) return;
  state = cloneDefault();
  const saved = saveState();
  renderAll();
  if (saved) setBackupStatus("Reset to defaults.");
};

document.getElementById("t-adv").onclick = () => setTab("advisor");
document.getElementById("t-trk").onclick = () => setTab("tracker");
document.getElementById("t-alt").onclick = () => setTab("alerts");
renderAll();
