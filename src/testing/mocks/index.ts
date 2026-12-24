export const enableMocking = async () => {
  // The reason this is a no-op is because the MSW browser worker was removed, the real API is the default, and tests use the node server.
  return undefined;
};
