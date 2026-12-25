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
- **Hands-free counter.** Press the mic in Billing and keep talking: goods go on the bill as you say them, in Hindi, English or both ("do kilo chini aur teen Maggi", "Maggi hatao", "bill"). It weighs the browser's five best guesses against the shop's own goods. The same mic ticks off a delivery.
- **Automatic expiry discount.** Finds goods that will not sell before their date and cuts the price by your 30, 15 and 7 day rules, never below cost unless you allow it (`src/lib/promo.ts`).
- **Munim, the shop's helper.** Tell it what you want in your own words: bills, new stock, payments, new customers, reminders, prices, offers and buying (`src/lib/agent.ts`). It prepares each job; nothing is saved until the owner presses the button, and every job can be undone. It works on the phone without a key. With a key, sentences it does not understand go to an online model, whose answer is checked against the shop's own records.
- **Prediction.** Daily rate, weekday pattern, run-out day and expiry risk (`src/lib/predict.ts`), on the phone. The reason is always shown.
- **Reading bills.** A vision model turns a photo of a wholesaler's bill into stock lines, which the owner checks before saving. This needs a key.

To turn on bill photos and the online munim, copy `.env.example` to `.env` and add a Gemini key (has a free tier) or an Anthropic key. Google may use free-tier content to improve its products.

## Everything else in the box

- **Stores and licences.** Create a store and get a Store ID and password. Records are saved online and open on any phone. Each store has a 30 day trial, extended with a licence key.
- **Control panel** at `/#/admin`: all stores, licence dates, stop or start a store, new passwords, licence keys, messages sent. "See it with demo stores" opens it without a login, with made-up stores and the buttons off.
- **Barcodes.** Scan with the camera or a USB scanner to bill or to receive. An unknown barcode is looked up in Open Food Facts, which fills in the name and photo.
- **Offers and coupons.** Discount on any item, coupons for the whole bill or one shelf, and one message to every customer by WhatsApp or email.
- **Payment link and QR.** Every reminder carries a link that opens a UPI QR with the exact amount.

## Backend

Neon Postgres holds `stores`, `customers`, `sessions`, `licenses`, `messages` and `usage` (`server/schema.sql`). The API is `api/store.js`, `api/agent.js` and `api/read-bill.js`. Passwords are salted with scrypt, sessions are HttpOnly cookies stored as hashes, sign-in locks after 8 wrong tries, and messages can only go to customers saved in that store.

## Put it online

Every push to `main` on GitHub is published to the live site by Vercel.

To host your own copy: It is ready for Vercel: import the folder, keep the Vite defaults and add the key under Environment Variables if you want bill photos and the online munim. The files in `api/` become serverless functions. Microphone access and offline use need HTTPS, which Vercel provides.

Anyone with the link can use the AI on your key, so set a spending limit.

## Keys

Everything works without these except the row's own feature.

| Key | Turns on | Where from |
|---|---|---|
| `DATABASE_URL` | Store login, online records, control panel | Neon |
| `ADMIN_PASSWORD` | The real control panel | Make one up |
| `GEMINI_API_KEY` or `ANTHROPIC_API_KEY` | Bill photos, free-form questions | Google AI Studio (free tier) or Anthropic |
| `NVIDIA_API_KEY` | Free-form questions, when neither key above is set. No bill photos | build.nvidia.com |
| `RESEND_API_KEY`, `EMAIL_FROM` | Reminders and offers by email, all at once | Resend. Needs a domain you own |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID` | WhatsApp to all customers without pressing send | Meta WhatsApp Business Platform. Meta charges per message |

WhatsApp needs two templates approved by Meta, in English (`en`) and Hindi (`hi`), each with three values: `khata_reminder` (customer, shop, amount) and `shop_offer` (customer, shop, offer). Without the WhatsApp keys, the app writes each message and the owner presses send. Automatic reminders go out between 9 am and 8 pm while the app is open. Email and WhatsApp sending have not been tried with real accounts.

## Known limits

- With a store account, records are saved online. If two phones sell at the same moment, both sets of sales are kept, but a change to the same item or customer keeps the later phone's version, and a bill cancelled on one phone can come back from the other.
- Voice was tested with a stand-in microphone, not in a noisy shop.
- Speech needs Chrome or another browser that supports it, and usually the internet. Typing always works.
- The app cannot see UPI payments. The owner confirms them.
- Starter prices are examples.
- Product photos come from open collections (see `public/credits.html`), so a pack may differ from the one on your shelf. Replace any of them under Stock, item, Change.

## Three-minute demo

1. Open the demo shop, no login. Home shows what is running out, expiring and owed.
2. Billing: scan a Maggi packet, then press the mic and say "do kilo chini aur teen Parle-G". Take cash.
3. Offers: show the automatic expiry discounts. Make coupon DIWALI10 and press Tell customers.
4. Stock, Buying list, Add all, Check what has come: speak or scan and watch the ticks.
5. Khata: send a reminder and open its payment link to show the QR with the amount.
6. Munim: "biscuit par 10% discount", "aaj kya karna hai".
7. Settings, leave the demo, Create store: show the Store ID. Then open the control panel.

## Documents

[Market research](docs/01-market-research.md), [PRD](docs/02-prd.md), [Design and AI-slop list](docs/03-design.md)
