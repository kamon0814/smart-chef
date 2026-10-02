-- Harden Supabase PostgREST exposure:
-- 1) Enable RLS on tables in public schema
-- 2) Revoke broad access from anon/authenticated
-- 3) Re-grant only required permissions with strict policies

-- Enable RLS on all app tables exposed in public schema
ALTER TABLE public."_prisma_migrations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."refresh_tokens" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."daily_usages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."fridge_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."recipes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."favorite_recipes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."shopping_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."scan_history" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."user_entitlements" ENABLE ROW LEVEL SECURITY;

-- Remove broad API role access first
REVOKE ALL ON TABLE public."_prisma_migrations" FROM anon, authenticated;
REVOKE ALL ON TABLE public."users" FROM anon, authenticated;
REVOKE ALL ON TABLE public."refresh_tokens" FROM anon, authenticated;
REVOKE ALL ON TABLE public."daily_usages" FROM anon, authenticated;
REVOKE ALL ON TABLE public."fridge_items" FROM anon, authenticated;
REVOKE ALL ON TABLE public."recipes" FROM anon, authenticated;
REVOKE ALL ON TABLE public."favorite_recipes" FROM anon, authenticated;
REVOKE ALL ON TABLE public."shopping_items" FROM anon, authenticated;
REVOKE ALL ON TABLE public."scan_history" FROM anon, authenticated;
REVOKE ALL ON TABLE public."user_entitlements" FROM anon, authenticated;

-- Re-grant only minimum required access for authenticated app users
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."fridge_items" TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."shopping_items" TO authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public."favorite_recipes" TO authenticated;
GRANT SELECT, INSERT ON TABLE public."recipes" TO authenticated;

-- Fridge item policies (owner only)
DROP POLICY IF EXISTS fridge_items_select_own ON public."fridge_items";
CREATE POLICY fridge_items_select_own
ON public."fridge_items"
FOR SELECT
TO authenticated
USING ("userId" = auth.uid()::text);

DROP POLICY IF EXISTS fridge_items_insert_own ON public."fridge_items";
CREATE POLICY fridge_items_insert_own
ON public."fridge_items"
FOR INSERT
TO authenticated
WITH CHECK ("userId" = auth.uid()::text);

DROP POLICY IF EXISTS fridge_items_update_own ON public."fridge_items";
CREATE POLICY fridge_items_update_own
ON public."fridge_items"
FOR UPDATE
TO authenticated
USING ("userId" = auth.uid()::text)
WITH CHECK ("userId" = auth.uid()::text);

DROP POLICY IF EXISTS fridge_items_delete_own ON public."fridge_items";
CREATE POLICY fridge_items_delete_own
ON public."fridge_items"
FOR DELETE
TO authenticated
USING ("userId" = auth.uid()::text);

-- Shopping item policies (owner only)
DROP POLICY IF EXISTS shopping_items_select_own ON public."shopping_items";
CREATE POLICY shopping_items_select_own
ON public."shopping_items"
FOR SELECT
TO authenticated
USING ("userId" = auth.uid()::text);

DROP POLICY IF EXISTS shopping_items_insert_own ON public."shopping_items";
CREATE POLICY shopping_items_insert_own
ON public."shopping_items"
FOR INSERT
TO authenticated
WITH CHECK ("userId" = auth.uid()::text);

DROP POLICY IF EXISTS shopping_items_update_own ON public."shopping_items";
CREATE POLICY shopping_items_update_own
ON public."shopping_items"
FOR UPDATE
TO authenticated
USING ("userId" = auth.uid()::text)
WITH CHECK ("userId" = auth.uid()::text);

DROP POLICY IF EXISTS shopping_items_delete_own ON public."shopping_items";
CREATE POLICY shopping_items_delete_own
ON public."shopping_items"
FOR DELETE
TO authenticated
USING ("userId" = auth.uid()::text);

-- Favorite recipe policies (owner only)
DROP POLICY IF EXISTS favorite_recipes_select_own ON public."favorite_recipes";
CREATE POLICY favorite_recipes_select_own
ON public."favorite_recipes"
FOR SELECT
TO authenticated
USING ("userId" = auth.uid()::text);

DROP POLICY IF EXISTS favorite_recipes_insert_own ON public."favorite_recipes";
CREATE POLICY favorite_recipes_insert_own
ON public."favorite_recipes"
FOR INSERT
TO authenticated
WITH CHECK ("userId" = auth.uid()::text);

DROP POLICY IF EXISTS favorite_recipes_delete_own ON public."favorite_recipes";
CREATE POLICY favorite_recipes_delete_own
ON public."favorite_recipes"
FOR DELETE
TO authenticated
USING ("userId" = auth.uid()::text);

-- Recipes policies
-- Note: save flow inserts recipe first, then favorite row. To avoid breaking this flow,
-- authenticated users can read/insert recipes via RLS policy; sensitive tables remain blocked.
DROP POLICY IF EXISTS recipes_select_authenticated ON public."recipes";
CREATE POLICY recipes_select_authenticated
ON public."recipes"
FOR SELECT
TO authenticated
USING (true);

DROP POLICY IF EXISTS recipes_insert_authenticated ON public."recipes";
CREATE POLICY recipes_insert_authenticated
ON public."recipes"
FOR INSERT
TO authenticated
WITH CHECK (true);
