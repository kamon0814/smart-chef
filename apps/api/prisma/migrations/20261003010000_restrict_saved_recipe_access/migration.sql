-- Saved recipes are private. Writes go through the authenticated API so that
-- per-user limits cannot be bypassed through PostgREST.
ALTER TABLE public."recipes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."favorite_recipes" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public."recipes" FROM anon, authenticated;
REVOKE ALL ON TABLE public."favorite_recipes" FROM anon, authenticated;
GRANT SELECT ON TABLE public."recipes" TO authenticated;
GRANT SELECT, DELETE ON TABLE public."favorite_recipes" TO authenticated;

DROP POLICY IF EXISTS recipes_select_authenticated ON public."recipes";
DROP POLICY IF EXISTS recipes_insert_authenticated ON public."recipes";
DROP POLICY IF EXISTS favorite_recipes_insert_own ON public."favorite_recipes";

CREATE POLICY recipes_select_saved_own
ON public."recipes"
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public."favorite_recipes" AS favorite
    WHERE favorite."recipeId" = "recipes"."id"
      AND favorite."userId" = (SELECT auth.uid())::text
  )
);
