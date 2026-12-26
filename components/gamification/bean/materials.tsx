import * as React from "react";
import { BEAN_SKINS, BEAN_SWATCHES, type BeanLook, type BeanDye, type BeanSlot } from "@/lib/beanAvatar";

const K = "#39251f",
  W = "#fff7df",
  G = "#ffcc5a",
  R = "#e6534d",
  L = "#5e9947",
  B = "#40789a",
  N = "none";
function tint(h: string, k: number) {
  const t = parseInt(h.slice(1), 16);
  return (
    "#" +
    [16, 8, 0]
      .map((n) => {
        const x = (t >> n) & 255;
        return Math.round(x + (k < 0 ? x : 255 - x) * k)
          .toString(16)
          .padStart(2, "0");
      })
      .join("")
  );
}
const opacityOf = (v: string) => (/^#[a-f0-9]{8}$/i.test(v) ? parseInt(v.slice(-2), 16) / 255 : undefined);
const pigment = (v: string) => (opacityOf(v) === undefined ? v : v.slice(0, 7));

/** One namespace and material registry per SVG, including standalone exports. */
export function beanMaterials(
  look: BeanLook,
  ns: string,
  textured: boolean,
  isolated?: BeanSlot | "background",
  construction = false,
) {
  const paint = (id: string) => "url(#" + ns + id + ")";

  const c = (key: BeanDye): string => BEAN_SWATCHES[look.dyes[key]].hex;
  const skin = BEAN_SKINS[look.body];
  // Each avatar has its own materials. Only gradients used by visible elements are kept.
  const shaders = new Map<string, React.ReactNode>();
  const wash = (v: string, mode = "satin") => {
    if (construction || !/^#[0-9a-f]{6}$/i.test(v)) return v;
    const key = mode + v.slice(1);
    if (!shaders.has(key)) {
      const colors =
        mode === "gold"
          ? ["#8f501e", "#ffe59b", "#fff5c0", "#cd933a", "#8f501c", "#ebba68"]
          : mode === "glass"
            ? ["#e1fff5", "#b2e1da", "#597c85", "#405065", "#f1efbe"]
            : mode === "cloth"
              ? [0.43, 0.14, -0.02, -0.25, -0.48, -0.61, -0.31].map((q) => tint(v, q))
              : mode === "band"
                ? [0.36, 0.05, -0.14, -0.44, -0.23].map((q) => tint(v, q))
                : mode === "silk"
                  ? [0.45, 0.18, -0.08, -0.35, -0.52, -0.25].map((q) => tint(v, q))
                  : [0.36, 0.09, -0.05, -0.28, -0.54, -0.31].map((q) => tint(v, q));
      const stops = colors.map((q, i) => (
        <stop
          key={i}
          offset={
            (mode === "cloth"
              ? [0, 0.27, 0.46, 0.66, 0.85, 0.96, 1]
              : mode === "satin" || mode === "silk"
                ? [0, 0.34, 0.56, 0.78, 0.955, 1]
                : colors.map((_, j) => j / (colors.length - 1)))[i]
          }
          stopColor={q}
        />
      ));
      shaders.set(
        key,
        mode === "gold" || mode === "glass" || mode === "band" ? (
          <linearGradient key={key} id={ns + key} x1=".1" x2=".64" y1="0" y2="1">
            {stops}
          </linearGradient>
        ) : (
          <radialGradient
            key={key}
            id={ns + key}
            cx=".42"
            cy={mode === "cloth" ? ".32" : ".39"}
            fx=".21"
            fy=".18"
            r={mode === "cloth" ? ".74" : ".7"}
          >
            {stops}
          </radialGradient>
        ),
      );
    }
    return paint(key);
  };
  const coat = (f: string) => (f === G ? wash(G, "gold") : f === K ? wash("#352115") : wash(f));
  const P = (d: string, f = K, s = N, w = 1.45) => (
    <path
      d={d}
      fill={coat(pigment(f))}
      fillOpacity={opacityOf(f)}
      stroke={pigment(s)}
      strokeOpacity={opacityOf(s)}
      strokeWidth={w}
    />
  );
  const line = (d: string, s = K, w = 1.5) => P(d, N, s, w);
  const E = (x: number, y: number, a: number, b: number, f = K, s = N, w = 1.3) => (
    <ellipse
      cx={x}
      cy={y}
      rx={a}
      ry={b}
      fill={coat(pigment(f))}
      fillOpacity={opacityOf(f)}
      stroke={pigment(s)}
      strokeOpacity={opacityOf(s)}
      strokeWidth={w}
    />
  );
  const box = (x: number, y: number, w: number, h: number, r: number, f: string, s = K, sw = 1.35) => (
    <rect
      x={x}
      y={y}
      width={w}
      height={h}
      rx={r}
      fill={coat(pigment(f))}
      fillOpacity={opacityOf(f)}
      stroke={pigment(s)}
      strokeOpacity={opacityOf(s)}
      strokeWidth={sw}
    />
  );
  const sepia = "#30190866",
    fog = "#fffbdf78";
  const shine = (d: string, w = 1.1) => (construction ? null : line(d, fog, w));
  const fold = (d: string, f = "#24150655") =>
    construction ? null : <path d={d} fill={pigment(f)} fillOpacity={opacityOf(f)} />;
  const sew = (d: string, color = "#ffe0a7", w = 0.63) =>
    construction ? null : (
      <path d={d} stroke={color} strokeOpacity=".73" strokeWidth={w} fill="none" strokeDasharray="1.35 1.88" />
    );
  const hem = (d: string, w = 2) => (
    <>
      {line(d, sepia, w)}
      <g transform="translate(0 -1)">{shine(d, w * 0.54)}</g>
    </>
  );
  const shade = (x: number, y: number, w: number, h: number, o = 0.7, r = 0) =>
    construction ? null : (
      <ellipse
        transform={"translate(" + x + " " + y + ") rotate(" + r + ") scale(" + w + " " + h + ")"}
        rx="1"
        ry="1"
        fill={paint("soft")}
        opacity={o}
      />
    );
  const grain = (d: string) => (textured ? <path d={d} fill={paint("grain")} opacity=".92" /> : null);
  const textile = (d: string, h: string, stroke = K, w = 1.45) => (
    <>
      {P(d, wash(h, "cloth"), stroke, w)}
      {grain(d)}
    </>
  );
  const stud = (x: number, y: number, r = 2.4) =>
    construction ? (
      E(x, y, r, r * 1.08, G, "#65411c", 0.85)
    ) : (
      <>
        {shade(x + 0.4, y + 1, r * 1.65, r * 1.7)}
        {E(x, y, r, r * 1.08, G, "#65411c", 0.85)}
        {E(x - 0.3 * r, y - 0.38 * r, 0.33 * r, 0.21 * r, "#fffbd8")}
        {E(x + 0.13 * r, y + 0.12 * r, 0.26 * r, 0.25 * r, "#976931")}
      </>
    );
  const sprig = (
    <>
      {P("M-1 4Q-11 1 -8 -10Q1 -9 1 1Q4 -7 13 -8Q13 3 1 5L-3 8Z", "#7da448", "#36431c", 1.15)}
      {line("M-6 -6L0 4L10 -5", "#3e5525", 0.9)}
      {shine("M-7 -8Q-4 -7 -2 -4M4 -2L10 -6", 0.85)}
    </>
  );
  const emblem = (x: number, y: number, z = 1) =>
    construction
      ? null
      : at(
          x,
          y,
          <>
            {E(0, 0, 10, 10, "#ffe9ab", "#65411c", 1)}
            {E(0, 0, 8.5, 8.5, N, "#967138", 0.68)}
            {at(-1, 1, sprig, 0, 0.62)}
          </>,
          0,
          z,
        );
  const pinstripe = (d: string, w = 2) => (
    <>
      {line(d, "#3c291969", w + 1)}
      {line(d, wash(G, "gold"), w)}
      {shine(d, 0.45)}
    </>
  );
  const paintStroke = (d: string, v: string, w: number) => (
    <>
      {line(d, tint(v, -0.63), w + 2)}
      {line(d, wash(v, "band"), w)}
      <g transform="translate(-.8 -.8)">{line(d, "#fff7c658", 0.85)}</g>
    </>
  );

  const at = (x: number, y: number, art: React.ReactNode, r = 0, z = 1) => (
    <g transform={"translate(" + x + " " + y + ") rotate(" + r + ") scale(" + z + ")"}>{art}</g>
  );
  const rep = (n: number, fn: (i: number) => React.ReactNode) =>
    Array.from({ length: n }, (_, i) => <g key={i}>{fn(i)}</g>);
  const heart = "M0 9C-18 -3 -6 -13 0 -6C6 -13 18 -3 0 9Z",
    star = "M0 -10L3 -3L10 -3L5 2L7 9L0 5L-7 9L-5 2L-10 -3L-3 -3Z";
  const leaf = (
    <>
      {P("M0 3Q-5 -10 14 -11Q14 2 0 3", L, K, 1.2)}
      {line("M0 3L9 -6", "#244128", 1)}
      {shine("M0 -2Q2 -8 11 -10", 0.92)}
    </>
  );
  const flower = (
    <>
      {rep(8, (i) => at(0, 0, E(0, -8, 4, 7, G, "#8f491a", 0.85), i * 45))}
      {E(0, 0, 6, 6, "#904920", K)}
      {rep(6, (i) => at(0, 0, E(3, 0, 0.69, 0.72, G), i * 60))}
    </>
  );

  return {
    look,
    ns,
    textured,
    isolated,
    paint,
    c,
    skin,
    shaders,
    K,
    W,
    G,
    R,
    L,
    B,
    N,
    tint,
    opacityOf,
    pigment,
    wash,
    coat,
    P,
    line,
    E,
    box,
    sepia,
    fog,
    shine,
    fold,
    sew,
    hem,
    shade,
    grain,
    textile,
    stud,
    sprig,
    emblem,
    pinstripe,
    paintStroke,
    at,
    rep,
    heart,
    star,
    leaf,
    flower,
  };
}
export type BeanArt = ReturnType<typeof beanMaterials>;
