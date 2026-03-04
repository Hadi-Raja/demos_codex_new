# QA Checklist

## Settings UI

- [ ] Dashboard loads without layout breakpoints issues.
- [ ] Responsive layout works on narrow widths.
- [ ] Save success message appears.
- [ ] Reset defaults works.
- [ ] Invalid UTC time blocks save with clear error.
- [ ] At least one platform must be enabled.

## Background Behavior

- [ ] Alarms schedule on install/start.
- [ ] Repost tick honors UTC windows.
- [ ] Token bucket blocks over-limit actions.
- [ ] Favorite deduplication prevents duplicate sends.

## Content Script

- [ ] Sold badge detection recognizes expected tokens.
- [ ] Sold price parsing handles currency symbols.
- [ ] Message composer injection works.
- [ ] Fallback selectors recover when primary test-id is absent.

## E2E Demo

- [ ] Favorite event creates delayed message.
- [ ] Audit text confirms auto-message sent.
