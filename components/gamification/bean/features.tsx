/* eslint-disable react/jsx-key -- indexed alternatives are never rendered as lists */
import type { BeanArt } from "./materials";
import { BEAN_RIG, fitBean } from "./rig";

export function features(art: BeanArt) {
  const {
    look,
    ns,
    paint,
    K,
    W,
    G,
    R,
    L,
    N,
    tint,
    wash,
    P,
    line,
    E,
    box,
    shine,
    fold,
    sew,
    hem,
    shade,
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
  } = art;
  function skinPattern(n: number) {
    const detail = [
      "",
      "#fff9cf",
      "#4d372a",
      "#35418a",
      "#ffca91",
      "#4f1745",
      "#fff3b6",
      "#fff6ff",
      "#577627",
      "#fffbd3",
      "#ae693f",
    ][n]!;
    if (!n) return null;
    return (
      <g opacity={n === 10 ? 0.9 : 0.72}>
        {n === 10 ? (
          <>
            {P("M61 37L109 37Q97 46 97 63C96 83 76 74 72 90Q50 102 61 37Z", detail)}
            {P("M145 44Q130 79 154 80Q162 93 178 94L177 39Z", K)}
            {P("M55 146Q89 149 86 168Q104 182 95 212H48Z", K)}
            {E(148, 172, 24, 27, detail)}
          </>
        ) : (
          rep(38, (i) => {
            const x = 62 + ((i * 67 + Math.sin(i) * 19 + 32) % 112),
              y = 51 + ((i * 47) % 151);
            if (y > 80 && y < 130 && x < 148) return null;
            return at(
              x,
              y,
              <>
                {E(0, 1, 2, 2.3, "#33171038")}
                {
                  [
                    null,
                    E(0, 0, 1.4, 3, detail),
                    box(-2, -3, 5, 6, 1, detail, N),
                    E(0, 0, 4, 4, detail),
                    line("M-5 2Q0 -3 5 1", detail, 2),
                    E(0, 0, 1.5, 2.5, detail),
                    E(0, 0, 2, 2, detail),
                    P(star, detail),
                    P("M0 3Q-5 -3 0 -5Q5 -3 0 3", detail),
                    P(star, detail),
                  ][n]
                }
                {shine("M-1 -1L0 -2", 0.78)}
              </>,
              i * 31,
              (n === 7 || n === 9 ? 0.44 : 0.88) * (0.82 + 0.19 * Math.sin(i)),
            );
          })
        )}
      </g>
    );
  }
  function eyes(n: number) {
    return rep(2, (i) =>
      at(
        ...((i ? BEAN_RIG.nearEye : BEAN_RIG.farEye) as readonly [number, number]),
        <>
          {
            [
              null,
              i ? (
                <>
                  {E(0, 0, 6.6, 9)}
                  {E(-2, -4, 2, 2, W)}
                </>
              ) : (
                line("M-8 2Q-1 -5 7 1", K, 3)
              ),
              line("M-8 2Q0 -10 8 2", K, 3.2),
              P(star, G, K, 1.5),
              P(heart, R, "#912a35"),
              <>{line("M-8 0Q0 8 8 0M-6 2L-9 5M-3 4L-4 7", K, 2)}</>,
              <>
                {E(0, 0, i ? 8 : 10, 10, W, K)}
                {E(-2, -1, 4.7, 6)}
                {E(-3, -3, 1.6, 1.6, W)}
              </>,
              <>
                {E(0, 1, 5.8, 7)}
                {E(-2, 0, 1.5, 1.5, W)}
                {line(i ? "M-8 -4L8 -10" : "M-8 -10L8 -4", K, 3)}
              </>,
              <>
                {E(0, 0, 8, 10, "#31415c", K)}
                {E(0, 5, 5.7, 3.5, "#84c6dc")}
                {E(-2, -4, 3.8, 3.6, W)}
                {E(4, -1, 1.7, 1.8, W)}
              </>,
              <>
                {E(0, 0, 7.6, 10, "#4c2c40")}
                {at(-1, -2, P("M0 -7Q0 0 6 0Q0 0 0 7Q0 0 -6 0Q0 0 0 -7", W))}
                {E(3, 5, 1.7, 1.7, W)}
              </>,
              <>
                {E(0, 0, 8, 8, "#654332", K)}
                {E(0, 0, 6.3, 6.3, N, "#b58d62", 0.8)}
                {rep(4, (j) => at(0, 0, E(-2.7, 2.7, 1.2, 1.2, K), 90 * j))}
                {line("M-3 -3L3 3M3 -3L-3 3", W, 2)}
              </>,
            ][n]
          }
          {[3, 4, 10].includes(n) && E(-3, -4, 1.3, 1.1, W)}
          {[1, 2, 5].includes(n) && (!i || n !== 1) && shine(n === 5 ? "M-6 4Q0 9 6 4" : "M-6 4Q0 -2 6 4", 1)}
        </>,
      ),
    );
  }
  function mouth(n: number) {
    return at(
      ...BEAN_RIG.mouth,
      <>
        {
          [
            null,
            line("M-10 -3Q0 9 10 -3", K, 2.7),
            <>
              {P("M-13 -5Q0 -3 13 -5C11 13 -11 13 -13 -5", K)}
              {E(0, 4, 6, 2.7, "#ff9080")}
            </>,
            <>
              {E(0, 0, 5.4, 6.3, K)}
              {E(0, 3.7, 2.8, 1.7, "#ed8774")}
            </>,
            line("M-8 1Q3 6 10 -4", K, 2.6),
            line("M-8 3Q-1 -5 8 3", K, 2.5),
            <>
              {P("M-11 -3Q0 2 11 -3Q2 10 -11 -3")}
              {P("M-1 1Q3 0 8 -1Q8 10 2 6Z", "#ff8190", K, 1.3)}
            </>,
            line("M-3 -5Q8 -2 1 0Q8 3 -4 5", K, 2.4),
            line("M-11 -2Q-7 7 0 0Q6 7 11 -2", K, 2.7),
            P("M-13 -5Q0 -2 13 -5Q1 14 -13 -5", W, K, 2),
            <>
              {E(-2, 0, 3.7, 3.2)}
              {line("M6 0L12 0M6 -4L10 -7", K, 1.8)}
            </>,
          ][n]
        }
        {[1, 2, 3, 4, 6, 8, 9].includes(n) &&
          shine(
            n === 3 ? "M-3 6Q0 8 3 6" : n === 2 || n === 6 || n === 9 ? "M-6 7Q0 10 6 7" : "M-5 4Q0 7 5 4",
            1.16,
          )}
      </>,
    );
  }
  function details(n: number) {
    if (n === 3)
      return at(
        106,
        104,
        <>
          {box(-9, -3.6, 18, 7.2, 3, "#dfa172", "#8d5438", 1)}
          {box(-3, -3.6, 6, 7.2, 1, "#ffdda5", N)}
          {rep(4, (i) => E(i % 2 ? 6 : -6, i < 2 ? -1 : 1, 0.54, 0.54, K))}
        </>,
        -8,
      );
    if (n === 10)
      return at(
        144,
        114,
        <>
          {P(heart, R, "#832e24", 1)}
          {shine("M-6 -4L-4 -5", 1.6)}
        </>,
        -18,
        0.56,
      );
    return rep(2, (i) =>
      at(
        i ? 144 : 74,
        115,
        [
          null,
          <>
            {E(0, 0, 1.5, 1.3, "#a55633")}
            {E(-4, -3, 1.3, 1.2, "#ae6635")}
            {E(4, -2, 1.3, 1.2, "#a55633")}
            {E(3, 3, 1, 1, "#8d462c")}
          </>,
          <g opacity=".55">
            {E(0, 0, 8.6, 4.6, "#f87577")}
            {line("M-4 0L-3 -2M0 0L1 -2", W, 1)}
          </g>,
          null,
          at(
            i ? 27 : -11,
            -5,
            <>
              {E(0, 0, 5, 8, N, K, 4)}
              {E(0, 0, 5, 8, N, wash(G, "gold"), 2.5)}
              {stud(0, -8, 1.85)}
            </>,
          ),
          at(0, 0, P(star, "#ffcc49", "#a76029", 1), 16, 0.67),
          at(0, 0, line("M-6 -2L5 1M-6 2L3 5", "#ad5033", 2), i ? -30 : 0),
          at(
            i ? 28 : -12,
            -4,
            <>
              {stud(0, -7, 2.5)}
              {line("M0 -6V1", G, 2)}
              {E(0, 3, 4.5, 5, W, "#8f6537")}
            </>,
          ),
          at(i ? -4 : 3, 1, line("M-11 0L11 -3M-10 3L10 5", K, 1.3), i ? 0 : 180),
          at(0, 0, flower, 0, 0.48),
        ][n],
      ),
    );
  }
  function facial(n: number, h: string) {
    if (!n) return null;
    const dark = tint(h, -0.64),
      hi = tint(h, 0.36);
    const fur = (d: string, x: number, y: number, width: number, height: number) => (
      <>
        <g transform="translate(.5 1.7)" opacity=".34">
          {P(d, "#472611")}
        </g>
        {textile(d, h, dark, 1.05)}
        <clipPath id={ns + "beard"}>
          <path d={d} />
        </clipPath>
        <g clipPath={paint("beard")}>
          {rep(27, (i) => {
            const xx = x + width * (i / 26),
              dir = width * (i / 26 - 0.5);
            return (
              <g opacity={i % 2 ? 0.5 : 0.65}>
                {line(
                  "M" +
                    xx +
                    " " +
                    (y + Math.sin(i * 2) * 4) +
                    "q" +
                    -dir * 0.23 +
                    " 4 " +
                    -dir * 0.43 +
                    " " +
                    height,
                  i % 2 ? hi : dark,
                  i % 3 ? 0.61 : 1.3,
                )}
              </g>
            );
          })}
        </g>
      </>
    );
    const handle = "M0 -6C-5 -13 -11 -5 -17 -8Q-16 -2 -10 -3Q-7 -3 0 -6C10 -1 16 -3 17 -8Q13 -5 9 -8Q4 -11 0 -6Z";
    const d = [
      N,
      N,
      "M-16 1Q-11 11 0 9Q13 10 16 1L14 12Q10 20 0 18Q-12 19 -14 12Z",
      "M-34 -7Q-27 7 -16 6Q0 13 15 6Q27 8 34 -8Q36 10 23 16L19 15Q12 21 3 20L0 22L-6 20Q-18 19 -22 15L-25 16Q-36 10 -34 -7Z",
      "M-33 -8C-27 16 24 18 34 -9Q36 1 26 10Q5 25 -21 13Q-34 7 -33 -8Z",
      handle,
      "M-32 -7Q-26 9 -14 7Q0 13 14 7Q28 9 32 -7Q35 5 30 13L28 11Q26 18 18 21L18 17Q12 25 2 29L-2 25L-9 26Q-28 21 -31 8L-33 10Q-35 1 -32 -7Z",
      "M-7 8Q0 10 7 8Q5 15 0 17Q-5 16 -7 8Z",
      "M-42 -31Q-45 -12 -39 1L-33 4Q-37 -10 -35 -31ZM54 -32Q59 -17 53 0L44 4Q48 -11 46 -28Z",
      "M-17 -3Q-11 -13 0 -9Q13 -12 17 -3Q8 -3 0 -6Q-9 -3 -17 -3Z",
      "M-16 -4Q-6 -13 0 -7Q6 -13 16 -4L0 -6ZM-10 8Q0 12 10 8Q8 17 0 21Q-8 17 -10 8Z",
    ][n];
    return at(
      106,
      116,
      n === 1 ? (
        <g opacity=".78">
          {rep(38, (i) =>
            at(
              (i % 19) * 2.6 - 23,
              (i > 18 ? 11 : 8) - Math.pow((i % 19) - 9, 2) * 0.048 + Math.sin(i) * 1.2,
              line("M0 0L-.5 1.4", h, 1.1),
              i * 2 - 20,
            ),
          )}
        </g>
      ) : (
        <>
          {fur(d, n === 8 ? -46 : -36, -10, n === 8 ? 110 : 72, 38)}
          {n === 5 && shine("M-15 -7Q-9 -6 -7 -9M2 -7Q6 -11 11 -8")}
          {n === 8 && <>{line("M-42 -19L-40 -6M51 -22L50 -8", hi, 0.82)}</>}
        </>
      ),
    );
  }

  function hairstyle(n: number, h: string, shade: string, back: boolean) {
    if (!n) return null;
    const hi = tint(h, 0.35),
      s = tint(h, -0.64),
      mass = (d: string) => (
        <>
          {textile(d, h, s, 1.56)}
          <clipPath id={ns + (back ? "long" : "fringe")}>
            <path d={d} />
          </clipPath>
          <g clipPath={paint(back ? "long" : "fringe")}>
            {rep(23, (i) => {
              const x = 41 + i * 7;
              const sweep = n === 1 || n === 9 || n === 7;
              return (
                <g opacity={i % 3 ? 0.38 : 0.69}>
                  {line(
                    sweep ? "M" + x + " 24q12 21 -12 34t-13 44" : "M115 35Q" + x + " 40 " + x + " 87t3 84",
                    i % 2 ? hi : s,
                    i % 3 ? 0.72 : 1.2,
                  )}
                </g>
              );
            })}
          </g>
        </>
      );
    const curl = (x: number, y: number, r: number) => (
      <>
        {E(x, y, r, r, shade, s, 1)}
        {at(
          x,
          y,
          <>
            {line("M-7 2Q-7 -6 1 -7Q6 -7 6 -2", hi, 1.1)}
            {line("M8 -1Q8 7 2 7Q-4 7 -3 3", s, 0.88)}
            {shine("M-6 -3L-3 -6")}
          </>,
          x * 2,
          r / 10,
        )}
      </>
    );
    if (back) {
      if ([5, 10].includes(n))
        return (
          <>
            {mass(
              n === 5
                ? "M50 106Q46 38 114 36Q188 32 186 110Q145 137 50 106Z"
                : "M43 151Q36 31 114 33Q207 33 197 158Q122 180 43 151",
            )}
            {n === 10 &&
              rep(14, (i) => curl((i % 2 ? 184 : 55) + Math.sin(i) * 5, 72 + Math.floor(i / 2) * 13, 16))}
          </>
        );
      if ([4, 6].includes(n))
        return rep(2, (j) =>
          rep(n === 4 ? 1 : 3, (k) =>
            rep(8, (i) =>
              at(
                (j ? 165 : 67) + (j ? 1 : -1) * (k * 4 + i * 1.35 + Math.min(6, i * 3)),
                71 + i * 8 - k * 3,
                <>
                  {E(0, 0, 6, 8, i === 7 ? G : shade, s, 1)}
                  {line("M-3 -1L1 2", hi, 1.1)}
                </>,
                n === 4 ? (i % 2 ? -38 : 38) : 0,
              ),
            ),
          ),
        );
      if (n === 3 && fitBean(look).openCrown)
        return (
          <>
            {rep(2, (i) =>
              rep(9, (j) => curl((i ? 166 : 70) + 15 * Math.cos(0.7 * j), 44 + 14 * Math.sin(0.7 * j), 13)),
            )}
            {curl(70, 44, 18)}
            {curl(166, 44, 18)}
          </>
        );
      if (n === 9 && fitBean(look).openCrown)
        return (
          <>
            {curl(121, 33, 24)}
            {line("M101 48Q117 39 142 46", G, 5)}
          </>
        );
      return null;
    }
    const fringe = "M62 91C60 58 76 35 117 36C155 35 176 59 174 92Q157 67 120 68Q90 63 62 91Z";
    const waves = () => (
      <>
        {mass("M63 94Q58 42 103 41Q150 16 171 85Q149 78 141 59Q111 84 86 77Q72 78 63 94Z")}
        {line("M82 60Q97 47 125 44M96 67Q121 66 141 48", hi, 2)}
      </>
    );
    const curls = () => (
      <>
        {mass(fringe)}
        {rep(17, (i) => curl(68 + i * 6.15, 72 - 24 * Math.sin(i * 0.195) + (i % 2) * 7, 10))}
      </>
    );
    if (!fitBean(look).openCrown) {
      const brim = [
        "",
        "Q111 61 62 94Z",
        "Q111 67 62 94Z",
        "Q134 74 118 73Q80 70 62 94Z",
        "Q108 65 62 94Z",
        "L159 108L147 76L88 79L69 105L59 105Z",
        "Q111 61 62 94Z",
        "L145 73L137 82L111 70L92 79L77 76L62 94Z",
        "L146 82L125 80L120 74L115 81L75 82L62 94Z",
        "Q147 64 128 78Q102 85 62 94Z",
        "Q111 63 62 94Z",
      ][n];
      return (
        <>
          {mass("M62 94Q63 59 91 54L141 54Q174 65 174 94" + brim)}
          {[2, 6, 10].includes(n) &&
            rep(9, (i) => curl(69 + i * 12, 72 + 2 * Math.sin(i * 2.4), n === 6 ? 6.8 : 8.6))}
        </>
      );
    }
    const items = [
      null,
      waves(),
      curls(),
      <>
        {mass(fringe)}
        {hem("M116 39Q111 48 113 65", 1.4)}
      </>,
      <>
        {mass(fringe)}
        <g clipPath={paint("fringe")}>
          {rep(12, (i) => line("M114 39Q" + (71 + i * 8) + " 42 " + (65 + i * 9) + " 85", hi, 0.96))}
        </g>
      </>,
      mass("M52 108Q50 39 108 36Q176 28 182 111L156 105L146 71L99 77L92 67L91 77L71 77L67 108Z"),
      <>
        {mass(fringe)}
        {rep(11, (i) =>
          at(
            68 + i * 9.8,
            66 - Math.sin(i * 0.313) * 11,
            <>
              {E(0, 0, 6.8, 16, shade, s, 1)}
              {shine("M-4 2Q-5 -8 0 -12")}
              {line("M-3 9Q1 5 4 6", s, 0.76)}
            </>,
            23 - i * 4.3,
          ),
        )}
      </>,
      <>
        {mass(
          "M64 89Q65 67 54 52L79 59Q79 38 72 29L102 44Q101 27 110 14Q114 34 126 43Q143 32 151 24L150 49Q167 48 178 39Q169 58 168 87Q149 72 139 64L111 73L95 64Z",
        )}
        {line("M88 47L101 60M116 39L115 61M156 59L164 54", hi, 2)}
      </>,
      mass("M63 94Q58 35 115 37Q174 34 175 94L152 77H131L124 61L121 77H98L95 69L92 77H71Z"),
      waves(),
      <>
        {mass(fringe)}
        {rep(8, (i) => curl(68 + i * 13, 73 - 20 * Math.sin(0.45 * i), 12))}
      </>,
    ][n];
    return items;
  }
  function hats(n: number, c: string) {
    if (n < 2) return null;
    const edge = tint(c, -0.63),
      hi = tint(c, 0.38),
      lo = tint(c, -0.27),
      cloth = (d: string, v = c) => textile(d, v, tint(v, -0.63), 1.55);
    const cap = "M62 70C66 38 85 25 116 26C152 26 166 46 172 76Q124 55 62 70Z";
    const bill = "M62 62Q111 50 170 67L174 81C138 70 111 69 78 76Q38 84 39 78Q41 73 62 62Z";
    const band = "M63 58C83 51 137 51 170 62L174 79Q119 64 61 75Z";
    const horn = "M71 54C73 35 78 21 97 26Q116 32 135 26Q160 21 165 62Z";
    switch (n) {
      case 2:
        return (
          <>
            {cloth(cap)}
            {shine("M68 54Q78 31 110 28", 1.85)}
            {["M113 28Q86 34 85 59", "M116 28Q136 34 141 61", "M123 28Q155 39 159 65"].map((d) => (
              <g key={d}>
                {hem(d, 1.1)}
                <g transform="translate(2 0)">{sew(d, "#e8d7a0", 0.48)}</g>
              </g>
            ))}
            {E(116, 26, 6, 3, lo, edge)}
            {shine("M112 25L116 24.7")}
            {rep(2, (i) => stud(i ? 150 : 81, i ? 46 : 44, 1.45))}
            {emblem(110, 44, 0.97)}
            {P("M39 78Q42 86 64 83L69 70Z", lo, edge)}
            {cloth(bill)}
            {sew("M45 77Q84 56 166 76")}
            {shine("M44 76Q57 64 78 62Q110 55 142 63", 1.56)}
            {fold("M117 60Q147 62 169 68L173 79Q151 72 143 71Z")}
          </>
        );
      case 3:
        return (
          <>
            {cloth(
              "M66 67C37 66 37 21 71 28C81 3 111 6 120 21C133 2 165 10 166 31C196 22 204 64 168 72Z",
              "#fff5d9",
            )}
            {fold(
              "M73 27Q61 28 55 39Q63 33 72 35Q80 27 79 23ZM120 21Q114 29 117 40Q119 23 134 16ZM166 31Q165 39 160 42Q171 32 180 35M48 50Q50 59 79 54L158 52Q191 59 191 40Q198 67 157 68L76 62Q51 65 48 50",
              "#8c633b55",
            )}
            {shine("M50 42Q53 31 66 31M79 25Q87 9 106 15M129 17Q145 6 158 23", 2.7)}
            {rep(6, (i) =>
              at(
                70 + i * 17,
                55,
                <>
                  {fold("M-3 -16Q-5 -1 1 5L5 4Z", "#7b48254f")}
                  {shine("M-4 -10Q-4 -4 0 2")}
                </>,
                (i - 2) * 11,
              ),
            )}
            {cloth(band, "#fff8dc")}
            {paintStroke("M63 69Q117 60 172 73", c, 2.8)}
            {sew("M66 60Q106 49 166 63", "#98774b")}
            {emblem(147, 65, 0.72)}
          </>
        );
      case 4:
        return (
          <>
            {rep(12, (i) => E(116 + 12 * Math.cos(i * 0.52), 25 + 11 * Math.sin(i * 0.52), 6, 6, c, edge, 0.65))}
            {E(116, 24, 13, 13, hi)}
            {cloth(cap)}
            <clipPath id={ns + "ribs"}>
              <path d={cap} />
            </clipPath>
            <g clipPath={paint("ribs")}>
              {rep(12, (i) => {
                const x = 69 + i * 8.5;
                return hem("M" + (103 + i * 2.5) + " 30Q" + (x + 0.7 * (x - 115)) + " 47 " + x + " 69", 1.7);
              })}
            </g>
            {cloth("M60 60Q103 47 172 62Q178 72 174 83Q123 70 59 81Q55 73 60 60Z", lo)}
            {rep(25, (i) =>
              at(62 + i * 4.5, 70 - 6 * Math.sin(0.128 * i), line("M0 -8L0 8", "#fff4cf44", 1), (12 - i) * 0.84),
            )}
            {sew("M60 78Q112 66 173 80")}
            {box(95, 57, 24, 15, 2, "#e2ab69", edge)}
            {at(106, 66, sprig, 0, 0.66)}
          </>
        );
      case 5:
        return (
          <>
            {cloth("M68 62L81 33Q118 20 156 35L169 65Z")}
            {shine("M75 51L83 35Q110 26 136 32", 2)}
            {hem("M98 31L94 57M142 32L146 60", 1.1)}
            {stud(153, 46, 1.55)}
            {stud(147, 45, 1.55)}
            {paintStroke("M74 51Q111 43 162 55", lo, 6)}
            {P("M44 81Q54 90 64 89L71 71L161 74L173 94Q187 93 194 85Q113 46 44 81Z", lo, edge)}
            {cloth("M71 55Q107 45 164 58L194 86C164 76 103 60 44 81Q57 65 71 55Z")}
            {rep(3, (i) => (
              <g transform={"translate(0 " + i * 3 + ")"}>
                {sew("M" + (65 - i * 4) + " 64Q118 49 " + (171 + i * 4) + " 68")}
              </g>
            ))}
            {shine("M49 78Q66 56 85 55", 1.6)}
            {at(95, 47, sprig, -9, 0.8)}
          </>
        );
      case 6:
        return (
          <>
            {textile("M68 71L61 30L88 47L111 14L137 46L166 27L161 75Q117 60 68 71Z", "#efaf32", "#784317")}
            {P("M65 36L89 53L111 21L134 51L163 33L138 60L111 31L91 59Z", "#fff19b")}
            {pinstripe("M69 65Q109 55 162 69", 9)}
            {rep(3, (i) => stud([61, 111, 166][i], [30, 14, 27][i], 5))}
            {rep(5, (i) => E(78 + i * 18, 64 - 3 * Math.sin(0.8 * i), 2.7, 3.4, c, edge, 0.85))}
            {P("M111 32L121 45L111 56L101 45Z", c, K)}
            {fold("M111 34V46L103 45Z", "#fffbc595")}
          </>
        );
      case 7:
        return (
          <>
            {cloth(band)}
            {sew("M64 60Q106 50 168 64")}
            {pinstripe("M64 66Q117 56 170 71", 2.7)}
            {P("M34 83Q41 90 66 84Q90 76 151 70Q87 52 34 83", lo, edge)}
            {cloth("M62 64Q99 54 155 71Q93 69 57 82Q29 92 34 81Q37 75 62 64Z")}
            {shine("M37 81Q56 64 98 64", 1.8)}
            {sew("M45 82Q76 67 132 69")}
            {emblem(150, 67, 0.82)}
          </>
        );
      case 8:
        return (
          <>
            {cloth("M59 80Q60 26 112 25Q171 20 176 83Q125 62 59 80Z", look.dyes.hat === 2 ? "#e24748" : c)}
            {rep(16, (i) =>
              at(
                74 + (i % 6) * 15 + 3 * (i % 2) + (i > 11 ? 13 : 0),
                62 - Math.floor(i / 6) * 12 + Math.sin(i) * 3,
                <>
                  {E(0, 0, 2.1, 3.2, "#91241f")}
                  {E(-0.3, 0.8, 1.4, 2.55, "#ffde82")}
                </>,
                ((i % 6) - 3) * 5,
              ),
            )}
            {rep(5, (i) => at(115, 30, leaf, -123 + i * 56, 1.54))}
            {paintStroke("M114 29L120 12", L, 4)}
            {shine("M67 59Q75 39 96 33", 2.6)}
            {sew("M62 77Q112 60 173 79")}
          </>
        );
      case 9:
        return (
          <>
            {paintStroke("M63 87Q101 11 173 84", c, 8)}
            {sew("M64 87Q101 11 173 84")}
            {at(
              140,
              47,
              <>
                {cloth("M-3 4L-19 28L-6 23L0 30L3 5L10 28L16 22L26 25L5 2Z", lo)}
                {cloth("M0 0C-29 -36 -39 -12 -33 10Q-28 27 0 0C30 24 37 9 31 -10Q28 -31 0 0Z")}
                {fold("M-28 -4L-3 0L-27 8Q-17 0 -28 -4M27 -9L3 0L26 3Q14 -2 27 -9")}
                {E(0, 0, 8, 10, c, edge)}
                {shine("M-30 3Q-34 -19 -19 -13M13 -9Q29 -23 30 -7", 1.7)}
                {stud(0, 0, 4)}
              </>,
              23,
            )}
          </>
        );
      case 10:
        return (
          <>
            {cloth(horn, "#bf7c3c")}
            {fold("M83 32Q99 41 115 38T150 32Q142 46 116 45Q94 45 83 32")}
            {shine("M75 50Q78 25 94 28", 1.8)}
            {paintStroke("M73 52Q115 47 163 56", c, 9)}
            {sew("M74 54Q115 49 162 58")}
            {P("M34 52Q39 90 64 84L68 66L166 66L172 86Q193 90 201 54Q165 81 125 60Q78 84 34 52Z", "#8d5729", K)}
            {cloth(
              "M34 52Q53 70 76 61Q113 47 164 65Q182 71 201 54C185 96 146 72 112 71C86 69 49 96 34 52Z",
              "#d89143",
            )}
            {shine("M38 57Q56 72 77 62Q112 50 156 64", 1.75)}
            {sew("M42 64Q55 81 85 71Q111 63 149 72Q181 82 193 66")}
            {at(110, 55, P(star, G, K), 0, 1.11)}
            {stud(110, 55, 2.6)}
          </>
        );
      case 11:
        return (
          <>
            {shade(119, 45, 13, 4)}
            {paintStroke("M118 46Q116 31 127 18", c, 3.2)}
            {at(121, 31, leaf, 7, 2.17)}
            {at(118, 39, leaf, -98, 1.97)}
            {E(136, 22, 2, 3, "#ebffe7")}
            {shine("M99 19Q96 28 110 33", 1.35)}
          </>
        );
    }
  }
  function eyewear(n: number, c: string) {
    if (n < 2) return null;
    const lens = "#9eeafa24",
      dark = "#253447f8",
      rim = wash(c, "band");
    if (n === 6)
      return (
        <>
          {E(129, 100, 14, 14, lens, rim, 3)}
          {shine("M119 93Q124 86 132 87")}
          {sew("M143 98Q164 126 143 146", "#bf8631", 2.6)}
          {stud(143, 146, 2)}
        </>
      );
    if (n === 7)
      return (
        <>
          {paintStroke("M65 94L71 95M147 95Q159 94 168 90", c, 5)}
          {box(64, 85, 88, 28, 10, dark, rim, 4)}
          {shine("M66 93Q69 85 78 86L141 86")}
          {line("M80 104L92 91M126 105L138 93", "#8afcf4c0", 2.4)}
        </>
      );
    return (
      <>
        {!art.isolated && shade(108, 109, 49, 9, 0.54)}
        {paintStroke("M65 94L72 97M97 98Q106 93 115 98M142 97Q156 96 168 91", c, 2)}
        {rep(2, (i) =>
          at(
            i ? 129 : 84,
            99 + i,
            <>
              {
                [
                  null,
                  null,
                  P("M-16 -7Q-13 -14 13 -10Q20 5 7 13Q-12 19 -16 -7Z", dark, G, 2.4),
                  box(-15, -11, 30, 23, 4, lens, rim, 3.6),
                  <g transform={i ? "scale(-1 1)" : undefined}>
                    {P("M-18 -14Q-8 -10 12 -8Q18 -2 10 9Q-16 18 -18 -14Z", lens, rim, 3.6)}
                  </g>,
                  at(0, 0, P(heart, "#ca3e6288", rim, 2), 0, 1.53),
                  null,
                  null,
                  P("M-14 0Q4 1 14 -2Q12 16 0 15Q-14 15 -14 0Z", lens, rim, 2.5),
                  at(0, 0, P(star, "#4b286fdf", G, 1.6), 0, 1.75),
                  <>
                    {box(-15, -11, 30, 23, 9, lens, rim, 3)}
                    {line("M-17 -9L15 -9", c, 5)}
                    {E(-12, -9, 1.4, 1.4, G)}
                  </>,
                  E(0, 0, 14, 14, dark, rim, 2.5),
                ][n]
              }
              {n !== 8 && (
                <>
                  {line("M-10 -2L-6 -6M-7 -1L-5 -3", "#ffffffa5", 1.5)}
                  {shine("M-10 -8Q-6 -10 1 -9", 0.9)}
                </>
              )}
              {stud(i ? 14 : -14, n === 8 ? 1 : -3, 1.14)}
            </>,
            0,
            i ? 1 : 0.91,
          ),
        )}
      </>
    );
  }

  return { skinPattern, eyes, mouth, details, facial, hairstyle, hats, eyewear };
}
