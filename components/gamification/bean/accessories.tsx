import type { ReactNode } from "react";
import type { handPose } from "./handPoses";
import type { BeanArt } from "./materials";
import { fitBean, footAnchor, type BeanFoot } from "./rig";

/** Footwear and handhelds, in the same order as the saved catalog. */
export function accessories(art: BeanArt) {
  // Each new profile has its own ankle height. A long hem falls over
  // the whole shoe, while pants tuck behind the visible upper.
  const opening = art.look.shoes === 3 ? -16 : art.look.shoes === 11 ? -13 : art.look.shoes === 2 ? -8 : null;
  const underHem = fitBean(art.look).skirt && !art.isolated;
  const {
    look,
    skin,
    textured,
    paint,
    tint,
    K,
    W,
    G,
    R,
    L,
    B,
    N,
    P,
    E,
    at,
    rep,
    box,
    line,
    shade,
    shine,
    fold,
    sew,
    grain,
    stud,
    sprig,
    emblem,
    paintStroke,
    leaf,
    flower,
    star,
  } = art;

  function shoe(side: BeanFoot) {
    const n = look.shoes;
    const c = art.c("shoes");
    if (opening !== null) {
      return placeShoe(
        side,
        <>
          {bootOpening(opening, c)}
          {underHem && shoeUpper(side, c, opening)}
        </>,
      );
    }
    if (n < 2) return null;
    const dark = tint(c, -0.68),
      rubber = [4, 8].includes(n) ? "#66452c" : "#f6e5bd";
    return placeShoe(
      side,
      <>
        {n === 7 &&
          rep(2, (k) => (
            <>
              {E(k * 23 - 12, 10, 4.5, 4.5, "#473747", K)}
              {stud(k * 23 - 12, 10, 2.4)}
            </>
          ))}
        {P("M-21 0Q-21 -6 -9 -9L-6 -17H14L17 -4Q23 10 0 10Q-20 10 -21 0Z", n === 6 ? skin : c, dark)}
        {P("M-21 0Q-12 8 17 2L17 6Q6 13 -17 8Q-22 6 -21 0Z", rubber, dark, 1.1)}
        {shine("M-18 -4Q-14 -8 -7 -7M-16 5Q-8 8 9 6")}
        {n === 4 && (
          <>
            {paintStroke("M-12 -6L-6 3", c, 4)}
            {box(-10, -4, 8, 5, 1, G, dark, 0.85)}
            {sew("M-19 -2Q-12 4 12 1")}
          </>
        )}
        {n === 5 && (
          <>
            {E(-19, -8, 4, 4, c, K)}
            {E(-5, -8, 4, 4, c, K)}
            {E(-12, -1, 10, 9, c, K)}
            {E(-16, -2, 1.2, 1.3)}
            {E(-9, -2, 1.2, 1.3)}
            {E(-12, 2, 4, 3, W)}
            {E(-12, 1, 1.6, 1.3, K)}
          </>
        )}
        {n === 6 && (
          <>
            {paintStroke("M-14 -6L-9 4M2 -7L6 4", c, 4.5)}
            {stud(5, -1, 1.6)}
          </>
        )}
        {n === 7 && line("M-14 -1L-4 2L5 -4L14 0", G, 2.4)}
        {n === 8 && (
          <>
            {line("M-9 -7L2 1M1 -6L-7 1", G, 1.8)}
            {rep(5, (k) => box(k * 7 - 16, 6, 4, 3.4, 1, K, N))}
          </>
        )}
        {n === 9 && (
          <>
            {E(-3, -5, 9, 5, skin)}
            {P("M-10 -1Q-23 -11 -19 2L-10 -1Q1 8 -1 -5Z", W, K, 1)}
            {stud(-10, -1, 1.5)}
          </>
        )}
        {n === 10 && rep(5, (k) => E(-16 + k * 6, -1, 1.35, 1.35, dark))}
      </>,
    );
  }

  function heldProp(side: "left" | "right", pose: NonNullable<ReturnType<typeof handPose>>) {
    const object = side === "right" ? rightItem(look.right) : leftItem(look.left);
    const [x, y, angle] = pose;
    return <g id={art.ns + side + "-prop"} data-bean-prop={side}>{at(x, y, object, angle)}</g>;
  }

  function rightItem(n: number) {
    const stick = (s: string) => line("M1 7L-5 -34", s, 4);
    switch (n) {
      case 1:
        return coffee();
      case 2:
        return baguette();
      case 3:
        return (
          <>
            {rep(3, (i) => at(0, -20, leaf, -130 + i * 44, 1.7))}
            {P("M-13 -19Q0 -26 13 -17L1 15Q-2 20 -13 -19Z", "#ff982d", K)}
            {line("M-10 -12H-3M4 -5H8M-4 2H0", "#ba5f19")}
            {shine("M-10 -15Q-6 -21 5 -19M-7 -7L-4 2")}
            {grain("M-12 -18H12L0 15Z")}
          </>
        );
      case 4:
        return (
          <>
            {line("M3 6Q-23 -11 -5 -54Q5 -77 -10 -89", K, 1.5)}
            {at(
              -8,
              -95,
              <>
                {P("M0 -24L19 -4L0 26L-18 -4Z", G, K)}
                {P("M0 -24L19 -4H0V26L-18 -4H0Z", R, K, 1)}
              </>,
              -16,
            )}
            {at(
              -8,
              -95,
              <>
                {sew("M0 -20L16 -4L0 21L-15 -4Z")}
                {shine("M0 -20V20")}
              </>,
              -16,
            )}
            {rep(3, (i) =>
              at(-6 - Math.sin(i * 1.2) * 4, -60 + i * 16, P("M-5 -4L6 2V-4L-5 3Z", i % 2 ? G : L, K, 1)),
            )}
          </>
        );
      case 5:
        return (
          <>
            {stick(K)}
            {E(-4, -37, 18, 19, "#4e5860", K, 2)}
            {E(-4, -37, 15, 16, "#273139", "#aeb4b4")}
            {P("M-14 -43Q-5 -54 3 -44Q17 -30 0 -26Q-17 -22 -14 -43Z", W)}
            {E(-3, -37, 6, 6, G)}
            {shine("M-20 -40Q-17 -53 -5 -54M-6 -39Q-5 -41 -3 -41")}
            {stud(-2, -15, 1.55)}
          </>
        );
      case 6:
        return (
          <>
            {paintStroke("M-25 0H25", "#989e95", 6)}
            {rep(2, (i) => (
              <>
                {box(i * 34 - 22, -15, 10, 30, 3, B)}
                {box(i * 50 - 28, -10, 6, 20, 2, "#232e37")}
                {shine("M" + (i * 34 - 20) + " -9v17")}
                {line("M" + (i * 34 - 17) + " -12v24", G, 1.35)}
              </>
            ))}
          </>
        );
      case 7:
        return (
          <>
            {stick("#2a6a31")}
            {at(-5, -38, flower, 0, 1.4)}
            {at(-4, -12, leaf, 4, 1.2)}
            {at(-4, -18, leaf, -97, 1.1)}
            {rep(8, (i) => at(-5, -38, E(0, 5, 0.8, 0.8, G), i * 45))}
          </>
        );
      case 8:
        return (
          <>
            {P("M-14 -21H12L0 12Z", "#e6a349", K)}
            {line("M-9 -14L2 -4M6 -15L-3 -7", "#9e5c27")}
            {E(-1, -25, 15, 13, "#fda3b7", K)}
            {E(0, -38, 12, 10, "#ffe6a9", K)}
            {E(1, -48, 4, 4, R, K)}
            {line("M2 -50Q3 -55 8 -56", K, 1)}
            {shine("M-10 -26L-7 -30M-7 -39Q-6 -42 -3 -43", 1.8)}
            {rep(6, (i) => at(i * 3 - 8, -24 - (i % 2) * 3, line("M-1 -1L1 0", i % 2 ? W : R, 1.5), i * 51))}
          </>
        );
      case 9:
        return (
          <>
            {E(-2, -9, 19, 19, "#ea8034", K, 2)}
            {textured && E(-2, -9, 18, 18, paint("grain"))}
            {shine("M-16 -15Q-13 -23 -6 -24", 2)}
            {line("M-20 -10H16M-2 -27V9M-15 -22Q1 -9 -15 4M11 -22Q-5 -9 11 4", K, 1.6)}
          </>
        );
      case 10:
        return (
          <>
            {box(-4, -19, 8, 31, 3, R)}
            {/* Dark steel under a bright core, so the wires show against light and dark clothes. */}
            {rep(3, (i) => E(0, -35, 5 + i * 3, 18, N, "#2f3a45", 2.6))}
            {rep(3, (i) => E(0, -35, 5 + i * 3, 18, N, "#b9c6cc", 1.1))}
            {shine("M-10 -34Q-9 -51 -1 -52")}
            {box(-4, -19, 8, 5, 1, G, K, 1)}
          </>
        );

      default:
        return null;
    }
  }

  function leftItem(n: number) {
    switch (n) {
      case 2:
        return basket();
      case 3:
        return (
          <>
            {box(-13, -24, 29, 40, 2, W)}
            {P("M-13 -24L-5 -35H11L16 -24Z", B, K)}
            {box(-6, -38, 18, 4, 1, W)}
            {box(-12, -16, 27, 19, 1, "#79b5df", N)}
            {P("M7 -23L15 -24V15H7Z", "#274e6a69")}
            {E(0, -7, 6, 6, W)}
            {at(-1, -6, sprig, 0, 0.41)}
            {shine("M-10 -21V9")}
          </>
        );
      case 4:
        return (
          <>
            {line("M-2 -18L1 -29", K, 3)}
            {at(-1, -22, leaf)}
            {P("M0 -19C25 -31 24 11 7 13L-2 11C-22 20 -27 -30 0 -19Z", R, K)}
            {E(-10, -11, 2, 3, W)}
            {E(-7, -15, 1.2, 1.2, W)}
            {shine("M7 -18Q14 -18 15 -12")}
            {shade(0, -18, 6, 2)}
          </>
        );
      case 5:
        return (
          <>
            {P("M-15 -35L-9 -32L-3 -35L3 -32L9 -35L15 -32V16L9 13L3 16L-3 13L-9 16L-15 13Z", W, K)}
            {at(-1, -25, sprig, 0, 0.53)}
            {rep(5, (i) => (
              <>
                {line("M-10 " + (-17 + i * 4) + "h" + (i % 2 ? 8 : 12), K, 0.9)}
                {line("M6 " + (-17 + i * 4) + "h4", K, 0.9)}
              </>
            ))}
            {fold("M11 -32L15 -32V16L10 13L7 14Z")}
            {rep(8, (i) => line("M" + (-10 + i * 2.6) + " 4v5", K, i % 2 ? 1 : 2))}
          </>
        );
      case 6:
        return (
          <>
            {box(-15, -34, 28, 48, 5, "#33313b")}
            {box(-12, -30, 22, 38, 3, "#a6edd4", N)}
            {at(-2, -12, sprig, 4, 0.82)}
            {fold("M-12 -29L6 -29L-12 -9Z", "#fffdf859")}
            {E(-1, -32, 1, 1, B)}
            {shine("M-14 1V-28Q-14 -33 -10 -33H8")}
            {line("M-7 1H6", "#27654e", 2)}
          </>
        );
      case 7:
        return (
          <>
            {box(-17, -20, 34, 34, 7, "#f1a023")}
            {box(-15, -25, 30, 7, 2, "#946432")}
            {box(-16, -12, 32, 17, 2, W, N)}
            {E(0, -4, 9, 6, G, K)}
            {line("M-4 -8V0M1 -9V1", K, 2)}
            {E(-4, -11, 3, 3, "#fff8ed", K, 0.8)}
            {E(2, -11, 3, 3, "#fff8ed", K, 0.8)}
            {shine("M-14 -15H-9M-12 -23H10")}
            {sew("M-12 -21H12")}
          </>
        );
      case 8:
        return (
          <>
            {P("M-23 -25L22 -25L5 16H-5Z", "#eaba83", K)}
            {rep(3, (i) =>
              at(
                -14 + i * 14,
                i === 1 ? -40 : -29,
                <>
                  {at(2, 1, leaf, 35)}
                  {flower}
                  {E(0, 0, 5, 5, i === 1 ? R : W)}
                </>,
                i * 44,
                0.87,
              ),
            )}
            {paintStroke("M-9 1H9", R, 3)}
            {fold("M-20 -22L6 1L-5 1Z")}
            {at(2, -16, flower, 0, 0.69)}
            {shine("M-17 -18L-10 -5")}
          </>
        );
      case 9:
        return (
          <>
            {line("M1 -17L5 -42H13", R, 3)}
            {P("M-17 -23H15L11 14H-11Z", "#f6943a", K)}
            {box(-18, -26, 35, 6, 2, W)}
            {E(0, -4, 9, 9, "#ffde70", W, 2)}
            {line("M0 -12V4M-7 -4H7M-5 -10L6 2M6 -10L-5 2", W, 1.1)}
            {shine("M-13 -18L-10 -2", 2.1)}
            {at(-10, -23, leaf, -72, 0.8)}
          </>
        );
      case 10:
        return (
          <>
            {box(-21, -30, 39, 48, 3, B)}
            {box(-18, -27, 34, 42, 2, "#4e947d", W, 1)}
            {at(-2, -10, sprig, 0, 0.94)}
            {line("M-15 -24V13", K, 1.4)}
            {sew("M-12 -23H12V10")}
            {shine("M-19 -22V7M-18 -28H12")}
            {line("M-11 3H10M-7 8H5", W, 1.6)}
            {P("M5 14V23L9 20L13 23V14Z", R, K, 1)}
          </>
        );
      case 11:
        return (
          <>
            {P("M-12 -21C-7 -42 10 -37 14 -16C29 22 -29 25 -12 -21Z", "#bdd663", "#335824", 4)}
            {E(1, -3, 10, 11, "#93502c", K)}
            {E(-3, -7, 2, 2, "#ffc38c")}
            {shine("M-11 -15Q-6 -38 5 -31", 2)}
            {textured && E(1, -3, 9, 10, paint("grain"))}
          </>
        );

      default:
        return null;
    }
  }

  // The back rim and the front upper share one mount and the foot's motion.
  function placeShoe(side: BeanFoot, drawing: ReactNode) {
    const [x, y] = footAnchor(side);
    const drop = opening === null ? 0 : underHem ? 4 : 2.5;
    return at(x, y + drop, drawing, side === "near" ? -4 : -7, side === "near" ? 1 : 0.9);
  }

  function bootOpening(y: number, c: string) {
    return (
      <>
        {E(2, y, 13, 3.1, tint(c, -0.63), tint(c, -0.75), 1.4)}
        {P(`M-11 ${y} Q1 ${y + 5} 15 ${y} L15 3 H-11Z`, tint(c, -0.35))}
      </>
    );
  }

  function shoeFront(side: BeanFoot) {
    if (opening === null || underHem) return null;
    return placeShoe(side, shoeUpper(side, art.c("shoes"), opening));
  }

  function shoeUpper(side: BeanFoot, color: string, y: number) {
    const near = side === "near";
    const upper =
      look.shoes === 3 ? rainBoot(color, near) : look.shoes === 11 ? highTop(color, near) : sneaker(color, near);
    return (
      <>
        {!art.isolated && shade(3, y + 1, 18, 5, 0.7)}
        {upper}
      </>
    );
  }

  function upperDye(c: string) {
    const key = "shoeUpper";
    art.shaders.set(
      key,
      <radialGradient key={key} id={art.ns + key} cx=".25" cy=".25" r=".85">
        <stop stopColor={tint(c, 0.38)} />
        <stop offset=".43" stopColor={c} />
        <stop offset=".88" stopColor={tint(c, -0.41)} />
        <stop offset="1" stopColor={tint(c, -0.28)} />
      </radialGradient>,
    );
    return paint(key);
  }

  function laces(count: number, dx: number, dy: number) {
    return rep(count, (i) =>
      at(
        i * dx,
        i * dy,
        <>
          {E(7, 1, 1.55, 1.55, "#c89049", K, 0.65)}
          {line("M0 0L7 1", "#36251fb0", 3)}
          {line("M0 -.5L7 .7", W, 1.85)}
        </>,
      ),
    );
  }

  function sneaker(c: string, near: boolean) {
    const edge = tint(c, -0.69),
      trim = tint(c, -0.22);
    const upper = "M-24 3Q-24 -3 -14 -5L-8 -10Q-6 -12 -1 -9Q5 -6 12 -10Q16 -12 17 -6L19 6L-20 8Z";
    return (
      <>
        {P(upper, upperDye(c), edge, 1.55)}
        {grain(upper)}
        {P("M6 -7Q11 -8 14 -10Q17 -9 18 2L10 5Q6 -1 6 -7", trim, edge, 1)}
        {sew("M8 -6Q9 0 12 3")}
        {P("M-7 4L1 -3Q8 -2 15 -6L9 0L2 1L-1 5Z", W, edge, 0.85)}
        {P("M-24 3Q-24 -3 -13 -4Q-10 -1 -10 5Z", "#fff1ce", edge, 0.9)}
        {shine("M-21 0Q-20 -2 -15 -2", 1.45)}
        {at(-12, -4, laces(near ? 3 : 2, 2.4, -2.4))}
        {P("M-24 2C-17 5 -1 4 8 3L18 1Q21 6 18 10C7 12 -13 14 -22 10Q-26 8 -24 2Z", "#fff0d1", edge, 1.5)}
        {line("M-22 5Q-13 9 0 7L16 5", W, 1.7)}
        {line("M9 7L17 6", trim, 1.6)}
        {fold("M-22 8Q-10 13 18 8V10Q-12 15 -22 10Z")}
      </>
    );
  }

  function highTop(c: string, near: boolean) {
    const edge = tint(c, -0.66);
    const upper = "M-23 4Q-23 -2 -14 -4L-10 -15Q-8 -18 -5 -16L1 -13L14 -15Q17 -15 16 -11L18 5Q-3 10 -23 4Z";
    return (
      <>
        {P(upper, upperDye(c), edge, 1.5)}
        {grain(upper)}
        {P("M-5 -15Q2 -11 14 -15Q17 -15 16 -10Q5 -6 -6 -11Z", tint(c, 0.19), edge, 1.1)}
        {shine("M-4 -13Q4 -10 14 -13", 1.1)}
        {P("M-12 -5L-9 -15L-3 -13L-4 5L-15 5Z", tint(c, -0.29), edge, 1)}
        {at(-13, -4, laces(near ? 4 : 3, 1.4, -3))}
        {sew("M-2 -10L-3 4M13 -9L15 3")}
        {near ? (
          <>
            {E(6, -2.7, 6.2, 6.2, W, edge, 1)}
            {at(6, -2.7, P(star, c, edge, 1.5), -11, 0.48)}
          </>
        ) : (
          shine("M2 -6Q7 -7 12 -9")
        )}
        {P("M-23 4Q-23 -3 -14 -4Q-10 -2 -10 6Z", "#fff1d0", edge, 1)}
        {shine("M-20 0Q-18 -2 -15 -2", 1.45)}
        {P("M-23 3Q-9 7 18 3Q20 8 18 11C8 14 -11 14 -20 12Q-25 10 -23 3Z", "#ffecce", edge, 1.55)}
        {line("M-22 7Q-9 11 18 7", edge, 1.45)}
        {shine("M-20 5.5Q-13 7.5 0 7")}
      </>
    );
  }

  function rainBoot(c: string, near: boolean) {
    const edge = tint(c, -0.66);
    const wellie = "M-12 -16Q2 -12 15 -16L17 6L-21 7C-24 0 -18 -3 -13 -4Q-10 -5 -12 -16Z";
    const cuff = "M-13 -18Q0 -14 15 -18Q18 -18 17 -12Q2 -8 -13 -12Q-15 -15 -13 -18Z";
    return (
      <>
        {P(wellie, upperDye(c), edge, 1.55)}
        {P(cuff, tint(c, 0.06), edge, 1.35)}
        {line("M-12 -15Q1 -11 15 -15", W, 1.8)}
        {fold("M-11 -11Q4 -8 15 -11V-7Q3 -5 -11 -9Z")}
        {P("M7 -9L9 -3H14L15 -8Z", tint(c, -0.19), edge, 0.8)}
        {stud(11, -6.4, 1.75)}
        {line(near ? "M4 -8L5 -2M5 1L5 2" : "M-8 -8Q-7 -3 -11 -2", W, 1.8)}
        {shine("M-19 2Q-16 -2 -9 0Q-4 2 -1 0", 1.9)}
        {line("M-17 1Q-15 0 -13 0", W, 1.05)}
        {P("M-22 4Q-4 7 17 3Q20 5 18 11L5 12L4 10L-2 11L-4 13Q-25 15 -22 4Z", "#684532", "#35251d", 1.5)}
        {line("M-20 6Q-6 9 16 5", G, 1.7)}
        {line("M-17 10L-17 12M-12 11V13M-7 11V13M9 10V12M14 9V11", K, 1.7)}
      </>
    );
  }

  function coffee() {
    const cup = "M-16 -33L-12 9Q-11 13 0 13Q11 13 12 9L16 -33Z";
    const jacket = "M-16 -22Q-1 -18 16 -22L14 -3Q1 2 -14 -3Z";
    return (
      <>
        {/* Soft steam and a two-piece rolled lid. */}
        {line("M-6 -48C-16 -57 -2 -58 -7 -67M3 -49C-2 -54 9 -58 5 -62", "#47655555", 2.8)}
        {line("M-6 -49C-15 -57 -2 -58 -7 -66M3 -50C-1 -54 9 -58 5 -61", "#fffbe4de", 1.55)}
        {P(cup, "#fff2d9", K, 1.6)}
        {fold("M-15 -32L-15 -27Q4 -21 12 -28L9 10Q12 11 12 7L16 -32Z")}
        {shine("M-12 -28L-11 -23M-10 0L-9 8", 2.1)}
        {P(jacket, "#c08648", "#6a4027", 1.1)}
        {grain(jacket)}
        {line("M-14 -20Q-3 -17 14 -20", W, 0.85)}
        {sew("M-12 -5Q-5 -3 11 -5")}
        {E(-2, -11, 7.8, 7.8, "#316748", "#462e1d", 1)}
        {E(-2, -11, 6.6, 6.6, N, "#ffdf97", 0.8)}
        {at(
          -2,
          -11,
          <>
            {E(0, 0, 3.2, 4.8, "#fee19a")}
            {line("M0 -4C-3 -1 3 1 0 4", "#665233", 0.9)}
          </>,
          34,
        )}
        {P("M-17 -35L-15 -41Q-15 -44 0 -44Q15 -44 15 -41L17 -35Z", "#78462d", K)}
        {E(0, -40, 15, 3.5, "#956043", K, 1.1)}
        {E(-7, -40, 3.6, 1.1, K)}
        {shine("M-4 -42Q6 -43 12 -41", 1.2)}
        {P("M-18 -36Q0 -33 18 -36Q21 -34 19 -30Q2 -26 -19 -30Q-21 -32 -18 -36Z", "#6b402c", K, 1.4)}
        {shine("M-17 -34L-7 -33M-5 -33L1 -33", 1.45)}
      </>
    );
  }

  function baguette() {
    const crust = "M-11 -6Q-15 -28 -11 -50C-9 -66 -1 -70 6 -64C11 -59 12 -46 12 -32Q13 -17 10 9L-9 10Z";
    const bag = "M-16 -14L-9 -10L14 -16L11 16Q-1 20 -12 15Z";
    return (
      <>
        {P(crust, "#e19335", "#69371a", 1.55)}
        {grain(crust)}
        {fold("M-10 -31Q-13 -59 -2 -64Q-10 -54 -8 -33ZM4 -25Q11 -34 9 -51Q15 -26 7 -15Z", "#fff1a54c")}
        {rep(4, (i) =>
          at(
            i === 0 ? 0 : -1,
            -55 + 11 * i,
            <>
              {P("M-9 3Q-5 -3 1 -4Q5 -6 8 -4Q6 0 1 1Q-6 5 -9 3Z", "#ffcb72", "#a55622", 0.65)}
              {fold("M-7 2Q0 -5 7 -4Q2 0 -7 2Z", "#fff1b9")}
              {line("M-5 4Q3 2 6 -1", "#a75320", 0.9)}
            </>,
            i % 2 ? -4 : 3,
            i === 0 ? 0.78 : 1,
          ),
        )}
        {shine("M-8 -56Q-7 -61 -3 -63M-10 -49V-42M-10 -36V-32", 1.6)}
        {P("M-16 -14L-9 -18L14 -16L7 -6Z", "#9b683e", "#52301c", 1)}
        {P(bag, "#dfa15f", "#5d341c", 1.4)}
        {grain(bag)}
        {fold("M-13 -11L-4 14L-4 -8L-7 -5ZM9 -12L6 11L0 16L10 15Z")}
        {shine("M-14 -11L-9 -8L10 -13M-13 -8L-10 5", 1.1)}
        {line("M-12 7Q1 11 11 7", "#772e24", 4.5)}
        {line("M-12 7Q1 11 11 7", R, 3.4)}
        {sew("M-12 7Q1 11 11 7", W, 1.3)}
        {line("M-9 13Q-1 16 6 14", "#865635", 1)}
      </>
    );
  }

  function basket() {
    const bin = "M-34 -5Q-2 -1 35 -7L29 18Q6 26 -28 21Z";
    const lip = "M-36 -11Q-8 -9 35 -14Q39 -14 37 -6Q21 0 -34 -3Q-38 -4 -36 -11Z";
    const handle = "M-25 -5C-24 -38 19 -44 26 -9";
    return (
      <>
        {/* Rear rim, groceries, handle, then the slotted face of the basket. */}
        {P("M-36 -11Q-7 -23 35 -14Q19 -6 -15 -5Z", "#38755a", K, 1.7)}
        {shine("M-30 -12Q-13 -18 18 -16", 1.55)}
        {at(-19, -16, sprig, -19, 0.94)}
        {at(20, -18, leaf, -27, 1.1)}
        {at(21, -16, leaf, 29, 1.05)}
        {at(
          0,
          -15,
          <>
            {line("M0 -4L1 -13", K, 2)}
            {at(0, -10, leaf, 22, 0.76)}
            {P("M0 -7C10 -14 16 1 6 9L0 8C-15 14 -16 -14 0 -7Z", R, "#6e2d1b", 1.25)}
            {shine("M-8 -3Q-7 -6 -4 -5", 1.7)}
          </>,
          6,
        )}
        {E(-15, -9, 8.7, 10, "#ffae28", "#7a431d", 1.2)}
        {shine("M-21 -13Q-19 -17 -16 -17", 1.65)}
        {E(15, -11, 7.4, 9, "#bacc46", K, 1.1)}
        {line(handle, K, 5.4)}
        {line(handle, "#b9793f", 3.1)}
        {line("M-24 -11Q-22 -24 -12 -28M5 -31Q15 -29 20 -21", "#ffdda5", 1)}
        {P(bin, "#36986b", "#27432d", 1.65)}
        {fold("M-33 -2L-31 4Q12 6 33 0L35 -7ZM16 -2L14 21L29 18L34 -6Z")}
        {rep(3, (i) =>
          at(
            -26 + i * 6.25,
            3,
            <>
              {line("M0 0L2 12", "#b4df9c", 3.65)}
              {line("M0 0L2 11", "#174931", 3.2)}
            </>,
          ),
        )}
        {rep(2, (i) =>
          at(
            21 + i * 6,
            2 - i,
            <>
              {line("M0 0L-2 11", "#84c38c", 3.55)}
              {line("M0 0L-2 10", "#153a2b", 3.1)}
            </>,
          ),
        )}
        {line("M12 3L11 15", "#154431", 3.35)}
        {shine("M-25 18Q-7 21 11 18M18 17L26 15", 1.5)}
        {P(lip, "#62b15d", "#28432d", 1.55)}
        {shine("M-33 -9Q-17 -8 6 -9M10 -9L27 -11", 1.45)}
        {stud(-25, -6.5, 2.2)}
        {stud(26, -9, 2.25)}
        {emblem(0, 9, 0.81)}
      </>
    );
  }

  return { shoe, heldProp, shoeFront: opening !== null && !underHem ? shoeFront : undefined };
}
