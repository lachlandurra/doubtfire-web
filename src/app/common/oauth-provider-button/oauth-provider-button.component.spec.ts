import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import { OauthProviderButtonComponent } from './oauth-provider-button.component';

describe('OauthProviderButtonComponent', () => {
  let component: OauthProviderButtonComponent;
  let fixture: ComponentFixture<OauthProviderButtonComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MatButtonModule, MatIconModule, NoopAnimationsModule],
      declarations: [OauthProviderButtonComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(OauthProviderButtonComponent);
    component = fixture.componentInstance;
    component.provider = { key: 'google', name: 'Google', icon: 'google', priority: 1 };
    fixture.detectChanges();
  });

  it('emits selection when clicked', () => {
    spyOn(component.select, 'emit');

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    button.click();

    expect(component.select.emit).toHaveBeenCalledWith(component.provider);
  });

  it('does not emit when disabled', () => {
    spyOn(component.select, 'emit');
    component.disabled = true;
    fixture.detectChanges();

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    button.click();

    expect(component.select.emit).not.toHaveBeenCalled();
  });
});
