/**
 * Shared Clerk appearance for <SignIn />, <SignUp /> and the modal flows.
 *
 * Goal: Clerk's widget should read as part of OpenAisle, not a third-party
 * drop-in. We supply our own card (the `.shelf-tag` shell in AuthShell) and
 * make Clerk's own card transparent, then restyle the controls to match the
 * marketing site — ink pill buttons, blue links, Geist type, warm paper.
 *
 * ── SSO / social login ────────────────────────────────────────────────────
 * `hideSocialLogin` hides the Apple / Facebook / Google buttons in the UI.
 *
 * IMPORTANT: this is presentation only. The OAuth strategies are still enabled
 * on the Clerk instance, so the underlying endpoints remain live. To genuinely
 * turn SSO off, disable the connections in the Clerk Dashboard:
 *
 *   Clerk Dashboard → Configure → SSO Connections
 *   (toggle off Apple, Facebook, Google — per instance, dev and production)
 *
 * To restore social login later: re-enable them there and delete the
 * `...hideSocialLogin` spreads below.
 */

const INK = "#12141a";
const BLUE = "#4f6cff";

const hideSocialLogin = {
  socialButtons: "hidden",
  socialButtonsBlockButton: "hidden",
  socialButtonsProviderIcon: "hidden",
  socialButtonsIconButton: "hidden",
  // The "or" separator between social buttons and the email form.
  dividerRow: "hidden",
  alternativeMethodsBlockButton: "hidden",
} as const;

/** Brand tokens Clerk uses to derive its own internal shades. */
const variables = {
  colorPrimary: INK,
  colorBackground: "#ffffff",
  colorText: INK,
  colorTextSecondary: "#71717a",
  colorInputBackground: "#ffffff",
  colorInputText: INK,
  colorSuccess: "#10b981",
  colorWarning: "#f5a524",
  colorDanger: "#ef4444",
  borderRadius: "0.75rem",
  fontFamily: "var(--font-geist-sans), system-ui, sans-serif",
  fontFamilyButtons: "var(--font-geist-sans), system-ui, sans-serif",
  fontSize: "0.95rem",
} as const;

const sharedElements = {
  ...hideSocialLogin,

  // We render our own heading in AuthShell — Clerk's default says
  // "Sign in to <clerk-app-name>", which leaks the instance name.
  header: "hidden",

  // Let our shelf-tag card be the visible surface.
  // These are style objects because Clerk's own CSS beats Tailwind classes.
  // Without them its card is wider than ours on a phone and gets cut off.
  rootBox: { width: "100%" },
  cardBox: { width: "100%", maxWidth: "100%", border: 0, borderRadius: 0, boxShadow: "none" },
  card: { background: "transparent", border: 0, boxShadow: "none", padding: "0.25rem 6px 1.5rem" },

  // Controls
  formButtonPrimary:
    "rounded-full bg-[#12141a] hover:bg-[#4f6cff] text-white font-semibold normal-case tracking-normal text-[0.95rem] py-3 shadow-none transition-colors after:hidden",
  formFieldLabel: "font-semibold text-[#12141a] text-sm",
  formFieldInput:
    "rounded-xl border border-black/10 bg-white text-[#12141a] py-2.5 focus:border-[#4f6cff] focus:ring-4 focus:ring-[#4f6cff]/12 transition-shadow",
  formFieldAction: "text-[#4f6cff] font-medium hover:text-[#3d5ae8]",
  formFieldInputShowPasswordButton: "text-zinc-400 hover:text-[#12141a]",
  otpCodeFieldInput:
    "rounded-xl border border-black/10 focus:border-[#4f6cff] focus:ring-4 focus:ring-[#4f6cff]/12",

  // Links
  footerActionLink: "text-[#4f6cff] font-semibold hover:text-[#3d5ae8]",
  formResendCodeLink: "text-[#4f6cff] font-semibold hover:text-[#3d5ae8]",
  identityPreviewEditButton: "text-[#4f6cff] hover:text-[#3d5ae8]",
  backLink: "text-[#4f6cff] hover:text-[#3d5ae8]",

  // Footer holds the "Don't have an account? Sign up" action.
  //
  // The "Secured by Clerk" badge also lives down here, but Clerk exposes no
  // appearance key for it (verified against @clerk/shared 6.37 — the only
  // footer keys are footer/footerAction/footerActionText/footerActionLink/
  // footerItem/footerPages/footerPagesLink). Hiding it means flipping the
  // branding toggle in the Clerk Dashboard, which this workspace's Pro plan
  // allows; Clerk then stops rendering it and nothing is needed here.
  footer: "bg-transparent",
  footerAction: "text-sm",
  footerActionText: "text-zinc-500",

  identityPreview: "rounded-xl border border-black/10 bg-white",
  formHeaderTitle: "text-[#12141a] font-bold",
  formHeaderSubtitle: "text-zinc-500",
} as const;

/**
 * Applied on <ClerkProvider> so every Clerk surface is covered — including the
 * modal opened by <SignInButton mode="modal">, not just the dedicated routes.
 */
export const globalClerkAppearance = {
  variables,
  elements: { ...sharedElements },
} as const;

/** Dedicated /sign-in and /sign-up pages. */
export const authAppearance = globalClerkAppearance;

export { BLUE as OA_BLUE, INK as OA_INK };
