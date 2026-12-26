import { Fragment, type ReactNode } from "react";
import { OVERALLS } from "@/lib/beanAvatar";
import type { BeanArt } from "./materials";
import { BEAN_RIG, fitBean } from "./rig";

export function garments(art: BeanArt) {
  const {
    look,
    tint,
    K,
    W,
    G,
    N,
    textile,
    box,
    sew,
    line,
    P,
    E,
    shade,
    at,
    rep,
    fold,
    shine,
    hem,
    paintStroke,
    pinstripe,
    stud,
    star,
    sprig,
    leaf,
    flower,
    grain,
    emblem,
  } = art;
  const fit = fitBean(look);
  function back() {
    if (!fit.outerwear) return null;
    const color = art.c("top");
    const edge = tint(color, -0.65);
    if (look.top === 5)
      return (
        <>
          {textile("M53 130C31 109 40 89 69 92L166 88C200 82 209 111 181 137Z", color, edge, 1.7)}
          {fold("M46 105Q54 93 69 98L169 94Q197 91 195 111L178 134L56 127Z")}
          {shine("M44 110Q42 96 65 94M176 90Q187 89 193 98", 1.8)}
        </>
      );
    if (look.top === 8)
      return (
        <>
          {textile("M61 126Q37 106 50 89Q56 81 72 86L159 83C197 65 210 104 179 130Z", color, edge, 1.7)}
          {fold("M51 99Q54 88 69 91L171 87Q193 79 193 107L178 126L58 123Z")}
          {shine("M49 98Q50 86 62 87M173 82Q187 79 193 89", 2)}
        </>
      );
    return null;
  }

  // Letterman jacket with contrast sleeves, striped ribbing and a raised team patch.
  function varsity(c: string) {
    const edge = tint(c, -0.66),
      rib = tint(c, -0.38);
    const field =
      "M61 111C81 130 116 140 166 111L181 122Q185 165 178 172Q173 180 108 179Q62 178 58 171Q54 164 58 160Q54 149 61 111Z";
    const band = "M60 168Q97 185 178 168L177 181Q112 198 60 180Z";
    const neck = "M61 111Q75 124 106 129Q137 126 161 107Q166 107 169 114C155 130 125 138 106 139Q76 136 57 119Z";
    const pocket = (x: number, y: number, rotation: number) =>
      at(
        x,
        y,
        <>
          {line("M-8 0H8", edge, 6)}
          {line("M-8 0H8", W, 3.4)}
          {line("M-7 -1H7", rib, 0.8)}
          {sew("M-7 4H7", W, 0.65)}
        </>,
        rotation,
      );
    return (
      <>
        {textile(band, rib, edge, 1.55)}
        {line("M62 176Q111 192 175 176", "#fff7dfb8", 1.7)}
        {textile(field, c, edge, 1.5)}
        {fold(
          "M58 157Q66 168 95 173Q84 177 61 168L72 175Q53 174 58 157ZM152 139Q155 156 126 174L141 169Q129 175 110 178Q144 177 163 174L173 150Z",
        )}
        {shine("M61 137Q60 153 68 159M75 171Q82 176 97 176M113 177Q127 176 134 172", 1.5)}
        {hem("M63 119Q62 133 58 143M156 118Q143 146 156 160", 2)}
        {sew("M65 124Q65 137 60 146M154 119Q141 145 153 159")}
        {pocket(78, 161, 49)}
        {pocket(133, 165, -46)}
        {textile("M99 134Q96 158 99 188Q105 190 111 188Q108 164 111 135Z", c, edge, 1)}
        {rep(4, (i) => stud(i === 1 || i === 2 ? 104 : 105, 144 + i * 12.7, 2.4))}
        {shade(107, 138, 39, 6, 0.7)}
        {textile(neck, rib, edge, 1.5)}
        {line("M62 116Q78 129 106 132Q142 128 162 111M62 120Q80 132 106 136Q142 132 162 115", W, 1.65)}
        {at(
          132,
          147,
          <>
            {shade(0, 5, 15, 11)}
            {P(star, W, edge, 3.6)}
            {P(star, G, W, 2)}
            {at(0, 0, line(star, "#954717", 0.8), 0, 0.77)}
            {shine("M-7 -2H-2L0 -7", 1.15)}
          </>,
          -9,
          1.22,
        )}
      </>
    );
  }

  function varsitySleeve(c: string, front: boolean) {
    const edge = tint(c, -0.63),
      leather = "#f4dfb9";
    const cuff = front ? "M154 150Q174 158 193 149L191 162Q177 171 157 164Z" : "M43 142L64 151V160Q52 161 43 155Z";
    const sleeve = front
      ? "M161 113C180 98 195 127 194 143Q199 148 192 154Q169 164 154 155Q150 149 153 145C150 135 152 122 161 113Z"
      : "M66 112Q52 112 43 132Q40 138 42 141Q36 151 63 154Z";
    return (
      <>
        {textile(cuff, tint(c, -0.3), edge, 1.45)}
        {line(
          front
            ? "M157 157Q175 164 191 156M158 161Q175 168 190 160"
            : "M44 149Q50 154 61 154M45 153Q50 158 62 158",
          W,
          1.65,
        )}
        {P(sleeve, leather, "#5f412b", 1.6)}
        {fold(
          front
            ? "M153 143Q166 153 183 146Q176 153 161 150Q169 155 187 152L179 157Q150 162 153 143"
            : "M42 140Q49 146 60 144L57 151Q45 151 42 140",
          "#57230345",
        )}
        {line(front ? "M156 130Q171 138 189 129M155 136Q173 144 191 135" : "M48 128L59 133M45 134L57 139", c, 3.1)}
        {line(front ? "M159 133Q169 137 182 134" : "M48 131L59 136", W, 1.5)}
        {shine(front ? "M156 126Q164 106 176 114M157 143Q162 147 170 147" : "M45 140Q47 128 57 120", 2.45)}
        {sew(front ? "M155 151Q170 162 192 151" : "M44 146L57 152", "#80572c", 0.75)}
      </>
    );
  }
  // A slicker hangs away from the sides. The storm flap overlaps the zipper
  // and reflective tape follows the lower edge.
  function raincoat(c: string) {
    const edge = tint(c, -0.66),
      highlight = tint(c, 0.3),
      trim = tint(c, -0.22);
    const body =
      "M62 106Q81 129 106 132Q141 128 168 104Q177 110 180 129C181 158 186 172 191 190Q157 202 113 201L105 195L100 201Q60 200 46 190C53 173 58 134 56 117Z";
    const flapPocket = (x: number, y: number, angle: number) =>
      at(
        x,
        y,
        <>
          {shade(1, 9, 19, 14, 0.7)}
          {P("M-13 -1H13L12 13Q10 19 0 18Q-13 18 -13 13Z", c, edge, 1.2)}
          {sew("M-10 3V13Q0 18 10 13V3")}
          {fold("M-13 4Q0 15 13 4V0H-13Z")}
          {P("M-14 -5H14L13 2Q0 12 -14 2Z", highlight, edge, 1.2)}
          {shine("M-12 0V-3H8", 1.8)}
          {stud(0, 3, 2)}
        </>,
        angle,
      );
    const clasp = (y: number) =>
      at(
        104,
        y,
        <>
          {shade(0, 1, 13, 6)}
          {box(-9, -2.7, 18, 5.4, 2, "#89512b", edge, 1)}
          {box(-6, -1.4, 15, 2.8, 1.4, G, "#65411c", 0.7)}
          {stud(8, 0, 2.25)}
        </>,
      );
    return (
      <>
        <g transform={fit.tuck ? "translate(0 18.9) scale(1 .85)" : undefined}>
          {P(body, c, edge, 1.8)}
          {fold(
            "M56 142L60 171Q65 184 96 189Q70 190 54 180ZM150 136Q161 176 120 185Q152 184 161 171Q160 178 154 182L189 175L179 131Z",
          )}
          {line("M62 133Q60 156 55 174", "#fffce28c", 3.2)}
          {shine("M70 135Q66 140 66 151M115 145V154M118 161V175", 1.6)}
          {line("M51 187Q74 195 102 194M111 194Q158 194 186 187", "#fff3cba0", 3.5)}
          {P("M99 132L108 130Q106 167 111 199L105 195L100 201Q96 165 99 132Z", trim, edge, 1.15)}
          {line("M102 135Q100 163 104 193", highlight, 2.1)}
          {clasp(147)}
          {clasp(164)}
          {clasp(181)}
          {flapPocket(76, 162, 8)}
          {flapPocket(137, 162, -9)}
        </g>
        {shade(106, 138, 43, 12, 0.7)}
        {P("M58 93Q67 93 77 115Q85 123 106 131L96 145Q73 139 56 123L48 105Q48 96 58 93Z", highlight, edge, 1.5)}
        {P(
          "M106 131Q147 125 166 94Q172 83 190 92L192 109Q170 110 157 128Q144 143 120 145Z",
          highlight,
          edge,
          1.55,
        )}
        {fold(
          "M50 105Q65 122 97 136Q69 130 56 123ZM181 95Q170 99 163 111Q153 127 115 133Q154 125 158 125Q172 108 190 106Z",
        )}
        {line("M53 104Q53 95 60 97Q64 98 68 104M116 132Q152 125 164 105M166 101Q173 89 184 94", "#fffbe3b0", 2.3)}
      </>
    );
  }
  function raincoatSleeve(c: string, front: boolean) {
    const edge = tint(c, -0.66),
      trim = tint(c, -0.24);
    const sleeve = front
      ? "M164 110C173 101 188 117 192 134L197 159Q174 171 151 161C154 145 147 125 164 110Z"
      : "M63 108Q44 114 37 148Q42 155 63 156L71 117Z";
    return (
      <>
        {P(sleeve, c, edge, 1.6)}
        {fold(
          front
            ? "M154 139Q159 152 187 147Q160 154 152 149L153 146ZM189 128Q189 146 181 151L194 146Z"
            : "M41 137Q48 142 54 139L51 146L40 144Z",
        )}
        {line(front ? "M156 151Q172 157 192 150" : "M41 141Q49 146 58 145", "#fff4d2e6", 4.8)}
        {P(
          front
            ? "M152 155Q175 163 196 154L197 161Q177 171 151 162Z"
            : "M38 144Q45 150 61 149L60 156Q46 156 37 150Z",
          trim,
          edge,
          1.2,
        )}
        {line(front ? "M156 137Q155 121 168 112M171 111L174 112" : "M44 135L48 126", "#fffae6ac", 2.6)}
        {front && (
          <>
            {stud(162, 161, 2)}
            {emblem(173, 133, 0.93)}
            {shine("M181 118Q187 127 188 134", 1.7)}
          </>
        )}
      </>
    );
  }
  // Cargo pockets project beyond the hips. The asymmetric flaps and side
  // gussets follow Bean's three-quarter turn.
  function cargos(c: string, waist: string, belt: ReactNode) {
    const edge = tint(c, -0.68),
      lo = tint(c, -0.21),
      hi = tint(c, 0.22);
    const legs = waist + "Q188 183 180 197C171 212 139 212 111 211Q70 211 59 197Q52 184 59 166Z";
    const pouch = (x: number, y: number, angle: number, flip: boolean) =>
      at(
        x,
        y,
        <g transform={flip ? "scale(-1 1)" : undefined}>
          {textile("M-16 -8H13L18 -3L18 10L13 13H-12Q-16 11 -16 8Z", lo, edge, 1.4)}
          {textile("M-15 -8H13L12 12H-11Q-15 10 -15 7Z", c, edge, 1.1)}
          {fold("M-14 -6H12V3Q0 11 -14 4Z")}
          {sew("M-12 0V8Q-12 10 -9 10H10V1")}
          {hem("M-3 -2V9M2 -2V10", 1)}
          {textile("M-16 -9Q-3 -6 14 -10L14 -3Q3 6 -16 0Z", hi, edge, 1.2)}
          {shine("M-13 -6Q0 -4 11 -7")}
          {stud(0, 0, 2.15)}
        </g>,
        angle,
        flip ? 0.89 : 1,
      );
    const lowered = fit.topOverWaist;
    return (
      <>
        {textile(legs, c, edge, 1.55)}
        {fold("M59 184Q76 205 110 206Q156 207 181 189Q177 204 145 208Q88 214 62 197Z")}
        {sew("M68 196Q99 216 165 200", "#ffe0a780", 0.85)}
        {belt}
        {pouch(66, lowered ? 193 : 189, 9, true)}
        {pouch(169, lowered ? 194 : 191, -8, false)}
      </>
    );
  }

  // Brushed fleece, with an open hood crossing in front and metal-tipped cords.
  function hoodie(c: string) {
    const edge = tint(c, -0.65),
      rib = tint(c, -0.16),
      light = tint(c, 0.14);
    const body =
      "M59 114Q77 132 106 133Q142 132 172 108Q184 130 185 166Q186 177 175 181Q124 198 64 182Q51 176 55 164Q51 157 55 145Z";
    const pocket = "M83 158Q105 160 128 157Q128 165 143 170L143 178Q106 184 69 177L69 169Q81 167 83 158Z";
    const cord = (x: number, angle: number) =>
      at(
        x,
        139,
        <>
          {E(0, 0, 3.2, 3.3, G, edge, 1.1)}
          {E(0, 0, 1.85, 1.85, edge)}
          {line("M1 1Q-1 6 2 14", "#24150688", 3.1)}
          {line("M0 0Q-2 5 1 14", W, 2.5)}
          {box(-0.48, 12, 3, 4.5, 1, G, "#5d3818", 0.8)}
          {shine("M.35 13v2", 0.7)}
        </>,
        angle,
        fit.tuck ? 0.86 : 1,
      );
    return (
      <>
        <g transform={fit.tuck ? "translate(0 21) scale(1 .85)" : undefined}>
          {textile("M61 170Q105 182 175 169L175 185Q123 201 64 188Z", rib, edge, 1.6)}
          {rep(24, (i) => {
            const x = 66 + i * 4.5;
            const y = 186 - (x - 113) ** 2 * 0.0019;
            return at(x, y, hem("M0 -4V5", 0.86), (112 - x) / 11);
          })}
          {textile(body, c, edge, 1.65)}
          {fold(
            "M54 148Q58 165 77 166Q63 166 60 164Q62 170 75 174Q58 172 56 167Q57 178 78 182L64 182Q51 176 55 164Q51 157 54 148ZM154 134Q151 153 134 161Q150 158 153 151Q151 165 139 168Q150 168 157 162L175 181L184 164L179 128Z",
          )}
          {shine("M59 132Q53 156 64 160M60 145Q61 156 72 160M137 157Q146 153 148 146", 1.4)}
          {shade(107, 177, 41, 9, 0.67)}
          {textile(pocket, light, edge, 1.25)}
          {sew("M72 175Q104 181 140 176", "#ffe0a796")}
          {hem("M85 159Q84 167 71 171M126 159Q128 167 141 172", 2)}
          {fold("M73 169Q80 163 82 156Q76 163 66 166L69 170ZM128 157Q132 167 143 169L145 166Q136 165 128 157Z")}
        </g>
        {shade(106, 139, 51, 11, 0.7)}
        {textile(
          "M44 106Q50 95 61 99Q66 113 87 123L121 137L106 142Q65 138 49 122Q44 116 44 106Z",
          light,
          edge,
          1.4,
        )}
        {fold("M48 113Q58 124 86 128Q68 124 60 112Q61 119 66 122Q55 119 48 113")}
        {shine("M48 106Q52 100 57 101M53 109Q60 126 96 130", 1.8)}
        {textile(
          "M173 92Q188 92 195 102Q196 116 182 122Q158 118 146 134Q124 144 97 141Q116 129 139 123Q161 118 173 92Z",
          c,
          edge,
          1.6,
        )}
        {fold("M112 139Q149 130 159 114Q149 122 141 123Q156 117 167 104Q161 119 150 130Q138 144 112 139")}
        {shine("M111 135Q140 124 147 119M149 118Q165 107 174 95Q182 94 188 99", 2)}
        {cord(92, 9)}
        {cord(119, -10)}
      </>
    );
  }
  function hoodieSleeve(c: string, front: boolean) {
    const edge = tint(c, -0.66),
      rib = tint(c, -0.16);
    const cuff = front
      ? "M155 150Q172 161 193 151L190 165Q172 172 157 162Z"
      : "M41 140Q49 148 63 147L62 158Q49 160 43 153Z";
    const sleeve = front
      ? "M170 111C182 107 197 131 198 144Q200 149 196 152Q198 158 191 159C180 164 156 161 152 154Q149 151 152 146C148 131 157 116 170 111Z"
      : "M64 112Q48 114 39 135Q35 144 40 146Q40 153 60 153L73 119Z";
    return (
      <>
        {textile(cuff, rib, edge, 1.4)}
        {rep(front ? 8 : 5, (i) =>
          at(
            (front ? 159 : 45) + i * 4,
            front ? 161 + Math.sin(i * 0.42) * 4 : 151 + i * 1.25,
            hem("M0 -4V2", 0.9),
            i * 2 - 7,
          ),
        )}
        {textile(sleeve, c, edge, 1.5)}
        {front ? (
          <>
            {fold(
              "M151 143Q163 153 180 148Q170 154 157 150Q163 161 190 151Q185 157 173 158L192 159Q170 166 153 155Q149 152 152 146ZM194 137Q197 148 182 151Q187 151 192 149Q191 153 188 154Q198 153 194 137",
            )}
            {shine("M155 138Q156 120 169 115Q174 113 177 116M156 140Q159 146 172 147", 1.8)}
            {sew("M156 154Q173 163 192 155")}
            {hem("M168 113Q180 128 193 132", 1.25)}
          </>
        ) : (
          <>
            {shine("M40 141Q41 130 52 121", 1.7)}
            {fold("M39 142Q44 146 53 144L47 147L54 151Q41 149 39 142Z")}
            {sew("M43 147Q51 151 57 150")}
          </>
        )}
      </>
    );
  }
  // All garments share the waist, shoulder and cuff landmarks of the base.
  function straps(color: string, farEnd: string, nearEnd: string) {
    // Both straps leave the body at its sides and curve into the front panel.
    const far = BEAN_RIG.farStrap.join(" ");
    const near = BEAN_RIG.nearStrap.join(" ");
    const edge = tint(color, -0.6);
    return (
      <g clipPath={art.paint("mask")} data-bean-layer="straps">
        {textile(`M${far}Q61 128 ${farEnd}l-5 5Q56 130 54 115Z`, color, edge, 1.2)}
        {textile(`M${near}Q163 128 ${nearEnd}l-5 -5Q158 123 171 101Z`, color, edge, 1.2)}
        {shine("M62 120Q66 130 75 139M168 115Q156 128 138 138", 1.1)}
      </g>
    );
  }

  function overalls(color: string) {
    const edge = tint(color, -0.62);
    const hem =
      "M57 166Q64 171 73 171L73 144Q74 139 80 140L128 143Q134 143 135 148L138 170Q160 166 179 155C185 180 181 200 158 205Q118 214 81 204Q57 199 57 179Z";
    const pocket = "M81 155Q101 157 121 156L119 174Q115 182 101 185Q87 181 82 175Z";
    return (
      <g clipPath={fit.tuck ? art.paint("bib") : undefined}>
        {straps(tint(color, -0.08), "81 144", "132 151")}
        <g data-bean-layer="bib-and-hem">
          {textile(hem, color, edge, 1.65)}
          {textile(pocket, tint(color, 0.08), edge, 1.2)}
          {sew("M84 159Q102 161 117 160L116 173Q112 179 101 181Q90 178 85 173")}
          {sew("M61 179Q62 198 91 203Q135 210 164 199", "#f0e1ac", 0.8)}
          {sew("M81 145L127 148", "#f0e1ac", 0.8)}
          {stud(79, 146, 2.3)}
          {stud(128, 150, 2.8)}
        </g>
      </g>
    );
  }

  function shirts() {
    const n = look.top,
      c = art.c("top"),
      mask = art.paint("mask");
    if (n === OVERALLS) return overalls(c);
    if (!n) return null;
    if (n === 3) return varsity(c);
    if (n === 5) return hoodie(c);
    if (n === 8) return raincoat(c);
    const edge = tint(c, -0.63),
      light = tint(c, 0.38),
      shadow = tint(c, -0.25);
    const panel = (d: string, col = c) => textile(d, col, tint(col, -0.64), 1.3);
    const neck = BEAN_RIG.neckline;
    const tuck = fit.tuck;
    const hemline = "M56 178Q105 197 181 175";
    const basic = neck + "Q184 125 184 173Q183 177 177 179Q113 198 59 181Q54 171 56 114Z";
    const collar = (
      <>
        {shade(105, 136, 45, 11, 0.8)}
        {panel("M66 118Q73 113 79 121Q89 128 104 131L91 143Q72 137 66 118Z", light)}
        {panel("M104 131Q137 126 147 115Q157 114 159 119Q148 140 121 144Z", light)}
        {sew("M70 122Q76 135 91 141L101 132M108 132L122 142Q147 136 155 121")}
      </>
    );
    const pocket = (x: number, y: number) =>
      at(
        x,
        y,
        <>
          {shade(0, 10, 17, 12)}
          {panel("M-13 -2Q0 0 13 -3L12 12Q0 20 -12 13Z")}
          {sew("M-11 3V11Q0 17 10 11V2")}
          {panel("M-14 -4Q1 -2 13 -5L14 1Q4 9 -14 3Z", tint(c, 0.14))}
          {stud(0, 3, 1.4)}
        </>,
        -5,
      );
    if (n === 2 || n === 7) {
      const dress = n === 7,
        cloth = dress ? light : c;
      const bib = dress
        ? "M71 131Q85 128 104 138Q119 130 143 133L151 159Q117 170 65 159Z"
        : "M73 135Q103 140 136 136Q142 136 143 143Q144 162 163 161L168 190Q116 206 59 189L59 160Q66 155 68 141Q68 135 73 135Z";
      return (
        <>
          <g clipPath={mask}>
            {!art.isolated && shade(116, 150, 67, 31)}
            {line("M57 157Q102 173 185 151", edge, 9)}
            {line("M57 157Q102 173 185 151", cloth, 6)}
          </g>

          {straps(cloth, "80 141", "136 144")}
          {dress && !tuck && (
            <>
              {panel(
                "M65 155Q107 168 157 154Q175 164 184 196Q176 203 163 202Q153 211 138 206Q123 214 105 207Q89 213 77 204Q60 206 52 197Q55 176 65 155Z",
              )}
              {rep(6, (i) =>
                at(
                  72 + i * 15,
                  161 + Math.sin(i * 0.64) * 3,
                  <>
                    {fold("M0 0Q-2 30 -6 37L4 39Q-1 23 0 0")}
                    {shine("M-2 8Q-4 32 -8 36")}
                    {at(6, 29, flower, 0, 0.23)}
                  </>,
                  (2.5 - i) * 7,
                ),
              )}
              {pinstripe(
                "M55 194Q64 201 77 199Q90 208 105 202Q120 208 138 201Q152 205 163 197Q171 199 181 193",
                1.75,
              )}
            </>
          )}
          {dress && tuck && panel("M65 156L60 171Q114 184 165 170L151 154Z")}
          {panel(bib)}
          {shine(dress ? "M73 132Q86 130 103 140" : "M70 146Q70 136 75 137Q109 142 136 138")}
          {sew(
            dress
              ? "M73 135Q88 132 104 142Q122 134 141 136"
              : "M71 153L73 139Q103 144 139 140L142 153M62 186Q110 202 165 187",
          )}
          {stud(76, 141, 2.8)}
          {stud(134, 142, 3)}
          {dress ? (
            <>
              {paintStroke("M64 157Q114 168 159 155", tint(c, -0.3), 6)}
              {at(104, 161, flower, -7, 0.68)}
            </>
          ) : (
            <>
              {fold("M64 163Q65 181 83 190Q65 187 64 163M152 165Q136 176 137 193L146 190Q140 178 152 165")}
              {shade(104, 178, 34, 17)}
              {panel("M79 163Q104 167 131 163L130 181Q106 195 79 181Z", tint(c, 0.12))}
              {hem("M79 166Q104 170 131 166")}
              {sew("M82 170L82 180Q103 191 127 180L128 170")}
              {line("M118 166V184", edge, 0.9)}
              {at(103, 153, sprig, 0, 0.88)}
              {line("M121 167L124 156", G, 2.6)}
              {stud(124, 156, 1.6)}
            </>
          )}
        </>
      );
    }
    return (
      <>
        <g clipPath={mask}>
          {!art.isolated && shade(115, 133, 67, 13, 0.65)}
          {!art.isolated && !tuck && shade(115, 183, 73, 12, 0.9)}
          {panel(basic)}
          {n === 6 && (
            <>
              {line("M52 143Q99 159 186 138M51 166Q122 181 185 161", "#ffeecf", 9)}
              {line("M55 149Q99 165 186 144M51 172Q122 187 185 167", shadow, 1.1)}
            </>
          )}
          {n === 11 && (
            <>
              {rep(6, (i) =>
                at(
                  59 + i * 19,
                  154 + Math.sin(0.7 * i) * 6,
                  <>
                    {P("M0 -10L10 0L0 10L-10 0Z", i % 2 ? light : shadow)}
                    {sew("M-9 -10L9 10M-9 10L9 -10", W, 0.97)}
                  </>,
                ),
              )}
            </>
          )}
          {fold(
            "M62 140Q64 165 97 176Q71 172 62 153Q70 174 81 181L60 176ZM154 130Q146 159 121 165Q145 165 154 149Q148 166 131 173Q153 169 161 154L173 183L184 178L177 120Z",
          )}
          {shine("M61 133Q62 160 79 167M67 161Q74 170 86 173M132 168Q144 165 149 159", 0.89)}
          {n !== 9 && (
            <>
              {line(neck, edge, 5)}
              {line(neck, light, 3.1)}
              {sew("M61 121Q110 151 169 114")}
            </>
          )}
          {!tuck && (
            <>
              {paintStroke(hemline, shadow, 5)}
              {sew("M59 175Q108 192 169 175")}
            </>
          )}
          {n === 4 && (
            <>
              {panel("M67 120Q90 133 116 132Q121 132 121 139L119 186L57 182Z", tint(c, 0.1))}
              {sew("M70 123Q88 135 116 135L116 182")}
              {rep(8, (i) => stud(80 + (i % 2) * 32, 139 + Math.floor(i / 2) * 11, 2.05))}
              {panel("M67 115Q106 142 155 113L157 121Q110 151 66 123Z", light)}
              {line("M68 121Q106 146 155 119", edge, 1.3)}
              {pocket(138, 150)}
            </>
          )}
          {n === 6 && (
            <>
              {panel("M98 131H111L109 153H97Z")}
              {stud(103, 145)}
              {stud(103, 151, 1.5)}
              {collar}
              {emblem(135, 152, 0.81)}
            </>
          )}
          {n === 9 && (
            <>
              {panel("M71 119Q103 144 148 118L104 180Z", "#fff3cf")}
              {P("M93 130H115L107 141L112 168L104 183L96 167L101 141Z", "#b44833", "#592423")}
              {shine("M97 132L111 133M102 144L99 164")}
              {shade(111, 149, 42, 10, 0.6, -46)}
              {panel("M67 124L78 119L104 177L71 144L82 141Z", tint(c, 0.17))}
              {panel("M137 118L154 122L138 140L151 144L104 179Z", tint(c, 0.21))}
              {sew("M71 124L85 141L75 145L100 171M150 124L134 141L147 145L109 173")}
              {stud(104, 177)}
              {P("M129 159L135 151L138 155L145 151L146 158", W)}
              {hem("M128 160L149 157", 3)}
            </>
          )}
          {n === 10 && (
            <>
              {at(
                106,
                157,
                <>
                  {E(0, 0, 16, 16, W, edge, 1)}
                  {E(0, 0, 14, 14, N, c, 1.3)}
                  {E(-1, 1, 8, 8, N, c, 3.2)}
                  {at(1, -4, sprig, 0, 0.74)}
                </>,
              )}
            </>
          )}
          {n === 11 && (
            <>
              {panel("M67 119Q103 143 148 119L104 150Z", W)}
              {paintStroke("M70 119L104 148L144 120", shadow, 6)}
              {line("M70 119L104 148L144 120", W, 1.6)}
              {sew("M63 129L63 166M150 124Q143 146 154 164")}
            </>
          )}
          {grain(basic)}
        </g>
      </>
    );
  }
  function sleeves(front: boolean) {
    const n = look.top,
      c = art.c("top"),
      clip = art.paint(front ? "front" : "far");
    if (n === 3) return varsitySleeve(c, front);
    if (n === 5) return hoodieSleeve(c, front);
    if (n === 8) return raincoatSleeve(c, front);
    if (![4, 6, 9, 10].includes(n)) return null;
    const full = ![6, 10].includes(n),
      cloth = c,
      trim = tint(c, -0.16);
    const cuff = front
      ? full
        ? "M152 157Q170 169 194 156"
        : "M152 137Q171 148 192 135"
      : full
        ? "M43 145Q52 155 68 153"
        : "M44 133Q52 142 67 141";
    return (
      <g clipPath={clip}>
        {textile(cuff + "V100H37Z", cloth, tint(c, -0.52))}
        {front && (
          <>
            {fold(
              full
                ? "M154 138Q165 156 181 151Q167 158 157 151L160 155Q177 161 183 155L163 169L151 159Z"
                : "M155 129Q167 137 179 134Q166 142 154 135Z",
            )}
            {shine("M161 130Q165 118 171 117", 1.7)}
          </>
        )}
        {paintStroke(cuff, trim, full ? 7 : 4)}
        {n === 6 ? line(cuff, W, 2) : sew(cuff)}
        {n === 4 && front && stud(181, 161, 1.9)}
      </g>
    );
  }
  // A sleeve on a bent arm is that arm's own outline, cut off along the cuff. The far
  // forearm is drawn on its own, so its sleeve takes the forearm's outline.
  function bentSleeve(side: "right" | "left", part: "whole" | "forearm") {
    const n = look.top;
    if (![3, 4, 5, 6, 8, 9, 10].includes(n)) return null;
    const far = side === "right",
      long = n !== 6 && n !== 10,
      puffy = n === 3 || n === 5 || n === 8;
    // A short sleeve ends above the elbow, so none of it comes round in front.
    if (part === "forearm" && !long) return null;
    const d = !far ? BEAN_RIG.heldNearArm : part === "forearm" ? BEAN_RIG.heldFarForearm : BEAN_RIG.heldFarArm;
    const top = art.c("top");
    const cloth = n === 3 ? "#f4dfb9" : top,
      edge = tint(cloth, -0.62),
      trim = tint(top, n === 3 ? -0.3 : -0.16);
    // Each cuff runs from one side of the arm to the other. The sleeve is everything behind it.
    const [cuff, covered] = long
      ? far
        ? ["M70.3 159Q70 170 65.3 179.2", "M0 80H72L70.3 159Q70 170 65.3 179.2L63 192H0Z"]
        : ["M156.3 157Q156 173 163 184", "M236 80H140L150 150L156.3 157Q156 173 163 184L167 192H236Z"]
      : far
        ? ["M49.3 141Q54.5 146 61.5 142.5", "M0 80H100V142.5H61.5Q54.5 146 49.3 141H0Z"]
        : ["M155.5 146Q172 153 189.5 146", "M130 80H236V146H189.5Q172 153 155.5 146H130Z"];
    const id = art.ns + side + "-" + part;
    // On the near arm the outline fades into the shoulder, as it does when bare.
    const outline = far ? edge : "url(#" + id + "-seam)";
    const glossy = n === 3 || n === 8;
    return (
      <>
        <clipPath id={id + "-cuff"}>
          <path d={covered} />
        </clipPath>
        <clipPath id={id + "-arm"}>
          <path d={d} />
        </clipPath>
        {!far && (
          <linearGradient id={id + "-seam"} gradientUnits="userSpaceOnUse" x1="154" y1="119" x2="182" y2="179">
            <stop stopColor={edge} stopOpacity="0" />
            <stop offset=".42" stopColor={edge} />
          </linearGradient>
        )}
        <g clipPath={"url(#" + id + "-cuff)"}>
          {puffy && (
            <>
              {line(d, outline, 5.4)}
              {line(d, cloth, 2.6)}
            </>
          )}
          {glossy ? P(d, cloth, puffy ? N : outline, 1.6) : textile(d, cloth, puffy ? N : outline, 1.6)}
          {shine(far ? "M49.5 151Q50 136 58 127" : "M163 122Q172 116 180 130", 2.4)}
          {long && fold(far ? "M46 162Q55 175 66 176L65 181Q50 180 46 162Z" : "M189 158Q185 180 163 181L164 186Q190 186 189 158Z")}
          {long && fold(far ? "M45 155Q52 166 63 157Q54 161 45 155Z" : "M155 156Q171 170 190 153Q173 163 155 156Z")}
          {/* The upper arm wears the resting sleeve's stripes, tape and seam. */}
          {part === "whole" && (
            <g clipPath={"url(#" + id + "-arm)"}>
              {n === 3 &&
                [far ? "M40 130L62 141M40 137L61 147" : "M156 130Q171 138 189 129M155 136Q173 144 191 135"].map(
                  (stripes) => (
                    <Fragment key={stripes}>
                      {line(stripes, top, 3.1)}
                      {line(stripes, W, 1)}
                    </Fragment>
                  ),
                )}
              {n === 8 && line(far ? "M40 143Q52 150 66 146" : "M154 149Q172 156 192 147", "#fff4d2e6", 4.4)}
              {n === 5 && !far && line("M168 113Q180 128 193 132", edge, 1.3)}
            </g>
          )}
        </g>
        <g strokeLinecap="butt">{paintStroke(cuff, trim, long ? 4.4 : 3)}</g>
        {long && (n === 3 || n === 5) && sew(cuff, W, 0.8)}
        {n === 9 && long && line(far ? "M73.5 161Q73 170 69 177.5" : "M153.5 163Q153.5 173 159.5 182.5", W, 2)}
      </>
    );
  }
  function pants() {
    const n = look.bottom,
      c = art.c("bottom");
    if (!n) return null;
    const edge = tint(c, -0.64),
      hi = tint(c, 0.41),
      lo = tint(c, -0.26),
      waist = BEAN_RIG.waist,
      band = fit.belt && fit.outerwear ? "M55 171C80 181 141 184 180 169" : "M59 171C80 181 141 184 180 169",
      stitch = "M61 175C86 185 141 187 176 174";
    const belt = (
      <>
        {paintStroke(band, n === 5 || n === 10 ? "#8c5830" : lo, n === 10 ? 11 : 8)}
        {sew(stitch)}
        {[75, 132, 155].map((x, i) => (
          <g key={x}>
            {box(x, 171 - (i === 2 ? 3 : 0), 5, 13, 1.5, c, edge, 1)}
            {sew("M" + (x + 2) + " 173v7")}
          </g>
        ))}
        {n === 5 || n === 10 ? (
          <>
            {box(93, 172, 19, 13, 2, G, edge)}
            {box(96, 175, 13, 7, 1, "#694431", N)}
            {line("M105 178H111", G, 2)}
          </>
        ) : (
          stud(103, 178)
        )}
      </>
    );
    if (n === 10)
      return (
        <>
          {belt}
          {at(
            142,
            178,
            <>
              {box(-12, -8, 24, 19, 4, c, edge)}
              {P("M-12 -8H12V-1Q0 8 -12 0Z", hi, edge)}
              {stud(0, 1)}
            </>,
            -6,
          )}
        </>
      );
    if (n === 3) return cargos(c, waist, belt);
    const skirt = fit.skirt;
    const lower = skirt
      ? "Q181 181 189 197Q182 206 166 204Q151 211 138 207Q121 214 105 208Q90 212 74 205Q59 205 51 198Q56 184 59 166Z"
      : "C185 191 175 206 148 209Q105 214 77 204Q54 198 59 166Z";
    const d = waist + lower;
    const trouser = !skirt && (
      <>
        {fold("M61 183Q82 208 132 203Q165 200 178 184Q169 207 131 210Q72 212 61 192Z")}
        {sew("M68 195Q102 215 166 198", "#ffe0a796", 0.85)}
        {(n === 1 || n === 5) && (
          <>
            {hem("M62 177Q68 190 87 182M123 182Q130 195 163 179", 2.7)}
            {sew("M64 183Q74 194 89 184M123 185Q134 199 159 185")}
            {stud(86, 183, 1.35)}
            {stud(124, 183, 1.35)}
          </>
        )}
        {/* A turned denim cuff stays visible when a coat covers the waistband. */}
        {n === 1 && (
          <>
            {textile("M63 191Q104 213 175 191Q171 205 138 209Q86 214 63 198Z", hi, edge, 1.15)}
            {sew("M67 196Q104 214 169 197", W, 0.9)}
          </>
        )}
        {n === 4 && (
          <>
            {line("M62 173Q67 193 76 199M68 174Q73 193 82 201M157 174L150 205M163 172L156 203", W, 2.8)}
            {at(137, 193, P(star, G, edge), -8, 0.62)}
          </>
        )}
        {n === 6 &&
          rep(6, (i) =>
            at(
              71 + i * 17,
              189 + (i % 2) * 6,
              <>
                {E(0, 0, 4.7, 5, "#ed702e", W, 0.86)}
                {at(0, -4, leaf, 0, 0.41)}
                {shine("M-3 0L-2 -2", 1)}
              </>,
              i * 20 - 40,
            ),
          )}
      </>
    );
    return (
      <>
        {textile(d, c, edge, 1.55)}
        {trouser}
        {skirt && (
          <>
            {n === 2 && (
              <>
                {rep(10, (i) => line("M" + (65 + i * 12) + " 177l" + (-6 + i * 1.32) + " 24", "#ffeec769", 5))}
                {line("M59 187Q113 201 182 184M56 196Q115 211 185 193", "#fff3cd60", 4)}
              </>
            )}
            {n === 8 && (
              <>
                {rep(8, (i) => line("M" + (65 + i * 15) + " 176l" + (i * 1.8 - 6) + " 24", "#2d231a88", 6))}
                {line("M57 185Q117 200 183 185M57 195Q115 208 184 195", "#2b172785", 4)}
                {pinstripe("M56 191Q116 203 184 190", 0.86)}
              </>
            )}
            {rep(7, (i) =>
              at(
                67 + i * 16,
                178 + Math.sin(i * 0.48) * 4,
                <>
                  {fold("M0 0Q-2 15 -6 23L4 24Q0 16 0 0")}
                  {shine("M-2 2L-7 20")}
                </>,
                (3 - i) * 6,
              ),
            )}
            {n === 7 &&
              rep(8, (i) =>
                at(
                  65 + i * 15,
                  177 + Math.sin(i * 0.48) * 4,
                  <>
                    {P("M-3 -1Q-5 8 -12 21Q0 29 13 21Q6 11 4 -1", i % 2 ? hi + "a4" : "#fff9d88c", hi, 0.85)}
                    {shine("M-4 10L-8 20")}
                    {at(1, 16, P(star, W), i * 20, 0.24)}
                  </>,
                  (3 - i) * 5,
                ),
              )}
            {n === 9 && (
              <>
                {textile("M64 170Q105 184 172 170Q163 197 112 209Q77 209 52 198Z", c, edge)}
                {pinstripe("M108 207Q151 196 165 174", 2)}
                {at(86, 192, sprig, 7, 0.89)}
              </>
            )}
            {sew("M55 197Q66 204 75 202Q90 209 105 205Q121 211 138 204Q152 209 167 201Q178 203 186 197")}
          </>
        )}
        {grain(d)}
        {[4, 6, 7].includes(n) ? (
          <>
            {paintStroke(band, lo, 7)}
            {sew(stitch)}
          </>
        ) : (
          belt
        )}
        {n === 4 && (
          <>
            {line(
              "M92 187Q86 175 102 179Q115 172 114 186Q110 190 102 179Q86 191 92 187M101 180L96 192M102 180L110 193",
              W,
              1.65,
            )}
          </>
        )}
        {n === 8 &&
          at(
            79,
            184,
            <>
              {box(-9, -6, 18, 16, 3, "#774426", K)}
              {sew("M-7 0Q0 8 7 0")}
              {stud(0, 1, 2)}
            </>,
            7,
          )}
      </>
    );
  }
  return { shirts, sleeves, bentSleeve, pants, back };
}
