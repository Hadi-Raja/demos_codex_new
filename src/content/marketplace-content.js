const PLATFORM = location.hostname.includes("vinted") ? "vinted" : "grailed";
const SOLD_TOKENS = ["sold", "vendu", "vendido", "verkauft"];

const SELECTORS = {
  vinted: {
    soldCard: ['[data-testid="item-tile"]', ".feed-grid__item"],
    soldPrice: ['[data-testid="item-price"]', ".web_ui__Text__subtitle"],
    soldBadge: ['[data-testid="item-status-badge"]', ".item-status-badge"],
    favoriteEventRoot: ['[data-testid="item-actions"]', ".item-actions"],
    favoriteBuyerName: ['[data-testid="buyer-username"]', ".username"],
    messageThreadInput: ['textarea[name="message"]', '[data-testid="message-input"]'],
    sendButton: ['[data-testid="send-message-button"]', 'button[type="submit"]'],
    repostButton: ['[data-testid="relist-button"]', "button.relist"]
  },
  grailed: {
    soldCard: ['[data-testid="listing-tile"]', ".listing-card"],
    soldPrice: ['[data-testid="listing-price"]', ".listing-price"],
    soldBadge: ['[data-testid="badge-sold"]', ".badge.sold"],
    favoriteEventRoot: ['[data-testid="favorite-events"]', ".favorite-events"],
    favoriteBuyerName: ['[data-testid="favorite-user-name"]', ".feed-item__user"],
    messageThreadInput: ['textarea[name="message[body]"]', "textarea.compose-box__input"],
    sendButton: ['button[data-testid="message-send"]', "button.compose-box__send"],
    repostButton: ['button[data-testid="bump-listing"]', "button.bump-listing"]
  }
};

function queryFirstWorking(selectorList, scope = document) {
  for (const selector of selectorList) {
    const node = scope.querySelector(selector);
    if (node) return node;
  }
  return null;
}

function queryAllWorking(selectorList, scope = document) {
  for (const selector of selectorList) {
    const nodes = Array.from(scope.querySelectorAll(selector));
    if (nodes.length) return nodes;
  }
  return [];
}

function parsePrice(value) {
  if (!value) return null;
  const normalized = value.replace(/[^\d.,]/g, "").replace(",", ".");
  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function isSoldBadge(node) {
  const text = (node?.textContent || "").trim().toLowerCase();
  return SOLD_TOKENS.some((token) => text.includes(token));
}

async function scrapeSoldPrices() {
  const selectors = SELECTORS[PLATFORM];
  const cards = queryAllWorking(selectors.soldCard);

  const sold = cards
    .map((card) => {
      const badge = queryFirstWorking(selectors.soldBadge, card);
      const priceEl = queryFirstWorking(selectors.soldPrice, card);
      if (!badge || !priceEl || !isSoldBadge(badge)) return null;
      return parsePrice(priceEl.textContent?.trim() || "");
    })
    .filter((v) => v !== null);

  if (!sold.length) return;

  const average = sold.reduce((sum, val) => sum + val, 0) / sold.length;
  chrome.runtime.sendMessage({
    type: "SCRAPE_RESULT",
    payload: { platform: PLATFORM, sampleSize: sold.length, average }
  });
}

async function repostInventory() {
  const selectors = SELECTORS[PLATFORM];
  const repostButtons = queryAllWorking(selectors.repostButton);
  repostButtons.slice(0, 3).forEach((button) => button.click());
}

function bindFavoriteObserver() {
  const selectors = SELECTORS[PLATFORM];
  const target = queryFirstWorking(selectors.favoriteEventRoot) || document.body;
  let debounceTimer = null;

  const observer = new MutationObserver(() => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      const buyerName = queryFirstWorking(selectors.favoriteBuyerName)?.textContent?.trim() || "Buyer";
      const listingId = document.body.dataset.listingId || location.pathname || "listing";

      chrome.runtime.sendMessage({
        type: "FAVORITED_BY_BUYER",
        payload: { buyerName, listingId, platform: PLATFORM }
      });
    }, 350);
  });

  observer.observe(target, { childList: true, subtree: true });
}

function sendDiscountMessage(payload) {
  const selectors = SELECTORS[PLATFORM];
  const input = queryFirstWorking(selectors.messageThreadInput);
  const sendButton = queryFirstWorking(selectors.sendButton);

  if (!input || !sendButton) return;

  input.focus();
  input.value = payload.body;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  sendButton.click();

  const auditNode = document.querySelector("#auto-message-audit");
  if (auditNode) {
    auditNode.textContent = `Auto-message sent to ${payload.buyerName} after ${payload.delayAppliedMs}ms`;
  }
}

chrome.runtime.onMessage.addListener((message) => {
  if (message.type === "SCRAPE_SOLD_PRICES") scrapeSoldPrices();
  if (message.type === "RUN_REPOST_AUTOMATION") repostInventory();
  if (message.type === "SEND_DISCOUNT_MESSAGE") sendDiscountMessage(message.meta || message.payload);
});

bindFavoriteObserver();
