# Typed original UI audio paths

`tools/wwise_bank.py` now reads the installed Wwise v65 banks with chunk/object bounds checks, unique chunk/object/media identities and explicit event action arrays. `tools/recover_media.py` uses the original Event (type 4) → Play Action (type 3, observed scope/command 3/4) → Sound (type 2) → embedded Vorbis media path. It no longer scans every byte for values resembling another object's ID or chooses whichever duplicate object has the longest record. Conflicting definitions and media payloads fail explicitly.

All 83 resources in the installed `SimCity_Audio_Banks.package` parse through the bounded reader. The four existing UI clips resolve to exactly their previous media identities and source byte counts. Their event/action/sound records are in a separate bank from the embedded media. `assets/audio/source-paths.json` records the package hash, original node type/offset/size/hash, direct path, media hash and existing output-file hash. `recover_audio_paths.py` reconstructs these receipts independently of the earlier research JSON caches. The receipt document is not downloaded during gameplay.

The select event also references a non-play action (scope 4, command 18). Its identity and source node are retained; the browser does not reproduce the complete Wwise state machine. Action properties, native delays/envelopes, random containers, streamed media and complete event behavior remain outside this direct-clip extraction. Original UI clips are not substitutes labelled as construction or demolition sounds.

## Verification

A reduced fixture contains four byte-exact original HIRC records and their original BKHD header, assembled into a small bank without a media payload. Its source node hashes match the installed receipts. Tests check the direct media identity, retention of the non-play action, rejection of unrelated ID-like byte patterns, malformed chunk/version/media bounds and conflicting definitions across banks. Identical repeated definitions remain valid.

The complete extraction command was also run into task scratch storage with the existing vgmstream and FFmpeg tools. Decoding each freshly extracted Ogg and its current bundled counterpart to float PCM produced byte-identical output for all four clips. The comparison report is `outputs/audio-path-verification.json` in the task workspace. This establishes equality with the current bundled encoding, not losslessness relative to the source WEM codec. Runtime Ogg files, audio loading, volume/mute behavior and default-enabled playback were not changed.

## Construction sound boundary

The installed bulldozer menu `00b1b104:09878a01:9730f3a0` contains several original sound-event references, including direct sound targets and random containers. Their per-action routing has not been verified, so none has been assigned a guessed demolish/failure/road-removal meaning in gameplay. The current build/bulldoze control feedback remains the original generic UI selection clip until that mapping is established.
