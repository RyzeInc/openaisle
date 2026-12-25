# OpenAisle avatar asset contract

| What | Where |
| --- | --- |
| Item names, swatches, outfits, saved format | `lib/beanAvatar.ts` |
| Artwork and layer order | `components/gamification/BeanAvatar.tsx` |
| Avatar at any size in the app | `components/gamification/Avatar.tsx` |
| Editor | `components/profile/AvatarStudio.tsx` |
| Saving and loading | `convex/avatarCustomization.ts`, `convex/lib/avatars.ts` |

## Saved looks

A look stores each choice as its position in the `BEAN_PARTS` lists, and each
color as its position in `BEAN_SWATCHES`. **Only ever add to the end of those
lists.** Reordering or removing an entry changes avatars people already saved.

## Adding an item

1. Add its name to the end of its category in `BEAN_PARTS`.
2. Draw it in `BeanAvatar.tsx` under the matching category function, at the same
   index. Use true SVG paths on the 236 × 236 artboard, with no embedded images,
   fonts or remote URLs.
3. For recolorable items, use the color passed in and `tint()` for its shades.
4. For hats, add a matching brim line in `hairstyle()` so hair tucks under it.
5. Run `npx jest gamificationArt`. It checks that every item draws something and
   that gradients and clips resolve.

The public site's example shoppers are exported from this art. Rerun
`scripts/render-scouts.tsx` after changing it.

## The retired format

Avatars saved before Bean (`schemaVersion: 1`) convert to the closest look when
read. `npx convex run avatarCustomization:migrateLegacy` rewrites them. After it
has run on every deployment, version 1 can be removed from `convex/schema.ts`
along with `fromLegacyAvatar`. The `avatarCosmetics` and `userCosmetics` tables
are unused and kept only so existing rows still validate.
