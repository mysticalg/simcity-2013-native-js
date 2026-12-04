# Road joins and original civic/park construction

Version 0.2.28 makes visible construction changes: road endpoints attach across the actual recovered road footprint, roads can be drawn at free angles, and the new **Plops** tool offers fourteen original civic buildings and parks.

## Road fix

The previous placement code snapped only within eight metres of a centreline and forced each road onto a horizontal or vertical axis. A pointer on the visible edge of a 48-metre entrance could miss that tolerance. A new street could similarly stop outside another street's centreline, leaving a visible gap and a disconnected network.

Placement now tests raw pointer endpoints against each existing road's recovered half-width plus eight metres, then attaches eligible points to its centreline/end. Unattached points use the existing eight-metre construction grid. The preview and committed construction use the same resolver, and the server replays it from the original command points. Duplicate stretches are rejected before spending money. Terrain, lot-clearance and city-boundary checks remain active.

Both failures were reproduced with actual mouse drags in the original Clearwater layout: an entrance join and a street-to-street join. Before the change, both constructed streets were disconnected. With the same drags, both connect and the gaps close. Diagonal construction, pricing, save restoration and server replay are tested too.

Snapping tolerance and the planar road network remain reconstruction choices. Original junction meshes, grading, bridges, traffic and lane/turn behavior are still incomplete. Existing saved roads are not moved automatically; a short connector can repair an old gap. A regression test covers the previously saved disconnected entrance case.

## New selectable plops

| Civic services | Parks and recreation |
| --- | --- |
| Town Hall | Rides Playground |
| Clinic | Swings Playground |
| Fire Station | Blacktop Park |
| Police Station | Colorful Path Park |
| Grade School | Wavy Path Park |
| Shuttle Bus Depot | Straight Path Park |
| | Medium Skate Park |
| | Small Fountain Park |

The original Menu2 `0975695f` references identify the Unit definitions. Titles come from the installed English localization table. The recovery preserves original geometry, material inputs, lot masks/palettes, footprints, construction-price and upkeep values. Source package/TGI/hash receipts and converted model/texture hashes are in `assets/plops/provenance.json`. Source files are read without changing the installation.

The school includes its authored bus lot; the bus depot includes its authored garage. Their original transforms are retained, and initial construction/upkeep includes the declared attached units. The catalog contains 27 assets in total: the previous eleven, fourteen new selectable roots and two new internal attached units. Full declaration recovery now covers all 27 assets; this does not imply that every native rule or initializer is executable.

The new buildings participate in construction spending, existing road connectivity, declared upkeep, jobs and the current provisional utility-demand adapter. Service vehicles/coverage, education and transport operation, park visitors/land-value effects, unlock/uniqueness progression and complete original city dynamics remain unfinished. These limits appear in the construction menu. No service vehicles, visitor trips or bonuses are fabricated to make the buildings appear operational.

## Controls, loading and saves

Open **Plops** on the toolbar or press **8**. Use the grouped building selector, Q/E or controller X to change the choice. R or controller triggers rotate it. The original model is used for the construction preview; a selected building must finish loading before placement. Ordinary buildings plop once per click; zoning keeps drag painting. The preview disappears while using interface controls.

New geometry and lot materials load on selection, or when opening a city containing them. They are not added to the initial model download. Models, material promises, attached units and textures are cached; the compact startup catalog includes only the new Unit fields used by the current adapter. Repeated selection or idle time does not repeatedly fetch them. The original menu thumbnails and toolbar icon are bundled too.

The selected original asset ID is retained in local commands, server replay, saves and compact snapshots. Fourteen choices, malformed/cross-category rejection, original costs/footprints, child-unit costs, road joins and idempotent manual save batches have automated coverage. Desktop mouse, keyboard and simulated-controller checks cover the picker, rotation, cancellation, tool cycling and disconnection. A 390×844 mobile viewport checks the nine-button toolbar and building selector. Physical controller behavior is not established by simulation.

Local browser checks built and manually saved eleven of the new roots with the normal starting treasury. All were road-connected. Construction sent no per-click city writes; one explicit Save published the batch. Five-minute region refresh, independent city clocks, default-off optional five-minute autosave and original sound defaults remain unchanged.
