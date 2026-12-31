# StripWise: decisions for a qualified pharmacist and a regulatory reviewer

**Status: NONE OF THESE ITEMS HAS BEEN REVIEWED.** Each one is open. StripWise currently applies the "current
classification" column, chosen to err on the safe side, and the item stays restricted as described until a qualified
reviewer decides. Prepared by the developer's AI assistant from the official texts cited. It is not legal or
pharmaceutical advice.

Official sources:

- **CDSCO-21:** CDSCO, "List of drugs prohibited for manufacture and sale through Gazette notifications under
  Section 26A", status as on 22.11.2021.
- **DR-1945:** CDSCO, Drugs Rules, 1945 (cdsco.gov.in, 2022 text, 874 pp.). Schedule H is on pp. 506–519.
- **Gazette:** the specific notification named in each row.

How to use this document: write a decision in the last column (agree / change to … / needs more information), then
sign section E.

## A. Banned combinations (Section 26A)

| # | Medicine or combination | Current StripWise classification | Official source | Rule | Why it's uncertain | Proposed interpretation | Decision required |
|---|---|---|---|---|---|---|---|
| A1 | Flupentixol + melitracen (85 products) | **Banned**: held back, banned warning | CDSCO-21, item 93 | G.S.R. 377(E) 18.06.2013; G.S.R. 498(E) 11.07.2014 | Many products were on sale in the 2022 data, which may mean a court stay | Keep banned unless a stay is in force | Is the ban in force, or stayed by a court? |
| A2 | Vitamin B1 + B6 + B12, alone or with other vitamins (e.g. Neurobion Forte, Becosules; 3 products) | **Under review**: listed, no alternatives or savings | CDSCO-21, item 62 | G.S.R. 702(E) 14.10.1999 | Products widely sold; scope with added vitamins unclear | Under review until decided | Is it in force? Does it cover products with other vitamins added? |
| A3 | Ephedrine or pseudoephedrine + an antihistamine or antitussive (e.g. Lorfast D, CZ L, Ratifed; 12 products) | **Under review** | CDSCO-21 | G.S.R. 290(E) 16.04.2008 ("Salbutamol or any other bronchodilator with centrally acting anti-tussive and/or antihistamine") | Is a decongestant "any other bronchodilator"? | Under review | Banned / not banned |
| A4 | Metoclopramide + simethicone (Maxeron MPS, Perinorm MPS) | **Under review** | CDSCO-21 | G.S.R. 603(E) 24.08.2001 ("with systemically absorbed drugs, except aspirin/paracetamol") | Simethicone is barely absorbed | Not banned (not systemically absorbed), pending review | Banned / not banned |
| A5 | Activated charcoal in a digestive-enzyme tablet | **Under review** | CDSCO-21, item 45 | G.S.R. 731(E) 30.09.1994 ("antidiarrhoeal formulations containing … activated charcoal") | Is the product an antidiarrhoeal? | Not banned if it isn't an antidiarrhoeal | Decision |
| A6 | Corticosteroid + any other drug by **injection** | **Under review** | CDSCO-21 | G.S.R. 255(E) 07.04.2021 ("for internal use") | Is injection "internal use"? (Oral forms are treated as banned.) | Under review | Decision |
| A7 | Antitussive + antihistamine "having high atropine-like activity" in expectorants | **Under review** where all three are present | CDSCO-21 | G.S.R. 395(E) 19.05.1999 | Which antihistamines qualify? | Under review | List the qualifying antihistamines |
| A8 | Vitamins + analgesics | **Under review** | CDSCO-21 | G.S.R. 578(E) 23.07.1983 | Scope of "vitamins" and "analgesics" | Under review | Decision on scope |
| A9 | H2 antagonist + antacid | **Under review** | CDSCO-21 | G.S.R. 999(E) 26.12.1990 ("except those approved by the Drugs Controller") | DCGI approval status unknown | Under review | Which combinations are approved? |
| A10 | Rifampicin + isoniazid + pyrazinamide outside the stated daily doses | **Under review** | CDSCO-21 | G.S.R. 100(E) 11.02.2003 | Needs a daily-dose calculation | Under review | Decision |
| A11 | Category members (anticholinergics, anti-amoebics, antihistamines, bronchodilators, antitussives, systemic steroids …), `data/curated/banned-classes.json` | Applied as **banned** for the clearly defined categories | CDSCO-21, items 33, 66, 69, 70 … | the notification in each rule | The member lists are the developer's, from WHO ATC classes | Keep | Check each member list |
| A12 | One liquid form covering another (a "suspension" ban applied to the same combination sold as a syrup); injection covering infusion | Applied | S.O. 4684(E), S.O. 4703(E), S.O. 3408(E) | the notification | The notifications name one form | Keep | Agree? |

## B. Prescription status (Schedule H)

| # | Medicine | Current classification | Source | Rule | Why it's uncertain | Proposed interpretation | Decision required |
|---|---|---|---|---|---|---|---|
| B1 | Metoprolol **succinate**, including S-metoprolol succinate (730+ products) | **Prescription-only, "under review" note** | DR-1945, Sch. H no. 318 names "Metoprolol Tartrate" | Sch. H Note 2: "the salts, esters, derivatives … of the above substances" | Note 2 may or may not cover another salt of a listed salt; S-metoprolol is a single enantiomer | Covered | Covered / not covered |
| B2 | Mycophenolate **sodium** (59) | Same | Sch. H no. 340 "Mycophenolate Mofetil" | Note 2 | Same | Covered | Decision |
| B3 | Valproic acid; alendronic acid | Same | Sch. H "Sodium valproate"; "Alendronate Sodium" | Note 2 | Same | Covered | Decision |
| B4 | Eye and ear **antifungals** (fluconazole, voriconazole, natamycin) and **antivirals** (acyclovir, ganciclovir) | Natamycin treated as an antibiotic (prescription-only); others exempt as external use | Sch. H Note 2 | "ophthalmic and ear/nose preparations containing antibiotics and/or steroids" | Does "antibiotics" include antifungals and antivirals? | Decision | Include / exclude each |
| B5 | Sulfacetamide eye drops | Treated as an antibiotic (prescription-only) | Sch. H Note 2 | same | A sulphonamide, not strictly an antibiotic | Keep (cautious) | Decision |
| B6 | **Skin** antibiotics (mupirocin, fusidic acid, framycetin creams) | Prescription-only (cautious) | Sch. H Note 2 | the external-use exemption excepts only eye/ear/nose preparations | Note 2 appears to exempt skin antibiotics | Exempt, after review | Exempt / keep prescription-only |
| B7 | Hydroquinone creams | Prescription-only | Sch. H Note 4 | "steroids or Hydroquinone for topical or external use" | none known | Keep | Confirm |
| B8 | Misprints in the official text read as the substance: "Clopidogre! Bisulphate" (128), "Monteiukast Sodium" (336), "Danazole" (139), "Digoxine" (152), "N-butyI-2-cyanoacrylate" (349, not yet read) | Prescription-only | DR-1945 | the printed text | They are misprints | Keep | Confirm |
| B9 | Leading "5-"/"D-" ("5-Fluorouracil", "D-Penicillamine"); "Isosorbide Dinitrate/Mononitrate"; "Diclofenac Sodium/Potassium/Acid" | Each substance covered | DR-1945 | the printed text | Formatting | Keep | Confirm |

## C. Release type and medicine identity

| # | Item | Current classification | Source | Why it's uncertain | Proposed interpretation | Decision required |
|---|---|---|---|---|---|---|
| C1 | Duloxetine; dimethyl fumarate: delayed release when a listing doesn't say | Treated as delayed release | pharmacology (sold only as gastro-resistant capsules) | developer's statement | Keep | Confirm |
| C2 | Divalproex; mesalazine/mesalamine listings that don't state DR vs ER/PR | **Not compared** (151 products) | pharmacology | developer's statement | Keep | Confirm; name others like these |
| C3 | Proton-pump inhibitors treated as gastro-resistant when the listing doesn't say | Delayed release | rule from before Round 2 | one test case disputes it (Roles 20, rabeprazole) | Keep | Confirm |
| C4 | Telmispa H: listed as telmisartan alone | Listed as telmisartan only | catalogue | the "H" suffix often means + hydrochlorothiazide | Verify from the label | **Check a Telmispa H label** |
| C5 | Two-ingredient listings named Gold, LB, Trio or Triple | **Not compared** unless confirmed (466 products) | calibration on independent data | some are true two-drug products | Keep | Confirm; name other such words |
| C6 | Eye/ear drops vs eye-only drops of the same antibiotic | Kept apart | precaution | both are sterile ophthalmic products | Keep apart | May eye/ear be offered for eye-only? |

## D. Disputed equivalences (8 pairs)

| # | Product | StripWise says | Independent data says | Effect now | Decision required |
|---|---|---|---|---|---|
| D1 | Amide 25 Tablet (5 pairs) | amitriptyline 25 mg | amisulpride 25 mg | grouped with Tryptomer, Amitone and other amitriptyline 25 mg brands | Check the label: which drug? |
| D2 | Cipladine Ointment (3 pairs) | povidone iodine 10% w/w | povidone iodine 5% w/w | grouped with Betadine 10%, Povidot 10%, Wokadine 10% | Check the label: which strength? |

**Proposed interim action (for approval):** hold D1 and D2 back from comparisons until checked.

## E. Sign-off

| Section | Reviewer | Registration no. | Date | Signature |
|---|---|---|---|---|
| A (⚖ regulatory) | | | | |
| A11, B, C, D (pharmacist) | | | | |

## F. Added in the Stage 3 final validation (13 Dec 2026)

| # | Medicine | Current classification in StripWise | Official source | Rule | Reason uncertain | Proposed interpretation | Decision required |
|---|---|---|---|---|---|---|---|
| F1 | Nimesulide + paracetamol, plain (non-dispersible) tablets | not banned; compared | S.O. 2394(E), 02.06.2023 | "Nimesulide + Paracetamol dispersible tablets" prohibited | the order names dispersible tablets only; injection (S.O. 4393(E)) and suspension (S.O. 4413(E)) are separate orders | apply as worded: plain tablets not covered | Does S.O. 2394(E) cover plain tablets? |
| F2 | Nimesulide + paracetamol mouth-dissolving (MD) tablets (2 products) | not banned | S.O. 2394(E) | as F1 | is an MD tablet "dispersible"? | not covered | Yes / no |
| F3 | Nimesulide 200 mg dispersible (4) and MD (2) tablets | under review (no comparison) | S.O. 6091(E), 29.12.2025 | oral nimesulide above 100 mg "in immediate release dosage form" prohibited | are DT / MD "immediate release dosage forms"? | likely yes (both release at once), but held as review | Banned / not banned |
| F4 | Nimesulide in children under 12 | not applied (shown normally) | G.S.R. 82(E), 10.02.2011 | prohibited for children below 12 | an age restriction, not a product ban | add a warning on nimesulide products instead of a ban | How should it be shown? |
| F5 | Gatifloxacin "oral drops" 0.3% w/v (Biogat) | under review | G.S.R. 218(E) | gatifloxacin for systemic use (oral, injectable) prohibited | 0.3% w/v is an eye-drop strength; the name says oral | check the label | Eye drop (allowed) or oral (banned)? |
| F6 | Nano 500 mg/250 mg tablet (nimesulide 500 + paracetamol 250 as listed) | banned (over-100 mg rule) | S.O. 6091(E) | as F3 | strengths may be swapped in the source data | keep held until the label is seen | Label check |
| F7 | All 29 single-drug rules (data/curated/banned-singles.json) | 584 products held back | the 'singles' entries of the CDSCO banned list | each rule quotes its entry | applied by the developer, not a qualified reviewer | as written | Confirm or correct each rule |
| F8 | Human placental extract | under review (none found in the data) | G.S.R. 418(E) | banned except topical wound healing and injection for pelvic inflammatory disease | exceptions need product-level judgement | review each product | — |

## G. Added after the QA verdict on round 3 (23 Dec 2026)

| # | Medicine | Current classification in StripWise | Official source | Rule | Reason uncertain | Proposed interpretation | Decision required |
|---|---|---|---|---|---|---|---|
| G1 | Modified-release products with different release labels (SR, ER, XR, XL, CR, MR, PR, OD, TR, XT, Retard); 290 of 855 modified-release groups mix labels (e.g. Glycomet 500 SR with Zinimet 500 XL, Metvomin 500 XR, and the official "Prolonged release" metformin) | **Batch 4A interim:** "the same" only with the same label; other labels listed separately with "ask your pharmacist", never in a saving | IP monographs name one "prolonged-release" category; makers' labels vary | developer's precaution | labels are partly marketing; products with the same label are not proven bioequivalent either, and different labels can differ in release profile and dosing frequency | keep the interim rule until decided | May different modified-release labels be offered as the same medicine? Which, if any, should be grouped? |
| G2 | Delayed release: EC, DR and "gastro-resistant" | Treated as one type (all enteric-coated) | IP "gastro-resistant" | developer's statement | none known | keep as one type | Confirm |
| G3 | Saridon (paracetamol 250 mg + propyphenazone 150 mg + caffeine 50 mg) | **Not called banned.** Since batch 6A (27 Dec 2026, the owner's decision, not a reviewer's): a neutral note that it was prohibited in 2018 and is before the courts, and no online shop links | 2018 FDC ban notifications; CDSCO list footnote 4#: Supreme Court order of 14.02.2019, "the matter is still under examination" (recorded in data/curated/banned-fdcs.json; interim relief was reported in Sept 2018) | the court's exemption | the QA reports it "unflagged"; whether any later notification restricts it is not known to the developer | no change until decided | Is it banned or restricted today? |
| G4 | Brands whose source composition gives no salt, e.g. "Diclofenac (50mg)": 133 brands in the group "diclofenac 50 mg tablet, immediate release" | Compared as one group | the brand dataset (Kaggle, 2022) | the source lists ingredient names without the salt | diclofenac **sodium** 50 mg and diclofenac **potassium** 50 mg may both be in that group, and they are not automatically interchangeable; StripWise can't tell them apart from the source | keep comparing, pending review; search no longer offers sodium for potassium (batch 4B) | Should salt-less groups like this be held back from comparisons until labels are checked? Which ingredients need it? |
| G5 | Five "Cold" products listed with one ingredient, beside the same maker's plain product: Lupisulide Cold (nimesulide 100 mg), Cetcip Cold (cetirizine 5 mg), Cetmet Cold and Suhit Cold (cetirizine 10 mg), Ambrolite Cold (ambroxol 30 mg/5 ml) | **On hold since batch 6A** (owner's decision): not searchable, not compared | the brand dataset (2022) | none: a data question | "Cold" products usually combine a decongestant and others; the source may have dropped them | release each only when its label is seen | What does each label say? Also look at Coldnil, Coldpure, Jeevcold-L, Cetcold, Paracold (names, not a second version of a plain brand; still shown) |
| G6 | Medicines that appear to belong to a group the schedules list without naming members: `GROUPS` in src/lib/schedules.ts (hormones H 31, ergot H 178, hydroxyquinolines H 236, narcotics H 346, sulphonamides H 387, aminosalicylates H 388, phenothiazines H 397, rauwolfia H 428; hydantoins and chlorothiazide derivatives, Sch. G) | "May need a prescription: ask a doctor or pharmacist", no online shop links; never shown as Schedule H or G | DR-1945 | the group entries | membership was chosen by the developer | each is covered | Confirm or remove each. Deliberately left out: levonorgestrel and ulipristal (emergency contraception), ormeloxifene, dexchlorpheniramine, dimenhydrinate. Are they covered? |
| G7 | The same substance under another spelling than our transcription of the schedule: phenobarbitone (Phenobarbital), busulfan (Busulphan), tamoxifen ("Tamoxiten"), ornidazole ("Omidazole"), fosphenytoin ("Fossphenytoin"), fosfestrol ("Fosfestril"), flupentixol, somatropin, galantamine; and promethazine, which was named but dropped by a fault in our list builder | On the schedule named, for medicines taken internally | DR-1945 | the printed text | the misprints were read from our transcription, not checked against the PDF again | as listed | Confirm. Also: is "Primonidine Tartrate" brimonidine, "Quiniaine Sulphate" quinidine, "Octylonium" otilonium, "Oxethazaine" oxetacaine? (not applied) |
| G8 | Highest daily amounts | None held. Interim rule by the owner: above 10 tablets, capsules, sachets, vials or doses a day the app asks, and shows the cost but never a saving | none | a typing safeguard, not a dose limit | needs clinical numbers and a source for each medicine | none proposed | Which medicines need a maximum daily dose shown, and from which source? |
| G9 | All insulins (144 products since batch 11A, 115 before: human, soluble, isophane, mixtures, glargine, aspart, lispro, degludec, glulisine) | Since batch 6B (27 Dec 2026, the developer's decision, not a reviewer's): the caution "Ask your doctor before switching brands", no "best saving", no online shop links. Before, only the 38 with "soluble" in their composition had it, by mistake: they were read as dispersible | none | added on the same list as levothyroxine and warfarin | general safety knowledge, no source recorded; whether every insulin belongs here | keep the caution for all insulins | Confirm, and give a source; should insulins of the same kind from different makers be compared by price at all? 61 listed as a solution or suspension show Schedule G, the rest "an injection: needs a doctor": should all say the latter? Added in batch 11A (31 Dec 2026): insulins are now compared per ml, only with the same strength per ml. May a vial, a cartridge and a pre-filled pen of one insulin and strength stand in one list, as they do now? The official pens and cartridges also say "should be given by a health professional": is that right for insulin people inject themselves? |
