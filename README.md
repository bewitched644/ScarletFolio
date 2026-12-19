# ScarletFolio

> A storybook that is slowly being bound, page by page.

ScarletFolio is a Windows x64 adaptation and picture-book launcher for *Bayonetta Origins: Cereza and the Lost Demon*, built on [ScarletNX](https://github.com/scarletnx/ScarletNX). It brings launch profiles, first-run compilation, shader warm-up, save backups, graphics and performance settings, button prompts, and custom input into one desktop experience.

This repository contains source code, build configuration, and licenses only. Game software, keys, firmware, recompiled modules, caches, finished executables, and copyrighted visual assets are not stored here. The publicly redistributable runtime package uses original vector page artwork embedded in the source and a generic application icon; a local build that restores the original development artwork requires permission from the relevant rights holders.

## Download the runtime

The [`v0.5.4-r1` public runtime](https://github.com/bewitched644/ScarletFolio/releases/tag/v0.5.4-r1) provides Windows x64 prebuilt programs, corresponding source code, a per-file checksum manifest, and a SHA-256 checksum for the ZIP archive. It contains only original vector artwork and a generic icon that can be publicly redistributed. It does not contain the game, keys, recompiled output, or user caches. See the Release notes for the full contents and launch instructions.

The repository's `main` branch contains newer launcher source, currently version `0.6.1`. The linked prebuilt runtime remains the latest publicly packaged binary release; rebuild from source with [`BUILDING.md`](BUILDING.md) to use the newer launcher features.

## Project name

**ScarletFolio** is the project's public name. The launcher, window title, application identifier, and documentation all use this brand consistently. The project builds on ScarletNX's Switch/NX runtime and adds features driven by the practical needs of running this game.

## Main features

### Unified picture-book launcher

- A Windows desktop launcher built with **Tauri 2, React 19, TypeScript, and Vite**.
- A complete Simplified Chinese / English interface with a persistent title-bar switch and matching language options in Settings, covering menus, first-run setup, warm-up, saves, prompts, input capture, notifications, and known backend messages.
- A one-time, non-blocking system-language suggestion: Windows preferred UI languages are read natively, and when the first supported language (Chinese or English) differs from the current interface, the launcher offers a switch once without forcing it. Accepting switches; keeping, ignoring, refreshing, or restarting never repeats the hint, and manual choices are never overridden.
- Entries for page warm-up, save bookmarks, storybook settings, forest curios, and the project afterword.
- Launch profiles for both the project's self-maintained ScarletNX `main` build and the official `nightly` build.
- Project-root discovery through an environment variable, a directory marker, or upward traversal, so no drive letter is hard-coded.

### First-run binding and local compilation

- A first-run guide that lets users select a game file or extracted directory they legally own, plus an optional key file.
- Local AOT recompilation through the user's ScarletNX build, with real compilation progress.
- A one-time completion record; the guide can run again if the record is missing, invalid, or the output is damaged.
- Keys and recompiled output remain on the user's machine. The project does not bundle, upload, or provide a way to bypass authorization for them.

### Page warm-up and graphics settings

- The page warm-up screen starts a real headless ScarletNX preparation process to compile locally recorded Shader and Pipeline caches, reporting the current stage, percentage, pipeline count, elapsed time, and cache size.
- Graphics and performance options cover window size, render scale, display mode, vertical synchronization, frame pacing, and the performance overlay.
- Experimental 60 FPS frame pacing and Hor+ widescreen adaptation for 21:9, 32:9, and other ultrawide layouts.
- Warm-up covers resources already recorded on the local machine. Newly encountered scenes may still prepare additional shaders incrementally.

### Save management and input

- Reads ScarletNX's double-buffered `0`/`1` save state and can back up the entire game-save directory to a timestamped local folder.
- The launcher supports keyboard, mouse, and controller remapping, including two captured slots for keyboard actions, mouse buttons, logical controller buttons, conflict handling, and restoring defaults.
- The runtime includes a native input layer, dual-motor controller scheduling, and dynamic button-prompt atlas adaptation.
- `input-bridge` is retained as a standalone C# keyboard and mouse bridge for compatible launch paths.

### ScarletNX runtime adaptation

- The upstream baseline is ScarletNX commit `0f247545850ba123ba0e30045d08fa2c74bbc99e`; the complete modified source used by this project is included in the repository.
- The current development build enables only the Switch/NX runtime and targets Windows x64. Disabled platform switches do not mean that upstream source for other platforms has been removed from this repository.
- In the tested save-load scene, Exact RGBA8, asynchronous Pipelines, and same-queue direct GPU reads reduce repeated texture conversion and `mem-need` hot spots.
- The repository includes the `origins_tuning` C hook and widescreen patch for experimental frame pacing, cutscene stepping, window sizing, and viewport cropping.
- During texture upload, original prompt atlases can be recognized and rewritten for Xbox, PlayStation, keyboard and mouse, or original Switch prompt styles according to the active input device.

## Current status and known limitations

ScarletFolio is still under active development and on-device validation. Implemented code should not be mistaken for a fully validated game playthrough:

- The current baseline has been verified in a real save-load scene on the development machine. Combat, extended exploration, other compute paths, and first visits to every scene still need broader coverage.
- 60 FPS, widescreen hooks, prompt replacement, and rumble scheduling are incremental or experimental features and may vary with the game version, graphics driver, or other mods.
- Some game events currently submit only zero-amplitude rumble. The enhanced controller rumble path has not yet completed in-game closed-loop validation.
- "Forest curios" is currently a placeholder clearly marked as such in the interface.
- Page warm-up is not a full-game cache bundle. It neither deletes nor overwrites existing saves.

## Repository layout

```text
ScarletFolio/
├─ launcher/                Tauri launcher frontend and Rust backend source
├─ input-bridge/            Standalone C# keyboard and mouse bridge
├─ hook-modules/            Runtime hook source, build script, and widescreen patch
├─ ScarletNX/               ScarletNX upstream source and project modifications
├─ config/                  Default input configuration sample
├─ BUILDING.md              Source build instructions
├─ THIRD_PARTY_NOTICES.md   Upstream projects, licenses, and adapted files
└─ LICENSE                  GPL-3.0-or-later
```

## Source boundaries

To keep the repository limited to reviewable, buildable source, the following items are intentionally excluded:

- The *Bayonetta Origins* game, ROMs, extracted ExeFS/RomFS data, or any other game-derived files;
- `prod.keys`, `title.keys`, console keys, firmware, or other authentication material;
- AOT-recompiled modules, code-data directories, generated configuration, runtime logs, and Shader/Pipeline caches;
- Toolchain caches and build output from .NET, Rust, Node, CMake, and similar tools;
- Executables, dynamic libraries, installers, screenshots, recordings, and validation evidence;
- Official launcher illustrations, icons derived from official artwork, and other third-party assets without redistribution permission.

This repository is therefore not a ready-to-play distribution. Launcher builds require suitable visual resources with a lawful basis for use; the repository neither supplies nor automatically downloads any game assets.

Use only game data that you legally own for local compilation and execution. Do not use this project to distribute the game, keys, recompiled output, or other copyrighted material. [`ScarletNX/CONTRIBUTING.md`](ScarletNX/CONTRIBUTING.md) likewise prohibits game data in contributions.

## Building

See [`BUILDING.md`](BUILDING.md) for prerequisites, directory requirements, and common commands for each component. The basic ScarletNX build flow follows the upstream [`docs/dev/build.md`](ScarletNX/docs/dev/build.md). The launcher, bridge, and hook require their corresponding Rust, .NET, and Clang toolchains.

This repository is a source snapshot and does not include third-party dependencies or toolchains downloaded at build time.

## Contributing

Contributions are welcome. You do not need to be invited as a repository collaborator to help: fork ScarletFolio, make your changes on a branch, and open a Pull Request. Bug reports, compatibility results, documentation improvements, translations, build fixes, tests, and focused code changes are all useful.

For larger features or architectural changes, please open an issue first so the approach and compatibility scope can be discussed. Every contribution must respect the project's source boundaries: do not submit game files, keys, firmware, saves, recompiled modules, caches, official artwork, or private local paths and credentials. By contributing, you agree that your changes can be distributed under GPL-3.0-or-later and that third-party code or assets retain their original licenses and attribution.

Read [`CONTRIBUTING.md`](CONTRIBUTING.md) before opening a Pull Request. Accepted contributions become part of the project's normal GitHub contribution history; listing in the repository sidebar is automatic and depends on actual merged commits.

## License and attribution

ScarletFolio and its modifications based on ScarletNX are provided under **GPL-3.0-or-later**. See [`LICENSE`](LICENSE) for the full terms. Adapted or ported files retain their original copyright notices and SPDX license identifiers.

- ScarletNX is copyright its contributors; the upstream project is <https://github.com/scarletnx/ScarletNX>.
- Parts of the dynamic prompt renderer, frame clock, and widescreen logic are directly adapted from GPL-3.0-or-later source in [Zexyen/storybook](https://github.com/Zexyen/storybook) `v0.1.6`. Some optimization, input, and interface features were also informed by that project. See [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) for the exact files, modifications, and the distinction between adapted code and design references.
- Runtime code also uses third-party components referenced or bundled by upstream ScarletNX. Their copyrights and licenses are documented in [`ScarletNX/docs/CREDITS.md`](ScarletNX/docs/CREDITS.md), source-file headers, and accompanying license files.

*Bayonetta Origins: Cereza and the Lost Demon*, Nintendo Switch, Nintendo, PlatinumGames, SEGA, and related names, characters, and assets belong to their respective rights holders. This project is not affiliated with, sponsored by, or authorized by those companies, and it does not distribute their game content.
