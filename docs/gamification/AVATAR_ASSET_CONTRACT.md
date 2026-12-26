# OpenAisle avatar asset contract

Bean's [starting portrait](default-avatar.svg), the [ten pilot designs](bean-pilots.png)
and the [small-size validation board](vector-validation.png) show the drawing style
at different scales. The customer editor and the internal review tool use the
same React SVG renderer.

| What | Where |
| --- | --- |
| Item names, swatches, outfits, saved format | `lib/beanAvatar.ts` |
| Layer order and isolated drawing | `components/gamification/BeanAvatar.tsx` |
| Shared geometry, crops and fit rules | `components/gamification/bean/rig.ts` |
| Foot pivots, ground contact and walk cycle | `components/gamification/bean/motion.ts` |
| Body, starting outfit, original accessories and gem | `components/gamification/bean/original.tsx` |
| Paints, shading, texture and masks | `components/gamification/bean/materials.tsx`, `definitions.tsx` |
| Skin patterns, hair, hats, face and eyewear | `components/gamification/bean/features.tsx` |
| Tops, sleeves, waist and bottoms | `components/gamification/bean/garments.tsx` |
| Footwear and held items | `components/gamification/bean/accessories.tsx` |
| Where each held object rests | `components/gamification/bean/handPoses.ts` |
| Scenes and patterns | `components/gamification/BeanBackdrop.tsx` |
| Profile and customer editor | `components/gamification/Avatar.tsx`, `components/profile/AvatarStudio.tsx` |
| Saving and loading | `convex/avatarCustomization.ts`, `convex/lib/avatars.ts` |
| Review examples and design notes | `lib/beanReferences.ts` |
| Bean Asset Factory and reference exporter | `scripts/bean-studio/` |

## Review an item

Run these commands from the repository root after installing dependencies.

| Command | Result |
| --- | --- |
| `npm run bean:check` | Tests the catalog, default portrait, masks, SVG references, fit, dye response, silhouettes and public image paths. |
| `npm run bean:studio` | Builds `out/bean-studio.html`. Open it directly in a browser. It runs offline. |
| `npm run bean:references` | Exports the selected artwork, manifest and contact sheets under `out/bean-references/`. |

Rebuild after changing an illustration. The generated files in `out/` are local
working copies. The studio opens on the ten pilots. **References** shows the 90
curated examples. **All** includes every drawable choice, scene and complete outfit.

1. Compare **Solo** with **Isolate item**. Use **Silhouette** and **Construction**
   to check shape and fit with quieter materials. Use **Rig** to see the contour,
   waist and attachment points. Return to color for the material check.
2. Compare the equipped preview with **Stress test**. Use **Mix & match** to
   change one surrounding layer at a time. The item under review stays pinned.
   Try dark and light swatches, a contrasting body, a crowded outfit and a scene.
3. Check the actual 32 and 56 px samples. The opening, wrap and hem should
   explain how the garment sits on Bean. Keep an accent only if it clarifies
   the item or the material when the full outfit is visible.
4. Open **Walk** and scrub a stride in the equipped panel to check shoe contact
   and long hems. Playback is opt-in. The slider works with reduced motion.
5. Open **Asset checklist** and record the checks that apply to this item.
   Describe any fit problem with the other item names and colors in the notes.
   Set **Rework** or **Approved**. Each review starts **Pending**, including
   curated references. Reviews are local to the browser and file location.
   **Export JSON** keeps a portable copy of decisions, checklist marks and notes. If browser
   storage is blocked, export before closing. Preview and review actions never
   change a customer's saved look or the catalog.

## Reference library

The current selection draws from all 13 character categories, eight backgrounds
and five complete outfits. Search `manifest.json` by name, slot or stable item ID
such as `top-5`. It includes the source path, design note, anchors, crop, editable
dyes and the exact look for each preview. Resolve anchor names against the
top-level `rig` object. Each item directory contains four self-contained SVGs.

| File | What to inspect |
| --- | --- |
| `artwork.svg` | Standalone vector on the original board. An outfit includes the full character. |
| `solo.svg` | The piece on the base character or an outfit without scenery. |
| `equipped.svg` | A coordinated example. |
| `stress.svg` | Crowded layers or a contrasting scene. |

Use `artwork.png`, `equipped.png`, `stress.png` and `pilots.png` to scan the
collection. To curate an example, add a named design note in `lib/beanReferences.ts`
and optionally a coordinated look in `pairings`. The tests track the intended
collection size. Selection and human review are recorded separately.

## Drawing and layering

Draw original SVG geometry on the **236 × 236** board. Keep the original rounded
body, asymmetric eyes and slight turn. Bean's right hand appears on the viewer's
left. See [how Bean wears clothes](ART_DIRECTION.md#how-bean-wears-clothes)
for strap placement, hems, and the detail hierarchy. The `nearArmRoot` and
`farArmRoot` anchors in `BEAN_RIG` mark where the arms meet the body. Keep all
artwork in board coordinates and let `BeanAvatar` scale it into a scene. Use `BEAN_CROPS` and
`viewOnBackground` for detail views.

- Light comes from the upper left. Use a warm dark edge, rounded joins, and a
  readable shape before adding seams. Most outlines are 1.3–1.8 board units.
  Distinguish fabric folds, polished metal, leather and glossy rainwear through
  the size and placement of highlights.
- Use `art.c(slot)` for editable pigment, `tint` for tones and `wash` or `textile`
  for material shading. Use `grain` for optional texture. It is disabled at small
  sizes. Scope all paint and clip IDs to the supplied namespace. Keep vectors
  free of embedded images, fonts and external links.
- The `mask`, `far` and `front` clips reuse the body and arm paths. The `bib`
  clip tucks the original overalls. Let thick garments extend beyond those
  contours intentionally. Keep skin and cast shadows out of
  standalone objects.

A single item can appear in several passes. The renderer draws these in order.

1. Background, rear hair, feet or shoe backs, rear brim and hood.
2. Far arm and sleeve, body, skin pattern and contact shadows.
3. Tucked tops, bottoms, outerwear or apron, utility belt, then exposed shoe uppers.
4. Front hair, facial details, eyes, beard, mouth, headwear and eyewear.
5. Held objects, each followed by the arm that carries it.

Use `fitBean` for interactions. A long skirt covers the boot upper. A belt
sits above the apron. An open visor or crown leaves puffs and a topknot visible.
Fit changes how pieces draw and preserves the selected indices.

Overalls use the revised strap and hem construction and share side anchors with
the apron and sundress. The Market day preset uses this same artwork. Saved
looks using the former Wrap overalls index resolve to Overalls. Keep the retired
index reserved for existing saves.

Each foot has its own mount for bare artwork, shoe backs and shoe uppers.
Use the same pivot for every pass that belongs to a foot. The in-place walk
uses alternating stance and swing phases with one planted foot, small body
bob and foot rotation during the swing. The backdrop and ground shadow stay
fixed. Use the walk preview to evaluate static avatar components under motion.

Bean has no hands, so **the arm itself does the holding**. When a side carries
something, its resting arm is replaced by a bent one (`heldFarArm` and
`heldNearArm` in the rig). Never add fingers or grip shapes, and never draw a
second copy of an arm over the body.

- Draw order on the far side: upper arm behind Bean, then the object, then
  `heldFarForearm` in front. On the near side: the object, then the whole arm.
- Sleeves follow the bent arm's own outline and end at a cuff (`bentSleeve`).
  A new long-sleeved top needs no new shape, only its colors.
- In `handPoses.ts`, set the object's origin and angle at the same index as the
  item. The forearm should cross its handle, stem or base. Keep the part that
  names it (a flower head, a pan, a cup) in clear view and off Bean's face.
- The original market tote rests against the body in front of the resting arm.

**Look at what you draw.** The tests catch a missing arm or a covered face, not
a pose that looks wrong. View every item at full size, bare and in a padded top.

## Extending the catalog

A look stores choices and colors as positions in `BEAN_PARTS`, `BEAN_BACKGROUNDS`
and `BEAN_SWATCHES`. **Only append to these lists.** Removing or reordering an
entry changes saved avatars. Preserve outfit order for stable review IDs.

1. Append the item name and implement its index in the relevant drawing module.
   For items with a fixed palette in a dyeable category, update `hasFixedColor`.
   Test hat coverage with each hairstyle, and sleeves with both hands occupied.
2. For a new background, append its name and implement the same key in
   `BeanBackdrop.tsx`. Keep scene details near the sides and top. The original
   gem remains in `original.tsx`. Saved avatars with the earlier `frame` flag
   still resolve to the gem or no background.
3. Run the checks and inspect the rendered art in the studio. Preserve the
   current Market day SVG as the regression baseline. When shopper art changes,
   update the cache version in `lib/exampleShoppers.ts` and regenerate the site
   images. Refresh the validation board and pilot sheet when their artwork changes.

```sh
npx esbuild scripts/render-scouts.tsx scripts/render-gamification-preview.tsx \
  --bundle --platform=node --packages=external --jsx=automatic --alias:@=. \
  --outdir=node_modules/.cache/bean-publish --out-extension:.js=.cjs
node node_modules/.cache/bean-publish/render-scouts.cjs
node node_modules/.cache/bean-publish/render-gamification-preview.cjs
node -e 'require("sharp")("docs/gamification/vector-validation.svg").png().toFile("docs/gamification/vector-validation.png")'
npm run bean:references
cp out/bean-references/pilots.png docs/gamification/bean-pilots.png
```

## The retired format

Avatars saved before Bean (`schemaVersion: 1`) convert to the closest look when
read. `npx convex run avatarCustomization:migrateLegacy` rewrites them. After it
has run on every deployment, version 1 can be removed from `convex/schema.ts`
along with `fromLegacyAvatar`. The `avatarCosmetics` and `userCosmetics` tables
are unused and kept only so existing rows still validate.
