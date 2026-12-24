// The reason auth state lives only in memory here is because the JWT now travels in an HttpOnly cookie that JavaScript cannot read, so the client only tracks whether a session probably exists.
let sessionFlag = false;

export const hasSession = () => sessionFlag;

export const markSession = () => {
  sessionFlag = true;
};

export const clearSession = () => {
  sessionFlag = false;
};
