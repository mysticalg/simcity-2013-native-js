# Independent frontend and shared-city recovery (0.2.40)

The playable frontend, original runtime assets, audio, maps and code are published on GitHub Pages at https://mysticalg.github.io/simcity-2013-native-js/. The Pages workflow runs its own tests and static build; it has no SSH key, ID Recordings request or backend deployment dependency. The old homepage redirect is removed. ID Recordings remains the authoritative region API and SQLite database.

## Immediate guest play

Pages obtains a guest session automatically through the region API; no login, signup or name prompt is required. A scoped bearer session is remembered in this browser, avoiding third-party cookie requirements. CORS accepts only the Pages origin and the existing service origin for writes. Expired bearer sessions cannot silently create a replacement identity. Existing ID Recordings guest cookies still work there. The optional **Use previous guest identity** window creates a new session for that same guest and sends it only to the Pages origin; no secret appears in the URL. It can transfer a guest cookie already present in the same browser, not recover an unknown guest from another computer.

The optional mayor display name is remembered on that guest. Claimed city metadata retains its creator/owner identity and displays that guest’s current name. Equal names confer no access or ownership. Existing unnamed creators appear as Guest mayor.

## One shared city, during an outage

There is no separate local single-player city. A city opened while the service is available caches its authoritative base, region/site metadata and identity. Construction commands, tax/speed changes and simulated ticks are retained in a compact browser recovery journal. A cached editable city continues locally when requests fail, and reopening it after a reload restores its base plus pending commands in order. Pages must remain reachable; this release does not install a service worker for a complete internet outage. An uncached remote city cannot be invented or claimed offline.

The journal stays local; it does not send every click or tick to the region. Base snapshots and in-flight save IDs survive reload. A single atomic checkpoint advances the cached base and retires older journals, using a generation as well as a revision. This also prevents explicitly discarded work from reappearing. Storage errors are reported; keep the tab and export work if browser storage is unavailable/full. Clearing browser data deletes its guest credential and recovery cache.

Network restoration, **Reconnect**, or the existing five-minute region refresh attempts recovery. Pending offline work is automatically submitted as the original command batch, even with ordinary autosave off. An already-attempted batch keeps its idempotent ID in case its response was lost. This is a reconnect recovery operation, not a new per-click or 30-second sync. Normal online saves remain manual or optional every five minutes, off by default. Pages has no reconnecting WebSocket or heartbeat.

The server validates the current permission, original revision, command rules and retry identity. If another editor changed the cloud city, or access was protected, both cloud state and local work remain intact. There is no silent merge or upload of a browser snapshot. **Export pending work** downloads a recovery JSON. The explicit **Discard pending work & load cloud** action requires confirmation and abandons only that browser’s pending commands. A browser Web Lock prevents two tabs of the same guest from replacing the same recovery journal. Automatic semantic merging and cross-device identity recovery are not implemented.

## Open and Protected cities

The additive SQLite migration gives all existing and new cities **Open** as their default, preserving owner, state, revisions and action history. Open allows any guest to edit and explicitly reset a claimed city; it does not transfer its ownership. Region lists offer Edit open city and Reset. **Protected** permits only the owner to edit/reset. Only the stable owner can change this setting, through the city header. Pause and save pending work first. Permissions are validated again when offline commands arrive; an old offline permission is not authority. Revision checks prevent simultaneous editors from silently replacing each other’s progress.

## Verification

Automated checks cover browser journal generations/revisions, command replay, anonymous Pages sessions, exact allowed-origin CORS, malformed/expired credentials, Open editing/reset, owner-only protection, rejection of queued edits after protection, stale revisions, creator names and unchanged ownership. Existing visitor-rejection tests explicitly protect their fixtures.

A real Chrome flow used a separate static frontend and API. With the API returning HTML 503, mouse road construction and simulation continued. Reload restored the exact city. A network-restoration event automatically saved it. An accepted save with a lost response retried without advancing its revision twice. A second guest edited the same Open city; the first editor’s conflicting pending work and the cloud version both survived, and confirmed discard loaded the cloud state. No game asset request went to the backend. These tests use task-owned test cities, not destructive edits to public cities.

The existing 11-civic-lot motion scene remained about 60 FPS on Chrome/RX 580 at 1600×1000, with no idle draws, city writes, warnings or browser errors. This is a bounded hardware/scene check.

## Cache-first startup (0.2.41)

Previously, reopening cached work could wait for successive five-second session/city request timeouts. Cached region browsing and city opening now return without making an API request. After the interface becomes usable, one background session/region check determines connectivity. Overlapping reconnect checks share one in-flight check; browsing a confirmed offline cache adds no network retries. The region retry cadence remains five minutes, plus explicit Reconnect and the browser’s network-restoration event.

Checking is distinct from confirmed offline: normal online drafts restored from cache stay manual, whereas confirmed outage work remains eligible for automatic reconnect recovery. A changed guest identity is rejected before replacing the cached identity or its credential. An explicit previous-guest connection waits for any existing session check and requires returning to Region first.

263 automated tests pass. The complete browser recovery flow also opens the cached city while the background API response is deliberately withheld, before releasing that request. It observes exactly one background request and retains the manual-save, offline replay, idempotency, conflict and duplicate-tab guarantees tested above. The bounded local run reopened the cached city in 2.77 seconds including the interface and renderer; this is not a cross-device startup guarantee.
