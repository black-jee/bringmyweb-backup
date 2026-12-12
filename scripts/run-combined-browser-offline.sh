#!/usr/bin/env bash
# GitHub-hosted disposable runner only. No external interface or route.
# Read the test command body on stdin. Never fall back to host networking.
set -euo pipefail
test "${GITHUB_ACTIONS:-}" = true
test "${GITHUB_REF_NAME:-}" = work/perfection-combined-validation-20261212
test "${VITE_SUPABASE_URL:-}" = https://vctyqqzedytovfsayqae.supabase.co
test "${VITE_SUPABASE_PUBLISHABLE_KEY:-}" = synthetic-public-test-key-not-a-real-credential
: "${GITHUB_RUN_ID:?}" "${GITHUB_RUN_ATTEMPT:?}" "${RUNNER_TEMP:?}" "${GITHUB_WORKSPACE:?}"
[[ "$GITHUB_RUN_ID" =~ ^[0-9]+$ && "$GITHUB_RUN_ATTEMPT" =~ ^[0-9]+$ ]]
ns="bmw-combined-$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT-$$"
body=$(mktemp "$RUNNER_TEMP/bmw-browser.XXXXXX")
created=0
cleanup(){
 if [ "$created" = 1 ]; then
  sudo ip netns pids "$ns" | xargs -r sudo kill -TERM || true
  sudo ip netns del "$ns" || true
 fi
 rm -f "$body"
}
trap cleanup EXIT
cat > "$body"
bash -n "$body"
sudo ip netns add "$ns"
created=1
sudo ip -n "$ns" link set lo up
test "$(sudo ip -n "$ns" -o link show | wc -l)" -eq 1
sudo ip -n "$ns" -o link show lo | grep -q 'UP'
# A failed inspection must not be mistaken for an empty route table.
routes4=$(sudo ip -n "$ns" -4 route show default)
routes6=$(sudo ip -n "$ns" -6 route show default)
test -z "$routes4"
test -z "$routes6"
if sudo ip -n "$ns" -4 route get 192.0.2.1 >/dev/null 2>&1; then echo 'External route unexpectedly exists'; exit 1; fi
if sudo ip -n "$ns" -6 route get 2001:db8::1 >/dev/null 2>&1; then echo 'External IPv6 route unexpectedly exists'; exit 1; fi
# Explicitly pass only non-secret build/test flags. No GitHub token, provider
# credential, proxy, cloud environment or inherited auth variables are passed.
envs=("PATH=$PATH" "HOME=$HOME" "USER=$(id -un)" "LANG=C.UTF-8" "CI=true" "GITHUB_ACTIONS=true" "TMPDIR=$RUNNER_TEMP" "npm_config_offline=true" "DENO_NO_UPDATE_CHECK=1")
for key in VERCEL VERCEL_ENV VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT VITE_SUPABASE_URL VITE_SUPABASE_PUBLISHABLE_KEY VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY VITE_SITE_PUBLIC_ENTITLEMENT_ENFORCEMENT_ENABLED VITE_SITE_TRIAL_ACTIVATION_ENABLED VITE_SITE_TEST_PAYMENT_LANE_ENABLED VITE_SITE_ENTITLEMENT_NOTIFICATIONS_ENABLED VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY VITE_SITE_R2_READ_ENABLED VITE_SITE_R2_UPLOAD_ENABLED VITE_FINANCE_V2_REFUNDS_ENABLED VITE_SITE_CUSTOMER_SUPPORT_ENABLED VITE_SITE_AFFILIATE_ENROLLMENT_PREVIEW VITE_SITE_AFFILIATE_TEST_ENABLED VITE_SITE_SUPPORT_INTELLIGENCE_ENABLED VITE_SITE_SUPPORT_THREADS_ENABLED VITE_SITE_PUBLIC_ENQUIRIES_ENABLED VITE_SITE_PUBLIC_FORMS_ENABLED VITE_SITE_AFFILIATE_ENABLED; do
 if [[ -v "$key" ]]; then envs+=("$key=${!key}"); fi
done
cd "$GITHUB_WORKSPACE"
# Prevent the known host Docker socket from bypassing the network namespace.
sudo ip netns exec "$ns" unshare --mount --propagation private bash -c '
  set -euo pipefail
  for socket in /run/docker.sock /var/run/docker.sock; do
    if [ -S "$socket" ]; then mount --bind /dev/null "$socket"; fi
    test ! -S "$socket"
  done
  exec runuser -u "$1" -- setpriv --no-new-privs env -i "${@:2}"
' bmw-browser "$(id -un)" "${envs[@]}" bash "$body"
