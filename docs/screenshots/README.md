# Screenshots

The images in this folder appear in the [README](../../README.md) and, renamed
`kanbify-<shot>-<theme>.png`, on the portfolio site
([gospaleks-landing](https://github.com/gospaleks/gospaleks-landing),
`src/assets/images/projects/`). This page is the recipe for retaking all of
them the same way, for example after a redesign.

| Shot | What it shows | Used as |
|---|---|---|
| `board` | The demo board, sidebar collapsed | README hero, landing cover |
| `chat` | The same board with the chat panel open | README, landing |
| `card` | One card opened, history expanded | README, landing |
| `notifications` | The notifications page | README, landing |
| `login` | The login page after its animation | README, landing |

Each shot exists as `<shot>-dark.png` and `<shot>-light.png`: 2880×1800 PNG,
a 1440×900 viewport at a device scale factor of 2.

## 1. Seed the demo board

The data comes from [`frontend/scripts/screenshots/seed.mjs`](../../frontend/scripts/screenshots/seed.mjs).
It logs in three demo teammates (Ana, Marko, Jelena; registered on the first
run), deletes the previous demo board, and builds a "Website relaunch" board
with tags, thirteen cards, one card with a four-person history, and a chat. The
screenshot account is added as an admin, so it also receives the notifications.

Create `frontend/scripts/screenshots/.env` (ignored by git):

```dotenv
OWNER_EMAIL=...        # the account the screenshots are taken as
OWNER_PASSWORD=...
DEMO_PASSWORD=...      # shared by the demo teammates; any password the API accepts
```

Then, from `frontend/`:

```bash
node scripts/screenshots/seed.mjs
```

It prints the board URL and the URL of the card with the history. Seed right
before shooting: due dates are relative to the day it runs, and times read
"3m ago" rather than "2 days ago".

Delete the account's older notifications first, or they show up in the
notifications shot.

## 2. Browser setup

Any Chromium with DevTools device emulation works (the previous set was taken
with the Chrome DevTools MCP server):

- viewport 1440×900, device scale factor 2;
- emulate `prefers-color-scheme` as `dark`, then `light`. The app follows the
  system theme as long as the theme toggle has never been used in that profile
  (`vite-ui-theme` absent from localStorage);
- one logged-in session for the app shots, and a separate logged-out one for
  the login shot;
- blur the focused element before each shot, so no focus ring shows.

## 3. Order

The order matters in one place: the chat button shows an unread count (8) only
until the chat is opened once. That state is kept in the browser
(`chat_state` in localStorage), so take both `board` shots before either `chat`
shot, or clear that key before the second `board` shot.

1. **login**, dark and light. Open `/login` logged out and wait about 5 seconds
   after the page loads: the cursor moves "Record card history" to Done, the
   activity line appears and the cursor fades. Shoot once it has settled.
2. **board**, dark and light. Open the board URL and collapse the sidebar.
3. **chat**, dark and light. On the board, open the chat (the button right of
   "Manage"). It scrolls to the latest message.
4. **card**, dark and light. Open the card URL (`?cardId=...`), collapse the
   sidebar and expand "Card history".
5. **notifications**, dark and light. Open `/notifications` and hide the page
   scrollbar. The sidebar stays expanded here: it shows where the page lives.

Helpers to run in the page:

```js
// Collapse the sidebar (it does not remember its state across navigation).
const sidebar =
  document.querySelector('[data-slot="sidebar"][data-state]') ??
  document.querySelector('[data-state][data-collapsible]');
if (sidebar?.dataset.state === 'expanded')
  document.querySelector('[data-sidebar="trigger"]')?.click();

// Expand the card history in the open card dialog.
[...document.querySelectorAll('[role="dialog"] button')]
  .find((b) => b.textContent.trim().startsWith('Card history'))
  ?.click();

// Hide the page scrollbar (notifications page).
const style = document.createElement('style');
style.textContent = '*{scrollbar-width:none !important}';
document.head.append(style);

document.activeElement?.blur();
```

## 4. After shooting

- Look at every image before keeping it: no open menus or sheets behind the
  dialog, no toasts, no focus rings.
- Copy them here as `<shot>-<theme>.png`, and to the landing repo as
  `kanbify-<shot>-<theme>.png`.
- The API does not return a card's tags or a board's members in a fixed order,
  so a dark shot and its light pair can differ in that order. That is fine.
- The screenshots show the screenshot account's real name and avatar. The
  teammates are invented and use `example.com` addresses.
