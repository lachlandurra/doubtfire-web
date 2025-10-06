import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { BehaviorSubject, of } from 'rxjs';

import { OauthIdentityManagerComponent } from './oauth-identity-manager.component';
import { OauthService } from 'src/app/api/services/oauth.service';
import { DoubtfireConstants } from 'src/app/config/constants/doubtfire-constants';
import { AlertService } from 'src/app/common/services/alert.service';
import { StateService } from '@uirouter/core';
import { UIRouterGlobals } from '@uirouter/angular';

class OauthServiceStub {
  listIdentities() {
    return of([]);
  }

  linkProvider() {
    return of('http://example.com');
  }

  unlinkProvider() {
    return of(null);
  }
}

class DoubtfireConstantsStub {
  AuthMethodConfig = new BehaviorSubject(null);

  loadAuthMethod(): void {}
}

class AlertServiceStub {
  success(): void {}
  error(): void {}
  message(): void {}
}

class StateServiceStub {
  current: unknown = {};

  go(): void {}
}

class UIRouterGlobalsStub {
  params: Record<string, unknown> = {};
}

describe('OauthIdentityManagerComponent', () => {
  let component: OauthIdentityManagerComponent;
  let fixture: ComponentFixture<OauthIdentityManagerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [OauthIdentityManagerComponent],
      providers: [
        { provide: OauthService, useClass: OauthServiceStub },
        { provide: DoubtfireConstants, useClass: DoubtfireConstantsStub },
        { provide: AlertService, useClass: AlertServiceStub },
        { provide: StateService, useClass: StateServiceStub },
        { provide: UIRouterGlobals, useClass: UIRouterGlobalsStub },
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(OauthIdentityManagerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
