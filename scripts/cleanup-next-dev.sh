#!/usr/bin/env bash
# Free Next.js dev lock: kill the PID stored in .next/dev/lock, anything on port 3000,
# and remove .next/dev so a fresh `npm run dev` can start.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

LOCK="$ROOT/.next/dev/lock"
if [[ -f "$LOCK" ]]; then
  PID="$(sed -n 's/.*"pid":\([0-9]*\).*/\1/p' "$LOCK" | head -1)"
  if [[ -n "${PID:-}" ]] && kill -0 "$PID" 2>/dev/null; then
    echo "Killing Next dev PID $PID (from .next/dev/lock)"
    kill -9 "$PID" 2>/dev/null || true
  fi
fi

# Anything still bound to default Next port (adjust if you use another port)
for P in $(lsof -ti:3000 2>/dev/null || true); do
  echo "Killing process on port 3000: $P"
  kill -9 "$P" 2>/dev/null || true
done

sleep 0.3
if [[ -d "$ROOT/.next/dev" ]]; then
  echo "Removing $ROOT/.next/dev"
  rm -rf "$ROOT/.next/dev"
fi

echo "Done. Run: npm run dev"
