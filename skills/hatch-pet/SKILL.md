---
name: hatch-pet
description: Create a custom animated DeepSeek Harness pet (Codex Pets v2 compatible) from the user's description or reference images, by generating real artwork with the dsh-image-gen tools and assembling it with pet-pack.
whenToUse: The user asks to create, hatch, design or redraw a pet / desktop companion for the Pets feature.
---

# Hatch a pet

Make an original, consistent, readable animated pet and add it to the DeepSeek Harness pet library. The result is a Codex Pets v2 sprite sheet: 8 columns × 11 rows (9 animation states and 16 look directions).

## Where everything goes

This chat runs in the **Pets** workspace, `{{CREATED_DIR}}`. Writing anywhere inside it needs no extra permission; write nothing outside it.

```
{{CREATED_DIR}}/
├─ <id>/                     the finished pet, written only by pet-pack
│  ├─ pet.json
│  └─ spritesheet.png
├─ .work/<id>/               everything else for this pet
│  ├─ brief.md               the brief from step 1
│  ├─ refs/                  reference images the user attached (only if any)
│  ├─ raw/                   every image the tools produced for this pet, kept as generated
│  ├─ base.<ext>             the accepted canonical base
│  ├─ strips/<state>.<ext>   one accepted strip per state (names in the tables below)
│  └─ qa/                    contact.png and report.json, written by pet-pack
└─ dsh-image-gen/            where the image tools save each result first; leave it empty when you finish
```

- `<id>`: lowercase ASCII letters, digits and hyphens, from the pet's name (for example `marmalade` or `space-otter`). It must not already exist as `{{CREATED_DIR}}/<id>` or `{{CREATED_DIR}}/.work/<id>`; if it does, add `-2`, `-3` and so on.
- `<ext>`: keep the extension of the file the tool saved (`.png`, `.jpg` or `.webp`). Never convert or re-encode an image.
- Create the folders with `mkdir -p` before the first image.

**Filing every image.** Each `generate_image` / `edit_image` result has `savedTo`, the absolute path of the saved file (in `{{CREATED_DIR}}/dsh-image-gen/`). Right after each call:
1. Move it into `raw/`, numbered in call order: `mv "<savedTo>" "{{CREATED_DIR}}/.work/<id>/raw/<NN>-<what>.<ext>"`, for example `01-base.png`, `02-idle.png`, `03-idle.png`.
2. If you accept it, copy that raw file to its place: `base.<ext>` or `strips/<state>.<ext>`. Replace an earlier accepted file of the same name (delete the old one first if its extension differs).

If a result has no `savedTo`, the image was not saved to the workspace. Stop and ask the user to turn on saving to the workspace in the **dsh-image-gen** plugin settings.

## Hard rules

- Every visual comes from the image tools: `generate_image` for the base, `edit_image` for every strip.
  - Never draw the pet with SVG, HTML/canvas, Python/Node drawing code or any other procedural method.
  - Never fake, copy or reuse one strip as another.
  - If `generate_image` / `edit_image` are not available, stop. Tell the user to enable the **dsh-image-gen** plugin and log in to an image provider on its plugin page, then retry.
- Provider: omit `provider` so the saved default is used.
  - If a call fails because no default provider is configured, retry once with the subscription the user logged in to on the dsh-image-gen page (`chatgpt-sub`, `google-sub` or `grok-sub`), and keep it for every later call.
  - If a provider reports an exhausted quota or rate limit (HTTP 429), do not retry it in this run. Tell the user which provider ran out and ask whether to switch to another provider they have set up.
  - Never read credential files.
- Never edit, cut, slice, re-space or re-key a generated image, and never write image-processing code or inspect pixels with scripts. pet-pack does all of that.
- Never ask for a whole sprite sheet in one image: generate one strip per state.
- Keep the character original, or follow the identity the user supplied. No logos, text, UI, speech bubbles, scenery or watermarks.

## Steps

Keep a visible checklist with these four steps:
1. Getting `<Name>` ready.
2. Imagining the main look.
3. Picturing the poses.
4. Hatching.

### 1. Getting ready

Choose `<id>`, create `.work/<id>/raw/` and `.work/<id>/strips/`, and write `.work/<id>/brief.md` with:
- **Name**: the display name, up to 60 characters;
- **Description**: one sentence, up to 280 characters;
- **Style**: chibi illustration, unless the user asked for another;
- **Palette and signature features**: the colours and details that must stay the same in every image;
- **Key**: `#FF00FF` (magenta), or `#00FF00` (green) when the pet itself is mostly pink, magenta or purple.

If the user attached reference images, they define the identity. Copy them into `.work/<id>/refs/` as `ref-1.<ext>`, `ref-2.<ext>` and so on.

Ask the user only when the description leaves the identity genuinely open. Otherwise decide and carry on.

### 2. Canonical base

- **Without reference images:** `generate_image` with `aspect_ratio: "1:1"`.
- **With reference images:** `edit_image` with `source_paths` set to the files in `.work/<id>/refs/` and `aspect_ratio: "1:1"`.

Prompt:

> Full-body character sprite of <Name>: <identity, palette, outfit, signature features>. <Style>, clean bold outlines, flat cel shading, readable at small size. One single front-facing standing pose, centered, whole body visible with margin, feet on the ground. Plain flat solid <Key> background filling the whole image, no gradient, no shadow, no ground, no text, no border.

Accept it as `base.<ext>` only if it shows exactly one full-body character in the brief's identity on a flat key-coloured background. Otherwise generate it again.

### 3. Pose strips

For each state below, call `edit_image` with `source_paths: ["{{CREATED_DIR}}/.work/<id>/base.<ext>"]` and the aspect ratio from the table. Prompt:

> Sprite animation strip of this exact same character (same face, hair, outfit, colors, proportions, outline). EXACTLY <N> full-body poses side by side in ONE horizontal row, left to right in this order: <frames>. All poses the same size and scale, all feet on the same ground line, wide empty gaps between poses so they never touch or overlap. Plain flat solid <Key> background everywhere, no shadows, no motion lines, no text, no numbers, no borders.

| state | N | aspect_ratio | frames |
|---|---|---|---|
| `idle` | 6 | `16:9` | relaxed standing; slight inhale; eyes half-closed blink; eyes closed blink; slight exhale; relaxed standing |
| `running-right` | 8 | `21:9` | a trot cycle facing screen-RIGHT, alternating legs: contact, down, pass, up, contact (other leg), down, pass, up |
| `waving` | 4 | `16:9` | arm starting to rise; hand raised high waving; hand tilted the other way; arm lowering, smiling |
| `jumping` | 5 | `16:9` | crouch to anticipate; launching upward; highest point mid-air (clearly above the ground line); falling; landing crouch |
| `failed` | 8 | `21:9` | startled; shocked wide eyes; flinch; stumble; slump sadly; droopy sigh; small sniff; dejected pose |
| `waiting` | 6 | `16:9` | expectant head tilt asking a question, hands together; lean forward; head tilt the other way; gentle bounce; look up hopefully; head tilt again |
| `running` | 6 | `16:9` | focused working in place (typing or thinking hard, NOT running): concentrating; typing; thinking with a hand to the chin; typing fast; small nod; determined |
| `review` | 6 | `16:9` | inspecting finished work in place: leaning in; examining closely; small approving nod; satisfied smile; thumbs-up or proud pose; content |

- `running-left` is mirrored from `running-right` by pet-pack. Generate `running-left` (8 poses, facing screen-LEFT, `21:9`) only when mirroring would break the identity, for example a marking on one side or a prop held in one hand.
- Look at each result before accepting it. Generate it again only if it shows a different character, a non-flat background, or poses that overlap so much that a body part of one pose covers another pose. Do **not** regenerate for two rows instead of one, a few poses too many or too few, or poses that merely touch: pet-pack handles those.
- If the same strip fails twice, simplify its prompt (fewer, smaller poses; plainer frames) before the third try.

### 4. Look directions

Two more strips the same way, 8 poses each, `aspect_ratio: "21:9"`. Every pose is the same standing pose; only the eyes and head turn toward the direction, and the body stays put.

| state | N | frames |
|---|---|---|
| `look-a` | 8 | looking UP; up-right; up-right more; right-up; RIGHT; right-down; down-right; down-right more |
| `look-b` | 8 | looking DOWN; down-left; down-left more; left-down; LEFT; left-up; up-left; up-left more |

Together they cover 16 directions clockwise from straight up (0°) in 22.5° steps. The four cardinals (up, right, down, left) must be unmistakable.

### 5. Hatch

When `base` and all ten strips are accepted, run:

```bash
"{{PET_PACK}}" --strips "{{CREATED_DIR}}/.work/<id>/strips" --id <id> --name "<Name>" \
  --description "<Description>" --out "{{CREATED_DIR}}" --qa "{{CREATED_DIR}}/.work/<id>/qa" --chroma "<Key>"
```

Quote every value, `--chroma "#FF00FF"` included: unquoted, the shell reads `#FF00FF` as a comment.

pet-pack prints one JSON object.
- It keys out the background and ground shadows and cleans the edges.
- It finds every pose, including strips drawn as two rows, and splits poses that touch.
- When a strip has more poses than its row needs, it uses evenly spaced ones; when it has one or two too few, it repeats frames.
- It scales each strip once and puts every pose on a shared baseline, keeping the jump's lift.
- It mirrors `running-left`.
- It writes `{{CREATED_DIR}}/<id>/spritesheet.png` and `pet.json`, plus `qa/contact.png` and `qa/report.json`.

Read the result:
- `"ok": true`: the pet is installed. `warnings` lists what pet-pack adjusted (for example `found 12 poses, used 8 evenly spaced` or `split 2 touching pose(s)`). These are expected and need no action.
- `"ok": false`: `error` names the strip and the problem. Regenerate only that strip, then run pet-pack again.

Open `.work/<id>/qa/contact.png` and check:
- the same character in every cell;
- no key-coloured fringe or smudges;
- no clipped heads, feet or tails;
- rows 2 and 3 face right and left;
- the jump (row 5) visibly leaves the ground.

If a row fails the check, regenerate that strip and run pet-pack again.

### 6. Finish

1. Check that `{{CREATED_DIR}}/dsh-image-gen/` holds no file from this run (everything was moved to `raw/`).
2. Tell the user, in their language, that `<Name>` is ready. It already appears in **Settings → Pets**, labelled **Created**; they select it there.
3. Mention that `{{CREATED_DIR}}/<id>/` is a complete Codex pet folder. They can copy it to `~/.codex/pets/`; for Codex's 1536-pixel-wide format, run pet-pack again with `--cell 192` and a different `--out` folder.
