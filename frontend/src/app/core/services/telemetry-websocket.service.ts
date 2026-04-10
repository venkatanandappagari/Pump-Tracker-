import { Injectable, inject, OnDestroy, signal } from '@angular/core';
import { Client, StompSubscription, IMessage } from '@stomp/stompjs';
import { Subject, Observable } from 'rxjs';
import { filter, map } from 'rxjs/operators';
import { environment } from '@env/environment';
import { AuthStore } from './auth.store';
import { WsTelemetryMessage, WsAlertMessage } from '../models';

export type WsConnectionState = 'CONNECTING' | 'CONNECTED' | 'DISCONNECTED' | 'ERROR';

@Injectable({ providedIn: 'root' })
export class TelemetryWebSocketService implements OnDestroy {
  private readonly authStore = inject(AuthStore);

  private client!: Client;
  private readonly subscriptions = new Map<string, StompSubscription>();
  private readonly messageSubject = new Subject<{ topic: string; payload: unknown }>();

  // ── Reactive connection state (Signal) ────────────────────────────────
  readonly connectionState = signal<WsConnectionState>('DISCONNECTED');

  connect(): void {
    if (this.client?.connected) return;

    this.connectionState.set('CONNECTING');

    this.client = new Client({
      webSocketFactory: () => {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const SockJS = require('sockjs-client');
        return new SockJS(environment.wsEndpoint) as WebSocket;
      },
      connectHeaders: {
        Authorization: `Bearer ${this.authStore.getAccessToken() ?? ''}`,
      },
      heartbeatIncoming: 25000,
      heartbeatOutgoing: 25000,
      reconnectDelay: 5000,

      onConnect: () => {
        this.connectionState.set('CONNECTED');
        console.log('[WS] Connected to broker');
      },
      onDisconnect: () => {
        this.connectionState.set('DISCONNECTED');
        console.warn('[WS] Disconnected');
      },
      onStompError: (frame) => {
        this.connectionState.set('ERROR');
        console.error('[WS] STOMP error:', frame);
      },
    });

    this.client.activate();
  }

  disconnect(): void {
    this.client?.deactivate();
    this.subscriptions.clear();
  }

  // ── Telemetry stream for a specific pump ─────────────────────────────

  subscribeTelemetry(pumpId: number): Observable<WsTelemetryMessage> {
    return this.subscribeToTopic<WsTelemetryMessage>(`/topic/telemetry/${pumpId}`);
  }

  // ── Alert stream for a tenant ─────────────────────────────────────────

  subscribeTenantAlerts(tenantId: number): Observable<WsAlertMessage> {
    return this.subscribeToTopic<WsAlertMessage>(`/topic/alerts/${tenantId}`);
  }

  subscribePumpAlerts(pumpId: number): Observable<WsAlertMessage> {
    return this.subscribeToTopic<WsAlertMessage>(`/topic/alerts/pump/${pumpId}`);
  }

  // ── Generic topic subscription ────────────────────────────────────────

  private subscribeToTopic<T>(topic: string): Observable<T> {
    if (!this.subscriptions.has(topic) && this.client?.connected) {
      const sub = this.client.subscribe(topic, (msg: IMessage) => {
        try {
          this.messageSubject.next({ topic, payload: JSON.parse(msg.body) });
        } catch {
          console.error('[WS] Failed to parse message:', msg.body);
        }
      });
      this.subscriptions.set(topic, sub);
    }

    return this.messageSubject.asObservable().pipe(
      filter(m => m.topic === topic),
      map(m => m.payload as T)
    );
  }

  unsubscribe(topic: string): void {
    this.subscriptions.get(topic)?.unsubscribe();
    this.subscriptions.delete(topic);
  }

  ngOnDestroy(): void {
    this.disconnect();
    this.messageSubject.complete();
  }
}
