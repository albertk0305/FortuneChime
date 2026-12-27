export const ko = {
  categories: {
    general: "종합",
    love: "연애",
    work: "일",
    money: "재물",
    health: "건강",
    study: "학업",
  },
  grades: {
    daikichi: "대길",
    kichi: "길",
    chukichi: "중길",
    shokichi: "소길",
    suekichi: "말길",
    kyo: "흉",
    daikyo: "대흉",
  },
  number: (n: number) => `${n}번`,
  mascot: {
    greeting: "어서 오세요. 오늘은 어떤 운세가 궁금하세요?",
    allDrawn: "오늘 운세는 모두 뽑으셨네요. 내일 또 만나요.",
  },
  main: {
    chooseCategory: "운세 종류",
    draw: (category: string) => `${category} 운세 뽑기`,
    hint: "운세통을 눌러 주세요",
    tomorrow: "내일 다시",
    drawnHint: "이 운세는 오늘 이미 뽑았어요",
    allDrawnHint: "한국 시간 자정에 다시 뽑을 수 있어요",
    retry: "다시 시도",
  },
  drawing: {
    shaking: "운세통을 흔드는 중",
    skip: "화면을 누르면 건너뛰어요",
  },
  result: {
    notice: "닫으면 이 운세를 다시 볼 수 없어요",
    close: "닫기",
  },
  errors: {
    offline: "신사가 잠시 문을 닫았어요",
    reload: "새로 고침",
    busy: "잠시 후 다시 시도해 주세요",
    alreadyDrawn: "오늘은 이미 뽑았어요",
    cookies: "쿠키를 허용하면 운세를 뽑을 수 있어요",
  },
  loading: "불러오는 중",
};
