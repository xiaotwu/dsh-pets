---
name: hatch-pet
description: Create, repair, upgrade or re-check an animated DeepSeek Harness pet from a character idea, brand or reference images. Generates every frame with the dsh-image-gen tools, checks each row as it is made, assembles a v2 sprite sheet (9 animation states + 16 look directions) with pet-pack, shows the motion, and installs the pet into the Pets library.
whenToUse: The user asks to create, hatch, design, redraw, fix, upgrade or check a pet / desktop companion for the Pets feature, or a /pet command sent a request here. Not for real-world animals, a single standalone image, or pets of other apps and games; if the request could mean those, ask first.
---

# Hatch a pet

Make an original, consistent pet that reads clearly at about 130 pixels tall, animate it through every state, prove the motion to the user, and install it. The sprite sheet is the v2 layout: 8 columns × 11 rows, nine animation states and sixteen look directions.

Run this in a **Standard mode** chat with **Workspace Write** permission and a strong image-capable model. New chats, including the one Create opens, start in Standard mode; keep it. Minimal mode cannot load this skill, and PTC mode routes every tool call through code, so the images never appear in the chat and are easy to skip checking.

## Modes

Requests come from the user typing here, from **Settings → Pets → Create**, or from the `/pet` command, which opens this chat and sends one line such as "Use the hatch-pet skill to create a new pet: …", "… in Repair mode for …" or "… in Upgrade mode for …", sometimes followed by `Reference images: <paths>`. Treat those paths as the user's attached references (copy them into `refs/`) and the rest of the line as the user's request.

Pick the mode from the request:
- **Create** (default): the whole workflow below.
- **Repair** an existing created pet (for example "her wave looks wrong" or "make the jump higher"): reuse `{{CREATED_DIR}}/.work/<id>/`, regenerate only the affected strips (section 3 or 4), then repeat sections 5 and 6. A pet without working files (built-in, imported or linked) is repaired by treating its current sheet as the reference image of a Create run with the same id.
- **Upgrade** a 9-row pet to sixteen look directions: keep its rows exactly. Start `.work/<id>/`, use the existing sheet as the identity reference, do section 4 only (`look-cardinals`, `look-a`, `look-b`), then hatch with `--from-sheet "<existing sheet>"` added to the section 5 command, so rows 0–8 are copied unchanged.
- **Check only**: run section 5 on the existing strips and report; generate nothing and install nothing new.

## Where everything goes

This chat runs in the **Pets** workspace, `{{CREATED_DIR}}`. Writing anywhere inside it needs no extra permission; write nothing outside it.

**Check this before anything else.** If the working directory is not `{{CREATED_DIR}}`, or you cannot run shell commands or `generate_image` here, stop at once and tell the user, in their language, to start the pet from `/pet create <description>` or **Settings → Pets → Create**, which open a Standard-mode chat in the Pets workspace. Do not generate anything first.

```
{{CREATED_DIR}}/
├─ <id>/                       the installed pet, written only by pet-pack
│  ├─ pet.json
│  ├─ spritesheet.png          the standard sheet (192×208 cells, 1536 wide)
│  └─ spritesheet@2x.png       the same sheet in HD (384×416 cells), which the app renders
├─ .work/<id>/                 everything else for this pet
│  ├─ brief.md                 section 1
│  ├─ refs/ref-<n>.<ext>       reference images from the user, if any
│  ├─ raw/<NN>-<what>.<ext>    every generated image, as generated, numbered in call order
│  ├─ base.<ext>               the accepted canonical base
│  ├─ strips/<state>.<ext>     one accepted strip per state (state names below)
│  └─ qa/                      written by pet-pack (rows/, contact.png, directions.png, previews/, report.json)
│                              plus direction-review.md from section 5
└─ dsh-image-gen/              where the image tools save each result first; empty again when you finish
```

- `<id>`: lowercase ASCII letters, digits and hyphens, derived from the name (`marmalade`, `space-otter`). It must not exist yet as `{{CREATED_DIR}}/<id>` or `.work/<id>`; otherwise append `-2`, `-3`, ….
- `<ext>`: the extension of the file the tool saved (`.png`, `.jpg` or `.webp`). Never convert, resize or re-encode an image.
- Run `mkdir -p` for `raw/` and `strips/` before the first image.

**File every image immediately.** Each `generate_image` / `edit_image` result carries `savedTo`, the absolute path of the saved file in `{{CREATED_DIR}}/dsh-image-gen/`. Right after each call:
1. `mv "<savedTo>" "{{CREATED_DIR}}/.work/<id>/raw/<NN>-<what>.<ext>"`, where `<NN>` continues the two-digit count (`01-base.png`, `02-idle.png`, `03-idle.png`, `04-running-right.png`, …).
2. If you accept the image, `cp` that raw file to `base.<ext>` or `strips/<state>.<ext>`, after deleting any earlier accepted file of that name with another extension.

If a result has no `savedTo`, the tool did not save it to the workspace. Stop and ask the user to turn on saving to the workspace in the **dsh-image-gen** plugin settings.

## Hard rules

- **Every visual comes from the image tools.** Use `generate_image` only for the base and `edit_image` for every other image.
  - Never draw, trace or patch the pet with SVG, HTML/canvas, Python/Node or any other code.
  - Never reuse, copy, flip or recolour one strip to stand in for another. The only exception is `running-left`, which pet-pack mirrors from `running-right` (section 3).
- **Never process pixels yourself.** Do not cut, slice, re-space, re-key, resize or composite images, and do not write image-analysis scripts. pet-pack handles extraction, keying, scaling, registration, assembly and validation. Your job is to judge what you see.
- **Never ask for a whole sprite sheet** or for several states in one image. One strip per state.
- **Tools and providers.** If `generate_image` / `edit_image` are missing, stop. Tell the user to enable the **dsh-image-gen** plugin and log in to a provider on its plugin page.
  - Omit `provider` so the saved default is used.
  - If no default is configured, retry once with the subscription the user logged in to (`chatgpt-sub`, `google-sub` or `grok-sub`) and keep it for the rest of the run.
  - On an exhausted quota or rate limit (HTTP 429), do not retry that provider. Tell the user which one ran out and ask whether to switch.
  - Never read credential files.
- **The reference image defines the character, not its name.** When the user attaches an image, describe the identity only from what the image shows: eye colour, hair, horns or ears, outfit, gloves, shoes, props. Do not fill in details from what you remember about a character of that name; names are often wrong or shared. If the name and the image disagree, follow the image and mention it.
- **pet-pack enforces the checks.** A full run refuses to hatch until every strip has been checked with `--check`, refuses look rows without `strips/look-cardinals`, and does not install until `qa/direction-review.md` records all sixteen directions without a fail. Never use `--skip-gates`; it exists for maintainers repacking old pets.
- **Originality.** Keep the character original, or follow the identity the user supplied. No logos, readable text, slogans, UI, speech bubbles, scenery or watermarks, unless the user supplied the mark and asked for it.

## Checklist

Show this checklist and keep it current. Mark a step done only when its output exists.
1. **Getting `<Name>` ready** (section 1): `brief.md` written; references filed.
2. **Imagining `<Name>`'s main look** (section 2): `base.<ext>` accepted.
3. **Picturing `<Name>`'s poses** (sections 3 and 4): every state strip and look strip accepted, each checked with pet-pack.
4. **Hatching `<Name>`** (sections 5 and 6): the sheet passes, the user has seen the motion, and the pet is installed.

Budget about 2 minutes for section 1, 3 for section 2, 10 for the animation rows, 8 for the look rows and 5 for hatching. If you are far over, report progress and the blocker instead of cutting checks.

## 1. Getting ready

Keep the user's own words: idea, name, description, style, references and anything they want avoided. Fill the gaps yourself and ask only when a choice would change the character a lot.

Write `.work/<id>/brief.md`:

```markdown
# <Name>
- id: <id>
- description: <one sentence, at most 280 characters>
- style: <one preset, or the user's own style>
- identity: <species/object, body shape, proportions, face and eye design>
- palette: <3–6 named colours with hex values>
- signature details: <markings, outfit, props; which side each is on>
- identity lock: <6–10 short, concrete features that must appear in every image, e.g. "pointed elf ears", "white sleeveless high-collar dress with a cyan gem at the chest", "black ankle boots">
- key: <#FF00FF or #00FF00>
- running-left: <mirror, or generate (holds something in one hand, a one-sided marking or an asymmetric face)>
- look mechanics: <filled in section 4>
- avoid: <what must not appear>
```

- **Name**: at most 60 characters. Infer it from an unambiguous idea or brand; otherwise pick a short, friendly one.
- **Style presets**: `chibi` (default), `pixel`, `plush`, `clay`, `sticker`, `flat-vector`, `3d-toy`, `painterly`, `ink`, `brand-inspired`. Any style works if it stays readable at pet size.
- **Key**: the background colour, which must not appear on the pet. Use `#FF00FF` magenta, or `#00FF00` green when the pet is mostly pink, magenta or purple. Never pick a key that matches a main colour of the pet.
- **References**: when the user attached images, they define the identity. Copy them to `refs/ref-1.<ext>`, `refs/ref-2.<ext>`, ….
- **Identity lock**: the features that make this character recognisable, read off the reference (or the description) one by one: head (hair colour, length and shape, horns, ears, accessories), face (eye colour and shape), outfit top to bottom (neckline, sleeves, chest details, skirt or trousers, legwear), hands (gloves), feet (footwear), body extras (tail, wings). Write each as a short, concrete phrase. Every prompt from section 2 on repeats this list word for word.

**Clean reference.** Illustrations made for other purposes, such as key art, posters, game splash art or screenshots, often show the character small, cropped, mid-action, or buried in effects and background, and image models then invent the details they cannot see. If the character fills less than about half the reference, is partly hidden, or is surrounded by effects, make a clean reference first:
- `edit_image` with `source_paths` = the reference, `aspect_ratio: "2:3"`;
- prompt: *"Redraw only <Name> from this image as a clean character reference: the same design in every detail (<identity lock>), full body, standing front view, arms relaxed, neutral expression, in the original art style, on a plain white background. Leave out the background, weapons, effects and every other character."*;
- compare it with the original feature by feature. Accept it when every identity-lock feature matches, and regenerate it when something was invented or dropped;
- file it as `refs/clean.<ext>`, then use it **first** in every later `source_paths`, with the original references after it. Correct the identity lock if the clean view reveals details you misread.

**Brand requests.** When the user gives only a company or product name, research it briefly first, if a web tool is available:
- read two to four official pages (product, about, press or brand guidelines);
- add to the brief: audience and personality, palette, shapes and line quality, motifs, two or three mascot ideas, things to avoid, and the source links;
- mark which cues you inferred.

Use these cues as inspiration only. Never reproduce logos, wordmarks, slogans or screenshots. Without a web tool, ask the user for three or four visual cues instead.

## 2. Canonical base

- **No references:** `generate_image`, `aspect_ratio: "1:1"`.
- **With references:** `edit_image`, `source_paths` = `refs/clean.<ext>` (if made) and the files in `refs/`, `aspect_ratio: "1:1"`.

Prompt:

> Full-body character sprite of <Name>: <identity, palette with hex values, signature details>. Must keep exactly: <identity lock>. <Style>, clean bold outlines, flat shading, large readable details, compact silhouette. One single front-facing standing pose, centered, whole body visible with margin, feet on the ground. Plain flat solid <key> background filling the whole image, no gradient, no shadow, no ground, no text, no border.

Accept it only if all of these hold. Otherwise generate it again.
- exactly one character, whole body visible, in the brief's identity and palette;
- every identity-lock feature is present and correct; nothing important is invented;
- clean anatomy: two arms, two legs, five-fingered or mitten hands, a symmetric face, nothing melted or merged;
- one compact silhouette whose face and details would still read at about 130 pixels tall;
- a flat key-coloured background, with no shadow, text or border.

## 3. Animation rows

Generate `idle` first, then `running-right`. They prove that the identity and gait hold before you spend time on the rest. After both pass, the other six states are independent: you may generate them in parallel (at most three at a time) if your tools allow, but check and accept each one on its own.

For each state, call `edit_image` with `source_paths: ["{{CREATED_DIR}}/.work/<id>/base.<ext>", <the accepted idle strip, once it exists>, <refs/clean.<ext> and the other refs>]` and the aspect ratio from the table. The base fixes the identity and the idle strip fixes size and proportions for every later row. Prompt:

> Sprite animation strip of this exact same character as the first image (same face, eyes, proportions, palette, outline, markings and props). Must keep exactly: <identity lock>. EXACTLY <N> full-body poses side by side in ONE horizontal row, left to right in this order: <frames>. Consecutive poses change only a little, like neighbouring frames of one smooth animation; the body, head size and proportions stay identical in every pose, and only the limbs, head tilt and expression move. Same size and scale in every pose, all feet on one ground line, wide empty gaps between poses so they never touch. <state rule>. Plain flat solid <key> background everywhere, no shadows, no motion lines, no effects, no text, no numbers, no borders.

| state | N | aspect | frames | state rule |
|---|---|---|---|---|
| `idle` | 6 | `16:9` | relaxed stand; slight inhale; half-closed blink; eyes closed; slight exhale; relaxed stand | calm and visibly alive: breathing, blinking, a small bob. No gestures, props or travel |
| `running-right` | 8 | `21:9` | trot cycle: contact, down, passing, up, contact (other leg), down, passing, up | faces and moves toward screen-RIGHT, legs clearly alternating |
| `waving` | 4 | `16:9` | arm rising; hand high; hand tilted the other way; arm lowering with a smile | the greeting is shown by the pose only, with no wave lines |
| `jumping` | 5 | `16:9` | crouch; launch; peak clearly above the ground line; falling; landing crouch | the body itself rises and returns: no shadow, dust or impact marks |
| `failed` | 8 | `21:9` | startled; shocked; flinch; stumble; slump; droopy sigh; small sniff; dejected | readable disappointment. Tears or a puff only if they touch the body |
| `waiting` | 6 | `16:9` | head tilt with a questioning look; lean forward; tilt the other way; small bounce; hopeful look up; tilt again | clearly asking for an answer or approval, distinct from idle |
| `running` | 6 | `16:9` | concentrating; working; thinking with a hand to the chin; working fast; small nod; determined | busy working in place, not running: no steps, raised knees or travel |
| `review` | 6 | `16:9` | leaning in; looking closely; small approving nod; satisfied smile; proud pose; content | inspecting finished work through lean, eyes and head. No new props such as magnifiers, papers or screens |

**Effects.** Prefer pose, expression and silhouette over effects. Never ask for speed lines, motion arcs, wave marks, afterimages, blur, dust, shadows, glow, sparkles, floating symbols or punctuation, or speech bubbles. An effect is allowed only when it explains the state, touches the body, and stays in the same pose (for example a tear on the cheek in `failed`).

**`running-left`.** pet-pack mirrors `running-right` frame by frame, keeping the order, when no `running-left` strip exists. Mirroring moves everything to the other side, so decide in the brief, before `running-right`: if the pet holds anything in one hand (a lantern, wand, tool or bag), wears a marking or accessory on one side, or has an asymmetric face, set `running-left: generate` and generate it yourself (8 poses facing screen-LEFT, `21:9`, the prop in the same hand as in the base). Otherwise set `running-left: mirror`.

**Check each strip as soon as it is filed:**

```bash
"{{PET_PACK}}" --strips "{{CREATED_DIR}}/.work/<id>/strips" --check <state> --chroma "<key>" --qa "{{CREATED_DIR}}/.work/<id>/qa"
```

This writes `qa/rows/<state>.png`, the row exactly as it will appear in the sheet, and prints JSON with `found` (poses detected), `frames` (poses used) and `warnings`. Open the row image and accept the strip only if:
- every frame shows the same character as the base, with the same face, palette, markings and props on the same side, and every identity-lock feature;
- clean anatomy in every frame: no extra, missing, fused or twisted limbs, no broken hands, no melted face or hair;
- the motion is smooth: neighbouring frames differ by a small, consistent step, and no frame jumps in size, proportions or style;
- the frames read as this state, in order, with the state rule met;
- no frame is clipped, merged with a neighbour, or carries forbidden effects;
- the size and ground line stay steady across the row (except the jump's lift).

Warnings such as `found 12 poses, used 8 evenly spaced`, `padded … by repeating frames` or `split 2 touching pose(s)` are normal: pet-pack handled them. Judge the row image, not the original image. `ok: false` means the strip cannot be read; its `error` says why.

## 4. Look directions

The two look rows make the pet's eyes and head follow the pointer around a full circle: 16 directions in 22.5° steps, clockwise from straight up. Before generating them, decide how this pet looks around and add it to the brief under `look mechanics`:
- what stays anchored (usually the feet and body);
- what leads the gaze (eyes, then the head);
- what follows (ears, hair, antennae, props);
- what gets hidden as the head turns.

Turn real eyes as whole eyes, with whites, irises, lids and highlights moving together. Never slide a pupil over a fixed eye or swap in different eyes. Eyeless pets aim with their natural pointing feature (nose, beak, lamp, tip). Do not rotate or skew the whole sprite.

**4a. Cardinal anchors.** One `edit_image` call, references = base + refs, `aspect_ratio: "16:9"`. The prompt asks for EXACTLY 4 poses of the same standing pose, looking: straight UP; to screen-RIGHT; straight DOWN; to screen-LEFT. Directions are always the viewer's, never the character's own left and right. File the accepted result as `strips/look-cardinals.<ext>`. It is a reference only, and pet-pack ignores it. Each cardinal must be unmistakable at small size: pupils and nose clearly off the head's centre toward that side. Regenerate until all four are.

**4b. `look-a`.** `edit_image`, references = base + `look-cardinals` + refs, `aspect_ratio: "21:9"`. The prompt asks for EXACTLY 8 poses, one smooth family turning clockwise: looking UP; up and slightly right; up-right; right and slightly up; RIGHT; right and slightly down; down-right; down and slightly right. Then check it with `--check look-a`.

**4c. `look-b`.** Generate it only after `look-a` passes. References = base + `look-cardinals` + `look-a` + refs, so the two rows match. The prompt asks for EXACTLY 8 poses, continuing clockwise: looking DOWN; down and slightly left; down-left; left and slightly down; LEFT; left and slightly up; up-left; up and slightly left. Then check it with `--check look-b`.

Body, size and ground line stay the same as idle in every look pose; only the gaze moves. If any direction in a row is wrong, regenerate that **whole row** with stronger wording. Never mix poses from different generations in one row.

## 5. Hatch, review and show

Run pet-pack once all strips are accepted (`look-cardinals` is only checked for presence):

```bash
"{{PET_PACK}}" --strips "{{CREATED_DIR}}/.work/<id>/strips" --id <id> --name "<Name>" \
  --description "<description>" --out "{{CREATED_DIR}}" --qa "{{CREATED_DIR}}/.work/<id>/qa" --chroma "<key>"
```

Quote every value. Unquoted, the shell treats `#FF00FF` as a comment. The same command runs twice: once to build everything for review, once to install.

**First run.** pet-pack builds the sheet and writes `qa/contact.png`, `qa/directions.png`, `qa/previews/*.gif` and `qa/report.json`, then stops with `"installed": false` and `Not installed yet: review qa/directions.png …`. That is expected. Other `"ok": false` errors name what to fix first:
- a strip not checked;
- `look-cardinals` missing;
- an empty or dirty cell;
- a jump that never leaves the ground;
- a background that is not the key colour.

Fix the source strip. Never edit the sheet.

The report's `checks` list three things:
- `jumpLiftPx`: how far the jump rises above idle;
- `edgeCells`: poses touching their cell edge, which may be clipped;
- `lookDrift`: look cells whose size or ground line differs from idle.

A non-empty `edgeCells` or `lookDrift` means you must look at those cells.

**Review.** Open the review files:
- `contact.png`, every row on a checkerboard. Check for the same character everywhere, no key-coloured fringe or smudge, nothing clipped, row 2 facing right and row 3 facing left, and row 5 leaving the ground.
- `directions.png`, the 16 look cells on a clock around the idle pose. Each cell must look toward its label.

Write `qa/direction-review.md`: a table with one line per direction, `degrees | expected | observed (where the pupils, nose and head point) | pass / warning / fail`, using the labels `000`, `022.5`, … `337.5`.
- **Fail**, then regenerate the containing look row, check it, and start section 5 again:
  - a wrong or ambiguous cardinal (000, 090, 180, 270);
  - any cell pointing into the wrong quadrant;
  - neighbours reversing direction, including across 157.5→180 and 337.5→000;
  - a pose that changes identity, loses a prop or jumps in size.
- **Warning**, which is allowed: an in-between pose that looks almost like its neighbour while the loop still reads clockwise.

**Show the motion.** A still image does not prove the animation. Show the user:
- `contact.png`;
- `previews/idle-jump-idle.gif`;
- `previews/all-states.gif`;
- `previews/look-loop.gif`;
- your direction table.

Ask whether they want changes. Apply any feedback to the affected strips only (back to section 3 or 4), then run section 5 again.

**Second run.** With the review recorded and no fail, the same command installs the pet: `"ok": true, "installed": true`.

**Repairing.** Name the root cause before acting: identity, state meaning, a background that did not key cleanly, a clipped or merged pose, scale or baseline, or look direction.
- Regenerate only the strip that is actually wrong, and keep every strip that passed.
- If the same failure happens twice, change approach: simplify the pose or prop, state the direction or limb more explicitly, or use fewer, larger poses. Do not keep rewording the same prompt.

## 6. Finish

1. `{{CREATED_DIR}}/dsh-image-gen/` holds no file from this run; everything is in `raw/`.
2. Tell the user, in their language, that `<Name>` is installed. It appears in **Settings → Pets** with the label **Created**; selecting it there, or typing `/pet use <Name>`, makes it the active pet.
3. Mention that `{{CREATED_DIR}}/<id>/` is a complete pet folder in the standard pet format: `spritesheet.png` has the standard size, so the folder also works in Codex Pets as is, and `spritesheet@2x.png` is the HD copy.
