# lebs.haus

a garage for your cars and bikes: each one's plate, colors, parts and papers, in one place.

this is the code [lebs.haus](https://lebs.haus) runs, less a few of its own plate designs and home page cars. everything that handles accounts and people's data is here, so you can read exactly what it does, or run your own copy.

## what's in here

- `app/`: the page. `index.html` is its shell, `css/` its styles, `js/` its script in small files by topic, `pages/` the terms, privacy and other pages served beside it.
- `src/server/`: the server, a cloudflare worker.
- `site.json`: your copy's name and contact address.
- `tools/build.js`: joins `app/` and `src/server/` into the files cloudflare runs (`public/` and `src/worker.js`). run it after any change: cloudflare runs the built files as they are. it takes the notes out of what goes in `public/`, so a visitor isn't sent them, and changes nothing else there: to read the code, read `app/`.
- `tools/test.js`: the tests. `node tools/test.js` runs the worker on this computer with an empty database and throws it away after, and runs the page's own script in node for what would otherwise need a browser: the csv download and import, and the changes waiting to be sent.
- `tools/backup/`: optional nightly backups to a mac or windows computer, and the scripts that seal and open them.
- `ARCHITECTURE.md`: how the parts fit together, for changing your copy.
- `NOTICE`: what came from other people.

## run your own copy

a small site is made to run within cloudflare's free allowances; what it costs depends on your use, the optional parts and cloudflare's prices. steps 0 to 7 install the site and ask for no payment method; backups do (see "nightly backups").

you need a free cloudflare account, git, and node 22.12 or newer. nothing else is installed: there is no `npm install` step, and `npx` fetches cloudflare's command-line tool, wrangler, the first time a command below uses it. you don't need a domain: cloudflare gives the site an address ending in `workers.dev`.

0. get the code: `git clone https://github.com/lebshaus/lebs.haus`, then `cd` into the folder. every command below is run there.
1. sign in to cloudflare: `npx wrangler@4 login`. it opens a browser on the same computer. on a remote computer, or one with no browser, use `npx wrangler@4 login --device` and type the code it shows at the address it gives, within 5 minutes. if a later command can't tell which account to use (a sign-in with limited permissions can't list them), name it: put `CLOUDFLARE_ACCOUNT_ID=<your account id>` before the command, or set it in your shell. the id is in the cloudflare dashboard.
2. open `site.json`. it starts with stand-in values: change each.
   - `name`: what the site calls itself. it starts empty: give it yours. left empty, the first build picks two words for it, like `life.sand`, and writes them here. always lowercase, whatever `lowercase` below says (the build stops on a capital), and 12 characters or fewer fits a phone.
   - `contact`: the email the legal pages give.
   - `source`: the address of your copy's repository, for a github.com one, admin's settings show "update on github" when the repository has a newer version than the site runs (the site reads one file of that repository, about once an hour while admin is open). give the address of the repository you take new versions from: a fork that names itself only ever sees its own version, so point it at the original to hear of updates there. left empty, nothing is read and nothing shows.
   - `operator`: your name or your business's. the privacy notice and terms then say "it is run by ..."; left empty, they don't.
   - leave `house` as `false`: the house logo is lebs.haus's.
   - everything shows in lowercase, as on lebs.haus. to keep capitals as people type them, set `"lowercase"` to `false` (the site's own `name` stays lowercase).

   then run `node tools/build.js`. the first build adds `signin` to `site.json`: your site's own words for protecting passwords. commit it and never change it, or nobody can sign in. `node tools/build.js --check` says whether the built files match the source, and `node tools/test.js` runs the tests (about a minute): both are worth running before every deploy.
3. read `app/pages/privacy.html` and `app/pages/terms.html` before inviting anyone. they describe a standard copy and promise nothing about backups. change anything that doesn't match how you run yours (your backups, your contact, anything you've added). each has a "last updated" line near its top: set it to the day you last changed the page. then build again. depending on where you and the people you invite live, you may need to add who you are, why you keep information, how long, who else receives it and how people can use their privacy rights. saying the site isn't for anyone under 13 doesn't by itself settle the laws about children's information.
4. make a database: `npx wrangler@4 d1 create garage`. it prints a `database_id`: put it in `wrangler.jsonc`, in place of `PUT-YOUR-D1-DATABASE-ID-HERE`. if wrangler offers to add the database to the file itself, say no: it would name the binding after the database, and the site looks for `DB`, as the file already has it.
5. pick a long admin code and store only its sha-256. this prints it and nothing else, on any system with node: `node -e "console.log(require('crypto').createHash('sha256').update(process.argv[1]).digest('hex'))" "your code"`. then `npx wrangler@4 secret put ADMIN_CODE_SHA256` and paste those 64 characters. wrangler asks whether to create the worker first, since it isn't deployed yet: say yes. keep the code itself in a password manager: step 7 uses it once as an invite code, and admin asks for it again before deleting an account, making a sign-in link or resetting a password.
6. deploy: `npx wrangler@4 deploy`. a new cloudflare account is asked to pick its `workers.dev` subdomain the first time. the address it prints (`<the worker's name>.<your subdomain>.workers.dev`) is public as soon as it's deployed (`wrangler.jsonc` says so: `workers_dev`; the per-version preview addresses are off), and can take a couple of minutes to load while its certificate is made.
7. open your site, sign up, and use your admin code as the invite code. that account is the admin: its profile has an "admin" button, and the "invites" card there makes a code for each person you invite, with a "copy link" button beside it (the link is the site's address with `?invite=` and the code: it opens the home page, and "sign up" there has the code already filled in). a sample garage, @dude, is there to start; delete it in admin if you like.

## nightly backups

optional, and the one part that needs a payment method: cloudflare's storage (r2) has a free allowance, but turning it on asks for a card or another way to pay, a billing address, and permission to charge for use past the allowance, even with nothing due. without backups, what stands between you and a mistake is cloudflare's own time travel for d1, which can put a database back as it was at a minute in the recent past (7 days on the free plan when this was written; see cloudflare's d1 docs) and nothing if the database itself is deleted: at the least, use admin's "download backup now" from time to time.

1. turn r2 on in the cloudflare dashboard (storage, r2).
2. `npx wrangler@4 r2 bucket create garage-backups`
3. in `wrangler.jsonc`, add this on the line before `"triggers"`:
   ```
   "r2_buckets": [
     { "binding": "BACKUPS", "bucket_name": "garage-backups" }
   ],
   ```
4. `npx wrangler@4 deploy`. each night's copy is kept 30 days.

## garages at their own address

optional, and off unless you turn it on. with it, `name.example.com` shows @name's garage exactly as anyone signed out sees it at `example.com/@name`. that's all it shows: signing in, editing and every other page stay on `example.com`, and no sign-in carries over to a garage's address. it needs the site on a domain of your own in cloudflare, not only its `workers.dev` address.

1. in `site.json`, add `"subdomains": { "base": "example.com", "skip": ["blog"] }`. `base` is your site's domain. `skip` lists every subdomain you use for something else: it is never a garage, and nobody can take it as a username. www, api, admin, mail, dev, staging, status, cdn and assets are always kept (www goes to the site itself). check that none of your accounts already has one of these names: the account keeps its name, but its address shows nothing. then build and deploy.
2. in cloudflare's dns for the domain, add a record: type `AAAA`, name `*`, content `100::`, proxied. nothing is sent to that address: the route below answers instead.
3. in the cloudflare dashboard, add a route to your worker: `*.example.com/*`. for each subdomain in `skip`, add a route with no worker (`blog.example.com/*`): a route comes before a custom domain on the same address, so without one the garages' route would take it over. if `wrangler.jsonc` has `routes` of its own, put `{ "pattern": "*.example.com/*", "zone_name": "example.com" }` there too, so the file and cloudflare agree. taking a route out of the file later may not take it out of cloudflare: check the dashboard, and remove it there.
4. cloudflare's free certificate covers one level under your domain (`name.example.com`), so there's nothing more to set up. open one of your garages' addresses to check.

## run it on your own computer

put `ADMIN_CODE_SHA256=<the sha-256>` in a file named `.dev.vars`, then `npx wrangler@4 dev --local --port 8787` and open http://localhost:8787.

## updating your copy

a new version changes the code, not your garage: the vehicles stay in your database. if anything there can't be replaced, back it up first (admin, then "download backup now"). bring the new files in with `git pull`, or copy them over yours, keeping your copy's own:

- `site.json`, its `signin` most of all: a different one, and nobody can sign in.
- `wrangler.jsonc`: your database's id, and any name you changed.
- the privacy and terms you made true for your copy, and anything else you changed. read the new ones beside them: a new version can change what they need to say.

once you've committed your own changes, `git pull --no-rebase` stops with conflicts in the built files (`public/` and `src/worker.js`): that's expected, and the build writes them again. settle any conflict in a file outside those two yourself, then run the build and commit.

then `node tools/build.js`, `node tools/test.js` and `npx wrangler@4 deploy`. the server adds any new table or column to your database itself, on its first request, and your admin code stays where cloudflare keeps it.

once 3.335 or newer has run on your site, don't put a version older than 3.335 back, by cloudflare's rollback or by an older commit: since 3.335 a page sends only what was changed, and an older server clears what isn't sent. if something is wrong, fix it in a newer version. (a site's version is `APP_VER` in `app/js/05x-version-and-names.js`.)

## limits

an account holds 1,000 vehicles, 1,000 items to a vehicle and 10,000 items in all (`src/server/06-saves-and-accounts.js`). adding from a csv says what it will leave out before anything is added.

## encrypted backups

with node 24.7 or newer, `node tools/backup/key.js` makes a key on your computer: a key file to keep safe, and a public line starting `lbk2`. paste the line into admin's backup card ("turn on encryption"), open the short check file it gives you with `decrypt.js` below, and type the code it shows. from then on every backup is sealed, and only that key file opens one. turn this on before the first night's copy, and make your privacy notice say how your backups are protected.

```
node tools/backup/decrypt.js encryption-key-xxxxxxxx.txt backup-2026-11-30.json.gz.enc
```

lose the key file and those backups can't be opened. `node tools/backup/restore.js <backup>.json.gz` loads an opened backup into a fresh local database to check it.

## changes

this repository is copied from the code lebs.haus runs, one release at a time, so pull requests can't be merged here. to report a problem or suggest something, write to hello@lebs.haus. security problems: [SECURITY.md](SECURITY.md).

## license

the code is under the [mit license](LICENSE). the lebs.haus name and logo aren't, so your copy goes by its own name. [`NOTICE`](NOTICE) lists what came from other people.
