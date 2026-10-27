-- 10m: a pitch admin whose claim is still pending prepares matches as drafts; approval publishes them.
-- On its own because a new enum value can't be used in the transaction that adds it (0066 uses it).
alter type match_status_t add value if not exists 'draft' before 'open';
