"use client";

import * as React from "react";

import { BeanAvatar } from "@/components/gamification/BeanAvatar";
import {
  BARE_LOOK,
  BEAN_CLASSICS,
  BEAN_DYE_SLOTS,
  BEAN_OUTFITS,
  BEAN_PARTS,
  BEAN_SLOT_LABELS,
  BEAN_SLOTS,
  BEAN_SWATCHES,
  hasFixedColor,
  makeLook,
  sameLook,
  type BeanAvatarData,
  type BeanDye,
  type BeanLook,
  type BeanSlot,
} from "@/lib/beanAvatar";

const TABS = { outfits: "Outfits", ...BEAN_SLOT_LABELS, classic: "Original 80" };
type Tab = keyof typeof TABS;

/** Close-up viewBox for each category, used by the tiles and by Zoom. */
const CROPS: Partial<Record<Tab, string>> = {
  face: "49 55 134 100",
  eyes: "55 62 106 77",
  beard: "54 75 112 83",
  mouth: "61 80 90 65",
  glasses: "56 63 115 80",
  hair: "22 6 194 140",
  shoes: "48 178 141 59",
  hat: "14 0 204 111",
  top: "36 100 164 116",
  bottom: "38 142 160 86",
  right: "0 28 121 174",
  left: "86 103 142 122",
};
const FULL_VIEW = "0 0 236 236";
const CLASSICS_PER_PAGE = 12;
const SAVE_DELAY_MS = 500;

const ICONS = {
  undo: "M8 4L3 9L8 14M3 9H14A6 6 0 0 1 14 21H9",
  redo: "M16 4L21 9L16 14M21 9H10A6 6 0 0 0 10 21H15",
  mix: "M3 6H6Q10 6 13 14T19 18H21M18 15L21 18L18 21M3 18H6Q8 18 10 14M14 9Q16 6 19 6H21M18 3L21 6L18 9",
  zoom: "M17 10A7 7 0 1 1 3 10A7 7 0 1 1 17 10M15 15L21 21M7 10H13M10 7V13",
  reset: "M4 5V11H10M4 11A8 8 0 1 1 6 17",
  check: "M5 12L10 17L20 6",
};

function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2">
      <path d={ICONS[name]} />
    </svg>
  );
}

/** Tiles only redraw when what they show changes, since each one is a full avatar. */
const Tile = React.memo(
  function Tile({ look, view }: { look: BeanLook; view?: string }) {
    return <BeanAvatar look={look} view={view} label="" grain={false} />;
  },
  (a, b) => a.view === b.view && sameLook(a.look, b.look),
);

/** The framed avatar is drawn at 88% scale, so a close-up has to follow it. */
function framedView(view: string) {
  const offset = [13.9, 7, 0, 0];
  return view.split(" ").map((value, i) => Number(value) * 0.88 + offset[i]).join(" ");
}

function shuffledLook() {
  const random = (max: number) => Math.floor(Math.random() * max);
  const look = makeLook({});
  for (const slot of BEAN_SLOTS) {
    const oftenEmpty = ["face", "beard", "glasses", "right", "left", "hat"].includes(slot);
    look[slot] = Math.random() < (oftenEmpty ? 0.54 : 0.14) ? 0 : 1 + random(BEAN_PARTS[slot].length - 1);
  }
  for (const slot of BEAN_DYE_SLOTS) look.dyes[slot] = random(BEAN_SWATCHES.length);
  look.dyes.beard = look.dyes.hair;
  return look;
}

async function toPng(svg: Blob) {
  const url = URL.createObjectURL(svg);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 2048;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas unavailable");
    context.drawImage(image, 0, 0, 2048, 2048);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("PNG unavailable"))), "image/png");
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

function download(blob: Blob, name: string) {
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export interface AvatarStudioProps {
  /** The saved avatar to start from. */
  avatar: BeanAvatarData;
  /** Called shortly after each change, and on close if a change is waiting. */
  onSave: (avatar: BeanAvatarData) => Promise<unknown>;
  onClose: () => void;
}

/** Full-screen avatar editor. Changes save on their own. */
export default function AvatarStudio({ avatar, onSave, onClose }: AvatarStudioProps) {
  const [look, setLook] = React.useState(avatar.look);
  const [frame, setFrame] = React.useState(avatar.frame);
  const [past, setPast] = React.useState<BeanLook[]>([]);
  const [next, setNext] = React.useState<BeanLook[]>([]);
  const [tab, setTab] = React.useState<Tab>("outfits");
  const [page, setPage] = React.useState(0);
  const [zoom, setZoom] = React.useState(false);
  const [message, setMessage] = React.useState("");

  const dialog = React.useRef<HTMLDialogElement>(null);
  const preview = React.useRef<HTMLDivElement>(null);
  const list = React.useRef<HTMLDivElement>(null);
  const nav = React.useRef<HTMLDivElement>(null);

  const saver = React.useRef(onSave);
  const waiting = React.useRef<BeanAvatarData | null>(null);
  const timer = React.useRef<number | undefined>(undefined);

  React.useEffect(() => {
    saver.current = onSave;
  }, [onSave]);

  const flush = React.useCallback(() => {
    window.clearTimeout(timer.current);
    const change = waiting.current;
    if (!change) return;
    waiting.current = null;
    saver.current(change).catch(() => setMessage("Couldn’t save. Change something to try again."));
  }, []);

  React.useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => {
      element?.close();
      flush();
    };
  }, [flush]);

  function queueSave(change: BeanAvatarData) {
    waiting.current = change;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, SAVE_DELAY_MS);
  }

  function change(to: BeanLook, back = [...past, look].slice(-60), forward: BeanLook[] = []) {
    setPast(back);
    setNext(forward);
    setLook(to);
    setMessage("");
    queueSave({ look: to, frame });
  }

  function toggleFrame() {
    setFrame(!frame);
    queueSave({ look, frame: !frame });
  }

  function openTab(to: Tab) {
    setTab(to);
    setPage(0);
    if (list.current) list.current.scrollTop = 0;
    const strip = nav.current;
    const button = strip?.querySelector<HTMLButtonElement>(`[data-key="${to}"]`);
    if (strip && button) {
      strip.scrollTo({ left: button.offsetLeft - strip.clientWidth / 2 + button.clientWidth / 2, behavior: "smooth" });
    }
  }

  async function exportImage(format: "svg" | "png") {
    const art = preview.current?.querySelector("svg")?.cloneNode(true) as SVGElement | undefined;
    if (!art) return;
    art.setAttribute("viewBox", FULL_VIEW);
    art.setAttribute("width", "1416");
    art.setAttribute("height", "1416");
    const svg = new Blob([new XMLSerializer().serializeToString(art)], { type: "image/svg+xml;charset=utf-8" });
    try {
      download(format === "svg" ? svg : await toPng(svg), `OpenAisle-Bean.${format}`);
      setMessage("");
    } catch {
      setMessage("Couldn’t make the image. Try another browser.");
    }
  }

  const slot: BeanSlot | null = tab === "outfits" || tab === "classic" ? null : tab;
  const dye = slot && (BEAN_DYE_SLOTS as BeanSlot[]).includes(slot) ? (slot as BeanDye) : null;

  const options: readonly (readonly [string, BeanLook])[] =
    tab === "outfits"
      ? BEAN_OUTFITS
      : tab === "classic"
        ? BEAN_CLASSICS.slice(page * CLASSICS_PER_PAGE, (page + 1) * CLASSICS_PER_PAGE).map(
            (classic, i) => [`Look ${String(page * CLASSICS_PER_PAGE + i + 1).padStart(2, "0")}`, classic] as const,
          )
        : BEAN_PARTS[tab].map((name, i) => [name, { ...BARE_LOOK, [tab]: i, dyes: look.dyes }] as const);

  const outfitName = BEAN_OUTFITS.find(([, outfit]) => sameLook(outfit, look))?.[0] ?? "Custom look";
  const closeUp = CROPS[tab] ?? "39 19 158 153";

  const tool = (icon: keyof typeof ICONS, label: string, onClick: () => void, disabled = false) => (
    <button type="button" title={label} aria-label={label} onClick={onClick} disabled={disabled}>
      <Icon name={icon} />
    </button>
  );

  return (
    <dialog
      ref={dialog}
      className="oa-dialog"
      aria-label="Avatar studio"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <style>{STYLES}</style>
      <div className="oa">
        <header>
          <strong>Avatar studio</strong>
          <button type="button" aria-label="Download as SVG" onClick={() => void exportImage("svg")}>SVG</button>
          <button type="button" aria-label="Download as PNG" onClick={() => void exportImage("png")}>PNG</button>
          <button type="button" className="solid" onClick={onClose}>Done</button>
        </header>

        <div className="oa-layout">
          <section className="oa-stage" aria-label="Preview">
            <div className="oa-bar">
              {tool("undo", "Undo", () => change(past[past.length - 1], past.slice(0, -1), [look, ...next]), !past.length)}
              {tool("redo", "Redo", () => change(next[0], [...past, look], next.slice(1)), !next.length)}
              {tool("reset", "Reset to base", () => change(BARE_LOOK))}
            </div>
            <div className="oa-figure" ref={preview}>
              <BeanAvatar
                look={look}
                badge={frame}
                view={!zoom ? FULL_VIEW : frame ? framedView(closeUp) : closeUp}
                label="Your avatar"
              />
            </div>
            <div className="oa-bar">
              {tool("mix", "Shuffle", () => change(shuffledLook()))}
              {tool("zoom", zoom ? "Full avatar" : "Zoom in", () => setZoom(!zoom))}
            </div>
            <div className={message ? "oa-caption oa-alert" : "oa-caption"} aria-live="polite">{message || outfitName}</div>
            <button type="button" className="oa-gem" aria-pressed={frame} title={frame ? "Remove emerald frame" : "Add emerald frame"} aria-label="Emerald frame" onClick={toggleFrame}>
              <svg width="22" height="24" viewBox="0 0 24 26" aria-hidden="true">
                <path d="M12 2L22 7V19L12 24L2 19V7Z M12 5L19 9V17L12 21L5 17V9Z" fill="none" stroke="currentColor" strokeWidth="1.55" />
                <path d="M12 7Q12 13 17 13Q12 13 12 19Q12 13 7 13Q12 13 12 7" fill="currentColor" />
              </svg>
              <span>Emerald frame</span>
            </button>
          </section>

          <div className="oa-catalog">
            <div className="oa-tools">
              <div className="oa-nav" ref={nav}>
                {(Object.keys(TABS) as Tab[]).map((key) => (
                  <button type="button" data-key={key} key={key} onClick={() => openTab(key)} aria-pressed={tab === key}>
                    {TABS[key]}
                  </button>
                ))}
              </div>
              <label className="oa-all" title="All categories">
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="M2 2h6v6H2zM12 2h6v6h-6zM2 12h6v6H2zM12 12h6v6h-6z" strokeLinejoin="round" />
                </svg>
                <select aria-label="All categories" value={tab} onChange={(event) => openTab(event.target.value as Tab)}>
                  {Object.entries(TABS).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
                </select>
              </label>
            </div>

            {dye && (
              <div className="oa-swatches">
                {hasFixedColor(dye, look[dye]) ? (
                  <span className="oa-note">Original colors. Choose a different style to recolor it.</span>
                ) : (
                  BEAN_SWATCHES.map(({ name, hex }, i) => (
                    <button type="button" key={hex} aria-label={name} title={name} aria-pressed={look.dyes[dye] === i} onClick={() => change({ ...look, dyes: { ...look.dyes, [dye]: i } })}>
                      <i style={{ backgroundColor: hex }} />
                    </button>
                  ))
                )}
              </div>
            )}

            {tab === "classic" && (
              <div className="oa-pages">
                {Array.from({ length: Math.ceil(BEAN_CLASSICS.length / CLASSICS_PER_PAGE) }, (_, i) => (
                  <button
                    type="button"
                    key={i}
                    aria-label={`Page ${i + 1}`}
                    aria-pressed={i === page}
                    onClick={() => {
                      setPage(i);
                      if (list.current) list.current.scrollTop = 0;
                    }}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
            )}

            <div className="oa-list" ref={list}>
              {options.map(([title, option], i) => {
                const selected = slot ? look[slot] === i : sameLook(look, option);
                return (
                  <button
                    type="button"
                    key={tab + title}
                    title={title}
                    aria-label={title}
                    aria-pressed={selected}
                    onClick={() => change(slot ? { ...look, [slot]: selected ? 0 : i } : option)}
                  >
                    <span className="oa-pic" aria-hidden="true"><Tile look={option} view={CROPS[tab]} /></span>
                    <span>{title}</span>
                    {selected && <i><Icon name="check" /></i>}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </dialog>
  );
}

const STYLES = `
.oa-dialog{position:fixed;inset:0;width:100%;max-width:none;height:100dvh;max-height:none;margin:0;padding:0;border:0;background:#101a19;overflow:hidden}
.oa{--lime:#bded9b;--muted:#a8bbb4;background:#101a19;color:#f4f8f0;font:16px/1.3 system-ui,sans-serif;max-width:1220px;margin:auto;height:100dvh;display:flex;flex-direction:column;overflow:hidden;color-scheme:dark}
.oa *{box-sizing:border-box}.oa button,.oa select{font:inherit;cursor:pointer;color:inherit;touch-action:manipulation}
.oa button{border:0;background:transparent;font-weight:600;font-size:14px;display:inline-flex;align-items:center;justify-content:center;padding:0;min-height:42px}
.oa button:focus-visible,.oa label:focus-within{outline:2px solid #ffbd64;outline-offset:-3px}
.oa header,.oa header strong,.oa-tools,.oa-swatches,.oa-pages{display:flex;align-items:center}
.oa header{height:calc(78px + env(safe-area-inset-top));flex:none;padding:env(safe-area-inset-top) 22px 0;gap:12px;border-bottom:1px solid #ffffff17}
.oa header strong{letter-spacing:-.9px;font-size:23px;gap:6px}
.oa header span{border-left:1px solid #46625b;padding-left:16px;margin-left:8px;color:var(--muted)}
.oa header button{border-radius:25px;padding:0 18px;border:1px solid #4b5b52}
.oa header button:first-of-type{margin-left:auto}
.oa .solid{background:var(--lime);color:#14281a;border:none}
.oa-layout{display:grid;grid-template-columns:43% 57%;flex:1;min-height:0}
.oa-stage{position:relative;isolation:isolate;display:flex;align-items:center;justify-content:center;background:radial-gradient(ellipse at 50% 46%,#41675b,#233f38 57%,#182d29);min-height:0;overflow:hidden}
.oa-stage:before{content:"";position:absolute;width:84%;aspect-ratio:1;border:1px solid #d6edbf24;box-shadow:0 0 0 32px #e2fff805,0 0 0 75px #e2fff803;border-radius:50%;z-index:-1}
.oa-stage:after{content:"";position:absolute;top:calc(50% + min(17vw,26vh,208px));height:5%;width:54%;background:radial-gradient(ellipse,#071c16a8,transparent 70%);z-index:-1}
.oa-bar{position:absolute;top:22px;left:18px;display:flex;gap:7px;z-index:1}
.oa-bar:nth-of-type(3){left:auto;right:18px}
.oa-bar button,.oa-all{width:42px;height:42px;border-radius:50%;background:#ffffff16;display:grid;place-items:center}
.oa-bar button:disabled{opacity:.35;cursor:default}
.oa-figure{width:min(98%,62dvh);aspect-ratio:1}
.oa-figure svg,.oa-pic svg{display:block;width:100%;height:100%}
.oa button.oa-gem{position:absolute;bottom:3.5%;border-radius:45px;padding:0 16px;gap:7px;background:#112a24aa;border:1px solid #ffffff40;font-size:13px}
.oa button.oa-gem[aria-pressed=true]{color:#cff4b1;background:#142c25;border-color:#91c498}
.oa-caption{position:absolute;top:calc(3% + 10px);color:#f1f9ed;font-size:16px;font-weight:600;text-align:center}
.oa-catalog{display:flex;flex-direction:column;min-height:0;min-width:0;padding:6px 20px 0}
.oa-tools{flex:none;border-bottom:1px solid #ffffff1c;gap:10px}
.oa-nav,.oa-swatches{position:relative;display:flex;overflow:auto;scrollbar-width:none;gap:23px;flex:1}
.oa-nav::-webkit-scrollbar,.oa-swatches::-webkit-scrollbar{display:none}
.oa-nav button{flex:none;font-size:16px;min-height:60px;position:relative;color:var(--muted)}
.oa-nav button[aria-pressed=true]{color:var(--lime)}
.oa-nav button[aria-pressed=true]:after{content:"";height:3px;border-radius:4px;position:absolute;bottom:0;left:0;right:0;background:currentColor}
.oa-all{position:relative;flex:none}
.oa-all select{position:absolute;inset:0;width:100%;opacity:0}
.oa-swatches,.oa-pages{flex:none;gap:4px;padding:8px 0}
.oa-swatches button,.oa-pages button{width:40px;flex:none}
.oa-swatches i{width:31px;height:31px;border:2px solid #101a19;border-radius:50%;outline:1px solid #ffffff25}
.oa-swatches [aria-pressed=true] i{outline:2px solid var(--lime)}
.oa-note{min-height:42px;display:flex;align-items:center;font-size:13px;color:var(--muted)}
.oa-pages button[aria-pressed=true]{background:var(--lime);color:#15261e;border-radius:25px}
.oa-list{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));align-content:start;gap:12px;overflow:auto;scrollbar-width:thin;scrollbar-color:#6b8b78 transparent;min-height:0;padding:15px 0 max(20px,env(safe-area-inset-bottom))}
.oa-list button{display:flex;flex-direction:column;background:#202e2c;border-radius:18px;position:relative;padding:4px 0 11px;gap:5px;box-shadow:inset 0 0 0 1px #ffffff06}
.oa-list button[aria-pressed=true]{background:#2c4235;box-shadow:inset 0 0 0 2px var(--lime);color:var(--lime)}
.oa-list i{position:absolute;top:6px;right:6px;background:var(--lime);color:#192e21;border-radius:50%;display:grid;place-items:center;width:20px;height:20px}
.oa-list i svg{width:15px}
.oa-pic{display:block;width:94%;aspect-ratio:1;overflow:hidden}
@media(hover:hover){.oa button:hover:not(:disabled){background-color:#42634d;color:white}}
@media(max-width:1050px), (max-height:650px){.oa-caption{display:none}}
@media(max-width:1050px){.oa-list{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:760px){
.oa header{padding:env(safe-area-inset-top) 13px 0;gap:6px;height:calc(60px + env(safe-area-inset-top))}.oa header strong{font-size:19px}.oa header span{display:none}.oa header button{min-height:37px;padding:0 13px}
.oa-layout{display:flex;flex-direction:column}.oa-stage{height:34dvh;flex:none}.oa-stage:before{width:32dvh}.oa button.oa-gem{right:10px;bottom:calc(50% - 70px);width:42px;padding:0}.oa-gem span{display:none}.oa-bar:nth-of-type(3){margin-top:-24.5px}.oa-stage:after{top:89%;width:42%}
.oa-figure{height:100%;width:auto;max-width:80%}.oa-bar,.oa-bar:nth-of-type(3){top:50%;transform:translateY(-50%);flex-direction:column;left:10px}.oa-bar:nth-of-type(3){left:auto;right:10px}.oa-caption{display:none}
.oa-catalog{padding:0 12px;flex:1}.oa-nav{gap:19px}.oa-nav button{min-height:50px;font-size:15px}
.oa-list{gap:9px;padding-top:9px}.oa-list button{border-radius:14px;font-size:14px;padding-bottom:8px;gap:1px}
.oa-swatches,.oa-pages{padding:3px 0}.oa-swatches button{width:39px}
.oa-all{width:38px;height:38px}
}
@media(max-height:540px){.oa{height:auto;overflow:auto}.oa-layout{min-height:620px}.oa-stage{min-height:188px}.oa-list{max-height:440px}.oa-figure{min-width:190px}}
.oa .oa-alert{display:block;z-index:2;padding:6px 14px;border-radius:20px;background:#7a2d22;font-size:14px}
`;
