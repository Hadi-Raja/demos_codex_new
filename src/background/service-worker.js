const DEFAULT_SETTINGS = {
  enabledPlatforms: { vinted: true, grailed: true },
  repostWindowsUtc: ["13:00", "18:30", "22:00"],
  repostRandomDelayMs: { min: 45_000, max: 180_000 },
  messageRandomDelayMs: { min: 10_000, max: 50_000 },
  scrapeRandomDelayMs: { min: 6_000, max: 15_000 },
  scrapeCadenceMinutes: 20,
  repostCadenceMinutes: 5,
  discountCode: "THANKS10",
  discountTemplate:
    "Hey {{buyer}}, thanks for favoriting my listing! Use code {{code}} for {{discount}}% off today.",
  discountPercent: 10,
  automationEnabled: true,
  maxActionsPerHourPerPlatform: 45
};

const ALARMS = {
  REPOST_TICK: "repost-tick",
  PRICE_SCRAPE_TICK: "price-scrape-tick"
};

const tokenBucket = {
  vinted: { tokens: 45, updatedAt: Date.now() },
  grailed: { tokens: 45, updatedAt: Date.now() }
};

const processedFavoriteEvents = new Set();

function nowUtcHHMM() {
  const d = new Date();
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

function isInRepostWindow(repostWindowsUtc) {
  const current = nowUtcHHMM();
  return repostWindowsUtc.some((slot) => {
    const [hh, mm] = slot.split(":").map(Number);
    if (!Number.isInteger(hh) || !Number.isInteger(mm)) {
      return false;
    }
    const [cH, cM] = current.split(":").map(Number);
    const slotMins = hh * 60 + mm;
    const currentMins = cH * 60 + cM;
    return Math.abs(slotMins - currentMins) <= 5;
  });
}

function normalizeDelayBounds(bounds, fallback) {
  const min = Math.max(500, Number(bounds?.min ?? fallback.min));
  const max = Math.max(min, Number(bounds?.max ?? fallback.max));
  return { min, max };
}

function mergeSettings(base, incoming) {
  return {
    ...base,
    ...incoming,
    enabledPlatforms: { ...base.enabledPlatforms, ...(incoming?.enabledPlatforms || {}) },
    repostRandomDelayMs: normalizeDelayBounds(incoming?.repostRandomDelayMs, base.repostRandomDelayMs),
    messageRandomDelayMs: normalizeDelayBounds(incoming?.messageRandomDelayMs, base.messageRandomDelayMs),
    scrapeRandomDelayMs: normalizeDelayBounds(incoming?.scrapeRandomDelayMs, base.scrapeRandomDelayMs)
  };
}

async function ensureSettings() {
  const result = await chrome.storage.local.get("settings");
  const merged = mergeSettings(DEFAULT_SETTINGS, result.settings || {});
  if (!result.settings) {
    await chrome.storage.local.set({ settings: merged });
  }
  return merged;
}

function randomBetween(min, max) {
  return Math.floor(Math.random() * (max - min + 1) + min);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function humanDelay(bounds) {
  const delay = randomBetween(bounds.min, bounds.max);
  await sleep(delay);
  return delay;
}

function platformFromUrl(url = "") {
  if (url.includes("vinted")) return "vinted";
  if (url.includes("grailed")) return "grailed";
  return null;
}

function refillBucket(platform, maxPerHour) {
  const bucket = tokenBucket[platform];
  const now = Date.now();
  const elapsedMinutes = (now - bucket.updatedAt) / 60000;
  const refillRatePerMinute = maxPerHour / 60;
  bucket.tokens = Math.min(maxPerHour, bucket.tokens + elapsedMinutes * refillRatePerMinute);
  bucket.updatedAt = now;
}

function consumeToken(platform, maxPerHour) {
  refillBucket(platform, maxPerHour);
  if (tokenBucket[platform].tokens >= 1) {
    tokenBucket[platform].tokens -= 1;
    return true;
  }
  return false;
}

async function queryMarketplaceTabs(enabledPlatforms) {
  const urls = [];
  if (enabledPlatforms.vinted) urls.push("*://www.vinted.*/*");
  if (enabledPlatforms.grailed) urls.push("*://www.grailed.com/*");
  if (!urls.length) return [];
  return chrome.tabs.query({ url: urls });
}

async function sendWithRateLimit(tab, settings, type, meta = {}) {
  const platform = platformFromUrl(tab.url);
  if (!platform || !settings.enabledPlatforms[platform]) return;
  if (!consumeToken(platform, settings.maxActionsPerHourPerPlatform)) {
    console.warn(`[rate-limit] skipped ${type} on ${platform}`);
    return;
  }
  await chrome.tabs.sendMessage(tab.id, { type, meta });
}

async function handleRepostCycle(settings) {
  if (!isInRepostWindow(settings.repostWindowsUtc)) return;
  const tabs = await queryMarketplaceTabs(settings.enabledPlatforms);
  for (const tab of tabs) {
    const delay = await humanDelay(settings.repostRandomDelayMs);
    await sendWithRateLimit(tab, settings, "RUN_REPOST_AUTOMATION", { delayAppliedMs: delay });
  }
}

async function handlePriceScrapeCycle(settings) {
  const tabs = await queryMarketplaceTabs(settings.enabledPlatforms);
  for (const tab of tabs) {
    const delay = await humanDelay(settings.scrapeRandomDelayMs);
    await sendWithRateLimit(tab, settings, "SCRAPE_SOLD_PRICES", { delayAppliedMs: delay });
  }
}

async function scheduleAlarms(settings) {
  await chrome.alarms.clearAll();
  if (!settings.automationEnabled) return;
  chrome.alarms.create(ALARMS.REPOST_TICK, { periodInMinutes: Math.max(1, settings.repostCadenceMinutes) });
  chrome.alarms.create(ALARMS.PRICE_SCRAPE_TICK, { periodInMinutes: Math.max(5, settings.scrapeCadenceMinutes) });
}


chrome.runtime.onInstalled.addListener(async () => {
  const settings = await ensureSettings();
  await scheduleAlarms(settings);
});

chrome.runtime.onStartup.addListener(async () => {
  const settings = await ensureSettings();
  await scheduleAlarms(settings);
});

chrome.storage.onChanged.addListener(async (changes, areaName) => {
  if (areaName === "local" && changes.settings?.newValue) {
    const merged = mergeSettings(DEFAULT_SETTINGS, changes.settings.newValue);
    await chrome.storage.local.set({ settings: merged });
    await scheduleAlarms(merged);
  }
});

chrome.alarms.onAlarm.addListener(async ({ name }) => {
  const settings = await ensureSettings();
  if (!settings.automationEnabled) return;
  if (name === ALARMS.REPOST_TICK) await handleRepostCycle(settings);
  if (name === ALARMS.PRICE_SCRAPE_TICK) await handlePriceScrapeCycle(settings);
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "FAVORITED_BY_BUYER") return false;

  const eventKey = `${message.payload?.listingId || "listing"}:${message.payload?.buyerName || "buyer"}`;
  if (processedFavoriteEvents.has(eventKey)) {
    sendResponse({ ok: false, reason: "duplicate-event" });
    return false;
  }
  processedFavoriteEvents.add(eventKey);
  setTimeout(() => processedFavoriteEvents.delete(eventKey), 15 * 60_000);

  ensureSettings()
    .then(async (settings) => {
      if (!settings.automationEnabled) {
        sendResponse({ ok: false, reason: "automation-disabled" });
        return;
      }

      const platform = platformFromUrl(sender.tab?.url || "") || message.payload.platform;
      if (!settings.enabledPlatforms[platform]) {
        sendResponse({ ok: false, reason: "platform-disabled" });
        return;
      }

      const delay = await humanDelay(settings.messageRandomDelayMs);
      const body = settings.discountTemplate
        .replace("{{buyer}}", message.payload.buyerName || "there")
        .replace("{{code}}", settings.discountCode)
        .replace("{{discount}}", String(settings.discountPercent));

      if (sender.tab?.id) {
        await sendWithRateLimit(sender.tab, settings, "SEND_DISCOUNT_MESSAGE", {
          listingId: message.payload.listingId,
          buyerName: message.payload.buyerName,
          body,
          delayAppliedMs: delay
        });
      }

      sendResponse({ ok: true, delayAppliedMs: delay });
    })
    .catch((error) => sendResponse({ ok: false, reason: error.message }));

  return true;
});
