-- 뽑을 때 고른 문구 콘셉트. 콘셉트를 바꿔도 이미 뽑은 운세의 글은 그대로 보여준다.
-- 전에 뽑은 운세는 콘셉트를 남기지 않았으므로 기본값인 속담과 격언으로 둔다.
ALTER TABLE draws ADD COLUMN concept TEXT NOT NULL DEFAULT 'proverb'
  CHECK (concept IN ('proverb','flower'));
