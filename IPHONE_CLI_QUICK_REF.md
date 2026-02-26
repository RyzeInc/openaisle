# 🚀 iPhone Testing - Quick CLI Reference

## Get Your Mac's IP Address

### Fastest Way:
```bash
ipconfig getifaddr en0
```

### As NPM Command:
```bash
npm run iphone:ip
```

**Output will be:** `192.168.1.100` (or similar)

---

## Complete Workflow

### 1. Get IP
```bash
npm run iphone:ip
```

### 2. Start Dev Server
```bash
npm run dev
```

Or use:
```bash
npm run iphone:dev
```

### 3. On iPhone Safari
Navigate to the IP from step 1:
```
http://192.168.1.100:3000
```

(Replace `192.168.1.100` with your actual IP)

---

## All iPhone CLI Commands

```bash
# Get your Mac's IP address
npm run iphone:ip

# Show all test URLs (Home, Scan, Market, Search)
npm run iphone:urls

# Start dev server + show iPhone setup instructions
npm run iphone:dev

# Or start with next directly
npm run dev

# Safari Web Inspector setup (USB)
npm run test:iphone

# ngrok for internet access (no WiFi needed)
npm run ngrok
```

---

## Quick Commands Reference

| Command | What it does |
|---------|------------|
| `npm run iphone:ip` | Show Mac IP address |
| `npm run iphone:urls` | Show all test URLs |
| `npm run iphone:dev` | Start dev + show setup |
| `npm run dev` | Start Next.js dev server |
| `npm run test:iphone` | Safari Web Inspector setup |

---

## Common Scenarios

### Scenario: "I want to test on my iPhone right now"

```bash
# Terminal 1: Get IP
npm run iphone:ip

# Terminal 2: Start server
npm run dev

# iPhone Safari: Go to http://YOUR_IP:3000
```

### Scenario: "I want to use Safari Web Inspector for debugging"

```bash
# 1. Enable Web Inspector on iPhone (Settings → Safari → Advanced)
# 2. Connect iPhone via USB
# 3. Start server
npm run dev

# 4. Run helper script
npm run test:iphone

# 5. On Mac Safari: Develop → [Your iPhone] → localhost
```

### Scenario: "I want to test from outside my WiFi"

```bash
# Use ngrok for internet access
npm run ngrok

# Share the HTTPS URL with anyone
```

---

## Finding IP: Different Methods

### Method 1 (Recommended):
```bash
ipconfig getifaddr en0
```

### Method 2:
```bash
npm run iphone:ip
```

### Method 3 (Verbose):
```bash
ifconfig | grep "inet " | grep -v 127.0.0.1
```

### Method 4 (System Preferences):
1. Apple Menu → System Settings
2. Network
3. Look for "WiFi" and your IP address

### Method 5 (Router):
1. Open router admin (usually `192.168.1.1`)
2. Look for connected devices
3. Find your Mac's IP

---

## Test URLs Once Server is Running

Replace `YOUR_IP` with your actual IP from `npm run iphone:ip`

```
Home:    http://YOUR_IP:3000
Scan:    http://YOUR_IP:3000/scan
Market:  http://YOUR_IP:3000/market
Search:  http://YOUR_IP:3000/search
Basket:  http://YOUR_IP:3000/scan (scroll to basket tab)
```

---

## Troubleshooting

### "Can't reach server from iPhone"

1. Check they're on same WiFi:
   ```bash
   # On Mac, check WiFi name
   networksetup -getairportnetwork
   ```

2. Check firewall isn't blocking:
   ```bash
   # Mac System Settings → Network → Firewall Options
   ```

3. Try different port:
   ```bash
   npm run dev -- -p 3001
   ```

### "Still not working?"

Try ngrok (internet access):
```bash
npm run ngrok
# Share the HTTPS URL it gives you
```

### "IP changed after restart"

IP addresses can change. Just run `npm run iphone:ip` again to get the new one.

---

## PWA Installation (Recommended!)

Once app is running on iPhone:

1. Tap **Share** button (square with arrow)
2. Tap **"Add to Home Screen"**
3. Name: `OpenAisle`
4. Tap **"Add"**

Now it's installed as an app! 🎉

---

## Development Workflow

```bash
# First time setup:
cd /Users/desel/Documents/openaisle/

# Get IP
npm run iphone:ip

# Start dev server
npm run dev

# On iPhone Safari: http://YOUR_IP:3000

# Make code changes → Auto-reload on iPhone
# Edit files, browser auto-refreshes
```

---

## Next Steps

1. ✅ Run `npm run iphone:ip`
2. ✅ Run `npm run dev`
3. ✅ Open Safari on iPhone
4. ✅ Go to `http://YOUR_IP:3000`
5. ✅ Test the app
6. ✅ Install as PWA (Add to Home Screen)

**Happy testing! 🚀📱**
