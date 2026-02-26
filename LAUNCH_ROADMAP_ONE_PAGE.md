# OpenAisle: Launch Roadmap (One Page)

## Status
✅ **Technical foundation is solid** (Convex, Next.js, iOS, Clerk all working)  
✅ **Trust system just built** (consensus, confidence, disputes, leaderboard)  
⚠️ **Operationally incomplete** (moderation, data quality, retention, safety gaps)

---

## What Will Kill This App at Launch

### 1️⃣ Cold Start (Critical)
**Problem:** Empty app = no users  
**Solution:** Pre-seed 500+ products with plausible prices in target stores  
**Owner:** Product/Dev  
**Effort:** 6 hours  
**Timeline:** 1 week before launch

### 2️⃣ Data Spam (Critical)
**Problem:** One bad actor submits fake prices → all data untrusted  
**Solution:** Moderation queue + reputation system + rate limits  
**Owner:** Dev + Operations  
**Effort:** 20 hours  
**Timeline:** 1 week before launch

### 3️⃣ No Engagement Loop (Critical)
**Problem:** Users scan 2 prices, never return  
**Solution:** Push notifications + streaks + leaderboard + savings feedback  
**Owner:** Product/Dev  
**Effort:** 30 hours  
**Timeline:** 2 weeks before launch

### 4️⃣ No Moderation (High)
**Problem:** Can't respond to abuse, disputes, quality issues  
**Solution:** Admin UI + workflow for flagging/resolving bad data  
**Owner:** Dev + Operations  
**Effort:** 10 hours  
**Timeline:** 1 week before launch

### 5️⃣ Legal Unpreparedness (High)
**Problem:** Privacy policy, terms, liability unclear → App Store rejection  
**Solution:** Legal review + compliance checklist  
**Owner:** Dylan (legal counsel)  
**Effort:** 8 hours  
**Timeline:** 2 weeks before launch

---

## Pre-Launch Must-Dos (Next 4 Weeks)

### Phase 1: Trust & Safety (Week 1)
```
Dev work:
- Build admin moderation queue UI (4h)
- Implement reputation score computation (3h)
- Add rate limiting + abuse detection (4h)
- Input validation + archival policy (3h)

Ops work:
- Legal: Privacy policy + Terms of Service (4h)
- Set up monitoring + alerting (2h)
- Write incident response runbook (1h)

Total: 21 hours
```

### Phase 2: Data & Cold Start (Week 2)
```
Dev work:
- Data seeding script (products, stores, prices) (4h)
- Coverage metrics dashboard (admin) (3h)
- Test with 20 early adopters (2h - QA)

Product work:
- Identify 20 beta testers (email, friends) (1h)
- Feedback interviews (5h)

Total: 15 hours
```

### Phase 3: Engagement & Retention (Week 3)
```
Dev work:
- Push notifications (Firebase) (6h)
- Email notifications (SendGrid) (4h)
- Analytics integration (Mixpanel) (3h)
- Savings calculator UI (4h)

Total: 17 hours
```

### Phase 4: Polish & Test (Week 4)
```
Dev work:
- Load testing (k6 suite) (4h)
- Image optimization + CDN (3h)
- Caching strategy (3h)
- Bug fixes + iteration (10h)

QA:
- End-to-end testing (8h)
- Device testing (iOS, Android) (4h)

Total: 32 hours
```

**Total effort: ~85 hours (~2 weeks for 1 developer, or 1 week for 2)**

---

## Go/No-Go Decision Points

### End of Week 2 (After Beta)
**Questions:**
- Do 20 beta users successfully submit prices?
- Are there >3 critical bugs?
- Is data quality acceptable (<5% disputed)?

**If NO on any:** Fix and re-test (add 1 week)  
**If YES on all:** Proceed to Phase 3

### End of Week 4 (Before Submission)
**Questions:**
- Is DAU >100 in beta?
- Is retention >30%?
- Are there any data quality issues?

**If NO:** Soft launch invite-only (1 neighborhood)  
**If YES:** Submit to App Stores

---

## Target Metrics (Day 30)

| Metric | Target |
|--------|--------|
| Downloads | 1,000 (invite-only) |
| DAU | 300 |
| Active price scouts | 100+ |
| Prices in database | 10,000+ |
| Disputed prices | <5% |
| Avg confidence | 75%+ |
| Day 7 retention | 40%+ |

---

## Critical Path (Blocking Issues)

🔴 **MUST HAVE before launch:**
1. Moderation queue (can't launch without ability to moderate)
2. Reputation system (must weight good vs bad observers)
3. Data seeding (can't launch to empty app)
4. Privacy policy (legal requirement for App Store)
5. Monitoring (need alerts if things break)

🟡 **SHOULD HAVE before launch:**
6. Rate limiting (prevent spam)
7. Notifications (drive retention)
8. Analytics (know what's working)

🟢 **CAN SHIP POST-LAUNCH:**
9. Comparison features
10. Price history graphs
11. Rival store alerts
12. B2B partnerships

---

## Key Questions for Dylan

1. **Who will moderate?** (Full-time role?)
2. **Do you have 20 beta testers ready?** (Friends, team, early adopters?)
3. **Target launch date?** (This determines urgency)
4. **Runway?** (How many months of burn can we accept?)
5. **B2B plan?** (Selling data to retailers, or pure consumer?)
6. **Hiring?** (One dev or two?)

---

## What's NOT Blocking Launch

- ❌ Perfect caching strategy (can optimize post-launch)
- ❌ Price history graphs (nice-to-have)
- ❌ Competitor price alerts (can ship week 2)
- ❌ Full gamification (leaderboard is MVP)
- ❌ Monetization (free first, monetize later)
- ❌ B2B partnerships (needs 5k+ users first)

---

## This Week's Focus

**If you have 1 developer:**
1. Moderation queue (4h) → ship by EOW
2. Data seeding script (4h) → test by EOW
3. Reputation computation (3h) → ship by EOW

**If you have 2 developers:**
1. Dev 1: Moderation + Reputation (Week 1)
2. Dev 2: Data seeding + Notifications (Week 1)

**You (Dylan):**
1. Find 20 beta testers (email/reach out)
2. Schedule legal review of Privacy Policy
3. Define moderation + support process

---

## Bottom Line

**OpenAisle is ~80% ready to launch.**

Biggest gaps are:
1. **Trust infrastructure** (moderation, reputation) — 20 hours
2. **Cold start solution** (seed data) — 10 hours
3. **Retention mechanics** (notifications, engagement) — 20 hours
4. **Operations** (legal, monitoring, support) — 10 hours

**Realistic timeline: 4 weeks with focused execution.**

**Biggest risk: Not data quality, not tech. It's network effects** (need density to be useful). Solve with:
- Heavy seeding (make it not empty)
- Early adopter recruitment (get price scouts on day 1)
- Gamification (leaderboard + streaks drives submissions)
- Tight feedback loops (show impact: "You saved $5 this week")

Go build it. 🚀
