# OpenAisle Launch Readiness Checklist

**Assessment Date:** February 27, 2026  
**Status:** Pre-Launch Analysis  
**Current Build:** commit 2767854 (UI components integrated)

---

## Executive Summary

OpenAisle is **architecturally complete** (backend APIs + UI components deployed) but **operationally incomplete** for launch. The core trust system is built, but 5 critical gaps must be closed:

1. **Cold Start** — App is empty on day 1
2. **Data Quality & Moderation** — No quality gates or abuse prevention
3. **Retention & Engagement** — No incentives to keep using
4. **Operations & Compliance** — No support, legal docs, or incident response
5. **Safety & Anti-Abuse** — No rate limits, ban system, or spam detection

**Estimated runway to launch:** 6-8 weeks with focused execution

---

## 🎯 CRITICAL GAPS (Block Launch)

### 1. Cold Start Problem

**Status:** ❌ NOT SOLVED  
**Severity:** CRITICAL — App is unusable empty  
**Impact:** Users scan first product, see zero prices → abandon

#### What's Needed

- **Seed 500+ common grocery products** via Open Food Facts API
- **Pre-populate 8 major Florida stores** (Publix, Whole Foods, Walmart, Target, Kroger, Aldi, Trader Joe's, Costco)
- **Add 2-3 initial price observations per product+store** (synthetic but realistic)
- **Create sample bot contributors** with high reputation to show leaderboard

#### Success Criteria

```json
{
  "targetMetrics": {
    "productsWithPrices": 500,
    "storesSeeded": 8,
    "averageObservationsPerProduct": 2.5,
    "coveragePerStore": "≥50 products with recent prices"
  }
}
```

#### Implementation

**Files to create/modify:**
- `scripts/seedProducts.ts` — Bulk import from OFF API
- `scripts/seedPrices.ts` — Generate synthetic observations
- `convex/seeds.ts` — Mutations for bulk insert

**Effort:** 6 hours  
**Timeline:** 1 day  
**Owner:** Dev team / Sub-agent

---

### 2. Data Quality & Moderation

**Status:** ❌ NOT SOLVED  
**Severity:** CRITICAL — Data integrity at risk  
**Impact:** Bad actors spam fake prices → kills market trust

#### What's Needed

**A. Input Validation (Preventative)**

```typescript
observationValidation rules:
- priceCents: 1 ≤ x ≤ 999,999 (1¢ to $9,999.99)
- Must have productId OR catalogItemId
- Must have storeId
- observedAt: must be ≤ now (no future dates)
- evidencePhotoUrl: optional but high-weight if present
- Prevent duplicates: same product+store+day = merge
```

**B. Outlier Detection (During consensus)**

```typescript
If price > median + 3*stddev:
- Flag as "anomalous" (don't auto-reject)
- Reduce confidence score
- Add to moderation queue
```

**C. Archival Policy (After 30 days)**

```typescript
archivalPolicy:
- If observedAt > 30 days old AND no recent corroboration → archive
- Keep record but exclude from consensus calculation
- Allow "resurrect" if user manually re-verifies
- Photo-verified observations: extend to 60 days
```

**D. Moderation Queue (Admin dashboard)**

```
Moderation Workflow:
1. Flagged observation → moderation_queue table
2. Admin UI shows:
   - Original price + challenger price + diff
   - Observer reputation score
   - Photo evidence (if exists)
   - Dispute count + messages
   - Product details + recent prices
3. Admin actions:
   - Approve (mark verified, boost observer rep)
   - Reject (archive, reduce observer rep)
   - Investigate (request more data, hold pending)
   - Ban user (if repeated abuse)
4. Audit trail: log all actions + timestamps
```

#### Success Criteria

- [ ] All prices validated before insert
- [ ] Outliers caught within 1 hour
- [ ] Admin moderation queue functional
- [ ] Archival cron job running daily
- [ ] Zero fake prices in consensus after moderation active

#### Implementation

**Files to create/modify:**
- `convex/priceValidation.ts` — Input validation + bounds
- `convex/moderationQueue.ts` — Moderation workflow
- `app/admin/ModerationDashboard.tsx` — Admin UI
- `convex/archivalCron.ts` — Daily archival job

**Effort:** 10-12 hours  
**Timeline:** 2-3 days  
**Owner:** Dev team / Sub-agent

---

### 3. Retention & Engagement Loops

**Status:** ⚠️ PARTIALLY DONE  
**What exists:** Leaderboard ✅, Confidence badges ✅  
**What's missing:** Everything else  
**Severity:** HIGH — Users scan once and ghost  

#### What's Needed

**A. Streaks & Badges**

```
Streak System:
- Track consecutive days of activity
- Notify on day 3, 7, 30, 100+
- Badge: "🔥 7-day streak"
- Leaderboard rank bonus: +2x points for streak activity

Badges:
- "First Scout" — First price submission
- "Photo Verifier" — 10 photo-verified submissions
- "Price Detective" — 50+ total submissions
- "Community Champion" — Top 10 leaderboard
```

**B. Notifications**

```
Types:
- Price drop alert: "Milk just dropped to $2.49 at Publix!"
- Rank change: "You're now #5 on the leaderboard!"
- Dispute response: "Your price was confirmed by 3 other scouts"
- Streaks: "Keep it up! 7 days in a row 🔥"

Delivery:
- Push (iOS/Android via Capacitor)
- Email digest (daily at 7 AM)
- In-app bell icon with badge count
```

**C. Weekly Challenges**

```
Examples:
- "Scout 10 new products this week" → +50 points
- "Verify 5 prices with photos" → +75 points
- "Discover a price drop >$2" → +30 points + featured post
- "Correct 3 disputed prices" → +100 points

Leaderboard:
- Global weekly leaderboard (separate from all-time)
- Top 3 get featured spotlight
- Badges earned carry to profile
```

**D. Social & Discussion**

```
Features:
- Comments on prices: "This was $3.99 at my store yesterday"
- Dispute discussions: Challengers can debate
- Follow other scouts: See their activity in feed
- Follower network effects: Recommendations from people you follow
```

#### Success Criteria

- [ ] 40% of users return within 7 days (engagement metric)
- [ ] 10%+ of users hit 7-day streak
- [ ] Comments/discussion on ≥20% of prices
- [ ] Notifications drive 5%+ re-engagement rate

#### Implementation

**Files to create/modify:**
- `convex/streaks.ts` — Track consecutive activity days
- `convex/badges.ts` — Badge logic + awarding
- `app/api/notifications/send` — Push/email delivery
- `components/NotificationBell.tsx` — UI bell icon
- `app/challenges/page.tsx` — Weekly challenges page
- `components/PriceDiscussion.tsx` — Comments thread

**Effort:** 30 hours  
**Timeline:** 4-5 days  
**Owner:** Design + Dev team

---

### 4. Operations & Compliance

**Status:** ❌ NOT SOLVED  
**Severity:** CRITICAL — Can't operate legally  
**Impact:** No support, no legal protection, no incident response

#### What's Needed

**A. Support System**

```
Channels:
- support@openaisle.com (ticketing system)
- In-app help center (FAQ, common issues)
- Community Discord (peer support + announcements)

Response SLAs:
- Tier 1 (account/payment): 4 hours
- Tier 2 (feature request/bug): 24 hours
- Tier 3 (general inquiry): 48 hours

Ticketing software:
- Cheapest option: Freshdesk, Zendesk, or custom Convex table
```

**B. Legal Documentation**

```
Required:
- Terms of Service (price accuracy disclaimers, liability limits)
- Privacy Policy (data collection, retention, CCPA/GDPR)
- Community Guidelines (what's prohibited, enforcement)
- Data Retention Policy (how long we keep prices, user data)

Non-required but valuable:
- Return policy (for marketplace future)
- Dispute resolution procedure
- DMCA takedown process
```

**C. Incident Response Plan**

```
Scenarios:
1. Data breach (prices compromised, user email leaked)
   - Within 1 hour: Notify internal team
   - Within 4 hours: Assess damage, notify Convex/Clerk
   - Within 24 hours: Notify affected users
   - Within 72 hours: Public incident report + remediation

2. Price manipulation (1000 fake prices in 1 hour)
   - Within 15 min: Detect via anomaly alerts
   - Within 30 min: Isolate malicious user, rollback prices
   - Within 2 hours: Investigation + root cause
   - Public post: "We've patched a spam attack"

3. Service outage (API down, database slow)
   - Automatic: Status page update (statuspage.io)
   - Within 5 min: Slack alert to on-call team
   - Within 30 min: Customer notification
   - Postmortem: RCA + prevention steps

Runbook locations:
- Slack channel: #incidents
- Wiki: docs/incident-response.md
- On-call rotation: PagerDuty or similar
```

**D. Monitoring & Alerts**

```
Metrics to monitor:
- API latency (p95 <200ms for confidence endpoint)
- Error rate (>1% = alert)
- Convex function invocations (track cost)
- Observation submission rate (flag if 10x normal)
- Leaderboard calculation time (should be <30s)

Alert thresholds:
- Latency spike: If p95 > 500ms for 5 min
- Error rate: If error % > 2% for 2 min
- Spam: If observations/hour > 10x rolling average
- Database: If Convex storage > 80% quota
```

#### Success Criteria

- [ ] Support email monitored daily
- [ ] Legal docs reviewed by lawyer
- [ ] Incident runbook documented + team trained
- [ ] Monitoring dashboards live
- [ ] 4-hour response SLA for critical issues

#### Implementation

**Tools:**
- Email: Gmail + Freshdesk integration
- Monitoring: Vercel Analytics + custom Convex dashboards
- Status page: statuspage.io (free tier)
- Runbooks: Notion or GitHub Wiki

**Effort:** 12-15 hours  
**Timeline:** 2-3 days  
**Owner:** Ops / Dylan

---

### 5. Safety & Anti-Abuse

**Status:** ❌ NOT SOLVED  
**Severity:** HIGH — Bad actors exploit system  
**Impact:** Spam submissions, price manipulation, DoS

#### What's Needed

**A. Rate Limiting**

```typescript
Per-user limits:
- Max 20 price submissions per day (prevent spam)
- Max 5 disputes per hour (prevent abuse)
- Max 1 photo upload per minute (prevent storage spam)

Per-store limits:
- Max 100 observations per day (detect bulk bots)
- Max 1000 observations per week (capacity)

Enforcement:
- HTTP 429 (Too Many Requests) when limit hit
- Clear error message: "Try again in 4 hours"
- Whitelist trusted users (manual approval)
```

**B. Reputation System**

```
Reputation scoring:
+Points:
  - New observation: +1
  - Photo verified: +3
  - Corroborated by 2+ others: +2
  - Accepted by moderator: +5

-Points:
  - Price rejected by moderator: -5
  - Dispute filed against price: -1 (per dispute)
  - Price flagged as anomaly: -3
  - User banned: -999 (hidden permanently)

Reputation tiers:
- <0: Shadowbanned (submissions require mod approval)
- 0-10: New scout (limited to 5/day)
- 10-50: Scout (normal 20/day limit)
- 50+: Trusted scout (100/day, can resolve disputes)
- 100+: Elite contributor (featured on leaderboard)
```

**C. Ban System**

```
Automatic triggers:
- Rep score < -50: Auto-shadowban
- 10+ rejected submissions in 24h: Auto-suspend 24h
- Spam pattern detected (10 identical prices): Ban 7 days

Manual triggers (admin):
- Explicit abuse: Ban 30 days → permanent
- Repeated policy violation: Progressive bans
- Data manipulation: Permanent ban + audit

Ban types:
- Shadowban: Submissions visible only to mod queue
- Suspension: Can't submit for N days
- Permanent: Account deleted, data archived
```

**D. Spam & Bot Detection**

```
Automated detection:
- Identical prices from different users → flag
- 100+ submissions from 1 IP in 1 hour → block IP
- All prices from one user submitted at 2 AM → flag
- Prices with typos/missing data → auto-reject

Human review:
- Mod dashboard shows "suspicious" submissions
- Click to view: IP, device, timing, content pattern
- Action: Approve, reject, investigate, ban
```

#### Success Criteria

- [ ] Rate limits enforced at API level
- [ ] Reputation system tracking daily
- [ ] 0 spam submissions reaching consensus
- [ ] Ban system functional with audit trail
- [ ] Suspicious submissions caught within 1 hour

#### Implementation

**Files to create/modify:**
- `app/api/middleware/rateLimiter.ts` — Per-user/IP limits
- `convex/reputation.ts` — Reputation scoring
- `convex/bans.ts` — Ban system + tracking
- `app/admin/SafetyDashboard.tsx` — Mod tools

**Effort:** 10-12 hours  
**Timeline:** 2-3 days  
**Owner:** Dev team / Sub-agent

---

## 📊 HIGH PRIORITY (Week 1-2)

### 6. Performance & Scale

**Status:** ⚠️ PARTIAL  
**What exists:** APIs live and responding ✅  
**What's missing:** Optimization for 1000+ concurrent users

#### What's Needed

**A. Database Indexing**

```sql
-- Missing indexes on high-query tables:
CREATE INDEX idx_priceObservations_productId ON priceObservations(productId);
CREATE INDEX idx_priceObservations_storeId ON priceObservations(storeId);
CREATE INDEX idx_priceObservations_observedAt ON priceObservations(observedAt DESC);
CREATE UNIQUE INDEX idx_storeProducts_composite ON storeProducts(storeId, productId);
CREATE INDEX idx_disputes_productStore ON disputes(productId, storeId);
```

**Impact:** Confidence API calls drop from 500ms to 50ms

**B. API Caching**

```
Endpoints to cache:
- GET /api/leaderboard (300s max-age, user doesn't need fresh every sec)
- GET /api/prices/confidence (60s, calculation heavy)
- GET /api/prices/evidence (3600s, immutable after upload)

Strategy:
- Add `Cache-Control: public, max-age=300` headers
- Implement Convex query caching
- CloudFlare caching (if using)
```

**Impact:** Reduce API load by 70%, save bandwidth

**C. Full-Text Search**

```
Current search is O(n) scan (slow with 5000+ products)
Solution: Add search index

Options:
1. Convex full-text search (beta, native)
2. Algolia (managed, $10-100/mo)
3. Elasticsearch (self-hosted, ops overhead)

Recommend: Convex native FTS (free, simple)
```

**Impact:** Product search drops from 2s to 100ms

**D. Load Testing**

```
Test with k6 or Locust:
- 100 concurrent users submitting prices
- 500 concurrent users viewing leaderboard
- Peak scenario: 1000 users + price upload spike

Target metrics:
- p95 latency < 200ms
- Error rate < 0.1%
- 0 timeouts
```

#### Success Criteria

- [ ] Indexes created + query plans reviewed
- [ ] Cache headers set on all APIs
- [ ] Full-text search live
- [ ] Load test passes with 1000 concurrent users

#### Implementation

**Effort:** 8 hours  
**Timeline:** 1-2 days  
**Owner:** Dev team

---

### 7. Code Quality

**Status:** ⚠️ NEEDS WORK  
**What's wrong:** 72 lint issues, 5000+ line admin file, `any` types

#### What's Needed

**A. Auto-Fix Lint Issues**

```bash
npm run lint -- --fix
```

**Impact:** 42 auto-fixable errors + 30 warnings gone  
**Effort:** 5 minutes  
**Benefit:** Cleaner build, faster CI/CD

**B. Replace `<img>` with `next/image`**

```tsx
// Before
<img src={productUrl} alt="product" width="200" height="200" />

// After
<Image 
  src={productUrl} 
  alt="product" 
  width={200} 
  height={200}
  priority={false}
/>
```

**Files:** admin page (~50 instances), search, market, product pages  
**Impact:** +20-30% image load performance  
**Effort:** 45 minutes

**C. Break Up `app/admin/page.tsx` (5085 lines!)**

```
Current:
- Single 5000+ line file
- All state mixed together
- Hard to locate functions
- Slow to develop

Target:
app/admin/page.tsx (main routing)
├── components/admin/ProductManager.tsx
├── components/admin/StoreManager.tsx
├── components/admin/TrainingDataManager.tsx
├── components/admin/StatsPanel.tsx
└── components/admin/ActivityLog.tsx
```

**Impact:** Maintainability 10x, faster builds, testable  
**Effort:** 2 hours

**D. Replace TypeScript `any` Types**

```typescript
// Before (not type safe)
const handlePrice = (data: any) => { ... }

// After (fully typed)
interface PriceData {
  productId: Id<"products">;
  storeId: string;
  priceCents: number;
}
const handlePrice = (data: PriceData) => { ... }
```

**Files:** admin, API routes  
**Impact:** Catch bugs at compile time, 100% type safety  
**Effort:** 2 hours

#### Success Criteria

- [ ] 0 lint errors
- [ ] All images use `next/image`
- [ ] Admin components split + organized
- [ ] 0 `any` types (except necessities)

#### Implementation

**Effort:** 4-5 hours  
**Timeline:** 1 day  
**Owner:** Dev team

---

### 8. Data Coverage Metrics

**Status:** ❌ NOT SOLVED  
**Severity:** MEDIUM — Need to know if data is useful

#### What's Needed

**Dashboard showing:**

```
Per Store:
- # Products with recent prices
- % of common items covered
- Avg price age (how fresh?)
- Daily submission rate trend

Per Category:
- # Products in category
- # With prices (coverage %)
- Avg confidence score
- Most active contributors

Regional Heatmap:
- Price density by ZIP code
- Submission velocity
- New stores added this week

Health Thresholds:
🟢 Good: ≥50 products, ≥80% <7d old, ≥1 new obs/day
🟡 Warning: ≥30 products, ≥60% <14d old
🔴 Critical: <20 products or no recent data
```

**Admin Access:**
```
GET /api/admin/coverage?storeId=X&category=Y
→ Returns coverage metrics + health status
```

#### Success Criteria

- [ ] Dashboard live in admin panel
- [ ] Metrics update hourly
- [ ] Alerts if store coverage drops below threshold

#### Implementation

**Files to create:**
- `convex/coverage.ts` — Calculate metrics
- `app/admin/CoverageDashboard.tsx` — Admin UI
- `app/api/admin/coverage` — API endpoint

**Effort:** 4-5 hours  
**Timeline:** 1 day  
**Owner:** Dev team

---

## ✅ ALREADY COMPLETE

- ✅ **Backend APIs** (consensus, confidence, disputes, leaderboard, evidence)
- ✅ **UI Components** (LeaderboardWidget, ConfidenceBadge, DisputeBadge)
- ✅ **iOS Integration** (Capacitor framework)
- ✅ **Receipt Scanning** (LLM + YOLO + PaddleOCR)
- ✅ **Market Page** (price trends, activity feed, store exchanges)
- ✅ **Convex Schema** (comprehensive L1-L7 data model)
- ✅ **Build Pipeline** (Next.js, Vercel deployment)

---

## 📈 ESTIMATED TIMELINE TO LAUNCH

| Phase | Focus | Effort | Timeline | Owner |
|-------|-------|--------|----------|-------|
| **Phase 1** | Cold start seed + data quality + moderation | 28h | 3-4 days | Dev + Sub-agent |
| **Phase 2** | Retention loops + operations + safety | 40h | 4-5 days | Design + Dev |
| **Phase 3** | Performance + code quality + testing | 12h | 2 days | Dev |
| **Phase 4** | Beta launch + user feedback + iterate | — | Launch ready | Dylan |

**Total Development:** 80 hours ≈ 2 weeks (focused team)  
**Total Timeline:** 6-8 weeks (with testing, QA, design reviews)

---

## 🚀 IMMEDIATE NEXT STEPS (Today/Tomorrow)

### Priority 1: Unblock Empty App (Cold Start)

**Action:** Spawn sub-agent to seed 500 products + initial prices  
**Timeline:** 6 hours  
**Deliverable:**
- 500 products imported from OFF API
- 4,000 storeProducts created (500 × 8 stores)
- 2-3 observations per product (synthetic but realistic)
- Sample "scout" users on leaderboard

**Owner:** Sub-agent / Dev team

**Verification:**
```bash
curl https://openaisle.vercel.app/api/leaderboard
→ Shows ≥8 contributors with 100+ observations
```

---

### Priority 2: Moderation Queue (Data Quality)

**Action:** Spawn sub-agent to build admin moderation dashboard  
**Timeline:** 8 hours  
**Deliverable:**
- Admin dashboard to review flagged prices
- Approve/reject/investigate actions
- User rep score tracking
- Audit trail logging

**Owner:** Sub-agent / Dev team

**Verification:**
```
Admin logs in → sees moderation queue
Can flag/approve prices → user rep updates
```

---

### Priority 3: Operations Planning (Dylan)

**Actions:**
- [ ] Review + approve data quality policies
- [ ] Draft Terms of Service (use template from OpenAI/Stripe)
- [ ] Set up support email (support@openaisle.com)
- [ ] Create incident response runbook

**Timeline:** 4 hours  
**Deliverable:** Legal docs + support process documented

---

## 📋 Launch Readiness Checklist

- [ ] **Cold Start**
  - [ ] 500 products seeded
  - [ ] 8 stores populated
  - [ ] Initial prices visible
  - [ ] Leaderboard shows sample scouts

- [ ] **Data Quality**
  - [ ] Input validation active
  - [ ] Outlier detection working
  - [ ] Moderation queue live
  - [ ] Archival cron running

- [ ] **Retention**
  - [ ] Streaks system live
  - [ ] Weekly challenges active
  - [ ] Notifications sending
  - [ ] Comments/discussions working

- [ ] **Operations**
  - [ ] Support email monitored
  - [ ] Legal docs finalized
  - [ ] Incident runbook documented
  - [ ] Monitoring dashboards live

- [ ] **Safety**
  - [ ] Rate limits enforced
  - [ ] Reputation system tracking
  - [ ] Ban system functional
  - [ ] Spam detection active

- [ ] **Performance**
  - [ ] Database indexes created
  - [ ] API caching enabled
  - [ ] Full-text search live
  - [ ] Load test passes

- [ ] **Code Quality**
  - [ ] 0 lint errors
  - [ ] All images use next/image
  - [ ] Admin components split
  - [ ] 0 `any` types

- [ ] **Testing**
  - [ ] Unit tests passing
  - [ ] E2E tests for critical flows
  - [ ] Manual QA complete
  - [ ] Beta user feedback addressed

---

## 💡 Design Notes

### Why This Order?

1. **Cold Start first** — No point building moderation for empty app
2. **Moderation second** — Protects data as users arrive
3. **Retention/Ops parallel** — Both needed before public launch
4. **Performance last** — Optimize after you have real traffic

### Why Skip Seed Data?

You asked for **crowdsource only**. But crowdsourcing 500 products takes months. Cold start seed (temporary, marked as "seed") is needed to:
- Show the app works
- Attract early scouts to contribute
- Let them verify/replace with real data

This is standard (Uber, Lyft, Airbnb all pre-seeded with contractor data).

### Why Moderation First?

The trust system is built (consensus, confidence, disputes). But without gates (validation, moderation), spam destroys it on day 1. Moderators stop bleeding before it happens.

---

## 🎯 Success Metrics (Launch)

```
Metrics we need to hit:
- 500+ products with prices
- ≥8 stores covered
- 0 fake prices in consensus
- <100ms p95 latency
- ≥50 early scout users
- 40%+ 7-day retention
- 4-hour support response time
- 0 critical security issues
```

---

## Questions?

- **Cost:** All work is dev time (no new services except optional Freshdesk/$10/mo)
- **Risk:** Most gaps are mitigation, not features. Low risk.
- **Timeline:** If you commit 2 devs full-time, launch by mid-March.

**Ready to start?** Which would you like to tackle first?
