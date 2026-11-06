#!/usr/bin/env bash
# Launch gate: exits 0 only when the live site is really launched and healthy.
# Usage: scripts/launch-check.sh [https://cornellion.vercel.app]
set -u
URL="${1:-https://cornellion.vercel.app}"
SB="https://wzihjggnuocsebrwhkws.supabase.co"
KEY="$(grep VITE_SUPABASE_ANON_KEY .env | cut -d= -f2)"
fail=0
pass() { echo "PASS $1"; }
bad()  { echo "FAIL $1"; fail=1; }

npm test --silent >/tmp/cornellion-test.log 2>&1 && pass "unit tests" || bad "unit tests (see /tmp/cornellion-test.log)"
npm run build --silent >/tmp/cornellion-build.log 2>&1 && pass "production build" || bad "production build"

html="$(curl -fsSL "$URL" || true)"
[ -n "$html" ] && pass "site is up at $URL" || bad "site is up at $URL"
grep -q 'property="og:image"' <<<"$html" && pass "link preview tags" || bad "link preview tags"
[ "$(curl -s -o /dev/null -w '%{content_type}' "$URL/og.png")" = "image/png" ] && pass "preview image served" || bad "preview image served"
[ "$(curl -s -o /dev/null -w '%{http_code}' "$URL/sprites/tower.png")" = "200" ] && pass "game art served" || bad "game art served"
[ "$(curl -s -o /dev/null -w '%{http_code}' "$URL/favicon.png")" = "200" ] && pass "favicon served" || bad "favicon served"
js="$(grep -oE '/assets/index-[^"]+\.js' <<<"$html" | head -1)"
bundle="$(curl -fsSL "$URL$js" || true)"
grep -q "Not affiliated with Cornell University" <<<"$bundle" && pass "disclaimer in the live app" || bad "disclaimer in the live app"
grep -q "wzihjggnuocsebrwhkws" <<<"$bundle" && pass "live app points at Supabase" || bad "live app points at Supabase (env vars missing at build?)"

rpc() { curl -s -o /dev/null -w '%{http_code}' -X POST -H "apikey: $KEY" -H "Content-Type: application/json" -d "$2" "$SB/rest/v1/rpc/$1"; }
[ "$(rpc get_leaderboard '{}')" = "200" ] && pass "leaderboard function" || bad "leaderboard function"
c="$(rpc log_event '{"p_kind":"visit","p_session":"launch-check"}')"; [[ "$c" =~ ^20 ]] && pass "analytics logging" || bad "analytics logging ($c)"
c="$(rpc log_client_error '{"p_message":"launch-check ping","p_stack":"","p_url":"launch-check","p_ua":"launch-check"}')"; [[ "$c" =~ ^20 ]] && pass "error logging" || bad "error logging ($c)"

[ $fail = 0 ] && echo "LAUNCH CHECK: ALL PASS" || echo "LAUNCH CHECK: NOT YET"
exit $fail
