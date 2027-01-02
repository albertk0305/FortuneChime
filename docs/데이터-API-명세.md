# Fortune Chime 데이터·API 명세

2026년 12월 26일 · MVP 기준

[기술 설계서](기술-설계서.md)의 결정을 바탕으로 한다. 확정된 기획 규칙 외의 테이블, 주소, 필드 이름은 제안이다.

## 1. 규칙과 막는 곳

| 규칙 | 막는 방법 |
|---|---|
| 종류별 하루 1회, 한국 시간 자정 초기화 | DB: 사용자 + 종류 + 날짜 중복 금지 |
| 묶기, 보관, 닫기 중 하나 | 서버: 선택이 비어 있을 때만 저장 |
| 선택 없이 나가면 닫기 | 결과를 다시 주는 API가 없음 |
| 보관 10칸 | DB: 칸 번호 1~10, 같은 칸 중복 금지 |
| 가득 차면 골라서 교체 | 서버: 고른 운세의 칸에 새 운세 저장 |
| 새해 첫 운세는 종류별 1회 | DB: 사용자 + 종류 + 연도 중복 금지 |
| 번호별 확률 동일 | 서버: 1~20 중 하나를 같은 확률로 선택 |
| 묶인 운세는 익명 | API: 사용자 정보를 보내지 않음 |

## 2. 공통 값

**종류**

| 값 | `general` | `love` | `work` | `money` | `health` | `study` |
|---|---|---|---|---|---|---|
| 한국어 | 종합 | 연애 | 일 | 재물 | 건강 | 학업 |
| 영어 | General | Love | Work | Money | Health | Study |

**등급** (종류마다 번호 20개)

| 값 | `daikichi` | `kichi` | `chukichi` | `shokichi` | `suekichi` | `kyo` | `daikyo` |
|---|---|---|---|---|---|---|---|
| 한국어 | 대길 | 길 | 중길 | 소길 | 말길 | 흉 | 대흉 |
| 영어 | Great Luck | Good Luck | Fair Luck | Small Luck | Late Luck | Bad Luck | Worst Luck |
| 번호 수 | 3 | 5 | 3 | 3 | 2 | 3 | 1 |

영어 등급은 묶인 운세지처럼 좁은 곳에서 첫 단어(Great, Bad)만 쓴다. 종류와 등급의 이름은 화면이 언어에 맞춰 표시하고, API는 위의 값만 보낸다.

**언어:** `ko`, `en`. 켜 둔 언어는 서버 설정 `LANGUAGES`로 정한다.

**시간:** DB에는 UTC 밀리초 정수로 저장한다. 날짜(`draw_date`)만 한국 시간 `YYYY-MM-DD`로 저장한다.

## 3. 운세 문구 파일

`content/fortunes/{콘셉트}/{종류}.json`에 20개씩 둔다. 콘셉트는 `proverb`(속담과 격언), `flower`(꽃말), `tea`(차)다. 아래 문구는 형식을 보여주는 예시다.

```json
[
  {
    "number": 1,
    "grade": "daikichi",
    "text": {
      "ko": {
        "summary": "사랑은 모든 것을 이긴다",
        "source": "베르길리우스, 『목가』",
        "detail": "망설임도 거리도 마음 앞에서는 작아진다는 말입니다. 미뤄둔 고백이 있다면 오늘이 좋은 때입니다. 솔직하게 전한 한마디가 두 사람 사이를 활짝 열어줍니다."
      },
      "en": {
        "summary": "Love conquers all",
        "source": "Virgil, Eclogues",
        "detail": "Doubt and distance shrink before a sincere heart. If you have been putting off a confession, today is a good day. A few honest words will bring you closer."
      }
    }
  }
]
```

꽃말 콘셉트는 `summary`에 꽃 이름, `meaning`에 꽃말, `image`에 꽃 그림의 이름을 적고 `source`는 쓰지 않는다. 그림은 `src/web/assets/flowers/{image}.svg`다. 차 콘셉트도 같은 형식으로 `summary`에 차 이름, `meaning`에 한 줄 문구를 적고, 그림은 `src/web/assets/teas/{image}.svg`다.

```json
{ "summary": "은방울꽃", "meaning": "다시 찾은 행복", "image": "lily-of-the-valley", "detail": "두세 문장의 풀이" }
```

- **같은 종류와 번호는 모든 콘셉트에서 등급이 같다.** 어떤 콘셉트로 뽑아도 확률이 같고, 도감에서 한 칸으로 세기 위해서다. 다르면 서버가 켜지지 않는다.
- 두 언어를 한곳에 두어 나란히 검토한다. 영어를 켜려면 모든 콘셉트에 `en`이 있어야 한다.
- 꽃말은 "소녀의 순정"처럼 명사로 끝나는 짧은 말로 쓴다.
- `summary`는 속담이나 격언 같은 짧은 문구 한 줄이다. 가장 좁은 화면(360px)에서 한 줄에 17자쯤 들어가고, 길면 두세 줄로 나뉜다.
- `detail`은 문구의 풀이다. 두세 문장, 120자 안쪽으로 쓴다. 문구가 두 줄이 되면 110자 안쪽으로 줄인다. 이보다 길면 작은 휴대폰(360×640)에서 스크롤이 생긴다.
- `source`는 문구의 출처이며 없어도 된다. 있으면 문구 아래에 작게 보여준다.
- 옛 격언은 저작권이 끝난 것만 쓰고, 외국어 원문은 직접 옮긴다.
- 서버가 켜질 때 번호 1~20이 모두 있는지, 등급별 개수가 맞는지, 켜 둔 언어의 문구가 모두 있는지 검사한다. 하나라도 틀리면 실행하지 않는다.
- **공개한 뒤에는 번호의 등급을 바꾸지 않는다.** DB에는 종류와 번호만 저장하므로 등급을 바꾸면 과거 기록도 달라진다. 오타 같은 문구 수정은 괜찮고, 이미 보관한 운세에도 반영된다.

## 4. 테이블

```mermaid
erDiagram
  users ||--o{ browsers : "브라우저 연결"
  users ||--o{ draws : "뽑기"
  users ||--o{ keeps : "보관함"
  draws ||--o| keeps : "보관된 운세"
```

`migrations/001_init.sql`

```sql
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
```

`migrations/002_draws_date.sql`

```sql
CREATE INDEX draws_date ON draws (draw_date, category);
```

`migrations/003_draws_concept.sql`

```sql
ALTER TABLE draws ADD COLUMN concept TEXT NOT NULL DEFAULT 'proverb'
  CHECK (concept IN ('proverb','flower'));
```

`migrations/004_draws_tea.sql`은 `concept`에 `tea`를 더한다. 이미 뽑은 운세의 콘셉트는 그대로 옮긴다.

`migrations/005_logins.sql`은 로그인 테이블 `logins`와 `users.last_seen_at`을 더한다. `logins`에는 로그인 서비스 이름, 회원번호, 사용자, 행운 아이템의 씨앗, 만든 때를 저장한다.

- 연결할 때마다 `PRAGMA journal_mode = WAL`과 `PRAGMA foreign_keys = ON`을 실행한다.
- 적용한 마이그레이션 번호는 `PRAGMA user_version`에 저장한다.
- 보관함에서 뺀 운세는 `keeps`에서만 지운다. `draws`에는 남아 통계와 도감에 집계된다.
- 시험 데이터 2만 건을 넣었을 때 인덱스를 포함해 한 건에 약 270바이트였다. 100만 건이면 약 270MB다.
- 선택 없이 나간 뽑기는 `choice`가 `NULL`이고, 통계에서는 닫기와 같게 센다.

### 주요 조회

묶인 운세 최신 20개:

```sql
SELECT id, category, number, concept FROM draws
WHERE choice = 'tie' ORDER BY chosen_at DESC LIMIT 20;
```

일주일간 묶인 수(`:since`는 현재 시각에서 7일을 뺀 값):

```sql
SELECT count(*) AS weekly_count FROM draws
WHERE choice = 'tie' AND chosen_at > :since;
```

목록은 기간과 상관없이 최신 20개다. 한 주 동안 묶인 것이 적으면 일주일간 묶인 수가 화면에 보이는 개수보다 작을 수 있다.

## 5. API 공통

- 운세가 들어간 응답의 `text`에는 뽑을 때 고른 콘셉트의 문구를 켜 둔 언어마다 담는다. 화면이 언어를 바꿀 때 다시 요청하지 않는다.
- 주소는 모두 `/api`로 시작하고 JSON을 주고받는다. 응답에는 `Cache-Control: no-store`를 붙인다.
- 사용자는 쿠키로 구분한다. 화면이 사용자 ID를 보내지 않는다.
- POST는 `Content-Type: application/json`과 올바른 `Origin`이 있어야 한다.

| 요청 | 하는 일 |
|---|---|
| `GET /api/state` | 쿠키 발급, 오늘 뽑은 종류 확인 |
| `POST /api/draws` | 운세 뽑기 |
| `POST /api/draws/{id}/choice` | 묶기, 보관, 닫기 |
| `GET /api/keeps` | 내 보관함 |
| `GET /api/collection` | 내 도감 |
| `GET /api/tied` | 묶인 운세와 일주일간 묶인 수 |
| `POST /api/auth/{provider}/start` | 로그인, 연결, 탈퇴 확인 시작. `provider`는 `kakao`나 `google` |
| `GET /api/auth/{provider}/callback` | 로그인 화면에서 돌아오는 주소 |
| `POST /api/auth/logout` | 이 브라우저만 로그아웃 |
| `GET /api/health` | 서버 상태 확인 |

**오류 형식**

```json
{ "error": { "code": "ALREADY_DRAWN", "message": "오늘은 이미 뽑았어요." } }
```

화면은 `code`로 상황을 구분하고 언어에 맞는 문구를 보여준다. `message`는 개발할 때 확인하는 용도다. 안내 문구는 [화면 흐름](화면-흐름.md)을 따른다.

| 상태 | `code` | 뜻 | 화면 처리 |
|---|---|---|---|
| 400 | `INVALID_REQUEST` | 요청 형식이 틀림 | 일반 오류 안내 |
| 401 | `NO_TOKEN` | 쿠키가 없음 | `state`를 한 번 다시 부르고, 또 실패하면 쿠키 허용 안내 |
| 403 | `BAD_ORIGIN` | 다른 사이트에서 보냄 | 일반 오류 안내 |
| 404 | `DRAW_NOT_FOUND` | 없는 운세이거나 내 것이 아님 | 메인으로 |
| 404 | `NOT_FOUND` | 없는 API 주소 | 일반 오류 안내 |
| 409 | `ALREADY_DRAWN` | 오늘 이미 뽑은 종류 | `state`를 다시 받아 "오늘 뽑음" 표시 |
| 409 | `ALREADY_CHOSEN` | 이미 다른 선택을 함 | "이미 선택한 운세예요" 안내 후 메인으로 |
| 409 | `KEEP_FULL` | 보관함이 가득 참 | 뺄 운세를 고르는 화면 |
| 409 | `KEEP_CHANGED` | 빼려던 운세가 보관함에 없음 | 보관함을 다시 받아 고르게 함 |
| 429 | `RATE_LIMITED` | 요청이 너무 많음 | "잠시 후 다시" |
| 500 | `INTERNAL` | 서버 오류 | "잠시 후 다시" |
| 503 | `BUSY` | 서버가 붐빔 | "잠시 후 다시" |

## 6. API 상세

### `GET /api/state`

쿠키가 없으면 새로 발급하고, 있으면 유효기간을 연장한다.

```json
{
  "today": "2027-01-01",
  "nextResetAt": 1798815600000,
  "drawnToday": ["general", "love"],
  "languages": ["ko", "en"],
  "luckyItem": { "ko": "우산", "en": "Umbrella", "image": "lucky/umbrella" },
  "stats": { "today": 128, "lastWeekTopCategory": "love" },
  "login": { "providers": ["kakao", "google"], "linked": ["kakao"] },
  "kakaoJavascriptKey": "…"
}
```

`stats`는 모두가 뽑은 기록의 통계다. 지난주에 뽑힌 운세가 없으면 `lastWeekTopCategory`가 없다.

`login.providers`는 켜 둔 로그인 방법이고, 비어 있으면 로그인을 보여주지 않는다. `login.linked`는 이 계정에 연결한 방법이고, 비회원이면 비어 있다.

`kakaoJavascriptKey`는 카카오톡 공유에 쓰는 공개용 키다. 카카오톡 공유를 껐으면 없다.

`luckyItem`은 오늘의 행운 아이템이다. 뽑기 전에도 주고, 같은 브라우저에서는 로그인 상태가 바뀌어도 자정까지 같다. `image`는 그림의 이름이다.

`languages`는 켜 둔 언어다. 하나뿐이면 언어 버튼을 숨긴다. `nextResetAt`은 다음 한국 시간 자정이다. 그 시각이 지나거나 화면으로 돌아왔을 때 다시 부른다.

### `POST /api/draws`

```json
{ "category": "love", "requestId": "0b9f6a1e-6d0c-4a53-9f0e-2f1b7c1f4a10", "concept": "proverb" }
```

`requestId`는 화면이 뽑을 때마다 새로 만드는 UUID다. 재시도할 때만 같은 값을 다시 쓴다. `concept`는 뽑을 때 고른 문구 콘셉트이고, 보내지 않으면 `proverb`다.

새로 뽑으면 `201`, 같은 `requestId`의 재시도면 `200`이고 내용은 같다.

```json
{
  "draw": {
    "id": "5f0c2f0e-93d1-4c0e-8f57-0a4b8d3e6c21",
    "category": "love",
    "number": 7,
    "grade": "kichi",
    "text": {
      "ko": { "summary": "짧은 문구 한 줄", "source": "출처(있을 때만)", "detail": "두세 문장의 풀이" },
      "en": { "summary": "One-line summary", "detail": "Two or three sentences" }
    },
    "drawDate": "2027-01-01",
    "newYear": true
  }
}
```

**처리 순서** (트랜잭션 하나)

1. 쿠키가 없으면 `NO_TOKEN`. 처음 보는 토큰이면 `users`와 `browsers`에 추가한다.
2. 같은 `requestId`의 기록이 있으면 날짜와 관계없이 그 결과를 돌려준다. 자정 직전에 뽑고 자정 뒤에 재시도해도 같은 결과가 나온다.
3. 오늘 같은 종류의 기록이 있으면 `ALREADY_DRAWN`.
4. 번호를 정하고, 새해 첫 운세인지 확인해 저장한다.

### `POST /api/draws/{id}/choice`

```json
{ "choice": "keep", "replaceDrawId": "c1b6..." }
```

- `choice`는 `tie`, `keep`, `close` 중 하나다.
- `replaceDrawId`는 보관함이 가득 찼을 때만 보내는, 뺄 운세의 ID다. 빈칸이 있으면 무시한다.

```json
{ "choice": "keep", "slot": 3 }
```

`slot`은 보관했을 때만 있다.

**처리 순서** (트랜잭션 하나)

1. 내 운세가 아니면 `DRAW_NOT_FOUND`.
2. 이미 같은 선택을 했으면 성공으로 답하고, 보관이면 현재 칸 번호도 준다. 응답이 끊겨 다시 눌러도 안전하다. 다른 선택을 했으면 `ALREADY_CHOSEN`.
3. 보관이면 칸을 정한다.
   - 빈칸이 있으면 번호가 가장 작은 칸에 넣는다.
   - 가득 찼고 `replaceDrawId`가 없으면 `KEEP_FULL`.
   - `replaceDrawId`가 보관함에 없으면 `KEEP_CHANGED`.
   - 있으면 그 운세를 빼고 같은 칸에 새 운세를 넣는다.
4. 선택을 저장한다.

3번에서 오류가 나면 선택은 비어 있는 상태로 남는다. 사용자는 취소하고 묶기나 닫기를 고를 수 있다. 칸 번호 대신 운세 ID를 받는 이유는, 다른 탭에서 보관함이 바뀌었을 때 엉뚱한 운세를 지우지 않기 위해서다.

### `GET /api/keeps`

```json
{
  "max": 10,
  "items": [
    {
      "slot": 1,
      "draw": {
        "id": "5f0c2f0e-93d1-4c0e-8f57-0a4b8d3e6c21",
        "category": "love",
        "number": 7,
        "grade": "kichi",
        "text": {
          "ko": { "summary": "짧은 문구 한 줄", "source": "출처(있을 때만)", "detail": "두세 문장의 풀이" },
          "en": { "summary": "One-line summary", "detail": "Two or three sentences" }
        },
        "drawDate": "2027-01-01",
        "newYear": true
      }
    }
  ]
}
```

칸 번호 순서로 준다. 아직 뽑은 적이 없는 사용자에게는 빈 목록을 준다.

### `GET /api/collection`

```json
{
  "items": [
    {
      "category": "love",
      "number": 7,
      "grade": "kichi",
      "summary": {
        "proverb": { "ko": "짧은 문구 한 줄", "en": "One-line summary" },
        "flower": { "ko": "꽃 이름, 꽃말", "en": "Flower, its meaning" },
        "tea": { "ko": "차 이름, 한 줄 문구", "en": "Tea, a short line" }
      },
      "counts": { "2027-01": 3, "2027-02": 1 }
    }
  ]
}
```

- 한 번이라도 뽑은 운세만 준다. `counts`는 한국 시간 달마다 뽑은 횟수다.
- `summary`에는 뽑은 적이 있는 콘셉트만 들어 있다.
- 묶기, 보관, 닫기 중 무엇을 골랐는지와 관계없이 센다.
- 풀이는 주지 않는다. 풀이까지 다시 보려면 보관해야 한다.

### `GET /api/tied`

```json
{
  "items": [
    {
      "id": "a7d9e3b2-1c4f-4e8a-b6d5-3f2e1a0c9b87",
      "category": "work",
      "grade": "kyo",
      "text": {
        "ko": { "summary": "짧은 문구 한 줄", "source": "출처(있을 때만)", "detail": "두세 문장의 풀이" },
        "en": { "summary": "One-line summary", "detail": "Two or three sentences" }
      }
    }
  ],
  "weeklyCount": 128
}
```

- 최신순으로 최대 20개다. 문구도 함께 보내 눌렀을 때 바로 보여준다.
- 누가 언제 묶었는지는 보내지 않는다. 새해 첫 운세 표시도 넣지 않는다.
- `id`를 알아도 남의 운세는 바꿀 수 없다.

### `POST /api/auth/{provider}/start`

```json
{ "action": "login", "over14": true }
```

`action`은 `login`, `link`(로그인한 계정에 연결), `withdraw`(탈퇴) 중 하나다. `login`에는 `over14: true`가 꼭 있어야 한다. 10분짜리 확인용 쿠키를 주고, 이동할 로그인 화면 주소를 `{ "url": "…" }`로 돌려준다. 로그인이 꺼져 있으면 `NOT_FOUND`다.

### `GET /api/auth/{provider}/callback`

로그인 서비스가 준 `state`가 확인용 쿠키와 같은지 보고, 회원번호를 확인한 뒤 `/?login=결과`로 보낸다.

| 결과 | 뜻 |
|---|---|
| `done` | 로그인함 |
| `linked` | 로그인한 계정에 연결함 |
| `taken` | 이미 다른 기록이 있거나, 비회원 상태라 연결하지 못함 |
| `unfinished` | 탈퇴를 도중에 그만두었거나 실패함. 기록은 남아 있음 |
| `withdrawn` | 연결을 끊고 기록을 모두 지움 |
| `canceled` | 로그인 화면에서 취소함 |
| `expired` | 10분이 지났거나 시작한 브라우저가 아님 |
| `mismatch` | 탈퇴할 때 다른 계정으로 확인함 |
| `failed` | 로그인 서비스와 통신하지 못함 |

카카오와 구글을 모두 연결한 계정이 탈퇴하면, 하나를 끊은 뒤 다른 쪽 로그인 화면으로 이어서 보낸다.

### `POST /api/auth/logout`

본문은 `{}`다. 이 브라우저만 계정에서 떼고 새 쿠키를 준다. 비회원이면 아무것도 하지 않는다.

### `GET /api/health`

DB를 읽을 수 있으면 `200`과 `{ "ok": true }`, 아니면 `503`을 준다.

## 7. MVP에 넣지 않은 것

- 보관함에서 빼기만 하는 기능. 지금 기획에는 가득 찼을 때의 교체만 있다.
- 공유 API. 공유는 화면에서만 처리해 API가 없다.
