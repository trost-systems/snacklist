# Which common purchases can Snacklist show?

**21 December 2026 · Market study · rollout still open**

The library covers all 1,638 German and 1,154 English entries in the app’s dictionaries across 17 departments. The gallery groups the drawings into 20 departments, including everyday purchases outside those dictionaries. An illustration is a product type. The exact bottle someone wants can still be clearer in their own photo.

The product goal is an illustration for **at least 99.9% of common items across stores**. The production rule for video is stricter. **Every shopping item needs its own illustration**, however infrequent. Use the [shoot checklist](README.md#every-product-in-a-video-needs-its-own-illustration).

## What we measured

These are coverage checks on public samples. A hit means that the full item label resolved to a specific drawing without using a fallback or ignoring notes. We kept amounts and packaging where the original label included them. The last column comes after filling gaps, so it measures the fit to these examples. It cannot establish the success rate on an unseen shopping list.

| Sample | Before adding its missing items | After |
| --- | ---: | ---: |
| Germany, annual top 50 | 42 / 50 | 50 / 50 |
| Germany, annual and three seasonal rankings, distinct labels | 47 / 61 | 60 / 61 |
| UK, selected retail labels as published | 107 / 232 | 187 / 232 |
| UK, same selection expressed as everyday shopping names | 181 / 285 | 285 / 285 |
| Austria, supermarket labels as published | 16 / 40 | 40 / 40 |
| Austria and Germany, drugstore headings as published | 18 / 33 | 29 / 33 |
| Austria, supermarket names without pack details | 32 / 40 | 40 / 40 |
| Austria and Germany, drugstore headings separated into everyday names | 28 / 37 | 37 / 37 |

Do not add these rows together. The same product appears more than once. Some headings represent several purchases. For example, a single heading for nappies **and** wipes needs two separate illustrations. The German exception lists alternative drinks in one row. Each of the four drinks has a match on its own. Drawing the first one for the entire row would give a misleading result.

**Method.** Freeze each source and the interpretation of its labels before improving the library. Compare the same input again afterwards. The first German and UK checks used the 2,092-drawing library. The Austrian checks used the next 2,226-drawing library, before drawing its missing products. This first round ended with 2,329 drawings. We inspected the matched pictures at shopping-list size and separated cases such as cheese spread and slices, fresh and roasted chicken, and a refill and a bottle. This was an internal visual check. A name matching successfully does not prove people can identify the object without a label.

### Sources and sampling

- [kaufDA, Deutschlands Einkaufszettel](https://www.kaufda.de/insights/deutschlands-einkaufszettel/), updated June 2026. Take the published annual 50 and the summer, autumn/winter and Christmas 30 each, including repeats across seasons. Chart IDs are `4UvZu/5`, `slSDr/5`, `2feDg/5` and `FMuhZ/6`. The top 50 accounted for 2,607,619 recorded occurrences in that chart. The before match count weighted by those occurrences was 2,322,175. The final top 50 match count was 2,607,619. That measure is confined to the ranked products in an offer-focused shopping tool.
- [UK Office for National Statistics, Consumer price inflation basket of goods and services](https://www.ons.gov.uk/economy/inflationandpriceindices/datasets/consumerpriceinflationbasketofgoodsandservices), 2026 combined workbook, Annex A, CPIH and CPI. Use nonempty cells D and E in rows 4–91, 93–103, 105–118, 221–225, 227–231, 234–239, 245–249, 343–348, 374–376 and 419–425. Exclude hire, NHS prescriptions and flower delivery services. This samples food, drinks, kitchen goods, home repair, household care, pharmacy, pets and garden, stationery and toiletries. Retain the 232 labels. For a separate, editorial exercise, split combined examples into ordinary product names and drop survey qualifiers. The resulting 285 names include 160 foods, 40 drinks and 85 other purchases. They are our interpretation, without purchase weights.
- [Arbeiterkammer Wien, supermarket basket](https://wien.arbeiterkammer.at/service/presse/Micro-Warenkorb-Wien---September-2026.pdf), September 2026, PDF page 5. Take all 40 product labels in order, without the unit and price columns. Separately, keep only the text before a comma or parenthesis to test shorter names. A less specific name can produce a different drawing, such as a glass of wine instead of a bottle.
- [Arbeiterkammer Wien, drugstore comparison](https://wien.arbeiterkammer.at/service/presse/Drogeriewaren-ident-in-oesterr-u-deutschen-Onlineshops---Okt.pdf), October 2026, PDF pages 5–9. Use the 33 group headings over the 97 branded products, joining words broken across lines. For the separate shopping-name exercise, split the four combined headings, spell out the two forms of soap and shorten roll-on deodorant. All 37 resulting labels are included. Each store group is checked separately, including overlaps. The chambers’ baskets describe goods for price comparison, without frequencies.

The source material stays outside the repo. No private lists, analytics, purchase history or customer photos were used. Saved input fingerprints use UTF-8 TSV with a trailing line break. The UK editorial sheet was `9179aeea9cbd549c3e919f87673f49821acf72cfc74bbd4fa565cf547abf7243`. The two combined Austrian sheets before and after splitting were `4f04f1c45f83e7ce37de54fa6f67474cf45b277b92dded82de1c18919968a3c2` and `a666badf193fe23cd9f050982b6daec1002fcfc3f05f49467c8b196364c3a574`.

## What changed when we tried other shops

The 2,448 drawings have 18,793 exact folded names in English and German. The current [app index](../../../app/assets/market/products.txt) has SHA-256 `32f879ca7d8f6f90a6e3c2e15cd0ec65e94d2df2556d92ea10024884e796f516`. The app loads that index only when it needs an illustration. The gallery and the videos use the same IDs.

### Outside the supermarket

We froze the sources, the original text and a separate list of everyday product names before testing the 2,329 drawings. We split alternatives, removed instructions and restored store context in the everyday version. We then added tools, planting supplies, pet products and more specific grocery drawings. Scores include visual rejections at 32 px. The last column is a regression test on familiar material.

| Distinct names | First review | After revision |
| --- | ---: | ---: |
| Published US, UK and German shopping-list rankings | 45 / 46 | 45 / 46 |
| Specialist checklists, as written | 47 / 186 | 117 / 186 |
| Specialist checklists, everyday names | 71 / 221 | 220 / 221 |

We used Listonic’s top 20 each from [Germany](https://listonic.com/de/media/berichte/global-shopping-insights-report-deutschland), [UK](https://listonic.com/media/reports/global-shopping-insights-report-uk) and [US](https://listonic.com/media/reports/global-shopping-insights-report-usa), 1 June 2023 to 31 May 2024. We count row 13, *Salat*, as unresolved. The chart depicts leaves and the drawing shows a prepared salad. The revised drawings fit 59 of the 60 ranked entries including repeats.

- At the hardware store, we matched 33/46 printed and 55/55 everyday names. We used all 23 items each from Jungheinrich [Switzerland, 2020](https://www.jungheinrich-profishop.ch/wp-content/uploads/2020/12/67-JH-PROFISHOP-Download-Checkliste-Heimwerkerwerkzeug.pdf) and [UK, 2021](https://www.jungheinrich-profishop.co.uk/wp-content/uploads/2021/11/145-JH-PROFISHOP-Download-Checklist-DIY-tools.pdf).
- In the garden, we matched 57/68 printed and 75/75 everyday names. We used all 22 items on PDF p. 194 of [LENA, 2021](https://lena.sachsen-anhalt.de/fileadmin/Bibliothek/Sonstige_Webprojekte/Lena/Verbraucher/Bauherrenmappe/BHM_2021_print-komprimiert.pdf) and all 47 tools, power tools and sundries from [ecobirmingham, 2023](https://ecobirmingham.com/wp-content/uploads/2023/03/Tools_Equipment_Checklist_Community_Gardens.pdf), including repeats. The printed names *Fork* and *Trowel* produced a dinner fork and a masonry tool. We rejected both. Garden fork and garden trowel now have their own shapes.
- For pets, we matched 28/73 printed and 95/96 everyday names. We used all zooplus product entries on [cat p. 6, 2022](https://www.zooplus.de/magazin/wp-content/uploads/2022/06/zooplus-Magazin_Katzenadoptionsratgeber_optimiert.pdf) and [puppy p. 8, 2020](https://www.zooplus.de/magazin/wp-content/uploads/2020/07/zooplus_Checkliste-Welpen-Erstaustattung_DE.pdf), [Cats Protection, 2022](https://www.cats.org.uk/media/11361/cat-essentials-checklist.pdf) essentials except access to a high spot, and [Dogs Trust](https://www.dogstrust.org.uk/dog-advice/puppy/checklist) first-month house, entertainment and walkies bullets to the first stop or en dash. The only unresolved everyday name was *Zahnpflege für Hunde*, an ambiguous care category.

Store totals overlap. We count a name once across stores and keep each store’s separate result. *Zahnpflege für Hunde* could mean a brush, a tube or a chew. Each has a drawing. Keep the written name and the neutral bag when the wording leaves the choice open.

### A second sample set aside before looking up any names

This first review used the 2,438 drawings at index SHA-256 `4802598e6e277af290815bc4de9c28d4c58bc9b315695b797dc43064ed22ef18`. The final comparison includes the revised chicken thigh, ten new drawings and additional spellings. Only the first column tested unseen names.

| Distinct names | First review | After revision |
| --- | ---: | ---: |
| Instacart grocery purchases, ten printed labels | 6 / 10 | 10 / 10 |
| Same purchases without size, packaging and organic qualifiers | 7 / 8 | 8 / 8 |
| German pharmacy trade names | 1 / 12 | 1 / 12 |
| Canadian prices, headings with selling units | 0 / 110 | 0 / 110 |
| Same headings without quantities and units | 78 / 105 | 98 / 105 |

- [Pinto, 2 October 2023](https://www.datasciencegal.com/project/instacart_sql), [Instacart 2017 data](https://tech.instacart.com/3-million-instacart-orders-open-sourced-d40d29ead6f2). We took the ten prior-order products in the second ranked table. Before revision, exact matches covered 1,335,546 of those 2,323,158 occurrences. Shortening labels while keeping varieties raised that to 2,109,574. We added spellings for bagged bananas, baby spinach, Hass avocados and large lemons. Both checks now cover all ten rows. This tests just those ten popular products.
- [arznei-telegramm, October 2025](https://www.arznei-telegramm.com/de/6415/die-zwoelf-meistverkauften-arzneimittel-202425), all [12 ranked trade names](https://www.arznei-telegramm.com/images/2510/tab_2510080_02.gif), August 2024 to July 2025. Only #9 matched a compatible general object, a wound cream tube. Avoid identifying medicines from pictures. The article and its chart give different totals, so we did not estimate a volume share.
- [Statistics Canada, 2 December 2026](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1810024501), October 2026 national products in numeric coordinate order 11.1–11.110, equal weights. We removed only trailing selling units and quantities, including the bag count for tea. We rejected chicken thigh in the first review because it showed drumsticks. The corrected image has two short, broad cuts. The revised set also distinguishes fresh, frozen and canned food. It matches 103 of the 110 rows. The seven unresolved headings group alternatives, such as dry or fresh pasta. Exact matching with the selling units retained deliberately uses the stricter recording rule. The app can recognise a product followed by a comma and a note.

**Evidence.** These are small, purposefully selected examples. They cannot establish 99.9% across stores. Keep the fixed test sets for regressions and use a separate sample for a release decision. The first 14 characters of each input’s SHA-256 are below, with the original grouping, name, count and a final LF. The two specialist inputs use their individual market and store labels.

| Panel | Original text | Everyday text |
| --- | --- | --- |
| Listonic | `b55a0e7d8a30cf` | — |
| Specialist | `374795e6eab60a` | `28a53873ae6beb` |
| Instacart grocery | `0f874e0119d2a7` | `4e1e1835adfded` |
| German pharmacy | `abeb982837aee7` | — |
| Canadian prices | `272b345921b8fe` | `eecb37e0c3d84e` |

## What would count as common?

**Working proposal for review.** Count a product type as common if it appears in at least one of every 1,000 completed baskets during one full year, separately for each market and shop type. Count it once per basket. Keep different forms separate when a shopper needs to find a different object, such as frozen peas and fresh peas. Agree the countries, channels and dates before seeing the results.

Ask for aggregate counts only. Keep the original data with an independent evaluator. Freeze the eligible set, product forms, definitions, matcher and artwork first. Have three local shoppers independently name each eligible type. Check each wording with the production lookup, then review the resulting picture at 32 px in both modes. Credit a product only if all three names lead to an accurate picture. Include wrong and ambiguous matches in the denominator.

Require at least 99.9% of distinct eligible products **in each market and shop type** as well as overall. A missing shop type keeps the claim open. Report purchase frequency separately so a popular product cannot compensate for a missing object in a smaller shop. This proposed criterion needs representative basket data. [US household expenditure tables](https://www.bls.gov/cex/labstat/ce-labstat-getting-started-guide.htm) and [German retail indices](https://www.destatis.de/DE/Service/EXSTAT/Datensaetze/warengruppen-einzelhandel_methodik.html) alone cannot supply those counts and local names.

## Before releasing the system

1. Agree on a definition of “common” and record the time period, markets and store types **before** drawing to the sample. Use an independent source of aggregate product names and, where possible, counts. Include a separate shop sample for hardware, garden, pets and other thinly tested departments. Keep a second untouched sample to check the improved library.
2. Run the [offline checker](README.md#measure-coverage-before-rollout). Review the first matches with their labels hidden, then check details against the intended products. Include frequently confused pairs. Count misleading art as missing by passing the row numbers to `--reject`. Do not silently drop unfamiliar labels or ambiguous groups.
3. Report both the distinct-name rate and the share of occurrences covered, including each store’s denominator. One missing distinct name in 999 fails the target. One in 1,000 meets it. A small perfect sample is useful evidence of coverage for those names, with limited evidence about other purchases. Include the missing rows and any sampling limitations in the decision.
4. For app use, keep the bag fallback and always retain the written item name. For a video, stop if even one item lacks suitable art. Check the actual recording and the final cut including overlays.
