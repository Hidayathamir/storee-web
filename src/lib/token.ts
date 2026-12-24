const TOKEN_KEY = 'storee_token';

let memoryValue: string | null = null;

const ls = (): Storage | null => {
  try {
    if (typeof window === 'undefined') return null;
    const s = window.localStorage as Storage | undefined;
    return s && typeof s.getItem === 'function' ? s : null;
  } catch {
    return null;
  }
};

export const getToken = (): string | null => {
  const s = ls();
  if (s) {
    try {
      return s.getItem(TOKEN_KEY);
    } catch {
      return memoryValue;
    }
  }
  return memoryValue;
};

export const setToken = (token: string) => {
  memoryValue = token;
  const s = ls();
  if (s) {
    try {
      s.setItem(TOKEN_KEY, token);
    } catch {
      // The reason this catch is empty is because the memory fallback is already set.
    }
  }
};

export const clearToken = () => {
  memoryValue = null;
  const s = ls();
  if (s) {
    try {
      s.removeItem(TOKEN_KEY);
    } catch {
      // The reason this catch is empty is because clearing storage is best-effort and memory is already cleared.
    }
  }
};
