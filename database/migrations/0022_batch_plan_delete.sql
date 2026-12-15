BEGIN;

GRANT DELETE ON lokama.stock_batches, lokama.stock_movements,
    lokama.expansion_plans, lokama.expansion_snapshots,
    lokama.expansion_discussions, lokama.expansion_access,
    lokama.discussion_messages, lokama.discussion_outcomes
    TO lokama_app;

COMMIT;
