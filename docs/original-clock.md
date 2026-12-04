# Original simulation clock configuration

`tools/recover_clock.py` reads property record `00b1b104:40800200:622b9cd7` from the installed `SimCity-Scripts_287520926.package`. Its SHA-256 is `8641418a16559509f9e57fd99c5851278b91e11128e7c2545cd39f646e3b9da6`. The extracted tick-rate property `07e0ac04` is 2. Period IDs, lengths and phases come from parallel columns `083950bc/bd/be`, retained in `assets/rules/clock.json`.

The day period `12952639` is 720 configured seconds / 1440 ticks, with stored phase 0.2916666567325592, almost exactly 07:00. The hour period `d5a08f93` is 30 seconds / 60 ticks with zero phase. `periodState` implements elapsed=ticks/periodTicks+phase, cycles=floor(elapsed), time=elapsed-cycles, following the available engine reference. The UI snaps the near-integer phase to its minute-sized offset instead of displaying 06:59 from float representation noise.

Region extraction now records each site's original bootstrap `initialTicks`; all ten sites in the three supported templates have zero. New public cities and empty-site previews begin at the corresponding 07:00. Browser normal-speed accumulation uses the loaded two-tick base rate instead of its previous one-tick placeholder. Speed ratios 1/3/10 remain the current UI multipliers; original speed-mode mapping, load-dependent engine pacing and the full rule scheduler are not claimed as reproduced.

Saved city minutes are restored verbatim. No migration rewrites existing city times, and server replay still advances only by ticks explicitly included in owner command batches. Watching a city never advances its stored state. Region refresh and optional autosave remain five wall-clock minutes, independent of game speed. No elapsed offline simulation or background publication is added.

Browser checks measure tick progression at the current speed settings, Pause and zero writes in a fresh read-only preview. Separate regression checks cover manual Save and optional five-minute autosave. This confirms the browser's configured clock behavior; it does not prove full native simulation or scheduler parity.
