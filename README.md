---
created: 2026-10-25
---

# Finance

## 0.2.0: the finance board (2026-11-23)

Any brain's three ledgers on one screen, each in its own unit, never converted into the others.

- **Money**: the owner's own lines (by hand) and bank statements (drop a CSV: Bank of America and most European exports; date, amount or debit/credit, description, optional currency column), in the currency they come in (USD, EUR, CNY or any three-letter code). Per-currency spent and received this week. Kept in the app's own store in the console; nothing is sent anywhere. **Save a copy** downloads the lines as JSON. Payments proposed or confirmed through the record door (kinds `pay.*`) show beneath as "recorded, paid by hand" with their state (proposed, sent, received, declined). A recorded payment adds to the week only if no statement line with the same currency and amount sits within three days, so a Wise transfer is not counted twice.
- **Harmonics**: standing, half-life and the signed receipts (gave / took in, score, date), with one plain sentence: a record, not money; cannot be bought, sold, cashed or converted; the score has not beaten a simple baseline yet (two pre-registered tests, November 2026).
- **Tokens**: the reasoner's meter for the last seven days (read, written, calls, by model). The meter's euro estimate is not passed to the app. Where the box writes `finance.json` beside the app (hbar's brain), the four-cost ledger's hand-written token figures for the week are added as a note.
- **The week line**: cost and yield this week, money per currency, harmonics, tokens, each on its own.
- Empty states say what is missing and give one press: Add a line, Ask how to start (fills the chat box), Ask your brain something (opens chat).
- Languages: English, Русский, Deutsch, Slovenčina, Ελληνικά (browser language first, then the chips; kept per brain).
- Follows the console skin through `meta.theme`.

Needs brainfoundry-nous with the `ledgers.read` permission and the intents `harmonics.read`, `meter.read`, `records.read` (nous branch `finance-board-1`). On an older brain the Apps install refuses the manifest (unknown permission); after the nous Update it installs. Recorded payments need the record door (nous branch `a2a-2`); without it the money column says so.

Files: `board.js` (the numbers, no DOM, tested), `i18n.js` (the words), `app.js` (the page), `box.js` (the 0.1.0 box spend below).

Tests: `node tests/board.test.js` (statement parsing, currencies, the week, records, harmonics). A stubbed brain for pictures: `python3 tests/stub/make.py <nous checkout> <out>` then `python3 tests/stub/serve.py <out> <port>` and open `host.html?s=full|empty|empty-ru|empty-sk&skin=sage`; it runs the console's real bridge with a fake brain behind it.

## 0.1.0: the box spend (kept below the board)

What the brain spends, on one page, read-only.

## What it shows

- **Fixed per month**: every monthly line (box rent, storage, snapshots) with provider, rate and since, and the total.
- **This week per post**: each staffed post against its weekly cap as a bar, last week as a tick, and the state. A post at `HALT-<post>` is drawn full and tagged; the line under the list says how many are halted.
- **Running compute**: anything billed by the hour right now, with hours and euros so far. Empty is the good state.
- **Last lines**: the last ten ledger lines (date, kind, note, euros).
- **Harmonics**: how many of those lines carry a harmonics figure. Harmonics are measured, never bought, so no euro stands beside them.
- A footer with the file's `generated_at` and where the data came from. **Refresh** reads the file again.

It writes nothing: no memory, no model calls. Since 0.2.0 it shows only where `./finance.json` loads, under the board, behind the button "This box's spend".

## Data source

One file in the world, `ops/finance/finance.json`, written every 10 minutes by `scripts/finance.py`. The app reads the spec names and the names the script writes (`per_month` + `currency`, `weekly_cap_eur`, `this_week_eur`, `last_week_eur`, `so_far`, `fixed_eur_per_month`, `variable_this_week_eur`, the `harmonics` and `windows` objects). Spec keys: `fixed[]` (item, provider, rate, since, eur_month), `variable_by_post[]` (post, cap_eur, spent_week_eur, spent_last_week_eur, state), `running[]` (item, rate, hours, eur_so_far), `last10[]` (date, item, kind, eur, note), `totals{fixed_month_eur, variable_week_eur, variable_last_week_eur}`, `generated_at`.

The app tries, in order:

1. `./finance.json` beside the app (`brain-apps/finance/finance.json` on the brain). The app lane lets an app read its own files, so a copy placed there by the box works on every console. The Apps Update swaps the directory, so the copy has to be re-placed after an update.
2. (Removed in 0.2.0: the console's `/cc/files/raw` route, refused to app frames since 2026-10-16.)
3. The last copy kept on this device (the app's own storage).
4. A file you drop (**Load a file**), kept on this device.

The file is never part of this repo (`.gitignore`).

## Install

1. hbar creates the public repo `hbar-systems/brain-app-finance` on GitHub and adds the line `hbar-systems/brain-app-finance` to `/home/pusher/etc/allow.txt` on the box (`sudo nano /home/pusher/etc/allow.txt`).
2. Push `main` through the push helper.
3. On the brain, open Apps, install from `https://github.com/hbar-systems/brain-app-finance`; there are no permissions to approve.
4. Open Finance from the tab bar. Power-user path: clone into `brain-apps/finance/` on the brain and `POST /apps/install {"path": "brain-apps/finance"}`.

Needs a brain at brainfoundry-nous 0.13.0 or later.

## Check

```
python3 kit/check.py .
```

The kit is vendored from `brain-app-kit` 0.1.0 (`kit/bf-kit.js`, `kit/bf-kit.css`, `kit/check.py`).
