# OpenAisle Launch Readiness Checklist (Revised)

**Assessment Date:** February 27, 2026  
**Status:** Pre-Launch Analysis  
**Current Build:** commit 265e129 (launch readiness doc added)  
**Revised by:** Dylan Lewis (Core Priorities)

---

## Executive Summary

OpenAisle is **architecturally complete** but **user experience incomplete** for launch. The trust system works, but 3 critical UX flows must be optimized:

1. **Native Login Experience** — Clerk feels external, not part of the app
2. **Receipt Scanning Pipeline** — LLM-based parsing is slow, need optimized OCR + barcode flow
3. **Data Collection UX** — Need to study & replicate Ibotta/Fetch patterns for user-generated data
4. **Web UI Polish** — Overall webapp needs visual + interaction design improvements

**Key Reframe:** No cold-start seeding. Crowdsource is the feature. Focus on making data collection smooth, trustworthy, and addictive.

**Estimated runway to launch:** 4-6 weeks with focused execution

---

## 🎯 CRITICAL PRIORITIES (Block Launch)

### 1. Native Login Experience (Clerk Integration)

**Status:** ⚠️ WORKS BUT NOT NATIVE  
**Severity:** CRITICAL — First impression matters  
**Impact:** Users see Clerk modal/redirect → doesn't feel like the app

#### Current Issues

Clerk sign-in currently:
- Opens modal dialog (breaks immersion)
- Redirects to external Clerk domain (breaks brand)
- Doesn't integrate with app's visual design
- No smooth context recovery (user scans, gets asked to login, loses scan)
- Mobile sign-up flow is clunky (password entry on tiny screen)

#### What's Needed

**A. Embedded Sign-In Component**
```
Replace Clerk modal with embedded sign-in that:
- Lives inside the app UI (no redirect)
- Matches OpenAisle design language
- Shows on signup route + contextual prompts
- Smooth transition post-auth back to user's last action
```

**B. Contextual Auth Prompts**
```
UX Flow:
User tries to submit price → auth modal appears inline
"Sign in to confirm your price"
Options: Google, Apple, Magic Link (not password field)
Post-auth → redirect to price submit (not homepage)
```

**C. Social Login First**
```
Lead with:
- Google (fastest)
- Apple (for iOS/Mac)
- Email magic link (no password needed)
- Password only as fallback
```

**D. Mobile-First Sign-Up**
```
Current: Email + password (painful on mobile)
Better: Tap "Google" → sign in with face/fingerprint → done
Goal: <20 seconds from app install to first price submit
```

#### Success Criteria

```
✅ User opens app → no Clerk branding visible
✅ User tries to scan price → smooth native auth prompt
✅ User signs in with Google/Apple → instant redirect to scan
✅ Sign-up to first scan: <60 seconds on mobile
✅ Retention: 40%+ of users who sign up return day 2
```

#### Implementation Research Needed

- [ ] Clerk embedded sign-in best practices
- [ ] How other apps (Venmo, Splitwise, etc.) handle native auth
- [ ] Custom theming for Clerk to match OpenAisle
- [ ] Context preservation on redirect (preserve scan state)

**Research Owner:** Frontend / UX sub-agent  
**Implementation Owner:** Frontend dev  
**Effort:** 6-8 hours  
**Timeline:** 1-2 days

---

### 2. Receipt Scanning Pipeline Optimization

**Status:** ⚠️ SLOW & EXPENSIVE  
**Severity:** CRITICAL — Core feature must be fast  
**Impact:** Slow scanning kills adoption (users get frustrated, abandon)

#### Current Approach

**What's working:**
- Groq LLM for OCR + parsing (works but slow)
- Identifies products + prices
- Matches to database

**What's slow:**
- LLM calls cost ~0.5¢ per receipt (adds up with scale)
- Response time: 3-5 seconds (feels sluggish)
- Fails on low-light/blurry images
- No barcode follow-up (can't resolve ambiguity)

#### Research Goal

**Find faster, cheaper alternative:**

```
Option 1: Local OCR (Tesseract.js)
- Free, open-source
- Runs on device (no API latency)
- Fast: <1 second
- Drawback: Less accurate on slanted/low-light images

Option 2: Hybrid (OCR + Barcode)
- Use free OCR for text extraction
- Then scan barcodes of items for verification
- User scans receipt → extract text → show items → user confirms with barcode
- Much more accurate, still fast

Option 3: Google Vision API (free tier)
- 1000 calls/month free
- Document OCR (designed for receipts)
- Better accuracy than Tesseract
- Still cheaper than LLM

Option 4: Paddle OCR (free, on-device)
- Already in your repo (yolov8n.pt)
- Fast, accurate
- No API costs
```

#### Benchmark Target

```
Requirement:
- Receipt parsing: <2 seconds
- Cost: <$0.01 per receipt (or free)
- Accuracy: 95%+ on common items
- Mobile-friendly: Works on older phones
```

#### Competitive Research

**How does Ibotta collect receipt data?**
```
1. User takes photo of receipt
2. App auto-crops receipt area
3. OCR extracts items + prices
4. User can manually confirm/edit items
5. User scans barcodes of items (optional but encouraged)
6. Submission = text data + barcodes + photo
7. Confidence based on barcode verification
```

**How does Fetch Rewards do it?**
```
Similar flow:
1. Receipt photo
2. Auto-parsing (fast)
3. Manual review: User confirms items
4. Barcode scan for ambiguous items
5. Gamified: Points for accuracy
```

**Key insight:** Both use barcode follow-up as verification step, not OCR as primary.

#### What We Should Replicate

```
Receipt flow:
1. User takes photo → auto-crop receipt
2. Fast OCR (Tesseract or Paddle) extracts items + prices
3. Show extracted data to user (editable)
4. User can:
   a. Confirm without barcode ("looks right")
   b. Scan barcodes of items for verification ("verify with barcode")
5. Submit with confidence level based on verification method
6. Barcode scan = higher confidence than OCR alone
```

**This gives us:**
- Fast processing (<1 second)
- Low cost (free if Tesseract/Paddle)
- Optional barcode verification
- Higher accuracy through user confirmation
- Better data quality (user input caught errors)

#### Success Criteria

```
✅ Receipt parsing: <2 seconds end-to-end
✅ Cost: Free or <$0.001 per receipt
✅ Accuracy: 95%+ on common items
✅ UX: 5-step flow (photo → extract → confirm → optionally barcode → submit)
✅ User satisfaction: 80%+ of receipts parsed correctly on first try
```

#### Implementation Research Needed

- [ ] Benchmark Tesseract vs Paddle vs Google Vision API
- [ ] Measure accuracy on sample receipts (low-light, slanted, wrinkled)
- [ ] Design barcode follow-up UX
- [ ] Test with Ibotta/Fetch to reverse-engineer their exact flows
- [ ] Cost analysis: Current (Groq) vs proposed (free/cheap OCR)

**Research Owner:** Backend/ML sub-agent  
**Implementation Owner:** Backend + Mobile dev  
**Effort:** 8-12 hours research + 12-16 hours implementation  
**Timeline:** 2-4 days

---

### 3. Data Collection UX (Replicate Ibotta/Fetch)

**Status:** ❌ NOT DESIGNED  
**Severity:** CRITICAL — How users confirm prices is everything  
**Impact:** Bad UX = unreliable data, low participation

#### Current State

Users can:
- [ ] Scan price tags (works)
- [ ] Upload receipts (slow, clunky)
- [ ] Manual entry (not designed yet)

**Missing:**
- No guidance on how to verify prices (photo? scan? both?)
- No reward for accuracy
- No social proof (see what other scouts verified)
- Confusing what makes a "good" submission

#### What Ibotta Does (Best in Class)

```
1. Receipt submission → instant points (reward immediate)
2. Receipt review → get feedback same day
3. Accuracy score → public stat on profile
4. Weekly leaderboard → compete for bonus points
5. Challenge submissions → "verify 5 prices today" → earn bonus
6. Social proof → "123 scouts confirmed this price" → builds trust

UX principles:
- Every action gets feedback (you just earned X points!)
- Transparent scoring (see why your submission was rejected)
- Streaks matter (consistent contributors get bonuses)
- Gamification drives quality (high-accuracy scouts get trusted badge)
```

#### What We Should Build

**Phase 1: Barcode-Based Pricing**

```
UX Flow:
1. User taps "Scan Price Tag"
2. Camera opens
3. Scans item barcode → pulls product from database
4. Scans price label → extracts price (or manual entry)
5. Takes photo of price tag as evidence
6. Submits → immediate confirmation
7. "Great! You're now at 🔥 7-day streak"
```

**Phase 2: Receipt-Based Pricing (after optimized OCR)**

```
UX Flow:
1. User takes receipt photo
2. OCR extracts items + prices
3. Shows extracted data for manual review
4. User can:
   a. Tap barcode icon → scan item barcodes for verification
   b. Tap "looks good" → submit as-is with OCR confidence
5. Submit → immediate feedback

"You submitted 12 items. 10 matched our database, 2 are new products."
Points: 50 base + 20 for barcode verification = 70 points
Accuracy: 95% (you're in top 10% of scouts!)
```

**Phase 3: Gamification Loop**

```
Every submission shows:
- Points earned (immediate reward)
- Accuracy percentage (competitive)
- Streak status (🔥 7-day streak, keep it up!)
- Comparison ("94% is better than 73% of scouts")
- Next milestone ("4 more verified items → unlock badge")

Weekly challenge:
- "Verify 20 prices this week" → +100 bonus points
- "Find a price drop" → +50 bonus
- "Scout 5 new products" → +75 bonus
```

#### Success Criteria

```
✅ Users understand what makes a "good" price submission
✅ 70%+ of submissions include photo evidence
✅ 60%+ of users submit ≥2 prices in first week
✅ Leaderboard drives repeat usage (want to climb ranks)
✅ Gamification is non-annoying (points matter, but not pushy)
```

#### Implementation Research Needed

- [ ] Deep dive on Ibotta's submission flow (use app, take notes)
- [ ] Deep dive on Fetch's gamification (points, streaks, badges)
- [ ] Analyze common reasons users stop submitting (exit interviews?)
- [ ] Design barcode scanning UX (in-app camera, auto-detect)
- [ ] Sketch gamification dashboard (points, accuracy, streaks, badges)

**Research Owner:** UX/Product sub-agent  
**Implementation Owner:** Frontend + Product  
**Effort:** 6-8 hours research + 16-20 hours design/implementation  
**Timeline:** 3-5 days

---

### 4. Web UI/UX Audit & Redesign

**Status:** ⚠️ FUNCTIONAL BUT NEEDS POLISH  
**Severity:** HIGH — First impressions matter  
**Impact:** Ugly UI = low credibility, low adoption

#### Current Issues (To Research)

- [ ] Market page: Unclear what it's for (trends? prices? where to tap?)
- [ ] Product detail: Too much info, hard to scan quickly
- [ ] Scan tab: Not obvious what to do (how do you scan a price?)
- [ ] Navigation: Where do I go? (Tabs? Menu? Both?)
- [ ] Mobile responsiveness: Awkward on small screens
- [ ] Color/typography: Inconsistent (too many font sizes?)
- [ ] Whitespace: Either too much or too little
- [ ] Buttons: Hard to see call-to-action

#### Success Criteria

```
✅ First-time user: Can submit a price in <60 seconds
✅ Mobile: App is just as easy on 6" phone as desktop
✅ Visual hierarchy: Most important info jumps out
✅ Accessibility: 4.5+ Lighthouse score, keyboard navigable
✅ Speed: All pages load <2 seconds
✅ Brand: App feels premium (not "startup in a weekend")
```

#### Implementation Research Needed

- [ ] Usability test with 5 new users (watch them use the app)
- [ ] Accessibility audit (WCAG 2.1 AA)
- [ ] Mobile screenshot review (how does it look on iPhone SE?)
- [ ] Competitor analysis (how do Ibotta/Fetch/GroceryPal UI look?)
- [ ] Design system audit (too many colors? fonts? component inconsistency?)
- [ ] Analytics: Where do users drop off? (might show UX problems)

**Research Owner:** Design/UX sub-agent  
**Implementation Owner:** Design + Frontend  
**Effort:** 4-6 hours research + 20-30 hours design/implementation  
**Timeline:** 4-6 days

---

## 📊 SECONDARY PRIORITIES (Week 2+)

### 5. Data Quality & Moderation

**Status:** ✅ ARCHITECTURE DONE (from sub-agents)  
**What's ready:** Confidence scoring, dispute system, leaderboard  
**What's needed:** Moderation workflow, input validation, outlier detection

See INTEGRATION_COMPLETE.md for technical details. This is lower priority because we need data flow UX locked first.

---

### 6. Retention & Engagement

**Status:** ⚠️ PARTIALLY DONE  
**What exists:** Leaderboard ✅, Confidence badges ✅  
**What's needed:** Streaks, badges, notifications, weekly challenges

Depends on gamification UX being finalized first. Can start design now, implement after data collection UX is locked.

---

### 7. Operations & Compliance

**Status:** ❌ NOT STARTED  
**What's needed:** Support email, legal docs, incident runbook, monitoring

Can run parallel with dev work. Not blocking launch but needed before Day 1 users.

---

## ✅ ALREADY COMPLETE

- ✅ **Backend APIs** (consensus, confidence, disputes, leaderboard, evidence)
- ✅ **UI Components** (LeaderboardWidget, ConfidenceBadge, DisputeBadge)
- ✅ **iOS Integration** (Capacitor framework)
- ✅ **Barcode Scanning** (YOLO + PaddleOCR already in repo)
- ✅ **Market Page** (price trends, activity feed, store exchanges)
- ✅ **Receipt Parsing** (currently using Groq LLM, ready for optimization)
- ✅ **Build Pipeline** (Next.js, Vercel deployment, auto-scaling)

---

## 📈 REVISED TIMELINE TO LAUNCH

| Phase | Focus | Effort | Timeline | Owner |
|-------|-------|--------|----------|-------|
| **Research** | Auth UX, Receipt pipeline, Data collection, UI audit | 24h | 1-2 days | Sub-agents (4 parallel) |
| **Design** | Finalize UX flows, wireframes, design system | 12h | 1 day | Design team |
| **Phase 1** | Native auth + optimized receipt scanning | 20h | 2 days | Frontend + Backend |
| **Phase 2** | Data collection gamification + UI polish | 40h | 3-4 days | Frontend + Design |
| **Phase 3** | Moderation + ops + compliance | 20h | 2 days | Backend + Ops |
| **Testing** | QA + user feedback + iteration | 16h | 2 days | QA team |

**Total Development:** 130 hours ≈ 3-4 weeks (focused team)  
**Total Timeline:** 4-6 weeks to launch (vs 6-8 before)

---

## 🚀 IMMEDIATE NEXT STEPS (Right Now)

### Spawn 4 Research Sub-Agents (in parallel)

**1. Auth UX Research** (6-8 hours)
```
Task:
- Research Clerk embedded sign-in best practices
- Study how Venmo, Splitwise, Uber handle native mobile auth
- Analyze iPhone sign-in with Google/Apple (Face ID flow)
- Document findings + UX recommendations
Deliverable: 1-page doc with auth UX strategy
```

**2. Receipt Scanning Optimization** (8 hours)
```
Task:
- Benchmark Tesseract vs Paddle vs Google Vision API
- Test on 10 sample receipts (low-light, slanted, crumpled)
- Measure accuracy + speed + cost for each
- Design barcode follow-up UX (wireframes)
- Document findings + recommended approach
Deliverable: Comparison doc + proposed pipeline design
```

**3. Data Collection UX (Ibotta/Fetch Research)** (6-8 hours)
```
Task:
- Use Ibotta app, document exact UX flow for receipt submission
- Use Fetch Rewards, document gamification mechanics
- Analyze what makes users keep submitting (streaks? leaderboard? points?)
- Reverse-engineer confidence scoring (how do they build trust?)
- Sketch OpenAisle data collection flow
Deliverable: Detailed UX specification + wireframes for barcode + receipt flows
```

**4. Web UI/UX Audit** (6 hours)
```
Task:
- Usability test with 3-5 new users (record sessions)
- Screenshot review: How does app look on iPhone SE + iPad + desktop?
- Accessibility audit: Run Lighthouse, check keyboard nav
- Competitor analysis: Screenshots of Ibotta, Fetch, GroceryPal
- Document top 10 UX problems + recommendations
Deliverable: Audit report + priority fixes list
```

---

### Then Spawn 2 Implementation Sub-Agents (based on findings)

**5. Native Auth Implementation** (8 hours)
```
Based on research findings:
- Implement Clerk embedded sign-in
- Custom theming to match brand
- Context preservation on auth redirect
- Social login (Google, Apple)
- Magic link (no password)
Deliverable: Native auth working end-to-end
```

**6. Receipt Pipeline Optimization** (16 hours)
```
Based on research findings:
- Implement chosen OCR solution (Tesseract/Paddle/Google)
- Build barcode scanning UX
- Test accuracy on sample receipts
- Optimize speed (<2 seconds)
- Document setup for future devs
Deliverable: Fast, accurate receipt scanning pipeline
```

---

## 📋 Launch Readiness Checklist (Revised)

**Critical Path (Must-Have):**
- [ ] Research: Auth UX strategy finalized
- [ ] Research: Receipt pipeline optimized
- [ ] Research: Data collection UX designed
- [ ] Implementation: Native auth working
- [ ] Implementation: Receipt scanning <2 seconds
- [ ] Implementation: Gamification dashboard live
- [ ] Testing: Usability test passes
- [ ] Launch: Public beta with 100 users

**Secondary (Can Add Soon After):**
- [ ] Moderation workflow live
- [ ] Advanced retention loops (challenges, badges, streaks)
- [ ] Full compliance docs
- [ ] Advanced analytics

---

## 💡 Philosophy

**Original Checklist focused on:** Building safety rails, preventing abuse, managing empty database

**Revised Checklist focuses on:** Making users WANT to submit data, making it FAST and EASY, building trust through transparency

**The shift:** Instead of seeding data (wrong), make the submission flow so good users can't resist participating.

---

## Ready to Start Research?

I can spawn 4 research sub-agents right now to investigate:
1. Native auth best practices
2. Receipt OCR benchmarks + barcode UX
3. Ibotta/Fetch data collection mechanics
4. Web UI/UX audit

Then based on findings, spawn implementation teams.

**Shall I start?**
