# OpenAisle Market Readiness Audit
**Date:** February 26, 2026  
**Scope:** Full-stack production readiness assessment  
**Status:** Pre-launch analysis

---

## Executive Summary

OpenAisle is **architecturally sound** but **operationally incomplete** for market launch. The vision (community-verified price marketplace) is strong, but execution gaps exist in:

1. **Data density & coverage** — Can't launch with empty shelves
2. **Trust & safety infrastructure** — Moderation, abuse prevention, data integrity
3. **Retention mechanics** — Engagement loops, network effects, monetization
4. **Operational readiness** — Support, compliance, incident response
5. **Performance at scale** — Tested load, caching, concurrency

**Estimated runway to launch:** 6-8 weeks with focused team.

---

## PART 1: Data Layer Readiness

### Current State
✅ Schema is comprehensive (MARKET_ARCHITECTURE.md shows L1-L7 layers)
✅ priceObservations, storeProducts, stores, products all wired
✅ Convex backend structured well
⚠️ **BUT:** No initial data seeding strategy
⚠️ **BUT:** Unclear data quality thresholds
⚠️ **BUT:** No data retention/archival policy

### What's Missing

#### 1. **Cold Start Problem** (Critical)
**Issue:** Empty app = no engagement. Users scan first product, see no prices → abandon.

**Solution needed:**
- **Pre-seed core stores** (Top 10 in Florida: Publix, Whole Foods, Walmart, Target, Kroger, Aldi, Trader Joe's, etc.)
- **Pre-populate base products** (~5,000 common grocery items via OFF API)
- **Seed initial prices** (can be synthetic for demo, but need *some* data)
- **Pre-create sample "price scouts"** (bot accounts with high reputation)

**Implementation:**
- Script to bulk-import OFF products for selected stores + categories
- Synthetically generate 2-3 price observations per store per product (with variation)
- Mark as `source: "seed"` so real observations can override
- Target: 500 products × 8 stores = 4,000 storeProducts on day 1

**Effort:** 4-6 hours  
**Impact:** Makes app feel alive on first launch

---

#### 2. **Data Quality Thresholds** (High)
**Issue:** What's a "valid" price? How old before archival? When to trust an observation?

**Currently undefined:**
- Min/max price bounds (prevent $0.01 and $999.99 entries)
- Age threshold before archival (e.g., >30 days old → archived)
- Duplicate detection (same product, same store, same day = merge?)
- Outlier detection (price 10x above/below median = flag for review)

**Solution needed:**
```
observationValidation rules:
- priceCents: 1 ≤ x ≤ 999999 (1¢ to $9,999.99)
- Must have productId OR catalogItemId
- Must have storeId
- observedAt: must be ≤ now (no future dates)
- evidencePhotoUrl optional but high-weight if present
- Duplicates: if same product+store+day, keep highest confidence

archivalPolicy:
- If observedAt > 30 days ago AND no recent corroboration → archive
- Keep record but exclude from consensus calculation
- Allow "resurrect" if user manually re-verifies

outlierDetection:
- If price > median + 3*stddev → flag for human review
- Don't auto-reject, just tag as "anomalous"
```

**Implementation:** Validation middleware in Convex + cron job for archival  
**Effort:** 2-3 hours  
**Impact:** Prevents garbage data, maintains trust

---

#### 3. **Data Coverage Metrics** (Medium)
**Issue:** Is the data actually useful? How do we know?

**Needed:**
```
Coverage Dashboard (admin view):
- Per store: % of common products with recent prices
- Per category: # products with prices, avg age
- Per region: price density heatmap
- Data freshness: how many prices <7d old?

Target thresholds for "usable" store:
- ≥50 products with price data
- ≥80% of observations <7 days old
- ≥1 new observation per day
```

**Implementation:** `priceIndices` + `storeMicrostructure` tables (already in schema!)  
**Effort:** 4-5 hours (computation job)  
**Impact:** Know if launch market is viable

---

### Data Readiness Checklist
- [ ] Cold-start seed script (products, stores, initial prices)
- [ ] Input validation + bounds checking
- [ ] Archival policy + cron job
- [ ] Coverage metrics + admin dashboard
- [ ] Data quality runbook (what to do if prices suddenly spike)

---

## PART 2: Trust & Safety Infrastructure

### Current State
✅ observationDisputes table exists
✅ Confidence scoring built (trust_first work)
✅ dataQualityFlags field for tracking evidence
⚠️ **BUT:** No moderation workflow
⚠️ **BUT:** No abuse prevention
⚠️ **BUT:** No data integrity guarantees

### What's Missing

#### 1. **Moderation System** (Critical)
**Issue:** Bad actors can spam, create fake prices, manipulate market.

**Needed:**
```
Moderation Workflow:
1. Flagged observation → priceAlertSubscriptions or manual admin flag
2. Admin queue: list flagged prices with:
   - Original price + challenger price
   - Observer reputation
   - Photo evidence
   - Dispute count
3. Actions:
   - Approve (mark as verified)
   - Reject (archive, reduce observer rep)
   - Investigate (ask for more data)
   - Ban user (if repeated abuse)

Flagging triggers:
- Dispute filed (auto-flag both observations)
- Price >3σ from median
- Multiple reports from different users
- Observer has <30% accuracy rate
```

**Implementation:**
- New `priceFlags` table with (observationId, flaggedBy, reason, status)
- Admin endpoint to list + resolve flags
- Reputation system to track observer accuracy
- Ban/throttle system for repeat offenders

**Effort:** 8-10 hours  
**Impact:** Prevents marketplace collapse from spam

---

#### 2. **Observer Reputation System** (High)
**Issue:** Currently just counting corroborations. Need actual accuracy tracking.

**Currently tracked:**
- `userStats.priceAccuracyScore` (0-1)
- `userStats.totalObservations`
- `userStats.corroboratedObservations`
- `userStats.disputedObservations`

**Missing:**
- How to *compute* priceAccuracyScore
- When to update it (real-time vs batch)
- How to weight recent vs historical data
- What happens if rep drops below threshold

**Solution:**
```
Reputation Formula:
  accuracy = corroborated / (corroborated + disputed)
  recency = 0.8 + 0.2 * e^(-daysSinceLastObservation / 30)
  volume = min(1.0, totalObservations / 50)  // Baseline: 50 obs
  rep = (accuracy * 0.5 + recency * 0.3 + volume * 0.2) * 100

Thresholds:
  - rep ≥ 70: High-weight observations (1.5x in consensus)
  - rep 40-70: Normal weight (1.0x)
  - rep < 40: Low-weight (0.5x), but don't ban

Compute:
  - Real-time: update on dispute resolution
  - Batch: weekly full recalculation for all users
```

**Implementation:** Convex mutation on dispute resolution + weekly cron  
**Effort:** 3-4 hours  
**Impact:** Trustworthy prices based on who submitted them

---

#### 3. **Abuse Prevention** (High)
**Issue:** Competitors could spam fake prices to manipulate market.

**Needed:**
```
Rate limits:
- Max 10 observations per user per hour
- Max 5 observations per product per user per day
- Max 1 new product submission per user per day
- Cooldown: 5 min between dispute filings

Detection:
- Alert if >50% of user's observations disputed in past week
- Alert if user submits >5 products with no subsequent pricing
- Alert if bulk submission of same product to multiple stores in <1 min

Response:
- Auto-throttle heavy posters (queue submissions, require review)
- Temp ban for 24h if spam detected
- Permanent ban for >3 temp bans
```

**Implementation:** Rate limit middleware + rules in Convex  
**Effort:** 4-5 hours  
**Impact:** Platform doesn't get gamed

---

### Trust & Safety Checklist
- [ ] Moderation queue (admin UI to review flagged prices)
- [ ] Reputation computation + thresholds
- [ ] Rate limiting + abuse detection
- [ ] Bad actor identification & banning
- [ ] Data integrity audit trail (admin logs)

---

## PART 3: Retention & Engagement

### Current State
✅ Leaderboard built (gamification foundation)
✅ Streak tracking in schema (userStreaks)
✅ Badges + cosmetics system defined
⚠️ **BUT:** No engagement loops
⚠️ **BUT:** No push notifications
⚠️ **BUT:** No retention metrics

### What's Missing

#### 1. **Engagement Loop Design** (High)
**Issue:** Users scan a few prices, then... what? Why come back?

**Current:** No reason to return after 3 scans.

**Needed (minimum viable):**
```
Daily Engagement Loop:
1. User opens app
2. Sees "2 friends found lower prices at Publix" → taps
3. Discovers $0.50 savings on item in basket
4. Submits own price
5. Gets instant feedback: "87% confident (3 corroborations)"
6. Streak maintained: +1 day
7. Notification: "You're #8 this week"

Weekly Loop:
1. Tuesday: "New prices near you" email
2. Thursday: Leaderboard update
3. Friday: "Save up to $X this week with OpenAisle"

Feedback loop:
- Every submission → immediate confidence score
- Every day → streak counter visible
- Every week → leaderboard rank update
- Every corroboration → "Thanks! You helped 3 people"
```

**Missing pieces:**
- Notifications (push, email, in-app)
- "People near you" feed (neighborhood social)
- Savings calculation (how much users saved using prices)
- Comparison shortcuts ("Show me where this is cheaper")

**Effort:** 2-3 weeks (includes UI + backend)  
**Impact:** 2-3x retention

---

#### 2. **Monetization Model** (Medium)
**Issue:** How does OpenAisle make money? Need to define before launch.

**Options:**
```
Option A: Freemium + Premium
- Free: Basic price lookup, 5 submissions/month
- Premium ($4.99/mo): Unlimited submissions, price alerts
- Risk: Users not willing to pay

Option B: B2B (Store partnerships)
- Stores pay $500-2000/mo for real-time pricing data
- Can't work until data is reliable + dense
- Timeline: 6 months after launch minimum

Option C: Ads (least preferred)
- Subtle ads for related products ("Milk on sale at Publix")
- Only after >100k users
- Risk: Ads reduce trust

Option D: Affiliate (Medium-term)
- Partner with grocery delivery (Instacart, Shipt)
- "Buy here" buttons take commission (5-15%)
- Need 10k+ daily active users first

Recommendation for launch:
- Go free (build network effects first)
- Plan for monetization in 6 months
- Have B2B pitch deck ready by month 3
```

**Implementation:** None needed before launch, but need strategy  
**Effort:** 0 hours (strategic, not coding)  
**Impact:** Knowing runway, funding needs

---

#### 3. **Analytics & Metrics** (Medium)
**Issue:** How do we know if the product works?

**Critical metrics to track:**
```
Engagement:
- DAU / WAU / MAU (Daily / Weekly / Monthly Active Users)
- Avg observations per user per day
- Avg session duration
- % users with >1 week streak
- Leaderboard participation rate

Network:
- # unique products with prices
- # unique stores covered
- Price density per store
- Avg observations per product per store

Quality:
- % prices that are disputed
- Avg confidence score across platform
- Accuracy rate (disputed prices resolved)
- Observer reputation distribution

Retention:
- Day 1 / 7 / 30 retention
- Churn rate by cohort
- Time-to-first-price-submission
- Time between submissions

Business:
- Cost per user (infrastructure)
- Cost per price observation
- Potential revenue per user (if B2B)
```

**Implementation:** Segment or Mixpanel integration + dashboard  
**Effort:** 3-4 hours setup + ongoing analysis  
**Impact:** Data-driven decisions on next features

---

### Retention Checklist
- [ ] Push notification system (Firebase Cloud Messaging)
- [ ] Email notification system (SendGrid or similar)
- [ ] Neighborhood/social feed
- [ ] Savings calculator & comparison UI
- [ ] Analytics integration (Mixpanel or Segment)
- [ ] Monetization strategy (documented)
- [ ] Metrics dashboard (internal, for team)

---

## PART 4: Performance & Scalability

### Current State
✅ Convex backend (serverless, auto-scales)
✅ Next.js frontend (optimized)
✅ Capacitor iOS (lightweight)
✅ Indexes on key queries (by_store_product_time, etc.)
⚠️ **BUT:** No load testing
⚠️ **BUT:** No caching strategy
⚠️ **BUT:** No CDN for images

### What's Missing

#### 1. **Load Testing** (High)
**Issue:** Will the system survive 1,000 concurrent users scanning prices?

**Scenarios to test:**
```
Scenario A: Morning commute (spike)
- 500 users simultaneously loading market page
- 200 submitting prices
- Query: getStoreProducts for 8 stores, 50 products each

Scenario B: Receipt scanning (file upload)
- 100 users uploading receipt images simultaneously
- Each file 2-5MB
- Backend must process OCR + store evidence

Scenario C: Leaderboard update (batch)
- Cron job recalculating all user reputations
- 10k users, compute each rep score
- Must not lock the database

Expected capacity:
- Convex: supports millions of queries/month
- Image storage: Convex storage (S3) unlimited
- But: OCR (Groq) has rate limits
- Firebase: for notifications (need to plan scaling)
```

**Implementation:**
- Load test with k6 or Locust
- Test price submission flow: 100 concurrent users
- Test market page load: 500 concurrent users
- Measure: response times, error rates, database load
- Set alerts: if p95 latency > 2s, page someone

**Effort:** 4-6 hours  
**Impact:** Know failure points before launch

---

#### 2. **Caching Strategy** (Medium)
**Issue:** Consensus calculation + price data could be expensive if queried repeatedly.

**Current gaps:**
- No response caching on market page
- No Redis / in-memory caching
- No CDN for product images

**Needed:**
```
Cache layers:
1. Browser cache (Next.js built-in)
   - Market page: cache 5 min
   - Leaderboard: cache 10 min
   - Product detail: cache 30 min

2. API caching (via response headers)
   - /api/prices/consensus: cache 5 min (prices don't change that fast)
   - /api/leaderboard: cache 15 min
   - /api/stores: cache 1 hour

3. Database caching (Convex)
   - priceConsensus calculation: memoize per product+store
   - Recalculate only on new observation
   - Cache for 5 min if no new data

4. Image CDN
   - priceObservations.evidencePhotoUrl → serve via Cloudflare / Vercel edge
   - Automatic resize for mobile
   - 1-year cache (immutable)
```

**Implementation:**
- Next.js: add `cache: 'force-cache'` to market page queries
- API: add `Cache-Control: public, max-age=300` headers
- Images: Cloudflare transform URLs (resize on-the-fly)
- Convex: memoize consensusPrice calculation

**Effort:** 3-4 hours  
**Impact:** 10x faster page loads, 50% fewer API calls

---

#### 3. **Image Optimization** (Medium)
**Issue:** Product images, evidence photos could bloat app size / bandwidth.

**Needed:**
```
Image strategy:
- Product images: serve via OFF, size-optimized
- Evidence photos: upload to Convex storage, but resize:
  - Thumbnail: 200px (for list view)
  - Full: 800px (for detail view)
  - Archive: keep original for ML training
- Lazy loading: don't load images until visible
- Format: convert to WebP on modern browsers
```

**Implementation:**
- Next.js Image component (auto-optimizes)
- Convex storage + CloudFront distribution
- Resize on upload: use Sharp library in mutation handler

**Effort:** 2-3 hours  
**Impact:** App 30% lighter, images 60% smaller

---

### Performance Checklist
- [ ] Load testing (k6 test suite, document results)
- [ ] Cache strategy (browser + API + image)
- [ ] CDN setup (Cloudflare for images)
- [ ] Image optimization pipeline
- [ ] Alerts + monitoring (if p95 > 2s, alert)
- [ ] Rate limits on OCR service (Groq cost control)

---

## PART 5: Operational Readiness

### Current State
✅ Code is on GitHub
✅ Convex backend (managed)
✅ Clerk for auth (managed)
⚠️ **BUT:** No runbook for incidents
⚠️ **BUT:** No support process
⚠️ **BUT:** No legal/compliance review

### What's Missing

#### 1. **Incident Response** (High)
**Issue:** If prices are wrong or app is down, what's the plan?

**Needed runbook:**
```
Common incidents:

Incident: Bad data (competitor spam prices)
  1. Alert: Auto-detect price spike (>5x median)
  2. Response: Flag all flagrant observations
  3. Admin action: Review + archive
  4. Root cause: Check observer reputation
  5. Prevention: Increase rate limits on low-rep users

Incident: Service down (Convex DB unavailable)
  1. Alert: Monitoring detects 5xx errors
  2. Response: Check Convex status page + on-call engineer
  3. Communication: Tweet "We're looking into it"
  4. ETA: Convex usually recovers in minutes
  5. Post: Root cause analysis, prevent recurrence

Incident: Security breach (stolen data)
  1. Alert: Unusual database access patterns
  2. Response: Rotate secrets, check logs
  3. Communication: Notify users if data exposed
  4. Legal: Report to authorities if required
  5. Fix: Patch vulnerability, audit code

Incident: Performance degradation
  1. Alert: p95 latency > 2s
  2. Response: Check database load, cache hit rates
  3. Action: Clear cache, check for bad queries
  4. Prevention: Add database indexes

On-call rotation:
- Primary: Dylan (business decisions)
- Secondary: Dev team (tech response)
- Escalation: If can't resolve in 30 min, call another developer
```

**Implementation:** Runbook document + alerting rules  
**Effort:** 2-3 hours  
**Impact:** Can respond to crises

---

#### 2. **Support & Communication** (Medium)
**Issue:** Users find bugs, have questions. Where do they go?

**Needed:**
```
Support channels:
1. In-app feedback (button on settings page)
   → Routes to support@openaisle.app
   → Logged in database for tracking

2. Email support (support@openaisle.app)
   → Response time target: 24 hours
   → Common responses templated

3. Twitter (@OpenAisle)
   → Monitor mentions
   → Respond to feedback
   → Share price tips & market insights

4. In-app messaging (future)
   → Notify users of new prices in their area
   → Explain why they got flagged
   → Share leaderboard updates

Bug triage:
- Critical (app crash, data loss): fix in 24h
- High (feature broken): fix in 1 week
- Medium (cosmetic): fix in 2 weeks
- Low (nice-to-have): backlog
```

**Implementation:**
- Typeform for in-app feedback
- GitHub issues for bug tracking
- Slack for internal communication

**Effort:** 1-2 hours setup  
**Impact:** Users feel heard

---

#### 3. **Legal & Compliance** (High)
**Issue:** Data privacy, terms of service, liability.

**Needed:**
```
Documents:
1. Privacy Policy
   - What data we collect (prices, location, photos)
   - How we use it (market analytics, price consensus)
   - How long we keep it (30 days, then archive)
   - User rights (can delete their data)
   - GDPR/CCPA compliance

2. Terms of Service
   - Users agree prices are crowd-sourced, not guaranteed
   - We're not liable if prices are wrong
   - Users indemnify us for abuse
   - Dispute resolution process

3. Data Use Agreement
   - What retailers can/can't do with aggregated data
   - Can we sell data to Instacart? (needs legal review)
   - Price sensitivity: some stores may object

4. Disclaimer
   - "Prices may be inaccurate or outdated"
   - "Check with store before relying on prices"
   - "Use at your own risk"

5. Image Rights
   - Users grant us license to use their photos
   - Can we use for training ML models?
   - Watermark or anonymize before sharing

Compliance checks:
- Does app comply with Apple App Store guidelines?
- Does app comply with Google Play guidelines?
- Any FTC issues (endorsements, data claims)?
- Any state-specific privacy laws (California, EU)?
```

**Implementation:**
- Use Termly.io or iubenda for templates
- Have lawyer review (1-2 hours = $500)
- Update before App Store submission

**Effort:** 4-6 hours (document) + 2 hours (legal review)  
**Impact:** Legally protected, won't get app rejected

---

### Operational Checklist
- [ ] Incident response runbook (documented)
- [ ] Monitoring + alerting (uptime, errors, performance)
- [ ] On-call rotation (who responds when)
- [ ] Support email + feedback mechanism
- [ ] Social media accounts (Twitter, etc.)
- [ ] Privacy policy (legal review)
- [ ] Terms of service (legal review)
- [ ] Data use agreement (if B2B partners)
- [ ] Compliance checklist (App Store, Play Store, regulations)

---

## PART 6: Product & Market Fit

### Current State
✅ Clear vision (community price marketplace)
✅ Real problem (people want to save money)
✅ Technical MVP (scanning, pricing, community)
⚠️ **BUT:** Unknown if users want this
⚠️ **BUT:** Unknown if price data will be maintained
⚠️ **BUT:** Unknown if leaderboard drives engagement

### Biggest Risks

#### Risk 1: Cold Start (Critical)
**Problem:** Without existing price data, first users see empty shelves → abandon.

**Mitigation:**
- Seed 500+ products with prices (synthetic, but plausible)
- Show "Prices from community" clearly
- Highlight when real user confirms a price
- Target launch in city with 5+ early adopters who'll submit

**Owner:** Product  
**Timeline:** 1 week before launch

---

#### Risk 2: Data Quality (Critical)
**Problem:** One bad actor submits $0.01 prices → all data untrusted.

**Mitigation:**
- Reputation system (as built)
- Confidence scoring (as built)
- Moderation queue (needs to be built)
- Rate limiting (needs to be built)

**Owner:** Engineering + Operations  
**Timeline:** 1 week before launch

---

#### Risk 3: Network Effects (Medium)
**Problem:** Need critical mass of users to make prices useful. Chicken-and-egg.

**Mitigation:**
- Partner with store manager / loyalty program (bulk onboarding)
- Offer price scouts $$ for high-quality submissions
- Focus on one neighborhood first (build density)
- Gamification (leaderboard, streaks) drives repeat submissions

**Owner:** Product + Growth  
**Timeline:** 1 month before launch

---

#### Risk 4: Data Privacy Backlash (Medium)
**Problem:** Users submit photos of receipts (sensitive) → privacy concerns.

**Mitigation:**
- Make receipt upload optional (not required)
- Local OCR on device (photos never leave phone for parsing)
- Clear privacy policy
- Don't sell data without consent

**Owner:** Legal + Product  
**Timeline:** 2 weeks before launch

---

#### Risk 5: Retailer Hostility (Low initially, High long-term)
**Problem:** Stores might sue or block / change prices to manipulate data.

**Mitigation:**
- Frame as "consumer research" not "surveillance"
- Don't scrape or automate store systems
- Emphasize user benefit (no affiliate, no spam)
- Have legal response ready if cease-and-desist comes

**Owner:** Legal + Founder  
**Timeline:** Before launch, but not blocker

---

### Product Fit Validation
- [ ] Test with 20 users (friends, beta testers)
- [ ] Measure: Do they come back? Do they submit prices?
- [ ] Interview: Why or why not?
- [ ] Iterate: Fix biggest pain point
- [ ] Validate: Launch in 1 neighborhood only
- [ ] Measure: Density (prices per product per store)
- [ ] Scale: Once healthy in 1 neighborhood, expand

---

## PART 7: GTM (Go-to-Market) Strategy

### Launch Plan (Timeline)

**Week 1: Prep**
- [ ] Seed data script (products, stores, prices)
- [ ] Moderation queue (admin UI)
- [ ] Reputation system (deployed)
- [ ] Privacy policy + Terms (legal review)
- [ ] Monitoring + alerting setup
- [ ] Load test (identify bottlenecks)

**Week 2: Beta**
- [ ] Closed beta with 20 early adopters
- [ ] Focus: Can they submit prices? Do they?
- [ ] Iterate: Fix top 3 bugs
- [ ] Measure: Submission rate, quality score

**Week 3: Soft Launch (1 neighborhood)**
- [ ] Launch in one Florida city (e.g., Orlando)
- [ ] Target: 500 downloads via invite + local social
- [ ] Focus: Build density (coverage of 1-2 stores)
- [ ] Measure: DAU, price submissions, dispute rate

**Week 4: Monitor & Iterate**
- [ ] Review metrics (DAU, retention, quality)
- [ ] Address safety issues (spam, fake prices)
- [ ] Improve UX (onboarding, first submission)
- [ ] Add missing features (notifications, comparisons)

**Week 5+: Expansion**
- [ ] If healthy in Week 4 → expand to 2nd city
- [ ] If metrics good → submit to App Stores
- [ ] If downloads > 5k → consider monetization
- [ ] If B2B interested → prepare partnership pitch

---

### Success Metrics (North Star)
```
Day 30:
- 1,000+ downloads (invite-only)
- 300+ DAU
- 100+ active price scouts
- 10,000+ prices in database
- <5% disputed observations
- Avg confidence score 75%+

Day 90:
- 10,000+ downloads
- 2,000+ DAU
- 500+ active scouts
- 100,000+ prices
- <3% disputed
- Avg rep score: 70+ (healthy contributors)
```

---

## Summary: Pre-Launch Checklist

### MUST HAVE (Blocking Launch)
- [x] Consensus engine (built)
- [x] Confidence scoring (built)
- [x] Dispute system (built)
- [x] Evidence tracking (built)
- [x] Leaderboard (built)
- [ ] Moderation queue (UI + workflow)
- [ ] Reputation system (computation + updates)
- [ ] Data seeding script
- [ ] Input validation + bounds checking
- [ ] Privacy policy + Terms of Service
- [ ] Monitoring + alerting

### SHOULD HAVE (Launch Window)
- [ ] Rate limiting + abuse detection
- [ ] Email notifications (SendGrid)
- [ ] Analytics integration (Mixpanel)
- [ ] Incident response runbook
- [ ] Support email + feedback
- [ ] Image optimization + CDN
- [ ] Neighborhood/social feed
- [ ] Savings calculator

### NICE TO HAVE (Post-Launch)
- [ ] Push notifications (FCM)
- [ ] Comparison shortcuts
- [ ] Price history graphs
- [ ] Competitor price alerts
- [ ] Affiliate partnerships
- [ ] Store manager dashboard
- [ ] AI-powered price predictions

---

## Estimated Effort

| Category | Hours | Owner | Timeline |
|----------|-------|-------|----------|
| **Must Have** | 80 | Dev + Product | 2 weeks |
| **Should Have** | 60 | Dev | 2 weeks |
| **Nice to Have** | 100 | Dev | Post-launch |
| **Legal/Ops** | 20 | Dylan | 1 week |
| **Testing/QA** | 40 | Dev + QA | 1 week |
| **Total to Launch** | 200 | Team | 4 weeks |

---

## Conclusion

OpenAisle has **strong architecture & recent good execution** (consensus + confidence + disputes built in 3 hours).

**To go to market, focus on:**
1. **Trust** — Moderation + reputation (so data is believable)
2. **Density** — Seed data + early adopters (so app isn't empty)
3. **Engagement** — Notifications + leaderboard (so users return)
4. **Safety** — Rate limits + abuse detection (so platform doesn't get gamed)

**Realistic timeline:** 4-6 weeks with focused team.
**Risk level:** Medium (unproven product fit, but low technical risk).
**Next step:** Validate with 20 beta users, then decide on full launch.

---

**Questions for Dylan:**
1. Do you have early adopters lined up (to seed data)?
2. What's your target launch date?
3. Who will do moderation (full-time role)?
4. Is B2B (selling data to retailers) part of long-term plan?
5. What's the burn rate on this project?
