#!/usr/bin/env bash
# Installs only the dedicated SimCity service and one additive HTTPS route.
set -euo pipefail
sha=${1:?release SHA required}
archive_hash=${2:?archive SHA256 required}
[[ "$sha" =~ ^[0-9a-f]{40}$ && "$archive_hash" =~ ^[0-9a-f]{64}$ ]]
archive="/tmp/simcity-native-$sha.tar.gz"
printf '%s  %s\n' "$archive_hash" "$archive" | sha256sum -c -
base=/opt/simcity-native
release="$base/releases/$sha"
sudo -n true
node --input-type=module -e 'import {DatabaseSync} from "node:sqlite";const db=new DatabaseSync(":memory:");db.close()'
if ss -H -lnt '( sport = :18795 )' | grep -q .; then
  systemctl is-active --quiet simcity-native || { echo 'Port belongs to another service'; exit 1; }
fi
sudo install -d -m755 "$base" "$base/releases"
sudo install -d -m700 "$base/backups"
if ! test -d "$release"; then
  sudo install -d -m755 -o deploy -g deploy "$release"
  tar -xzf "$archive" -C "$release" --no-same-owner
  printf '%s\n' "$sha" > "$release/.release-id"
  sudo chown -R root:root "$release"
fi
test "$(cat "$release/.release-id")" = "$sha"
old_release=$(readlink "$base/current" || true)
nginx_file=$(readlink -f /etc/nginx/sites-enabled/idrecordings)
[[ "$nginx_file" == /etc/nginx/* && -f "$nginx_file" ]]
stamp=$(date -u +%Y%m%dT%H%M%SZ)
backup="$base/backups/idrecordings-$stamp.conf"
sudo cp -p "$nginx_file" "$backup"
old_unit="$base/backups/unit-$stamp.service"
if test -e /etc/systemd/system/simcity-native.service; then
  grep -q '^Description=SimCity native browser region server$' /etc/systemd/system/simcity-native.service
  sudo cp -p /etc/systemd/system/simcity-native.service "$old_unit"
fi
old_snippet="$base/backups/snippet-$stamp.conf"
if test -e /etc/nginx/snippets/simcity-native.conf; then sudo cp -p /etc/nginx/snippets/simcity-native.conf "$old_snippet"; fi
rollback() {
  echo 'Rolling back only SimCity release/routing changes'
  sudo cp -p "$backup" "$nginx_file"
  if sudo test -f "$old_snippet"; then sudo cp -p "$old_snippet" /etc/nginx/snippets/simcity-native.conf; fi
  if sudo test -f "$old_unit"; then sudo cp -p "$old_unit" /etc/systemd/system/simcity-native.service; fi
  if test -n "$old_release"; then
    sudo ln -sfn "$old_release" "$base/current"
    sudo systemctl daemon-reload
    sudo systemctl restart simcity-native || true
  else
    sudo systemctl stop simcity-native || true
  fi
  sudo nginx -t && sudo systemctl reload nginx || true
}
trap rollback ERR
#Keep the existing city database and any WAL files together while only this
#service is stopped. Backups stay private; rollback never replaces user data.
if test -d /var/lib/simcity-native; then
  if systemctl is-active --quiet simcity-native; then sudo systemctl stop simcity-native; fi
  data_backup="$base/backups/data-$stamp"
  sudo install -d -m700 "$data_backup"
  sudo cp -a /var/lib/simcity-native/. "$data_backup/"
fi
sudo ln -sfn "$release" "$base/current"
sudo install -m644 "$release/deploy/simcity-native.service" /etc/systemd/system/simcity-native.service
sudo install -m644 "$release/deploy/simcity-native.nginx.conf" /etc/nginx/snippets/simcity-native.conf
sudo systemctl daemon-reload
sudo systemctl restart simcity-native
for attempt in $(seq 1 30); do
  if curl -fsS -o /dev/null http://127.0.0.1:18795/; then break; fi
  sleep 1
done
curl -fsS -o /dev/null http://127.0.0.1:18795/
sudo python3 - "$nginx_file" <<'PY'
from pathlib import Path
import sys
path=Path(sys.argv[1]);text=path.read_text()
line='    include /etc/nginx/snippets/simcity-native.conf;\n'
if line not in text:
    anchor='    include /etc/nginx/snippets/sf2-relay-location.conf;\n'
    if text.count(anchor)!=1:raise SystemExit('Expected HTTPS routing anchor not unique; no edit made')
    path.write_text(text.replace(anchor,anchor+line,1))
PY
sudo nginx -t
sudo systemctl reload nginx
for attempt in $(seq 1 20); do
  status=$(curl -sS -o /dev/null -w '%{http_code}' --max-time 10 --resolve www.id-recordings.com:443:127.0.0.1 https://www.id-recordings.com/simcity/ || true)
  if test "$status" = 200; then break; fi
  sleep 1
done
printf 'SimCity origin routing HTTP=%s\n' "$status"
test "$status" = 200
for attempt in $(seq 1 15); do
  status=$(curl -sS -o /dev/null -w '%{http_code}' --max-time 15 https://www.id-recordings.com/simcity/ || true)
  if test "$status" = 200; then break; fi
  sleep 1
done
printf 'SimCity public routing HTTP=%s\n' "$status"
test "$status" = 200
curl -fsS -o /dev/null --max-time 20 https://www.id-recordings.com/
systemctl is-active nginx php8.3-fpm mysql supervisor simcity-native
sudo systemctl enable simcity-native
trap - ERR
printf 'SIMCITY_DEPLOYED release=%s url=https://www.id-recordings.com/simcity/\n' "$sha"
