import type { BeanArt } from "./materials";
import { BEAN_RIG } from "./rig";

export function definitions(art: BeanArt) {
  const { look, ns, textured, skin, shaders, tint } = art;
  return (
    <defs>
      {textured && (
        <pattern
          id={ns + "grain"}
          patternUnits="userSpaceOnUse"
          width="104"
          height="104"
          patternTransform="scale(.19)"
        >
          <path
            d="M6 74l5 -3M49 0l1 -0M68 91l1 -1M50 10l1 -2M67 38l3 -2M49 24l5 -1M66 18l1 -0M44 4l3 -1M40 57l4 -1M66 45l2 -3M52 64l5 -2M62 93l3 -3M51 83l1 -2M46 30l4 -0M79 84l3 -2M51 67l5 -3M80 20l2 -0M81 53l4 -1M95 77l1 -3M85 81l4 -0M101 73l3 -3M55 58l5 -1M63 22l2 -3M96 56l2 -0M70 95l1 -2M24 6l5 -3M45 56l1 -3M11 71l2 -2M24 78l3 -0M45 74l3 -2M21 74l2 -2M78 99l5 -3M64 73l2 -3M1 27l5 -1M93 32l2 -3M6 75l5 -1M76 86l1 -3M75 98l3 -3M10 45l3 -1M64 47l3 -1M1 5l2 -2M93 37l3 -2M55 37l5 -2M82 13l4 -3M28 68l1 -3M87 55l1 -1M66 98l1 -0M53 71l1 -1M40 91l5 -0M101 46l3 -2M12 28l5 -2M102 4l2 -3M2 47l3 -3M20 43l4 -0M45 36l2 -2M64 46l5 -0M15 43l3 -3M82 59l2 -3M7 78l4 -3M24 70l1 -3M98 68l5 -1M53 75l5 -2M22 69l5 -0M72 90l5 -1M59 94l1 -2M70 19l1 -0M100 82l4 -0M78 25l2 -0M61 18l5 -1M17 91l4 -0M54 71l1 -0M34 43l3 -3M39 8l2 -3M27 60l4 -1M69 49l1 -0M99 33l3 -0M29 78l2 -2M6 49l2 -2M82 92l5 -2M99 103l1 -2M8 50l2 -1M48 30l4 -3M53 75l1 -2M23 52l4 -0M86 9l4 -1M82 90l5 -0M68 40l3 -0M29 45l5 -1M67 92l4 -1M14 63l5 -3M51 13l4 -1M83 41l1 -2M3 92l5 -1M16 95l2 -2M84 67l4 -1M41 40l4 -3M92 48l1 -1M29 56l5 -2M95 39l5 -2M64 69l4 -2M52 86l4 -3M24 93l4 -0M82 102l4 -3M85 18l5 -3M29 56l5 -1M102 17l5 -3M47 85l4 -1M5 14l4 -0M69 75l3 -1M90 87l5 -0M15 4l5 -3M34 57l1 -1M39 67l5 -1M30 56l5 -1M40 55l5 -3M32 93l4 -2M75 93l5 -3M47 90l1 -2M26 77l1 -1M48 44l4 -3M73 5l1 -0M38 102l3 -3M98 37l4 -1M79 89l2 -2M9 98l2 -2M80 64l2 -1M72 35l4 -1M100 49l2 -0M86 74l3 -1M94 62l2 -0M11 36l2 -2M50 11l4 -0M96 0l4 -2M16 68l2 -2M89 43l2 -3M48 21l3 -0M37 20l1 -0M0 31l1 -2M17 34l3 -2M6 103l3 -0M16 65l2 -2M47 16l5 -1M81 24l5 -0M20 64l2 -3M71 98l5 -0M10 32l5 -2M8 102l1 -3M72 85l5 -1M59 26l5 -3M66 7l3 -2M36 61l1 -3M15 41l5 -2M38 1l5 -2M51 96l1 -2M64 61l2 -3M35 60l3 -1M62 35l2 -0M6 25l2 -3M90 84l2 -3M103 62l4 -1M56 43l2 -1M66 44l3 -3M100 43l3 -0M81 99l2 -0M10 54l1 -1M102 103l3 -3M75 47l2 -1M8 3l5 -3M71 93l3 -1M52 53l2 -1M66 44l3 -1M38 86l4 -1M54 69l3 -3M50 48l5 -2M74 45l2 -3M20 89l3 -3M17 54l1 -1M53 50l1 -3M87 5l1 -1M84 95l2 -0M42 102l3 -0M34 6l5 -1M20 6l1 -1M7 41l4 -0M76 24l1 -3M92 92l3 -0M10 67l1 -3M2 59l1 -3M94 75l5 -2M26 14l2 -1M46 93l3 -0M13 78l5 -0M62 83l3 -3M81 52l3 -0M6 92l4 -1M18 95l4 -0M58 71l4 -1M3 82l1 -1M41 84l4 -2M95 82l5 -1M7 102l5 -3M66 78l1 -3M101 87l1 -0M59 11l1 -2M83 71l5 -1M35 14l4 -3M68 91l2 -1M29 31l1 -1M45 66l5 -1M10 39l5 -3M34 42l1 -3M101 44l4 -2M27 7l2 -0M35 24l4 -2M94 35l5 -0M65 93l3 -1M38 79l1 -0M62 54l5 -3M6 50l3 -0M5 14l1 -0M55 28l3 -1M97 76l4 -3M88 84l5 -0M87 17l4 -3M100 81l3 -3M76 57l3 -3M97 90l1 -2M87 44l2 -2M62 97l4 -0M70 22l5 -2M56 9l5 -3M98 74l3 -0M54 70l5 -2M21 61l2 -3M50 99l3 -1M25 22l1 -2M2 24l1 -2M16 49l5 -2M70 98l4 -0M18 21l5 -2M57 31l2 -0M59 96l3 -1M80 29l3 -3M83 80l5 -0M69 42l1 -3M91 58l5 -1M16 8l2 -2M10 89l3 -1M48 40l1 -1M31 100l4 -2M47 67l1 -3M26 45l2 -0M71 53l5 -2M39 14l5 -2M33 49l1 -2M36 46l5 -3M54 90l2 -3M70 47l1 -1M80 49l3 -3M41 96l2 -3"
            fill="none"
            stroke="#72400d"
            strokeWidth="1.45"
            opacity="0.062"
          />
          <path
            d="M16 35l5 -3M93 34l3 -1M34 27l4 -2M70 47l4 -2M29 37l3 -2M76 52l1 -0M0 102l2 -1M58 48l1 -0M91 56l4 -0M76 73l2 -0M78 27l1 -2M82 103l5 -0M20 27l3 -0M40 30l3 -2M103 67l3 -1M37 66l1 -2M30 2l4 -3M78 91l2 -2M22 50l2 -2M103 37l1 -1M58 10l3 -0M54 87l2 -3M46 40l3 -0M39 40l3 -3M53 90l1 -3M103 83l3 -1M34 12l1 -0M91 76l2 -0M94 9l3 -2M49 40l3 -1M35 74l4 -3M45 42l3 -3M7 72l1 -2M40 55l2 -3M103 98l4 -0M42 98l4 -0M23 78l5 -0M20 35l2 -1M94 2l1 -2M54 88l5 -0M42 86l1 -0M45 69l3 -1M53 30l5 -3M42 13l2 -0M5 3l4 -3M1 34l4 -0M95 21l5 -1M43 78l5 -3M28 71l4 -3M40 68l1 -0M12 78l5 -3M68 80l1 -0M14 24l1 -2M78 21l1 -0M89 37l1 -1M2 55l2 -0M29 44l5 -1M14 33l1 -2M29 89l2 -3M63 38l3 -3M96 23l3 -3M47 102l2 -2M68 1l2 -0M23 24l2 -3M102 89l5 -3M94 9l5 -3M86 83l4 -1M82 50l5 -2M60 97l5 -1M15 100l2 -2M73 49l5 -0M2 4l5 -1M103 73l3 -1M2 93l1 -1M49 47l1 -1M66 36l5 -1M34 71l5 -0M22 36l1 -3M83 65l1 -3M50 49l5 -1M61 70l2 -3M78 28l2 -1M93 13l4 -0M24 30l4 -0M94 91l2 -3M26 46l5 -2M13 46l5 -3M48 54l1 -3M63 2l4 -2M98 66l3 -2M41 103l5 -2M98 56l3 -1M38 0l5 -2M29 64l5 -0M53 43l1 -3M45 40l4 -1M42 66l2 -1M33 72l2 -1M28 91l5 -3M86 10l1 -0M18 82l2 -1M2 103l2 -1M79 23l5 -0M22 6l3 -1M102 25l1 -2M40 27l1 -0M82 97l4 -3M92 46l2 -1M15 8l5 -0M40 8l1 -2M70 85l2 -1M63 19l4 -2M92 61l4 -0M86 103l3 -0M70 35l1 -3M39 60l3 -3M57 6l2 -1M95 31l1 -2M74 7l2 -2M38 9l5 -1M81 25l3 -2M80 12l3 -1M36 69l2 -2M3 48l4 -3M59 88l3 -0M13 78l5 -3M8 7l3 -0M94 59l3 -0M87 69l3 -3M74 20l3 -3M21 79l5 -0M31 71l5 -0M7 32l5 -2M77 0l2 -3M25 91l5 -1M49 90l5 -0M38 46l4 -2M41 77l5 -0M67 85l3 -0M19 29l5 -1M17 75l1 -0M69 0l5 -3M24 6l5 -2M52 7l2 -1M89 91l2 -0M1 65l3 -1M21 101l1 -1M74 90l2 -3M94 35l1 -1M44 69l5 -1M47 30l3 -1M9 52l5 -1M76 65l4 -3M93 15l3 -1M6 93l4 -2M23 29l5 -2M44 23l1 -0M26 46l3 -3M101 95l5 -1M35 28l3 -1M97 36l1 -0M3 3l5 -0M22 103l4 -2M48 95l4 -2M2 69l3 -0M66 5l1 -0M91 28l2 -1M4 98l5 -2M64 61l3 -3M52 87l2 -2M31 93l5 -0M87 3l2 -0M45 71l1 -0M22 64l1 -3M42 20l5 -2M65 87l1 -3M81 58l2 -3M81 4l4 -0M97 89l2 -2M10 22l2 -1M19 31l2 -1M51 50l2 -1M18 32l3 -1M48 4l3 -2M78 26l3 -3M66 100l3 -1M79 97l4 -2M90 61l2 -2M9 83l4 -0M13 28l1 -0M103 102l2 -2M71 17l3 -0M100 61l1 -3M62 66l2 -3M103 3l4 -2M32 80l4 -2M45 7l1 -3M97 35l2 -2M88 19l1 -1M80 72l3 -3M36 69l2 -0M103 95l5 -2M99 88l4 -0M96 94l3 -0M7 12l3 -1M37 60l5 -2M1 35l2 -0M41 87l2 -1M92 21l2 -2M38 21l5 -0M94 67l5 -0M10 43l2 -0M17 4l3 -2M17 82l1 -3M75 40l1 -3M61 32l2 -0M92 43l1 -2M11 47l4 -1M77 57l4 -3M22 30l3 -0M88 1l1 -0M17 57l2 -3M96 83l2 -1M15 65l2 -2M88 19l3 -2M24 60l3 -0M60 63l2 -0M38 49l5 -3M56 41l4 -3M65 42l1 -2M56 32l1 -2M15 22l2 -1M2 65l3 -0M7 46l4 -1M54 18l4 -1M81 31l1 -0M63 7l1 -0M85 30l1 -1M64 29l1 -2M3 48l4 -1M84 49l5 -1M86 89l4 -2M76 81l1 -0M73 37l2 -0M74 54l1 -3M16 100l1 -0M99 40l2 -3M4 96l4 -2M23 65l3 -0M9 102l2 -2M30 1l2 -3M57 91l5 -3M103 92l4 -1M39 87l2 -1M12 3l2 -1M82 14l3 -1M31 0l5 -1M92 7l5 -2M64 42l1 -3M102 60l3 -3"
            fill="none"
            stroke="#ffffff"
            strokeWidth="1.45"
            opacity="0.115"
          />
        </pattern>
      )}
      <radialGradient id={ns + "cream"} gradientUnits="userSpaceOnUse" cx="87" cy="97" r="109">
        <stop offset="0" stopColor={look.body ? tint(skin, 0.52) : "#fff4d9"} stopOpacity="1" />
        <stop offset=".32" stopColor={look.body ? tint(skin, 0.26) : "#fce9ca"} stopOpacity="1" />
        <stop offset=".56" stopColor={look.body ? tint(skin, 0.05) : "#f3d7ad"} stopOpacity="1" />
        <stop offset=".75" stopColor={look.body ? tint(skin, -0.14) : "#d7b486"} stopOpacity="1" />
        <stop offset=".92" stopColor={look.body ? tint(skin, -0.31) : "#b38b5c"} stopOpacity="1" />
        <stop offset="1" stopColor={look.body ? tint(skin, -0.5) : "#825b38"} stopOpacity="1" />
      </radialGradient>
      <linearGradient id={ns + "rim"} gradientUnits="userSpaceOnUse" x1="77" y1="45" x2="147" y2="210">
        <stop offset="0" stopColor="#70451c" stopOpacity="1" />
        <stop offset="0.3333333333333333" stopColor="#503617" stopOpacity="1" />
        <stop offset="0.6666666666666666" stopColor="#94612f" stopOpacity="1" />
        <stop offset="1" stopColor="#442814" stopOpacity="1" />
      </linearGradient>
      <radialGradient id={ns + "light"} gradientUnits="userSpaceOnUse" cx="90" cy="71" r="62">
        <stop offset="0" stopColor="#fff1b8" stopOpacity=".94" />
        <stop offset="1" stopColor="#fff1bf" stopOpacity="0" />
      </radialGradient>
      <radialGradient id={ns + "soft"} gradientUnits="userSpaceOnUse" cx="0.02" cy="0" r="1">
        <stop offset="0" stopColor="#351c08" stopOpacity=".71" />
        <stop offset=".57" stopColor="#522c12" stopOpacity=".33" />
        <stop offset="1" stopColor="#512b0b" stopOpacity="0" />
      </radialGradient>
      <radialGradient id={ns + "bounce"} gradientUnits="userSpaceOnUse" cx="93" cy="171" r="42">
        <stop offset="0" stopColor="#fff3de" stopOpacity=".4" />
        <stop offset="1" stopColor="#fbe4bf" stopOpacity="0" />
      </radialGradient>
      <radialGradient id={ns + "f1"} gradientUnits="userSpaceOnUse" cx="78" cy="205" r="23">
        <stop offset="0" stopColor={look.body ? tint(skin, 0.28) : "#fff0cf"} stopOpacity="1" />
        <stop offset="0.3333333333333333" stopColor={look.body ? tint(skin, 0.04) : "#e3be8a"} stopOpacity="1" />
        <stop offset="0.6666666666666666" stopColor={look.body ? tint(skin, -0.28) : "#b08659"} stopOpacity="1" />
        <stop offset="1" stopColor={look.body ? tint(skin, -0.48) : "#7d5834"} stopOpacity="1" />
      </radialGradient>
      <radialGradient id={ns + "f2"} gradientUnits="userSpaceOnUse" cx="142" cy="208" r="23">
        <stop offset="0" stopColor={look.body ? tint(skin, 0.28) : "#fff0cf"} stopOpacity="1" />
        <stop offset="0.3333333333333333" stopColor={look.body ? tint(skin, 0.04) : "#eacba3"} stopOpacity="1" />
        <stop offset="0.6666666666666666" stopColor={look.body ? tint(skin, -0.28) : "#b68c61"} stopOpacity="1" />
        <stop offset="1" stopColor={look.body ? tint(skin, -0.48) : "#795737"} stopOpacity="1" />
      </radialGradient>
      <radialGradient id={ns + "farArm"} gradientUnits="userSpaceOnUse" cx="49" cy="143" r="27">
        <stop offset="0" stopColor={look.body ? tint(skin, 0.29) : "#fff5d6"} stopOpacity="1" />
        <stop offset=".42" stopColor={look.body ? tint(skin, 0.05) : "#f6dbb4"} stopOpacity="1" />
        <stop offset=".7" stopColor={look.body ? tint(skin, -0.12) : "#c9a474"} stopOpacity="1" />
        <stop offset=".91" stopColor={look.body ? tint(skin, -0.31) : "#896342"} stopOpacity="1" />
        <stop offset="1" stopColor={look.body ? tint(skin, -0.54) : "#5a4227"} stopOpacity="1" />
      </radialGradient>
      {/* The resting arm colors, spread to cover a bent forearm. */}
      {(
        [
          ["bentFar", 62, 148, 44, ["#fff5d6", "#f6dbb4", "#c9a474", "#896342", "#5a4227"]],
          ["bentNear", 164, 146, 50, ["#f5d4a7", "#e1bd91", "#c6a47e", "#9d7a54", "#664a2e"]],
        ] as const
      ).map(([id, cx, cy, r, colors]) => (
        <radialGradient key={id} id={ns + id} gradientUnits="userSpaceOnUse" cx={cx} cy={cy} r={r}>
          {[0.29, 0.05, -0.12, -0.31, -0.54].map((tone, i) => (
            <stop key={tone} offset={[0, 0.42, 0.68, 0.9, 1][i]} stopColor={look.body ? tint(skin, tone) : colors[i]} />
          ))}
        </radialGradient>
      ))}
      <clipPath id={ns + "mask"}>
        <path d={BEAN_RIG.body} fill="#ffffff" />
      </clipPath>
      <radialGradient id={ns + "arm"} gradientUnits="userSpaceOnUse" cx="164" cy="135" r="49">
        <stop offset="0" stopColor={look.body ? tint(skin, 0.29) : "#f5d4a7"} stopOpacity="1" />
        <stop offset=".36" stopColor={look.body ? tint(skin, 0.05) : "#e1bd91"} stopOpacity="1" />
        <stop offset=".57" stopColor={look.body ? tint(skin, -0.12) : "#c6a47e"} stopOpacity="1" />
        <stop offset=".8" stopColor={look.body ? tint(skin, -0.31) : "#9d7a54"} stopOpacity="1" />
        <stop offset="1" stopColor={look.body ? tint(skin, -0.54) : "#664a2e"} stopOpacity="1" />
      </radialGradient>
      <linearGradient id={ns + "armedge"} gradientUnits="userSpaceOnUse" x1="154" y1="119" x2="182" y2="179">
        <stop offset="0" stopColor="#a67d4a" stopOpacity="0" />
        <stop offset=".35" stopColor="#825f3b" stopOpacity="1" />
        <stop offset=".74" stopColor="#4b321c" stopOpacity="1" />
        <stop offset="1" stopColor="#392619" stopOpacity="1" />
      </linearGradient>
      <linearGradient id={ns + "smile"} gradientUnits="userSpaceOnUse" x1="106" y1="111" x2="106" y2="122">
        <stop offset="0" stopColor="#221606" stopOpacity="1" />
        <stop offset="0.5" stopColor="#462614" stopOpacity="1" />
        <stop offset="1" stopColor="#824320" stopOpacity="1" />
      </linearGradient>
      <radialGradient id={ns + "tongue"} gradientUnits="userSpaceOnUse" cx="105" cy="121" r="8">
        <stop offset="0" stopColor="#da8251" stopOpacity="1" />
        <stop offset="1" stopColor="#934221" stopOpacity="1" />
      </radialGradient>
      <radialGradient id={ns + "far-eye-iris"} gradientUnits="userSpaceOnUse" cx="83.4" cy="101.1" r="10.9">
        <stop offset="0" stopColor="#4a3825" stopOpacity="1" />
        <stop offset=".49" stopColor="#372817" stopOpacity="1" />
        <stop offset=".84" stopColor="#20170e" stopOpacity="1" />
        <stop offset="1" stopColor="#523118" stopOpacity="1" />
      </radialGradient>
      <radialGradient id={ns + "near-eye-iris"} gradientUnits="userSpaceOnUse" cx="128.3" cy="102.1" r="11.2">
        <stop offset="0" stopColor="#4a3825" stopOpacity="1" />
        <stop offset=".49" stopColor="#372817" stopOpacity="1" />
        <stop offset=".84" stopColor="#20170e" stopOpacity="1" />
        <stop offset="1" stopColor="#523118" stopOpacity="1" />
      </radialGradient>
      <linearGradient id={ns + "leather"} gradientUnits="userSpaceOnUse" x1="77" y1="201" x2="78" y2="216">
        <stop offset="0" stopColor="#271909" stopOpacity="1" />
        <stop offset=".45" stopColor="#49321e" stopOpacity="1" />
        <stop offset=".68" stopColor="#715236" stopOpacity="1" />
        <stop offset="1" stopColor="#2f2316" stopOpacity="1" />
      </linearGradient>
      <radialGradient id={ns + "honey"} gradientUnits="userSpaceOnUse" cx="95" cy="33" r="68">
        <stop offset="0" stopColor="#ffe4a2" stopOpacity="1" />
        <stop offset=".34" stopColor="#e0ac5e" stopOpacity="1" />
        <stop offset=".66" stopColor="#ac712c" stopOpacity="1" />
        <stop offset="1" stopColor="#694222" stopOpacity="1" />
      </radialGradient>
      <radialGradient id={ns + "brim"} gradientUnits="userSpaceOnUse" cx="97" cy="58" r="75">
        <stop offset="0" stopColor="#ffe9a5" stopOpacity="1" />
        <stop offset=".33" stopColor="#e0a94e" stopOpacity="1" />
        <stop offset=".64" stopColor="#b37b32" stopOpacity="1" />
        <stop offset="1" stopColor="#6d4621" stopOpacity="1" />
      </radialGradient>
      <linearGradient id={ns + "under"} gradientUnits="userSpaceOnUse" x1="54" y1="77" x2="186" y2="94">
        <stop offset="0" stopColor="#70401e" stopOpacity="1" />
        <stop offset="0.5" stopColor="#301f10" stopOpacity="1" />
        <stop offset="1" stopColor="#603816" stopOpacity="1" />
      </linearGradient>
      <linearGradient id={ns + "leaf"} gradientUnits="userSpaceOnUse" x1="-28" y1="-38" x2="25" y2="52">
        <stop offset="0" stopColor="#ccdc69" stopOpacity="1" />
        <stop offset="0.5" stopColor="#7e9937" stopOpacity="1" />
        <stop offset="1" stopColor="#3b5d25" stopOpacity="1" />
      </linearGradient>
      <linearGradient id={ns + "tote"} gradientUnits="userSpaceOnUse" x1="477" y1="794" x2="822" y2="1099">
        <stop offset="0" stopColor="#fff1bf" stopOpacity="1" />
        <stop offset=".46" stopColor="#cdb777" stopOpacity="1" />
        <stop offset=".78" stopColor="#9c8550" stopOpacity="1" />
        <stop offset="1" stopColor="#716135" stopOpacity="1" />
      </linearGradient>
      <radialGradient id={ns + "orange"} gradientUnits="userSpaceOnUse" cx="665" cy="796" r="107">
        <stop offset="0" stopColor="#fff083" stopOpacity="1" />
        <stop offset=".46" stopColor="#f5a00e" stopOpacity="1" />
        <stop offset="1" stopColor="#a1480f" stopOpacity="1" />
      </radialGradient>
      <linearGradient id={ns + "bread"} gradientUnits="userSpaceOnUse" x1="436" y1="666" x2="571" y2="810">
        <stop offset="0" stopColor="#ffe094" stopOpacity="1" />
        <stop offset="0.5" stopColor="#d89429" stopOpacity="1" />
        <stop offset="1" stopColor="#884416" stopOpacity="1" />
      </linearGradient>
      <linearGradient id={ns + "bottle"} gradientUnits="userSpaceOnUse" x1="487" y1="720" x2="633" y2="658">
        <stop offset="0" stopColor="#a6964d" stopOpacity="1" />
        <stop offset="0.3333333333333333" stopColor="#fff9cd" stopOpacity="1" />
        <stop offset="0.6666666666666666" stopColor="#f8dd8c" stopOpacity="1" />
        <stop offset="1" stopColor="#9b7630" stopOpacity="1" />
      </linearGradient>
      <clipPath id={ns + "front"}>
        <path d={BEAN_RIG.nearArm} />
      </clipPath>
      <clipPath id={ns + "far"}>
        <path d={BEAN_RIG.farArm} />
      </clipPath>
      {Array.from(shaders.values())}
      <clipPath id={ns + "bib"}>
        <rect width="236" height="181" />
      </clipPath>
    </defs>
  );
}
