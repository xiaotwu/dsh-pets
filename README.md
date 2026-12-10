# DeepSeek Harness Pets

English | [简体中文](README.zh-CN.md)

A DeepSeek Harness plugin that gives you an animated desktop pet. An animated companion follows the status of your conversations, either floating above every app or only inside the DeepSeek Harness window. You can import pets, hatch new ones with real image generation, and use pets made for **Codex Pets**: the format is fully compatible.

The default pet is **鲸鱼娘 · DeepSeek Whale-chan** ([character spec](https://github.com/Neko3000/deepseek-whalechan)).

## Features

| Feature | Description |
|---|---|
| Where the pet appears | **In app only** (default): the pet lives inside the DeepSeek Harness window. **All apps**: a native macOS floating window, on top across Spaces and full-screen apps. Non-macOS hosts always use in-app mode. |
| Status | **Running**, **Needs input** (pending approval or question), **Ready** (finished but unread). With several conversations, Needs input > Ready > Running. The pet plays the matching sprite row, and a glass status capsule shows the conversation title, the current step and the elapsed time; click it for the latest steps. |
| Controls | Hover or click the pet. The paper plane opens Quick Chat for a new conversation (Enter sends, Esc closes). The three lines list active threads; click one to jump to it. The chevron collapses the open panel. Panels sit centred above the pet and only shift sideways near a window edge. |
| Mini | Choose "Mini" for the floating controls without a pet. |
| Interaction | Drag to move (the position is remembered). Click to make the pet react. Right-click for a menu. v2 sheets follow the pointer with their gaze in 16 directions. Reduce Motion shows still frames. |
| Global shortcut | ⌥Space opens Quick Chat from any app. In app-only mode it brings DeepSeek Harness forward and opens the in-app Quick Chat. It can be turned off. |
| `/pet` | Type it in any chat. `/pet` alone wakes or tucks away the pet. Subcommands: `create <description>` hatches a new pet in a fresh Pets chat (attach images to copy a character) · `repair [pet] <what to fix>` redraws only what is wrong · `upgrade [pet]` adds the 16 look directions to a 9-row pet and keeps its rows · `use <pet>` · `rename [pet] <new name>` · `size <50-200>` · `mode app\|all` · `list` · `show` · `hide` · `help`. A pet can be named by its name, its id, or as `/pet list` shows it, e.g. `祀 (Linked)`; without a name, `repair`, `upgrade` and `rename` act on the current pet. Replies follow the app language. |
| Settings → Pets | Choose a pet, display mode, size and shortcut, and rename or delete imported and created pets (deleting asks first; a created pet's working files go with it). **Import** takes a pet gallery link or pet id (collections too), a GitHub repository / folder / file link, a direct .zip/.png/.webp link, a local path, or a chosen file. **Create** opens a clean chat in the **Pets** workspace for hatching a new pet. |
| Create pet | Describe a pet, name a brand or attach reference images (Settings → Pets → **Create**, or `/pet create`). A Standard-mode chat in the **Pets** workspace runs the bundled `hatch-pet` skill:<br>• from busy key art it first redraws a clean full-body reference, and keeps an identity lock that every prompt repeats;<br>• generates a canonical base, nine animation strips, cardinal look anchors and two look-direction strips with **dsh-image-gen**, checking each strip with `pet-pack --check` as it lands;<br>• `bin/pet-pack` keys out the background and shadows, finds every pose (grids, touching poses and long hair included), registers scale and baseline, mirrors the left run, and assembles a v2 sprite sheet;<br>• pet-pack enforces the checks: unchecked strips, missing look anchors or an unreviewed set of directions stop it from installing;<br>• QA: contact sheet, a labelled 16-direction clock, a written direction review, and GIF previews (each state, idle → jump → idle, look loop) shown to you before the pet is installed.<br>Repair and upgrade use the same skill: only the strips that need it are redrawn, and an upgrade keeps a 9-row pet's rows exactly and its sheet size (`pet-pack --from-sheet`). |

## Compatibility

**Compatible with Codex Pets.** Pets, kits and folders made for Codex Pets work here unchanged, and every pet made here works there.

- **Linked pets:** an existing Codex Pets folder (`~/.codex/pets`, or `$CODEX_HOME/pets`) is read in place and listed as **Linked**.
- **Import** (Settings → Pets → Import):
  - the pet gallery at codex-pets.net: single pets and collections;
  - GitHub repositories, folders or files: every folder holding `pet.json` + a sprite sheet (up to 40);
  - a pet kit (`.zip`), a pet folder, or a bare PNG/WebP sheet, from a link or the local disk.
  - Pets whose id is already in the library are skipped.
- **Sheets:** 8 columns.
  - Supported sizes: 192×208 cells, either v1 1536×1872 (9 rows) or v2 1536×2288 (11 rows, including 16 look directions); also HD sheets with the same cell ratio, such as 384×416 cells. The built-in pet ships in HD for crisp Retina rendering.
  - Row order: idle, running-right, running-left, waving, jumping, failed, waiting, running, review, look 0–157.5°, look 180–337.5°.
- **Exporting:** every created and imported pet is a standard pet folder (see **Files**), so it can be copied into a Codex Pets folder as is. A created pet's `spritesheet.png` has the standard size; the HD copy the app renders sits beside it as `spritesheet@2x.png`.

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
   ├─ <id>/                  finished pets: pet.json, spritesheet.png and its HD copy spritesheet@2x.png
   ├─ .work/<id>/            one pet's working files: brief.md, refs/, raw/, base, strips/, qa/
   ├─ .work/_incoming/       images attached to /pet, kept for a week
   └─ dsh-image-gen/         dsh-image-gen saves each result here first; the skill files it into raw/
```

- `<id>` is lowercase kebab-case and unique across `created/` and `imported/`.
- Deleting a created pet in Settings also deletes its `.work/<id>/`. Keep `.work/` if you remove pet folders by hand: Repair rebuilds a pet from it without new image generation.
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
lib/library.js      Pet library: built-in / created / imported / linked pets, sheet validation, zip kits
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

Restart the app. Then open **Settings → Pets**; the nav entry shows Whale-chan's head in black and white. The repository ships the built browser bundle (`lib/client.js`) and universal macOS binaries (`bin/`), so no local build is needed.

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
