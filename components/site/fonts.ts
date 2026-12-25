import { Gabarito, Instrument_Sans } from "next/font/google";

const gabarito = Gabarito({ variable: "--font-gabarito", subsets: ["latin"] });
const instrument = Instrument_Sans({ variable: "--font-instrument", subsets: ["latin"] });

/** Set on the page frame. Fonts used on one page only are loaded by that page. */
export const siteFonts = `${gabarito.variable} ${instrument.variable}`;
