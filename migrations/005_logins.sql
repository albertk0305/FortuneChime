-- 로그인 서비스가 주는 회원번호와 사용자를 잇는다. 이름, 이메일은 받지 않는다.
CREATE TABLE logins (
  provider    TEXT NOT NULL CHECK (provider IN ('kakao','google')),
  provider_id TEXT NOT NULL,
  user_id     INTEGER NOT NULL REFERENCES users(id),
  -- 행운 아이템을 고르는 씨앗. 처음 로그인한 브라우저의 것을 이어받아 어느 기기에서나 같은 아이템이 나온다.
  lucky_seed  BLOB NOT NULL CHECK (length(lucky_seed) = 32),
  created_at  INTEGER NOT NULL,
  PRIMARY KEY (provider, provider_id)
) STRICT, WITHOUT ROWID;

CREATE INDEX logins_user ON logins (user_id);
CREATE INDEX browsers_user ON browsers (user_id);

-- 마지막으로 이용한 때. 오래 오지 않은 비회원의 기록을 지울 때 쓴다.
-- 이전 기록에는 이용한 때가 없으므로 이 구조로 바꾼 때부터 센다.
ALTER TABLE users ADD COLUMN last_seen_at INTEGER NOT NULL DEFAULT 0;
UPDATE users SET last_seen_at = unixepoch() * 1000;
