/** 꽃, 차, 행운 아이템 그림의 주소. 한 장씩 따로 받도록 화면 코드에 끼워 넣지 않는다. */
const images = import.meta.glob<string>(
  ["./assets/flowers/*.svg", "./assets/teas/*.svg", "./assets/lucky/*.svg"],
  { eager: true, query: "?url&no-inline", import: "default" },
);

/** 이름은 서버가 "flowers/rose"처럼 폴더를 붙여 보낸다. */
export function fortunePicture(name: string | undefined): string | undefined {
  return name && images[`./assets/${name}.svg`];
}
