import localFont from "next/font/local";

const gabarito = localFont({
  variable: "--font-gabarito",
  src: "../../app/fonts/gabarito.woff2",
  weight: "400 900",
});
const instrument = localFont({
  variable: "--font-instrument",
  src: "../../app/fonts/instrument-sans.woff2",
  weight: "400 700",
});

/** Set on the page frame. Fonts used on one page only are loaded by that page. */
export const siteFonts = `${gabarito.variable} ${instrument.variable}`;
