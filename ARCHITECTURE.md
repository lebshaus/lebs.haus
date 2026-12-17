# how it fits together

a short map of the code, for changing your copy of it. `README.md` says how to run one.

## the page

- it is one script, built from `app/js/`: the files are joined in name order inside one function, so they share one scope (a constant made in `00-start.js` is there for every file after it). the number at the front of a name is its place, the words after it its topic.
- `app/index.html` is the shell. `node tools/build.js` writes `public/index.html` linking `public/built/app-<hash>.js` and `.css`, named by their contents: a browser keeps them for good and fetches new ones only when they change.
- `render()` (`02-view-and-render.js`) draws the view from the data, and `35-events.js` answers presses through each element's `data-act`. anything drawn from someone's own text goes through `esc()`, and the page's content policy runs no script the site didn't send.
- `public/sw.js` (from `app/pages/sw.js`) keeps the page's files for when there's no connection. it never keeps an answer from `/api/`.

## a change, from a press to the database

1. the page changes its own copy of the garage (`S.g`) at once and keeps that copy in the browser's storage (`lebs.v2`).
2. the change waits in an entry of its own (`lebs.v2.op.<mark>`, `01-storage.js`). if the storage refuses it, the page holds it and says to stay open until it's sent.
3. `flushG` (`09-vehicles.js`) sends what's waiting, 100 changes a request, in the order they were made, under a lock every tab of the site shares, naming the account they were made for.
4. the server (`applyOps`, `06-saves-and-accounts.js`) checks each change against its owner, the limits (1,000 vehicles, 1,000 items to a vehicle, 10,000 items in all), the ids of things deleted (`gone`) and the changes it has already saved (`applied`), saves them in one batch, and answers with the garage. the page lets go of what was saved and says what wasn't.

## when a save doesn't go through

- a change is in the page's copy and waiting in the browser's storage before anything is sent, so a refresh or a closed page keeps it, and the next load sends it.
- with no connection, the garage says it's offline and that changes save when it's back; they're sent when the browser is online again, or with the next change or load.
- if the browser's storage is full or turned off, the change waits in the page alone, and the page says to keep it open until it's sent: closed before then, it's lost.
- no answer, or an error, leaves every change waiting, and the garage's line says so. they go with the next send.
- the server refuses a whole save only when the sign-in is over (401) or another account has signed in on this browser in another tab (409). the page signs out, and the changes wait for that account to sign in here again; another account signing in here drops them.
- a change the server can't keep (to something deleted on another device, or past a limit) is let go, and the page says so.

## the server

- `src/server/` is joined in name order into `src/worker.js`. the `routes-*` files are pieces of one `api()` function, in the order a request meets them: open to anyone (`10`, `12`), signed in (`13`), the admin's (`14`, `16`), then not found (`18`).
- every answer goes through `harden()` (`20-headers.js`): a content policy for pages, framing only by the sites `site.json` names, no type sniffing.
- a sign-in is a random token in a cookie that scripts can't read, and the database keeps only its hash (`02-sessions-and-limits.js`). a password arrives already stretched by the page (`pwX`, 600,000 rounds of pbkdf2) and is hashed again with a salt of the account's own.
- what anyone else sees of a garage is made in one place, `garageOf` (`04-garage.js`), from the owner's switches.

## the four locked fields

vin, title number, registration and sold price are locked in the browser (`08-locked-fields.js`) with a key that the password, or the recovery key, opens. once an account has its key, the server keeps only the locked text (`sec`).

## backups

`21-backup.js` makes one gzipped json file of every table, less passwords, sign-ins, sign-in links and the limits' marks, sealed with the admin's public key once one is set. the nightly job (`22-entry.js`) keeps 30 days of them in the storage bucket. `tools/backup/` makes the key (`key.js`), opens a copy (`decrypt.js`), loads one into a local database (`restore.js`), and sets a computer up to fetch a copy each night.

## the csv

`18x-garage-csv.js` writes "download your garage": a row for each vehicle, and a row for each item that names its vehicle. `18y-garage-csv-import.js` reads that back, downloads from before it, and plainer sheets of one vehicle a row.

## tests

`node tools/test.js` runs the server on this computer with an empty database (who can see and change what, sign in, the limits, backups), then the page's own script in node with stand-ins for a browser (the csv, the changes waiting to be sent). `node tools/build.js --check` says whether the built files match their sources.

## where to change what

- the site's name, contact address, and lowercase or not: `site.json`.
- colors, sizes and spacing: `app/css/styles.css`. the site's /style page shows the numbers in use.
- a plate: its states and looks in `app/js/15-states-and-plate-sheet.js`, its drawing in `app/js/10-plates.js` and `styles.css`, any art in `public/plates/`.
- a vehicle's card: `app/js/11-vehicle-card.js`. its editor: `app/js/17-vehicle-sheet.js` and `17x-edit-in-the-card.js`.
- the csv: `app/js/18x-garage-csv.js` (download) and `18y-garage-csv-import.js` (add from a csv).
- the profile and the admin: `app/js/18-profile.js`, `app/js/22-admin.js`.
- what others see of a garage: `garageOf`, `src/server/04-garage.js`.
- the database: `src/server/00-schema.js`. a new column goes in its list of added ones, and the server adds it to a database that lacks it.
- the limits: `src/server/06-saves-and-accounts.js`.
- the privacy and terms: `app/pages/`.

## a copy's own parts

`site.json` holds what makes a copy its own: its name, contact address, and whether everything shows in lowercase. the page and the server also call a few functions only where a site defines them (they're checked with `typeof`), so a copy's own additions can live in files of their own.
