# City-owned native citizen resources

`City.nativeGlobals` now owns the original shared resource bins used by the
recovered residential creation, move-in intake, worker registration, departure
and arrival records. The dependency catalogue explicitly selects 157 resources
from those records and their actual property-key substitutions. Every resource
has an unambiguous original declaration and a recorded initial amount at each
of the ten bundled city sites. Browser terrain loading and server city creation
use the same source site; they do not share mutable inventories between cities.

`tools/recover_city_global_resources.py` records hashes of the original decoded
programmes, declarations and site snapshots. `NativeCityGlobals` creates fresh
state from that site's bootstrap and validates its source identity. The browser
budget balance is not duplicated in this selected native citizen inventory.

City saves retain changed amounts, capacities, explicit resource coverage and
original-site identity. Restore validates all rows before replacing the current
state; invalid ownership, duplicate resources, missing covered rows and invalid
capacities cannot partially overwrite it. An explicitly older partial coverage
remains partial: newly supported resources are not filled from initial values
during a reload. A legacy city without native global state keeps that state
uninitialized, rather than treating a populated browser city as a fresh native
save. This does not reset, migrate or seed its residents or jobs.

The actual browser/shared-server check in
`work/native-city-globals-browser-verification.json` creates an isolated city
using an in-memory server, checks its 157 owned bins, saves a tax command through
the normal command endpoint and reloads the browser. The same native state
survives both server replay and reload with no external requests or user-city
changes. The focused tests additionally execute an actual original residential
counter rule against the City-owned local/global bins, preserve the resulting
change through JSON, compact snapshots and offline command replay, and test
malformed-state rejection and all source sites.

This is a live state-ownership connection, not an active journey scheduler.
Original creation/map/event state, Unit lifetime references, construction and
incoming-resident delivery, worker scheduling, transactions, routes, actors and
renderer attachment must operate on these same owned bins before normal-city
cars or walking Sims can be considered working. Passing persistence checks
does not establish visible traffic.
