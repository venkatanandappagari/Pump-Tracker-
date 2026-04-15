import { Component, inject, signal } from '@angular/core';
import { FormBuilder, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../../core/services/auth.service';
import { AuthStore } from '../../../core/services/auth.store';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, CommonModule],
  template: `
    <div class="login-page">
      <!-- Subtle background pattern -->
      <div class="bg-pattern"></div>

      <div class="login-split">
        <!-- Left branding panel -->
        <div class="login-brand">
          <div class="brand-content">
            <div class="brand-logo">
              <img src="assets/logo.png" alt="PumpTracker" />
            </div>
            <h2>PumpTracker</h2>
            <p>Enterprise Geo-Fenced IoT Monitoring Platform for industrial pump management.</p>
            <div class="brand-features">
              <div class="feature-item">
                <span class="feat-icon">📡</span>
                <span>Real-time telemetry monitoring</span>
              </div>
              <div class="feature-item">
                <span class="feat-icon">🗺️</span>
                <span>Geo-fenced zone management</span>
              </div>
              <div class="feature-item">
                <span class="feat-icon">🔔</span>
                <span>Intelligent alert system</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Right login card -->
        <div class="login-form-panel">
          <div class="login-card">
            <div class="login-header">
              <div class="login-logo-sm">
                <img src="assets/logo.png" alt="PumpTracker" />
              </div>
              <h1>Welcome back</h1>
              <p>Sign in to your PumpTracker account</p>
            </div>

            <form [formGroup]="form" (ngSubmit)="onSubmit()" class="login-form">
              <div class="field-group">
                <label for="username">Username or Email</label>
                <div class="input-wrap">
                  <svg class="input-icon" viewBox="0 0 24 24" fill="none"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="7" r="4" stroke="currentColor" stroke-width="1.8"/></svg>
                  <input
                    id="username"
                    type="text"
                    formControlName="username"
                    placeholder="admin@demo-corp.com"
                    autocomplete="username"
                    [class.invalid]="form.get('username')?.invalid && form.get('username')?.touched"
                  />
                </div>
                @if (form.get('username')?.invalid && form.get('username')?.touched) {
                  <span class="field-error">Username is required</span>
                }
              </div>

              <div class="field-group">
                <label for="password">Password</label>
                <div class="input-wrap password-wrap">
                  <svg class="input-icon" viewBox="0 0 24 24" fill="none"><rect x="3" y="11" width="18" height="11" rx="2" stroke="currentColor" stroke-width="1.8"/><path d="M7 11V7a5 5 0 0110 0v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
                  <input
                    id="password"
                    [type]="showPassword() ? 'text' : 'password'"
                    formControlName="password"
                    placeholder="••••••••"
                    autocomplete="current-password"
                    [class.invalid]="form.get('password')?.invalid && form.get('password')?.touched"
                  />
                  <button type="button" class="toggle-pw" (click)="togglePassword()">
                    @if (showPassword()) {
                      <svg viewBox="0 0 24 24" fill="none"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><line x1="1" y1="1" x2="23" y2="23" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
                    } @else {
                      <svg viewBox="0 0 24 24" fill="none"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" stroke="currentColor" stroke-width="1.5"/><circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="1.5"/></svg>
                    }
                  </button>
                </div>
                @if (form.get('password')?.invalid && form.get('password')?.touched) {
                  <span class="field-error">Password is required (min 6 chars)</span>
                }
              </div>

              @if (error()) {
                <div class="login-error">
                  <svg viewBox="0 0 24 24" fill="none" width="16"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="1.5"/><line x1="12" y1="8" x2="12" y2="12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="12" cy="16" r="0.5" fill="currentColor" stroke="currentColor"/></svg>
                  {{ error() }}
                </div>
              }

              <button type="submit" class="login-btn" [disabled]="form.invalid || authStore.loading()">
                @if (authStore.loading()) {
                  <span class="spinner"></span> Signing in...
                } @else {
                  Sign In
                  <svg viewBox="0 0 24 24" fill="none" width="16"><path d="M5 12h14M12 5l7 7-7 7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
                }
              </button>
            </form>

            <p class="login-hint">
              <svg viewBox="0 0 24 24" fill="none" width="13"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="1.5"/><path d="M12 8v4M12 16h.01" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
              Demo credentials: <code>admin / Admin&#64;123</code>
            </p>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .login-page {
      min-height: 100vh;
      background: var(--bg-canvas, #F0DEBB);
      display: flex; align-items: stretch;
      position: relative; overflow: hidden;
    }
    .bg-pattern {
      position: absolute; inset: 0;
      background-image:
        radial-gradient(circle at 20% 30%, rgba(36,126,129,0.08) 0%, transparent 50%),
        radial-gradient(circle at 80% 70%, rgba(212,97,25,0.06) 0%, transparent 50%);
      pointer-events: none;
    }

    /* Split layout */
    .login-split {
      display: flex; width: 100%; min-height: 100vh;
    }

    /* Left brand panel */
    .login-brand {
      flex: 1; background: #247E81;
      display: flex; align-items: center; justify-content: center;
      padding: 60px 48px;
    }
    .brand-content { max-width: 380px; }
    .brand-logo img {
      width: 80px; height: 80px; object-fit: contain;
      border-radius: 18px; margin-bottom: 24px;
      background: rgba(255,255,255,0.15);
      padding: 10px;
    }
    .brand-content h2 {
      font-size: 2rem; font-weight: 800;
      color: #fff; margin-bottom: 12px;
    }
    .brand-content p {
      color: rgba(255,255,255,0.75); font-size: 1rem;
      line-height: 1.7; margin-bottom: 32px;
    }
    .brand-features { display: flex; flex-direction: column; gap: 14px; }
    .feature-item {
      display: flex; align-items: center; gap: 12px;
      color: rgba(255,255,255,0.85); font-size: 0.9rem; font-weight: 500;
    }
    .feat-icon { font-size: 1.1rem; }

    /* Right form panel */
    .login-form-panel {
      width: 480px; min-width: 380px;
      display: flex; align-items: center; justify-content: center;
      padding: 40px 32px;
      background: var(--bg-canvas, #F0DEBB);
    }

    .login-card {
      width: 100%; max-width: 400px;
      background: #ffffff;
      border: 1px solid rgba(0,0,0,0.08);
      border-radius: 24px;
      padding: 40px;
      box-shadow: 0 8px 32px rgba(0,0,0,0.08);
    }

    .login-header { text-align: center; margin-bottom: 32px; }
    .login-logo-sm { display: none; }
    .login-header h1 {
      font-size: 1.7rem; font-weight: 800;
      color: #1F1F1F; margin: 0 0 6px;
    }
    .login-header p { font-size: 0.875rem; color: #888; margin: 0; }

    /* Form */
    .login-form { display: flex; flex-direction: column; gap: 20px; }
    .field-group { display: flex; flex-direction: column; gap: 7px; }

    label {
      font-size: 0.78rem; font-weight: 700;
      color: #555; text-transform: uppercase; letter-spacing: 0.06em;
    }

    .input-wrap {
      position: relative; display: flex; align-items: center;
    }
    .input-icon {
      position: absolute; left: 14px;
      width: 16px; height: 16px; color: #888; pointer-events: none;
    }
    .input-wrap input {
      width: 100%;
      background: #fff;
      border: 1.5px solid rgba(0,0,0,0.14);
      border-radius: 14px;
      padding: 12px 16px 12px 42px;
      color: #1F1F1F; font-size: 0.9rem;
      outline: none;
      transition: border-color 0.2s, box-shadow 0.2s;
    }
    .input-wrap input:focus {
      border-color: #D46119;
      box-shadow: 0 0 0 3px rgba(212,97,25,0.12);
    }
    .input-wrap input.invalid { border-color: #B30D0D; }
    .field-error { font-size: 0.75rem; color: #B30D0D; font-weight: 600; }

    .password-wrap input { padding-right: 44px; }
    .toggle-pw {
      position: absolute; right: 12px;
      border: none; background: none; color: #888;
      cursor: pointer; padding: 4px; border-radius: 6px;
      transition: color 0.2s;
    }
    .toggle-pw:hover { color: #D46119; }
    .toggle-pw svg { width: 18px; height: 18px; display: block; }

    .login-error {
      display: flex; align-items: center; gap: 8px;
      padding: 12px 16px;
      background: rgba(179,13,13,0.07);
      border: 1px solid rgba(179,13,13,0.2);
      border-radius: 12px;
      color: #B30D0D; font-size: 0.85rem; font-weight: 600;
    }

    .login-btn {
      display: flex; align-items: center; justify-content: center; gap: 8px;
      padding: 14px 24px;
      background: #D46119; color: #fff;
      border: none; border-radius: 14px;
      font-size: 0.95rem; font-weight: 700;
      cursor: pointer;
      transition: background 0.2s, transform 0.15s, box-shadow 0.2s;
      letter-spacing: 0.02em;
    }
    .login-btn:hover:not(:disabled) {
      background: #B84F0F;
      transform: translateY(-1px);
      box-shadow: 0 6px 20px rgba(212,97,25,0.3);
    }
    .login-btn:disabled { opacity: 0.5; cursor: not-allowed; }

    .spinner {
      width: 16px; height: 16px; border-radius: 50%;
      border: 2px solid rgba(255,255,255,0.35);
      border-top-color: white;
      animation: spin 0.7s linear infinite; display: inline-block;
    }
    @keyframes spin { to { transform: rotate(360deg); } }

    .login-hint {
      display: flex; align-items: center; justify-content: center; gap: 5px;
      text-align: center; color: #888; font-size: 0.8rem; margin-top: 20px;
    }
    .login-hint code {
      background: #FDF0E6; color: #D46119;
      padding: 2px 8px; border-radius: 6px; font-weight: 700;
    }

    /* Responsive */
    @media (max-width: 768px) {
      .login-brand { display: none; }
      .login-form-panel { width: 100%; padding: 24px 16px; }
      .login-logo-sm {
        display: block; margin: 0 auto 16px;
      }
      .login-logo-sm img {
        width: 60px; height: 60px; object-fit: contain;
        border-radius: 14px;
      }
      .login-card { padding: 28px 24px; }
    }
  `]
})
export class LoginComponent {
  private readonly authService = inject(AuthService);
  private readonly router      = inject(Router);
  readonly authStore           = inject(AuthStore);

  readonly showPassword = signal(false);
  readonly error        = signal<string | null>(null);

  form = inject(FormBuilder).group({
    username: ['', Validators.required],
    password: ['', [Validators.required, Validators.minLength(6)]]
  });

  togglePassword(): void {
    this.showPassword.update(v => !v);
  }

  onSubmit(): void {
    if (this.form.invalid) return;
    this.error.set(null);
    this.authStore.setLoading(true);

    this.authService.login({
      username: this.form.value.username!,
      password: this.form.value.password!
    }).subscribe({
      next: () => {
        this.authStore.setLoading(false);
        this.router.navigate(['/dashboard']);
      },
      error: (err) => {
        this.error.set(err.message ?? 'Invalid credentials');
        this.authStore.setLoading(false);
      }
    });
  }
}
