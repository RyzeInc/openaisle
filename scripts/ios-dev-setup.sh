#!/bin/bash

# OpenAisle iOS Development Workflow
# Quick setup for Capacitor live reload testing

set -e  # Exit on error

echo ""
echo "=============================================="
echo "🍎 OpenAisle iOS Development Setup"
echo "=============================================="
echo ""

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Get Mac IP
echo -e "${YELLOW}Step 1: Getting your Mac's IP address...${NC}"
MAC_IP=$(ipconfig getifaddr en0)
if [ -z "$MAC_IP" ]; then
    MAC_IP=$(ipconfig getifaddr en1)
fi

if [ -z "$MAC_IP" ]; then
    echo -e "${RED}❌ Could not find Mac IP address${NC}"
    echo "Try running this in terminal:"
    echo "  ifconfig | grep 'inet ' | grep -v 127.0.0.1"
    exit 1
fi

echo -e "${GREEN}✓${NC} Mac IP: ${BLUE}$MAC_IP${NC}"
echo ""

# Step 2: Start dev server
echo -e "${YELLOW}Step 2: Starting Next.js dev server...${NC}"
echo "Command: npm run dev"
echo ""
echo -e "${BLUE}Dev server starting on:${NC}"
echo -e "  Localhost: ${BLUE}http://localhost:3000${NC}"
echo -e "  iPhone:    ${BLUE}http://$MAC_IP:3000${NC}"
echo ""

# Check if already running
if lsof -Pi :3000 -sTCP:LISTEN -t >/dev/null 2>&1; then
    echo -e "${GREEN}✓${NC} Dev server already running on port 3000"
else
    echo -e "${YELLOW}Starting dev server in background...${NC}"
    npm run dev > /tmp/openaisle-dev.log 2>&1 &
    DEV_PID=$!
    echo -e "${GREEN}✓${NC} Dev server started (PID: $DEV_PID)"
    echo ""
    echo "To view logs: tail -f /tmp/openaisle-dev.log"
    echo ""
fi

# Step 3: Configure Capacitor
echo -e "${YELLOW}Step 3: Configuring Capacitor for live reload...${NC}"
echo ""

# Set environment variable for dev mode
export CAPACITOR_DEV=true
export CAPACITOR_SERVER_URL="http://$MAC_IP:3000"

echo -e "${GREEN}✓${NC} Environment configured:"
echo "  CAPACITOR_DEV=true"
echo "  CAPACITOR_SERVER_URL=http://$MAC_IP:3000"
echo ""

# Step 4: Instructions
echo -e "${YELLOW}Step 4: Next steps in Xcode...${NC}"
echo ""
echo -e "${BLUE}Your Xcode workspace should already be open.${NC}"
echo ""
echo "If Xcode is not open:"
echo "  1. Run: ${BLUE}npx capacitor open ios${NC}"
echo "  2. Or open: ${BLUE}ios/App.xcworkspace${NC}"
echo ""
echo -e "${BLUE}Then in Xcode:${NC}"
echo "  1. Select your iPhone at the top"
echo "  2. Click the ▶️ Run button"
echo "  3. App launches on your device!"
echo "  4. Make code changes → Hot reload in seconds"
echo ""

# Step 5: Provide quick commands
echo -e "${YELLOW}Quick commands for development:${NC}"
echo ""
echo "  ${BLUE}npm run dev${NC}                # Terminal 1: Start dev server"
echo "  ${BLUE}npx capacitor sync ios${NC}     # Terminal 2: Sync changes"
echo "  ${BLUE}npx capacitor open ios${NC}     # Open Xcode workspace"
echo ""

# Step 6: Info about changes
echo -e "${YELLOW}When you make code changes:${NC}"
echo ""
echo "  1. Edit code in your editor"
echo "  2. Browser auto-refreshes (dev server hot reload)"
echo "  3. Or manually: ${BLUE}npx capacitor sync ios${NC}}"
echo "  4. Changes appear on iPhone in seconds!"
echo ""

# Step 7: Troubleshooting
echo -e "${YELLOW}Troubleshooting:${NC}"
echo ""
echo "If iPhone can't reach dev server:"
echo "  1. Verify iPhone is on same WiFi as Mac"
echo "  2. Update CAPACITOR_SERVER_URL:"
echo "     ${BLUE}export CAPACITOR_SERVER_URL=http://$MAC_IP:3000${NC}"
echo "  3. Run: ${BLUE}npx capacitor sync ios${NC}"
echo "  4. Rerun app in Xcode"
echo ""

echo -e "${GREEN}✨ You're all set! Open Xcode and hit Run!${NC}"
echo ""
