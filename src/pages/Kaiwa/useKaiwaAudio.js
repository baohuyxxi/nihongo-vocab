import { useCallback, useEffect, useRef, useState } from "react";
import { createKaiwaPlayback, idlePlayback } from "./kaiwaPlayback";

export default function useKaiwaAudio() {
  const player = useRef(null);
  const [state, setState] = useState(idlePlayback);
  const [speed, setSpeed] = useState(1);
  const play = useCallback((items, loop) => player.current?.play(items, loop), []);
  const stop = useCallback(() => player.current?.stop(), []);

  useEffect(() => {
    const playback = createKaiwaPlayback(setState);
    player.current = playback;
    return () => {
      playback.stop(false);
      player.current = null;
    };
  }, []);

  return {
    ...state,
    speed,
    play,
    stop,
    pause: () => player.current?.togglePause(),
    setSpeed(value) {
      setSpeed(value);
      player.current?.setRate(value);
    },
  };
}
