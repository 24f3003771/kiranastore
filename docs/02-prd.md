# PRD: Ladi, a shop helper for kirana owners

The app works like a big store's counter: categories, product cards and a bill.

## 1. Goal

Replace the notebook for stock, daily sales and customer credit, and tell the owner what needs doing today.

**User.** A shop owner, 35 to 60, working alone or with family, 12 or more hours a day. Uses WhatsApp and UPI on an Android phone. Reads Hindi, some English. Often has one hand free and a customer waiting.

**Not for now.** GST filing, staff accounts, home delivery, several shops, accounts syncing across devices.

## 2. Principles

1. Faster than the notebook.
2. Pictures and numbers before words.
3. The app adds up; the owner decides.
4. Nothing is final. Everything can be undone.
5. Works offline.

## 3. Features

### P0: must work

| # | Feature | Done when |
|---|---|---|
| 1 | **Today** | Shows money sold today and three sections: running out, expiring soon, payments due. Each has a reason and one action |
| 2 | **Sell by tapping** | Goods stand on shelves as pictures. Tapping adds one. Three taps complete a sale |
| 3 | **Sell loose goods** | Sugar, dal and oil sell by weight or by rupees |
| 4 | **Sell by speaking** | "do kilo chini aur ek Parle-G Ramesh ke khate mein" fills the bill and picks the customer. The owner checks it before saving |
| 5 | **Take payment** | Cash, UPI (QR with the amount) or khata |
| 6 | **Stock** | Falls with each sale, oldest expiry first. Shows days left |
| 7 | **Stock came in** | Tap, speak or photograph the bill |
| 8 | **Khata** | Balance per customer, how old it is, full history, part payments |
| 9 | **Reminder** | Each customer has a number and a reminder every 3, 7 or 15 days. The app lists who is due and opens WhatsApp with the message ready. A promised date is respected. With WhatsApp Business connected, it sends without a press |
| 10 | **Hindi and English** | Switchable at any time |
| 11 | **Undo** | On every sale, payment and stock change |

### P1: makes it better

| # | Feature | Done when |
|---|---|---|
| 12 | Buying list | Quantities worked out from sales; sent to the wholesaler on WhatsApp |
| 13 | Expiry rescue | Says how many packs will be left unsold and suggests a price at or above cost |
| 14 | Munim | One chat for everything: bills, stock, payments, customers, reminders, prices, offers, and "what should I do today?". It proposes, the owner approves |
| 14b | Ask the shop | "Aaj kitna bika?" or "Kisko paise dene hain?" is answered from the shop's own data |
| 15 | Close the day | Compares the cash box with what the app expects |
| 16 | Backup | Save and restore a file |
| 17 | Sample shop | A filled shop to try before starting your own |

### Added on 25 December 2026

| # | Feature | Done when |
|---|---|---|
| 18 | Store ID and password | A store opens on a second phone with its customers and stock |
| 19 | Licences and control panel | The software owner can see, extend, stop and reset any store |
| 20 | Barcode | A known pack goes on the bill in one scan; an unknown one opens a filled form |
| 21 | Hands-free voice | Several goods can be added, removed and billed without touching the screen |
| 22 | Delivery checklist | Ordered goods are ticked by voice, scan or hand; what did not come stays on the list |
| 23 | Automatic expiry discount and coupons | Prices follow the owner's rules; a coupon works at billing |
| 24 | Offers to all customers | One message by WhatsApp or email; people who said no are left out |
| 25 | Payment QR in reminders | The customer sees the exact amount |

## 4. Where AI is used

| Job | Method | Internet |
|---|---|---|
| Hear speech | Browser speech recognition, Hindi or Indian English | Usually needed |
| Understand a sentence | Our own parser for Hindi, English and mixed speech, with fuzzy item and name matching | No |
| Predict run-out | Recent sales weighted higher, adjusted for the day of the week | No |
| Expiry risk | Prediction compared with days left, batch by batch | No |
| Do jobs from a sentence | The munim turns it into actions, each with its own button and undo | No |
| Free-form questions | Gemini or Claude, given stock, sales and balances but no phone numbers; its actions are checked against the shop's records | Yes, and an API key |
| Read a wholesaler's bill | Vision model (Gemini or Claude) through our server | Yes, and an API key |

A model never changes stock or money by itself. It proposes; the owner approves. Without a key, everything works except bill photos and free-form questions.

## 5. Rules for numbers

- **Daily rate** = average daily sales over 28 days, with the latest 7 days weighted double, multiplied by a weekday factor between 0.6 and 1.6.
- **Days left** = walk forward from today, subtracting each day's expected sale, until stock is gone.
- **Buy now** when days left is 3 or fewer (sooner for milk, which cannot be stocked ahead).
- **How much to buy** = 7 days of expected sales plus 1 day spare, less stock in hand, rounded up to a normal pack. Goods that spoil sooner are bought only for as long as they keep: milk for 2 days, bread for 4.
- **Sell soon** when a batch expires within 15 days and expected sales will not clear it. Batches that will sell in time are not flagged.
- **Ask for money** when the oldest unpaid credit is over 15 days old, or a promised date has passed. Payments clear the oldest credit first.
- New shops with less than 5 days of sales use a minimum quantity instead of a prediction.

## 6. Main flow

Customer asks for goods → tap pictures or speak → total → cash, UPI or khata → saved, with Undo on screen.

## 7. How we would know it works

- A new user records a sale within one minute, without help.
- A repeat sale of three items takes under 10 seconds.
- An owner still uses it on day 14.
- Credit older than 30 days falls.

## 8. Risks

| Risk | Response |
|---|---|
| Owner skips small sales, so stock drifts | One-tap stock correction |
| Speech is misheard in a noisy shop | The bill is shown before saving; typing always works |
| Phone is lost | Sign in on another phone; a backup file is an extra copy |
| A reminder goes to someone twice or too often | The day is saved before sending; one reminder per period; sample customers never get one |
| Someone else sends from the shop's WhatsApp number | Sending needs the store's login, a running licence, and only reaches its saved customers |
| Bill photo contains private data | Sent only when the owner takes a photo; our server stores nothing |
