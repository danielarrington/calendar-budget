# Calendar Budget

Calendar Budget is a lightweight budgeting app for Windows built around a calendar instead of a spreadsheet. Bills and paydays are shown on the month view and also listed in strict chronological order in the upcoming timeline.

## Features

- Calendar-first layout for bills and paydays
- Selected-day agenda panel
- Upcoming 45-day timeline with running balance
- Starting balance control for simple cash forecasting
- Recurring entries with weekly, biweekly, monthly, quarterly, and yearly intervals
- Category tags and edit-in-place budgeting workflow
- Local browser storage so entries persist on the machine

## Run it in a browser

Open [index.html](C:\Users\daniel\Documents\New project\index.html) in any modern browser on Windows.

If you want to reset the sample data, clear the page's local storage in the browser dev tools.

## Run it as a Windows desktop app

1. Install Node.js on Windows if it is not already installed.
2. Open a terminal in [C:\Users\daniel\Documents\New project](C:\Users\daniel\Documents\New project).
3. Run `npm install`.
4. Run `npm start`.

Electron will launch the app in a desktop window with the current calendar UI.

## Build an installer

After `npm install`, run:

- `npm run dist:win`

The generated Windows installer will be written to the `dist` folder.
