import { useEffect, useState } from 'react';

const pad = (n: number) => String(n).padStart(2, '0');

// The reason this returns undefined for more than a day is because a clock with many hours is hard to read.
const textOf = (left: number) => {
  const seconds = Math.max(0, Math.floor(left / 1000));
  if (seconds >= 24 * 3600) return undefined;
  return [seconds / 3600, (seconds / 60) % 60, seconds % 60]
    .map((part) => pad(Math.floor(part)))
    .join(':');
};

export const useCountdown = (end: string | undefined, onEnd: () => void) => {
  const [now, setNow] = useState(() => Date.now());
  const left = end ? new Date(end).getTime() - now : 0;
  const isOver = !!end && left <= 0;
  useEffect(() => {
    if (!end || isOver) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [end, isOver]);
  useEffect(() => {
    if (isOver) onEnd();
    // The reason onEnd is not a dependency is because a new function on each render would call it again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOver]);
  return { text: textOf(left), isOver };
};
