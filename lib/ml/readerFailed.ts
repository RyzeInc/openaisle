import { NextResponse } from "next/server";
import { reportFromServer } from "@/lib/reportFromServer";

/** The reader didn't give a usable answer. Says so in plain words, and notes why. */
export async function readerFailed(what: string, why: string): Promise<NextResponse> {
  await reportFromServer("reader-failed", what, why);
  const spent = /credit balance|usage limit|spend limit|billing/i.test(why);
  return NextResponse.json(
    {
      error: spent
        ? "The photo reader is switched off for now. You can still type it in."
        : "The photo reader didn't answer. Try again in a moment, or type it in.",
      code: spent ? "off" : "busy",
    },
    { status: spent ? 503 : 502 },
  );
}
