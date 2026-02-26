#!/bin/bash

# iPhone USB Testing Setup Script
# Connects your iPhone via USB for Safari Web Inspector debugging

echo "================================================"
echo "📱 iPhone USB Testing Setup"
echo "================================================"
echo ""

# Step 1: Check if dev server is running
echo "Step 1: Checking if dev server is running..."
if lsof -Pi :3000 -sTCP:LISTEN -t >/dev/null ; then
    echo "✅ Dev server already running on port 3000"
else
    echo "⚠️  Dev server not running. Starting it now..."
    echo ""
    npm run dev &
    DEV_PID=$!
    echo "Started dev server (PID: $DEV_PID)"
    sleep 3
fi

echo ""
echo "================================================"
echo "📋 SETUP INSTRUCTIONS"
echo "================================================"
echo ""

echo "On Your iPhone:"
echo "---------------"
echo "1. Open Settings app"
echo "2. Scroll to Safari"
echo "3. Tap Advanced (at bottom)"
echo "4. Enable 'Web Inspector'"
echo ""

echo "2. Connect iPhone to Mac via USB cable"
echo ""

echo "3. On iPhone, open Safari and go to:"
echo "   http://localhost:3000"
echo ""
echo "   (If localhost doesn't work, try your Mac's IP address)"
echo ""

echo "On Your Mac:"
echo "------------"
echo "1. Open Safari"
echo "2. In menu bar: Safari → Preferences → Advanced"
echo "3. Check 'Show Develop menu in menu bar'"
echo ""

echo "4. In Safari menu bar: Develop → [Your iPhone Name] → localhost"
echo "   This opens Web Inspector for debugging!"
echo ""

echo "================================================"
echo "🔍 DEBUGGING FEATURES AVAILABLE"
echo "================================================"
echo "• Console - See all JavaScript logs"
echo "• Elements - Inspect DOM and CSS"
echo "• Network - Monitor API calls and loading"
echo "• Sources - Set breakpoints in code"
echo "• Timeline - Performance profiling"
echo ""

echo "================================================"
echo "🧪 WHAT TO TEST"
echo "================================================"
echo "• Camera permissions and scanning"
echo "• Safe area insets (notch/Dynamic Island)"
echo "• Bottom navigation positioning"
echo "• Touch target sizes"
echo "• Scroll performance"
echo "• Text readability"
echo "• PWA installation (Add to Home Screen)"
echo ""

echo "================================================"
echo "✨ Quick Test URLs"
echo "================================================"
echo "Home:    http://localhost:3000"
echo "Scan:    http://localhost:3000/scan"
echo "Market:  http://localhost:3000/market"
echo "Search:  http://localhost:3000/search"
echo ""

echo "================================================"
echo "Ready to test! Open Safari on your iPhone now."
echo "================================================"
