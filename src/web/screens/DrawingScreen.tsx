import { useEffect, useState } from "react";
import type { Draw } from "../../shared/api.ts";
import { Stick, Tube } from "../Art.tsx";
import { useMessages } from "../i18n/index.ts";
import { stopTubeRattleSound } from "../sound.ts";

const SHAKE_MS = 1200;
const STICK_MS = 1300;

interface Props {
  /** 서버가 답하기 전에는 비어 있다. */
  draw: Draw | undefined;
  onReveal?: () => void;
  onFinish: (draw: Draw) => void;
}

export function DrawingScreen({ draw, onReveal, onFinish }: Props) {
  const t = useMessages();
  const [shaken, setShaken] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [skipped, setSkipped] = useState(false);
  const showStick = draw !== undefined && shaken;

  useEffect(() => {
    const timer = setTimeout(() => setShaken(true), SHAKE_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => () => stopTubeRattleSound(), []);

  useEffect(() => {
    if (!showStick || skipped) return;
    onReveal?.();
    // onReveal은 그릴 때마다 새로 만들어지므로 showStick이 바뀔 때만 울린다.
  }, [showStick, skipped]);

  useEffect(() => {
    if (!draw) return;
    if (skipped) {
      onFinish(draw);
      return;
    }
    if (!showStick) return;
    const timer = setTimeout(() => onFinish(draw), STICK_MS);
    return () => clearTimeout(timer);
    // onFinish는 그릴 때마다 새로 만들어지므로 넣으면 시간이 다시 시작된다.
  }, [draw, skipped, showStick]);

  return (
    <button type="button" className="screen drawing" autoFocus onClick={() => setSkipped(true)}>
      <span className="visually-hidden" role="status">
        {showStick ? t.number(draw.number) : t.drawing.shaking}
      </span>
      <span className="stage" aria-hidden="true">
        <span className={showStick ? "stage-glow reveal" : "stage-glow"} />
        {!showStick && (
          <span className="chime-ripples">
            <span />
            <span />
          </span>
        )}
        <span className={showStick ? "shaker" : "shaker shaking"}>
          <Tube />
        </span>
        {showStick && (
          <span className="stick-slot">
            <span className="stick">
              <Stick number={draw.number} />
            </span>
          </span>
        )}
      </span>
      <span className="skip">{t.drawing.skip}</span>
    </button>
  );
}
