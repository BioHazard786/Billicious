# Billicious design

Wise's clarity with a cat in it. Shared by the web app and, later, Android. On the web the values live in `web/src/styles.css`; use the names, not the hex codes.

## Principles

1. **One loud thing per screen.** A flood of color with a huge amount, or a big headline, carries the personality. Lists, forms and receipts around it are quiet.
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

**Every group has a color of its own** (`web/src/lib/tones.ts`): one of seven pastels, picked from its ID, so it is the same on every device. A new group takes a free color when its own is taken. Its tile, its page and your payments in it are painted with it. Lime is never a group's color: it belongs to the app.

`tone` paints something in the pastel in `--tone` with `forest` text. In the dark theme the paint turns deep and the pastel becomes the text. `tone-flip` is the other way around, for buttons on a `tone` and for what you have to pay. On a `tone` there is no red or green: the words say who owes.

Categories have two levels: Food & Drinks, and in it Swiggy or Lunch. All of them are in `web/src/lib/categories.ts`. A main category has a pastel and an icon in `forest`, the same in both themes. What is in it has its own icon on that pastel. **A brand shows its logo on its own color**, or its first letter when we have no logo. Those are the only colors in the app that aren't ours. Icons are never drawn by hand: `bun run icons` collects them into `web/public/categories.svg`.

## Type

- **Inter** for everything people read or tap. Weights 400, 500 and 600. Amounts use tabular figures.
- **Archivo**, weight 900, width 88%, uppercase, line height 0.88 (`type-display`): every big amount, the titles of Friends and Activity, the name on Account, and headlines on welcome, success, error and empty screens. Never for labels, buttons or amounts in a list. The New group card is the one exception, because it stands among cards with big amounts.
- Titles of pages with a back button are 30px, section titles 20px, both Inter 600. The page title sits beside the round back button (`BackBar`). An overlay has a 20px title in its bar.
- `FitAmount` shows a big amount and `AmountInput` takes one. Both shrink to stay on one line. On a poster the amount fills the width.

## Shape and space

- Buttons are pills: 48px high for the main action, 40px otherwise. The most common actions are 56px circles with a label below.
- Cards have a 24px radius, the sheet over a poster 32px, inputs 14px. No shadows, except under the floating bars.
- Page margin is 16px on phones and 24px above that. Content stops at 1024px wide.

## Patterns

- **Frosted:** only what floats over the page (`frosted`): the phone's navigation bar and the save bar of the expense form. What scrolls behind shows through, blurred. Never on cards, receipts or lists.
- **Navigation:** a floating bar with a pill behind the current tab and a separate round plus button. Your own face stands for Account, with a ring when you're there. From 768px it becomes a sidebar with Add, the same four tabs, Spending, search and your groups, each with a square in its color. It has no lines around it: the sidebar is a grey frame, and the page is a sheet with 32px corners lying in it.
- **Page or overlay:** something you glance at or finish in one go lies over the page (`Overlay`): an expense, quick add, settling up, a new group, a new friend. Something you work in or read at length is a page: the full expense form, spending, group settings, import, a repeating expense. When in doubt, a page.
- **Pages below a group:** a narrow column under `BackBar`, with an arrow to go back or a cross to leave a form. The sidebar stays. On phones a form hides the navigation bar, so only its own save bar floats.
- **Overlays:** on phones a drawer that can be swiped away, on wider screens a 512px sheet at the right, or a dialog for something small (quick add, new group, new friend). Each has its own address, takes one step in the history, and closes back to where you were. Once something is typed, only the cross closes it, never a slip. `OverlayBar` is its top: title, actions, cross, and an arrow when it was opened from another overlay.
- **Questions and search:** also a drawer on phones and a dialog on wider screens.
- **Search:** one palette finds expenses, groups and actions. It opens from the sidebar, from the round search button on phones, or with ⌘K / Ctrl K.
- **Shortcuts:** shown as a small key inside the button they belong to, only where there is a mouse or trackpad.
- **Picking a category:** the form shows the eight the group uses most, and "All" opens every one with a search. Only the main one is fine too. A group's own ones can be made there or in its settings, and removing one only hides it.
- **Spending:** a group has its page, and `/spending` is your own share across all groups. Both start with one huge amount and a sentence about it ("₹2,300 less than usual by now"). On phones a card on Home leads to yours, on wider screens the sidebar.
- **Charts:** each answers one question under its own heading, and is left out when it has nothing to say:

  | Chart | When |
  |---|---|
  | Months: piles of rounded blocks in category colors, a dotted line for the usual month, and Billi on the picked one, wearing its top color | two months with spending |
  | Pace: a block in the group's color with a cat on it, how much more or less than last month as a big amount, and this month's running total as a thick line over stripes, last month dotted | this and last month have spending |
  | Days: a calendar of bubbles in the group's color, bigger for more. The biggest take the strong color | five expenses in the month |
  | Categories: bands that open into what is in them, then the expenses | always |
  | People: a pill for each face, filled by what they paid, with a mark at their share | two people |
  | Who paid for what: blocks for people and categories, with ribbons pouring between them. A tap on one shows only its own | three people, two of them paid, two categories |
  | By group: one thick bar in the groups' colors, with their cats on it | two groups, only on your own page |
  | Your regulars: brands, with a tiny bar a month | three times in six months, only on your own page |

  Charts are made of what the rest of the app is made of: solid blocks with round corners, `tone` and `tone-flip`, thick lines, `type-display` for the one amount that matters, and cats growing out of the top. No grid, no axis with amounts, no thin lines and no faded colors. Categories keep their own color, at most five and "Other". Dotted means "for comparison". The group's color is lime on your own page. There is a legend for two colors or more, and exact amounts in a tooltip. A chart is never the only way: the period picker does what tapping a column does, and what is drawn is also there as text and by keyboard.
- **Bands:** a band is taller the more was spent, and never too low for its text, so it always says the percentage too.
- **Poster:** Home and a group's page open with a flood of color from edge to edge, and the rest is a sheet with round corners pulled over it (`PosterPage`). It starts at the left: words, then the amount. Its buttons are a shade of its color (`roundButton`), and the browser's bar takes the color too. Only these two, and the view-only page, which is a group's page for people without an account. Another one would make it ordinary.
- **Home's poster:** lime when you're owed or settled, forest when you owe. Billi sits on the edge of the sheet and never touches the amount.
- **Receipt:** one bill or one payment is on paper with a torn edge (`Receipt`), with dashed lines between its parts (`ReceiptLine`: what it is, then the answer). It is used to add, read, pay and import. Never for balances, lists of groups or settings.
- **Refund:** the expense form with "Refund" chosen: "Money went to" instead of "Paid by". In lists it says who got how much back.
- **Budget:** a striped lime ring on a `forest` block on Spending, open at the bottom, with Billi inside: asleep below half, cool below 80%, a grimace above. What is left and what was spent stand beside it in words. The ring has no other color: the words say when it's over. One line on the group's poster.
- **View-only page:** no buttons except "Get Billicious", on a lime card with a cat.
- **Recap:** a tall picture (1080 × 1920) in the group's color: dates, name, one huge amount, and a receipt with three facts, their icons and logos, and a bar of where the money went. A white cat sips on top of it and may lean over the edge of the amount, as long as every digit can be read. Below is the group photo: everyone is a cat with their name, a coat of their own and the mood of their balance, ten at most. "Hide amounts" puts the number of expenses in place of the big one, and the words never say who owes.
- **Last used:** on the sign-in page, the way someone signed in last time is the one lime button. It comes first, with a small forest "Last used" tag and Billi growing out of its edge in the same paint.
- **Welcome and success:** a lime page with Billi sitting on a receipt (`ReceiptWithCat`): signing in, being invited, a payment saved.
- **Plus button:** a tap opens Quick add. Holding it turns it into a cross and fans out four lime circles with names: Scan, Speak, Refund and Settle up. The one the thumb points at grows and swaps its colors, and its name stands above in `type-display`, because the thumb hides the small one. Letting go chooses it. Letting go without sliding keeps the fan open for a tap. On wider screens a right click opens the same four as a menu. Nothing is only there: all four can be reached without holding.
- **Quick add:** one box for the whole expense, "Swiggy 450 with Sara". What was understood appears below on a lime block while it is typed: a huge amount, the category, and a sentence about who paid for whom, with Billi thinking until the expense is ready. The group is a chip in its color, picked by the names in the text or by a tap. The button always says what will happen: "Add, you lend ₹225". A name nobody has is pointed out, never left out in silence. "More options" opens the full form, already filled in.
- **Adding an expense:** in the full form the line above the button says what it does to you: "You lend ₹1,800".
- **Other currencies:** never added to the big amount. A pill below it says what and where: "You also owe €50 in Berlin weekend".
- **Group tiles:** blocks in the group's color. Faces of the others and the name on top, "You owe" and the amount at the bottom. A cat grows out of the top edge in the same paint and line (`CardCat`): sunglasses when you're owed, a grimace when you owe, asleep on its paws when settled. Two in a row on phones, three on wide screens. The last card is New group, in lime, with three cats huddled on its bottom edge, each in a group's color. When it has a row to itself it lies down, and their ears stick out over the top. Only here do cats have a color other than what they sit on. The sidebar and Quick add offer it too.
- **Group header:** a poster with the name, the faces and the balance. The four actions are 56px `tone-flip` circles on it.
- **Expense header:** centered on top of its receipt, with the category, the name and one big amount.
- **Lists:** open rows on the page, not boxes. 48px circle, title with a muted second line, amount on the right with its meaning below ("you lent"). Days are headings with a thin line (`ListHeading`): Today, Yesterday, 19 March.
- **Settings rows:** `ActionRow`: an outlined 48px circle, what it does, what it means, and an arrow.
- **Who pays whom:** your own payments first, as blocks with a big amount: `tone` when someone pays you, `tone-flip` when you pay. A cat grows out of each: thrilled when you get money, pleading when you pay, and others take turns when there are several. The rest are plain rows under "Between others".
- **Two lists on one screen:** phones switch between them with `Segments`. Wide screens show both.
- **Invites:** at the top of Home as a card with a cat, with Accept and Decline. The Home tab gets a dot. Picking someone always goes in the same order: people you know, then @username, then a link.
- **One friend:** a page of its own. One total per currency, never added together, and the groups behind it. Settling says how many groups it covers.
- **Paying by UPI:** a button on phones, a QR code on wider screens, and always "Copy UPI ID". The app can't see whether it worked, so it asks.
- **Below the bill:** the photo, the comments, then the history, each under a `ListHeading`.
- **History:** what changed, in words: "Amount ₹500 → ₹650". Deleting an expense offers Undo in the toast, and group settings keep the deleted ones.
- **Receipt photos:** the top part with rounded corners, and a tap shows all of it. Others are told when a photo hasn't been sent yet. "Keep the photo" is off until someone chooses it.
- **Devices and connected apps:** on Account, as rows with an icon, a name, a muted second line, and one small button that ends it. "This device" has no button.
- **Letting an app in:** a page of its own that says who asks, what it can and can't do, and where it sends you, with Allow and Don't allow.
- **Avatars:** `EntityAvatar`. Beams for people, rounded marble tiles for groups, drawn from the ID. A real photo wins: your own first, then Google's. On color they have a thin edge like a sticker, so a face never melts into its group.

## Billi

Single-color line art in `web/src/components/cats/` that follows the text color: `forest` on lime or white, `lime` on forest or dark. It sits on the bottom edge of its container. The newer ones have a coat too, which only shows when `--fur` is set.

| Cat | When |
|---|---|
| `logo` | header |
| `split` | sign-in, first expense |
| `cash` | you're owed, payment recorded |
| `thinking` | you owe, AI at work, Quick add still needs something |
| `cool` | Quick add is ready |
| `party` | all settled |
| `no-content` | nothing yet on Home and in Activity |
| `waving` | no friends yet, the last used way to sign in |
| `sipping` | nothing spent yet |
| `waving`, `cheering`, `peeking` | together on the New group card; `waving` on the view-only page |
| `cool`, `thrilled`, `waving` | in a recap's photo: is owed |
| `pleading`, `grimacing` | in a recap's photo: owes |
| `resting`, `sipping` | in a recap's photo: even; `sipping` also on its receipt |
| `waving`, `cheering`, `thrilled`, `cool` | in a recap's photo, with confetti: all settled |
| `cool`, `grimacing`, `resting` | on a group's card: you're owed, you owe, settled |
| `thrilled`, `pleading` | on a payment: to you, by you |
| `sleeping`, `cool`, `grimacing` | in the budget ring: plenty left, going well, nearly gone or over |
| `cool`, `grimacing`, `thrilled` | on charts: usual or cheaper, more than usual, less than last month |
| `sleeping` | offline |
| `crying` | something broke |
| `stop` | no access, dead invite or view-only link |
| `404` | page not found |

## App icon

The B of the logo in `forest` on `lime`, in `web/public/icon.svg`. One shape and no words, so it can still be read at 16px. The PNGs are full squares without transparency, because phones cut the corners themselves. The B stays within the middle 80%, so Android can cut a circle. After changing it, from `web/public/`:

```sh
for f in icon-192:192 icon-512:512 apple-touch-icon:180; do
  magick -density 300 -background '#9fe870' icon.svg -flatten -resize ${f#*:} -alpha off -strip -depth 8 PNG24:${f%:*}.png
done
```

`badge.png` is the same B in white on nothing, for Android's status bar, which only uses the shape.

## Words

Plain and short, sentence case. Buttons say what happens: "Add expense", "Settle up". Errors say what went wrong and what to do next. Headlines may be playful; anything about money is literal.

## Loading

A page with nothing to show yet has `Loader`: Billi's face in dots, with a wave running through it. A button that is busy has the small `Spinner`.

## Motion

Besides the loader, only in answer to a tap: a round button presses in, a drawer slides up or a sheet slides in, the receipt of a saved payment slides in. A deleted expense or payment turns to dust from left to right (`web/src/lib/snap.ts`). That is for deleting alone, so it stays special. Respect the reduced-motion setting.

## Not ours

Wise inspired this. Don't use its name, logo, Wise Sans font, illustrations or design token package.
