import { HttpBackend, HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

import API_URL from 'src/app/config/constants/apiURL';

interface SettingsResponseFormat {
  externalName: string;
  overseerEnabled: boolean;
  tiiEnabled: boolean;
}

interface SignOutUrlResponseFormat {
  auth_signout_url: string;
}

interface AuthMethodResponse {
  method: string;
  redirect_to?: string;
  oauth_enabled?: boolean;
  oauth_providers?: Array<{
    key?: string;
    name?: string;
    icon?: string;
    priority?: number;
    scope?: string;
  }>;
  magic_link_enabled?: boolean;
  magic_link?: {
    token_ttl_seconds?: number;
    resend_window_seconds?: number;
    max_attempts?: number;
    callback_url?: string;
    default_redirect_path?: string;
    support_email?: string;
    allowed_callback_hosts?: string[];
    auto_provision?: boolean;
    requires_personal_email?: boolean;
  };
}

export interface OauthProviderMetadata {
  key: string;
  name: string;
  icon?: string;
  priority?: number;
  scope?: string;
}

export interface MagicLinkMetadata {
  tokenTtlSeconds?: number;
  resendWindowSeconds?: number;
  maxAttempts?: number;
  callbackUrl?: string;
  defaultRedirectPath?: string;
  supportEmail?: string;
  allowedCallbackHosts?: string[];
  autoProvision?: boolean;
  requiresPersonalEmail?: boolean;
}

export interface AuthMethodConfig {
  method: string;
  redirectTo?: string;
  oauthEnabled?: boolean;
  oauthProviders: OauthProviderMetadata[];
  magicLinkEnabled?: boolean;
  magicLink?: MagicLinkMetadata;
}

@Injectable({ providedIn: 'root' })
export class DoubtfireConstants {
  private http: HttpClient;

  public mainContributors: ReadonlyArray<string> = [
    'macite', // Andrew Cain
    'alexcu', // Alex Cummaudo
    'jakerenzella', // Jake Renzella
  ];

  public API_URL: string = API_URL;

  // Where should we redirect users on signout?
  public SignoutURL: string;

  // initialise exernal name to loading.
  public ExternalName: BehaviorSubject<string> = new BehaviorSubject<string>('Loading...');

  /**
   * Whether or not the Overseer feature is enabled.
   */
  public IsOverseerEnabled: BehaviorSubject<boolean> = new BehaviorSubject<boolean>(false);

  /**
   * Whether or not the TurnItIn integration is enabled.
   */
  public IsTiiEnabled: BehaviorSubject<boolean> = new BehaviorSubject<boolean>(false);

  /**
   * Authentication method configuration shared across the app.
   */
  public AuthMethodConfig: BehaviorSubject<AuthMethodConfig | null> =
    new BehaviorSubject<AuthMethodConfig | null>(null);

  private readonly settingsUrl: string = `${this.API_URL}/settings`;

  constructor(handler: HttpBackend) {
    // Don't use interceptors for Doubtfire Constants
    this.http = new HttpClient(handler);
    this.loadExternalName();
    this.loadSignoutUrl();
    this.loadAuthMethodConfig();
  }

  private loadSignoutUrl() {
    const url: string = `${this.API_URL}/auth/signout_url`;

    this.http.get<SignOutUrlResponseFormat>(url).subscribe(
      (result) => (this.SignoutURL = result.auth_signout_url),
      (error) => console.error(error)
    );
  }

  // publish update to ExternalName when get request finishes.
  private loadExternalName() {
    this.http.get<SettingsResponseFormat>(this.settingsUrl).subscribe((result) => {
      this.ExternalName.next(result.externalName);
      this.IsOverseerEnabled.next(result.overseerEnabled);
      this.IsTiiEnabled.next(result.tiiEnabled);
    });
  }

  public refreshAuthMethodConfig(): void {
    this.loadAuthMethodConfig();
  }

  private loadAuthMethodConfig(): void {
    const url: string = `${this.API_URL}/auth/method`;

    this.http.get<AuthMethodResponse>(url).subscribe({
      next: (response) => {
        const config: AuthMethodConfig = {
          method: response.method,
          redirectTo: response.redirect_to,
          oauthEnabled: response.oauth_enabled,
          oauthProviders: (response.oauth_providers || []).map((provider, index) => ({
            key: provider.key || provider.name || `provider-${index}`,
            name: provider.name || provider.key || `Provider ${index + 1}`,
            icon: provider.icon,
            priority: provider.priority,
            scope: provider.scope,
          })),
          magicLinkEnabled: response.magic_link_enabled,
          magicLink: response.magic_link
            ? {
                tokenTtlSeconds: response.magic_link.token_ttl_seconds,
                resendWindowSeconds: response.magic_link.resend_window_seconds,
                maxAttempts: response.magic_link.max_attempts,
                callbackUrl: response.magic_link.callback_url,
                defaultRedirectPath: response.magic_link.default_redirect_path,
                supportEmail: response.magic_link.support_email,
                allowedCallbackHosts: response.magic_link.allowed_callback_hosts,
                autoProvision: response.magic_link.auto_provision,
                requiresPersonalEmail: response.magic_link.requires_personal_email,
              }
            : undefined,
        };

        this.AuthMethodConfig.next(config);
      },
      error: (error) => {
        console.error('Failed to load authentication method configuration', error);
        this.AuthMethodConfig.next(null);
      },
    });
  }
}
