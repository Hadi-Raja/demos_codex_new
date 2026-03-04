# Deployment Guide

## 1) Pre-Deployment

- Run syntax checks:
  - `node --check src/background/service-worker.js`
  - `node --check src/content/marketplace-content.js`
  - `node --check src/options/options.js`
- Execute QA checklist in `docs/QA_CHECKLIST.md`.

## 2) Package

From repository root:

```bash
zip -r reseller-copilot-testing.zip manifest.json src demo docs README.md TASK_LIST.md
```

## 3) Install for Internal Testing

- `chrome://extensions` -> Developer Mode -> Load unpacked (or use zip through internal channel).

## 4) Chrome Web Store (Private/Test Listing)

- Create private listing.
- Upload build zip.
- Share with tester allowlist.

## 5) Post-Deploy Monitoring

- Watch for selector drift failures.
- Tune cadence and delay bounds based on QA behavior.
