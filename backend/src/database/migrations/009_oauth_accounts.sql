-- External OAuth identity links (e.g. Google OAuth) mapped to local users.
-- Supports multiple providers per user while guaranteeing uniqueness per provider subject.

CREATE TABLE IF NOT EXISTS auth_oauth_accounts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider VARCHAR(32) NOT NULL,
    provider_user_id VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (provider, provider_user_id)
);

CREATE INDEX IF NOT EXISTS idx_auth_oauth_accounts_user_id
ON auth_oauth_accounts (user_id);

CREATE INDEX IF NOT EXISTS idx_auth_oauth_accounts_email
ON auth_oauth_accounts (lower(email));
