/** 꽃 그림의 주소. 한 장씩 따로 받도록 화면 코드에 끼워 넣지 않는다. */
const images = import.meta.glob<string>("./assets/flowers/*.svg", {
  eager: true,
  query: "?url&no-inline",
  import: "default",
});

export function flowerImage(name: string | undefined): string | undefined {
  return name && images[`./assets/flowers/${name}.svg`];
}
