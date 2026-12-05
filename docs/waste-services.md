# Original sewage and waste construction

Version 0.2.56 adds two visible service categories to the construction menu and Plops inventory:

| Category | Original building | Installed menu | Starter assembly price | Declared upkeep/hour |
| --- | --- | --- | ---: | ---: |
| Sewage | Sewage Outflow Pipe | `be957f21` | 3,500 | 100 |
| Sewage | Sewage Treatment Plant | `47190ad4` | 64,000 | 400 |
| Waste Disposal | Garbage Dump | `33fae703` | 9,000 | 300 |
| Waste Disposal | Recycling Center | `a0eed2d1` | 111,000 | 700 |

Prices include the installed deterministic starter attachments: one treatment tank, the dump's collection/garage assembly, and the recycling center's three starter modules. The incinerator and separate garages/tanks are original module choices; they are not exposed as unrelated freestanding buildings. Editable module construction remains unfinished.

The menu-to-unit references, localized names, menu icons, RW4 models, material atlases, lot surfaces, child transforms, prices and maintenance declarations come from the installation. `assets/plops/provenance.json` retains source package/TGI/hash receipts. Extraction reads Program Files and writes only this project's assets. Each building is loaded lazily when selected; the new mesh and texture files are not fetched on startup simply because the catalog contains them.

Category buttons, category dropdown, previous/next controls, keyboard bracket navigation and the existing gamepad category controls expose these choices. Selected-item navigation, road alignment, rotation, preview, auto-demolition, manual save replay and restoration use the same construction path as the other civic buildings.

This is original construction content, not a completed service simulation. Waste collection vehicles, sewage flows/treatment, recycling processing, pollution, service coverage and their native dynamics are not connected. The selected-tool description states this limitation. The buildings do not falsely add power/water supply or invent collection trips. Multiplayer saves remain manual or opt-in every five minutes; this addition introduces no background writes or extra sync interval.
