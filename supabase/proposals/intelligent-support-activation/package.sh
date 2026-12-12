#!/usr/bin/env bash
# Offline package assembly only. Never connects to a database.
set -euo pipefail
root="$(cd "$(dirname "$0")/../../.." && pwd)"
out="${1:?Specify a new output directory}"
mkdir -m 700 "$out"
out="$(cd "$out" && pwd)"
cd "$root"
files=(supabase/proposals/intelligent-support-threads.sql supabase/proposals/intelligent-support-ai/usage.sql supabase/proposals/intelligent-support-intelligence.sql supabase/proposals/intelligent-support-retention.sql supabase/proposals/intelligent-support-ai/provider-usage.sql supabase/proposals/intelligent-support-ai/provider-retention.sql)
n=0
for f in "${files[@]}"; do
 n=$((n+1))
 cp "$f" "$out/$(printf '%02d' "$n")-$(basename "$f")"
done
cp supabase/proposals/intelligent-support-activation/disable.sql "$out/disable.sql"
(cd "$out"; sha256sum *.sql > SHA256SUMS)
