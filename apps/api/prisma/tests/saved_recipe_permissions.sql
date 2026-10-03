-- Run against an isolated test database after applying all migrations.
-- Fixtures and deletes are rolled back at the end; ON_ERROR_STOP must be enabled.
BEGIN;

INSERT INTO public.users (id, email, password, name, "updatedAt") VALUES
  ('00000000-0000-4000-8000-000000000001', 'rls-a@example.invalid', 'test', 'A', now()),
  ('00000000-0000-4000-8000-000000000002', 'rls-b@example.invalid', 'test', 'B', now());
INSERT INTO public.recipes (id, title, time, ingredients, steps, category, tags, "updatedAt") VALUES
  ('security-test-a', 'A private recipe', 10, '[]', '[]', 'test', '', now()),
  ('security-test-b', 'B private recipe', 10, '[]', '[]', 'test', '', now()),
  ('security-test-orphan', 'Unreferenced recipe', 10, '[]', '[]', 'test', '', now());
INSERT INTO public.favorite_recipes (id, "userId", "recipeId") VALUES
  ('security-favorite-a', '00000000-0000-4000-8000-000000000001', 'security-test-a'),
  ('security-favorite-b', '00000000-0000-4000-8000-000000000002', 'security-test-b');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', true);

DO $$
DECLARE affected integer;
BEGIN
  IF (SELECT array_agg(id ORDER BY id) FROM public.recipes) IS DISTINCT FROM ARRAY['security-test-a'] THEN
    RAISE EXCEPTION 'User A can read another user''s or unreferenced recipes';
  END IF;
  IF (SELECT count(*) FROM public.favorite_recipes) <> 1 THEN
    RAISE EXCEPTION 'Favorites are not isolated by owner';
  END IF;

  BEGIN
    INSERT INTO public.recipes (id, title, time, ingredients, steps, category, tags, "updatedAt")
    VALUES ('security-direct', 'Direct insert', 10, '[]', '[]', 'test', '', now());
    RAISE EXCEPTION 'Direct recipe insert bypassed the API';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    INSERT INTO public.favorite_recipes (id, "userId", "recipeId")
    VALUES ('security-attach', '00000000-0000-4000-8000-000000000001', 'security-test-b');
    RAISE EXCEPTION 'User attached another user''s recipe';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    UPDATE public.recipes SET title = 'Changed' WHERE id = 'security-test-a';
    RAISE EXCEPTION 'Direct recipe update was allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    DELETE FROM public.recipes WHERE id = 'security-test-a';
    RAISE EXCEPTION 'Direct recipe delete was allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  DELETE FROM public.favorite_recipes WHERE id = 'security-favorite-b';
  GET DIAGNOSTICS affected = ROW_COUNT;
  IF affected <> 0 THEN RAISE EXCEPTION 'User deleted another user''s favorite'; END IF;
  DELETE FROM public.favorite_recipes WHERE id = 'security-favorite-a';
  GET DIAGNOSTICS affected = ROW_COUNT;
  IF affected <> 1 THEN RAISE EXCEPTION 'Owner could not unsave their recipe'; END IF;
  IF EXISTS (SELECT 1 FROM public.recipes) THEN
    RAISE EXCEPTION 'Unsaved recipe is still visible';
  END IF;
END $$;

SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', true);
DO $$ BEGIN
  IF (SELECT array_agg(id) FROM public.recipes) IS DISTINCT FROM ARRAY['security-test-b'] THEN
    RAISE EXCEPTION 'User B cannot read exactly their own saved recipe';
  END IF;
END $$;

SET LOCAL ROLE anon;
DO $$ BEGIN
  BEGIN
    PERFORM id FROM public.recipes;
    RAISE EXCEPTION 'Anonymous recipe access was allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;

ROLLBACK;
