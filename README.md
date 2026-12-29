# Fortune Chime

오미쿠지를 모티브로 한 운세 뽑기 웹 서비스. 기획과 설계는 [docs](docs/), 진행 상황은 [로드맵](docs/로드맵.md)에 있다.

## 내 PC에서 실행하기

[Node.js 24](https://nodejs.org/) 이상이 필요하다.

```sh
npm install
npm run dev
```

브라우저에서 http://localhost:5173 을 연다. 끝낼 때는 터미널에서 `Ctrl+C`를 누른다.

- 기록은 `data/` 폴더에 남는다. 서버를 끄고 이 폴더를 지우면 오늘 뽑은 운세도 처음부터 다시 뽑을 수 있다.
- 운세 문구는 `content/fortunes/`의 콘셉트별 폴더, 행운 아이템은 `content/lucky-items.json`에 있다. 고친 뒤에는 서버를 다시 켜야 반영된다.

## 검사

```sh
npm test            # 자동 테스트
npm run typecheck   # 타입 검사
npm run build       # 배포용 화면 만들기
```
