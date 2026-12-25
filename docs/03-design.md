# Design

## 1. AI-slop list: what we do not do

Drawn from published lists ([Supercharge](https://supercharge.design/blog/60-signs-of-ai-slop-in-ui-design), [925 Studios](https://www.925studios.co/blog/ai-slop-design-tells)) and our own review.

| Area | Banned | Instead |
|---|---|---|
| Colour | Purple, indigo or blue gradients | Flat colour; light and shade only on the packs themselves |
| Colour | Cream paper with terracotta | White shelves on a light grey floor |
| Colour | Near-black with one neon accent | Light screen, readable in daylight |
| Colour | Colour as decoration | Each colour has one meaning |
| Type | Inter, Poppins, Space Grotesk | Anek, drawn for Indian scripts |
| Type | Tiny grey text, monospace labels | 16px minimum for reading, dark ink |
| Type | ALL-CAPS label above each heading | One heading, no label |
| Layout | Hero, subtitle, two buttons, three cards | Opens on today's work |
| Layout | Bento grids, rows of KPI tiles | One panel with today's money |
| Layout | Cards inside cards | Plain lists with a line between rows |
| Parts | Same radius and soft shadow on everything | No soft shadows on cards; round only for the mic |
| Parts | Emoji or sparkle icons | Real product photos, or the owner's own |
| Parts | Coloured left border on cards | None |
| Parts | Arrows on buttons, decorative pills and dots | Buttons say what they do |
| Parts | "AI-powered" badges | The reason is written next to the suggestion |
| Motion | Fade-up on scroll, bouncing, glow | Only sheets opening and the mic listening |
| Copy | "Supercharge your business" | "Sugar will run out tomorrow. Buy 15 kg." |
| Copy | Invented statistics | Only the shop's own numbers |

## 2. The idea

The first version used hanging sachet strips and shelf drawings. The owner rejected it and asked for the look of a big store such as DMart. This version follows how large Indian grocery stores are laid out, with its own name, logo and pictures.

The owner then found the second version generic: drawn packs, white boxes on grey, one green for everything. The third version changes three things.

- **Real goods.** Photos of the actual packs, cut out from their backgrounds. They are the most colourful thing on the page, so the rest stays plain.
- **Each aisle has a colour.** The tile behind a product tells you where it sits: biscuits, ration, dairy, drinks, washing, the rest. The colour is the same on Home, in Billing and in lists.
- **No boxes around boxes.** Goods and lists sit straight on white. A filled area means a place (an aisle) or a job (the yellow strip).

Billing stays a counter: categories on the left, goods in the middle, bill on the right (a bar at the bottom on a phone).

## 3. Colour

| Name | Hex | Only used for |
|---|---|---|
| Bottle green | `#12372A` | Shop header, main buttons, current page |
| Marigold | `#FFC220` | The next thing to press: Add, New bill, munim, due reminders |
| Red | `#C4201F` | Money owed, out of stock, price cuts |
| Ink | `#14261D` | Text |
| Aisles | `#FFDFA6` `#EFDDB8` `#C9E3F6` `#F9CDBB` `#D3D7F7` `#D5E6BA` | Behind goods |

Colour never works alone. A word or number always says the same thing.

## 4. Type

**Anek Devanagari**, by Ek Type, one variable family covering Hindi and English. Prices are the heaviest text on a card. Bundled with the app, so it loads offline.

## 5. Layout

```
Phone, billing                Desktop, billing
+------------------+          +-----+--------+----------------+---------+
| Search           |          | nav | Search                  | Bill    |
+-----+------------+          |     +--------+----------------+         |
| cat | [card][card]|         |     | cat    | [card] [card]  | Total   |
| cat | [card][card]|         |     | cat    | [card] [card]  | [Cash]  |
| cat |            |          |     | cat    |                | [UPI]   |
| Rs 50  View bill |          | mic |        |                | [Khata] |
+------------------+          +-----+--------+----------------+---------+
| Home Billing (mic) Stock Khata |
+------------------+
```

## 6. Floor

Touch targets at least 44px. Text at least 15px, contrast at least 4.5:1. Visible focus. Reduced motion respected. No sideways page scroll at 360px.
