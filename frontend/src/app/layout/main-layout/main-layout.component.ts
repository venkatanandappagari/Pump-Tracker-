import { Component, inject, OnInit, OnDestroy, effect } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthStore } from '../../core/services/auth.store';
import { TelemetryWebSocketService } from '../../core/services/telemetry-websocket.service';
import { AlertStore } from '../../features/alerts/store/alert.store';
import { PumpStore } from '../../features/pumps/store/pump.store';
import { ChatbotComponent } from '../../shared/components/chatbot/chatbot.component';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, CommonModule, ChatbotComponent],
  template: `
    <div class="app-shell">
      <!-- ── Sidebar ─────────────────────────────────────────── -->
      <aside class="sidebar" [class.collapsed]="sidebarCollapsed">
        <div class="sidebar-logo">
          <img src="assets/logo.png" class="logo-icon" alt="PumpTracker Logo" />
          @if (!sidebarCollapsed) {
            <span class="logo-text">PumpTracker</span>
          }
        </div>

        <nav class="sidebar-nav">
          <a routerLink="/dashboard" routerLinkActive="active" class="nav-item">
            <svg viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="7" height="7" rx="1" stroke="currentColor" stroke-width="1.5"/><rect x="14" y="3" width="7" height="7" rx="1" stroke="currentColor" stroke-width="1.5"/><rect x="3" y="14" width="7" height="7" rx="1" stroke="currentColor" stroke-width="1.5"/><rect x="14" y="14" width="7" height="7" rx="1" stroke="currentColor" stroke-width="1.5"/></svg>
            @if (!sidebarCollapsed) { <span>Dashboard</span> }
          </a>
          <a routerLink="/pumps" routerLinkActive="active" class="nav-item">
            <svg viewBox="0 0 24 24" fill="none"><path d="M12 22V12M12 12L8 16M12 12L16 16" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="12" cy="8" r="4" stroke="currentColor" stroke-width="1.5"/></svg>
            @if (!sidebarCollapsed) { <span>Pump Stations</span> }
          </a>
          <a routerLink="/geofences" routerLinkActive="active" class="nav-item">
            <svg viewBox="0 0 24 24" fill="none"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" stroke="currentColor" stroke-width="1.5"/><circle cx="12" cy="9" r="2.5" stroke="currentColor" stroke-width="1.5"/></svg>
            @if (!sidebarCollapsed) { <span>Geofences</span> }
          </a>
          <a routerLink="/alerts" routerLinkActive="active" class="nav-item">
            <svg viewBox="0 0 24 24" fill="none"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" stroke="currentColor" stroke-width="1.5"/><line x1="12" y1="9" x2="12" y2="13" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="12" cy="17" r="0.5" fill="currentColor" stroke="currentColor"/></svg>
            @if (!sidebarCollapsed) {
              <span>Alerts</span>
              @if (alertStore.unread() > 0) {
                <span class="badge badge-danger">{{ alertStore.unread() }}</span>
              }
            }
          </a>
          <a routerLink="/telemetry" routerLinkActive="active" class="nav-item">
            <svg viewBox="0 0 24 24" fill="none"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>
            @if (!sidebarCollapsed) { <span>Telemetry Feed</span> }
          </a>
          <a routerLink="/simulator" routerLinkActive="active" class="nav-item">
            <svg viewBox="0 0 24 24" fill="none">
              <rect x="2" y="3" width="4" height="18" rx="2" stroke="currentColor" stroke-width="1.5"/>
              <rect x="10" y="7" width="4" height="14" rx="2" stroke="currentColor" stroke-width="1.5"/>
              <rect x="18" y="11" width="4" height="10" rx="2" stroke="currentColor" stroke-width="1.5"/>
            </svg>
            @if (!sidebarCollapsed) { <span>Pump Simulator</span> }
          </a>
        </nav>

        <div class="sidebar-footer">
          <button class="nav-item" (click)="logout()">
            <svg viewBox="0 0 24 24" fill="none"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><polyline points="16 17 21 12 16 7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><line x1="21" y1="12" x2="9" y2="12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
            @if (!sidebarCollapsed) { <span>Logout</span> }
          </button>
        </div>
      </aside>

      <!-- ── Main content ─────────────────────────────────────── -->
      <main class="main-content">
        <!-- Topbar -->
        <header class="topbar">
          <button class="icon-btn" (click)="sidebarCollapsed = !sidebarCollapsed" title="Toggle sidebar">
            <svg viewBox="0 0 24 24" fill="none"><line x1="3" y1="6" x2="21" y2="6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="3" y1="12" x2="21" y2="12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="3" y1="18" x2="21" y2="18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
          </button>

          <div class="topbar-right">
            <!-- WebSocket connection indicator -->
            <span class="ws-badge" [class]="'ws-' + wsService.connectionState().toLowerCase()">
              <span class="ws-dot"></span>
              {{ wsService.connectionState() }}
            </span>

            <div class="user-chip">
              <span class="user-avatar">{{ authStore.displayName().charAt(0).toUpperCase() }}</span>
              <span class="user-name">{{ authStore.displayName() }}</span>
              <span class="user-role">{{ authStore.role() }}</span>
            </div>
          </div>
        </header>

        <!-- Page content via router -->
        <div class="page-content">
          <router-outlet />
        </div>
      </main>

      <!-- ── Floating Chatbot ──────────────────────────────────── -->
      <app-chatbot />
    </div>
  `,
  styles: [`
    .app-shell {
      display: flex;
      height: 100vh;
      background: #F0DEBB;
      color: #1F1F1F;
      font-family: 'Inter', 'Manrope', system-ui, sans-serif;
    }
    .sidebar {
      width: 260px;
      min-width: 260px;
      background: #247E81;
      display: flex;
      flex-direction: column;
      transition: width 0.25s ease, min-width 0.25s ease;
      box-shadow: 4px 0 24px rgba(0,0,0,0.08);
    }
    .sidebar.collapsed { width: 68px; min-width: 68px; }
    .sidebar-logo {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 22px 18px;
      border-bottom: 1px solid rgba(255,255,255,0.12);
    }
    .logo-icon { width: 36px; height: 36px; flex-shrink: 0; object-fit: contain; border-radius: 10px; background: rgba(255,255,255,0.15); padding: 4px; }
    .logo-text { font-size: 1.15rem; font-weight: 800; color: #fff; white-space: nowrap; letter-spacing: -0.02em; }
    .sidebar-nav { flex: 1; padding: 16px 10px; display: flex; flex-direction: column; gap: 4px; }
    .nav-item {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 11px 14px;
      border-radius: 12px;
      color: rgba(255,255,255,0.75);
      text-decoration: none;
      cursor: pointer;
      border: none;
      background: none;
      width: 100%;
      font-size: 0.875rem;
      font-weight: 600;
      transition: background 0.2s, color 0.2s, transform 0.15s;
    }
    .nav-item svg { width: 20px; height: 20px; flex-shrink: 0; }
    .nav-item:hover { background: rgba(255,255,255,0.12); color: #fff; }
    .nav-item.active { background: #D46119; color: #fff; box-shadow: 0 4px 14px rgba(212,97,25,0.35); }
    .badge { padding: 2px 8px; border-radius: 99px; font-size: 0.68rem; font-weight: 700; margin-left: auto; }
    .badge-danger { background: #B30D0D; color: white; }
    .sidebar-footer { padding: 12px 10px; border-top: 1px solid rgba(255,255,255,0.12); }
    .main-content { flex: 1; display: flex; flex-direction: column; overflow: hidden; }
    .topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 24px;
      height: 64px;
      background: #fff;
      border-bottom: 1px solid rgba(0,0,0,0.08);
      flex-shrink: 0;
      box-shadow: 0 2px 8px rgba(0,0,0,0.04);
    }
    .icon-btn {
      display: flex; align-items: center; justify-content: center;
      width: 38px; height: 38px; border-radius: 10px; border: 1.5px solid rgba(0,0,0,0.1);
      background: #fff; color: #555; cursor: pointer;
      transition: background 0.15s, border-color 0.15s;
    }
    .icon-btn:hover { background: rgba(212,97,25,0.08); border-color: rgba(212,97,25,0.3); color: #D46119; }
    .icon-btn svg { width: 18px; height: 18px; }
    .topbar-right { display: flex; align-items: center; gap: 16px; }
    .ws-badge {
      display: flex; align-items: center; gap: 6px;
      padding: 5px 14px; border-radius: 99px; font-size: 0.72rem; font-weight: 700;
      background: rgba(28,122,176,0.1); color: #1C7AB0;
      text-transform: uppercase; letter-spacing: 0.03em;
    }
    .ws-badge.ws-connected { background: rgba(26,158,94,0.1); color: #1A9E5E; }
    .ws-badge.ws-error, .ws-badge.ws-disconnected { background: rgba(179,13,13,0.08); color: #B30D0D; }
    .ws-dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; animation: pulse 2s infinite; }
    @keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.4; } }
    .user-chip { display: flex; align-items: center; gap: 10px; }
    .user-avatar {
      width: 34px; height: 34px; border-radius: 50%; background: #247E81;
      color: white; display: flex; align-items: center; justify-content: center;
      font-weight: 700; font-size: 0.85rem;
    }
    .user-name { font-size: 0.875rem; font-weight: 600; color: #1F1F1F; }
    .user-role { font-size: 0.68rem; padding: 3px 10px; background: rgba(36,126,129,0.08); border-radius: 99px; color: #247E81; font-weight: 700; }
    .page-content { flex: 1; overflow-y: auto; padding: 28px; }

    @media (max-width: 768px) {
      .sidebar { position: fixed; z-index: 100; height: 100vh; }
      .sidebar.collapsed { width: 0; min-width: 0; overflow: hidden; }
      .page-content { padding: 16px; }
    }
  `]
})
export class MainLayoutComponent implements OnInit, OnDestroy {
  readonly authStore  = inject(AuthStore);
  readonly wsService  = inject(TelemetryWebSocketService);
  readonly alertStore = inject(AlertStore);
  readonly pumpStore  = inject(PumpStore);

  sidebarCollapsed = false;

  ngOnInit(): void {
    this.wsService.connect();

    const tenantId = this.authStore.tenantId();
    if (tenantId) {
      this.alertStore.loadActive(tenantId);
      // Subscribe to tenant-wide alert stream
      this.wsService.subscribeTenantAlerts(tenantId).subscribe(msg => {
        this.alertStore.prependAlert(msg);
      });
    }
  }

  logout(): void {
    this.wsService.disconnect();
    this.authStore.clearAuth();
  }

  ngOnDestroy(): void {
    this.wsService.disconnect();
  }
}
