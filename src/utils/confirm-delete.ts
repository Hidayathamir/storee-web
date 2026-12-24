// The reason deletes go through this helper is because an accidental click on an irreversible delete must ask first.
export const confirmDelete = (action: () => void) => () => {
  if (window.confirm('Delete permanently? This cannot be undone.')) action();
};
