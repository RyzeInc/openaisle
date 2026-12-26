import type { ReactNode } from "react";
import type { BeanArt } from "./materials";
import { BEAN_RIG, type BeanFoot } from "./rig";

function bootSeam(d: string) {
  return <path d={d} fill="none" stroke="#ca9e70" strokeWidth="0.7" opacity="0.38" />;
}

/** Original Bean and the hand-drawn Market day pieces. Shared contours come from the rig. */
export function original(art: BeanArt) {
  const { look, ns, textured, isolated, paint, N, P, line, E, box, fold, shade, grain, at, rep } = art;
  function gem() {
    const sides = [
      [118, 2],
      [216, 51],
      [224, 170],
      [118, 233],
      [11, 170],
      [20, 51],
    ];
    const profile = (r: number) => sides.map(([x, y]) => [118 + (x - 118) * r, 114 + (y - 114) * r].join(" ")),
      hull = (r: number) => "M" + profile(r).join("L") + "Z";
    const facet = (i: number, a: number, b: number) => {
      const j = (i + 1) % 6,
        A = profile(a),
        B = profile(b);
      return "M" + A[i] + "L" + A[j] + "L" + B[j] + "L" + B[i] + "Z";
    };
    const spark = (
      <>
        {E(0, 0, 13, 13, paint("halo"))}
        {fold("M0 -11C1 -2 2 -1 9 0C2 .8 1 2 0 11C-1 2 -2 1 -9 0C-2 -1 -1 -2 0 -11", "#b8fff6")}
        {E(0, 0, 1.65, 1.65, "#ffffff")}
      </>
    );
    return (
      <>
        <defs>
          <radialGradient id={ns + "halo"}>
            <stop stopColor="#13ffdf" />
            <stop offset="1" stopColor="#00ffde" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={ns + "deep"} cx=".45" cy=".51" fx=".32" fy=".28" r=".62">
            <stop stopColor="#62e4b5" />
            <stop offset=".48" stopColor="#139676" />
            <stop offset=".81" stopColor="#045d52" />
            <stop offset="1" stopColor="#022f32" />
          </radialGradient>
          <linearGradient id={ns + "gem-rim"} x2=".63" y2="1">
            <stop stopColor="#fbffe5" />
            <stop offset=".26" stopColor="#b0f7ce" />
            <stop offset=".48" stopColor="#1a705a" />
            <stop offset=".72" stopColor="#ffe7a6" />
            <stop offset="1" stopColor="#9ccdb0" />
          </linearGradient>
        </defs>
        {shade(118, 202, 109, 31, 0.48)}
        {P(hull(1), paint("deep"), "#214e43", 3)}
        {rep(6, (i) => (
          <>
            {P(facet(i, 1, 0.95), paint("gem-rim"), "#375646", 0.85)}
            {P(
              facet(i, 0.95, 0.82),
              ["#45b28f", "#36856b", "#7dc491", "#91d8ac", "#64cba2", "#19bb91"][i],
              "#c3f6ce",
              0.8,
            )}
            {P(
              facet(i, 0.82, 0.77),
              ["#217958", "#075c4f", "#2b8367", "#056555", "#30927c", "#178e71"][i],
              "#143e37",
              0.52,
            )}
            {line("M" + profile(0.985)[i] + "L" + profile(0.8)[i], "#fffdceae", 1.38)}
          </>
        ))}
        {P(hull(0.82), N, paint("gem-rim"), 1.7)}
        {P(hull(0.965), N, "#fff6cb", 1.22)}
        {fold(
          "M23 53L114 8L47 53L27 151ZM118 7L207 52L180 49ZM200 73L212 54L217 164L208 133ZM17 168L51 168L104 217Z",
          "#dbffd47e",
        )}
        {fold("M21 162L49 168L28 99ZM134 214L219 169L198 164L175 165ZM190 64L211 58L211 136Z", "#10443777")}
        {fold("M43 69L112 33L178 53L91 47L42 114Z", "#b8ffdc21")}
        {rep(10, (i) => (
          <g opacity={0.14 + (i % 3) * 0.12}>
            {box(
              i % 2 ? 186 + (i % 3) * 3 : 39 + ((i * 7) % 14),
              57 + ((i * 23) % 90),
              1.6 + (i % 3),
              4 + (i % 4) * 4,
              2,
              "#a1ffe9",
              N,
            )}
          </g>
        ))}
        {grain(hull(0.96))}
        {at(47, 97, spark, 0, 1.09)}
        {at(60, 62, spark, 0, 0.65)}
        {at(190, 106, spark, 0, 1.13)}
        {at(195, 133, spark, 0, 0.69)}
        {at(51, 125, spark, 0, 0.5)}
        {at(171, 43, spark, 0, 0.4)}
        {shade(119, 191, 84, 20, 0.91)}
      </>
    );
  }

  return {
    foot: (side: BeanFoot) =>
      side === "far" ? (
        <g id={ns + "far-foot"}>
          <path d={BEAN_RIG.bareFarFoot} fill={paint("f1")} stroke="#432c17" strokeWidth="1.55" />
          {textured && <path d={BEAN_RIG.bareFarFoot} fill={paint("grain")} />}
          <ellipse
            cx="77.4"
            cy="206.3"
            rx="2.5"
            ry="1.22"
            fill="#fffdf2"
            transform="rotate(-34 77.4 206.3)"
            opacity="0.65"
          />
        </g>
      ) : (
        <g id={ns + "near-foot"}>
          <path d={BEAN_RIG.bareNearFoot} fill={paint("f2")} stroke="#432c17" strokeWidth="1.55" />
          {textured && <path d={BEAN_RIG.bareNearFoot} fill={paint("grain")} />}
          <ellipse
            cx="140.9"
            cy="211.2"
            rx="2.35"
            ry="1.14"
            fill="#fffdf2"
            transform="rotate(-25 140.9 211.2)"
            opacity="0.56"
          />
        </g>
      ),
    boot: (side: BeanFoot, includeSeam: boolean) => {
      const far = side === "far";
      const contour = far
        ? "M79 198C72.8 201 67.3 211 74 213.6C83 216.6 106 215.8 104.8 205L102 201Z"
        : "M134 206C130 217 142 218 151 217.8C166 217.4 171 211 162 201L157 199Z";
      return (
        <>
          <path d={contour} fill={paint("leather")} stroke="#2a2014" strokeWidth="1.8" />
          {textured && <path d={contour} fill={paint("grain")} />}
          {includeSeam && bootSeam(far ? "M72 212Q80 218 101 212" : "M136 214Q150 220 163 214")}
          <ellipse
            cx={far ? 76 : 140}
            cy={far ? 207 : 211}
            rx={far ? 3.6 : 2.6}
            ry="1.3"
            fill="#ffdb98"
            transform={far ? "rotate(-29 76 207)" : "rotate(-23 140 211)"}
            opacity={far ? 0.44 : 0.34}
          />
        </>
      );
    },
    bootSeams: () => bootSeam("M72 212Q80 218 101 212M136 214Q150 220 163 214"),
    hatBack: () => (
      <>
        {" "}
        {look.hat === 1 && (
          <g id={ns + "hat-back"}>
            <path
              d="M51.5 80Q53.4 85 66 91.4L173.3 99Q188 95 188 88Q134 51 51.5 80Z"
              fill={paint("under")}
              stroke="#432a0d"
              strokeWidth="1.8"
            />
            {textured && (
              <path d="M51.5 80Q53.4 85 66 91.4L173.3 99Q188 95 188 88Q134 51 51.5 80Z" fill={paint("grain")} />
            )}
          </g>
        )}
      </>
    ),
    farArm: () => (
      <g id={ns + "far-arm"}>
        <path d={BEAN_RIG.farArm} fill={paint("farArm")} stroke="#432c17" strokeWidth="1.55" />
        {textured && <path d={BEAN_RIG.farArm} fill={paint("grain")} />}
        <path d="M47.8 154Q49 140 57.4 127Q50.7 142 47.8 154Z" fill="#fffdf2" opacity="0.84" />
        <ellipse
          cx="51.8"
          cy="139.2"
          rx="3.7"
          ry="0.86"
          fill="#fffdf2"
          transform="rotate(-67 51.8 139.2)"
          opacity="0.62"
        />
      </g>
    ),
    body: () => (
      <g id={ns + "body"}>
        <path d={BEAN_RIG.body} fill={paint("cream")} />
        <g clipPath={paint("mask")}>
          <path d={BEAN_RIG.body} fill={paint("light")} />
          <path d={BEAN_RIG.body} fill={paint("bounce")} />
          <g transform="translate(162 158) rotate(-4) scale(20 37)" opacity="0.85">
            <ellipse cx="0" cy="0" rx="1" ry="1" fill={paint("soft")} transform="rotate(0 0 0)" opacity="1" />
          </g>
          <g transform="translate(182 186) rotate(-38) scale(53 22)" opacity="0.35">
            <ellipse cx="0" cy="0" rx="1" ry="1" fill={paint("soft")} transform="rotate(0 0 0)" opacity="1" />
          </g>
          <path d="M62.7 124C66.3 64 90 45.5 121 45Q71 51 62.7 124Z" fill="#fffdf0" opacity="0.81" />
          <path d="M84 58.7Q92 48 111 47.1Q104 48.2 84 58.7Z" fill="#fffdf2" opacity="0.87" />
          <path d="M62 178Q66 196 90 201Q65 198 62 178" fill="#ffdf9f" opacity="0.48" />
          {textured && <path d={BEAN_RIG.body} fill={paint("grain")} />}
        </g>
        <path d={BEAN_RIG.body} fill="none" stroke={paint("rim")} strokeWidth="1.78" />
      </g>
    ),
    hatShadow: () => (
      <>
        {" "}
        {look.hat === 1 && (
          <g id={ns + "hat-shadow"}>
            <g clipPath={paint("mask")}>
              <g transform="translate(114 71) rotate(3) scale(73 19)" opacity="1">
                <ellipse cx="0" cy="0" rx="1" ry="1" fill={paint("soft")} transform="rotate(0 0 0)" opacity="1" />
              </g>
            </g>
          </g>
        )}
      </>
    ),
    eyes: () => (
      <>
        {" "}
        <g id={ns + "far-eye"}>
          <ellipse
            cx="84"
            cy="99.44999999999999"
            rx="6.819999999999999"
            ry="9.6"
            fill="#fffdf2"
            transform="rotate(5 84 99.44999999999999)"
            opacity="0.68"
          />
          <ellipse
            cx="84"
            cy="99.1"
            rx="6.1"
            ry="8.9"
            fill={paint("far-eye-iris")}
            transform="rotate(5 84 99.1)"
            opacity="1"
          />
          <ellipse
            cx="82.55"
            cy="95.64999999999999"
            rx="1.45"
            ry="1.78"
            fill="#fffdf2"
            transform="rotate(25 82.55 95.64999999999999)"
            opacity="0.96"
          />
        </g>
        <g id={ns + "near-eye"}>
          <ellipse
            cx="128.9"
            cy="100.44999999999999"
            rx="7.52"
            ry="9.899999999999999"
            fill="#fffdf2"
            transform="rotate(0 128.9 100.44999999999999)"
            opacity="0.68"
          />
          <ellipse
            cx="128.9"
            cy="100.1"
            rx="6.8"
            ry="9.2"
            fill={paint("near-eye-iris")}
            transform="rotate(0 128.9 100.1)"
            opacity="1"
          />
          <ellipse
            cx="127.45"
            cy="96.64999999999999"
            rx="1.45"
            ry="1.78"
            fill="#fffdf2"
            transform="rotate(25 127.45 96.64999999999999)"
            opacity="0.96"
          />
        </g>
      </>
    ),
    mouth: () => (
      <g id={ns + "mouth"}>
        <g transform="translate(0 .8)">
          <path
            d="M93.7 113.6C92.7 111.7 94.3 109.6 96 110.8Q105.7 116.3 115.7 110.5C117.2 109.5 119 111 117.9 113.3Q114.1 120.9 105.5 121C100.4 120.9 96.1 117.5 93.7 113.6Z"
            fill="#fffdf2"
            stroke="#fffdf2"
            strokeWidth="1.5"
            opacity="0.65"
          />
        </g>
        <path
          d="M93.7 113.6C92.7 111.7 94.3 109.6 96 110.8Q105.7 116.3 115.7 110.5C117.2 109.5 119 111 117.9 113.3Q114.1 120.9 105.5 121C100.4 120.9 96.1 117.5 93.7 113.6Z"
          fill={paint("smile")}
        />
        <path d="M98.5 118Q105 114.4 113 118Q106 124 98.5 118Z" fill={paint("tongue")} />
        <path
          d="M93.7 113.6C92.7 111.7 94.3 109.6 96 110.8Q105.7 116.3 115.7 110.5C117.2 109.5 119 111 117.9 113.3Q114.1 120.9 105.5 121C100.4 120.9 96.1 117.5 93.7 113.6Z"
          fill="none"
          stroke="#301f0e"
          strokeWidth="1.24"
        />
      </g>
    ),
    hatFront: () => (
      <>
        {" "}
        {look.hat === 1 && (
          <g id={ns + "straw-hat"}>
            <path
              d="M73.6 60L83.3 33C91 23.7 135.4 17.2 160.8 35.8Q165 38.3 166.5 49L170.4 67Z"
              fill={paint("honey")}
              stroke="#432a0d"
              strokeWidth="1.8"
            />
            {textured && (
              <path
                d="M73.6 60L83.3 33C91 23.7 135.4 17.2 160.8 35.8Q165 38.3 166.5 49L170.4 67Z"
                fill={paint("grain")}
              />
            )}
            <path
              d="M81.4 49Q85 32 91.8 30.9Q109 22 131 25.4"
              fill="none"
              stroke="#fff4b1"
              strokeWidth="1.8"
              opacity="0.77"
            />
            <path
              d="M94 30L88 48M142 29L147 50M154 34L158 55"
              fill="none"
              stroke="#82511e"
              strokeWidth="1.1"
              opacity="0.52"
            />
            <path
              d="M76.6 53Q82.5 41 135 47Q163 50 168.5 59L170.2 69L73.3 61.8Z"
              fill={paint("brim")}
              stroke="#754618"
              strokeWidth="1.15"
            />
            {textured && (
              <path d="M76.6 53Q82.5 41 135 47Q163 50 168.5 59L170.2 69L73.3 61.8Z" fill={paint("grain")} />
            )}
            <path
              d="M51.3 80Q51.6 76 75.7 59.8C92.7 51.1 151.6 54.7 169.2 66.3C175.8 73.6 189.9 83.2 187.9 90.1C158.1 73.6 89.4 60.8 51.3 80Z"
              fill={paint("brim")}
              stroke="#432a0d"
              strokeWidth="1.65"
            />
            {textured && (
              <path
                d="M51.3 80Q51.6 76 75.7 59.8C92.7 51.1 151.6 54.7 169.2 66.3C175.8 73.6 189.9 83.2 187.9 90.1C158.1 73.6 89.4 60.8 51.3 80Z"
                fill={paint("grain")}
              />
            )}
            <path
              d="M53.4 77.6C89.9 59.8 158 72.8 186.4 88.2M60 72.3Q79 56.4 94 57.7"
              fill="none"
              stroke="#ffe8a4"
              strokeWidth="1.5"
              opacity="0.83"
            />
            <path
              d="M122 55.6Q134 57.3 143 69M152 62L161 76"
              fill="none"
              stroke="#956325"
              strokeWidth="0.9"
              opacity="0.54"
            />
            <g transform="translate(108 46) scale(0.16)">
              <path
                d="M-13 52Q-71 10 -39 -66Q13 -51 13 9Q34 -42 104 -52Q108 37 -13 52Z"
                fill={paint("leaf")}
                stroke="#232917"
                strokeWidth="7"
              />
              {textured && (
                <path d="M-13 52Q-71 10 -39 -66Q13 -51 13 9Q34 -42 104 -52Q108 37 -13 52Z" fill={paint("grain")} />
              )}
              <path d="M-24 64Q-1 23 79 -31M-7 37L-33 -39" fill="none" stroke="#232917" strokeWidth="5" />
              <path
                d="M-38 -51Q-21 -43 -12 -17M24 1Q57 -31 88 -38"
                fill="none"
                stroke="#f4f399"
                strokeWidth="5"
                opacity="0.64"
              />
            </g>
          </g>
        )}
      </>
    ),
    glasses: () => (
      <>
        {" "}
        {look.glasses === 1 && (
          <g id={ns + "spectacles"}>
            <path
              d="M63.2 95L72 97M96 98Q105.4 92.1 115 98M142 99L171.5 92"
              fill="none"
              stroke="#38271c"
              strokeWidth="2.6"
            />
            <g transform="translate(84 98.5) scale(0.144 .145)">
              <circle r="86" fill="#c4fff9" fillOpacity=".12" stroke="#36261b" strokeWidth="16" />
              <path d="M-64 -39Q-36 -82 19 -73" fill="none" stroke="#ffd676" strokeWidth="6" />
              <path d="M16 -61L43 -37M30 -63L51 -45" fill="none" stroke="#fffdf2" strokeWidth="7" opacity="0.73" />
            </g>
            <g transform="translate(129 99.5) scale(0.157 .145)">
              <circle r="86" fill="#c4fff9" fillOpacity=".12" stroke="#36261b" strokeWidth="16" />
              <path d="M-64 -39Q-36 -82 19 -73" fill="none" stroke="#ffd676" strokeWidth="6" />
              <path d="M16 -61L43 -37M30 -63L51 -45" fill="none" stroke="#fffdf2" strokeWidth="7" opacity="0.73" />
            </g>
          </g>
        )}
      </>
    ),
    nearArm: (sleeve: ReactNode) => (
      <g id={ns + "near-arm"}>
        <path d={BEAN_RIG.nearArm} fill={paint("arm")} />
        {textured && <path d={BEAN_RIG.nearArm} fill={paint("grain")} />}
        {sleeve}
        <path d={BEAN_RIG.nearArm} fill="none" stroke={paint("armedge")} strokeWidth="1.78" />
        <path
          d="M175 117.8C181.8 126.2 188.6 143.2 188.6 155.3Q184.4 132.1 175 117.8Z"
          fill="#ffedc3"
          opacity="0.67"
        />
        <path
          d="M161.8 172.4C168.4 181.8 180.4 181.6 187.5 163.1C183.4 181.4 168.9 185.5 161.8 172.4Z"
          fill="#f6d79f"
          opacity="0.4"
        />
        <ellipse
          cx="164"
          cy="132"
          rx="4.1"
          ry="1.1"
          fill="#fffdf2"
          transform="rotate(-58 164 132)"
          opacity="0.43"
        />
      </g>
    ),
    bentArm: (side: "right" | "left", part: "whole" | "forearm", sleeve: ReactNode) => {
      const far = side === "right";
      const d = !far ? BEAN_RIG.heldNearArm : part === "forearm" ? BEAN_RIG.heldFarForearm : BEAN_RIG.heldFarArm;
      return (
        <g id={ns + (far ? "far-" : "near-") + (part === "forearm" ? "forearm" : "arm")}>
          <path d={d} transform="translate(0 3)" fill="#3a2008" opacity=".2" />
          <path d={d} fill={paint(far ? "bentFar" : "bentNear")} />
          {textured && <path d={d} fill={paint("grain")} />}
          <path d={d} fill="none" stroke={far ? "#432c17" : paint("armedge")} strokeWidth={far ? 1.6 : 1.8} />
          <path
            d={far ? "M49 160Q50 172 62 175.5" : "M186 160Q185 176 171 181"}
            fill="none"
            stroke="#fffdf2"
            strokeWidth="1.3"
            opacity=".5"
          />
          <ellipse
            cx={far ? 78 : 146}
            cy={far ? 164 : 167.5}
            rx="3.4"
            ry="1.2"
            fill="#fffdf2"
            transform={far ? "rotate(20 78 164)" : "rotate(-20 146 167.5)"}
            opacity=".75"
          />
          {sleeve}
        </g>
      );
    },
    tote: () => (
      <>
        {" "}
        {!isolated && look.left === 1 && shade(132, 179, 50, 35, 0.85, -7)}
        {look.left === 1 && (
          <g id={ns + "tote-layer"} transform={BEAN_RIG.toteTransform}>
            <g id={ns + "market-tote"}>
              <path
                d="M470 835Q685 716 875 796L836 1010L633 1081Z"
                fill={paint("under")}
                stroke="#52401f"
                strokeWidth="1.55"
              />
              {textured && <path d="M470 835Q685 716 875 796L836 1010L633 1081Z" fill={paint("grain")} />}
              <g transform="translate(38 44)">
                <path
                  d="M510 861C380 725 413 658 449 675Q496 688 559 807Z"
                  fill={paint("bread")}
                  stroke="#432c17"
                  strokeWidth="9"
                />
                {textured && <path d="M510 861C380 725 413 658 449 675Q496 688 559 807Z" fill={paint("grain")} />}
                <path
                  d="M426 707L464 691M444 747L487 724M465 783L506 760"
                  fill="none"
                  stroke="#ffde88"
                  strokeWidth="11"
                />
              </g>
              <g transform="translate(38 66) rotate(-14 575 734)">
                <path
                  d="M522 849V725Q522 715 543 683V630H610V681Q635 702 635 725V857Z"
                  fill={paint("bottle")}
                  stroke="#493e19"
                  strokeWidth="9"
                />
                {textured && (
                  <path d="M522 849V725Q522 715 543 683V630H610V681Q635 702 635 725V857Z" fill={paint("grain")} />
                )}
                <path d="M537 649V612Q572 596 615 612V648Z" fill="#597439" stroke="#232917" strokeWidth="9" />
                {textured && <path d="M537 649V612Q572 596 615 612V648Z" fill={paint("grain")} />}
                <path d="M531 736H626V829H531Z" fill="#a6bd6b" />
                <path d="M546 707L552 693" fill="none" stroke="#fffdf2" strokeWidth="8" />
              </g>
              <path
                d="M710 732Q708 672 725 673Q705 617 742 635Q737 593 768 603Q788 544 808 605Q859 580 838 639Q897 630 844 712L760 770Z"
                fill={paint("leaf")}
                stroke="#314224"
                strokeWidth="8"
              />
              <path
                d="M796 606L759 746M780 684L822 650M784 653L759 624"
                stroke="#f8e886"
                strokeWidth="5"
                opacity=".7"
                fill="none"
              />
              <g transform="translate(746 742) scale(1.28)">
                <path
                  d="M-13 52Q-71 10 -39 -66Q13 -51 13 9Q34 -42 104 -52Q108 37 -13 52Z"
                  fill={paint("leaf")}
                  stroke="#232917"
                  strokeWidth="7"
                />
                {textured && (
                  <path
                    d="M-13 52Q-71 10 -39 -66Q13 -51 13 9Q34 -42 104 -52Q108 37 -13 52Z"
                    fill={paint("grain")}
                  />
                )}
                <path d="M-24 64Q-1 23 79 -31M-7 37L-33 -39" fill="none" stroke="#232917" strokeWidth="5" />
                <path
                  d="M-38 -51Q-21 -43 -12 -17M24 1Q57 -31 88 -38"
                  fill="none"
                  stroke="#f4f399"
                  strokeWidth="5"
                  opacity="0.64"
                />
              </g>
              <g transform="translate(717 777) scale(1.17)">
                <path
                  d="M-13 52Q-71 10 -39 -66Q13 -51 13 9Q34 -42 104 -52Q108 37 -13 52Z"
                  fill={paint("leaf")}
                  stroke="#232917"
                  strokeWidth="7"
                />
                {textured && (
                  <path
                    d="M-13 52Q-71 10 -39 -66Q13 -51 13 9Q34 -42 104 -52Q108 37 -13 52Z"
                    fill={paint("grain")}
                  />
                )}
                <path d="M-24 64Q-1 23 79 -31M-7 37L-33 -39" fill="none" stroke="#232917" strokeWidth="5" />
                <path
                  d="M-38 -51Q-21 -43 -12 -17M24 1Q57 -31 88 -38"
                  fill="none"
                  stroke="#f4f399"
                  strokeWidth="5"
                  opacity="0.64"
                />
              </g>
              <ellipse
                cx="691"
                cy="849"
                rx="83"
                ry="74"
                fill={paint("orange")}
                transform="rotate(0 691 849)"
                opacity="1"
              />
              <ellipse
                cx="669"
                cy="802"
                rx="14"
                ry="6"
                fill="#fffdd9"
                transform="rotate(-27 669 802)"
                opacity="0.85"
              />
              <path
                d="M471 817Q534 837 587 877Q783 862 878 786L850 1025Q753 1096 632 1104L520 1040Z"
                fill={paint("tote")}
                stroke="#4c401e"
                strokeWidth="11"
              />
              {textured && (
                <path
                  d="M471 817Q534 837 587 877Q783 862 878 786L850 1025Q753 1096 632 1104L520 1040Z"
                  fill={paint("grain")}
                />
              )}
              <path d="M484 834L577 882L626 1092L525 1034Z" fill="#695029" opacity="0.37" />
              <path
                d="M487 834L589 883Q756 871 866 803M594 892L642 1091"
                fill="none"
                stroke="#ffedac"
                strokeWidth="8"
              />
              <path
                d="M503 865L534 1021L629 1073M650 1082Q765 1061 835 1014L857 843M603 897Q750 882 846 835"
                stroke="#816736"
                strokeDasharray="8 9"
                strokeWidth="4"
                fill="none"
                opacity=".75"
              />
              <path d="M515 853L552 1014L613 1072L560 1010Z" fill="#493815" opacity=".33" />
              <g transform="translate(709 969) scale(0.85)">
                <path
                  d="M-13 52Q-71 10 -39 -66Q13 -51 13 9Q34 -42 104 -52Q108 37 -13 52Z"
                  fill={paint("leaf")}
                  stroke="#232917"
                  strokeWidth="7"
                />
                {textured && (
                  <path
                    d="M-13 52Q-71 10 -39 -66Q13 -51 13 9Q34 -42 104 -52Q108 37 -13 52Z"
                    fill={paint("grain")}
                  />
                )}
                <path d="M-24 64Q-1 23 79 -31M-7 37L-33 -39" fill="none" stroke="#232917" strokeWidth="5" />
                <path
                  d="M-38 -51Q-21 -43 -12 -17M24 1Q57 -31 88 -38"
                  fill="none"
                  stroke="#f4f399"
                  strokeWidth="5"
                  opacity="0.64"
                />
              </g>
            </g>
          </g>
        )}
      </>
    ),
    gem,
  };
}
