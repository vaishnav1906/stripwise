# StripWise v2.0: milestone brief

**Live:** https://stripwise-weld.vercel.app · **Code:** https://github.com/vaishnav1906/stripwise · December 2026

## The problem

In India the same medicine is sold under hundreds of brands at very different prices, and the cheaper exact
equivalents (other brands, Jan Aushadhi generics, generic chains) are hard to find, especially for people who don't
read English comfortably. StripWise shows, for any medicine, every product with **exactly** the same composition and
what each costs, without ever telling anyone to switch.

## What v2.0 does

- **Three-tier comparison over 176,664 products.** Search a brand or generic, scan a strip, or type its composition:
  1. **The brand itself:** its listed MRP and one-tap search links to Wellness Forever, PharmEasy, Tata 1mg, Apollo
     and Netmeds (all five links checked by hand).
  2. **Every other brand with the same composition,** cheapest per tablet first, with an "Established pharma only"
     filter.
  3. **The Jan Aushadhi equivalent** (with its official drug code) and generic chains (Zeelab, DavaIndia).
- **Strict clinical matching.** A canonical key covers ingredients, each strength, form and release type. Anything
  less is never called equivalent. Data that can't be read with confidence is quarantined. For example, combinations
  the source cut from three ingredients to two are only admitted when the product name confirms them.
- **Safety rules in the engine, not just the UI:**
  - No saving is ever computed between different units (g vs ml).
  - Narrow-therapeutic-index and modified-release medicines show a "consult your doctor" banner and never a
    "best saving" badge or a spoken saving.
  - Every price shows its source and date.
- **Pharmacist card:** a 1080×1350 image made on the phone, with the composition, chosen equivalent, drug code,
  warnings and an English + Hindi note, to save or share on WhatsApp. It works offline.
- **My medicines:** a household calculator with dose frequency, the option chosen per medicine, and monthly and yearly
  savings. Medicines that need care are left out of the "could save" figure.
- **Health literacy:**
  - Full English / हिन्दी / मराठी interface. Medicine names stay in English, as printed on strips and bills.
  - "Listen" voice readout using the phone's own voices, with graceful fallback.
- **Photo reading for foil strips:** a camera viewfinder, then on-device clean-up (crop, greyscale, glare
  suppression, adaptive threshold) before text recognition. Photos never leave the phone.
- **Nearby stores:**
  - **21,963 official Jan Aushadhi Kendras,** found by PIN code, with store codes and addresses.
  - **Pharmacies from OpenStreetMap** around your location, labelled and with 24-hour badges, call and directions.
  - **From any comparison,** "Find nearest Jan Aushadhi Kendra" carries the drug code to ask for.
- **Privacy:** no accounts, no tracking. Lists and price reports stay on the device. A location is sent only when the
  user taps, rounded to about 1 km.

## How it is built

React + TypeScript on Vercel (static site plus one optional serverless function). The data pipeline turns three public
sources into about 1,300 small on-demand files (median ~2 KB): the PMBI medicine list, a CC BY-SA catalogue of
254,000 Indian brand listings, and the PMBI Kendra list. The app loads only what a search needs, works offline once
loaded, and a build guard re-verifies every file before each deploy.

## Quality

- **210 unit and API tests:** parsing, matching, the safety rules, translations, speech text, image processing and
  store logic.
- **428 browser checks on the live site,** desktop and mobile: every page and redirect, search, all three tiers,
  price reports, the card, languages, the voice readout, photo reading, the store finder, and "no console errors".
- **Bugs caught by testing:**
  - a Windows-only file-name bug that hid brands starting "con…";
  - a security header that blocked the camera and GPS in production;
  - several false-match risks in the brand data.

## Limits and open items

- **Brand prices are listed MRPs from Nov 2022,** labelled as such. No live store prices are shown, and none are
  invented. Live scraping is off pending written permission from pharmacies.
- **Kendras:** the official list has no phone numbers or coordinates, so Kendras are found by PIN code, without call
  buttons or distances.
- **Pending reviews:** Hindi and Marathi clinical wording needs review by a native-speaking pharmacist. Photo reading
  is tested on sample images, not yet on many real strips.
- **Permissions:** written permission from PMBI for reusing its lists has been drafted but not yet confirmed.

## Possible next directions

Native-language voice input; verified store prices through pharmacy partnerships; Kendra stock and phone data from
PMBI; NPPA ceiling prices; a field pilot with a Jan Aushadhi Kendra or NGO to measure real savings.
