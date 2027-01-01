// The reason a wrong text gives 0 is because no row has the id 0, and NaN would reach the API as text.
export const toId = (text?: string | null) =>
  /^[1-9]\d{0,14}$/.test(text ?? '') ? Number(text) : 0;
