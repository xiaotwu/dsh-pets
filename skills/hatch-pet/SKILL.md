---
name: hatch-pet
description: Create a custom animated DeepSeek Harness pet (Codex Pets v2 compatible) from the user's description or reference images, by generating real artwork with the dsh-image-gen tools and assembling it with pet-pack.
whenToUse: The user asks to create, hatch, design or redraw a pet / desktop companion for the Pets feature.
---

# Hatch a pet

Create an original, consistent, readable animated pet and install it into the DeepSeek Harness pet library (`{{PETS_DIR}}`). The result uses the Codex Pets sprite-sheet layout: 8 columns, 11 rows, 9 animation states + 16 look directions.

## Hard rules

- Every visual must come from the image tools: `generate_image` for the base only, `edit_image` for everything else.
  - Never draw the pet with SVG, HTML/canvas, Python/Node drawing code, or any other procedural method.
  - Never fake a missing row.
  - If `generate_image` / `edit_image` are not available, stop. Tell the user to enable the **dsh-image-gen** plugin and log in to an image provider on its plugin page, then retry.
- Provider: omit `provider` so the saved default is used. If that fails because the default provider is not configured, retry once with the subscription provider the user logged in to on the dsh-image-gen page (`chatgpt-sub`, `google-sub` or `grok-sub`), and keep it for every later call in this run. Do not inspect credential files. If no provider works, stop and ask the user to log in.
- Never cut, slice, splice or re-space a generated strip, and never write image-processing scripts or inspect pixels yourself. `pet-pack` reads strips as they come: two rows instead of one, a few extra or missing poses, and poses that touch are all handled (its `warnings` say what it did). Run `pet-pack` as soon as every strip exists, and regenerate a strip only when `pet-pack` reports `ok:false` for it. `pet-pack` rejects strips whose poses have been cut.
- Never ask for a whole sprite sheet in one image. Generate one **strip** per state, then let `pet-pack` assemble the exact geometry.
- Keep the character original or follow the identity the user supplied. No logos, text, UI, speech bubbles, scenery or watermarks.
- Work inside `{{PETS_DIR}}`; writing there needs no extra permission. Use `.pet-build/<id>/` for working files. `<id>` is lowercase-kebab-case and must not clash with an existing folder.

## Steps

Keep a visible checklist with four steps:
1. Getting `<Pet>` ready.
2. Imagining the main look.
3. Picturing the poses.
4. Hatching.

### 1. Getting ready

Settle the following, and write them to `.pet-build/<id>/brief.md`:
- name;
- one-line description;
- style (chibi illustration by default);
- palette and signature features;
- the chroma key: `#FF00FF` magenta by default, or `#00FF00` green when the pet is mostly pink or magenta.

If the user attached reference images, they define the identity. Copy them into `.pet-build/<id>/refs/`.

### 2. Canonical base

- **Without reference images:** use `generate_image` with `aspect_ratio: "1:1"`.
- **With reference images:** use `edit_image` with `source_paths` set to the reference images.

Prompt pattern:

> Full-body character sprite of <name>: <identity, palette, outfit, signature features>. <style>, clean bold outlines, flat cel shading, readable at small size. One single front-facing standing pose, centered, whole body visible with margin, feet on the ground. Plain flat solid <KEY> background filling the whole image, no gradient, no shadow, no ground, no text, no border.

Copy the file from the tool result's `savedTo` to `.pet-build/<id>/base.png`. Look at it; regenerate it if the identity or the background is wrong.

### 3. Pose strips

For each row below, call `edit_image` with `source_paths: [".pet-build/<id>/base.png"]`, using `aspect_ratio: "21:9"` for 8 poses and `"16:9"` for 4–6 poses. Prompt pattern:

> Sprite animation strip of this exact same character (same face, hair, outfit, colors, proportions, outline). EXACTLY <N> full-body poses side by side in ONE horizontal row, left to right in this order: <frames>. All poses the same size and scale, all feet on the same ground line, wide empty gaps between poses so they never touch or overlap. Plain flat solid <KEY> background everywhere, no shadows, no motion lines, no text, no numbers, no borders.

Copy each result to `.pet-build/<id>/strips/<file>.png`:

| file | N | frames |
|---|---|---|
| `idle` | 6 | relaxed standing; slight inhale; eyes half-closed blink; eyes closed blink; slight exhale; relaxed standing |
| `running-right` | 8 | a trot cycle facing screen-RIGHT, alternating legs: contact, down, pass, up, contact (other leg), down, pass, up |
| `waving` | 4 | arm starting to rise; hand raised high waving; hand tilted the other way; arm lowering, smiling |
| `jumping` | 5 | crouch to anticipate; launching upward; highest point mid-air (clearly above the ground line); falling; landing crouch |
| `failed` | 8 | startled; shocked wide eyes; flinch; stumble; slump sadly; droopy sigh; small sniff; dejected pose |
| `waiting` | 6 | expectant head tilt asking a question, hands together; lean forward; head tilt the other way; gentle bounce; look up hopefully; head tilt again |
| `running` | 6 | focused working in place (typing or thinking hard, NOT running): concentrating; typing; thinking with a hand to the chin; typing fast; small nod; determined |
| `review` | 6 | inspecting finished work in place: leaning in; examining closely; small approving nod; satisfied smile; thumbs-up or proud pose; content |

Notes:
- `running-left` is mirrored automatically from `running-right`. Only generate `running-left.png` (facing screen-LEFT) when mirroring would break the identity, for example a one-sided marking or a held prop.
- After every strip, look at it. If it has the wrong pose count, touching poses, a different character, or a non-flat background, regenerate that strip. Simplify the prompt if the same failure repeats twice.

### 4. Look directions (v2)

Generate two more strips the same way, with `aspect_ratio: "21:9"` and 8 poses each. Use the same standing pose for all of them: only the eyes and the head turn toward the direction, and the body stays put.

- `look-a`: looking UP; up-right; up-right more; right-up; RIGHT; right-down; down-right; down-right more.
- `look-b`: looking DOWN; down-left; down-left more; left-down; LEFT; left-up; up-left; up-left more.

`000` means looking straight up, and the directions go clockwise. The four cardinals (up, right, down, left) must be unmistakable.

### 5. Hatch

```bash
"{{PET_PACK}}" --strips "{{PETS_DIR}}/.pet-build/<id>/strips" --id <id> --name "<Display Name>" \
  --description "<one-line bio>" --out "{{PETS_DIR}}" --qa "{{PETS_DIR}}/.pet-build/<id>/qa" --chroma <KEY>
```

`pet-pack` handles the following and prints a JSON report:
- keys out the background and cleans the edges;
- finds each pose;
- applies one shared scale and baseline per strip (keeping the jump lift);
- mirrors `running-left`;
- writes `{{PETS_DIR}}/<id>/spritesheet.png` + `pet.json`;
- writes a labelled `qa/contact.png`.

If it reports `ok:false`, regenerate only the named strip and run it again. Warnings such as "found 12 poses, used 8 evenly spaced" or "split 2 touching pose(s)" are fine; check the result in the contact sheet. Open `qa/contact.png` and check:
- the same character in every cell;
- no magenta or green fringe;
- no clipped heads or feet;
- the correct facing in rows 1–2;
- the jump visibly leaves the ground.

Finally, tell the user the pet is ready: it appears in **Settings → Pets**; select it there. The folder `{{PETS_DIR}}/<id>/` is also a valid Codex pet: copy it to `~/.codex/pets/`, or use a 1536-wide sheet if Codex's uploader needs one (re-run with `--cell 192`).
