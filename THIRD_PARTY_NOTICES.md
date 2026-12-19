# Third-party code and adaptations

This project contains or adapts the open-source code listed below. Copyright notices, SPDX identifiers, and licenses in individual files remain in effect. This document identifies the principal sources and modified locations.

## ScarletNX

- Project: <https://github.com/scarletnx/ScarletNX>
- License: GPL-3.0-or-later
- Baseline commit: `0f247545850ba123ba0e30045d08fa2c74bbc99e`
- Location: `ScarletNX/`
- License file: `ScarletNX/LICENSE`
- Full upstream acknowledgements: `ScarletNX/docs/CREDITS.md`

This repository preserves the Origins runtime adaptation, native input and controller scheduling, dynamic prompt layers, graphics and performance configuration, direct GPU reads, hook routing, tests, and related build configuration added on top of the baseline. The complete modified corresponding source is provided with the repository.

Dependencies used by ScarletNX, including FFmpeg, SDL3, OpenSSL, SPIRV-Tools, Vulkan-Headers, FSR2, lunasvg, plutovg, zstd, and xxHash, retain their own versions, licenses, and notices as documented in the upstream CMake/CPM configuration, source-file headers, and `ScarletNX/docs/CREDITS.md`. This repository does not contain their build caches or binaries.

## Storybook 0.1.7

- Project: [Zexyen/storybook](https://github.com/Zexyen/storybook)
- Version used: [`v0.1.7`](https://github.com/Zexyen/storybook/tree/v0.1.7)
- License: GPL-3.0-or-later (GitHub metadata identifies GPL-3.0; the `or-later` declarations in individual file headers are preserved)
- Relationship: ScarletFolio is an independent implementation, not an official fork of Storybook. Some specific implementations were modified and incorporated directly; other features only used its design, interaction, or optimization ideas without copying runtime code.

### Directly adapted source

The following implementations were adapted from GPL-3.0-or-later source in Storybook and remain available under the same license:

| Storybook source | Adapted location in this project | Summary of changes |
|---|---|---|
| `runtime/prompt_art.h`, `runtime/prompts.h`, `games/storybook/runtime/prompts.c` | `ScarletNX/src/nx/gpu/vk/prompt_art.h`, `prompt_patch.c`, `prompt_patch.h` | Retains the SDF glyph and atlas-cell approach; removes Book runtime/nnpad dependencies; connects the code to ScarletNX Vulkan texture uploads, this project's bindings, and prompt-style selection. |
| `games/storybook/runtime/game_shim_eh.c`, `runtime/scene_step.h` | `hook-modules/src/origins_tuning.c` | Adapts the frame clock, cutscene stepping, and widescreen hooks so they build as a standalone ScarletNX hook module. |
| `runtime/tex_decode.c` HDR colour-endpoint equations | `ScarletNX/src/nx/gpu/texture/astc_decode.glsl`, `ScarletNX/tests/support/astc.c` | Adapts the Khronos/Tegra LNS endpoint decoding for ASTC colour endpoint modes 2, 3, 7, 11, 14 and 15 into the GPU shader and CPU test reference. This decoder-completeness change does not resolve the tutorial parchment issue listed in the release notes. |

These files remain available under GPL-3.0-or-later and retain their SPDX declarations. Storybook's runtime, generated code, game assets, and compiled output are not included in this repository.

### Feature and design references

Development also referenced Storybook's public implementations and testing experience involving control layouts, input and controller handling, graphics and performance options, Shader/Pipeline warm-up, save interactions, diagnostic interfaces, and performance validation. Those areas were reimplemented for this project or informed by design ideas within an independent architecture. No Storybook runtime, recompilation architecture, generated code, or game assets were copied.

Storybook is copyright its authors and contributors. Identifying the project as a source does not imply that Storybook endorses or approves these modifications. The licenses and copyright notices of individual source files remain in effect.

## Launcher and bridge

- `launcher/`: ScarletFolio source built with Tauri 2, React 19, TypeScript, Vite, Motion, and Zustand. JavaScript and Rust dependencies are not committed; their respective licenses apply after installation.
- `input-bridge/`: This project's independent C# keyboard and mouse bridge implementation. It contains no Storybook binary, runtime, or generated code.
- `hook-modules/` and `config/`: Runtime hooks newly written or adapted under GPL, along with the default input configuration.

## Game and third-party assets

This project does not contain the *Bayonetta Origins: Cereza and the Lost Demon* game, keys, firmware, extracted data, recompiled output, or caches. It also excludes official illustrations, application icons, screenshots, and recordings used on the development machine.

Game titles, characters, trademarks, and official assets belong to their respective rights holders. The source license applies only to code that the project contributors have the right to license. It grants no rights to game content or third-party assets that are not distributed with the repository.
