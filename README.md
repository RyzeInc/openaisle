# OpenAisle

Grocery prices, logged by the people who shop there. This repository holds the public website and the app, built with Next.js, Convex and Clerk.

## Public website

| Route | What it is |
|-------|------------|
| `/` | Landing page. Leads with price search. |
| `/find`, `/find/[id]` | Price search and one item store by store. No account needed. |
| `/about` | Why it exists and how trust works. |
| `/charter` | Numbered promises, and what happens to scanned photos. |
| `/money` | Running costs, who pays, and what happens if that changes. |
| `/credits` | Open data and photo credits. |

Rules for the public pages:

- Show only real records. Anything made up is labelled "Example".
- Price verdicts (cheapest, typical, high) come from `lib/priceCompare.ts`. Prices older than 30 days get none, which the charter promises.
- Keep the Open Food Facts and OpenStreetMap credits wherever their data appears.
- Public pages allow pinch zoom. App screens opt out by exporting `lib/appViewport.ts` from their layout.

---

## 🔧 Team Contributors

| Name | Role | Contribution |
|------|------|--------------|
| **Teir** | Architecture Lead | Technical foundation, system design, pattern establishment, architectural governance, scaling strategy |
| **Durina** | Full-Stack Core Features | Payments integration (Plaid), core product workflows, feature shipping |
| **Telamos** | Full-Stack Parallel Build | Backend architecture, database schema, Convex setup, multi-income aggregation, systems reliability |
| **Ren** | QA/Release Engineer | Quality assurance, release readiness, regression prevention, test infrastructure, production stability |

## 🍎 iOS Development (NEW!)

Want to test the app on your iPhone with live reload?

**[👉 START HERE: IOS_START_HERE.md](./IOS_START_HERE.md)**

Quick summary:
```bash
npm run iphone:ip           # Get your Mac's IP
npm run dev                 # Terminal 1: Start dev server
npm run ios:setup           # Terminal 2: Open Xcode
# Then in Xcode: Select iPhone → Click Run ▶️
# Edit code → Watch iPhone update instantly!
```

Full guides:
- 📱 [iOS Development Guide](./IOS_DEVELOPMENT_GUIDE.md) - Complete reference
- 🧪 [iPhone Testing Guide](./IPHONE_TESTING_GUIDE.md) - Testing checklist
- 📦 [Deployment Guide](./IPHONE_DEPLOYMENT_GUIDE.md) - PWA vs Native options

---

## Quick start

1. Install dependencies

```bash
npm install
# or
yarn install
# or
pnpm install
```

2. Run development server

```bash
npm run dev
```

3. Build for production

```bash
npm run build
npm run start
```

4. **For iPhone testing** → See iOS Development section above

## Project structure

- `/app` — Next.js App Router pages and API routes
- `/components` — UI components (`landing/` and `find/` make up the public site)
- `/convex` — backend schema and functions
- `/lib` — shared logic
- `/public/photos` — stock photos used on the public site, credited at `/credits`
- `/ios` — Capacitor iOS project (native app wrapper)
- `/scripts` — helper scripts for development
This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).


## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
