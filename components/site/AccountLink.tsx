"use client";

import Link from "next/link";
import { SignedIn, SignedOut, UserButton } from "@clerk/nextjs";

export function AccountLink() {
  return (
    <>
      <SignedOut>
        <Link href="/sign-in" className="py-1.5 hover:underline">
          Sign in
        </Link>
      </SignedOut>
      <SignedIn>
        <UserButton />
      </SignedIn>
    </>
  );
}
