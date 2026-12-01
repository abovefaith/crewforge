import { InjectionToken } from '@angular/core';
import { environment } from '../../../environments/environment';

/** Base URL of the REST API, e.g. `http://localhost:3000`. Override in tests via providers. */
export const API_URL = new InjectionToken<string>('API_URL', {
  factory: () => environment.apiUrl,
});
