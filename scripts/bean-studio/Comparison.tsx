import { memo, useState } from "react";
import { Check, ZoomIn } from "lucide-react";

import { BeanAvatar } from "@/components/gamification/BeanAvatar";
import { beanCrop, FULL_VIEW, viewOnBackground } from "@/components/gamification/bean/rig";
import {
  BEAN_BACKGROUNDS,
  BEAN_DYE_SLOTS,
  BEAN_OUTFITS,
  BEAN_SLOTS,
  BEAN_SLOT_LABELS,
  BEAN_SWATCHES,
  beanChoices,
  hasFixedColor,
  type BeanAvatarData,
  type BeanDye,
  type BeanSlot,
} from "@/lib/beanAvatar";
import type { BeanAsset } from "@/lib/beanReferences";
import { RigOverlay } from "./RigOverlay";
import { WalkPreview } from "./WalkPreview";

function pairWith(asset: BeanAsset, context: string): BeanAvatarData {
  if (context === "equipped" || context === "stress") return asset[context];
  const index = Number(context);
  if (asset.slot === "outfit") return { ...asset.solo, background: index };
  const look = BEAN_OUTFITS[index][1];
  if (asset.slot === "background") return { look, background: asset.choice };
  return { look: { ...look, [asset.slot]: asset.choice }, background: 0 };
}

// Keep the reviewed item pinned while trying arbitrary layers around it.
function MixControls({
  pinned,
  data,
  change,
  reset,
  edited,
}: {
  pinned: BeanAsset["slot"];
  data: BeanAvatarData;
  change: (data: BeanAvatarData) => void;
  reset: () => void;
  edited: boolean;
}) {
  const slots = BEAN_SLOTS.filter((slot) => slot !== pinned);
  const [slot, setSlot] = useState<BeanSlot | "background">(slots[0]);
  const { look, background } = data;
  const choices = slot === "background"
    ? BEAN_BACKGROUNDS.map((name, choice) => ({ name, choice }))
    : beanChoices(slot);
  const choice = slot === "background" ? background : look[slot];
  const dye = BEAN_DYE_SLOTS.find((key) => key === slot && choice && !hasFixedColor(key, choice));

  function choose(value: number) {
    if (slot === "background") change({ look, background: value });
    else change({ background, look: { ...look, [slot]: value } });
  }

  return (
    <div className="mix" role="group" aria-label="Mix and match">
      <select aria-label="Paired category" value={slot} onChange={(e) => setSlot(e.target.value as typeof slot)}>
        {slots.map((key) => (
          <option key={key} value={key}>
            {BEAN_SLOT_LABELS[key]}
          </option>
        ))}
        {pinned !== "background" && <option value="background">Background</option>}
      </select>
      <select aria-label="Paired item" value={choice} onChange={(e) => choose(Number(e.target.value))}>
        {choices.map(({ name, choice }) => (
          <option key={choice} value={choice}>
            {name}
          </option>
        ))}
      </select>
      {dye && (
        <select
          aria-label="Paired dye"
          value={look.dyes[dye]}
          onChange={(e) =>
            change({
              background,
              look: { ...look, dyes: { ...look.dyes, [dye]: Number(e.target.value) } },
            })
          }
        >
          {BEAN_SWATCHES.map(({ name }, i) => (
            <option key={name} value={i}>
              {name}
            </option>
          ))}
        </select>
      )}
      <button type="button" disabled={!edited} onClick={reset}>
        Reset mix
      </button>
    </div>
  );
}

function Preview({
  data,
  isolated,
  view,
  label,
  construction,
  rig = false,
  walk = false,
}: {
  data: BeanAvatarData;
  isolated?: Exclude<BeanAsset["slot"], "outfit">;
  view: string;
  label: string;
  construction: boolean;
  rig?: boolean;
  walk?: boolean;
}) {
  const crop = data.background && view !== FULL_VIEW ? viewOnBackground(view) : view;
  return (
    <>
      {walk ? (
        <WalkPreview {...data} view={FULL_VIEW} label={label} construction={construction} />
      ) : (
        <div className="drawing">
          <BeanAvatar {...data} isolated={isolated} view={crop} label={label} construction={construction} />
          {rig && <RigOverlay view={crop} scene={data.background > 0 && !isolated} />}
        </div>
      )}
      <div className="samples">
        {[32, 56].map((size) => (
          <div key={size}>
            <BeanAvatar
              {...data}
              isolated={isolated}
              size={size}
              grain={false}
              construction={construction}
              label={`${label}, ${size} pixels`}
            />
            <span>{size} px</span>
          </div>
        ))}
      </div>
    </>
  );
}

// Keep the live vectors mounted when the reviewer types notes.
export const Comparison = memo(function Comparison({ asset }: { asset: BeanAsset }) {
  const { slot, choice } = asset;
  const crop = slot !== "background" && slot !== "outfit" && beanCrop(slot, choice);
  const dye = BEAN_DYE_SLOTS.find((key) => key === slot && choice !== 0 && !hasFixedColor(key, choice));
  const [swatch, setSwatch] = useState(dye ? asset.solo.look.dyes[dye] : 0);
  const [context, setContext] = useState("equipped");
  const [mixing, setMixing] = useState(false);
  const [custom, setCustom] = useState<BeanAvatarData | null>(null);
  const paired = custom ?? pairWith(asset, context);
  const [isolate, setIsolate] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [appearance, setAppearance] = useState<"color" | "silhouette" | "construction">("color");
  const [inspection, setInspection] = useState<"art" | "rig" | "walk">("art");
  const silhouette = appearance === "silhouette";
  const construction = appearance === "construction";
  const lookOptions = slot === "outfit" ? BEAN_BACKGROUNDS : BEAN_OUTFITS.map(([name]) => name);
  const view = zoom && crop ? crop : FULL_VIEW;

  function style({ look, background }: BeanAvatarData, key?: BeanDye) {
    return {
      look: key ? { ...look, dyes: { ...look.dyes, [key]: swatch } } : look,
      background: silhouette && slot !== "background" ? 0 : background,
    };
  }

  return (
    <>
      <div className="tools">
        {slot !== "outfit" && (
          <button type="button" aria-pressed={isolate} onClick={() => setIsolate(!isolate)}>
            Isolate item
          </button>
        )}
        {crop && (
          <button type="button" aria-pressed={zoom} onClick={() => setZoom(!zoom)}>
            <ZoomIn />
            Detail
          </button>
        )}
        <button
          type="button"
          aria-pressed={silhouette}
          onClick={() => setAppearance(silhouette ? "color" : "silhouette")}
        >
          Silhouette
        </button>
        <button
          type="button"
          aria-pressed={construction}
          onClick={() => setAppearance(construction ? "color" : "construction")}
        >
          Construction
        </button>
        <button
          type="button"
          aria-pressed={inspection === "rig"}
          onClick={() => setInspection(inspection === "rig" ? "art" : "rig")}
        >
          Rig
        </button>
        <button
          type="button"
          aria-pressed={inspection === "walk"}
          onClick={() => setInspection(inspection === "walk" ? "art" : "walk")}
        >
          Walk
        </button>
        {slot !== "outfit" && (
          <button type="button" aria-expanded={mixing} onClick={() => setMixing(!mixing)}>
            Mix &amp; match
          </button>
        )}
      </div>
      {mixing && (
        <MixControls
          pinned={slot}
          data={paired}
          change={setCustom}
          reset={() => setCustom(null)}
          edited={!!custom}
        />
      )}
      <div className={`stages ${appearance}`}>
        <figure>
          <figcaption>{isolate ? "Isolated artwork" : "Solo"}</figcaption>
          <Preview
            data={style(asset.solo, dye)}
            view={view}
            isolated={isolate && slot !== "outfit" ? slot : undefined}
            label={`${asset.name}, ${isolate ? "isolated" : "solo"}`}
            construction={construction}
            rig={inspection === "rig" && !isolate}
          />
        </figure>
        <figure>
          <figcaption>
            <select
              aria-label="Equipped preview"
              value={custom ? "custom" : context}
              onChange={(e) => {
                setCustom(null);
                setContext(e.target.value);
              }}
            >
              {custom && (
                <option disabled value="custom">
                  Custom mix
                </option>
              )}
              <option value="equipped">Equipped</option>
              <option value="stress">Stress test</option>
              <optgroup label={slot === "outfit" ? "Background" : "Pair with outfit"}>
                {lookOptions.map((name, i) => (
                  <option key={i} value={i}>
                    {name}
                  </option>
                ))}
              </optgroup>
            </select>
          </figcaption>
          <Preview
            data={style(paired, dye)}
            view={view}
            label={`${asset.name}, equipped`}
            construction={construction}
            rig={inspection === "rig"}
            walk={inspection === "walk"}
          />
        </figure>
      </div>
      <div className="colors">
        {dye ? (
          <>
            <span>
              Dye <strong>{BEAN_SWATCHES[swatch].name}</strong>
            </span>
            <div role="group" aria-label="Dye">
              {BEAN_SWATCHES.map(({ name, hex }, i) => (
                <button
                  type="button"
                  aria-label={name}
                  title={name}
                  key={name}
                  aria-pressed={swatch === i}
                  onClick={() => setSwatch(i)}
                >
                  <span style={{ backgroundColor: hex }}>{i === swatch && <Check />}</span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <span>Original colors</span>
        )}
      </div>
    </>
  );
});
