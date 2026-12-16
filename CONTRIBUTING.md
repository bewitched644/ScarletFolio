# Contributing to ScarletFolio

Thank you for your interest in improving ScarletFolio. Contributions from the community are welcome, whether they are code, tests, build fixes, documentation, translations, compatibility reports, or carefully described bug reports.

## You do not need an invitation

You can contribute without being added as a repository collaborator:

1. Fork [bewitched644/ScarletFolio](https://github.com/bewitched644/ScarletFolio) to your own GitHub account.
2. Create a topic branch in your fork.
3. Make and test your changes.
4. Push the branch and open a Pull Request against `main`.
5. Explain what changed, why it is needed, how it was tested, and any remaining limitations.

Repository collaborators are people granted direct write access by a maintainer. Contributors in the GitHub sidebar are counted automatically from merged commits and recognized co-authors. A merged Pull Request is therefore enough to become a contributor; there is no separate application or invitation process for that list.

## Useful ways to help

- Report reproducible bugs with the launcher version, Windows version, GPU and driver, general configuration, expected behavior, and actual behavior.
- Test builds on different hardware or Windows versions and report both successes and failures.
- Improve build reproducibility, diagnostics, tests, code quality, or performance without weakening the project's source and asset boundaries.
- Improve documentation, error messages, accessibility, translations, or examples.
- Review Pull Requests and help other contributors reproduce reported problems.

For a substantial feature, refactor, or architectural change, open an Issue before writing a large patch. This makes it possible to agree on scope, licensing, and the expected validation before significant work is invested.

## Never submit restricted material

Do not include any of the following in an Issue, Pull Request, commit, attachment, screenshot, or log:

- Game images such as XCI, NSP, NCZ, XCZ, NSZ, ExeFS, or RomFS data;
- `prod.keys`, `title.keys`, console keys, firmware, or other authentication material;
- Saves, recompiled modules, generated game code, Shader or Pipeline caches, or user data directories;
- Official game artwork, extracted textures, fonts, audio, video, or other copyrighted assets;
- Passwords, access tokens, private keys, personal contact details, or local paths that reveal private information.

Use synthetic or freely licensed fixtures where possible. If a bug needs real game data to reproduce, describe the minimum conditions and share only material you have the right to publish. Maintainers may remove unsafe attachments or ask for a sanitized reproduction.

## Development expectations

- Keep changes focused. Avoid unrelated formatting or refactors in the same Pull Request.
- Explain any behavior change and update documentation when user-visible behavior changes.
- State exactly what was built or tested. A successful compilation is not the same as validating the complete game flow.
- Preserve known limitations and distinguish verified results from hypotheses.
- Do not present experimental features as complete or universally compatible.
- Follow the existing code style and keep platform-specific behavior behind appropriate boundaries.

## Licensing and attribution

ScarletFolio and its modifications based on ScarletNX are distributed under GPL-3.0-or-later. By submitting a contribution, you agree that it may be distributed as part of the project under those terms and that you have the right to submit it.

Keep copyright notices, SPDX identifiers, and license files intact. If a change incorporates code from another project, identify the source, license, and exact files changed. Add the relevant attribution to [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md). Do not add third-party code or assets whose license is incompatible with redistribution here.

## Reporting security-sensitive problems

Do not publish credentials, exploitable host-system details, or personal information in a public Issue. If a report requires sensitive attachment details, provide a minimal sanitized description first so a maintainer can arrange an appropriate private channel.

## Pull Request checklist

- The change has a clear purpose and stays within the project's scope.
- Relevant builds, type checks, or tests were run and their results are reported.
- New behavior and known limitations are documented.
- No game files, keys, caches, binaries, private paths, or unlicensed assets are included.
- New third-party code or assets have compatible licenses and complete attribution.
- The Pull Request contains no unrelated or generated changes.

Thank you for helping make ScarletFolio more accurate, maintainable, and useful.
