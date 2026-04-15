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
      background: #0f172a;
      color: #e2e8f0;
      font-family: 'Inter', system-ui, sans-serif;
    }
    .sidebar {
      width: 240px;
      min-width: 240px;
      background: #1e293b;
      border-right: 1px solid #334155;
      display: flex;
      flex-direction: column;
      transition: width 0.2s ease, min-width 0.2s ease;
    }
    .sidebar.collapsed { width: 64px; min-width: 64px; }
    .sidebar-logo {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 20px 16px;
      border-bottom: 1px solid #334155;
    }
    .logo-icon { width: 32px; height: 32px; flex-shrink: 0; object-fit: contain; border-radius: 6px; }
    .logo-text { font-size: 1.1rem; font-weight: 700; color: #f1f5f9; white-space: nowrap; }
    .sidebar-nav { flex: 1; padding: 12px 8px; display: flex; flex-direction: column; gap: 4px; }
    .nav-item {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 12px;
      border-radius: 8px;
      color: #94a3b8;
      text-decoration: none;
      cursor: pointer;
      border: none;
      background: none;
      width: 100%;
      font-size: 0.875rem;
      font-weight: 500;
      transition: background 0.15s, color 0.15s;
    }
    .nav-item svg { width: 20px; height: 20px; flex-shrink: 0; }
    .nav-item:hover { background: #334155; color: #e2e8f0; }
    .nav-item.active { background: #0ea5e9; color: #fff; }
    .badge { padding: 2px 7px; border-radius: 99px; font-size: 0.7rem; font-weight: 700; margin-left: auto; }
    .badge-danger { background: #ef4444; color: white; }
    .sidebar-footer { padding: 12px 8px; border-top: 1px solid #334155; }
    .main-content { flex: 1; display: flex; flex-direction: column; overflow: hidden; }
    .topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 20px;
      height: 64px;
      background: #1e293b;
      border-bottom: 1px solid #334155;
      flex-shrink: 0;
    }
    .icon-btn {
      display: flex; align-items: center; justify-content: center;
      width: 36px; height: 36px; border-radius: 8px; border: none;
      background: #334155; color: #94a3b8; cursor: pointer;
    }
    .icon-btn svg { width: 18px; height: 18px; }
    .topbar-right { display: flex; align-items: center; gap: 16px; }
    .ws-badge {
      display: flex; align-items: center; gap: 6px;
      padding: 4px 12px; border-radius: 99px; font-size: 0.75rem; font-weight: 600;
      background: #1e3a5f; color: #7dd3fc;
    }
    .ws-badge.ws-connected { background: #14532d; color: #4ade80; }
    .ws-badge.ws-error, .ws-badge.ws-disconnected { background: #450a0a; color: #f87171; }
    .ws-dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; animation: pulse 2s infinite; }
    @keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.4; } }
    .user-chip { display: flex; align-items: center; gap: 8px; }
    .user-avatar {
      width: 32px; height: 32px; border-radius: 50%; background: #0ea5e9;
      color: white; display: flex; align-items: center; justify-content: center;
      font-weight: 700; font-size: 0.85rem;
    }
    .user-name { font-size: 0.875rem; font-weight: 600; color: #f1f5f9; }
    .user-role { font-size: 0.7rem; padding: 2px 8px; background: #334155; border-radius: 99px; color: #94a3b8; }
    .page-content { flex: 1; overflow-y: auto; padding: 24px; }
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
