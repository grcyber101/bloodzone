# Combat presentation and audio

## Playback

[combatCues.ts](../src/ui/pixi/combatCues.ts) translates committed resolution frames into effect identifiers shared by PixiJS and Web Audio. The engine attaches presentation metadata to its existing frames for melee (effective Range 1), ranged attacks (effective Range above 1), the first Charge attack, qualifying Momentum and revealed friendly opening Rally. Existing transactions, engine randomness and playback durations continue to apply. Aura and Enrage entries are detected from the engine's fighter traits on consecutive playback boards. Current Defence, outcomes and simultaneous knockouts still follow the authoritative frames. Combat cues start with committed playback.

- `move` and `retreat` use directional trails and smooth travel per tile. `ranged` uses a muzzle flare and tracer, and `melee` uses a strike arc and a short lunge that returns to the fighter's tile.
- `damage` uses actual damage, recoil and sparks. `shield-break` marks absorbed hits without a Defence loss numeral. `counter` starts at the defending fighter. `knockout` bursts play together on their shared removal frame.
- `rally`, `charge`, `aftershock`, `shield`, `enrage`, `freeze`, `thaw`, `inspire`, `fear`, `cover`, `momentum`, `ensnare` and `unbind` identify mechanic cues. Chained Aftershock pulses start at each defeated source and mark the affected tiles. The Momentum callout follows the last impact of the engine's qualifying chain.
- `deploy`, `victory` and `draw` accompany card resolution and match outcomes. The existing scoreboard keeps its casualty and elimination timing. A short perimeter response accompanies the result.

[PixiJS combat effects](../src/ui/pixi/combatEffects.ts) reuse a graphics layer and a pool of five text objects. Reduced motion keeps impact marks and callouts, with stationary tracers and no movement trails, recoil or spark motion.

## Sound

[Match audio](../src/ui/pixi/matchAudio.ts) synthesises original, mono sound buffers from envelopes, harmonics and filtered noise. There are no downloaded samples, recorded spectators, music or dialogue. The original arcade stingers and combat sounds share a cache. A quiet synthesised industrial/crowd-like bed and short swells provide temporary arena ambience. The soundscape remains abstract pending recorded or designed crowd material.

One Web Audio context opens after an input gesture. Separate effects, ambience and reserved music gain buses feed master gain. Up to eight one-shot voices share the mixer, and higher-priority sounds can replace lower-priority ones. A single loop provides the arena bed. Hidden pages stop one-shots and suspend audio. Match completion stops the bed and lets the result stinger finish before suspension. Selecting the HTML renderer or leaving the app closes the context and releases the cache.

Use **Game menu → Mute audio** for the quick toggle. **Game menu → Match lab → Audio** contains master, sound effects and arena ambience levels. The defaults are 72%, 76% and 16% respectively. Settings persist locally and haptics remain independent.

## Local preview

Run `npm run dev` and open the match with `?combat=preview`. Select a sequence and choose **Preview sequence** to play it on the board without submitting a command. The panel also plays interface and ambience samples and reports the audio context state after playback is requested. **Reduced-motion preview** exercises the simplified drawing path without changing the system setting. This panel ships only in the development build.
