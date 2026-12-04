# Project scope and active goal

The goal is the actual installed PC SimCity implemented as editable native JavaScript/WebGL in the browser, using recovered original assets and behavior. No CPU/console emulator, remote desktop streaming or generic substitute city-builder.

Latest user direction:

- Multiplayer region building and cities are the primary experience.
- Public regions with guest city claims; anyone can join and build an available city site.
- Leave out a separate single-player mode, campaign and tutorial.
- Shared city ownership, authoritative edits/saves and cross-player region visibility are required; browser-local state alone is insufficient.
- Investigate the user's existing Hetzner server first; a genuinely free hosting option is acceptable. Do not buy another hosting plan without an explicit request.

Retain the original requirements: preserve the installed source files; use original models, textures and effects; bundle runtime assets; Gamepad API and keyboard/mouse controls; effects on by default with initial-gesture audio unlock and accessible mute/volume; support links in README and coffee footer; incremental tested GitHub/Pages deployments. The existing recordings app and SF2 service must remain unaffected. Cool Boarders 2 and Shadows of the Empire remain paused.

Completion still requires original simulation, traffic, original regions and functional browser multiplayer. The existing 0.1.2 development slice does not meet that completion bar. Its growth, utility distribution and most scheduling remain provisional.

Backend decision: guest web sessions and SQL persistence, initially SQLite on the user's existing Hetzner server. Serve the frontend and API from the same origin. The fresh read-only capacity check succeeded; no unrelated repository source or server service has been changed. Deployment credentials for an isolated new service still need to be arranged; existing unrelated deployment workflows must not be repurposed.

Development progress after 0.1.2 (not yet connected to the playable deployment): `server/store.js` provides hashed session tokens, transactional city claims, revision checks and idempotent edits. Database restart and ownership tests pass. `tools/recover_region.py` recovers Cape Trinity's original three city heightfields, 99 resource maps and regional/city path geometry. It validates bootstrap map checksums and environments and records extracted-file hashes. The bootstrap runtime tail, traffic execution and original terrain rendering remain incomplete.

The new `region.html` multiplayer UI is now connected to the SQL-backed service locally. Two isolated browser contexts verified owner construction, spectator visibility and disabled construction, a second city claim, session reload recovery and the authoritative clock. Public backend hosting is not yet deployed; the static Pages entry remains the prior development playtest. Original city terrain, avenues, ecology fields and diffuse detail textures are integrated. Terrain materials are partial, road ribbons remain provisional, and traffic execution is still incomplete.

Latest economy requirements: five-minute regional synchronization; independent city pause/speed controls following the original live-edition interaction model; more free public regions; aggressive reduction of rendering and bandwidth. Nine Cape Trinity instances (27 sites) reuse one recovered asset set. Heavy regional trades, commuting, shared services and great works remain original-game fidelity work, not completed by adding the region browser.

Playable additions must include their usable tool-panel controls, relevant submenus, previews, keyboard/pad bindings and Help text before publication. Verify the rendered interaction through placement or the real action it controls. Internal recovered engine components remain explicitly marked as internal until their original data/lifecycle and GUI integration are ready.
