# Market research: the small kirana shop

Researched 25 December 2026. Desk research only: no shop owners were interviewed. Section 7 lists what to ask them.

## 1. The short version

- Kiranas still sell most of India's groceries, but they are under pressure and run on thin margins.
- The tools on the market split the job. Khata apps handle credit. Billing apps handle GST and stock. The owner in our brief needs stock, sales, expiry and credit in one place.
- The barrier is effort more than price. The app has to be faster than the notebook at the counter, or it will not be used.
- Voice, pictures and numbers suit this user better than forms and menus.

## 2. The market

| Fact | Source | How far to trust it |
|---|---|---|
| Kiranas held about 91% of grocery in 2025, forecast to be 86% by 2030 | [RedSeer, via The Tribune](https://www.tribuneindia.com/news/business/indias-mass-grocery-continues-to-rely-on-kiranas-report/) | Consultancy estimate |
| About 2 lakh kiranas closed in a year | [AICPDF, via Business Standard](https://business-standard.com/industry/news/quick-commerce-led-to-closure-of-200-000-kirana-stores-retailers-body-124103000841_1.html) | Trade body's claim, not independently verified |
| Up to 18.5 lakh could close by 2030-31 | [FRAI, via Business Today](https://www.businesstoday.in/india/story/18-5-lakh-kirana-shops-at-risk-of-closure-by-2031-warns-retailers-body-572242-2026-12-09) | Lobby forecast |
| 25 to 40% of a shop's transactions are on credit | OkCredit estimate, quoted in our search results | Company estimate; counts transactions, not rupees |
| About 33% of surveyed customers regularly use store credit | Flourish, Bain and 60 Decibels, four emerging markets | Survey, not India only |
| 26% of 200 kirana owners found new tools hard to learn; 16% named cost | [Flourish Ventures, via ThePrint](https://theprint.in/ani-press-releases/retails-digitization-boom-is-not-leaving-kirana-stores-behind/1145138) | Small survey, press release |

## 3. What the evidence says about the owner

- **Text is the obstacle.** A Microsoft Research study across four countries found text interfaces unusable for first-time low-literacy users, and error-prone even for literate beginners ([Medhi et al., 2011](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/ToCHI2711_Medhi.pdf)).
- **Numbers are fine.** The same group's earlier work found numerals acceptable where text was not, and recommended semi-abstract drawings and voice feedback ([Text-Free UI](https://courses.cs.washington.edu/courses/cse490d/09au/papers/Text-FreeUI.pdf)).
- **Keep it flat.** A later study suggests straight lists over nested menus ([navigation study](https://www.microsoft.com/en-us/research/?p=287)).
- **Hindi voice is familiar.** Google has described Hindi as the second most used Assistant language. That figure is from 2019-20.

## 4. The three problems

**Items run out without warning.** The notebook records what came in and what sold, but nobody adds it up. The owner needs to know what will run out before the next trip to the wholesaler, and how much to buy.

**Items expire on the shelf.** Dates sit on the packs, at the back of the shelf. The loss is avoidable only while there is still time to sell, discount or return the pack. Return terms vary by distributor, so the app should warn early and let the owner decide.

**Pending payments are forgotten.** The amount is written down, but the notebook never reminds anyone. Asking a neighbour for money is also awkward, so a polite ready-made message matters as much as the number.

We found no reliable published figure for stockout or expiry losses in kiranas. We do not quote one anywhere in the product or pitch.

## 5. Competitors

| | Khatabook / OkCredit | Vyapar / myBillBook | Notebook | Gap we take |
|---|---|---|---|---|
| Main job | Credit ledger, reminders | GST billing, accounts, stock | Everything | One daily routine |
| Speed at the counter | Credit entries only | Forms, item search | Very fast | Tap a picture or speak |
| Tells you what to buy | Not its main job | Low-stock limits you set | No | Works out the limit from sales |
| Expiry | Not its main job | Varies by product and plan | No | Warns while there is time to act |
| Setup | Light | Item master, tax details | None | Tap the goods you sell |
| Price | Free to start | Paid plans; one listing shows myBillBook at Rs 3,490 a year and up | Rs 40 | Free |

Based on comparison and vendor pages ([Techjockey](https://www.techjockey.com/compare/khatabook-vs-mybillbook-accounting-software-vs-okcredit), [Capterra](https://www.capterra.com/compare/180579-202732/Vyapar-vs-FloBooks)), not hands-on testing. Reviewers mention limits on [sending reminders and recovering data after losing a phone](https://www.g2.com/products/khatabook/reviews).

## 6. What this means for the product

1. A sale must take fewer than five seconds: tap pictures or say one sentence.
2. Selling by rupees ("20 ka chini") has to work, because loose goods are sold that way.
3. The app does the thinking and shows a short list of jobs, each with one button.
4. Every suggestion gives its reason in one line, so the owner can disagree.
5. It must work with no internet and no account.
6. Every action can be undone. Fear of breaking something stops people using software.
7. Credit reminders go through the owner's own WhatsApp, and the owner presses send.

## 7. To check with real owners

- Do they record every sale, or only a daily total? If only a total, stock numbers will drift and need quick correction.
- How do they decide what to buy today?
- Which distributors take back expired goods, and how early?
- Would they send a WhatsApp reminder to a neighbour?
