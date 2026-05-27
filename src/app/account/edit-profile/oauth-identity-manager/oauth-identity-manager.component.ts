import { Component, OnDestroy, OnInit } from '@angular/core';
import { StateService } from '@uirouter/core';
import { UIRouterGlobals } from '@uirouter/angular';
import { Subscription } from 'rxjs';

import { OauthService, OauthIdentity } from 'src/app/api/services/oauth.service';
import { AlertService } from 'src/app/common/services/alert.service';
import {
  DoubtfireConstants,
  OauthProviderMetadata,
} from 'src/app/config/constants/doubtfire-constants';

interface LinkedIdentityView extends OauthIdentity {
  providerName: string;
  providerIcon?: string;
  lastUsedAtDate?: Date;
}

@Component({
  selector: 'f-oauth-identity-manager',
  templateUrl: './oauth-identity-manager.component.html',
  styleUrls: ['./oauth-identity-manager.component.scss'],
})
export class OauthIdentityManagerComponent implements OnInit, OnDestroy {
  linkedIdentities: LinkedIdentityView[] = [];
  availableProviders: OauthProviderMetadata[] = [];
  oauthEnabled = false;
  loadingIdentities = false;
  linkingProvider?: string;
  unlinkingProvider?: string;

  private readonly redirectPath = window.location.origin + '/edit_profile';
  private providers: OauthProviderMetadata[] = [];
  private rawIdentities: OauthIdentity[] = [];
  private callbackParams: Record<string, unknown>;
  private callbackProcessed = false;
  private initialised = false;
  private subscriptions = new Subscription();

  constructor(
    private oauthService: OauthService,
    private constants: DoubtfireConstants,
    private alerts: AlertService,
    private stateService: StateService,
    private uiRouterGlobals: UIRouterGlobals,
  ) {}

  ngOnInit(): void {
    this.callbackParams = { ...this.uiRouterGlobals.params };
    this.constants.loadAuthMethod();
    this.subscriptions.add(
      this.constants.AuthMethodConfig.subscribe((config) => {
        if (!config) {
          return;
        }

        if (!config.oauthEnabled) {
          this.oauthEnabled = false;
          this.providers = [];
          this.availableProviders = [];
          this.linkedIdentities = [];
          this.rawIdentities = [];
          this.processCallbackParams();
          return;
        }

        this.oauthEnabled = true;
        this.providers = config.oauthProviders || [];

        if (!this.initialised) {
          this.loadIdentities();
          this.initialised = true;
        } else {
          this.updateLinkedIdentities();
          this.refreshAvailableProviders();
        }
      }),
    );
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  onLink(provider: OauthProviderMetadata): void {
    if (!provider?.key) {
      return;
    }

    this.linkingProvider = provider.key;
    this.oauthService.linkProvider(provider.key, this.redirectPath).subscribe({
      next: (redirectUrl) => {
        window.location.assign(redirectUrl);
      },
      error: (error) => {
        this.linkingProvider = undefined;
        const message = typeof error === 'string' ? error : 'Unable to start OAuth linking.';
        this.alerts.error(message, 6000);
      },
    });
  }

  onUnlink(identity: LinkedIdentityView): void {
    this.unlinkingProvider = identity.provider;
    this.oauthService.unlinkProvider(identity.provider).subscribe({
      next: () => {
        this.alerts.success(`${identity.providerName} disconnected.`, 4000);
        this.unlinkingProvider = undefined;
        this.loadIdentities();
      },
      error: (error) => {
        this.unlinkingProvider = undefined;
        const message = typeof error === 'string' ? error : 'Unable to unlink this provider.';
        this.alerts.error(message, 6000);
      },
    });
  }

  private loadIdentities(): void {
    if (!this.oauthEnabled) {
      return;
    }

    this.loadingIdentities = true;
    this.oauthService.listIdentities().subscribe({
      next: (identities) => {
        this.loadingIdentities = false;
        this.rawIdentities = identities;
        this.updateLinkedIdentities();
        this.refreshAvailableProviders();
        this.processCallbackParams();
      },
      error: (error) => {
        this.loadingIdentities = false;
        this.rawIdentities = [];
        this.linkedIdentities = [];
        const message = typeof error === 'string' ? error : 'Unable to load linked providers.';
        this.alerts.error(message, 6000);
      },
    });
  }

  private updateLinkedIdentities(): void {
    this.linkedIdentities = this.rawIdentities.map((identity) => {
      const metadata = this.providers.find((provider) => provider.key === identity.provider);
      return {
        ...identity,
        providerName: metadata?.name || this.formatProviderKey(identity.provider),
        providerIcon: metadata?.icon,
        lastUsedAtDate: identity.lastUsedAt ? new Date(identity.lastUsedAt) : undefined,
      };
    });
  }

  private refreshAvailableProviders(): void {
    const linkedKeys = new Set(this.rawIdentities.map((identity) => identity.provider));
    this.availableProviders = this.providers.filter((provider) => !linkedKeys.has(provider.key));
  }

  private processCallbackParams(): void {
    if (this.callbackProcessed || !this.hasOauthParams(this.callbackParams)) {
      return;
    }

    this.callbackProcessed = true;
    const params = this.callbackParams;

    if (params.oauth_error) {
      const message = (params.oauth_error_message as string) || 'OAuth linking failed.';
      this.alerts.error(message, 6000);
      this.clearCallbackParams();
      this.callbackParams = {};
      return;
    }

    const linked = this.parseBoolean(params.oauth_linked_identity);
    const status = params.oauth_status as string | undefined;

    if (linked) {
      this.alerts.success('Sign-in method linked.', 4000);
      this.clearCallbackParams();
      this.callbackParams = {};
      return;
    }

    if (status === 'existing_identity') {
      this.alerts.message('This sign-in method is already connected.', 4000);
    } else if (status === 'identity_claimed') {
      this.alerts.error('This sign-in method is linked to another Doubtfire account.', 6000);
    } else if (status) {
      this.alerts.message(`OAuth status: ${status}`, 4000);
    }

    this.clearCallbackParams();
    this.callbackParams = {};
  }

  private clearCallbackParams(): void {
    const params = { ...this.uiRouterGlobals.params };
    delete params.oauth_status;
    delete params.oauth_linked_identity;
    delete params.oauth_new_user;
    delete params.oauth_error;
    delete params.oauth_error_message;

    const currentState = this.stateService.current;
    if (!currentState) {
      return;
    }

    this.stateService.go(currentState, params, {
      location: 'replace',
      inherit: true,
      notify: false,
    });
  }

  private hasOauthParams(params: Record<string, unknown>): boolean {
    if (!params) {
      return false;
    }

    return (
      params.oauth_status !== undefined ||
      params.oauth_linked_identity !== undefined ||
      params.oauth_error !== undefined ||
      params.oauth_error_message !== undefined
    );
  }

  private parseBoolean(value: unknown): boolean {
    if (typeof value === 'boolean') {
      return value;
    }

    if (typeof value === 'string') {
      return value.toLowerCase() === 'true';
    }

    return false;
  }

  private formatProviderKey(key: string): string {
    if (!key) {
      return 'Provider';
    }

    return key
      .toLowerCase()
      .split(/[_-]/)
      .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
      .join(' ');
  }
}
