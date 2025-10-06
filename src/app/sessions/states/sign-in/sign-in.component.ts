import { Component, OnDestroy, OnInit } from '@angular/core';
import { StateService, Transition } from '@uirouter/core';
import { Subscription } from 'rxjs';
import { AuthenticationService } from 'src/app/api/services/authentication.service';
import { OauthService } from 'src/app/api/services/oauth.service';
import { AlertService } from 'src/app/common/services/alert.service';
import {
  AuthMethodConfig,
  DoubtfireConstants,
  OauthProviderMetadata,
} from 'src/app/config/constants/doubtfire-constants';
import { GlobalStateService } from 'src/app/projects/states/index/global-state.service';

type signInData =
  | {
      username: string;
      password: string;
      remember: boolean;
      autoLogin: boolean;
      auth_token?: string;
    }
  | {
      auth_token: string;
      username: string;
      remember: boolean;
      password?: string;
      autoLogin?: boolean;
    };

@Component({
  selector: 'f-sign-in',
  templateUrl: './sign-in.component.html',
  styleUrls: ['./sign-in.component.scss'],
})
export class SignInComponent implements OnInit, OnDestroy {
  signingIn: boolean;
  showCredentials = false;
  invalidCredentials: boolean;
  SSOLoginUrl: string | null = null;
  authMethodLoaded: boolean;
  externalName: any;
  formData: signInData;
  oauthProviders: OauthProviderMetadata[] = [];
  oauthEnabled = false;
  activeOauthProvider?: string;
  oauthStatus?: string;
  oauthLinkedIdentity = false;
  oauthNewUser = false;
  oauthError?: string;
  oauthErrorMessage?: string;
  authMethodFailed = false;

  private subscriptions = new Subscription();

  constructor(
    private authService: AuthenticationService,
    private state: StateService,
    private constants: DoubtfireConstants,
    private transition: Transition,
    private globalState: GlobalStateService,
    private alerts: AlertService,
    private oauthService: OauthService,
  ) {}

  ngOnInit(): void {
    this.formData = {
      username: '',
      password: '',
      remember: false,
      autoLogin: localStorage.getItem('autoLogin') ? true : false,
    };

    this.globalState.hideHeader();
    this.externalName = this.constants.ExternalName;
    this.constants.loadAuthMethod();

    const params = this.transition.params();
    const wait = new Promise<void>((resolve) => setTimeout(resolve, 2000));

    this.handleOauthCallback(params);

    this.subscriptions.add(
      this.constants.AuthMethodConfig.subscribe({
        next: (config) => {
          if (!config) {
            return;
          }

          this.applyAuthMethodConfig(config, params, wait);
        },
        error: (error) => {
          this.authMethodFailed = true;
          console.error(error);
        },
      }),
    );

    if (this.authService.isAuthenticated()) {
      this.state.go('home');
    }
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  private redirectToSSO(): void {
    if (this.SSOLoginUrl) {
      if (this.formData.autoLogin) {
        localStorage.setItem('autoLogin', 'true');
      } else {
        localStorage.removeItem('autoLogin');
      }

      window.location.assign(this.SSOLoginUrl);
    }
  }

  signIn(signInCredentials: signInData): void {
    if (this.SSOLoginUrl && !signInCredentials.auth_token) {
      return this.redirectToSSO();
    }

    signInCredentials.remember = true;
    this.signingIn = true;
    this.activeOauthProvider = undefined;

    this.authService.signIn(signInCredentials).subscribe({
      next: () => {
        this.state.go('home');
      },
      error: (err) => {
        this.signingIn = false;
        this.formData.password = '';
        this.invalidCredentials = true;
        this.alerts.error(err, 6000);
      },
    });
  }

  onOauthProviderSelected(provider: OauthProviderMetadata): void {
    if (!provider?.key) {
      return;
    }

    this.activeOauthProvider = provider.key;
    const startUrl = this.oauthService.loginStartUrl(provider.key);
    window.location.assign(startUrl);
  }

  private handleOauthCallback(params: Record<string, any>): void {
    const authToken = params?.authToken;
    const username = params?.username;
    const oauthError = params?.oauth_error;
    const oauthErrorMessage = params?.oauth_error_message;

    this.oauthStatus = params?.oauth_status;
    this.oauthLinkedIdentity = this.parseBoolean(params?.oauth_linked_identity);
    this.oauthNewUser = this.parseBoolean(params?.oauth_new_user);

    if (oauthError) {
      this.oauthError = oauthError;
      this.oauthErrorMessage = oauthErrorMessage;
      this.alerts.error(oauthErrorMessage || 'OAuth sign-in failed.', 6000);
      this.showCredentials = true;
      this.globalState.isLoadingSubject.next(false);
    }

    if (authToken && username) {
      this.signIn({
        auth_token: authToken,
        username: username,
        remember: true,
      });
    }
  }

  private applyAuthMethodConfig(
    config: AuthMethodConfig,
    params: Record<string, any>,
    wait: Promise<void>,
  ): void {
    this.authMethodLoaded = true;
    this.oauthProviders = config.oauthProviders;
    this.oauthEnabled = config.oauthEnabled;
    this.SSOLoginUrl = config.redirectTo || null;

    if (this.SSOLoginUrl) {
      this.showCredentials = false;

      if (params?.authToken) {
        this.globalState.isLoadingSubject.next(false);
        return;
      }

      if (this.formData.autoLogin) {
        wait.then(() => {
          if (this.formData.autoLogin) {
            this.redirectToSSO();
          }
        });
      } else {
        this.globalState.isLoadingSubject.next(false);
      }
    } else {
      this.globalState.isLoadingSubject.next(false);
      this.showCredentials = true;
    }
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
}
