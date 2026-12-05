# DeepSeek Harness Pets

A DeepSeek Harness plugin that gives you an animated desktop pet. An animated companion follows the status of your conversations, either floating above every app or only inside the DeepSeek Harness window. It reads and imports **Codex Pets**, and can hatch new pets with real image generation.

The default pet is **鲸鱼娘 · DeepSeek Whale-chan** ([character spec](https://github.com/Neko3000/deepseek-whalechan)).

## Features

| Feature | Description |
|---|---|
| Where the pet appears | **In app only** (default): the pet lives inside the DeepSeek Harness window. **All apps**: a native macOS floating window, on top across Spaces and full-screen apps. Non-macOS hosts always use in-app mode. |
| Status | **Running**, **Needs input** (pending approval or question), **Ready** (finished but unread). With several conversations, Needs input > Ready > Running. The pet plays the matching sprite row, and a bubble shows the conversation title. |
| Controls | Hover or click the pet. ✎ Quick Chat starts a new conversation (Enter sends, Esc closes). 🔔 lists active threads; click one to jump to it. ⌃ collapses the panel. |
| Mini | Choose "Mini" for the floating controls without a pet. |
| Interaction | Drag to move (the position is remembered). Click to make the pet react. Right-click for a menu. v2 sheets follow the pointer with their gaze in 16 directions. Reduce Motion shows still frames. |
| Global shortcut | ⌥Space opens Quick Chat from any app. In app-only mode it brings DeepSeek Harness forward and opens the in-app Quick Chat. It can be turned off. |
| `/pet` | Type it in the composer to show or hide the pet. |
| Settings → Pets | Choose a pet, display mode, size and shortcut, and rename or delete imported and created pets. **Import** takes a codex-pets.net link or pet id (collections too), a GitHub repository / folder / file link, a direct .zip/.png/.webp link, a local path, or a chosen file. **Create** opens a clean chat in the **Pets** workspace for hatching a new pet. |
| Create pet | Describe a pet, a brand or attach reference images. A new chat in the **Pets** workspace runs the bundled `hatch-pet` skill:<br>• generates a canonical base, nine animation strips, cardinal look anchors and two look-direction strips with **dsh-image-gen**, checking each strip with `pet-pack --check` as it lands;<br>• `bin/pet-pack` keys out the background and shadows, finds every pose (grids and touching poses included), registers scale and baseline, mirrors the left run, and assembles a v2 sprite sheet;<br>• QA: contact sheet, a labelled 16-direction clock, a written direction review, and GIF previews (each state, idle → jump → idle, look loop) shown to you before the pet is done.<br><sub>Recommended: **Standard mode**, **Workspace Write**, and a strong image-capable model. In our tests **GPT-6.1 Sol** (even at Medium effort) followed every step and gave the most faithful, smoothest pets; Gemini 4 Hydrogen at High skipped steps that pet-pack then had to enforce. Create opens its chat in Standard mode for you. Minimal mode cannot load the skill, and PTC mode runs every tool inside code, so the images never reach the chat.</sub> |

## Codex Pets compatibility

- `$CODEX_HOME/pets/<id>/` (default `~/.codex/pets`) is **detected automatically**.
- Imports (Settings → Pets → Import):
  - codex-pets.net pets and collections, through the same API as `npx codex-pets add`;
  - GitHub repositories, folders or files: every folder holding `pet.json` + a sprite sheet (up to 40);
  - a `.codex-pet.zip` kit, a pet folder, or a bare PNG/WebP sheet, from a link or the local disk.
  - Pets whose id is already in the library are skipped.
- Sheets use 8 columns. Supported sizes:
  - 192×208 cells: v1 1536×1872 (9 rows) or v2 1536×2288 (11 rows, including 16 look directions);
  - HD sheets with the same cell aspect ratio, such as 384×416 cells. The built-in pet ships in HD for crisp Retina rendering.
- Row order: idle, running-right, running-left, waving, jumping, failed, waiting, running, review, look 0–157.5°, look 180–337.5°.
- Created and imported pets use the same folder layout as Codex Pets (see **Files**), so a pet folder can be copied into `~/.codex/pets/` as is. Use `pet-pack --cell 192` for a 1536-wide sheet.

## Files

Everything dsh-pets writes lives in `~/.dsh/pets/`:

```
~/.dsh/pets/
├─ settings.json             pet, display mode, size, shortcut
├─ mini-state.json           state for the floating window (written by the plugin)
├─ mini-actions.jsonl        actions from the floating window (read by the plugin)
├─ mini-window.json          the floating window's position
├─ imported/<id>/            pets added with Import: pet.json + spritesheet
└─ created/                  the "Pets" workspace that Create opens chats in
   ├─ <id>/                  finished pets: pet.json + spritesheet.png
   ├─ .work/<id>/            one pet's working files: brief.md, refs/, raw/, base, strips/, qa/
   └─ dsh-image-gen/         dsh-image-gen saves each result here first; the skill files it into raw/
```

- `<id>` is lowercase kebab-case and unique across `created/` and `imported/`.
- Deleting a created pet in Settings also deletes its `.work/<id>/`.
- Folders from versions before 0.9 (`~/.dsh/pets/pets/`) are moved into this layout on first start.

## Dependency: dsh-image-gen

Creating pets needs real image generation. dsh-pets depends on [dsh-image-gen](https://github.com/shanliuling/dsh-image-gen) (Apache-2.0).
- On first launch, dsh-pets installs and enables it once through DeepSeek Harness's plugin manager. Turning it off later is respected.
- Log in to an image provider (for example a ChatGPT, Google or Grok subscription, or an API key) on its plugin page.

## Architecture

```
lib/index.js        Host (Cordis) plugin:
                    - authenticated routes under /api/pets/* (ctx.connection.fetch)
                    - writes mini-state.json, reads mini-actions.jsonl
                    - starts and stops bin/pet-mini
                    - one-time dsh-image-gen setup; installs the hatch-pet skill
lib/library.js      Pet library: built-in / created / imported / Codex Pets folders, sheet validation, zip kits
src/client/*        Browser side (built to lib/client.js):
                    - Settings → Pets page and nav icon
                    - in-app pet with a canvas HD renderer
                    - /pet command
                    - ctx.uiSession.sessionStatus → activity sync
                    - Mini events (open thread / new chat / quick chat)
native/PetMini.swift        Native floating window (AppKit, frosted glass, ⌥Space hotkey)
native/PetPack.swift        pet-pack: generated pose strips → v2 sprite sheet + pet.json + QA sheets and previews
skills/hatch-pet/SKILL.md   Create-pet skill template (installed into ~/.dsh/skills)
assets/pets/whale-chan/     Built-in default pet (sprite sheet, nav icon, NOTICE)
```

## Install

In DeepSeek Harness, open **Plugins** and install from `github:xiaotwu/dsh-pets`, or run:

```bash
"/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh" plugin --profile desktop add github:xiaotwu/dsh-pets
```

Restart the app. Then open **Settings → Pets**; the nav entry shows Whale-chan's head. The repository ships the built browser bundle (`lib/client.js`) and universal macOS binaries (`bin/`), so no local build is needed.

## Develop

```bash
pnpm install
pnpm build    # lib/client.js + universal bin/pet-mini, bin/pet-pack (needs Xcode command-line tools)
pnpm test
pnpm pack && dsh plugin --profile desktop add file:$PWD/dsh-pets-<version>.tgz
```

Changes to the Node side (`lib/*.js`) need an app restart. Browser-side changes hot-reload.

## License

- Code: MIT (see `LICENSE`).
- `assets/pets/whale-chan/`: DeepSeek Whale-chan fan art, **CC BY-NC-SA 4.0**, non-commercial. See its `NOTICE.md`.
