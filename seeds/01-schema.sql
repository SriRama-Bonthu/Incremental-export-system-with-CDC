-- Create users table
CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE
);

-- Create watermarks table
CREATE TABLE IF NOT EXISTS watermarks (
  id SERIAL PRIMARY KEY,
  consumer_id VARCHAR(255) NOT NULL UNIQUE,
  last_exported_at TIMESTAMP WITH TIME ZONE NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

-- Create index on updated_at for efficient querying
CREATE INDEX IF NOT EXISTS idx_users_updated_at ON users(updated_at);
CREATE INDEX IF NOT EXISTS idx_users_is_deleted ON users(is_deleted);
