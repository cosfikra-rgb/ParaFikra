-- Run in Supabase SQL editor after `prisma migrate deploy`. Every row must
-- show rls = true and api_grants = 0.
SELECT c.relname AS table,
       c.relrowsecurity AS rls,
       (SELECT count(*) FROM information_schema.role_table_grants g
         WHERE g.table_schema = 'public' AND g.table_name = c.relname
           AND g.grantee IN ('anon', 'authenticated')) AS api_grants
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r','p')
ORDER BY rls, api_grants DESC, c.relname;
