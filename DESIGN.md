# Billicious design

Wise's clarity with a cat in it. Shared by the web app and, later, Android. On the web the values live in `web/src/styles.css`; use the names, not the hex codes.

## Principles

1. **One loud thing per screen.** The balance card or a big headline carries the personality. Everything around it is quiet.
2. **Say who owes whom in words.** Color supports the words and never replaces them.
3. **Billi reacts to the money.** The cat appears where it has an opinion: a balance, an empty list, an error. Never as decoration and never as someone's avatar.

## Color

| Name | Light | Dark | Use |
|---|---|---|---|
| `background` | `#ffffff` | `#121511` | page |
| `card`, `muted` | `#edefec` | `#282b27` | cards, round back and close buttons |
| `foreground` | `#0e0f0c` | `#f1f3ee` | text |
| `muted-foreground` | `#565a51` | `#a9afa3` | second lines |
| `primary` / `lime` | `#9fe870` | same | main actions, always with `forest` on top |
| `forest` | `#163300` | same | text on lime; background when you owe |
| `secondary` | `#e2f6d5` | `#23390f` | second-choice buttons |
| `positive` | `#2f5711` | `#9fe870` | you lent, you're owed |
| `destructive` | `#a8200d` | `#ffa695` | a balance you still owe, errors, deleting |

Past expenses you borrowed in stay in text color, with the words "you borrowed". Red is for what is still open.

Lime is a fill, never text on white: it can't be read there. Links are normal text with a lime underline.

Category circles are pastel with a `forest` icon in both themes. They are listed in `web/src/lib/categories.ts`.

## Type

- **Inter** for everything people read or tap. Weights 400, 500 and 600. Amounts use tabular figures.
- **Archivo**, weight 900, width 88%, uppercase, line height 0.88 (`type-display`): every big amount, the name on Account, and headlines on welcome, success, error and empty screens. Never for labels, buttons or amounts in a list.
- Page titles are 30px, section titles 20px, both Inter 600. A page title sits under the back button. A form with a cross has a small centered title inside the bar.
- `FitAmount` shows a big amount and `AmountInput` takes one. Both shrink to stay on one line.

## Shape and space

- Buttons are pills: 48px high for the main action, 40px otherwise. The most common actions are 56px circles with a label below.
- Cards have a 24px radius, the balance card 32px, inputs 14px. No shadows, except under the floating bar.
- Page margin is 16px on phones and 24px above that. Content stops at 1024px wide.

## Patterns

- **Navigation:** a floating bar with a pill behind the current tab and a separate round Add button. From 768px it becomes a sidebar with the same four tabs, search and Add. It has no lines around it: space separates it from the page.
- **Drawers:** on phones, search, picking a group and every question slide up from the bottom and can be swiped away. Wider screens use a dialog or a page.
- **Search:** one palette finds expenses, groups and actions. It opens from the sidebar, from the round search button on phones, or with ⌘K / Ctrl K.
- **Shortcuts:** shown as a small key inside the button they belong to, only where there is a mouse or trackpad.
- **Charts:** one color, `chart-1`, except that a category's bar has the category's color. Thin bars with rounded ends, amounts in text color, a tooltip on hover. The period picker does what tapping a column does, so the chart is never the only way.
- **Balance card:** on Home only. Lime when you're owed or settled, forest when you owe. The amount shrinks to stay on one line and never touches the cat.
- **Receipt:** one bill or one payment is on paper with a torn edge (`Receipt`), with dashed lines between its parts (`ReceiptLine`: what it is, then the answer). It is used to add, read, pay and import. Never for balances, lists of groups or settings.
- **Welcome and success:** a lime page with Billi sitting on a receipt (`ReceiptWithCat`): signing in, being invited, a payment saved.
- **Adding an expense:** the line above the button says what it does to you: "You lend ₹1,800".
- **Group tiles:** faces of the others and the name on top, "You owe" and the amount at the bottom. Two in a row on phones, three on wide screens.
- **Group and expense headers:** centered, with the picture, the name and one big amount. An expense's header is the top of its receipt. A group's actions are 56px circles below it.
- **Lists:** open rows on the page, not boxes. 48px circle, title with a muted second line, amount on the right with its meaning below ("you lent"). Days are headings with a thin line (`ListHeading`): Today, Yesterday, 19 March.
- **Settings rows:** `ActionRow`: an outlined 48px circle, what it does, what it means, and an arrow.
- **Who pays whom:** your own payments first, the rest under "Between others".
- **Two lists on one screen:** phones switch between them with `Segments`. Wide screens show both.
- **Avatars:** `EntityAvatar`. Beams for people, rounded marble tiles for groups, drawn from the ID. A real photo wins.

## Billi

Single-color line art in `web/src/components/cats/` that follows the text color: `forest` on lime or white, `lime` on forest or dark. It sits on the bottom edge of its container.

| Cat | When |
|---|---|
| `mascot`, `logo` | app icon, header |
| `split` | sign-in, first expense |
| `cash` | you're owed, payment recorded |
| `thinking` | you owe, AI at work |
| `party` | all settled |
| `no-content` | empty lists |
| `sleeping` | offline |
| `crying` | something broke |
| `stop` | no access, dead invite link |
| `404` | page not found |

## Words

Plain and short, sentence case. Buttons say what happens: "Add expense", "Settle up". Errors say what went wrong and what to do next. Headlines may be playful; anything about money is literal.

## Motion

Only in answer to a tap: a round button presses in, a sheet slides up, the receipt of a saved payment slides in. Respect the reduced-motion setting.

## Not ours

Wise inspired this. Don't use its name, logo, Wise Sans font, illustrations or design token package.
