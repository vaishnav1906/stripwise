# Known issues in the frozen Stage 2 validation sets

Frozen at f22c167, before any Stage 2 fix, and not edited since. Errors found in them are recorded here.

## schedules-official.json

- **3 invalid cases.** The random sample of official entries includes 3 entries the CDSCO PDF prints as "****"
  (Schedule H nos. 95, 123 and 360). These are entries removed by amendment, not substances, so there is nothing to
  classify. They are counted as invalid.
- **1 real miss.** "N-butyI-2-cyanoacrylate" (H 349; capital I printed for l), a tissue adhesive. The app doesn't read
  the misprint. Low impact: it isn't a medicine product in the catalogue.

## release-280.json (294 cases)

- **The file name says 280, but it holds 294 cases** (234 with a stated release type + 60 controls). 7 names appear
  twice.
- **1 disputed control.** "Roles 20 Tablet" (rabeprazole) states no release type, so the set expects "immediate". The
  app treats proton-pump inhibitors as gastro-resistant, a rule that predates Round 2. The label-only ground truth
  can't settle it, so it goes to the pharmacist package, not counted as a clear error or a pass.
- **Held-back products are not errors.** A product held back from comparisons, for any reason (most are unconfirmed
  combinations), counts as "not compared".

## search-150.json

- The Devanagari and Hinglish queries were written by the developer's assistant. They are **not independent**, and
  the transliterations are unverified.
