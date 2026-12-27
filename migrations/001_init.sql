CREATE TABLE users (
  id         INTEGER PRIMARY KEY,
  created_at INTEGER NOT NULL
) STRICT;

-- 쿠키 토큰의 SHA-256 해시. 원래 토큰은 저장하지 않는다.
CREATE TABLE browsers (
  token_hash BLOB PRIMARY KEY CHECK (length(token_hash) = 32),
  user_id    INTEGER NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL
) STRICT, WITHOUT ROWID;

-- 모든 뽑기 기록. 묶기와 통계도 이 테이블을 쓴다.
CREATE TABLE draws (
  id         TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id),
  request_id TEXT NOT NULL,
  category   TEXT NOT NULL
             CHECK (category IN ('general','love','work','money','health','study')),
  number     INTEGER NOT NULL CHECK (number BETWEEN 1 AND 20),
  draw_date  TEXT NOT NULL,
  drawn_at   INTEGER NOT NULL,
  new_year   INTEGER,          -- 새해 첫 운세면 연도(2027), 아니면 NULL
  choice     TEXT CHECK (choice IN ('tie','keep','close')),
  chosen_at  INTEGER,
  CHECK ((choice IS NULL) = (chosen_at IS NULL)),
  UNIQUE (user_id, category, draw_date),
  UNIQUE (user_id, request_id)
) STRICT;

CREATE UNIQUE INDEX draws_new_year
  ON draws (user_id, category, new_year) WHERE new_year IS NOT NULL;

CREATE INDEX draws_tied
  ON draws (chosen_at DESC) WHERE choice = 'tie';

-- 현재 보관함. 한 사람당 1~10번 칸.
CREATE TABLE keeps (
  user_id INTEGER NOT NULL REFERENCES users(id),
  slot    INTEGER NOT NULL CHECK (slot BETWEEN 1 AND 10),
  draw_id TEXT NOT NULL UNIQUE REFERENCES draws(id),
  kept_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, slot)
) STRICT, WITHOUT ROWID;
