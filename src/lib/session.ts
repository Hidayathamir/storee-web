// The reason auth state lives only in memory here is because the JWT now travels in an HttpOnly cookie that JavaScript cannot read, so the client only tracks whether a session probably exists.
let sessionFlag = false;
// The reason a persistent flag is used is because the HttpOnly cookie survives reload, so hasSession() must survive it too to skip the _current probe for guests.
const SESSION_KEY = 'storee-session';
try {
  sessionFlag = sessionStorage.getItem(SESSION_KEY) === '1';
} catch {
  sessionFlag = false;
}

export const hasSession = () => {
  if (sessionFlag) return true;
  try {
    return sessionStorage.getItem(SESSION_KEY) === '1';
  } catch {
    return false;
  }
};

export const markSession = () => {
  sessionFlag = true;
  try {
    sessionStorage.setItem(SESSION_KEY, '1');
  } catch {
    // The reason the error is ignored is because storage may be unavailable, and the in-memory flag still works for this tab.
  }
};

export const clearSession = () => {
  sessionFlag = false;
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // The reason the error is ignored is because storage may be unavailable, and the in-memory flag is already cleared.
  }
};
