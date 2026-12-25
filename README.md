# Ladi

**Live: https://ladi-kirana.vercel.app**

A shop helper for small kirana owners. It replaces the notebook for stock, daily sales and khata, in Hindi and English, on a phone.

It looks and works like a big store: categories down the side, product cards with the price and an ADD button, and a billing counter. Home shows what is **running out**, what is **expiring soon** and whose **payment is due**.

## Run it

```
npm install
npm run dev        # http://localhost:5173
npm test           # logic tests
npm run build && npm start
```

Choose **Look around a sample shop** to see it with 35 days of made-up sales.

## What it does

| Owner's problem | What Ladi does |
|---|---|
| Items run out without warning | Learns how fast each item sells, says how many days are left and how much to buy, and sends the list to the wholesaler on WhatsApp |
| Items expire on the shelf | Flags only the packs that will not sell in time and suggests a price that still covers cost |
| Pending payments are forgotten | Keeps a khata for each customer, shows how old the money is, and says when each customer's reminder is due (every 3, 7 or 15 days). The WhatsApp message is ready with the name and amount |
| No time, not good with technology | Tap pictures or say "do kilo chini Ramesh ke khate mein". Everything can be undone |

It also sells loose goods by weight or rupees, shows a UPI QR with the amount, checks the cash box at closing, and saves a backup file.

## Where the AI is

- **Understanding speech and typing.** The browser turns speech into text. Ladi's own parser (`src/lib/parse.ts`) understands Hindi, English and mixed sentences, on the phone.
- **Munim, the shop's helper.** Tell it what you want in your own words: bills, new stock, payments, new customers, reminders, prices, offers and buying (`src/lib/agent.ts`). It prepares each job; nothing is saved until the owner presses the button, and every job can be undone. It works on the phone without a key. With a key, sentences it does not understand go to an online model, whose answer is checked against the shop's own records.
- **Prediction.** Daily rate, weekday pattern, run-out day and expiry risk (`src/lib/predict.ts`), on the phone. The reason is always shown.
- **Reading bills.** A vision model turns a photo of a wholesaler's bill into stock lines, which the owner checks before saving. This needs a key.

To turn on bill photos and the online munim, copy `.env.example` to `.env` and add a Gemini key (has a free tier) or an Anthropic key. Google may use free-tier content to improve its products.

## Put it online

Every push to `main` on GitHub is published to the live site by Vercel.

To host your own copy: It is ready for Vercel: import the folder, keep the Vite defaults and add the key under Environment Variables if you want bill photos and the online munim. The files in `api/` become serverless functions. Microphone access and offline use need HTTPS, which Vercel provides.

Anyone with the link can use the AI on your key, so set a spending limit.

## Reminders that send themselves

Without any setup, the app says which reminders are due and writes them; the owner presses send in WhatsApp. WhatsApp allows sending without a press only through its Business Platform. To connect it:

1. In Meta's developer site, set up WhatsApp and get a phone number ID and a permanent token.
2. Create a template named `khata_reminder` with three values, in English (`en`) and Hindi (`hi`). For example: "Namaste {{1}}, this is {{2}}. {{3}} is pending on your khata." Wait for approval.
3. Set `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`, `WHATSAPP_TEMPLATE` and a `REMIND_PIN` you make up, then deploy again.
4. Type the same PIN in the app under Settings.

Due reminders then go out between 9 am and 8 pm while the app is open on the owner's phone. Meta charges for these messages. This path has been tested against a stand-in, not a real WhatsApp Business account.

## Known limits

- Records live on one phone. There is no cloud sync; use the backup file.
- Speech needs Chrome or another browser that supports it, and usually the internet. Typing always works.
- The app cannot see UPI payments. The owner confirms them.
- Starter prices are examples.
- Product photos come from open collections (see `public/credits.html`), so a pack may differ from the one on your shelf. Replace any of them under Stock, item, Change.

## Three-minute demo

1. Open the sample shop. Tap the yellow strip: the munim has today's jobs ready. Approve the buying list.
2. Under Expiring soon, tap Put on offer. Read the reason and set the lower price. The offer price now shows in Billing.
3. Press the mic and tell the munim: "do kilo chini aur ek Parle-G Ramesh ke khate mein". Write it on khata.
4. Ask: "aaj kitna bika?"
5. Open the buying list, add all, and send it on WhatsApp.
6. In Khata, add a customer with a number and an old balance, then send the reminders that are due.
7. Switch to Hindi, turn on flight mode and make another sale.

## Documents

[Market research](docs/01-market-research.md), [PRD](docs/02-prd.md), [Design and AI-slop list](docs/03-design.md)
