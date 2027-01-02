/**
 * 카카오톡 공유. 카카오톡 안의 브라우저는 휴대폰의 공유 창을 열지 못해서 카카오 SDK로 보낸다.
 * SDK와 그림 전송은 버튼을 누른 뒤에만 시작한다.
 */
const SDK_URL = "https://t1.kakaocdn.net/kakao_js_sdk/2.8.4/kakao.min.js";
// 버전을 올리면 이 값도 바꿔야 한다. 내려받은 파일의 SHA-384다.
const SDK_INTEGRITY = "sha384-BGX7Wb16GmRFagri4bLJV2DgipVZaU2AI812GZtHtHzzDQJnfHasDXN5houxv45w";

interface KakaoLink {
  webUrl: string;
  mobileWebUrl: string;
}

interface FeedMessage {
  objectType: "feed";
  content: {
    title: string;
    description: string;
    imageUrl: string;
    imageWidth: number;
    imageHeight: number;
    link: KakaoLink;
  };
  buttons: { title: string; link: KakaoLink }[];
}

interface KakaoSdk {
  init(key: string): void;
  isInitialized(): boolean;
  Share: {
    uploadImage(options: { file: File[] }): Promise<{ infos: { original: { url: string } } }>;
    sendDefault(message: FeedMessage): void;
  };
}

declare global {
  interface Window {
    Kakao?: KakaoSdk;
  }
}

let loading: Promise<KakaoSdk> | undefined;

function loadSdk(): Promise<KakaoSdk> {
  loading ??= new Promise<KakaoSdk>((resolve, reject) => {
    const script = document.createElement("script");
    const fail = () => {
      // 다시 누르면 새로 받는다.
      script.remove();
      loading = undefined;
      reject(new Error("카카오 SDK를 불러오지 못했습니다."));
    };
    script.src = SDK_URL;
    script.integrity = SDK_INTEGRITY;
    script.crossOrigin = "anonymous";
    script.onload = () => (window.Kakao ? resolve(window.Kakao) : fail());
    script.onerror = fail;
    document.head.append(script);
  });
  return loading;
}

async function readySdk(key: string): Promise<KakaoSdk> {
  const kakao = await loadSdk();
  if (!kakao.isInitialized()) kakao.init(key);
  return kakao;
}

/** 그림을 카카오 서버에 올리고 주소를 돌려준다. 카카오는 최대 100일 동안 보관한다. */
export async function uploadToKakao(key: string, file: File): Promise<string> {
  const kakao = await readySdk(key);
  const { infos } = await kakao.Share.uploadImage({ file: [file] });
  return infos.original.url;
}

interface Message {
  title: string;
  description: string;
  imageUrl: string;
  width: number;
  height: number;
  button: string;
}

/** 받을 사람을 고르는 카카오톡 화면을 연다. */
export async function sendToKakao(key: string, message: Message): Promise<void> {
  const kakao = await readySdk(key);
  const link = { webUrl: location.origin, mobileWebUrl: location.origin };
  kakao.Share.sendDefault({
    objectType: "feed",
    content: {
      title: message.title,
      description: message.description,
      imageUrl: message.imageUrl,
      imageWidth: message.width,
      imageHeight: message.height,
      link,
    },
    buttons: [{ title: message.button, link }],
  });
}
