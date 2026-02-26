# 🍎 iOS Development with Capacitor - Complete Guide

## Overview

You now have **Capacitor** set up for native iOS development. This lets you:
- ✅ See changes on your iPhone **instantly**
- ✅ Use native APIs (camera, sensors, etc.)
- ✅ Debug with Xcode
- ✅ Access full iPhone features

---

## 🚀 Quick Start (5 minutes)

### Terminal 1: Start Dev Server
```bash
cd /Users/desel/Documents/openaisle/
npm run dev
```

This starts the Next.js dev server at `http://localhost:3000`

### Terminal 2: Get Your Mac's IP
```bash
npm run iphone:ip
```

Output: `192.168.1.100` (or similar)

### Terminal 3: Set Up iOS Dev
```bash
export CAPACITOR_SERVER_URL="http://192.168.1.100:3000"
npm run ios:open
```

This opens Xcode with your iOS project.

### In Xcode:
1. **Select your iPhone** at the top (dropdown next to Run button)
2. Click the **▶️ Run** button
3. App builds and launches on your device!

### Now Make Changes!
- Edit code in your editor
- Dev server hot-reloads automatically
- Changes appear on iPhone in 1-2 seconds ✨

---

## 📋 All iOS Commands

```bash
# Get your Mac's IP address
npm run iphone:ip

# Start dev server (Terminal 1)
npm run dev

# Set up dev environment and open Xcode (Terminal 2)
npm run ios:setup

# Or manually:
export CAPACITOR_SERVER_URL="http://YOUR_IP:3000"
npm run ios:open

# Sync code changes to iOS
npm run ios:sync

# Build for production
npm run ios:build

# Open Xcode directly
npm run ios:open
```

---

## 🔄 Development Workflow

### Setup (First Time)

```bash
# 1. Get IP
npm run iphone:ip
# Output: 192.168.1.100

# 2. Set environment variable
export CAPACITOR_SERVER_URL="http://192.168.1.100:3000"

# 3. Open Xcode
npm run ios:open
```

### Daily Development

**Terminal 1:**
```bash
npm run dev
```

**Terminal 2:**
```bash
npm run ios:setup
```

Then in Xcode:
1. Select iPhone
2. Hit Run ▶️
3. Edit code
4. See changes instantly on device!

---

## 🔍 How Live Reload Works

1. **Dev Server** (`npm run dev`)
   - Runs on `http://localhost:3000`
   - Provides hot module reloading
   - Available on your Mac's IP for devices on same WiFi

2. **Capacitor Config** (`CAPACITOR_SERVER_URL`)
   - Points to your dev server
   - App loads from dev server instead of static files
   - Changes auto-reload when you save code

3. **Xcode** 
   - Builds wrapper app
   - Launches on iPhone
   - Shows dev server content inside

---

## 📱 Testing on Different iPhone Models

### In Xcode:

1. Click device dropdown (next to Run button)
2. Select your iPhone
3. Or select simulator (iPhone SE, 12, 13, 14, Pro, Max, etc.)

### Simulator (Free - No iPhone Needed!)

```bash
# Xcode provides simulators for testing
# Device dropdown → iPhone SE, 14, 14 Pro, 14 Pro Max, etc.
```

Simulators are great for testing but can't test:
- Real camera performance
- Touch/haptics
- Network latency
- Device-specific behavior

---

## 🐛 Debugging

### Console Logs
```bash
# In Xcode's Debug Navigator
# View → Navigators → Debug
# Shows all console.log() output from your app
```

### Safari Web Inspector (Still Available!)
```bash
# Connect iPhone via USB
# Safari → Develop → [Your iPhone] → localhost:3000
```

### Xcode Breakpoints
```bash
# In Xcode editor, click line number to set breakpoint
# App pauses when it hits breakpoint
# Inspect variables in Debug area
```

---

## 🚨 Troubleshooting

### App Won't Connect to Dev Server

**Problem:** Blank screen or "Cannot reach server"

**Solution:**
1. Verify iPhone is on **same WiFi** as Mac
2. Check dev server is running: `npm run dev`
3. Verify IP address: `npm run iphone:ip`
4. Update env var: `export CAPACITOR_SERVER_URL="http://192.168.1.XXX:3000"`
5. Rebuild in Xcode: Product → Clean Build Folder, then Run

### Changes Not Appearing

**Problem:** You change code but iPhone doesn't update

**Solution:**
1. Dev server should auto-reload browser on changes
2. If not: Stop dev server, restart with `npm run dev`
3. Or sync manually: `npm run ios:sync`
4. Force refresh in Xcode: Cmd+R

### Camera Permission Error

**Problem:** Camera access denied

**Solution:**
1. In Xcode, select project → Targets → App
2. Go to Signing & Capabilities
3. Verify "Camera" permission is listed
4. Or add it: + Capability → Camera

### Build Fails in Xcode

**Problem:** "Build failed" with cryptic error

**Solution:**
1. Clean build: Product → Clean Build Folder
2. Rebuild: Product → Build (Cmd+B)
3. Check logs: View → Navigators → Report Navigator
4. Try running on simulator first to isolate issue

---

## 🔧 Advanced Setup

### Custom IP Address

If `192.168.1.100` doesn't work:

```bash
# Check all network interfaces
ifconfig

# Find one that looks like 192.168.x.x or 10.x.x.x
# Then use it:
export CAPACITOR_SERVER_URL="http://YOUR_IP:3000"
npm run ios:open
```

### Using Different Port

```bash
# Start dev server on different port
npm run dev -- -p 3001

# Update Capacitor
export CAPACITOR_SERVER_URL="http://192.168.1.100:3001"
npm run ios:open
```

### ngrok for Remote Testing

```bash
# Test on device over internet (not just WiFi)
npm run ngrok

# Get the HTTPS URL it provides
# Update Capacitor:
export CAPACITOR_SERVER_URL="https://abc123.ngrok-free.app"
npm run ios:open
```

---

## 📦 Production Build

When you're ready to deploy to App Store:

```bash
# 1. Build Next.js for production
npm run ios:build

# This creates ./out with optimized static files

# 2. Update Capacitor with production build
npm run ios:sync

# 3. In Xcode:
#    - Select "Any iOS Device" (not simulator)
#    - Product → Archive
#    - Choose distribution certificate
#    - Submit to App Store Connect
```

---

## 📚 File Structure

```
openaisle/
├── app/                    # Next.js app (same as before)
├── components/             # React components
├── lib/                    # Utilities
├── ios/                    # iOS native code (Xcode project)
│   ├── App/
│   ├── App.xcworkspace/    # Open this in Xcode
│   └── Podfile             # iOS dependencies
├── capacitor.config.ts     # Capacitor configuration
├── package.json            # npm scripts
└── scripts/
    ├── ios-dev-setup.sh    # Setup dev environment
    └── ios-build.sh        # Build for production
```

---

## 🎯 Next Steps

1. ✅ Run `npm run ios:setup`
2. ✅ Select your iPhone in Xcode
3. ✅ Click Run button ▶️
4. ✅ App launches on device
5. ✅ Edit code and watch it update live!

---

## 💡 Pro Tips

1. **Keep dev server running** in Terminal 1
   - Changes auto-reload
   - No need to rebuild in Xcode

2. **Use simulator for quick testing**
   - Faster than building for real device
   - Good for quick iterations

3. **Use real device for final testing**
   - Camera performance
   - Touch responsiveness
   - Network conditions

4. **Monitor logs in Xcode**
   - View → Navigators → Debug
   - See all console.log() output

5. **Use breakpoints for debugging**
   - Click line number in Xcode
   - App pauses at breakpoint
   - Inspect variables

---

## ❓ FAQ

**Q: Do I need to rebuild Xcode every time I change code?**
A: No! Dev server handles hot reload. Just wait 1-2 seconds for changes to appear.

**Q: Can I test on multiple iPhones?**
A: Yes! Just change device dropdown in Xcode and run again.

**Q: What if my IP changes?**
A: Run `npm run iphone:ip` again and update `CAPACITOR_SERVER_URL`.

**Q: Can I use simulator instead of real device?**
A: Yes! Great for quick testing. But test camera on real device.

**Q: How do I deploy to App Store?**
A: Run `npm run ios:build`, then use Xcode to archive and submit.

---

## 🆘 Need Help?

Check these files:
- `IPHONE_DEPLOYMENT_GUIDE.md` - PWA vs Native comparison
- `IPHONE_TESTING_GUIDE.md` - Detailed testing checklist
- `IPHONE_USB_TESTING.md` - Safari Web Inspector guide

Or check Capacitor docs:
- https://capacitorjs.com/docs/getting-started
- https://capacitorjs.com/docs/ios

---

**Ready? Run `npm run ios:setup` and start developing! 🚀**
