# Review package, part 2: Stage 2 decisions that need a qualified reviewer

**Status: NOT REVIEWED.** Prepared by the developer's AI assistant. None of this is settled until a registered
pharmacist (⚖: a regulatory reviewer; 🗣: a native Hindi or Marathi speaker) signs it off.

## 1. Prescription status (F-07)

**Read directly from the official text** (the CDSCO Drugs Rules, 1945 PDF; Schedule H entry numbers given). The app
now reads these misprints as the substance:

| Entry | Read as |
|---|---|
| 128 "Clopidogre! Bisulphate" | clopidogrel |
| 336 "Monteiukast Sodium" | montelukast |
| 139 "Danazole" | danazol |
| 152 "Digoxine" | digoxin |

It also splits "Isosorbide Dinitrate/Mononitrate" and "Diclofenac Sodium/Potassium/Acid" into their substances, and
drops the leading "5-" and "D-" from "5-Fluorouracil" and "D-Penicillamine".

**⚖ Interpretation, shown as "prescription-only, under review".** Schedule H Note 2 says "the salts, esters,
derivatives … of the above substances". The app applies that to:

| Product salt | Salt the schedule names |
|---|---|
| metoprolol **succinate**, including S-metoprolol succinate | metoprolol **tartrate** |
| mycophenolate **sodium** | mycophenolate **mofetil** |
| valproic acid | sodium valproate |
| alendronic acid | alendronate sodium |

**Question:** does Note 2 cover these? Is S-metoprolol, a single enantiomer, a "derivative"?

**Kept apart on purpose:** progesterone is not given medroxyprogesterone's schedule; nor loratadine desloratadine's,
nor phenytoin fosphenytoin's. Please confirm.

## 2. Release type (F-09)

1. **One modified-release form only.** When a listing doesn't say, **duloxetine** and **dimethyl fumarate** are
   treated as delayed-release (gastro-resistant), because they aren't sold by mouth in any other form. Correct?
2. **Several modified-release forms, no ordinary one.** **Divalproex** (DR and ER) and **mesalazine/mesalamine**
   (DR and PR) products whose listing doesn't say which are **not compared**; 151 products are held back. Correct?
   Are there other medicines like this?
3. **Proton-pump inhibitors** (pantoprazole, rabeprazole, esomeprazole, omeprazole, lansoprazole) are treated as
   gastro-resistant even when a tablet's listing doesn't say so. This rule predates Round 2. One frozen test case
   ("Roles 20 Tablet", rabeprazole) expected "immediate" because its label says nothing. Please confirm the rule.

## 3. Prices (F-10)

- Solvent-only and diluent-only vials ("Solvent for Docetaxel 120 mg") are no longer listed as the medicine.
- A price under a tenth of the group's median is still shown, but can't win "best saving", and carries "Unusually
  low price in our data: confirm it at the pharmacy". **Question:** is that wording appropriate?

## 4. Search (F-11 to F-13)

- **Abbreviation table** (`src/lib/searchIntent.ts`):

  | Typed | Searched as |
  |---|---|
  | ORS | oral rehydration salts |
  | HCQ | hydroxychloroquine |
  | CPM | chlorpheniramine |
  | ASA | aspirin |
  | MTX | methotrexate |
  | INH | isoniazid |
  | TMP-SMX / cotrimoxazole | sulfamethoxazole + trimethoprim |
  | amoxyclav | amoxicillin + clavulanate |

  **Question:** is each one unambiguous in Indian practice?
- "bp", "sugar" and "thyroid" (and Hinglish questions like "sugar ki dawa") open the condition page, not products.

## 5. Photo (F-21)

When the brand's name isn't read from a photo, the app now offers a brand **only** if the composition, pack size
and printed price read from the strip match exactly one product. The person must still confirm it.
**Question:** is this safe enough? A wrong brand here would still have the same composition.

## 6. 🗣 Hindi and Marathi wording

Stage 2 added about 160 new interface strings in Hindi and Marathi (`src/locales/hi.json` and `mr.json`). The keys
are listed below. Medical words need particular care:

- release types (धीमी रिलीज़ / हळू रिलीज, एंटेरिक);
- "prescription-only" (पर्ची ज़रूरी / प्रिस्क्रिप्शन आवश्यक);
- the "under review" texts.

| Key prefix | Pages |
|---|---|
| `check.` | Check my strip |
| `list.` | My medicines |
| `search.` | Search |
| `lookup.` | Not-in-list page |
| `ask.` | "Check it yourself" box |
| `med.`, `calc.`, `sum.`, `flag.`, `release.` | Official medicine page and savings |
| `card.` | Pharmacist card |
| `sched.variant`, `banned.review*`, `saving.unusual` | Safety notes |

## 7. Sign-off

| Item | Decision | Name, registration no. | Date |
|---|---|---|---|
| 1. Misprint readings | | | |
| 1. ⚖ Salt variants (Note 2) | | | |
| 2. Release-type rules | | | |
| 3. Price wording | | | |
| 4. Abbreviations | | | |
| 5. Photo fallback | | | |
| 6. 🗣 Hindi wording | | | |
| 6. 🗣 Marathi wording | | | |
