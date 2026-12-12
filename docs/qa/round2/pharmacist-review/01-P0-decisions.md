# Review package, part 1: P0 safety decisions that need a qualified reviewer

**Status: NOT REVIEWED.** Everything below was prepared by the developer's AI assistant from the official texts it
cites. A registered pharmacist (and, for items marked ⚖, a regulatory reviewer) must confirm or correct each
item. Nothing here is a professional validation until they have signed it off in section 6.

---

## 1. Category (class) bans: which substances count as members

The rules are in `data/curated/banned-classes.json`. Each one points to an official entry on CDSCO's consolidated
list of prohibited FDCs (22.11.2021), which supplies the notification and date. The **member lists are the
developer's**, taken from WHO ATC classes. Please check each list.

| Notification | Category (official wording, shortened) | Members used by StripWise | Treated as |
|---|---|---|---|
| G.S.R. 170(E) | Haloperidol + any anticholinergic incl. propantheline | trihexyphenidyl (benzhexol), biperiden, procyclidine, benztropine, propantheline | banned |
| G.S.R. 170(E) | Nalidixic acid + any anti-amoebic incl. metronidazole | metronidazole, tinidazole, ornidazole, secnidazole, nimorazole, diloxanide, teclozan, emetine | banned |
| G.S.R. 170(E) | Phenobarbitone + any anti-asthmatic | salbutamol, levosalbutamol, terbutaline, bambuterol, formoterol, salmeterol, theophylline, aminophylline, etofylline, doxofylline, orciprenaline, ephedrine, montelukast, ipratropium | banned |
| G.S.R. 69(E) | More than one antihistamine | the R06A list in the file (cinnarizine and hydroxyzine left out: ATC N07CA / N05BB) | banned |
| G.S.R. 290(E) | Salbutamol or any other bronchodilator + centrally acting antitussive and/or antihistamine | bronchodilators: R03 list; antitussives: codeine, dextromethorphan, pholcodine, noscapine, dihydrocodeine, hydrocodone | banned |
| G.S.R. 290(E) | the same, with ephedrine or pseudoephedrine as the "bronchodilator" | — | **review**: is a decongestant "any other bronchodilator"? |
| G.S.R. 255(E) | Corticosteroids + any other drug, for internal use (except MDI/DPI, and tamsulosin + deflazacort) | systemic H02AB steroids | banned for oral forms; **review** for injections ("internal use"?) |
| G.S.R. 1057(E), 793(E) | Chloramphenicol / hydroxyquinolines + any other drug, internal use | — | banned for oral and parenteral forms only |
| G.S.R. 578(E) | Vitamins + analgesics | B-vitamins, C, D3 × paracetamol, aspirin, analgin and common NSAIDs | **review** |
| G.S.R. 702(E) | Vitamin B1 + B6 + B12 for human use | thiamine/benfotiamine + pyridoxine + cyanocobalamin/methylcobalamin | **review**: current status and scope ⚖ |
| G.S.R. 395(E) | Antitussive + antihistamine "having high atropine-like activity" in expectorants | — | **review**: which antihistamines qualify? |
| G.S.R. 731(E) | Antidiarrhoeals with kaolin, pectin, attapulgite or activated charcoal | — | **review**: is the product an antidiarrhoeal? |
| G.S.R. 999(E) | H2 antagonists + antacids, except DCGI-approved combinations | — | **review**: approval status ⚖ |
| G.S.R. 603(E) | Metoclopramide + systemically absorbed drugs (except aspirin/paracetamol) | — | **review** (e.g. metoclopramide + simethicone) |
| G.S.R. 100(E) | Rifampicin + isoniazid + pyrazinamide outside the stated daily doses | — | **review** |

**What "review" does in the app:** the product is still listed, but StripWise shows no alternatives, no savings and
no online sellers for it, with a neutral note that the question is with a qualified reviewer. It does not call the
product banned.

**Questions for the reviewer:**

1. Is each member list right? Should any substance be added or removed?
2. For each "review" row: banned, not banned, or banned only in some forms or strengths?
3. ⚖ **Flupentixol + melitracen** (G.S.R. 377(E) and 498(E)) is "in force" on the CDSCO list, and the app treats it
   as banned. That takes 85 products out of comparisons. Is there a court order staying it?
4. ⚖ Is **vitamin B1 + B6 + B12** (G.S.R. 702(E), 1999) still in force, and does it cover products with other
   vitamins added (for example Neurobion Forte or Becosules)?

## 2. Specific bans: the form and strength readings

The app now treats these as the same dosage form when applying a specific ban:

- **oral liquids:** syrup, suspension, oral solution, liquid, emulsion and oral drops;
- **parenteral:** injection and infusion.

For liquids, a strength in a notification is compared per ml, per 5 ml and per 10 ml.

**Question:** a notification names one form, for example "Ofloxacin + Ornidazole **Suspension**" (S.O. 4684(E)).
Is it right to apply it to the same combination sold as a **syrup**, and an injection ban (S.O. 4703(E)) to the
**infusion**?

## 3. Schedule H Notes 2 and 4

The app's rule for creams, gels, ointments, drops and sprays:

- **Exempt from H/G** (shown as "Usually yes, in this form") **unless**:
  - (Note 2) it contains an antibiotic or a steroid. This applies to eye, ear and nose preparations, and for now
    also to skin preparations (see question 3);
  - (Note 4) it is a topical steroid or hydroquinone.
- Antibiotics and steroids are recognised by name patterns plus explicit names: amikacin, framycetin, bacitracin,
  gramicidin, ozenoxacin, retapamulin, natamycin, loteprednol, difluprednate, fluorometholone, flunisolide,
  halcinonide and rimexolone.

**Questions:**

1. Note 2 says "antibiotics". Do eye or ear **antifungals** (fluconazole, natamycin, voriconazole) and **antivirals**
   (acyclovir, ganciclovir) count? Today natamycin counts (it is a polyene antibiotic); the others do not.
2. Is **sulfacetamide** eye drop an "antibiotic" for Note 2? It is treated as one now.
3. **Skin antibiotics** (mupirocin, fusidic acid, framycetin creams): Note 2 seems to exempt them, because only eye,
   ear and nose preparations are excepted. The app still shows them as prescription-only, the safe direction, until
   you confirm. Should they be shown as exempt?

## 4. Route (where the medicine is used)

The app now treats the route stated on a label as part of the medicine. These are always kept apart:

- eye, ear, eye/ear and nose drops;
- vaginal products and skin products;
- dental or oral gels and skin gels;
- eye ointments and skin ointments.

Drops whose label states no route are not compared at all.

**Question:** an **eye/ear** drop and an **eye-only** drop of the same antibiotic and strength are kept apart, as a
precaution. Would you allow an eye/ear product to be offered as an alternative to an eye-only one, given both are
sterile ophthalmic preparations?

## 5. Possible combinations listed as one ingredient

- **Telmispa H**: listed as telmisartan alone, but an "H" suffix often means hydrochlorothiazide. Independent data
  shows that suffixes on single-ingredient listings almost never hide a combination (0 of 72 checked), so the app
  does not hold these back. Please confirm Telmispa H's composition from its label.
- Two-ingredient listings under names with **Gold, LB, Trio or Triple** are now held back unless confirmed. Examples:
  Rosutor Gold, Unistar Gold, Augpen LB.
- A wider list (Plus, DS, Kit, LS, MV and others) was tried and then dropped. On the independent data, it never
  caught a real three-ingredient product among rows whose name strengths already matched, and it would have held back
  about 3,900 correct products.
- **Question:** do you know other name words that usually mean a third ingredient the listing leaves out?

## 5a. Disputed equivalences (independent data disagrees with StripWise)

After stage 1, the independent cross-check disagrees on 23 pairs. 15 are errors in the independent data:

- it lists "Isox 40mg Tablet SR" as ritodrine 40 mg, but the name and form are isoxsuprine, and ritodrine isn't
  sold as 40 mg SR;
- it lists Lethyrox 125 as 12.5 mcg, a strength that doesn't exist.

These 8 pairs remain **disputed** and are counted as errors until a pharmacist checks the labels:

| Product | StripWise says | Independent data says | Grouped with |
|---|---|---|---|
| Amide 25 Tablet | amitriptyline 25 mg | amisulpride 25 mg | other amitriptyline 25 mg brands (Tryptomer, Amitone ...) |
| Cipladine Ointment | povidone iodine 10% w/w | povidone iodine 5% w/w | Betadine 10%, Povidot 10%, Wokadine 10% |

## 5b. Products currently "under review" (listed, never compared)

| Notification | Products |
|---|---|
| G.S.R. 290(E): ephedrine-type decongestant + antihistamine | 12 (e.g. Lorfast D, CZ L, Ratifed) |
| G.S.R. 702(E): vitamins B1 + B6 + B12 | 3 (Neurobion Forte, Becosules, a thiamine/pyridoxine/cyanocobalamin injection) |
| G.S.R. 603(E): metoclopramide + simethicone | 2 (Maxeron MPS, Perinorm MPS) |
| G.S.R. 731(E): activated charcoal in a digestive-enzyme tablet | 1 |

---

## 6. Sign-off

| Item | Reviewer decision | Name, registration no. | Date |
|---|---|---|---|
| 1. Category member lists | | | |
| 1. "Review" categories | | | |
| 1.3 Flupentixol + melitracen ⚖ | | | |
| 1.4 B1 + B6 + B12 ⚖ | | | |
| 2. Form families | | | |
| 3. Note 2 / Note 4 rule | | | |
| 4. Route policy | | | |
| 5. Combination listings | | | |
