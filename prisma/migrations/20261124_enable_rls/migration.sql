-- ════════════════════════════════════════════════════════════════════════════
--  Lock down the Supabase Data API (PostgREST) for every table in "public".
--
--  WHY: NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ships to every browser. With that
--  key anyone can call  https://<project>.supabase.co/rest/v1/<Table>  and,
--  without RLS, read/insert/update/delete ANY row: customer orders (names,
--  phones, addresses), Profile, Coupon, and plaintext secrets in
--  MetaConnection.accessToken/appSecret, MailerConfig.googleRefreshToken,
--  DeliveryConnection.apiToken.
--
--  WHY THIS DOES NOT BREAK THE APP: the app never uses supabase-js .from() —
--  all data goes through Prisma, connected as the `postgres` role, which OWNS
--  these tables. RLS is not applied to the table owner (we do NOT use FORCE),
--  and Supabase's postgres role also has BYPASSRLS. Supabase Auth (login) lives
--  in the `auth` schema and is untouched.
--
--  POLICY MODEL: deny-all. RLS enabled + zero policies = anon and
--  authenticated get nothing. On top of that we revoke their table grants
--  (defence in depth: even a wrong policy added later can't expose data).
-- ════════════════════════════════════════════════════════════════════════════

-- 1. Enable RLS on every existing table in public (incl. _prisma_migrations).
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT n.nspname, c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')   -- tables + partitioned
  LOOP
    EXECUTE format('ALTER TABLE %I.%I ENABLE ROW LEVEL SECURITY', r.nspname, r.relname);
  END LOOP;
END $$;

-- 2. Remove every privilege the API roles have on existing objects.
REVOKE ALL ON ALL TABLES    IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon, authenticated;

-- 3. Stop Supabase from auto-granting future tables to the API roles.
--    (Supabase ships ALTER DEFAULT PRIVILEGES ... GRANT ALL TO anon, which is
--    why every new Prisma migration silently creates a publicly writable table.)
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON TABLES    FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON FUNCTIONS FROM anon, authenticated;

-- 4. Safety net: auto-enable RLS on any table created later (future
--    migrations). Event triggers need Supabase's supautils; if the platform
--    refuses, skip it rather than failing the deploy — steps 1–3 still hold.
CREATE OR REPLACE FUNCTION public.pf_auto_enable_rls()
RETURNS event_trigger
LANGUAGE plpgsql
AS $$
DECLARE obj record;
BEGIN
  FOR obj IN
    SELECT * FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type = 'table'
      AND schema_name = 'public'
  LOOP
    EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', obj.object_identity);
  END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.pf_auto_enable_rls() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  DROP EVENT TRIGGER IF EXISTS pf_auto_enable_rls;
  CREATE EVENT TRIGGER pf_auto_enable_rls ON ddl_command_end
    WHEN TAG IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
    EXECUTE FUNCTION public.pf_auto_enable_rls();
EXCEPTION WHEN insufficient_privilege OR feature_not_supported THEN
  RAISE NOTICE 'Event trigger not allowed here — enable RLS manually on new tables.';
END $$;
