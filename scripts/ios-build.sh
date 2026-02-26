#!/bin/bash

# Build Next.js for Capacitor (static export)

set -e

echo ""
echo "=============================================="
echo "🔨 Building Next.js for iOS"
echo "=============================================="
echo ""

# Check if we have the dependencies
if [ ! -d "node_modules" ]; then
    echo "Installing dependencies..."
    npm install
fi

# Build Next.js
echo "Building Next.js app..."
npm run build

# Check if build succeeded
if [ ! -d "out" ]; then
    echo "ERROR: Build failed! No 'out' directory created."
    exit 1
fi

echo ""
echo "✅ Build successful!"
echo ""
echo "Web files are in: ./out"
echo ""
echo "Next step: Update Capacitor"
echo "  npx capacitor sync ios"
echo ""
