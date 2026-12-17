#!/bin/bash
# nightly backup, Mac setup. Run once:  bash install-mac.sh   (run it again to update: return keeps the key already saved)
# run it once per site: each gets its own key, job and file names, so they don't replace each other
# - asks for the site's address (https only: the key is sent to it)
# - asks for the download key (admin tools → backup → make download key) and keeps it in your Keychain, not in a file
# - asks where the copies go (a folder on this Mac, or on an external drive)
# - checks every hour and saves at most one copy a day, so a night the Mac was asleep or the drive was unplugged
#   is caught up the next time it can.
# - keeps each copy 30 days, then deletes it, the same as the site's own nightly copies. only a file named for the site, like example-com-YYYY-MM-DD.json.gz
#   (or example-com-YYYY-MM-DD.json.gz.enc, a sealed one) in the chosen folder is ever deleted, by the date in its name; any other file or folder there is left alone.
# - once encrypted backups are turned on in admin tools, the copies are sealed (.enc): they stay sealed here, and open only with the key file saved when they were
#   turned on (node tools/backup/decrypt.js).
set -e

read -r -p "the site's address (https://example.com): " SITE
SITE="${SITE%/}"
[[ "$SITE" =~ ^https://[A-Za-z0-9.-]+$ ]] || { echo "that doesn't look like a site's address (https://example.com)"; exit 1; }
# each site its own setup, so two sites can be backed up side by side: its own keychain entry, job, log and file names, made from its address
HOST="$(echo "${SITE#https://}" | tr 'A-Z' 'a-z')"
SVC="$HOST backup"; LABEL="site.backup.$HOST"; PFX="$(echo "$HOST" | tr '.' '-')"
DIR="$HOME/Library/Application Support/$SVC"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
RE="^$PFX-([0-9]{4}-[0-9]{2}-[0-9]{2})\\.json\\.gz(\\.enc)?\$"
HAVE=0; if security find-generic-password -s "$SVC" -a backup >/dev/null 2>&1; then HAVE=1; fi
if [ "$HAVE" = 1 ]; then read -r -s -p "download key (return keeps the one already saved): " KEY; else read -r -s -p "download key: " KEY; fi; echo
KEEP=0
if [ -z "$KEY" ] && [ "$HAVE" = 1 ]; then KEEP=1
else [ ${#KEY} -eq 64 ] || { echo "that doesn't look like a download key (it's 64 characters: admin tools → backup → make download key)"; exit 1; }; fi
read -r -p "save copies in [$HOME/$HOST backups]: " DEST
DEST="${DEST:-$HOME/$HOST backups}"; DEST="${DEST/#\~/$HOME}"

# copies are kept 30 days, then deleted: say so, and say how many already there would go now, before anything is changed
CUT="$(date -v-30d +%Y-%m-%d)"; OLD=0
for p in "$DEST"/"$PFX"-*.json.gz "$DEST"/"$PFX"-*.json.gz.enc; do
  if [ -f "$p" ] && [ ! -L "$p" ] && [[ "${p##*/}" =~ $RE ]] && [ "$(( 10#${BASH_REMATCH[1]//-/} ))" -le "$(( 10#${CUT//-/} ))" ]; then OLD=$((OLD + 1)); fi
done
echo "copies are kept for 30 days, then deleted, the same as the site's own nightly copies."
echo "only files named $PFX-YYYY-MM-DD.json.gz or $PFX-YYYY-MM-DD.json.gz.enc in that folder are ever deleted."
if [ "$OLD" -gt 0 ]; then
  read -r -p "$OLD already in $DEST are older than 30 days and would be deleted now. continue? [y/N] " YES
  [[ "$YES" == [yY]* ]] || { echo "nothing was changed"; exit 1; }
fi

if [ "$KEEP" = 0 ]; then security add-generic-password -U -s "$SVC" -a backup -w "$KEY"; fi
mkdir -p "$DIR"
{ echo '#!/bin/bash'; printf 'DEST=%q\nSITE=%q\nSVC=%q\nPFX=%q\n' "$DEST" "$SITE" "$SVC" "$PFX"; } > "$DIR/backup.sh"
cat >> "$DIR/backup.sh" <<'SCRIPT'
# an external drive that isn't plugged in: try again next hour (never write into /Volumes by mistake)
case "$DEST" in /Volumes/*) VOL="/Volumes/$(echo "${DEST#/Volumes/}" | cut -d/ -f1)"; [ -d "$VOL" ] || exit 0 ;; esac
mkdir -p "$DEST" || { echo "$(date) failed: couldn't make $DEST"; exit 1; }
# copies are kept 30 days: a file named example-com-YYYY-MM-DD.json.gz (or .json.gz.enc) dated 30 days back or earlier is deleted, so 30 are kept (today's and the 29 days
# before), the rule the site's own nightly copies follow.
# nothing else is touched (other names, folders, links). it runs only while today's copy is safely there, so days of failed saves never empty the folder
prune() {
  local cut p n re="^$PFX-([0-9]{4}-[0-9]{2}-[0-9]{2})\\.json\\.gz(\\.enc)?\$"
  cut="$(date -v-30d +%Y-%m-%d)" || return 0
  for p in "$DEST"/"$PFX"-*.json.gz "$DEST"/"$PFX"-*.json.gz.enc; do
    [ -f "$p" ] && [ ! -L "$p" ] || continue
    n="${p##*/}"
    [[ "$n" =~ $re ]] || continue
    if [ "$(( 10#${BASH_REMATCH[1]//-/} ))" -le "$(( 10#${cut//-/} ))" ]; then rm -f -- "$p" && echo "$(date) deleted $n"; fi
  done
  return 0
}
F="$DEST/$PFX-$(date +%Y-%m-%d).json.gz"
if [ -s "$F" ] || [ -s "$F.enc" ]; then prune; exit 0; fi
KEY="$(security find-generic-password -s "$SVC" -a backup -w)" || { echo "$(date) failed: no download key in the keychain"; exit 1; }
# a sealed copy (the site says so in a header) is checked as far as it can be without the private key: it starts with LBK1 or LBK2 and is more than its header.
# a plain one has to be a whole gzip file. either way it only counts once it passes
T=""
if curl -fsS --retry 3 --max-time 300 -H @<(printf 'Authorization: Bearer %s\n' "$KEY") -D "$F.hdr" -o "$F.part" "$SITE/api/backup"; then
  if grep -qi '^x-backup-encrypted: 1' "$F.hdr"; then
    if [ "$(head -c 4 "$F.part")" = "LBK1" ] || [ "$(head -c 4 "$F.part")" = "LBK2" ] && [ "$(wc -c < "$F.part")" -gt 400 ]; then T="$F.enc"; fi
  elif gzip -t "$F.part"; then T="$F"; fi
fi
rm -f "$F.hdr"
if [ -n "$T" ]; then
  mv "$F.part" "$T"; echo "$(date) saved $T"; prune
else
  rm -f "$F.part"; echo "$(date) failed"; exit 1
fi
SCRIPT
chmod 700 "$DIR/backup.sh"
mkdir -p "$HOME/Library/LaunchAgents"
cat > "$PLIST" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key><array><string>/bin/bash</string><string>$DIR/backup.sh</string></array>
  <key>StartInterval</key><integer>3600</integer>
  <key>RunAtLoad</key><true/>
  <key>StandardOutPath</key><string>$DIR/log.txt</string>
  <key>StandardErrorPath</key><string>$DIR/log.txt</string>
</dict></plist>
PL
# the first copy runs as soon as the job is loaded. the setup waits for today's file, or for the job's own line saying it failed (every way it stops short says
# "failed"), up to the download's own limit (300 seconds a try), and says which: an older copy already in the folder isn't today's
TODAY="$DEST/$PFX-$(date +%Y-%m-%d).json.gz"
LOGN="$(wc -l < "$DIR/log.txt" 2>/dev/null || echo 0)"; LOGN="${LOGN//[^0-9]/}"
launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$PLIST"
GOT=""; i=0
while [ "$i" -lt 330 ]; do
  if [ -s "$TODAY" ] || [ -s "$TODAY.enc" ]; then GOT=ok; break; fi
  if tail -n +"$(( ${LOGN:-0} + 1 ))" "$DIR/log.txt" 2>/dev/null | grep -q ' failed'; then GOT=failed; break; fi
  sleep 1; i=$((i + 1))
done
if [ "$GOT" = ok ]; then echo "done. today's copy is in: $DEST"
elif [ "$GOT" = failed ]; then echo "set up, but the first copy didn't save. see: $DIR/log.txt"
elif [ -e "$TODAY.part" ]; then echo "set up. the first copy is still downloading: it will be in $DEST when it's done (see: $DIR/log.txt)"
else echo "set up, but the first copy didn't save yet. see: $DIR/log.txt"; fi
