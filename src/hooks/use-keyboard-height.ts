import { useSyncExternalStore } from 'react';

const subscribe = (onChange: () => void) => {
  const view = window.visualViewport;
  view?.addEventListener('resize', onChange);
  view?.addEventListener('scroll', onChange);
  return () => {
    view?.removeEventListener('resize', onChange);
    view?.removeEventListener('scroll', onChange);
  };
};

const getHeight = () => {
  const view = window.visualViewport;
  // The reason a zoomed page counts as no keyboard is because zoom makes the visible part smaller too.
  if (!view || view.scale > 1) return 0;
  return Math.max(
    0,
    Math.round(window.innerHeight - view.height - view.offsetTop),
  );
};

// The reason this is measured is because a phone keyboard covers what is fixed to the bottom of the page.
export const useKeyboardHeight = () =>
  useSyncExternalStore(subscribe, getHeight);
