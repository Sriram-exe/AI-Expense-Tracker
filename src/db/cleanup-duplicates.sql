-- Cleanup duplicate default categories
-- This script removes duplicate default categories, keeping only the oldest one for each name

-- First, let's see what duplicates exist
SELECT name, COUNT(*) as count
FROM categories
WHERE user_id IS NULL AND is_default = TRUE
GROUP BY name
HAVING COUNT(*) > 1
ORDER BY name;

-- Delete duplicates, keeping only the oldest one for each name
DELETE FROM categories
WHERE id IN (
  SELECT id
  FROM (
    SELECT id, name,
           ROW_NUMBER() OVER (PARTITION BY name ORDER BY created_at ASC) as row_num
    FROM categories
    WHERE user_id IS NULL AND is_default = TRUE
  ) t
  WHERE row_num > 1
);

-- Add unique constraint for default categories to prevent future duplicates
CREATE UNIQUE INDEX IF NOT EXISTS idx_categories_default_name 
  ON categories(name) 
  WHERE user_id IS NULL;

-- Verify cleanup - should show each category only once
SELECT name, COUNT(*) as count
FROM categories
WHERE user_id IS NULL AND is_default = TRUE
GROUP BY name
ORDER BY name;
