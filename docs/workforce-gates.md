# Worker-entry gates (0.2.44)

Shutting down a wind plant now removes its thirteen estimated open job slots, while retaining its thirteen-slot total capacity. Reopening restores the estimate. The HUD and building inspector show open versus total estimated slots. Maintenance still follows the separately recovered open/closed rules.

`tools/recover_workforce_gates.py` reuses the original destination extractor and retains the six vehicle/pedestrian worker registrations bound to workforce provider `30645625` on wind base `b5923139-a8a8d19e`. Every entry requires flag 19 (OpenForBusiness). The existing original switch program clears that flag, proving rejection at every worker entrance while closed. The generic visitor entrance is not treated as a worker entrance. The attached turbine and water tower have no worker-entry bindings in this provider and zero job capacity.

`assets/rules/workforce-gates-source.json` retains all six binding/sink records, package property hashes and main AEB hash `a388e3c15080a4721e7d0047da180f6ee9f38292060c67892fa34b952564c381`. The small runtime profile lives in the already-loaded unit-controls data; normal play makes no new asset or network request. Extraction fails if the expected binding closure changes.

`knownSinkFlags` tracks which flags are actually known. A mismatch can reject an entry; unknown flags remain unknown. Matching the OpenForBusiness flag does not grant admission. Other sink flags, resource capacity, active shifts, transport, path selection and automatic dispatch remain unresolved. These values are estimated job slots, not employed workers. No substitute moving traffic is introduced.

Only computed job/happiness reports change. Growth, tax, treasury, pending-command format and serialized city state are unaffected, so old pending work needs no new replay policy. Existing manual save, optional five-minute autosave and five-minute region refresh remain unchanged.
