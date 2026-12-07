# Original building and road inspection

The Info tool can render the installed game's SCRUI building rollover and road
selection layouts. This replaces the legacy inspector while the original frame
is ready; a resource or controller error restores the legacy inspector. It does
not add a second inspection panel over the first.

`tools/recover_native_inspector.py` reads the installation without changing it.
It follows each supported unit's inherited visual reference and records the
original rollover layout, icon, base/extended item IDs and population item. The
126 supported assets currently resolve to layout `67771f5c:0b074e5a:2bdc8bdd`.
The shared SCRUI engine, skins and fonts remain in `assets/ui/native-runtime`;
new layouts, locale tables, image paths and recovery receipts are in
`assets/ui/native-inspector`. The recovery has eight layouts, 27 referenced
image paths and no missing referenced images. Images already recovered by the
shared runtime are reused after checking that their original bytes match.

The adapter binds current browser fields into the original title/icon and
two-line item layouts. Roads use `Layouts/Rollovers/RoadSelect.js`. The operating
button uses `PopupMenuItemToggle-onOff.js`, including its original on/off art,
selection animation and popup footer placement. Its centering and footer height
follow `scrui.cPopupMenu.UpdateItemPositions` and
`simcity.cRolloverUI.ShowBuildingPopupMenu` from the recovered controller
`67771f5c:40464200:7ccc548c`. Building close references override the nested
button's ID; the adapter resolves the actual button rather than the enclosing
layout with the same ID. The road panel gains the unchanged original CloseButton
as a browser navigation adaptation.

The host API is `mountNativeInspector` in `src/native-inspector.js`:

- `showBuilding` takes the selected unit identity/asset, title, description,
  hint, optional development fields/maintenance, operating state and editability.
- `showRoad` takes the selected segment identity, title, description, hint,
  editability and the available upgrade/downgrade labels and conditions.
- Callbacks dispatch the existing browser unit toggle or road change; the frame
  does not create simulation commands or make persistence requests.

Messages must come from the same-origin owned iframe. A selection token rejects
actions from an earlier selection. Editing actions are checked against current
permissions and available road operations again at the host boundary. Closing
and inspection remain available while read-only. Long detail fields keep the
original row's ellipsis and expose their full current text on hover.

This is original artwork/layout with supported browser data bindings. Static
unit visual definitions can describe construction state, so their recovered
item lists are not presented as the fully developed original game's live query
result. Native advisers, module editing, follow cameras, native population
meters and unimplemented simulation statistics are not synthesized. The
unsupported road beautification button is hidden. Placement is a responsive
bottom-right browser panel, rather than the original world-tracked rollover.

Verification:

- `node --test tests/native-inspector.test.js` checks recovery hashes, every
  layout/image/locale reference, all supported building mappings and original
  control bindings.
- `work/native-inspector-verification.json` records the isolated browser check
  using the actual SCRUI engine and assets at 1280×720 and 800×600. It verifies
  shutdown/reopen, read-only controls, stale-selection rejection, development
  fields, road upgrade dispatch, disabled downgrade, Escape, and replacing the
  legacy panel. All referenced document images decode; no page errors, missing
  resources or write requests occurred.
- Screenshots `work/native-inspector-{wind,residential,residential-800,road}.png`
  were inspected, including the original operating footer's visible placement.

`main.js` now supplies live building/road state through `inspection-state.js`,
publishes changes during HUD updates, and uses the existing toggle/road-change
commands for local or shared-city editing. Tool changes, empty selection, city
refresh and Close/Escape clear the frame. The legacy panel remains the fallback
if the original resources fail to load.

`work/native-inspector-main-verification.json` additionally checks the actual
main controller and rendered City in an isolated browser: the Info toolbar
selects a placed utility; its native button shuts it down and reopens it;
native road buttons change the actual segment up and down; Close, Escape,
construction selection and empty selection dismiss the original frame. No user
city, backend command, identity or pending work is changed by this fixture.
Deployment is verified separately from these local checks.
