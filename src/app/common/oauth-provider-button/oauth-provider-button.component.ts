import { Component, EventEmitter, Input, Output } from '@angular/core';
import { OauthProviderMetadata } from 'src/app/config/constants/doubtfire-constants';

@Component({
  selector: 'f-oauth-provider-button',
  templateUrl: './oauth-provider-button.component.html',
  styleUrls: ['./oauth-provider-button.component.scss'],
})
export class OauthProviderButtonComponent {
  @Input() provider: OauthProviderMetadata;
  @Input() label?: string;
  @Input() disabled = false;
  @Input() loading = false;
  @Output() select = new EventEmitter<OauthProviderMetadata>();

  get displayLabel(): string {
    if (this.label) {
      return this.label;
    }

    const name = this.provider?.name || this.provider?.key || 'provider';
    return `Continue with ${name}`;
  }

  get iconClass(): string {
    const key = this.iconKey;
    const classes = [`icon-${key}`];

    if (this.iconImage) {
      classes.push('oauth-provider-button__icon--image');
    }

    return classes.join(' ');
  }

  get iconInitial(): string {
    const source = this.provider?.name || this.provider?.key || '?';
    return source.charAt(0).toUpperCase();
  }

  get iconImage(): string | null {
    switch (this.iconKey) {
      case 'google':
        return 'assets/images/google-icon.svg';
      case 'github':
        return 'assets/images/github-icon.svg';
      default:
        return null;
    }
  }

  private get iconKey(): string {
    return (this.provider?.icon || this.provider?.key || 'generic').toLowerCase();
  }

  onSelect(): void {
    if (this.disabled || this.loading || !this.provider) {
      return;
    }

    this.select.emit(this.provider);
  }
}
