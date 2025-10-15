import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { DoubtfireConstants } from 'src/app/config/constants/doubtfire-constants';

export interface MagicLinkRequestResponse {
  status: string;
  magicLinkStatus: string;
  expiresAt?: string;
  cooldownSeconds?: number;
}

export interface MagicLinkConsumeResponse {
  authToken: string;
  username: string;
  expiresAt?: string;
  magicLinkStatus: string;
  redirectPath?: string;
  newUser?: boolean;
}

export interface MagicLinkStatusResponse {
  status: 'pending' | 'consumed' | 'expired' | 'invalid';
  expiresAt?: string;
}

@Injectable({ providedIn: 'root' })
export class MagicLinkService {
  private readonly baseUrl: string;

  constructor(private httpClient: HttpClient, private constants: DoubtfireConstants) {
    this.baseUrl = `${this.constants.API_URL}/auth/magic-link`;
  }

  public requestLink(email: string, redirectPath?: string): Observable<MagicLinkRequestResponse> {
    return this.httpClient
      .post<{
        status: string;
        magic_link_status: string;
        expires_at?: string;
        cooldown_seconds?: number;
      }>(this.baseUrl, {
        email,
        redirect_path: redirectPath,
      })
      .pipe(
        map((response) => ({
          status: response.status,
          magicLinkStatus: response.magic_link_status,
          expiresAt: response.expires_at,
          cooldownSeconds: response.cooldown_seconds,
        }))
      );
  }

  public consumeLink(token: string): Observable<MagicLinkConsumeResponse> {
    return this.httpClient
      .post<{
        auth_token: string;
        username: string;
        expires_at?: string;
        magic_link_status: string;
        redirect_path?: string;
        new_user?: boolean;
      }>(`${this.baseUrl}/consume`, { token })
      .pipe(
        map((response) => ({
          authToken: response.auth_token,
          username: response.username,
          expiresAt: response.expires_at,
          magicLinkStatus: response.magic_link_status,
          redirectPath: response.redirect_path,
          newUser: response.new_user,
        }))
      );
  }

  public status(token: string): Observable<MagicLinkStatusResponse> {
    return this.httpClient
      .get<{ status: 'pending' | 'consumed' | 'expired' | 'invalid'; expires_at?: string }>(
        `${this.baseUrl}/status`,
        { params: { token } }
      )
      .pipe(
        map((response) => ({
          status: response.status,
          expiresAt: response.expires_at,
        }))
      );
  }
}
