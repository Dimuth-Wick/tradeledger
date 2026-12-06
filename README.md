<p align="center"><img src="backend/icons/icon.png" width="120" alt="TradeLedger logo"></p>

# TradeLedger

> A free, open-source, offline **crypto trading journal** for your desktop. Import your Binance trades, plan your risk, tag your setups and mistakes, and see what actually makes you money.

![version](https://img.shields.io/badge/version-1.6.0-orange) [![CI](https://github.com/Dimuth-Wick/tradeledger/actions/workflows/ci.yml/badge.svg)](https://github.com/Dimuth-Wick/tradeledger/actions/workflows/ci.yml) ![license](https://img.shields.io/badge/license-MIT-blue) ![stack](https://img.shields.io/badge/Tauri%202-Rust%20%2B%20React-informational)

![TradeLedger dashboard: key numbers and the daily equity curve](docs/screenshots/dashboard.png)

<sub>All screenshots use made-up demo data (see [Demo data](#getting-started-development)).</sub>

## Features

- 📥 **Import** Binance spot and USDT-M futures trade history (CSV), or add trades by hand: pick the pair from a short menu (top futures coins; type any other), enter the **position size in USDT**, and the quantity, 0.1% fee and profit or loss at your exit are worked out for you; add the exit later, or edit the trade's details any time
- 🧮 **Automatic trade grouping**: partial fills become one trade, with manual merge/split; fees and funding are included in net PnL
- 🎯 **Risk plan per trade**: entry, stop loss, take profit → planned R:R and the profit or loss at each, shown while you type, plus the actual R-multiple and the **money at risk** at your stop; split the plan and the close into **two take profits / two exits** (e.g. 50% at each)
- 📝 **Plan mode**: write a trade plan before entering (pair, size, entry, stop, targets → R:R and $ at stop/target), save it, then **take it as a trade** with one click or delete it
- ⚙️ **Leverage picks**: choose the leverages you use (e.g. 4x 5x 6x 7x) in Settings and pick one with a click
- 📊 **Dashboard**: win rate, profit factor, expectancy, average win/loss, max drawdown, average R, a **daily equity curve with the running win rate**, win/loss bars, the R distribution, a wins/losses ring and **earnings by futures vs spot, long vs short and coin** (click a bar to filter), a **risk per trade** line with its 30-day average, in drag-and-drop, resizable widgets you can hide in Settings
- 📅 **PnL calendar** with monthly total profit, total loss and net, in your time zone
- 🏷️ **Tags, notes (Markdown), screenshots and custom fields** on every trade
- 📈 **Reports**: each mistake as a share of your losing trades, and each setup (bullish, bearish, ranging…) as a share of all trades with its win rate
- 📘 **Trading rules**: your rules per setup as a formatted note with chart images, linked to trades to see how each performs
- 🏅 **Badges** at 50, 100, 300, 500, 1,000, 2,000 and 5,000 trades logged: your badge sits in the top bar with a ring filling towards the next one, a celebration when you earn one, and a page with the whole ladder
- 🎨 **Themes**: light / dark / follow Windows, an accent color, and a **vibe** (plain, orange, purple, blue, green, pink or teal)
- 🔒 **Private by design**: everything stays in a local SQLite file; one-click **backup & restore** (.zip) and **CSV export**

## Screenshots

| New trade                                                                                    | Settings                                                                   |
| -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| ![New trade form with live R:R and profit or loss](docs/screenshots/new-trade.png)           | ![Settings with tags, fields and backups](docs/screenshots/settings.png)   |
| **Calendar**                                                                                 | **Reports**                                                                |
| ![PnL calendar with monthly profit, loss and net](docs/screenshots/calendar.png)             | ![Reports grouped by tag](docs/screenshots/reports.png)                    |
| **Trade log**                                                                                | **Playbooks**                                                              |
| ![Trade log with tags and R-multiples](docs/screenshots/trades.png)                          | ![Playbook with followed vs skipped rules](docs/screenshots/playbooks.png) |
| **Equity and win rate**                                                                      | **Dark mode**                                                              |
| ![Daily equity curve with the running win rate below](docs/screenshots/dashboard-charts.png) | ![Dashboard in dark mode](docs/screenshots/dashboard-dark.png)             |

## Tech stack

| Part        | Tech                                                      |
| ----------- | --------------------------------------------------------- |
| Desktop app | [Tauri 2](https://tauri.app)                              |
| Core logic  | Rust (SQLite via rusqlite, `rust_decimal` for money math) |
| UI          | React + TypeScript + Vite                                 |

## Project structure

```text
frontend/    what you see — React pages, components, and connection/backend.ts (calls Rust)
backend/     what works   — Rust: connection/ (called by the UI) → features/ (logic) → database/
test-data/   fake CSV files for tests
docs/        ARCHITECTURE.md (start here), screenshots
```

New to the code? Read **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**: it follows one click from the button to the database.

## Privacy

TradeLedger has no server and no account. Your trades are stored in your OS app-data folder (`%APPDATA%\TradeLedger` on Windows), never sent anywhere. API keys are not needed in v1.

## Download

Installers for Windows, macOS and Linux are on the [Releases](https://github.com/Dimuth-Wick/tradeledger/releases) page. They are not code-signed yet: on Windows choose **More info → Run anyway**; on macOS right-click the app and choose **Open** the first time.

From v1.1.0 on, the app updates itself: when a new version is published it shows an **Update available** pop-up (or use **Settings → About & updates**), backs up your data, installs the signed update and restarts. On Linux this works for the AppImage; `.deb` users download the new file.

Releases are built by GitHub Actions (`.github/workflows/release.yml`) when a version tag such as `v1.0.0` is pushed; every push to `main` also runs the tests (`ci.yml`).

## Getting started (development)

### 1. Install the system tools (once per computer)

| Tool                                 | Version        | Why                                                        |
| ------------------------------------ | -------------- | ---------------------------------------------------------- |
| [Node.js](https://nodejs.org)        | LTS (22+)      | Runs the UI tooling (Vite, TypeScript, ESLint)             |
| [Rust](https://rustup.rs) via rustup | stable (1.85+) | Compiles the core                                          |
| Tauri prerequisites                  | —              | [OS-specific list](https://tauri.app/start/prerequisites/) |
| Git                                  | any recent     | Clone the repo                                             |

On **Windows** (PowerShell), the Tauri prerequisites are the MSVC Build Tools + WebView2 (WebView2 is already part of Windows 10/11):

```powershell
winget install --id Microsoft.VisualStudio.2022.BuildTools --override "--wait --passive --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
winget install --id Rustlang.Rustup
winget install --id OpenJS.NodeJS.LTS
```

Restart the terminal afterwards so `cargo` and `node` are on the PATH. On macOS/Linux follow the Tauri link above.

### 2. Clone and run

```bash
git clone https://github.com/Dimuth-Wick/tradeledger.git
cd tradeledger
npm install          # JS libraries, from package.json / package-lock.json
npm run tauri dev    # Rust libraries download + compile automatically (first run takes a few minutes)
```

Library versions are pinned by `package-lock.json` and `backend/Cargo.lock`; there is no separate requirements file.

### 3. Checks before committing

```bash
npm run lint && npm run format:check && npm test
cd backend && cargo fmt --check && cargo clippy --all-targets -- -D warnings && cargo test
```

Your data lives in `%APPDATA%\TradeLedger` (Windows), outside the repo.

To try imports with the fake files in `test-data/` without touching your real journal, point the app at a throwaway database:

```powershell
$env:TRADELEDGER_DB_PATH = "$env:TEMP\tradeledger-test.db"; npm run tauri dev
```

To see every screen with plenty of data, create a demo database of about 70 made-up trades (three months, tags, playbooks), then open the app on it. The tool only creates new files, so it can't touch your journal:

```powershell
cd backend; cargo run --example seed_demo -- "$env:TEMP\tradeledger-demo.db"; cd ..
$env:TRADELEDGER_DB_PATH = "$env:TEMP\tradeledger-demo.db"; npm run tauri dev
```

## Backups

**Settings → Your data → Back up now** saves everything (trades, journal, tags, playbooks, screenshots) into one `.zip`. **Restore from backup…** shows what a backup holds before replacing anything, and always saves your current data first to `backups\before-restore-<time>.zip` next to the database. **Export CSV** (Settings, or the trade log with its filters) writes trades for spreadsheets.

## Disclaimer

TradeLedger is a journaling and analysis tool, not financial advice.

TradeLedger is an independent project. It is not affiliated with, endorsed by or sponsored by Binance. "Binance" is a trademark of its owner and is used here only to describe which export files the app can read.

## License

[MIT](LICENSE) © 2026 Dimuth-Wick
