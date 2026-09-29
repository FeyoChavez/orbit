-- FR-02: Orbit has a single team, ENG, which owns the issue counter (ADR-8).
-- Idempotent so it is safe to replay on shadow databases and environments seeded by hand.
INSERT INTO "teams" ("id", "key", "name", "issue_counter", "created_at", "updated_at")
VALUES ('team_eng', 'ENG', 'Engineering', 0, now(), now())
ON CONFLICT ("key") DO NOTHING;
