# Original utility on/off player rules

Version 0.2.19 connects the original utility switch program to the playable city. Inspect a wind plant or water tower and choose **Shut down / Reopen**, use keyboard **O**, or controller **X**. Controller **A** now selects lots in Inspect mode using the pad cursor. Buttons retain native keyboard Enter/Space activation. Visiting/preview guests can inspect the control but cannot operate another guest's utility. Physical controller behavior remains unverified.

## Recovered source

The installed UI `67771f5c:40464200:7ccc548c` defines `PopupItems.kOnOffToggle`. Its command is `runSelectedUnitAndAttachedPlayerRule` with player-rule ID `0c614160`. It reads Normal/Vacant, the non-sim ShowOnOffToggle property, OpenForBusiness, and the module/base-open condition. The original constants identify OpenForBusiness as flag index 19, Normal 14, Vacant 22 and Rubble 15. This is a player-rule ID, not a compiled UnitRule ID and not a telemetry event.

The active original provider `00b1b104:40e0c700:44f5cf6c` maps that player rule to UnitRule `9400af3f` and creation-event column `08327d49` to `63e5ea68`. Its separate local resource `44f5cf6c` has capacity one and declared initial amount zero. The initializer adds one and sets OpenForBusiness unless Rubble is set. The player root consumes that one and clears OpenForBusiness; its failure continuation invokes the initializer, reopening the unit. Both rules have original min/max application count one. Schedule metadata remains evidence and does not create a sixteen-tick automatic toggle.

`tools/recover_unit_controls.py` verifies the enabled provider, UI property and module identities for the wind plant `b5923139`, its attached small turbine `d552c1f3`, and water tower `bbf240b9`. The plant's connected preplaced turbine has the original module flag, so the same player operation reaches both independent inventories. Only the two compact rule bodies, one bin declaration and required bindings are downloaded: `unit-controls.json` is 2,263 bytes in this extraction. The source UI/property/compiled-library hashes are retained in `unit-controls-source.json`, which is not fetched during play.

## Runtime boundary and persistence

The live lot stores a **partial switch state** for its supported root/attached units: asset identity, switch-bin amount and open status. These do not claim to be complete native unit bins, control flags or simulation objects. `runUnitRule` executes the original resource/control operations and returned failure continuation against independent bin/flag contexts. The player command is bounded to the two recovered rule bodies. Attached-unit edits are staged before the lot state is replaced, so malformed state cannot partially change the live assembly. Invalid saved switch data is rejected. Older saves without a switch state retain the default open behavior until this new control is used; new utility construction runs the explicit switch initializer for the partial state.

The current city's grown/non-abandoned state supplies the UI eligibility boundary; original full construction, Normal/Vacant transitions, initializer graph and lifecycle remain unfinished. Closing stops that utility's **existing provisional supply calculation**; opening restores it. This does not turn the existing aggregate power/water distribution or wind calculation into the native transaction simulation. Jobs and maintenance totals keep their earlier behavior. Closed-building maintenance depends on further original property/global-budget specialization, so no zero charge is invented. The inspector states that charges currently stay unchanged. Original switched graphics states and automatic turbine controller timing remain separate incomplete work.

Switch actions are local draft commands. Only explicit Save city or enabled five-minute autosave publishes them. The server replays the same native program, verifies ownership and deduplicates retries with the existing batch identity. Compact city snapshots carry the switch state without resending road geometry. Visitors receive the saved state when browsing/reopening the city; no new polling, background simulation or unpaused city subscriptions are added.

## Original sound effects

The original UI names `kInstanceOnSwitch` / `kInstanceOffSwitch` resolve to typed Wwise event paths:

| Effect | Event | Action | Sound | Embedded media |
| --- | --- | --- | --- | --- |
| On | 2287207141 | 406657676 | 595798844 | 579387711 |
| Off | 2302712689 | 743723316 | 835461660 | 890976140 |

`tools/recover_switch_audio.py` follows the typed Event → Action → Sound → embedded-media records, decodes through vgmstream and converts to browser Vorbis. These are the recovered original clips, not lossless WEM playback or a full Wwise event implementation; other original event actions remain recorded but unimplemented. The two Ogg files total 40,926 bytes and load once when the owner inspects/uses a utility. Mute/volume and the initial Play audio unlock are preserved. `assets/audio/switch-paths.json` retains event/media hashes and decoded frame/rate/channel metadata without being requested during play.

## Validation

Tests cover both original branches, source IDs/declaration, independent plant/turbine state, the native rubble guard, invalid-state rejection, city save round trips, compact snapshot propagation and unchanged treasury/maintenance. An isolated HTTP test replays construction plus shutdown, retries the identical batch without toggling twice, rejects a visitor's edit and reopens successfully. Browser checks build on an original city site, select through the actual inspector, operate by mouse, keyboard and a simulated pad, exercise pad disconnect, verify original switch audio scheduling, observe no writes with autosave disabled after five minutes, publish two manual batches and one optional five-minute autosave, and confirm saved state through a separate visitor's region browsing. Software checks do not establish physical-controller behavior, complete native lifecycle, utility parity or full game completion.

The original maintenance provider and its complete eleven-rule branch graph are now retained separately, including the other registered on/off providers and inherited category keys. The full command has more side effects than the switch pair currently executes. Maintenance shutdown changes remain unimplemented; its recovered adjustment continuation is now used independently for city budget settlement. [Maintenance and budget evidence](original-budget-adjustment.md).

## Current maintenance update

Version 0.2.43 implements the bounded global-resource-key selector 14 and derives utility maintenance from the original creation/close/reopen program. Closed wind/tower maintenance now stops under the current policy; older pending work retains its prior costing until saved. This supersedes the earlier unsupported-selector/unchanged-charge notes above. Full lifecycle, other player-command providers, jobs and global simulation remain incomplete. [Evidence and boundaries](utility-maintenance.md).
