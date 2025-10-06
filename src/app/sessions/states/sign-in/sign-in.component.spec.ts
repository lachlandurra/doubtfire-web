import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { BehaviorSubject, of } from 'rxjs';

import { SignInComponent } from './sign-in.component';
import { AuthenticationService } from 'src/app/api/services/authentication.service';
import { StateService, Transition } from '@uirouter/core';
import { DoubtfireConstants, AuthMethodConfig } from 'src/app/config/constants/doubtfire-constants';
import { GlobalStateService } from 'src/app/projects/states/index/global-state.service';
import { AlertService } from 'src/app/common/services/alert.service';
import { OauthService } from 'src/app/api/services/oauth.service';

class AuthenticationServiceStub {
  signIn(_credentials?: unknown) {
    return of(null);
  }

  isAuthenticated(): boolean {
    return false;
  }
}

class StateServiceStub {
  go(): void {}
}

class DoubtfireConstantsStub {
  ExternalName = new BehaviorSubject<string>('Doubtfire');
  AuthMethodConfig = new BehaviorSubject<AuthMethodConfig | null>(null);

  loadAuthMethod(): void {}
}

class TransitionStub {
  params(): Record<string, unknown> {
    return {};
  }
}

class GlobalStateServiceStub {
  isLoadingSubject = new BehaviorSubject<boolean>(false);

  hideHeader(): void {}
}

class AlertServiceStub {
  error(): void {}
}

class OauthServiceStub {
  loginStartUrl(): string {
    return 'http://example.com';
  }
}

describe('SignInComponent', () => {
  let component: SignInComponent;
  let fixture: ComponentFixture<SignInComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [SignInComponent],
      imports: [FormsModule],
      providers: [
        { provide: AuthenticationService, useClass: AuthenticationServiceStub },
        { provide: StateService, useClass: StateServiceStub },
        { provide: DoubtfireConstants, useClass: DoubtfireConstantsStub },
        { provide: Transition, useClass: TransitionStub },
        { provide: GlobalStateService, useClass: GlobalStateServiceStub },
        { provide: AlertService, useClass: AlertServiceStub },
        { provide: OauthService, useClass: OauthServiceStub },
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(SignInComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
