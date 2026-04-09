#!/bin/bash
# ============================================================
# sync-ds.sh — Pull latest DS components from agency-ds-v2
# ============================================================
#
# Usage: ./scripts/sync-ds.sh
#
# This script pulls the latest components, tokens, and utils
# from the agency Design System into the project.
#
# Future: Replace with npm package @agency/ui when published.
# ============================================================

set -e

DS_REPO="https://github.com/galatigiuseppe/agency-ds-v2.git"
DS_LOCAL_PATH="${DS_LOCAL_PATH:-/Users/giuseppegalati/Projects/agency-ds-v2}"
DS_BRANCH="main"

PROJECT_UI="src/components/ui"
PROJECT_UTILS="src/lib/utils.ts"
PROJECT_TOKENS="src/styles/ds-tokens.css"

echo "🔄 Syncing Design System..."
echo ""

# Check if DS repo exists locally
if [ -d "$DS_LOCAL_PATH" ]; then
  echo "📂 DS found at $DS_LOCAL_PATH"
  echo "   Pulling latest..."
  cd "$DS_LOCAL_PATH"
  git pull origin $DS_BRANCH --quiet
  cd - > /dev/null
else
  echo "📥 Cloning DS repo..."
  git clone --depth 1 --branch $DS_BRANCH "$DS_REPO" "$DS_LOCAL_PATH"
fi

DS_COMPONENTS="$DS_LOCAL_PATH/packages/ui/src/components/ui"
DS_UTILS="$DS_LOCAL_PATH/packages/ui/src/lib/utils.ts"
DS_GLOBALS="$DS_LOCAL_PATH/packages/ui/src/globals.css"

# Sync components
echo ""
echo "📦 Syncing components..."
SYNCED=0
for file in "$DS_COMPONENTS"/*.tsx; do
  filename=$(basename "$file")
  if [ -f "$PROJECT_UI/$filename" ]; then
    if ! diff -q "$file" "$PROJECT_UI/$filename" > /dev/null 2>&1; then
      cp "$file" "$PROJECT_UI/$filename"
      echo "   ✅ Updated: $filename"
      SYNCED=$((SYNCED + 1))
    fi
  else
    cp "$file" "$PROJECT_UI/$filename"
    echo "   ➕ Added: $filename"
    SYNCED=$((SYNCED + 1))
  fi
done

# Sync utils
echo ""
echo "🔧 Syncing utils..."
if ! diff -q "$DS_UTILS" "$PROJECT_UTILS" > /dev/null 2>&1; then
  cp "$DS_UTILS" "$PROJECT_UTILS"
  echo "   ✅ Updated: utils.ts"
  SYNCED=$((SYNCED + 1))
fi

# Report
echo ""
if [ $SYNCED -eq 0 ]; then
  echo "✨ Everything up to date!"
else
  echo "🎉 Synced $SYNCED file(s)"
fi

# Show DS version
echo ""
echo "📋 DS version:"
cd "$DS_LOCAL_PATH"
echo "   Commit: $(git log -1 --format='%h %s' --date=short)"
echo "   Date:   $(git log -1 --format='%ad' --date=short)"
cd - > /dev/null

echo ""
echo "⚠️  Note: ds-tokens.css is NOT synced automatically."
echo "   The project has its own theme overrides (Airbnb)."
echo "   Manually review $DS_GLOBALS for new tokens."
echo ""
echo "💡 Future: Install @agency/ui from npm instead of this script."
