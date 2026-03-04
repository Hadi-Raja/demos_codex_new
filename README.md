# Reseller Copilot Chrome Extension (Vinted + Grailed)

Production-focused Manifest V3 extension for reseller workflow automation across Vinted and Grailed.

---

## Table of Contents

- [1. Product Overview](#1-product-overview)
- [2. Feature Set](#2-feature-set)
- [3. Architecture](#3-architecture)
- [4. Directory Structure](#4-directory-structure)
- [5. Settings Reference](#5-settings-reference)
- [6. DOM Automation Strategy](#6-dom-automation-strategy)
- [7. Safety and Rate-Limit Design](#7-safety-and-rate-limit-design)
- [8. Local Development](#8-local-development)
- [9. Build & Ship for Testing](#9-build--ship-for-testing)
- [10. QA Checklist](#10-qa-checklist)
- [11. Troubleshooting](#11-troubleshooting)

---

## 1. Product Overview

Reseller Copilot automates repetitive marketplace actions while preserving operational safety controls:

1. **Scheduled reposting** during configured UTC peak windows.
2. **Sold-price scraping** from marketplace listing cards.
3. **Favorite-triggered auto-messaging** with discount template variables.

The extension is designed to be **operator-configurable** via a settings dashboard and **safety-aware** via randomized delays plus per-platform rate limiting.

---

## 2. Feature Set

### 2.1 Scheduled Reposting
- Background service worker schedules periodic repost checks.
- Repost actions are only dispatched when current UTC time is within configured windows.
- Human-like random delays are applied before each dispatch.

### 2.2 Competitive Sold-Price Scraping
- Content script identifies sold cards and sold badges using fallback selector chains.
- Price text is normalized and parsed into numeric values.
- Scrape snapshots are emitted to background layer for future telemetry/analytics extension.

### 2.3 Favorite-Triggered Auto-Messaging
- Favorite feed mutations are observed and debounced.
- Favorite events are deduplicated in background service worker.
- Discount template variables are rendered and injected into marketplace message composer.

---

## 3. Architecture

### 3.1 Manifest + Runtime
- Manifest V3.
- Background service worker (`src/background/service-worker.js`).
- Content script (`src/content/marketplace-content.js`) for Vinted + Grailed.
- Options page/dashboard (`src/options/options.html`) for runtime configuration.

### 3.2 Data Flow
1. Content script observes favorite event mutation.
2. Event sent to service worker (`FAVORITED_BY_BUYER`).
3. Service worker validates settings, applies random delay, checks token bucket.
4. Service worker sends `SEND_DISCOUNT_MESSAGE` to tab.
5. Content script injects message and clicks send.

### 3.3 Configuration Storage
- All settings persisted in `chrome.storage.local`.
- Defaults merged with stored values at startup/install.

---

## 4. Directory Structure

```text
manifest.json
README.md
TASK_LIST.md
demo/
  auto-message-demo.html
src/
  background/
    service-worker.js
  content/
    marketplace-content.js
  options/
    options.html
    options.css
    options.js
docs/
  ARCHITECTURE.md
  USER_GUIDE.md
  DEPLOYMENT.md
  QA_CHECKLIST.md
```

---

## 5. Settings Reference

| Setting | Purpose | Typical Range |
|---|---|---|
| `automationEnabled` | Master automation toggle | `true` / `false` |
| `enabledPlatforms` | Per-platform activation | `{ vinted, grailed }` |
| `repostWindowsUtc` | UTC peak repost windows | `HH:MM` list |
| `repostRandomDelayMs` | Random delay before repost action | 45,000–180,000 |
| `messageRandomDelayMs` | Random delay before auto-message | 10,000–50,000 |
| `scrapeRandomDelayMs` | Random delay before scraping | 6,000–15,000 |
| `repostCadenceMinutes` | Repost alarm cadence | 1+ |
| `scrapeCadenceMinutes` | Scrape alarm cadence | 5+ |
| `maxActionsPerHourPerPlatform` | Token bucket cap | 45 default |

---

## 6. DOM Automation Strategy

- Selector maps are scoped by platform (`vinted`, `grailed`).
- Each target uses fallback selector lists.
- Query helpers:
  - `queryFirstWorking(selectors, scope)`
  - `queryAllWorking(selectors, scope)`
- Sold-card filtering includes sold-badge token matching for locale variants.
- Favorite events are debounced to avoid duplicate signal bursts.

---

## 7. Safety and Rate-Limit Design

- Randomized action jitter before repost/scrape/message operations.
- Token-bucket per platform to cap activity rate.
- Favorite event dedupe cache with expiry window.
- Platform-level enable/disable controls exposed in dashboard.

---

## 8. Local Development

### Prerequisites
- Chrome (or Chromium) with extension developer mode.
- Node runtime (for syntax checks only).

### Run Syntax Validation

```bash
node --check src/background/service-worker.js
node --check src/content/marketplace-content.js
node --check src/options/options.js
```

### Load Extension
1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked**.
4. Select repository root.

---

## 9. Build & Ship for Testing

### Package for Internal QA
1. Ensure branch is clean and reviewed.
2. Zip repository contents (exclude `.git`).
3. Distribute zip to QA team for local unpacked testing OR upload to private Chrome Web Store item.

### Suggested Test Rollout
1. Stage account only.
2. Single platform enabled.
3. Conservative cadence + larger delays.
4. Observe logs and manual results.
5. Expand to both platforms after acceptance.

---

## 10. QA Checklist

See `docs/QA_CHECKLIST.md` for a complete pre-release matrix.

Quick smoke:
- Dashboard saves valid settings.
- Invalid UTC window format blocks save.
- At least one platform required.
- Favorite event triggers delayed message.
- Repost actions only occur near configured UTC windows.

---

## 11. Troubleshooting

- **No auto-message sent**: verify selectors still match platform UI and platform toggle is enabled.
- **Too many / too few actions**: tune cadence and delay bounds in settings.
- **No scraping output**: check sold badge token and listing card selector drift.
- **Settings not persisting**: verify `chrome.storage.local` permissions and extension context.
