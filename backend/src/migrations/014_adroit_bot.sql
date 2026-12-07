-- ============================================================
-- Migration 014: Adroit Bot isolated counters and kill switch
-- ============================================================

CREATE TABLE IF NOT EXISTS adroit_bot_flags (
    key VARCHAR(64) PRIMARY KEY,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO adroit_bot_flags (key, enabled)
VALUES ('kill_switch', TRUE)
ON CONFLICT (key) DO NOTHING;

CREATE TABLE IF NOT EXISTS adroit_bot_counters (
    usage_date DATE NOT NULL,
    scope_key VARCHAR(96) NOT NULL,
    count INTEGER NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (usage_date, scope_key)
);

CREATE INDEX IF NOT EXISTS idx_adroit_bot_counters_date
    ON adroit_bot_counters (usage_date);
