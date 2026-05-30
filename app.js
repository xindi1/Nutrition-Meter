const STORAGE_KEY = "nutrition-meter-entries-v1";
const THEME_KEY = "nutrition-meter-theme-v1";
const EXPORT_KEY = "nutrition-meter-last-export-v1";
const APP_VERSION = "1.0.0";

const qualityLabels = {
  1: "Low",
  2: "Mixed",
  3: "Adequate",
  4: "Strong",
  5: "Excellent"
};

const mealTypes = new Set(["Breakfast", "Lunch", "Dinner"]);

const presets = [
  { item: "Breakfast", type: "Breakfast", quality: 3, quantity: "", unit: "event", label: "Breakfast", sub: "meal · adequate" },
  { item: "Lunch", type: "Lunch", quality: 3, quantity: "", unit: "event", label: "Lunch", sub: "meal · adequate" },
  { item: "Dinner", type: "Dinner", quality: 3, quantity: "", unit: "event", label: "Dinner", sub: "meal · adequate" },
  { item: "Snack", type: "Snack", quality: 3, quantity: "", unit: "event", label: "Snack", sub: "snack · adequate" },
  { item: "Hydration", type: "Hydration", quality: 4, quantity: 1, unit: "event", label: "Hydration", sub: "water/fluid" },
  { item: "Supplements", type: "Supplements", quality: 4, quantity: 1, unit: "event", label: "Supplements", sub: "daily stack" },
  { item: "Coffee", type: "Other", quality: 3, quantity: 1, unit: "event", label: "Coffee", sub: "drink" },
  { item: "Alcohol", type: "Alcohol", quality: 1, quantity: 1, unit: "event", label: "Alcohol", sub: "lower quality" }
];

const els = {
  localDateLabel: document.getElementById("localDateLabel"),
  timezoneLabel: document.getElementById("timezoneLabel"),
  batteryValue: document.getElementById("batteryValue"),
  todayCount: document.getElementById("todayCount"),
  todayMeals: document.getElementById("todayMeals"),
  todayHydration: document.getElementById("todayHydration"),
  todaySupplements: document.getElementById("todaySupplements"),
  thresholdStatus: document.getElementById("thresholdStatus"),
  thresholdNote: document.getElementById("thresholdNote"),
  loadBar: document.getElementById("loadBar"),
  form: document.getElementById("entryForm"),
  entryId: document.getElementById("entryId"),
  item: document.getElementById("item"),
  quality: document.getElementById("quality"),
  quantity: document.getElementById("quantity"),
  unit: document.getElementById("unit"),
  date: document.getElementById("date"),
  time: document.getElementById("time"),
  note: document.getElementById("note"),
  resetBtn: document.getElementById("resetBtn"),
  presetGrid: document.getElementById("presetGrid"),
  typeBreakdown: document.getElementById("typeBreakdown"),
  qualityBreakdown: document.getElementById("qualityBreakdown"),
  dateFilter: document.getElementById("dateFilter"),
  entriesList: document.getElementById("entriesList"),
  entryTemplate: document.getElementById("entryTemplate"),
  entryCountLabel: document.getElementById("entryCountLabel"),
  exportBtn: document.getElementById("exportBtn"),
  importFile: document.getElementById("importFile"),
  clearAllBtn: document.getElementById("clearAllBtn"),
  themeToggle: document.getElementById("themeToggle"),
  lastExportLabel: document.getElementById("lastExportLabel")
};

let entries = loadEntries();
let selectedType = "Breakfast";

initialize();

function initialize() {
  applyTheme();
  setDateTimeDefault();
  renderPresets();
  renderLastExport();
  renderAll();

  document.querySelectorAll("[data-type]").forEach((button) => {
    button.addEventListener("click", () => setType(button.dataset.type));
  });

  els.form.addEventListener("submit", handleSubmit);
  els.resetBtn.addEventListener("click", resetForm);
  els.dateFilter.addEventListener("change", renderAll);
  els.exportBtn.addEventListener("click", exportData);
  els.importFile.addEventListener("change", importData);
  els.clearAllBtn.addEventListener("click", clearAll);
  els.themeToggle.addEventListener("click", toggleTheme);

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("service-worker.js").then((registration) => registration.update()).catch(console.error);
    });
  }
}

function loadEntries() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error("Could not load entries", error);
    return [];
  }
}

function saveEntries() { localStorage.setItem(STORAGE_KEY, JSON.stringify(entries)); }
function nowLocalDateKey() { return toLocalDateKey(new Date()); }
function toLocalDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
function toLocalTime(date) {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}
function localDateFromKey(key) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}
function formatDateLabel(key) {
  const date = localDateFromKey(key);
  return new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" }).format(date);
}
function yesterdayKey() {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  return toLocalDateKey(date);
}
function setDateTimeDefault() {
  const now = new Date();
  els.date.value = toLocalDateKey(now);
  els.time.value = toLocalTime(now);
}
function normalizeQuantity(value) {
  if (value === "" || value == null) return "";
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? Math.round(num * 10) / 10 : "";
}
function setType(type) {
  selectedType = type;
  if (!els.item.value || ["Breakfast", "Lunch", "Dinner", "Snack", "Other"].includes(els.item.value)) els.item.value = type;
  document.querySelectorAll("[data-type]").forEach((button) => button.classList.toggle("selected", button.dataset.type === type));
}
function createEntry(overrides = {}) {
  const now = new Date();
  const quality = Number(overrides.quality ?? els.quality.value);
  const dateKey = overrides.dateKey || els.date.value || nowLocalDateKey();
  const time = overrides.time || els.time.value || toLocalTime(now);
  const item = (overrides.item ?? els.item.value).trim() || selectedType || "Nutrition";
  const quantity = normalizeQuantity(overrides.quantity ?? els.quantity.value);
  const unit = overrides.unit || els.unit.value || "event";
  const type = overrides.type || selectedType;

  return {
    id: overrides.id || crypto.randomUUID(),
    dateKey,
    time,
    item,
    type,
    quality,
    qualityLabel: qualityLabels[quality] || "Adequate",
    quantity,
    unit,
    note: (overrides.note ?? els.note.value).trim(),
    score: quality,
    createdAt: overrides.createdAt || now.toISOString(),
    updatedAt: now.toISOString(),
    localTimezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Local"
  };
}
function handleSubmit(event) {
  event.preventDefault();
  const existingId = els.entryId.value || null;
  const entry = createEntry({ id: existingId || undefined, createdAt: existingId ? entries.find(e => e.id === existingId)?.createdAt : undefined });
  if (existingId) {
    entries = entries.map((item) => item.id === existingId ? entry : item);
    showToast("Nutrition updated.");
  } else {
    entries.unshift(entry);
    showToast("Nutrition saved.");
  }
  saveEntries();
  resetForm();
  renderAll();
}
function addPreset(preset) {
  const entry = createEntry(preset);
  entries.unshift(entry);
  saveEntries();
  renderAll();
  showToast(`${preset.label} saved.`);
}
function resetForm() {
  els.form.reset();
  els.entryId.value = "";
  els.item.value = "";
  els.quantity.value = "";
  els.quality.value = "3";
  els.unit.value = "event";
  setType("Breakfast");
  setDateTimeDefault();
}
function getEntriesForFilter() {
  const filter = els.dateFilter.value;
  if (filter === "today") return entries.filter((entry) => entry.dateKey === nowLocalDateKey());
  if (filter === "yesterday") return entries.filter((entry) => entry.dateKey === yesterdayKey());
  return [...entries];
}
function getTodayEntries() { return entries.filter((entry) => entry.dateKey === nowLocalDateKey()); }
function summarize(list) {
  return list.reduce((acc, entry) => {
    acc.count += 1;
    acc.qualitySum += Number(entry.quality || 0);
    if (mealTypes.has(entry.type)) acc.meals += 1;
    if (entry.type === "Hydration" || /water|hydration|gatorade|tea|coffee|milk/i.test(entry.item || "")) acc.hydration += 1;
    if (entry.type === "Supplements" || /supplement|vitamin|omega|coq|methylfolate|magnesium|d3/i.test(entry.item || "")) acc.supplements += 1;
    acc.types.add(entry.type || "Other");
    return acc;
  }, { count: 0, qualitySum: 0, meals: 0, hydration: 0, supplements: 0, types: new Set() });
}
function renderAll() { renderToday(); renderBreakdowns(); renderEntries(); }
function renderToday() {
  const todayKey = nowLocalDateKey();
  const today = getTodayEntries();
  const totals = summarize(today);
  const avgQuality = totals.count ? totals.qualitySum / totals.count : 0;
  const qualityPct = Math.round((avgQuality / 5) * 100);

  els.localDateLabel.textContent = formatDateLabel(todayKey);
  els.timezoneLabel.textContent = `Day boundary uses this device’s local timezone: ${Intl.DateTimeFormat().resolvedOptions().timeZone || "Local"}`;
  els.todayCount.textContent = totals.count;
  els.todayMeals.textContent = totals.meals;
  els.todayHydration.textContent = totals.hydration;
  els.todaySupplements.textContent = totals.supplements;
  els.batteryValue.textContent = `${qualityPct}%`;
  els.loadBar.style.width = `${Math.min(100, Math.round((getNutritionProgress(totals, avgQuality) / 100) * 100))}%`;

  const status = getNutritionStatus(totals, avgQuality);
  els.thresholdStatus.textContent = status.title;
  els.thresholdNote.textContent = status.note;
}
function getNutritionProgress(totals, avgQuality) {
  let score = 0;
  score += Math.min(3, totals.meals) * 18;
  score += Math.min(3, totals.hydration) * 8;
  score += Math.min(1, totals.supplements) * 8;
  score += avgQuality * 6;
  return Math.min(100, score);
}
function getNutritionStatus(totals, avgQuality) {
  if (!totals.count) return { title: "Unlogged", note: "No nutrition logged yet today." };
  if (totals.meals >= 3 && avgQuality >= 4 && totals.hydration >= 2) return { title: "Strong Day", note: "Meals, hydration, and quality are all in a strong band." };
  if (totals.meals >= 2 && avgQuality >= 3.5) return { title: "Good", note: "Nutrition pattern is solid today. Hydration can round it out." };
  if (totals.meals >= 1 && avgQuality >= 3) return { title: "Adequate", note: "Nutrition is present and serviceable today." };
  if (totals.hydration && !totals.meals) return { title: "Hydrated, not fed", note: "Hydration is logged, but meals are still sparse." };
  return { title: "Sparse", note: "A balanced meal or quality snack would improve today’s pattern." };
}
function renderPresets() {
  els.presetGrid.innerHTML = "";
  presets.forEach((preset) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "preset-btn";
    button.innerHTML = `<strong>${escapeHTML(preset.label)}</strong><span>${escapeHTML(preset.sub)}</span>`;
    button.addEventListener("click", () => addPreset(preset));
    els.presetGrid.appendChild(button);
  });
}
function renderBreakdowns() {
  const today = getTodayEntries();
  renderBarList(els.typeBreakdown, groupBy(today, "type"));
  renderBarList(els.qualityBreakdown, groupByQuality(today));
}
function groupBy(list, key) {
  const grouped = new Map();
  list.forEach((entry) => {
    const label = entry[key] || "Unknown";
    const current = grouped.get(label) || { label, count: 0, load: 0 };
    current.count += 1;
    current.load += Number(entry.quality || 1);
    grouped.set(label, current);
  });
  return [...grouped.values()].sort((a, b) => b.count - a.count || b.load - a.load);
}
function groupByQuality(list) {
  const grouped = new Map();
  list.forEach((entry) => {
    const label = `${entry.quality || 0} · ${entry.qualityLabel || qualityLabels[entry.quality] || "Unknown"}`;
    const current = grouped.get(label) || { label, count: 0, load: 0 };
    current.count += 1;
    current.load += Number(entry.quality || 1);
    grouped.set(label, current);
  });
  return [...grouped.values()].sort((a, b) => b.load - a.load);
}
function renderBarList(container, rows) {
  container.innerHTML = "";
  if (!rows.length) { container.innerHTML = `<div class="empty">No entries yet today.</div>`; return; }
  const max = Math.max(...rows.map((row) => row.load), 1);
  rows.slice(0, 8).forEach((row) => {
    const item = document.createElement("div");
    item.className = "bar-row";
    item.innerHTML = `<div class="bar-top"><strong>${escapeHTML(row.label)}</strong><span>${row.count} ${row.count === 1 ? "entry" : "entries"}</span></div><div class="bar-track"><div class="bar-fill" style="width:${Math.max(4, (row.load / max) * 100)}%"></div></div>`;
    container.appendChild(item);
  });
}
function renderEntries() {
  const list = getEntriesForFilter().sort((a, b) => `${b.dateKey || ""}T${b.time || "00:00"}`.localeCompare(`${a.dateKey || ""}T${a.time || "00:00"}`));
  els.entriesList.innerHTML = "";
  els.entryCountLabel.textContent = `${list.length} ${list.length === 1 ? "entry" : "entries"}${els.dateFilter.value === "all" ? "" : " shown"}`;
  if (!list.length) { els.entriesList.innerHTML = `<div class="empty">No nutrition logged for this view.</div>`; return; }
  list.forEach((entry) => {
    const node = els.entryTemplate.content.firstElementChild.cloneNode(true);
    node.querySelector(".entry-title").textContent = `${entry.item} · ${entry.type}`;
    const qty = entry.quantity !== "" && entry.quantity != null ? ` · ${entry.quantity} ${entry.unit}` : "";
    node.querySelector(".entry-meta").textContent = `${entry.dateKey} ${entry.time || ""} · quality ${entry.quality} · ${entry.qualityLabel || qualityLabels[entry.quality] || ""}${qty}`;
    const note = node.querySelector(".entry-note");
    note.textContent = entry.note || "";
    note.hidden = !entry.note;
    node.querySelector(".score-pill").textContent = entry.quality || 0;
    node.querySelector(".edit-entry").addEventListener("click", () => editEntry(entry.id));
    node.querySelector(".duplicate-entry").addEventListener("click", () => duplicateEntry(entry.id));
    node.querySelector(".delete-entry").addEventListener("click", () => deleteEntry(entry.id));
    els.entriesList.appendChild(node);
  });
}
function editEntry(id) {
  const entry = entries.find((item) => item.id === id);
  if (!entry) return;
  els.entryId.value = entry.id;
  els.item.value = entry.item;
  setType(entry.type || "Other");
  els.quality.value = String(entry.quality || 3);
  els.quantity.value = entry.quantity ?? "";
  els.unit.value = entry.unit || "event";
  els.date.value = entry.dateKey || nowLocalDateKey();
  els.time.value = entry.time || toLocalTime(new Date());
  els.note.value = entry.note || "";
  document.querySelector(".quick-panel").scrollIntoView({ behavior: "smooth", block: "start" });
}
function duplicateEntry(id) {
  const entry = entries.find((item) => item.id === id);
  if (!entry) return;
  const clone = { ...entry, id: crypto.randomUUID(), dateKey: nowLocalDateKey(), time: toLocalTime(new Date()), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  entries.unshift(clone); saveEntries(); renderAll(); showToast("Nutrition duplicated for today.");
}
function deleteEntry(id) { entries = entries.filter((item) => item.id !== id); saveEntries(); renderAll(); showToast("Nutrition deleted."); }
function exportData() {
  const exportedAt = new Date().toISOString();
  const payload = { app: "Nutrition Meter", version: APP_VERSION, exportedAt, localDateAtExport: nowLocalDateKey(), localTimeAtExport: toLocalTime(new Date()), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Local", entries };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `nutrition-meter-export-${nowLocalDateKey()}.json`;
  link.click();
  URL.revokeObjectURL(url);
  localStorage.setItem(EXPORT_KEY, exportedAt);
  renderLastExport();
  showToast(`Exported ${entries.length} ${entries.length === 1 ? "entry" : "entries"}.`);
}
function importData(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      const importedEntries = Array.isArray(parsed) ? parsed : parsed.entries;
      if (!Array.isArray(importedEntries)) throw new Error("No entries array found.");
      const existing = new Set(entries.map((entry) => entry.id));
      const added = [];
      importedEntries.map(normalizeImportedEntry).forEach((entry) => {
        if (!existing.has(entry.id)) { added.push(entry); existing.add(entry.id); }
      });
      entries = [...added, ...entries];
      saveEntries(); renderAll(); showToast(`Import complete. Added ${added.length} ${added.length === 1 ? "entry" : "entries"}.`);
    } catch (error) { showToast("Import failed. Check JSON format."); console.error(error); }
  };
  reader.readAsText(file);
  event.target.value = "";
}
function normalizeImportedEntry(entry) {
  const quality = Number(entry.quality || entry.score || 3);
  return {
    id: entry.id || crypto.randomUUID(),
    dateKey: entry.dateKey || nowLocalDateKey(),
    time: entry.time || "",
    item: entry.item || entry.food || entry.type || "Nutrition",
    type: entry.type || "Other",
    quality,
    qualityLabel: entry.qualityLabel || qualityLabels[quality] || "Adequate",
    quantity: normalizeQuantity(entry.quantity),
    unit: entry.unit || "event",
    note: entry.note || "",
    score: Number(entry.score || quality),
    createdAt: entry.createdAt || new Date().toISOString(),
    updatedAt: entry.updatedAt || new Date().toISOString(),
    localTimezone: entry.localTimezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "Local"
  };
}
function clearAll() {
  if (!confirm("Clear all Nutrition Meter entries from this device?")) return;
  entries = []; saveEntries(); renderAll(); showToast("All entries cleared.");
}
function applyTheme() {
  const theme = localStorage.getItem(THEME_KEY) || "light";
  document.body.classList.toggle("dark", theme === "dark");
  els.themeToggle.textContent = theme === "dark" ? "◐" : "☼";
}
function toggleTheme() {
  const isDark = document.body.classList.toggle("dark");
  localStorage.setItem(THEME_KEY, isDark ? "dark" : "light");
  els.themeToggle.textContent = isDark ? "◐" : "☼";
}
function renderLastExport() {
  const stamp = localStorage.getItem(EXPORT_KEY);
  els.lastExportLabel.textContent = stamp ? `Last export: ${stamp.slice(0,10)} ${stamp.slice(11,16)}` : "Last export: never";
}
function showToast(message) {
  const existing = document.querySelector(".toast");
  if (existing) existing.remove();
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 2200);
}
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>'"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[char]));
}
