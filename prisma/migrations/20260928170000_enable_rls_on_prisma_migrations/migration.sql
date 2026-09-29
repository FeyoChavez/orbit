-- Prisma's bookkeeping table lives in the public schema too; keep it out of the Supabase Data API.
-- Guarded because `migrate dev` replays migrations on a shadow database where the table does not exist.
DO $$
BEGIN
  IF to_regclass('public._prisma_migrations') IS NOT NULL THEN
    ALTER TABLE "_prisma_migrations" ENABLE ROW LEVEL SECURITY;
  END IF;
END
$$;