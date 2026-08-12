import { SignIn } from "@clerk/nextjs";
import { authAppearance } from "@/lib/clerkAppearance";
import { AuthShell } from "@/components/auth/AuthShell";

/**
 * In-app sign-in page.
 *
 * Without this route Clerk falls back to its hosted Account Portal at
 * `accounts.<your-domain>`, which requires extra DNS records. Keeping sign-in
 * on our own domain means auth works with only the Frontend API domain set up.
 *
 * `proxy.ts` already allows /sign-in through without requiring auth.
 * Point Clerk here with NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in.
 */
export default function SignInPage() {
  return (
    <AuthShell
      eyebrow="Sign in"
      title="Welcome back"
      subtitle="Pick up where you left off."
    >
      <SignIn appearance={authAppearance} />
    </AuthShell>
  );
}
