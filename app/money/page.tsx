import { permanentRedirect } from "next/navigation";

/** The money page is now a section of the promises. Old links still work. */
export default function MoneyPage() {
  permanentRedirect("/charter#money");
}
