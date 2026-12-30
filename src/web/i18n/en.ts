import type { Messages } from "./index.ts";

const KST_OFFSET_MINUTES = -540;

/** 한국 밖에서는 자정이 몇 시인지 알기 어려우므로 그 기기의 시각도 함께 적는다. */
function localTime(at: number): string {
  const date = new Date(at);
  if (date.getTimezoneOffset() === KST_OFFSET_MINUTES) return "";
  const time = date.toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" });
  return ` (${time} your time)`;
}

/** 빠진 글자가 있으면 타입 검사에서 실패한다. */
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
  gradesShort: {
    daikichi: "Great",
    kichi: "Good",
    chukichi: "Fair",
    shokichi: "Small",
    suekichi: "Late",
    kyo: "Bad",
    daikyo: "Worst",
  },
  number: (n) => `No. ${n}`,
  newYear: "First fortune of the year",
  luckyItem: {
    label: "Today's lucky item",
  },
  mascot: {
    greetings: [
      "Welcome! Which fortune would you like to draw today?",
      "Good to see you! Pick a fortune type to begin.",
      "There you are! What are you curious about today?",
    ],
    ready: [
      (category: string) => `${category} fortune! I wonder what will come out?`,
      (category: string) => `How exciting! Give the ${category} box a shake.`,
      (category: string) => `What story awaits in your ${category} fortune? Let's see!`,
    ],
    comments: {
      good: ["Wow, what a lovely fortune! Why not keep it?", "Congratulations! Something nice is on its way."],
      normal: ["A calm and gentle fortune.", "Take it slow and it will work out."],
      bad: ["It's all right. You can tie it here and leave it behind.", "Don't worry. Tie the bad luck here and walk on."],
    },
    allDrawn: "You've drawn every fortune for today. See you tomorrow!",
  },
  main: {
    chooseCategory: "Fortune type",
    cookies: "We use a cookie to remember your fortunes",
    draw: (category) => `Draw a ${category} fortune`,
    drawnCount: (n) => `Drawn today: ${n.toLocaleString("en")}`,
    lastWeekTop: (category) => `Last week's favorite: ${category}`,
    hint: "Tap the fortune box",
    changeCategory: "Choose another",
    selectedCategory: (category: string) => `${category} fortune`,
    tomorrow: "Tomorrow",
    drawnHint: "You already drew this one today",
    allDrawnHint: (nextResetAt) => `You can draw again at midnight KST${localTime(nextResetAt)}`,
  },
  drawing: {
    shaking: "Shaking the fortune box",
    skip: "Tap anywhere to skip",
  },
  intro: {
    label: "Ringing the shrine bell to enter",
    skip: "Tap anywhere to skip",
  },
  result: {
    notice: "If you leave without choosing, this fortune will be gone",
    tie: "Tie",
    keep: "Keep",
    close: "Close",
  },
  share: {
    open: "Share",
    title: "Share this fortune",
    making: "Making your card",
    notice: "Sharing does not tie or keep the fortune",
    holdToSave: "Press and hold the picture to save it",
    send: "Share",
    copyImage: "Copy image",
    imageCopied: "Copied. Paste it into your chat",
    copyFailed: "Could not copy. Please save the picture and post it",
    save: "Save image",
    copyLink: "Copy link",
    copied: "Link copied",
    failed: "Could not share. Please save the picture and post it",
    makeFailed: "Could not make the card. Please take a screenshot",
  },
  replace: {
    title: "Choose a fortune to remove",
    full: "All 10 slots are full",
    warning: "A removed fortune cannot be brought back",
    confirm: "Remove this and keep the new one",
    cancel: "Back to the result",
  },
  tied: {
    title: "Tying place",
    weeklyCount: (n) => `Tied in the past week: ${n.toLocaleString("en")}`,
    empty: "No fortunes are tied here yet",
    mine: "The fortune you just tied",
  },
  keeps: {
    title: "Kept fortunes",
    notice: "Only this browser can see these. Clearing cookies removes them",
    empty: "You have not kept any fortunes yet",
    emptySlot: (slot) => `Slot ${slot}, empty`,
  },
  collection: {
    title: "Collection",
    progress: (found, total) => `Found ${found} / ${total}`,
    period: "Period",
    all: "All time",
    month: (year, month) => `${year}.${month}`,
    count: (n) => `x${n}`,
    notFound: (n) => `No. ${n}, not found yet`,
    choose: "Tap a square to see its line",
    empty: "You have not found any fortunes yet",
    notice: "Kept only in this browser. Clearing cookies removes it",
  },
  concepts: {
    proverb: { name: "Proverbs", description: "An old saying and its meaning" },
    flower: { name: "Flowers", description: "A flower, its meaning and a message" },
    tea: { name: "Teas", description: "A tea, a short line and a message" },
  },
  options: {
    title: "Options",
    concept: "Fortune style",
    notice: "Applies to your next draw. Fortunes you already drew stay the same",
  },
  account: {
    title: "Account",
    providers: { kakao: "Kakao", google: "Google" },
    benefit: "Log in to keep your fortunes on any device, even after cookies are cleared",
    over14: "I am 14 or older",
    logIn: { kakao: "Login with Kakao", google: "Sign in with Google" },
    link: { kakao: "Connect Kakao too", google: "Connect Google too" },
    googleInApp:
      "Google blocks login inside other apps. Please open fortunechime.com in Chrome or Safari",
    openOutside: "Open in another browser",
    onlyNumber: "We store only an account number, never your name or email",
    loggedIn: (provider) => `Logged in with ${provider}. Your fortunes follow you to any device`,
    logOut: "Log out",
    withdraw: "Delete account",
    withdrawWarning:
      "Every fortune you drew or kept will be deleted for good. You will log in once more to confirm it is you",
    withdrawConfirm: "Delete everything",
    withdrawCancel: "Go back",
    keepSafe: "Log in to keep these safe",
    saved: "Saved to your account",
    results: {
      done: "You are logged in",
      linked: "Connected. Either login now opens the same fortunes",
      taken: "That account already has its own fortunes and cannot be connected",
      unfinished: "Your account was not deleted. Your fortunes are still here",
      withdrawn: "Your account and fortunes were deleted",
      canceled: "Login canceled",
      expired: "Login could not continue. Please try again from this screen",
      failed: "Could not log in. Please try again in a moment",
      mismatch: "That is a different account from the one logged in here",
    },
  },
  privacy: "Privacy policy",
  privacyUrl: "/privacy-en.html",
  toMain: "Back to main",
  goDraw: "Draw a fortune",
  closeDialog: "Close",
  retry: "Try again",
  errors: {
    offline: "The shrine is closed for a moment",
    reload: "Reload",
    busy: "Please try again in a moment",
    alreadyChosen: "You already chose for this fortune",
    drawNotFound: "This fortune could not be found",
    keepChanged: "Your kept fortunes changed. Please choose again",
    alreadyDrawn: "You already drew this one today",
    cookies: "Allow cookies to draw a fortune",
  },
  loading: "Loading",
};
