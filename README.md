# Financial Bot Dashboard

A shared money dashboard for couples. Both people log spending by chatting with a Telegram bot, and this page shows where the money went.

**[Open the demo](https://naylaarmdh.github.io/financial-bot/?demo)** (sample data, no sign-in)

![Shared page with living money, bills, budgets, and spending side by side](docs/shared.png)

![Personal page with total savings, living money, and the calendar](docs/personal.png)

## What it does

- **Two views.** "Us" compares both people side by side. Each person also has their own page.
- **Living money.** Shows what's left to spend. The period starts over when money comes in, not on the 1st, because income doesn't always follow the calendar.
- **Bills and budgets.** Lists what's due next and estimates which day a budget will run out at the current pace.
- **Calendar.** Tap two dates to see money in, money out, and the top categories for that range.
- **Accounts and savings.** Bank accounts, cash, investments, gold at the current world price, goals, and debts.
- **Small comforts.** Light and dark mode, a button that hides every amount, and support for phones, keyboards, screen readers, and reduced motion.

## How it works

```mermaid
flowchart LR
  A[Telegram chat] --> B[Bot<br>Supabase Edge Function]
  B --> C[(Postgres)]
  D[This dashboard<br>GitHub Pages] -->|signed Telegram data| E[Dashboard API<br>Supabase Edge Function]
  E --> C
```

This repository contains only the dashboard. It holds no personal data and no secret keys.

When the page is opened from the bot, Telegram adds signed launch data to the address. The page sends it to the API, which checks the signature and only answers registered users. Anyone else sees a message and a link to the demo.

## Built with

Plain HTML, CSS, and JavaScript modules. There is no framework, no build step, and no dependency. The charts are hand-written SVG.

## Project structure

```
index.html          Page markup
css/styles.css      Theme colors, layout, and components
js/main.js          Entry point: real data, demo, or a message
js/api.js           Loads the data and translates the API's Indonesian field names
js/demo-data.js     Sample data for the demo
js/state.js         Loaded data, current selection, and shared calculations
js/app.js           Draws the page and connects the controls
js/dom.js           Tooltip, animated numbers, and small markup helpers
js/format.js        Money, dates, and text
js/views/           One file per part of the page
```

## Run it locally

JavaScript modules need a web server, so opening `index.html` directly won't work.

```sh
python -m http.server 8000
```

Then open <http://localhost:8000>. It shows the sample data.
