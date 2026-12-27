import type { Messages } from "./index.ts";

/** 새해에는 꺼 두고 1월에 다듬는다. 빠진 글자가 있으면 타입 검사에서 실패한다. */
export const en: Messages = {
  categories: {
    general: "General",
    love: "Love",
    work: "Work",
    money: "Money",
    health: "Health",
    study: "Study",
  },
  grades: {
    daikichi: "Great Luck",
    kichi: "Good Luck",
    chukichi: "Fair Luck",
    shokichi: "Small Luck",
    suekichi: "Late Luck",
    kyo: "Bad Luck",
    daikyo: "Worst Luck",
  },
  number: (n) => `No. ${n}`,
  mascot: {
    greeting: "Welcome. What would you like to ask about today?",
    allDrawn: "You have drawn every fortune for today. See you tomorrow.",
  },
  main: {
    chooseCategory: "Fortune type",
    draw: (category) => `Draw a ${category} fortune`,
    hint: "Tap the fortune box",
    tomorrow: "Tomorrow",
    drawnHint: "You already drew this one today",
    allDrawnHint: "You can draw again at midnight KST",
    retry: "Try again",
  },
  drawing: {
    shaking: "Shaking the fortune box",
    skip: "Tap anywhere to skip",
  },
  result: {
    notice: "Once closed, this fortune cannot be opened again",
    close: "Close",
  },
  errors: {
    offline: "The shrine is closed for a moment",
    reload: "Reload",
    busy: "Please try again in a moment",
    alreadyDrawn: "You already drew this one today",
    cookies: "Allow cookies to draw a fortune",
  },
  loading: "Loading",
};
