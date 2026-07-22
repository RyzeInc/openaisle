# ✅ iOS Setup Verification Checklist

## What's Been Set Up

Verify that all the following are in place:

### ✅ Project Structure
```bash
ls -la /Users/desel/Documents/openaisle/

# Should have:
# ✓ capacitor.config.ts
# ✓ ios/ (directory)
# ✓ package.json (with npm scripts)
# ✓ app/ (Next.js app)
# ✓ scripts/ (with ios-*.sh files)
```

### ✅ npm Scripts
```bash
npm run ios:setup  # Should be available
npm run ios:open   # Should be available
npm run ios:build  # Should be available
npm run ios:sync   # Should be available
```

Test one:
```bash
npm run iphone:ip  # Should show your Mac's IP
```

### ✅ iOS Project
```bash
# Verify iOS project exists
ls -la ios/

# Should have:
# ✓ App.xcworkspace
# ✓ Podfile
# ✓ App/ (directory)
```

### ✅ Capacitor Config
```bash
cat capacitor.config.ts | head -20

# Should show:
# ✓ appId: 'com.openaisle.app'
# ✓ appName: 'OpenAisle'
# ✓ Live reload configuration
```

---

## Setup Instructions to Run

### Step 1: Get Your IP
```bash
npm run iphone:ip
```

**✅ Verify:** Gets your Mac's IP address (looks like `192.168.1.100`)

### Step 2: Start Dev Server
```bash
npm run dev
```

**✅ Verify:** Shows `Local: http://localhost:3000` after a few seconds

**⚠️ KEEP THIS TERMINAL OPEN**

### Step 3: Setup iOS
In a NEW terminal:
```bash
npm run ios:setup
```

**✅ Verify:** 
- Shows your Mac's IP
- Shows setup instructions
- Xcode window opens

### Step 4: In Xcode
1. **Top dropdown** - Select your iPhone (not simulator)
2. **Red Run button** ▶️ - Click it

**✅ Verify:**
- Build starts (watch bottom of Xcode window)
- App installs on iPhone
- App launches on device

### Step 5: Code Changes
1. Edit a file: `app/page.tsx`
2. Change some text
3. Save file (Cmd+S)

**✅ Verify:**
- iPhone updates in 1-2 seconds
- No Xcode rebuild needed
- Hot reload working! ✨

---

## What Each File Does

| File | Purpose |
|------|---------|
| `capacitor.config.ts` | Configures Capacitor for iOS |
| `ios/` | Native iOS project (Xcode) |
| `ios/App.xcworkspace` | Open this in Xcode |
| `scripts/ios-dev-setup.sh` | Automated dev setup |
| `scripts/ios-build.sh` | Production build |
| `package.json` | npm scripts for iOS |
| `IOS_START_HERE.md` | Quick 3-step guide |
| `IOS_DEVELOPMENT_GUIDE.md` | Full reference |
| `IOS_SETUP_COMPLETE.md` | What was set up |

---

## Troubleshooting

### Issue: "npm run ios:setup not found"
```bash
# Solution: Reinstall npm dependencies
npm install
```

### Issue: "Xcode won't open"
```bash
# Solution: Open manually
npm run ios:open

# Or navigate directly to:
open ios/App.xcworkspace
```

### Issue: "App won't launch on device"
```bash
# 1. Make sure dev server is running
npm run dev  # In Terminal 1

# 2. Check iPhone is selected in Xcode dropdown
# (Top of Xcode window, next to Run button)

# 3. Try clean build
# Xcode: Product → Clean Build Folder
# Xcode: Product → Build
```

### Issue: "Changes not appearing on iPhone"
```bash
# Make sure Terminal 1 still has dev server running
# Should see: "Local: http://localhost:3000"

# If not, restart:
npm run dev
```

---

## Testing Workflow

### Day 1: Initial Setup (Now!)
- [ ] Run `npm run ios:setup`
- [ ] Get app on iPhone
- [ ] Make test code change
- [ ] Verify hot reload works

### Day 2: UI/UX Testing
- [ ] Test all screens on real device
- [ ] Check camera functionality
- [ ] Test touch responsiveness
- [ ] Check safe areas (notch)
- [ ] Document any issues

### Day 3+: Iteration
- [ ] Fix identified issues
- [ ] Optimize layout for iPhone
- [ ] Test on different iPhone models (if available)
- [ ] Get feedback from users

---

## Next Commands to Run

### Right Now
```bash
# Terminal 1
npm run dev

# Terminal 2
npm run ios:setup
```

Then in Xcode: Select iPhone → Run ▶️

### After Initial Test
```bash
# Any time you want to rebuild
npm run ios:sync

# For production build
npm run ios:build

# To open Xcode again
npm run ios:open
```

---

## Quick Reference

| Command | What it does |
|---------|------------|
| `npm run dev` | Start dev server |
| `npm run iphone:ip` | Get Mac's IP address |
| `npm run ios:setup` | Setup & open Xcode |
| `npm run ios:open` | Just open Xcode |
| `npm run ios:sync` | Sync code to iOS |
| `npm run ios:build` | Build for production |

---

## Files Created For You

```
/Users/desel/Documents/openaisle/

Documentation:
├── IOS_START_HERE.md           ← Read this first!
├── IOS_DEVELOPMENT_GUIDE.md    ← Full reference
├── IOS_SETUP_COMPLETE.md       ← What was set up
├── IPHONE_TESTING_GUIDE.md     ← Testing checklist
├── IPHONE_DEPLOYMENT_GUIDE.md  ← PWA vs Native
├── IPHONE_USB_TESTING.md       ← Safari Inspector
└── IPHONE_CLI_QUICK_REF.md     ← CLI reference

Scripts:
├── scripts/ios-dev-setup.sh    ← Dev setup script
├── scripts/ios-build.sh        ← Production build
├── scripts/iphone-cli.sh       ← CLI helpers
└── scripts/test-iphone-usb.sh  ← Web Inspector setup

Configuration:
├── capacitor.config.ts         ← Capacitor config
├── ios/                        ← Xcode project
└── package.json                ← npm scripts
```

---

## You're Ready! 🎉

Everything is set up. Time to:

1. **Terminal 1:** `npm run dev`
2. **Terminal 2:** `npm run ios:setup`
3. **Xcode:** Select iPhone → Run ▶️
4. **Edit Code:** Watch iPhone update! ✨

---

## Questions?

Refer to:
- `IOS_START_HERE.md` - Quick start
- `IOS_DEVELOPMENT_GUIDE.md` - Detailed guide
- `IPHONE_TESTING_GUIDE.md` - Testing checklist

Run setup again:
```bash
npm run ios:setup
```

It shows helpful instructions!

---

**🚀 Ready to develop on iPhone?**

Start here: `IOS_START_HERE.md`
