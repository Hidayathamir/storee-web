const pad = (n: number) => String(n).padStart(2, '0');

// The reason this does not use toISOString is because a datetime-local field shows the time of the user, not UTC.
export const toLocalInput = (value: string | Date) => {
  const d = new Date(value);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const inDays = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
};
