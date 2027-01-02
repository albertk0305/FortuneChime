/**
 * 카카오톡, 인스타그램 같은 앱 안의 브라우저인지 본다.
 * 이런 곳에서는 화면에서 만든 파일을 내려받을 수 없어 저장 버튼 대신 길게 누르라고 안내한다.
 */
export function isInAppBrowser(userAgent: string): boolean {
  return /KAKAOTALK|NAVER\(inapp|Instagram|FBAN|FBAV|\bLine\/|; wv\)/i.test(userAgent);
}

export function isKakaoTalk(userAgent: string): boolean {
  return /KAKAOTALK/i.test(userAgent);
}
