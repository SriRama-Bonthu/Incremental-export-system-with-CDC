-- Seed the database with 100,000+ realistic user records
-- This script is idempotent - it checks before inserting
DO $$
DECLARE
  i INTEGER;
  v_name VARCHAR;
  v_email VARCHAR;
  v_created_at TIMESTAMP;
  v_updated_at TIMESTAMP;
  v_is_deleted BOOLEAN;
BEGIN
  -- Only seed if table is empty
  IF (SELECT COUNT(*) FROM users) = 0 THEN
    -- Disable indexes temporarily for faster insertion
    ALTER TABLE users DISABLE TRIGGER ALL;

    -- Generate 120,000 random user records
    FOR i IN 1..120000 LOOP
      v_name := 'User ' || i;
      v_email := 'user' || i || '@example.com';
      
      -- Distribute created_at over the last 30 days
      v_created_at := NOW() - INTERVAL '30 days' + (RANDOM() * INTERVAL '30 days');
      
      -- updated_at is either equal to created_at or later
      IF RANDOM() < 0.5 THEN
        v_updated_at := v_created_at;
      ELSE
        v_updated_at := v_created_at + (RANDOM() * INTERVAL '30 days');
      END IF;
      
      -- Make sure updated_at is not in the future
      IF v_updated_at > NOW() THEN
        v_updated_at := NOW();
      END IF;
      
      -- 1% of records are soft-deleted
      v_is_deleted := RANDOM() < 0.01;
      
      INSERT INTO users (name, email, created_at, updated_at, is_deleted)
      VALUES (v_name, v_email, v_created_at, v_updated_at, v_is_deleted);
      
      -- Log progress every 20,000 records
      IF i % 20000 = 0 THEN
        RAISE NOTICE 'Inserted % records', i;
      END IF;
    END LOOP;

    -- Re-enable indexes
    ALTER TABLE users ENABLE TRIGGER ALL;
    REINDEX TABLE users;
    
    RAISE NOTICE 'Database seeding completed with % total records', (SELECT COUNT(*) FROM users);
  ELSE
    RAISE NOTICE 'Users table is not empty, skipping seeding';
  END IF;
END $$;
