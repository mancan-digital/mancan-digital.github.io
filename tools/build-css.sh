#!/bin/sh
# Builds tw.css (the Tailwind utilities the pages use). Re-run after adding Tailwind classes.
# Usage (from the repo root):  sh tools/build-css.sh
cd "$(dirname "$0")/.." || exit 1
npx -y tailwindcss@3.4.19 \
    --content './{index,agendar,compliance,pricing,privacy,refunds,terms}.html,./products/*.html,./pt/**/*.html,./app.js,./tools/*.mjs' \
    -o tw.css --minify
