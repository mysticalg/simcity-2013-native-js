# Original vehicle movement and pose commits

The engine branch now composes the ordinary-road movement phase `007339e0` with the position/direction commit phase `0072ae80`, in the order used by original frame dispatcher `00736080`. `src/vehicle-road-step.js` advances caller-owned agent/common records and commits pending lane cursors. It does not yet run in the live city.

The pose translation uses the original combined cubic evaluator `00624b10`, lane width/offset, traffic handedness and travel direction. It retains float32 arithmetic, the raw result byte, common-record position/direction writes and queue cursor updates. The result byte is not assigned an unproven arrival or expiry meaning. Existing position/direction arrays retain their identities.

The private capture runs the complete original pose routine against 264 explicit queue configurations, including negative markers, repeated agents, threshold boundaries, vertical and degenerate curves. Another 128 sequences run the original lane phase followed by the original pose phase for four frames each. The browser composition matches all 512 frames, including persistent speed, timers, cursors and world poses. These fixtures prove the covered execution paths; they are not observations of a populated city.

The orientation reference and vertical fallback vectors reside in protected runtime data. Captures supply them explicitly; the implementation does not invent live defaults. The supported motion branch requires existing planning fields, unexpired ordinary agents and travel within the current lane. Special flags, lane overflow/transitions, nonzero angular offsets and drones still need their original behavior. Unsupported states fail explicitly.

To make traffic visible during ordinary play, the city still needs the original departure scheduling/resource state, route and destination admission, agent creation/ownership, planning and transitions, and a scene consumer of the resulting poses. Pedestrian rigs and animation playback remain separate unfinished work. Original instanced vehicle meshes/materials already exist, but this change does not spawn decorative traffic or claim a complete journey.

No city save format, region timer, autosave policy, network request or live UI changes are introduced.

`nativeVehicleLaneTravel` now exposes the excess distance at a road endpoint, alongside the original cursor, speed and timer outputs. Another 32 complete original lane executions verify the exact distance passed to `0072acd0`, with both directions and flags 0..3. In this capture, that continuation call is observed and returns without modifying state: it proves the caller boundary, not the continuation's effects. `nativeVehicleLaneMotion` retains its overflow guard until the owning queue/route consumer is connected. The separate recovered continuation implementation is `nativeVehicleAdvanceFurther`; joining it to queue ownership and the frame dispatcher remains necessary.
