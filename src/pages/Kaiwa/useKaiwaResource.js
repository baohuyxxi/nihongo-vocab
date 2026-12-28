import { useState, useEffect } from "react";
import { kaiwaError } from "../../services/kaiwaApi";
import { peek, refresh, invalidate } from "../../services/kaiwaCache";

export default function useKaiwaResource(key, load) {
  const [entry, setEntry] = useState(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!key) return;
    let live = true;
    refresh(key, load).then(
      (value) => {
        if (live) setEntry({ key, version, value });
      },
      (error) => {
        if (live) setEntry({ key, version, error: kaiwaError(error) });
      },
    );
    return () => {
      live = false;
    };
  }, [key, load, version]);
  const current = entry?.key === key && entry.version === version ? entry : null;
  const value = current?.value ?? peek(key);
  return {
    value,
    error: current?.error,
    loading: !!key && !current && value == null,
    retry: () => {
      invalidate(key);
      setVersion((n) => n + 1);
    },
  };
}
