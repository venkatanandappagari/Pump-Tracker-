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
      <!-- Background particles -->
      <div class="bg-grid"></div>

      <div class="login-card">
        <div class="login-header">
          <div class="login-logo">
            <svg viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="10" stroke="#38bdf8" stroke-width="1.5"/>
              <path d="M12 6v6l4 2" stroke="#38bdf8" stroke-width="1.5" stroke-linecap="round"/>
            </svg>
          </div>
          <h1>Pump Tracker</h1>
          <p>Enterprise Geo-Fenced IoT Platform</p>
        </div>

        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="login-form">
          <div class="field-group">
            <label for="username">Username or Email</label>
            <input
              id="username"
              type="text"
              formControlName="username"
              placeholder="admin@demo-corp.com"
              autocomplete="username"
              [class.invalid]="form.get('username')?.invalid && form.get('username')?.touched"
            />
            @if (form.get('username')?.invalid && form.get('username')?.touched) {
              <span class="field-error">Username is required</span>
            }
          </div>

          <div class="field-group">
            <label for="password">Password</label>
            <div class="password-wrap">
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
            }
          </button>
        </form>

        <p class="login-hint">Demo: <code>admin / Admin&#64;123</code></p>
      </div>
    </div>
  `,
  styles: [`
    .login-page {
      min-height: 100vh;
      background: #0f172a;
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
      overflow: hidden;
    }
    .bg-grid {
      position: absolute; inset: 0;
      background-image: linear-gradient(rgba(56,189,248,0.05) 1px, transparent 1px),
                        linear-gradient(90deg, rgba(56,189,248,0.05) 1px, transparent 1px);
      background-size: 48px 48px;
    }
    .login-card {
      position: relative;
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 20px;
      padding: 40px;
      width: 100%;
      max-width: 420px;
      box-shadow: 0 25px 50px rgba(0,0,0,0.4);
    }
    .login-header { text-align: center; margin-bottom: 32px; }
    .login-logo svg {
      width: 56px; height: 56px;
      margin: 0 auto 16px;
      display: block;
      filter: drop-shadow(0 0 12px rgba(56,189,248,0.5));
    }
    .login-header h1 { font-size: 1.5rem; font-weight: 800; color: #f1f5f9; margin: 0 0 4px; }
    .login-header p { font-size: 0.85rem; color: #64748b; margin: 0; }
    .login-form { display: flex; flex-direction: column; gap: 20px; }
    .field-group { display: flex; flex-direction: column; gap: 6px; }
    label { font-size: 0.8rem; font-weight: 600; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.05em; }
    input {
      background: #0f172a;
      border: 1px solid #334155;
      border-radius: 10px;
      padding: 12px 16px;
      color: #e2e8f0;
      font-size: 0.9rem;
      outline: none;
      transition: border-color 0.15s;
    }
    input:focus { border-color: #0ea5e9; box-shadow: 0 0 0 3px rgba(14,165,233,0.15); }
    input.invalid { border-color: #ef4444; }
    .field-error { font-size: 0.75rem; color: #ef4444; }
    .password-wrap { position: relative; }
    .password-wrap input { width: 100%; box-sizing: border-box; padding-right: 44px; }
    .toggle-pw {
      position: absolute; right: 12px; top: 50%; transform: translateY(-50%);
      border: none; background: none; color: #64748b; cursor: pointer;
    }
    .toggle-pw svg { width: 18px; height: 18px; display: block; }
    .login-error {
      display: flex; align-items: center; gap: 8px;
      padding: 12px 16px; background: rgba(239,68,68,0.1);
      border: 1px solid rgba(239,68,68,0.3); border-radius: 10px;
      color: #f87171; font-size: 0.85rem;
    }
    .login-btn {
      padding: 14px;
      background: linear-gradient(135deg, #0ea5e9, #6366f1);
      color: white;
      border: none;
      border-radius: 10px;
      font-size: 0.95rem;
      font-weight: 700;
      cursor: pointer;
      transition: opacity 0.15s, transform 0.1s;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
    }
    .login-btn:hover:not(:disabled) { opacity: 0.9; transform: translateY(-1px); }
    .login-btn:disabled { opacity: 0.5; cursor: not-allowed; }
    .spinner {
      width: 16px; height: 16px; border-radius: 50%;
      border: 2px solid rgba(255,255,255,0.3);
      border-top-color: white;
      animation: spin 0.7s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    .login-hint { text-align: center; color: #475569; font-size: 0.8rem; margin-top: 16px; }
    .login-hint code { background: #0f172a; padding: 2px 6px; border-radius: 4px; color: #38bdf8; }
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
