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
  const [instantStick, setInstantStick] = useState(false);
  const showStick = draw !== undefined && shaken;

  useEffect(() => {
    if (shaken) return;
    const timer = setTimeout(() => setShaken(true), SHAKE_MS);
    return () => clearTimeout(timer);
  }, [shaken]);

  useEffect(() => () => stopTubeRattleSound(), []);

  useEffect(() => {
    if (!showStick) return;
    stopTubeRattleSound();
    onReveal?.();
    // onReveal은 그릴 때마다 새로 만들어지므로 showStick이 바뀔 때만 울린다.
  }, [showStick]);

  useEffect(() => {
    if (!showStick) return;
    const timer = setTimeout(() => onFinish(draw), STICK_MS);
    return () => clearTimeout(timer);
    // onFinish는 그릴 때마다 새로 만들어지므로 넣으면 시간이 다시 시작된다.
  }, [draw, showStick]);

  function handleClick() {
    if (!showStick) {
      // 첫 번째 클릭에서는 흔들기만 건너뛰고 막대와 번호가 보이는 상태로 멈춘다.
      setInstantStick(true);
      setShaken(true);
      return;
    }
    // 막대와 번호가 보이는 상태에서 한 번 더 누르면 운세 결과 화면으로 넘어간다.
    onFinish(draw);
  }

  return (
    <button type="button" className="screen drawing" autoFocus onClick={handleClick}>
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
            <span className={instantStick ? "stick instant" : "stick"}>
              <Stick number={draw.number} />
            </span>
          </span>
        )}
      </span>
      <span className="skip">{showStick ? t.drawing.open : t.drawing.skip}</span>
    </button>
  );
}
