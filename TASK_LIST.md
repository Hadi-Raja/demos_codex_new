# Multi-Agent Task List Artifact (DOM Selection Logic Focus)

## Agent Grid

| Agent | Area | Deliverable | Priority |
|---|---|---|---|
| Agent A | Vinted selectors | Hardened selector map for sold cards, sold prices, favorite signals, repost controls, and message composer | P0 |
| Agent B | Grailed selectors | Hardened selector map mirroring Vinted coverage with graceful fallbacks | P0 |
| Agent C | Selector resilience | Drift detection strategy + fallback selector chains + telemetry labels | P0 |
| Agent D | Safety delays | Randomized pacing wrappers and backoff hooks connected to DOM-triggered actions | P1 |
| Agent E | QA harness | Fixture pages + replay scripts validating selector hit-rate after UI shifts | P1 |

## Detailed Task Backlog

1. **Inventory all target UI elements per marketplace (P0)**
   - Sold feed card container.
   - Sold badge indicator.
   - Numeric sold price text node.
   - Favorite event feed item root.
   - Buyer handle element inside favorite event.
   - Message textarea in buyer thread.
   - Send button in messaging compose row.
   - Repost/relist/bump action control.

2. **Build ordered selector chains with confidence scoring (P0)**
   - Each target gets at least 3 selectors:
     - Primary: stable `data-testid` / semantic attribute.
     - Secondary: role/aria pattern.
     - Tertiary: conservative class fallback.
   - Add confidence tags:
     - `high` for data attributes,
     - `medium` for role-based,
     - `low` for class-based.

3. **Define validation rules per selector target (P0)**
   - Price element must parse into finite number.
   - Sold badge text should match known sold tokens (`sold`, `vendu`, locale variants).
   - Favorite event entry must include actor/buyer node and timestamp/metadata sibling.
   - Message textbox must support input dispatch and preserve typing cursor.

4. **Implement drift-tolerant DOM query helpers (P0)**
   - `queryFirstWorking(selectors[])` utility.
   - `queryAllWorking(selectors[])` utility.
   - `validateNode(targetType, node)` callback hook.
   - Emit telemetry for first selector index that succeeds.

5. **Wire selector outputs to autonomous features (P0)**
   - Scheduled reposting:
     - Collect repost controls only when listing status indicates active.
   - Sold-price scraping:
     - Filter cards by sold badge before parsing price.
   - Favorite-triggered auto-messaging:
     - Observe favorite feed root mutations.
     - Resolve buyer name + listing context before notifying service worker.

6. **DOM mutation strategy for favorite events (P0)**
   - Observe only scoped feed root, not full document.
   - Debounce bursts (`250-500ms`) to avoid duplicate favorite handling.
   - Deduplicate on compound key: `(listingId + buyerName + roundedTimestamp)`.

7. **Safety and rate-limit behavior connected to DOM actions (P1)**
   - Apply randomized delay before:
     - Clicking repost controls.
     - Sending buyer message.
     - Refreshing scrape snapshots.
   - Add jitter bounds in settings dashboard.
   - Maintain cooldown token bucket per domain.

8. **QA scenarios focused on selector robustness (P1)**
   - Fixture variant where primary test IDs are removed.
   - Fixture variant with reordered feed cards.
   - Fixture variant with alternate localization text.
   - Measure selector success ratio and false-positive rate.

## Initial Selector Map (Implemented)

### Vinted
- Sold card: `[data-testid="item-tile"], .feed-grid__item`
- Sold price: `[data-testid="item-price"], .web_ui__Text__subtitle`
- Sold badge: `[data-testid="item-status-badge"], .item-status-badge`
- Favorite root: `[data-testid="item-actions"], .item-actions`
- Favorite buyer: `[data-testid="buyer-username"], .username`
- Message input: `textarea[name="message"], [data-testid="message-input"]`
- Send button: `button[type="submit"], [data-testid="send-message-button"]`
- Repost button: `[data-testid="relist-button"], button.relist`

### Grailed
- Sold card: `[data-testid="listing-tile"], .listing-card`
- Sold price: `[data-testid="listing-price"], .listing-price`
- Sold badge: `[data-testid="badge-sold"], .badge.sold`
- Favorite root: `[data-testid="favorite-events"], .favorite-events`
- Favorite buyer: `[data-testid="favorite-user-name"], .feed-item__user`
- Message input: `textarea[name="message[body]"], textarea.compose-box__input`
- Send button: `button[data-testid="message-send"], button.compose-box__send`
- Repost button: `button[data-testid="bump-listing"], button.bump-listing`
