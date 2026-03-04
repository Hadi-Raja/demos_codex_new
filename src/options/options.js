const defaults = {
  automationEnabled: true,
  enabledPlatforms: { vinted: true, grailed: true },
  discountCode: "THANKS10",
  discountPercent: 10,
  discountTemplate:
    "Hey {{buyer}}, thanks for favoriting my listing! Use code {{code}} for {{discount}}% off today.",
  repostWindowsUtc: ["13:00", "18:30", "22:00"],
  repostRandomDelayMs: { min: 45_000, max: 180_000 },
  messageRandomDelayMs: { min: 10_000, max: 50_000 },
  scrapeRandomDelayMs: { min: 6_000, max: 15_000 },
  repostCadenceMinutes: 5,
  scrapeCadenceMinutes: 20
};

const refs = {
  automationEnabled: document.getElementById("automationEnabled"),
  platformVinted: document.getElementById("platformVinted"),
  platformGrailed: document.getElementById("platformGrailed"),
  discountCode: document.getElementById("discountCode"),
  discountPercent: document.getElementById("discountPercent"),
  discountTemplate: document.getElementById("discountTemplate"),
  templatePreview: document.getElementById("templatePreview"),
  repostWindowsUtc: document.getElementById("repostWindowsUtc"),
  repostDelayMin: document.getElementById("repostDelayMin"),
  repostDelayMax: document.getElementById("repostDelayMax"),
  messageDelayMin: document.getElementById("messageDelayMin"),
  messageDelayMax: document.getElementById("messageDelayMax"),
  scrapeDelayMin: document.getElementById("scrapeDelayMin"),
  scrapeDelayMax: document.getElementById("scrapeDelayMax"),
  repostCadenceMinutes: document.getElementById("repostCadenceMinutes"),
  scrapeCadenceMinutes: document.getElementById("scrapeCadenceMinutes"),
  saveButton: document.getElementById("saveButton"),
  resetButton: document.getElementById("resetButton"),
  status: document.getElementById("status")
};

const hhmmRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

function mergedSettings(raw) {
  return {
    ...defaults,
    ...raw,
    enabledPlatforms: { ...defaults.enabledPlatforms, ...(raw?.enabledPlatforms || {}) },
    repostRandomDelayMs: { ...defaults.repostRandomDelayMs, ...(raw?.repostRandomDelayMs || {}) },
    messageRandomDelayMs: { ...defaults.messageRandomDelayMs, ...(raw?.messageRandomDelayMs || {}) },
    scrapeRandomDelayMs: { ...defaults.scrapeRandomDelayMs, ...(raw?.scrapeRandomDelayMs || {}) }
  };
}

function updatePreview() {
  const template = refs.discountTemplate.value || defaults.discountTemplate;
  const preview = template
    .replace("{{buyer}}", "alexbuyer")
    .replace("{{code}}", refs.discountCode.value || defaults.discountCode)
    .replace("{{discount}}", String(refs.discountPercent.value || defaults.discountPercent));
  refs.templatePreview.textContent = `Preview: ${preview}`;
}

function setStatus(message, isError = false) {
  refs.status.textContent = message;
  refs.status.classList.toggle("error", Boolean(isError));
}

function readDelay(minEl, maxEl, fallback) {
  const min = Math.max(500, Number(minEl.value) || fallback.min);
  const max = Math.max(min, Number(maxEl.value) || fallback.max);
  return { min, max };
}

function render(settings) {
  refs.automationEnabled.checked = settings.automationEnabled;
  refs.platformVinted.checked = settings.enabledPlatforms.vinted;
  refs.platformGrailed.checked = settings.enabledPlatforms.grailed;
  refs.discountCode.value = settings.discountCode;
  refs.discountPercent.value = settings.discountPercent;
  refs.discountTemplate.value = settings.discountTemplate;
  refs.repostWindowsUtc.value = settings.repostWindowsUtc.join(", ");

  refs.repostDelayMin.value = settings.repostRandomDelayMs.min;
  refs.repostDelayMax.value = settings.repostRandomDelayMs.max;
  refs.messageDelayMin.value = settings.messageRandomDelayMs.min;
  refs.messageDelayMax.value = settings.messageRandomDelayMs.max;
  refs.scrapeDelayMin.value = settings.scrapeRandomDelayMs.min;
  refs.scrapeDelayMax.value = settings.scrapeRandomDelayMs.max;
  refs.repostCadenceMinutes.value = settings.repostCadenceMinutes;
  refs.scrapeCadenceMinutes.value = settings.scrapeCadenceMinutes;

  updatePreview();
}

function collectSettings() {
  const repostWindowsUtc = refs.repostWindowsUtc.value
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);

  const invalid = repostWindowsUtc.find((v) => !hhmmRegex.test(v));
  if (invalid) throw new Error(`Invalid UTC time format: ${invalid}`);

  if (!refs.platformVinted.checked && !refs.platformGrailed.checked) {
    throw new Error("Enable at least one platform.");
  }

  return {
    automationEnabled: refs.automationEnabled.checked,
    enabledPlatforms: {
      vinted: refs.platformVinted.checked,
      grailed: refs.platformGrailed.checked
    },
    discountCode: refs.discountCode.value.trim() || defaults.discountCode,
    discountPercent: Math.min(90, Math.max(1, Number(refs.discountPercent.value) || defaults.discountPercent)),
    discountTemplate: refs.discountTemplate.value.trim() || defaults.discountTemplate,
    repostWindowsUtc: repostWindowsUtc.length ? repostWindowsUtc : defaults.repostWindowsUtc,
    repostRandomDelayMs: readDelay(refs.repostDelayMin, refs.repostDelayMax, defaults.repostRandomDelayMs),
    messageRandomDelayMs: readDelay(refs.messageDelayMin, refs.messageDelayMax, defaults.messageRandomDelayMs),
    scrapeRandomDelayMs: readDelay(refs.scrapeDelayMin, refs.scrapeDelayMax, defaults.scrapeRandomDelayMs),
    repostCadenceMinutes: Math.max(1, Number(refs.repostCadenceMinutes.value) || defaults.repostCadenceMinutes),
    scrapeCadenceMinutes: Math.max(5, Number(refs.scrapeCadenceMinutes.value) || defaults.scrapeCadenceMinutes)
  };
}

async function load() {
  const result = await chrome.storage.local.get("settings");
  render(mergedSettings(result.settings || {}));
}

async function save() {
  try {
    const next = collectSettings();
    await chrome.storage.local.set({ settings: next });
    updatePreview();
    setStatus("Settings saved successfully.");
  } catch (error) {
    setStatus(error.message, true);
  }
}

async function reset() {
  await chrome.storage.local.set({ settings: defaults });
  render(defaults);
  setStatus("Defaults restored.");
}

refs.saveButton.addEventListener("click", save);
refs.resetButton.addEventListener("click", reset);
refs.discountTemplate.addEventListener("input", updatePreview);
refs.discountCode.addEventListener("input", updatePreview);
refs.discountPercent.addEventListener("input", updatePreview);

load();
