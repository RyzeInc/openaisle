# Getting OpenAisle from your repo onto the App Store

_Prepared 2026-08-12. Companion to the visual runbook artifact — same content, no styling. Bundle ID target: `app.openaisle.scan`._

Your Next.js app is already live at **openaisle.app** — Convex backend, Groq vision calls, Clerk auth, all running. What's left isn't a rebuild. It's wrapping that live site in a signed native shell and walking it through Apple's process.

This doc splits every remaining step by **who does it** — code that can be written for you with your go-ahead, versus buttons only you can click in Xcode and App Store Connect.

## The shape of what you're shipping

The native iOS app is not a rebuilt copy of the site. It's a Capacitor shell that opens `https://openaisle.app` directly in a WKWebView (configured via `server.url` in `capacitor.config.ts`), so Groq vision calls and receipt-parsing routes keep working exactly as they do in Safari today.

The alternative — bundling a static export (`out/`) inside the app, which is Capacitor's default setup — doesn't work here: Next.js static export can't include dynamic server routes, and this app's Groq/receipt API routes are inherently dynamic.

```
iPhone (Capacitor shell, camera + native chrome)
   │
   │ loads live, https
   ▼
openaisle.app (Next.js on Vercel)
   │                    │
   ▼                    ▼
Convex (data)      Groq (vision / OCR)
```

Rejected alternative (dashed in the visual version): bundling a static export inside the app — breaks because Groq and receipt API routes can't be statically exported.

## Where things actually stand today

Checked directly against the repo and the live site, not assumed.

| Piece | Status | Detail |
|---|---|---|
| openaisle.app | **Live** | Responding in production right now — the hard part is already done. |
| Capacitor packages | **Missing** | The `ios/` Xcode project exists, but `@capacitor/*` was never added to `package.json` — `npx cap sync` fails today. |
| `capacitor.config.ts` | **Needs a fix** | Production `server` block has no `url`, so the shell has nothing live to point at. |
| Info.plist permissions | **Needs a fix** | No `NSCameraUsageDescription` / `NSLocationWhenInUseUsageDescription` — first camera or location prompt crashes the app. |
| Bundle ID | **Mismatched** | `capacitor.config.ts` says `com.openaisle.app`; Xcode's project says `app.openaisle.scan`. |
| Apple Developer Program | **In progress** | Enrollment payment underway — nothing else in Xcode can proceed until this clears. |
| Privacy policy page | **Not started** | Required field in App Store Connect. Not hosted anywhere yet. |
| Report / block for posts | **Unconfirmed** | Apps with social posts and leaderboards get manually checked against Apple's user-generated-content guideline (1.2). |

## The six phases

1. Fix the shell — code
2. Sign in Xcode — your hands
3. Archive & TestFlight — your hands
4. Store listing — your hands
5. Submit & review — your hands
6. After launch — mixed

---

### Phase 1 — Fix the native shell

**Owner: code** — these can be written for you once you say go, roughly 30 minutes of changes.

Five small, mechanical fixes to the repo. None of them touch the app's actual features — they make the existing site loadable and signable as a native shell.

1. Install the Capacitor packages that are referenced but never added:
   ```
   npm install @capacitor/core @capacitor/ios @capacitor/camera @capacitor/splash-screen
   npm install -D @capacitor/cli
   ```
2. In `capacitor.config.ts`, add a real `url` to the production `server` block so the shell loads the live site instead of an empty local bundle:
   ```
   url: 'https://openaisle.app'
   ```
3. Pick one bundle ID and make it consistent everywhere. Xcode's project already has `app.openaisle.scan` baked in, so the simplest fix is updating `appId` in `capacitor.config.ts` to match, rather than editing the Xcode project file.
4. Add the two missing keys to `ios/App/App/Info.plist`:
   ```
   NSCameraUsageDescription
   NSLocationWhenInUseUsageDescription
   ```
   With real, plain-language explanations of why the app wants each permission — Apple reviewers read these.
5. Push the changes into the native project:
   ```
   npx cap sync ios
   ```

**Why this matters:** without step 2, the app opens to a blank screen. Without step 4, it crashes the instant someone taps the scan button — a guaranteed rejection, not a maybe.

---

### Phase 2 — Get Xcode ready to sign

**Owner: your hands** — this is all inside Xcode's UI, ~15 minutes.

Signing is what lets Apple trust that a build actually came from you. It needs your Apple Developer account, which only you can attach.

1. Finish paying for Apple Developer Program enrollment (in progress) and wait for the confirmation email — usually fast, occasionally up to 48 hours.
2. Open the native project:
   ```
   npx cap open ios
   ```
3. In Xcode's left sidebar, click the **App** project → the **App** target → the **Signing & Capabilities** tab.
4. Check **Automatically manage signing**, then pick your name/team from the **Team** dropdown. Xcode requests a certificate and provisioning profile for you — no manual certificate wrangling needed.

---

### Phase 3 — Archive, upload, test

**Owner: your hands**, mostly clicking through Xcode — 30–60 minutes including Apple's processing wait.

This produces the actual binary Apple reviews, and gives you a private way to test it on your own phone before anyone else sees it.

1. At the top of Xcode, set the device selector to **Any iOS Device (arm64)** — archiving only works with this selected, not a simulator.
2. Menu bar → **Product** → **Archive**. Takes a few minutes; Xcode opens the Organizer window when it's done.
3. In Organizer, click **Distribute App** → **App Store Connect** → **Upload**. Follow the prompts with defaults.
4. Wait for Apple's "processing complete" email (10–30 minutes), then open App Store Connect → your app → **TestFlight** tab.
5. Add yourself as an internal tester, install the build via the TestFlight app on your own iPhone, and actually use it — scan a real price tag, confirm the camera and location prompts show your new usage text, confirm it loads the live site.

**Why this matters:** TestFlight is your safety net. Anything that would get the submission rejected — a crash, a broken permission prompt — shows up here first, privately, with no review clock running.

---

### Phase 4 — Build the store listing

**Owner: your hands** — App Store Connect forms, plus hosting two small pages.

This is the storefront page shoppers see before installing — Apple won't let you submit without it being complete.

- **Privacy policy URL** — required field, no placeholder allowed. Fastest path: add a real `/privacy` page to the Next.js app itself, since it's already live at openaisle.app — no separate hosting needed.
- **Support URL** — same idea: a simple contact page or even a working `mailto:` link.
- **App Information** — name, category, and the age-rating questionnaire. Location use and user-generated content will likely push the rating above the default 4+.
- **Version details** — screenshots (6.9" iPhone size is required), description, keywords, promotional text.
- **Content moderation** — before submitting, confirm there's a way for a user to report a post and block another user. Apple checks this by hand for apps with social features, and it's one of the more common first-submission rejections for crowdsourced apps.

---

### Phase 5 — Submit for review

**Owner: your hands** — a form and a wait.

1. Attach the TestFlight build you already validated in Phase 3 to this version.
2. Answer the export compliance question — standard HTTPS traffic usually qualifies as exempt — and the content rights questions.
3. Submit for review.
4. Typical wait is 24–48 hours. Given the permissions and user-generated-content surface area here, budget mentally for one rejection round rather than treating it as a failure if it happens.
5. If rejected: read the specific guideline number Apple cites, fix exactly that, and resubmit. Don't appeal before fixing — it's slower.

---

### Phase 6 — After you're live

**Owner: mixed** — most updates need no App Store involvement at all.

Because the app loads your live site instead of bundling a copy, most future changes ship the moment you deploy to Vercel — no new App Store submission required.

- A new submission is only needed when the _native shell itself_ changes — new permissions, new Capacitor plugins, a new app icon, and so on.
- When it is needed, bump `CURRENT_PROJECT_VERSION` (build number, increment every upload) and `MARKETING_VERSION` (the version users see, e.g. 1.0 → 1.1) in Xcode before archiving.
- Once you're doing this more than a couple of times, it's worth setting up `fastlane` to automate the archive-and-upload steps instead of clicking through Xcode each time — not needed for the first submission.

---

_Visual version: published as a Claude artifact in this conversation. This file is intentionally left untracked — `git add` it yourself if you want it in the repo._
