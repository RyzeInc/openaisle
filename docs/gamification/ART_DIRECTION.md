# OpenAisle Gamification Art Direction

OpenAisle rewards should feel collectible, personal, and celebratory while
remaining unmistakably part of the existing warm, shelf-tag-inspired product.
The reference products informed the reward density and customization model, not
the artwork. OpenAisle does not use activity rings, copied medal geometry,
workout figures, alien mascots, or antenna silhouettes.

## Concept directions

| Direction | Character | Best at | Tradeoff |
| --- | --- | --- | --- |
| [A — Aisle Enamel](concepts/aisle-enamel.png) | Crafted hard-enamel shelf tags | Small-size clarity, tier progression, trust | More premium than playful |
| [B — Market Patches](concepts/market-patches.png) | Friendly embroidered market patches | Personality, social energy, avatar play | Texture must be simplified in production SVG |
| [C — Signal Relics](concepts/signal-relics.png) | Faceted resin community-data tokens | Premium milestones, data contribution | Most visually intense beside the quiet mobile UI |

Each direction has one job:

| What | Style | Code |
| --- | --- | --- |
| Badges | B, Market Patches | `PatchArt.tsx` |
| Streaks | A, Aisle Enamel | `EnamelArt.tsx` |
| Avatar character | C, Signal Relics | `BeanAvatar.tsx` |

C's gems are not used for rewards. The emerald gem survives only as one of the
avatar backgrounds. All of it is SVG; the concept PNGs are references.

## Badge patches

Every patch has a silhouette of its own, so it can be told apart without color:
sticker edge, thread border, felt field, running stitch, one central picture and
a small charm. The picture shows what was done. Tier appears as text beside it.

## Streak enamels

Every streak is the same shelf tag. The metal rim is the tier, and the marks count
the days: three bars, seven bars, or a month of thirty dots. The last stretch is
green.

## States

- `locked`: preserves the silhouette for anticipation, removes category color,
  lowers contrast, and adds a simple lock cue.
- `unlocked`: default collectible presentation.
- `featured`: adds a quiet halo and lift while preserving layout.
- `miniature`: removes nonessential marks and strengthens the central glyph for
  32–40 px use.
- `celebration`: uses the unlocked artwork plus short, reduced-motion-safe
  receipt-dash confetti.

Progress indicators live outside the badge artwork so the badge remains a
stable collectible. Locked rewards must remain distinguishable without relying
only on opacity or color.

## Production sizes

- `32 px`: leaderboard avatar and miniature supporting badge.
- `40 px`: compact award.
- `56 px`: profile achievement rail; the primary small-size validation target.
- `96–160 px`: detail sheet and unlock celebration.

SVG uses a consistent `0 0 96 96` coordinate system, rounded joins, and no text.
At 40 px, strokes should remain visually at least one device pixel and no
essential feature may depend on a gap smaller than two device pixels.

The generated [vector validation board](vector-validation.svg) renders every
badge at 56 px, every state, avatars at 32/40/56/64 px, and every outfit at
64 px. A [PNG review copy](vector-validation.png) is included for environments
that do not preview SVG.

## Avatar grammar

Avatars are Beans: one rounded character on a 236 × 236 artboard, dressed from
13 categories (tops, bottoms, hair, face, eyes, body, facial hair, expression,
hats, each hand, shoes and eyewear). Seven of those can be recolored from 12
shared swatches. Behind it goes one of
22 backgrounds: scenes, patterns, plain colors, the emerald gem, or nothing.
They come in several shapes, so avatars don't all read as badges.

Every item is free to wear. The earlier unlockable frames, backgrounds,
accessories and effects are retired; badges and streaks no longer grant them.

The starting look is Market day: straw hat, overalls, boots and market tote,
in front of a market stall.
See the [default avatar SVG](default-avatar.svg) or its
[PNG copy](default-avatar.png). How to add items is in the
[avatar asset contract](AVATAR_ASSET_CONTRACT.md).

### How Bean wears clothes

Bean has a continuous body with low arm attachments and two small feet. Fit the
garment to that shape. For overalls, aprons and bags, run narrow straps around
the body near the arm attachments and let the near arm cover the return. Vary
the width, angle and visible length of each strap to match the three-quarter
view. Keep the lower hem continuous and rounded. A deep center notch or dark
crease can read as anatomy, especially at profile size.

Use the revised overalls study (`bean_overalls_preview_v2.svg`) as the reference
for detail. A low bib, two
fasteners and one pocket identify the garment. A soft gradient carries the
volume. The seam and fine grain are quieter than the outline. Give each item
one main visual cue, such as the hood opening, the varsity cuff or a cargo
flap. Repeat a bright trim or emblem only where it serves the design. Check
the whole outfit for competing accents from shoes, sleeves and held items.

Give paired footwear the same toe direction. Keep the near foot slightly
larger and lower, and keep each foot and its footwear separately editable.
The separate near and far groups in `bean_feet_v2.svg` illustrate this.
Use the equipped view to check that the hem and shoes agree on depth.

## Accessibility and motion

- Decorative instances are hidden from assistive technology; meaningful
  instances receive the reward or profile name.
- Selection is shown with a check and border treatment, not color alone.
- Unlock overlays provide a close button, Escape handling, dialog semantics,
  and focusable controls.
- Celebration motion is disabled for `prefers-reduced-motion`.
