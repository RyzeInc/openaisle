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

Direction A is the production default. Its rendering is deterministic SVG; the
concept PNG is a mood and material reference, not an asset source.

## Badge grammar

Every badge is assembled from the same semantic layers:

| Layer | Meaning | Rule |
| --- | --- | --- |
| Silhouette | Reward category | Contribution uses a clipped shelf tag, streak uses a rising tab, community uses a friendly notched token, and milestone uses a directional shield. |
| Central glyph | Earned behavior | The glyph depicts the action, not the tier. It stays stable as an achievement family progresses. |
| Outer rail | Tier | Bronze, silver, gold, and platinum change the rail material and contrast. Tier is never communicated by color alone. |
| Corner marks | Rarity/progression | One through four rivets/notches add a countable non-color cue without competing with the glyph. |
| Accent | Category | Emerald is contribution, amber is streak, violet is community, and indigo is milestone. |
| Motion | Moment, not status | Receipt-dash confetti and a short lift appear only during an unlock or featured treatment. |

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
shared swatches. An optional emerald frame sits behind the character.

Every item is free to wear. The earlier unlockable frames, backgrounds,
accessories and effects are retired; badges and streaks no longer grant them.

The starting look is Market day: straw hat, overalls, boots and market tote.
See the [default avatar SVG](default-avatar.svg) or its
[PNG copy](default-avatar.png). How to add items is in the
[avatar asset contract](AVATAR_ASSET_CONTRACT.md).

## Accessibility and motion

- Decorative instances are hidden from assistive technology; meaningful
  instances receive the reward or profile name.
- Selection is shown with a check and border treatment, not color alone.
- Unlock overlays provide a close button, Escape handling, dialog semantics,
  and focusable controls.
- Celebration motion is disabled for `prefers-reduced-motion`.
