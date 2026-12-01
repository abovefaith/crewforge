/**
 * Production / live-demo build: no server needed. Requests to `apiUrl` are answered
 * by an in-browser backend that persists to localStorage (see demo-backend.ts).
 */
export const environment = {
  apiUrl: '/api',
  useDemoBackend: true,
};
