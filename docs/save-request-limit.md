# Manual-save request limit repair (0.2.38)

The HTTPS SimCity proxy had a 16 KB request-body limit, while the region API accepts up to 2 MB. A manual save containing enough pending commands could therefore be rejected before reaching the game server. Nginx returned an HTML 413 page; the client tried to parse it as JSON and displayed the reported `Unexpected token '<'` error.

A fresh hosted visitor request with 32 KB of padding reproduced HTTP 413 and `text/html`, beginning with `413 Request Entity Too Large`. It targeted an unowned city with an invalid command and could not change public city data. The isolated SimCity proxy now accepts `2m`, matching the existing 2,097,152-byte API ceiling. Ownership, same-origin, revision, command-count and action validation remain in force. The limit is bounded, not unlimited.

The client now handles non-JSON proxy responses deliberately and retains their HTTP status, replacing parser noise with a readable save/service error. It continues to retain pending changes and the existing idempotent batch ID. There is no automatic per-click upload, new polling or changed autosave/region-sync interval.

**For an already-open affected tab:** after deployment, press **Save city** again before reloading. The old client already retains its failed draft and can retry successfully once the proxy limit is corrected. Reloading first would discard the in-memory unsaved draft after the browser warning.

A local owner browser test queued 651 valid commands through normal UI input handling, producing 16,795 bytes. The first explicit Save was intercepted with the same HTML 413 response. The pending marker and draft remained, and server revision stayed zero. A second explicit Save sent the identical body and ID, succeeded at revision one, preserved the expected treasury/tax state and cleared the pending marker. Clicking Save again without new changes sent no request. No browser page exception occurred. Response tests also cover HTML 502/503/504 and malformed HTTP 200 responses, as well as JSON API errors.

Density growth and building/zone texture work are separate ongoing changes; this repair does not alter city simulation or existing assets.
