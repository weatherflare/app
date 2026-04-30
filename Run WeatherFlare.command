#!/bin/bash
# Double-click this file to start WeatherFlare locally.
#
# First run: installs Mac-native dependencies, builds, then starts the server.
# Subsequent runs: just starts the server (a few seconds).

set -e
cd "$(dirname "$0")"

echo ""
echo "  WeatherFlare — local launcher"
echo "  -------------------------------"
echo ""

# Code updated — force rebuild this time
rm -f .mac-installed

# Force clean install: wipe Linux-built artifacts and rebuild for this Mac.
if [ ! -f ".mac-installed" ]; then
  echo "  First Mac run — cleaning Linux sandbox artifacts..."
  rm -rf node_modules package-lock.json dist
  echo "  Installing dependencies (~1–2 minutes)..."
  echo ""
  npm install --no-audit --no-fund
  echo ""
  echo "  Building the app (~30 seconds)..."
  echo ""
  npm run build
  echo ""
  touch .mac-installed
fi

# Safety check: if node_modules or dist missing, reinstall/rebuild
if [ ! -d "node_modules" ]; then
  echo "  Installing dependencies..."
  npm install --no-audit --no-fund
fi
if [ ! -f "dist/index.js" ] || [ ! -d "dist/public" ]; then
  echo "  Building the app..."
  npm run build
fi

# Open the browser after a short delay (server boots in ~2s)
( sleep 4 && open "http://localhost:3000" ) &
( sleep 5 && open "http://localhost:3000/portal" ) &

echo "  Starting server at http://localhost:3000"
echo "  Admin Portal at http://localhost:3000/portal"
echo "  Your browser will open automatically in a moment."
echo ""
echo "  If the page says 'Access denied' (HTTP 403),"
echo "  pause your VPN (Surfshark) — VPNs sometimes block localhost."
echo ""
echo "  To stop: close this Terminal window, or press Ctrl+C."
echo ""

# Load .env variables (dotenv not bundled, so source it manually)
if [ -f ".env" ]; then
  set -a
  source .env
  set +a
fi

# Use port 3000 (macOS AirPlay uses 5000)
export PORT=3000
export NODE_ENV=production

npm start
