# 🚀 Start Here - iOS Development

## You're 3 Commands Away from Testing on iPhone! 📱

### Step 1: Get Your Mac's IP
```bash
npm run iphone:ip
```
**Write down the output** (looks like `192.168.1.100`)

### Step 2: Start Dev Server
```bash
npm run dev
```
**Keep this terminal open!**
Server runs at `http://localhost:3000`

### Step 3: Set Up & Open Xcode
Open a NEW terminal and run:
```bash
export CAPACITOR_SERVER_URL="http://192.168.1.100:3000"
npm run ios:setup
```
(Replace `192.168.1.100` with your IP from Step 1)

This will:
- ✅ Auto-detect your IP
- ✅ Show instructions
- ✅ Open Xcode

---

## In Xcode (Next 60 Seconds)

1. **Select your iPhone** - Top dropdown next to Run button
2. **Click Run** ▶️ - Red button at top left
3. **Wait 30-60 seconds** - App builds and launches
4. **See your app on iPhone!** 🎉

---

## Now the Magic Happens! ✨

1. Go back to your code editor
2. **Make ANY code change** (edit any file)
3. **Save the file** (Cmd+S)
4. **Watch your iPhone update in 1-2 seconds!**

That's it. Changes appear instantly on your device as you edit.

---

## Quick Commands

```bash
# Show IP
npm run iphone:ip

# Start dev server (Terminal 1)
npm run dev

# Setup & open Xcode (Terminal 2)
npm run ios:setup

# Manually open Xcode
npm run ios:open

# Sync code changes manually
npm run ios:sync
```

---

## Common Issues

### iPhone doesn't connect
```bash
# 1. Check IP is correct
npm run iphone:ip

# 2. Update Capacitor config
export CAPACITOR_SERVER_URL="http://YOUR_CORRECT_IP:3000"

# 3. Sync changes
npm run ios:sync

# 4. Rebuild in Xcode: Product → Run
```

### Dev server not running
```bash
# Make sure Terminal 1 still has:
npm run dev
```

### Still stuck?
See detailed guide: `IOS_DEVELOPMENT_GUIDE.md`

---

## What You Have Now

- ✅ Capacitor iOS project set up
- ✅ Live reload enabled
- ✅ Scripts for quick setup
- ✅ Debug tools ready

---

## Next 30 Minutes

- [ ] Run Step 1-3 above
- [ ] Get app running on iPhone
- [ ] Make a code change and watch it update
- [ ] Test camera scanning
- [ ] Check UI/UX on real device

**Then: Find issues and fix them! 🐛**

---

## After Testing

Once app looks great on iPhone, you can:

1. **Deploy to App Store** (production build)
2. **Keep as PWA** (web app on home screen)
3. **Share with beta testers**

See `IPHONE_DEPLOYMENT_GUIDE.md` for options.

---

**Ready? Terminal 1: `npm run dev` → Terminal 2: `npm run ios:setup` → Xcode: Run ▶️**

🚀
