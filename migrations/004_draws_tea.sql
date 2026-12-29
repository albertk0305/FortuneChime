-- 콘셉트에 차(tea)를 더한다. SQLite는 CHECK를 고칠 수 없어 열을 새로 만들어 값을 옮긴다.
ALTER TABLE draws ADD COLUMN new_concept TEXT NOT NULL DEFAULT 'proverb'
  CHECK (new_concept IN ('proverb','flower','tea'));
UPDATE draws SET new_concept = concept;
ALTER TABLE draws DROP COLUMN concept;
ALTER TABLE draws RENAME COLUMN new_concept TO concept;
