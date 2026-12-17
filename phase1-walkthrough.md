# Phase 1 walkthrough

## Scope
- Localized the existing pages and UI controls with English and Kannada resources.
- Added locale-aware number, date and currency helpers.
- Added Kannada typography rules and Kannada instant headline behavior.
- Added responsive shell overrides for the 768 px and 390 px layouts.

## Verification
- `npm run build`: passed.
- `npm test`: 19 tests passed, including English/Kannada key parity.
- Backend `pytest tests`: 110 passed.
- Responsive screenshots were captured for every touched route at 390, 768 and 1440 px in both languages.

## Screenshots
Saved under `phase1-screenshots/` with names `<language>-<width>-<route>.png`.

## Visual notes
- Language switching updates the document language and local storage.
- Kannada body text uses Noto Sans Kannada and headings use Noto Serif Kannada.
- Kannada pages avoid typing animation and use larger, longer line-height typography.
- Legal identifiers and English statute quotations remain untranslated.

## Remaining for later phases
- Additional languages are out of scope.
- Native-speaker and legal review of Kannada resources remains required.
- Full extraction of every dynamic report/chat string continues in later phases.
