export const enableMocking = async () => {
  // Real API is used by default (VITE_APP_ENABLE_API_MOCKING=false).
  // MSW browser worker was removed with the demo domain; tests use the node server.
  return undefined;
};
