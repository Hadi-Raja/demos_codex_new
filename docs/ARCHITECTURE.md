# Architecture

## Runtime Components

- **Manifest V3** entrypoint (`manifest.json`)
- **Background Service Worker** (`src/background/service-worker.js`)
- **Marketplace Content Script** (`src/content/marketplace-content.js`)
- **Options Dashboard** (`src/options/*`)

## Automation Loop

1. Service worker alarm ticks.
2. Settings loaded + merged with defaults.
3. Platform tabs queried from host permission URLs.
4. Humanized delay applied.
5. Token bucket gate applied.
6. Message sent to content script.
7. Content script executes DOM action.

## Event Path: Favorite -> Discount DM

1. MutationObserver sees favorite feed mutation.
2. Content script emits `FAVORITED_BY_BUYER`.
3. Service worker deduplicates + delays + rate limits.
4. Service worker emits `SEND_DISCOUNT_MESSAGE`.
5. Content script fills composer and clicks send.

## Design Constraints

- Safety-first by default.
- Operator-configurable values.
- Selector drift tolerance through fallback chains.
