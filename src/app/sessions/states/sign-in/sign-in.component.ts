import { Component, OnDestroy, OnInit } from '@angular/core';
import { NgForm } from '@angular/forms';
import { StateService, Transition } from '@uirouter/core';
import { Subscription, interval } from 'rxjs';
import { AuthenticationService } from 'src/app/api/services/authentication.service';
import { MagicLinkConsumeResponse, MagicLinkService } from 'src/app/api/services/magic-link.service';
import {
  AuthMethodConfig,
  MagicLinkMetadata,
} from 'src/app/config/constants/doubtfire-constants';
import { AlertService } from 'src/app/common/services/alert.service';
import { DoubtfireConstants } from 'src/app/config/constants/doubtfire-constants';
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
  signingIn = false;
  showCredentials = false;
  invalidCredentials = false;
  authMethodLoaded = false;
  authMethodFailed = false;
  api: string;
  SSOLoginUrl: string | null = null;
  externalName = this.constants.ExternalName;
  formData: signInData;

  magicLinkEnabled = false;
  magicLinkConfig?: MagicLinkMetadata;
  magicLinkEmail = '';
  magicLinkSending = false;
  magicLinkSent = false;
  magicLinkExpiresAt?: string;
  magicLinkError?: string;
  magicLinkSuccessMessage?: string;
  magicLinkCountdownRemaining = 0;
  magicLinkConsuming = false;

  private processedMagicToken?: string;
  private pendingMagicRedirectPath?: string;
  private magicLinkLoginPending = false;
  private subscriptions = new Subscription();
  private magicLinkCountdownSubscription?: Subscription;

  constructor(
    private authService: AuthenticationService,
    private state: StateService,
    private constants: DoubtfireConstants,
    private transition: Transition,
    private globalState: GlobalStateService,
    private alerts: AlertService,
    private magicLinkService: MagicLinkService,
  ) {}

  ngOnInit(): void {
    this.formData = {
      username: '',
      password: '',
      remember: false,
      autoLogin: localStorage.getItem('autoLogin') ? true : false,
    };
    this.globalState.hideHeader();
    this.api = this.constants.API_URL;

    const wait = new Promise<void>((resolve) => setTimeout(resolve, 2000));
    const params = this.transition.params();

    this.subscriptions.add(
      this.constants.AuthMethodConfig.subscribe({
        next: (config) => this.applyAuthMethodConfig(config, params, wait),
        error: () => {
          this.authMethodFailed = true;
        },
      }),
    );

    const token = this.extractMagicToken(params);
    if (token) {
      this.handleMagicToken(token);
    }

    if (this.authService.isAuthenticated()) {
      this.state.go('home');
    }
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
    this.clearMagicLinkCountdown();
  }

  /**
   * Redirects the window to the SSO login URL, if the SSO login URL is set.
   */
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

  private applyAuthMethodConfig(
    config: AuthMethodConfig | null,
    params: Record<string, any>,
    wait: Promise<void>,
  ): void {
    if (!config) {
      this.authMethodFailed = true;
      return;
    }

    this.authMethodFailed = false;
    this.authMethodLoaded = true;
    this.SSOLoginUrl = config.redirectTo || null;
    this.showCredentials = !this.SSOLoginUrl;

    this.magicLinkEnabled = !!config.magicLinkEnabled;
    this.magicLinkConfig = config.magicLink;

    if (this.SSOLoginUrl) {
      if (params?.authToken && params?.username) {
        this.signIn({
          auth_token: params.authToken,
          username: params.username,
          remember: true,
        });
      } else if (this.formData.autoLogin) {
        wait.then(() => {
          if (this.formData.autoLogin) {
            this.redirectToSSO();
          }
        });
      }
    } else {
      wait.then(() => {
        this.showCredentials = true;
      });
    }

    const token = this.extractMagicToken(params);
    if (token) {
      this.handleMagicToken(token);
    }
  }

  private extractMagicToken(params: Record<string, any>): string | undefined {
    if (!params) {
      return undefined;
    }

    return params.magicToken || params.token;
  }

  private handleMagicToken(token: string): void {
    if (!token || this.processedMagicToken === token) {
      return;
    }

    this.processedMagicToken = token;
    this.magicLinkConsuming = true;
    this.magicLinkError = undefined;

    this.magicLinkService.consumeLink(token).subscribe({
      next: (response) => this.completeMagicLinkSignin(response),
      error: (error) => {
        this.magicLinkConsuming = false;
        this.magicLinkError = this.extractErrorMessage(error) || 'Magic link sign-in failed.';
        this.alerts.error(this.magicLinkError, 6000);
      },
    });
  }

  requestMagicLink(form: NgForm): void {
    if (form.invalid || this.magicLinkSending) {
      return;
    }

    const email = this.magicLinkEmail?.trim();
    if (!email) {
      this.magicLinkError = 'Please enter your email address.';
      return;
    }

    this.magicLinkError = undefined;
    this.magicLinkSuccessMessage = undefined;
    this.magicLinkSending = true;

    this.magicLinkService.requestLink(email).subscribe({
      next: (response) => {
        this.magicLinkSending = false;
        this.magicLinkSent = true;
        this.magicLinkSuccessMessage = 'Check your email for a magic sign-in link.';
        this.magicLinkExpiresAt = response.expiresAt;
        this.startMagicLinkCountdown(
          response.cooldownSeconds ?? this.magicLinkConfig?.resendWindowSeconds ?? 0,
        );
      },
      error: (error) => {
        this.magicLinkSending = false;
        this.magicLinkError =
          this.extractErrorMessage(error) || 'Unable to send magic link. Please try again.';
        this.alerts.error(this.magicLinkError, 6000);
      },
    });
  }

  signIn(signInCredentials: signInData): void {
    if (this.SSOLoginUrl && !signInCredentials.auth_token) {
      return this.redirectToSSO();
    }

    if ('auth_token' in signInCredentials && this.magicLinkConsuming) {
      this.magicLinkLoginPending = true;
    }

    signInCredentials.remember = true;
    this.signingIn = true;

    const redirectPath = this.pendingMagicRedirectPath;
    this.authService.signIn(signInCredentials).subscribe({
      next: () => {
        this.signingIn = false;

        if (this.magicLinkLoginPending) {
          this.magicLinkConsuming = false;
          this.magicLinkLoginPending = false;
        }

        if (redirectPath) {
          this.pendingMagicRedirectPath = undefined;
          window.location.assign(redirectPath);
        } else {
          this.state.go('home');
        }
      },
      error: (err) => {
        this.signingIn = false;
        if (this.magicLinkLoginPending) {
          this.magicLinkConsuming = false;
          this.magicLinkLoginPending = false;
        }
        this.formData.password = '';
        this.invalidCredentials = true;
        this.alerts.error(err, 6000);
      },
    });
  }

  private completeMagicLinkSignin(response: MagicLinkConsumeResponse): void {
    this.pendingMagicRedirectPath = response.redirectPath;
    this.magicLinkConsuming = true;

    this.signIn({
      auth_token: response.authToken,
      username: response.username,
      remember: true,
    });
  }

  private startMagicLinkCountdown(seconds?: number): void {
    this.clearMagicLinkCountdown();

    if (!seconds || seconds <= 0) {
      this.magicLinkCountdownRemaining = 0;
      return;
    }

    const endTime = Date.now() + seconds * 1000;
    this.magicLinkCountdownRemaining = seconds;

    this.magicLinkCountdownSubscription = interval(1000).subscribe(() => {
      const remaining = Math.max(Math.ceil((endTime - Date.now()) / 1000), 0);
      this.magicLinkCountdownRemaining = remaining;

      if (remaining === 0) {
        this.clearMagicLinkCountdown();
      }
    });
  }

  private clearMagicLinkCountdown(): void {
    this.magicLinkCountdownSubscription?.unsubscribe();
    this.magicLinkCountdownSubscription = undefined;
  }

  private extractErrorMessage(error: unknown): string | undefined {
    if (!error) {
      return undefined;
    }

    if (typeof error === 'string') {
      return error;
    }

    if (typeof error === 'object') {
      const err = error as Record<string, unknown>;
      if (typeof err['error'] === 'string') {
        return err['error'];
      }
      if (typeof err['message'] === 'string') {
        return err['message'];
      }
    }

    return undefined;
  }
}
