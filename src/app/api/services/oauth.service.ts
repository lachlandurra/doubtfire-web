import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { DoubtfireConstants } from 'src/app/config/constants/doubtfire-constants';

export interface OauthIdentity {
  provider: string;
  uid: string;
  verifiedEmail?: string;
  lastUsedAt?: string;
  primary?: boolean;
}

interface OauthIdentityResponse {
  identities: Array<{
    provider: string;
    uid: string;
    verified_email?: string;
    last_used_at?: string;
    primary?: boolean;
  }>;
}

interface LinkResponse {
  redirect_to: string;
}

@Injectable({ providedIn: 'root' })
export class OauthService {
  private readonly baseUrl: string;

  constructor(private http: HttpClient, private constants: DoubtfireConstants) {
    this.baseUrl = `${this.constants.API_URL}/auth/oauth`;
  }

  public loginStartUrl(provider: string, redirectPath?: string): string {
    const params = new URLSearchParams();
    if (redirectPath) {
      params.set('redirect_path', redirectPath);
    }

    const query = params.toString();
    return query ? `${this.baseUrl}/${provider}/start?${query}` : `${this.baseUrl}/${provider}/start`;
  }

  public linkProvider(provider: string, redirectPath?: string): Observable<string> {
    const body = redirectPath ? { redirect_path: redirectPath } : {};
    return this.http
      .post<LinkResponse>(`${this.baseUrl}/${provider}/link`, body)
      .pipe(map((response) => this.resolveOauthRedirect(response.redirect_to)));
  }

  /**
   * Resolve the relative OAuth redirect path from the API into a full URL
   * using the same origin as the API_URL, so the browser navigates through
   * the same proxy/host that serves API requests.
   */
  private resolveOauthRedirect(path: string): string {
    try {
      const apiOrigin = new URL(this.constants.API_URL).origin;
      return `${apiOrigin}${path}`;
    } catch {
      return path;
    }
  }

  public unlinkProvider(provider: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${provider}`);
  }

  public listIdentities(): Observable<OauthIdentity[]> {
    return this.http
      .get<OauthIdentityResponse>(`${this.baseUrl}/identities`)
      .pipe(map((response) => this.parseIdentities(response)));
  }

  private parseIdentities(response: OauthIdentityResponse): OauthIdentity[] {
    if (!response?.identities) {
      return [];
    }

    return response.identities.map((identity) => ({
      provider: identity.provider,
      uid: identity.uid,
      verifiedEmail: identity.verified_email,
      lastUsedAt: identity.last_used_at,
      primary: identity.primary,
    }));
  }
}
