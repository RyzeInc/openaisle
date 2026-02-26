#!/bin/bash

# 🚀 iPhone Testing & Deployment CLI Reference
# Quick commands for getting OpenAisle on your iPhone

echo "=========================================="
echo "📱 OpenAisle iPhone Testing CLI"
echo "=========================================="
echo ""

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to get IP address
get_ip() {
    IP=$(ipconfig getifaddr en0)
    if [ -z "$IP" ]; then
        # Try en1 if en0 fails
        IP=$(ipconfig getifaddr en1)
    fi
    echo "$IP"
}

# Function to copy IP to clipboard
copy_ip_to_clipboard() {
    IP=$(get_ip)
    echo "$IP" | pbcopy
    echo -e "${GREEN}✓${NC} IP address copied to clipboard: ${BLUE}$IP${NC}"
}

# Menu
show_menu() {
    echo ""
    echo -e "${YELLOW}Choose an option:${NC}"
    echo "1) Get Mac IP address (for iPhone WiFi testing)"
    echo "2) Copy IP to clipboard"
    echo "3) Start dev server + show setup instructions"
    echo "4) Show test URLs"
    echo "5) Test network connection"
    echo "6) Show all commands reference"
    echo ""
}

# Main script
case "$1" in
    "ip" | "")
        IP=$(get_ip)
        echo -e "${GREEN}Your Mac's IP address:${NC} ${BLUE}$IP${NC}"
        echo ""
        echo "Use this on iPhone Safari:"
        echo -e "  ${BLUE}http://$IP:3000${NC}"
        ;;
    "copy")
        copy_ip_to_clipboard
        ;;
    "dev")
        echo -e "${YELLOW}Starting dev server...${NC}"
        echo ""
        IP=$(get_ip)
        echo -e "${GREEN}✓${NC} Dev server will be available at:"
        echo -e "  ${BLUE}http://localhost:3000${NC} (Mac)"
        echo -e "  ${BLUE}http://$IP:3000${NC} (iPhone on same WiFi)"
        echo ""
        cd /Users/desel/Documents/openaisle/
        npm run dev
        ;;
    "urls")
        IP=$(get_ip)
        echo -e "${YELLOW}Test URLs:${NC}"
        echo ""
        echo -e "Mac (localhost):"
        echo -e "  Home:    ${BLUE}http://localhost:3000${NC}"
        echo -e "  Scan:    ${BLUE}http://localhost:3000/scan${NC}"
        echo -e "  Market:  ${BLUE}http://localhost:3000/market${NC}"
        echo -e "  Search:  ${BLUE}http://localhost:3000/search${NC}"
        echo ""
        echo -e "iPhone WiFi:"
        echo -e "  Home:    ${BLUE}http://$IP:3000${NC}"
        echo -e "  Scan:    ${BLUE}http://$IP:3000/scan${NC}"
        echo -e "  Market:  ${BLUE}http://$IP:3000/market${NC}"
        echo -e "  Search:  ${BLUE}http://$IP:3000/search${NC}"
        echo ""
        ;;
    "test")
        IP=$(get_ip)
        echo -e "${YELLOW}Testing network connection...${NC}"
        echo ""
        echo "Starting test server on port 8000..."
        echo -e "On iPhone Safari, visit: ${BLUE}http://$IP:8000${NC}"
        echo ""
        cd /Users/desel/Documents/openaisle/
        python3 -m http.server 8000
        ;;
    "help" | "--help" | "-h")
        echo -e "${YELLOW}iPhone Testing CLI Commands${NC}"
        echo ""
        echo "Usage: bash scripts/iphone-cli.sh [command]"
        echo ""
        echo "Commands:"
        echo "  (default)  Get Mac IP address"
        echo "  ip         Get Mac IP address"
        echo "  copy       Copy IP to clipboard"
        echo "  dev        Start dev server with setup info"
        echo "  urls       Show all test URLs"
        echo "  test       Start test server (for network testing)"
        echo "  help       Show this help message"
        echo ""
        echo "Examples:"
        echo "  bash scripts/iphone-cli.sh ip"
        echo "  bash scripts/iphone-cli.sh copy"
        echo "  bash scripts/iphone-cli.sh dev"
        echo ""
        ;;
    *)
        echo -e "${YELLOW}Unknown command: $1${NC}"
        show_menu
        ;;
esac
