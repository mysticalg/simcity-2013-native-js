# Active rendering at 60 FPS (0.2.37)

The previous city renderer rejected draws until at least `1000 / 30` milliseconds had elapsed. On a 60 Hz requestAnimationFrame loop, callbacks just short of that threshold could skip another display frame. A controlled Chrome run measured 22.8 draws/second during continuous camera motion despite requestAnimationFrame arriving at 60 callbacks/second.

The renderer now receives the RAF timestamp from the existing main loop. A small cadence helper targets 60 active draws/second using a carried deadline and 0.75 ms timing tolerance, avoiding that repeated threshold drift. After an actual stall it starts from the current callback rather than scheduling catch-up bursts. Clean frames reset the deadline so the next user input draws immediately. Native simulation ticks, city speed, sound, save policy and region refresh remain unchanged.

The fix preserves dirty rendering: stationary paused cities perform no WebGL redraws. Hidden tabs still skip city work. This is a 60 FPS target for an actively changing scene, not a requirement to redraw an unchanged image 60 times each second.

## Measured comparison

Fresh Chrome browser contexts rendered the same original Clearwater terrain, original starter road, one player road and eleven original civic lots, using identical camera motion for five seconds after warm-up. Source geometry, textures, resolution, pixel ratio and draw calls were retained. The old renderer module was captured before editing and served only to the baseline test browser. Diagnostic construction stayed in unsaved visitor copies; no public city data was changed.

| Measurement | Old 30 FPS gate | 60 FPS target |
| --- | ---: | ---: |
| Viewport | 1600×1000 | 1600×1000 |
| Pixel ratio | 1 | 1 |
| Actual draw FPS | 22.8 | 60.0 |
| Browser RAF FPS | 60.0 | 60.0 |
| Median draw interval | 49.6 ms | 16.6 ms |
| 95th percentile interval | 50.2 ms | 17.4 ms |
| Draw calls | 36 | 36 |
| Triangles | 197,796 | 197,796 |
| Paused idle draws over 1.5 seconds | 0 | 0 |

The reported WebGL renderer was `ANGLE (AMD, Radeon RX 580 Series, Direct3D11)`. Median CPU time inside the WebGL render call was 1.6 ms before and 1.8 ms after; these timings are not GPU completion times. The test ran Chrome headlessly on that adapter. It does not prove every city size, fullscreen resolution, monitor mode, browser or machine sustains 60 FPS, nor does it measure a live traffic workload that has not yet been implemented.

A second active test moved the camera while an original Clinic construction preview and snapping grid updated. It measured about 60.2 draws/second, with a 16.7 ms median and 18.2 ms 95th-percentile draw interval, 40 draw calls and 199,184 triangles. Stationary preview-only movement can show lower draw counts when the pointer stays within the same snapped footprint; unchanged previews are deliberately reused.

Cadence tests cover 60/120/144 Hz callback streams, timing jitter, stalls, dirty/idle transitions and immediate wake-up. Browser checks also retain stable memory, zero idle redraws, no city writes and no console errors. Frame counters from a stationary paused scene may read zero because no new image is needed.
