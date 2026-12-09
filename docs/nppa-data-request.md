# Draft: data request to NPPA (Pharma Sahi Daam)

Not sent. For the project owner to review, edit and send from their own email. Find the current address on
nppaindia.nic.in (Contact Us / Monitoring & Enforcement or IT division). Nothing may be used until NPPA replies in writing.

**Why this request:** StripWise's branded-product data comes from a community dataset recorded in November 2022. It has
two gaps that only an official source can close:

1. **Missing brands.** 41 of 91 popular brands we tested aren't in it. Examples: Disprin, Saridon, Digene, Gelusil,
   Shelcal and Becosules. People search for exactly these.
2. **Combinations we can't confirm.** The dataset records at most two ingredients per product. So a three-ingredient
   medicine (for example aceclofenac + paracetamol + serratiopeptidase) can appear as two. To avoid calling two
   different medicines "the same", StripWise holds back every combination whose name doesn't confirm its strengths.
   That is 40,667 products, Combiflam among them.

NPPA's Pharma Sahi Daam already shows the brand name, complete composition and MRP for medicines sold in India. That is
exactly what fixes both gaps.

---

**Subject:** Request for access to Pharma Sahi Daam brand, composition and MRP data for a free public-interest price-comparison tool

Dear Sir/Madam,

I am building StripWise (https://stripwise-info.vercel.app), a free, non-commercial, open-source web tool. It helps
people compare the price of the medicine on their strip with products that have exactly the same composition, strength,
form and release type, including Jan Aushadhi generics. It shows no advertising, sells nothing and collects no personal
data. It never tells anyone to switch medicine: it always says to ask a doctor or pharmacist.

Pharma Sahi Daam shows each brand's composition and MRP, which is the information people need to compare prices. I
would like to ask whether NPPA could share this data with the tool, for example as:

- a periodic file (CSV or Excel) of brand name, manufacturer, complete composition with strengths, dosage form, pack
  size and MRP; or
- read access to an API or data feed, if one exists or is planned.

I would use the data only to show same-composition price comparisons, with:

- a prominent acknowledgement of NPPA / Pharma Sahi Daam as the source, and the date the data was taken;
- a link to Pharma Sahi Daam for the official, current price;
- a clear statement that the tool is independent and not affiliated with or endorsed by NPPA;
- no alteration of compositions or prices;
- any conditions NPPA sets on attribution, refresh frequency or redistribution.

The complete composition matters most. The community data the tool uses today records at most two ingredients per
product. To avoid calling two different medicines "the same", the tool must hide thousands of combination products. The
official record would let it include them safely.

Code (open source): https://github.com/vaishnav1906/stripwise

I would be grateful to know whether this is possible, under what terms, or whom I should contact.

Thank you for your time,
[Name]
[Contact]
