#!/usr/bin/env bash
# ParaFikra security fix — run from anywhere:  bash scripts/security-fix.sh [path/to/fikracos]
# Optional: export SUPABASE_ACCESS_TOKEN=sbp_...  (supabase.com/dashboard/account/tokens)
#           to also disable public sign-ups automatically.
set -euo pipefail
cd "$(dirname "$0")/.."
red(){ printf '\033[31m%s\033[0m\n' "$*"; }; grn(){ printf '\033[32m%s\033[0m\n' "$*"; }; ylw(){ printf '\033[33m%s\033[0m\n' "$*"; }

[ -f .env.local ] || { red ".env.local missing"; exit 1; }
set -a; . ./.env.local; set +a          # overrides the sqlite DATABASE_URL in .env
[[ "${DIRECT_URL:-}" == postgres* ]] || { red "DIRECT_URL not a postgres URL"; exit 1; }
MIG=20261124_enable_rls

# ── 0. Fikracos shares the DB: refuse if it reads tables via supabase-js ──────
if [ -n "${1:-}" ]; then
  if grep -rnE "\.from\(['\"][A-Z]" "$1/src" 2>/dev/null; then
    red "Fikracos uses supabase.from() on these tables — RLS deny-all would break it. Aborting."; exit 1
  fi
  grn "✓ Fikracos doesn't use the Data API"
else
  ylw "! Fikracos path not given — skipping its check (pass it as 1st arg)"
fi

# ── 1. Typecheck ──────────────────────────────────────────────────────────────
echo "→ typecheck"; npx tsc --noEmit -p tsconfig.json && grn "✓ types ok"

# ── 2. Apply RLS migration ────────────────────────────────────────────────────
echo "→ applying RLS"
npx prisma db execute --file "prisma/migrations/$MIG/migration.sql" --schema prisma/schema.prisma
npx prisma migrate resolve --applied "$MIG" --schema prisma/schema.prisma 2>/dev/null || true
grn "✓ RLS applied"

# ── 3. Verify in DB ───────────────────────────────────────────────────────────
echo "→ verifying"
node -e '
const { PrismaClient } = require("@prisma/client");
const db = new PrismaClient({ datasources: { db: { url: process.env.DIRECT_URL } } });
db.$queryRawUnsafe(`SELECT c.relname t, c.relrowsecurity rls,
  (SELECT count(*)::int FROM information_schema.role_table_grants g
    WHERE g.table_schema=$$public$$ AND g.table_name=c.relname
      AND g.grantee IN ($$anon$$,$$authenticated$$)) grants
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname=$$public$$ AND c.relkind IN ($$r$$,$$p$$) ORDER BY 1`)
.then(rows => {
  const bad = rows.filter(r => !r.rls || r.grants > 0);
  console.table(rows);
  if (bad.length) { console.error("✗ NOT LOCKED:", bad.map(r=>r.t).join(", ")); process.exit(1); }
  console.log("✓ " + rows.length + " tables: RLS on, 0 API grants");
}).finally(() => db.$disconnect());'

# ── 4. Prove it from outside (what an attacker sees) ──────────────────────────
echo "→ anonymous probe"
for t in Order MetaConnection MailerConfig DeliveryConnection Profile Coupon; do
  body=$(curl -s --max-time 15 "$SUPABASE_URL/rest/v1/$t?select=id&limit=1" -H "apikey: $SUPABASE_PUBLISHABLE_KEY")
  if [[ "$body" == "[]" || "$body" == *"permission denied"* || "$body" == *"42501"* ]]; then grn "✓ $t blocked"
  else red "✗ $t → $body"; exit 1; fi
done

# ── 5. Disable public sign-ups (if token provided) ────────────────────────────
REF=$(echo "$SUPABASE_URL" | sed -E 's#https://([^.]+)\..*#\1#')
if [ -n "${SUPABASE_ACCESS_TOKEN:-}" ]; then
  curl -sf -X PATCH "https://api.supabase.com/v1/projects/$REF/config/auth" \
    -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" -H "Content-Type: application/json" \
    -d '{"disable_signup": true}' >/dev/null && grn "✓ public sign-ups disabled"
else
  ylw "! SUPABASE_ACCESS_TOKEN not set — disable sign-ups manually: Auth → Sign In / Providers → 'Allow new users to sign up' OFF"
fi

# ── 6. Commit + push to main ──────────────────────────────────────────────────
echo "→ git"
git ls-files --error-unmatch db/custom.db >/dev/null 2>&1 && git rm --cached -q db/custom.db
git ls-files output | xargs -r git rm --cached -q
git add -A
git commit -q -m "security: RLS deny-all on public schema, server-side shipping, order IDOR, lock diag/meta routes, JSON-LD XSS, headers, untrack sqlite db

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_012qbzwXQa7q2BCmdujb4i2P" || ylw "! nothing to commit"
git pull -q --rebase origin main
git push -q origin main && grn "✓ pushed — Vercel deploys the code fixes"

echo
ylw "STILL MANUAL (can't be scripted safely):"
echo "  1. Rotate/delete OLD Supabase project gzptzbldgzywrsawjajv — its DB password is in git history."
echo "  2. Vercel → Firewall → rate-limit POST /api/orders and /api/coupons/validate."
grn "Done."
