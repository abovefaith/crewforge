/**
 * Production / live-demo build: no server needed. Requests to `apiUrl` are answered
 * by an in-browser backend that persists to localStorage (see demo-backend.ts).
 *
 * To deploy against the real API instead: set `apiUrl` to its URL, `useDemoBackend: false`
 * and `auth: true`.
 */
export const environment = {
  apiUrl: '/api',
  useDemoBackend: true,
  auth: false,
};
