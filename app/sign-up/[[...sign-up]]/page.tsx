import { SignUp } from "@clerk/nextjs";
import { authAppearance } from "@/lib/clerkAppearance";
import { AuthShell } from "@/components/auth/AuthShell";

/**
 * In-app sign-up page. See the sign-in route for why this exists rather than
 * relying on Clerk's hosted Account Portal.
 *
 * Point Clerk here with NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up.
 */
export default function SignUpPage() {
  return (
    <AuthShell
      eyebrow="Create account"
      title="Start checking prices"
      subtitle="Free to use. No ads, no data sales."
      footnote="You'll contribute under a generated handle — other shoppers never see your name or email."
    >
      <SignUp appearance={authAppearance} />
    </AuthShell>
  );
}
