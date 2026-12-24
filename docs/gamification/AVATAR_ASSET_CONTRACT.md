# OpenAisle avatar asset contract

This contract lets independently produced vector parts compose into one avatar
without changing user data or the editor. The temporary Market Buddy SVG is the
fallback implementation; final artwork may replace it slot by slot.

## Canvas and delivery

- Deliver true SVG paths on a `0 0 100 100` view box.
- Do not embed PNG, WebP, external fonts, scripts, or remote URLs.
- Keep each submission in one named `<g>` with
  `data-avatar-slot="…"` and `data-avatar-part="…"`.
- Use round joins where possible and validate at 44, 120, and 180 px.
- Keep essential facial features inside `x=25…75`, `y=25…58`.
- Keep hand-held items inside `x=14…86`, `y=42…91` unless an intentional
  oversized collectible has been approved.

## Equipment slots

The renderer equips exactly one slug per slot:

1. `background`
2. `bottom`
3. `top`
4. `hair`
5. `face`
6. `eyes`
7. `hat`
8. `left_hand`
9. `right_hand`

Slugs use lowercase snake case prefixed by their slot, for example
`hair_wavy_short`, `top_market_hoodie`, or `right_hand_price_scanner`.
Removal choices use `<slot>_none`.

## Color channels

Artwork may consume these exact six-digit hex channels:

- `body`
- `eyes`
- `hair`
- `facial_hair`
- `pants_primary`
- `shirt_primary`
- `shirt_secondary`
- `shoes`

Do not bake a selectable color into every path. Put recolorable paths in a
group marked `data-avatar-color="channel_name"`; highlights and shadows may use
fixed neutral overlays.

## Registration checklist

For every accepted part:

1. Add its metadata to `AVATAR_PART_MANIFEST` in
   `lib/avatarCustomization.ts`.
2. Add the same slug and slot to `COSMETIC_DEFINITIONS` in
   `convex/achievements.ts`, including its unlock method.
3. Add its SVG group to the matching renderer slot in
   `components/gamification/Avatar.tsx`.
4. Add a catalog preview and validate that no `<image>` or raster data appears.
5. Run the gamification vector tests at 44, 120, and 180 px.

User loadouts store only stable slugs and colors. Artwork can therefore be
refined later as long as its slug, slot, view box, and color-channel contract
stay unchanged.
