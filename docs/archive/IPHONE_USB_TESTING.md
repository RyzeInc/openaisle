# Quick iPhone USB Testing Commands

## The Essential Commands:

### 1. Start Dev Server
```bash
npm run dev
```

### 2. Run Setup Helper Script
```bash
chmod +x scripts/test-iphone-usb.sh
./scripts/test-iphone-usb.sh
```

## Manual Setup (if you prefer):

### On iPhone:
```
Settings → Safari → Advanced → Enable "Web Inspector"
```

### Connect iPhone via USB to Mac

### On iPhone Safari, navigate to:
```
http://localhost:3000
```

### On Mac Safari:
1. Enable Develop menu:
   ```
   Safari → Preferences → Advanced → ✓ Show Develop menu
   ```

2. Access Web Inspector:
   ```
   Safari → Develop → [Your iPhone Name] → localhost
   ```

## Troubleshooting:

### If localhost doesn't work on iPhone:

1. **Find your Mac's IP address:**
   ```bash
   ifconfig | grep "inet " | grep -v 127.0.0.1 | awk '{print $2}'
   ```
   
   Or simpler:
   ```bash
   ipconfig getifaddr en0
   ```

2. **Use IP address instead:**
   ```
   http://192.168.1.XXX:3000
   ```

### If iPhone doesn't appear in Safari Develop menu:

1. **Trust computer on iPhone** (should prompt when you connect)

2. **Check iPhone is unlocked**

3. **Try unplugging and reconnecting USB cable**

4. **Restart Safari on Mac**

## Quick Testing Checklist:

Once connected, test these in order:

```bash
# 1. Home page
http://localhost:3000

# 2. Scanner (most important!)
http://localhost:3000/scan

# 3. Market view
http://localhost:3000/market

# 4. Search
http://localhost:3000/search
```

## Debugging Tips:

### View Console Logs:
- In Safari Web Inspector → Console tab
- All `console.log()` statements will appear here

### Inspect Elements:
- Elements tab → Click element picker icon
- Tap any element on iPhone to inspect it

### Check Network:
- Network tab shows all API calls
- Look for slow/failed requests

### Test Camera:
- Go to /scan page
- Check if camera permission prompt appears
- Try scanning barcode or price tag

## What to Look For:

- [ ] Camera opens properly
- [ ] Bottom nav respects home indicator
- [ ] No content hidden behind notch
- [ ] Buttons are easy to tap (44px minimum)
- [ ] Text is readable
- [ ] Scrolling is smooth
- [ ] No horizontal overflow

## Need Help?

Run the helper script:
```bash
./scripts/test-iphone-usb.sh
```

It will guide you through everything!
