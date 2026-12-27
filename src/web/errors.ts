import type { ApiErrorCode } from "./api.ts";
import type { Messages } from "./i18n/index.ts";

export function errorText(code: ApiErrorCode, t: Messages): string {
  switch (code) {
    case "NETWORK":
      return t.errors.offline;
    case "NO_TOKEN":
      return t.errors.cookies;
    case "ALREADY_DRAWN":
      return t.errors.alreadyDrawn;
    case "ALREADY_CHOSEN":
      return t.errors.alreadyChosen;
    case "DRAW_NOT_FOUND":
      return t.errors.drawNotFound;
    case "KEEP_CHANGED":
      return t.errors.keepChanged;
    default:
      return t.errors.busy;
  }
}
