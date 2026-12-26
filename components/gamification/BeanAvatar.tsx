"use client";

import * as React from "react";

import { BARE_LOOK, BEAN_BACKGROUNDS, normalizeBeanLook, type BeanLook, type BeanSlot } from "@/lib/beanAvatar";
import { BeanBackdrop } from "./BeanBackdrop";
import { accessories } from "./bean/accessories";
import { definitions } from "./bean/definitions";
import { features } from "./bean/features";
import { garments } from "./bean/garments";
import { handPose } from "./bean/handPoses";
import { beanMaterials } from "./bean/materials";
import { walkTransforms } from "./bean/motion";
import { original } from "./bean/original";
import { BEAN_RIG, fitBean, FULL_VIEW, SCENE_TRANSFORM, type BeanFoot } from "./bean/rig";

export interface BeanAvatarProps {
  look?: BeanLook;
  background?: number;
  /** SVG viewBox, for close-ups of one part. */
  view?: string;
  size?: number | string;
  label?: string;
  className?: string;
  /** Paper texture. It is invisible at small sizes and is most of the markup. */
  grain?: boolean;
  /** Inspect the shape before highlights, texture and embroidery. */
  construction?: boolean;
  /** Optional phase for the in-place walk preview. */
  walkPhase?: number;
  /** Draw a single item on transparency, in its original rig coordinates. */
  isolated?: BeanSlot | "background";
}

/** The same composition is used for customer portraits, item previews and reference exports. */
export function BeanAvatar({
  look: savedLook = BARE_LOOK,
  background = 0,
  view = FULL_VIEW,
  size = "100%",
  label = "Bean avatar",
  className,
  grain = true,
  construction = false,
  walkPhase,
  isolated,
}: BeanAvatarProps) {
  const ns = "bean-" + React.useId().replace(/[^a-zA-Z0-9_-]/g, "") + "-";
  const look = normalizeBeanLook(savedLook);
  const art = beanMaterials(look, ns, grain && !construction, isolated, construction);
  const { c, paint, shade, wash } = art;
  const base = original(art);
  const head = features(art);
  const clothes = garments(art);
  const items = accessories(art);
  const fit = fitBean(look);
  const scene = BEAN_BACKGROUNDS[background] ?? "None";
  const show = (slot: BeanAvatarProps["isolated"]) => !isolated || isolated === slot;
  const rightHand = handPose("right", look.right);
  const leftHand = handPose("left", look.left);
  // An arm bends to carry whatever its side holds. Standalone pieces use the resting arms.
  const bentRight = !isolated && !!rightHand;
  const bentLeft = !isolated && !!leftHand;

  const { sleeves, pants } = clothes;
  const hair = (back: boolean) => head.hairstyle(look.hair, c("hair"), wash(c("hair")), back);
  const shirt = clothes.shirts;

  const motion = isolated ? undefined : walkTransforms(walkPhase);
  const onBody = (layer: string, children: React.ReactNode) => (
    <g data-bean-layer={layer} transform={motion?.body}>
      {children}
    </g>
  );

  // Preserve the original combined seam stroke in the static classic portrait.
  // In isolated exports and motion, the seam belongs to the individual boot.
  const splitBootSeams = !!motion || !!isolated;
  function footArtwork(side: BeanFoot) {
    if (show("shoes") && look.shoes === 1) return base.boot(side, splitBootSeams);
    if (show("shoes") && look.shoes > 1) return items.shoe(side);
    return show("body") && base.foot(side);
  }
  const feet = (front: boolean) =>
    (["far", "near"] as const).map((side) => (
      <g key={side} data-bean-foot={side} transform={motion?.[side]}>
        {front ? items.shoeFront?.(side) : footArtwork(side)}
      </g>
    ));

  // The back and front of a shoe must use the same mount even when a hem is
  // drawn between them. The background and its ground shadow sit outside the moving rig.
  const drawing = (
    <>
      {show("background") && scene !== "None" && (
        <g data-bean-layer="background">
          {scene === "Emerald gem" ? base.gem() : <BeanBackdrop background={scene} ns={ns} />}
        </g>
      )}
      {isolated !== "background" && (
        <g transform={!isolated && scene !== "None" ? SCENE_TRANSFORM : undefined}>
          {motion && scene === "None" && (
            <ellipse
              cx={BEAN_RIG.ground[0]}
              cy={BEAN_RIG.ground[1]}
              rx={64}
              ry={6}
              fill="#4c311b"
              opacity=".22"
              data-bean-layer="ground-shadow"
            />
          )}
          {show("hair") && onBody("rear-hair", hair(true))}
          {(show("body") || show("shoes")) && (
            <g data-bean-layer="feet">
              {feet(false)}
              {!splitBootSeams && look.shoes === 1 && base.bootSeams()}
            </g>
          )}
          {onBody(
            "behind-body",
            <>
              {show("hat") && base.hatBack()}
              {show("top") && clothes.back()}
              {bentRight && (
                <g data-bean-arm="far">{base.bentArm("right", "whole", clothes.bentSleeve("right", "whole"))}</g>
              )}
              {!bentRight && (show("body") || show("top")) && (
                <g data-bean-arm="far">
                  {show("body") && base.farArm()}
                  {show("top") && sleeves(false)}
                </g>
              )}
            </>,
          )}
          {onBody(
            "body-and-garments",
            <>
              {show("body") && (
                <g data-bean-layer="body">
                  {base.body()}
                  <g clipPath={paint("mask")}>{head.skinPattern(look.body)}</g>
                </g>
              )}
              {!isolated && !construction && base.hatShadow()}
              {!isolated && (look.hair > 0 || (look.hat > 1 && look.hat < 11)) && (
                <g clipPath={paint("mask")}>
                  {shade(116, 71, 78, 25, 0.91, 2)}
                  {shade(111, 70, 58, 15, 0.86, 2)}
                </g>
              )}
              {show("top") && !fit.topOverWaist && <g data-bean-layer="inner-top">{shirt()}</g>}
              {show("bottom") && !fit.belt && <g data-bean-layer="bottom">{pants()}</g>}
              {show("top") && fit.topOverWaist && <g data-bean-layer="outer-top">{shirt()}</g>}
              {show("bottom") && fit.belt && <g data-bean-layer="belt">{pants()}</g>}
            </>,
          )}
          {show("shoes") && items.shoeFront && <g data-bean-layer="shoe-uppers">{feet(true)}</g>}
          {onBody(
            "face-and-headwear",
            <>
              {show("hair") && hair(false)}
              {show("face") && head.details(look.face)}
              {show("eyes") && (look.eyes ? head.eyes(look.eyes) : base.eyes())}
              {show("beard") && head.facial(look.beard, c("beard"))}
              {show("mouth") && (look.mouth ? head.mouth(look.mouth) : base.mouth())}
              {show("hat") && (look.hat === 1 ? base.hatFront() : head.hats(look.hat, c("hat")))}
              {show("glasses") && (look.glasses === 1 ? base.glasses() : head.eyewear(look.glasses, c("glasses")))}
            </>,
          )}
          {onBody(
            "arm-and-held-items",
            <>
              {!isolated && (look.top > 0 || look.bottom > 0) && (
                <g clipPath={paint("mask")}>{shade(162, 156, 19, 38, 0.88, -8)}</g>
              )}
              {/* Each object goes down before the arm that carries it. */}
              {show("right") && rightHand && items.heldProp("right", rightHand)}
              {bentRight && (
                <g data-bean-arm="far-forearm">
                  {base.bentArm("right", "forearm", clothes.bentSleeve("right", "forearm"))}
                </g>
              )}
              {show("left") && leftHand && items.heldProp("left", leftHand)}
              {bentLeft && <g data-bean-arm="near">{base.bentArm("left", "whole", clothes.bentSleeve("left", "whole"))}</g>}
              {!bentLeft && (show("body") || show("top")) && (
                <g data-bean-arm="near">
                  {show("body") && base.nearArm(!isolated && !fit.outerwear && sleeves(true))}
                  {show("top") && (isolated || fit.outerwear) && sleeves(true)}
                </g>
              )}
              {show("left") && look.left === 1 && base.tote()}
            </>,
          )}
        </g>
      )}
    </>
  );

  // Paint helpers register gradients as the selected layers are drawn.
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={view}
      width={size}
      height={size}
      className={className}
      strokeLinejoin="round"
      strokeLinecap="round"
      role="img"
      aria-label={label}
    >
      {definitions(art)}
      {drawing}
    </svg>
  );
}
