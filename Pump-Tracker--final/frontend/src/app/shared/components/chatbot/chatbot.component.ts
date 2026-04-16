import {
  Component, inject, signal, computed,
  ViewChild, ElementRef, AfterViewChecked,
  ChangeDetectionStrategy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PumpStore } from '../../../features/pumps/store/pump.store';
import { PumpStation } from '../../../core/models';

// ─── Message model ────────────────────────────────────────────────────────────
interface ChatMessage {
  from:    'user' | 'bot';
  text:    string;
  html?:   string;   // bot may return rich HTML
  time:    string;
}

// ─── Intent tokens ────────────────────────────────────────────────────────────
type Intent =
  | 'GREET'
  | 'STATUS_ALL'
  | 'STATUS_PUMP'
  | 'TURN_ON'
  | 'TURN_OFF'
  | 'TEMPERATURE'
  | 'PRESSURE'
  | 'RPM'
  | 'FLOW'
  | 'VIBRATION'
  | 'VOLTAGE'
  | 'GPS_STATUS'
  | 'GPS_LOCATION'
  | 'HOW_ADJUST'
  | 'HOW_SEND'
  | 'HOW_TOGGLE'
  | 'COUNT'
  | 'FAULT'
  | 'HELP'
  | 'UNKNOWN';

@Component({
  selector: 'app-chatbot',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule],
  template: `
<!-- ── Floating button ─────────────────────────────────────────────────── -->
<button class="chat-fab" (click)="toggleOpen()" [class.fab-open]="open()"
        title="Pump Tracker Assistant">
  @if (open()) {
    <svg viewBox="0 0 24 24" fill="none" width="22"><line x1="18" y1="6" x2="6" y2="18" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/><line x1="6" y1="6" x2="18" y2="18" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/></svg>
  } @else {
    <svg viewBox="0 0 24 24" fill="none" width="22">
      <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"
            stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="9"  cy="10" r="1.2" fill="#fff"/>
      <circle cx="12" cy="10" r="1.2" fill="#fff"/>
      <circle cx="15" cy="10" r="1.2" fill="#fff"/>
    </svg>
    @if (unread() > 0) {
      <span class="fab-badge">{{ unread() }}</span>
    }
  }
</button>

<!-- ── Chat panel ──────────────────────────────────────────────────────── -->
@if (open()) {
  <div class="chat-panel">

    <!-- header -->
    <div class="chat-header">
      <div class="chat-header-left">
        <div class="bot-avatar">
          <svg viewBox="0 0 24 24" fill="none" width="18">
            <circle cx="12" cy="12" r="10" stroke="#247E81" stroke-width="1.5"/>
            <path d="M12 6v6l4 2" stroke="#247E81" stroke-width="1.5" stroke-linecap="round"/>
          </svg>
        </div>
        <div>
          <span class="chat-title">Pump Assistant</span>
          <span class="chat-online">● Online</span>
        </div>
      </div>
      <button class="chat-close" (click)="toggleOpen()">
        <svg viewBox="0 0 24 24" fill="none" width="16"><line x1="18" y1="6" x2="6" y2="18" stroke="#64748b" stroke-width="2" stroke-linecap="round"/><line x1="6" y1="6" x2="18" y2="18" stroke="#64748b" stroke-width="2" stroke-linecap="round"/></svg>
      </button>
    </div>

    <!-- messages -->
    <div class="chat-messages" #messagesContainer>
      @for (msg of messages(); track $index) {
        <div class="msg-row" [class.msg-user]="msg.from === 'user'" [class.msg-bot]="msg.from === 'bot'">
          @if (msg.from === 'bot') {
            <div class="msg-avatar-sm">
              <svg viewBox="0 0 24 24" fill="none" width="13"><circle cx="12" cy="12" r="10" stroke="#247E81" stroke-width="1.5"/><path d="M12 6v6l4 2" stroke="#247E81" stroke-width="1.5" stroke-linecap="round"/></svg>
            </div>
          }
          <div class="msg-bubble">
            @if (msg.html) {
              <span [innerHTML]="msg.html"></span>
            } @else {
              {{ msg.text }}
            }
            <span class="msg-time">{{ msg.time }}</span>
          </div>
        </div>
      }
      @if (typing()) {
        <div class="msg-row msg-bot">
          <div class="msg-avatar-sm">
            <svg viewBox="0 0 24 24" fill="none" width="13"><circle cx="12" cy="12" r="10" stroke="#247E81" stroke-width="1.5"/><path d="M12 6v6l4 2" stroke="#247E81" stroke-width="1.5" stroke-linecap="round"/></svg>
          </div>
          <div class="msg-bubble typing-bubble">
            <span class="dot"></span><span class="dot"></span><span class="dot"></span>
          </div>
        </div>
      }
    </div>

    <!-- quick chips -->
    <div class="quick-chips">
      @for (chip of quickChips; track chip) {
        <button class="chip" (click)="sendChip(chip)">{{ chip }}</button>
      }
    </div>

    <!-- input bar -->
    <div class="chat-input-row">
      <input class="chat-input"
             [(ngModel)]="draft"
             (keydown.enter)="send()"
             placeholder="Ask about pumps…"
             maxlength="200"
             autocomplete="off"/>
      <button class="send-btn" (click)="send()" [disabled]="!draft.trim()">
        <svg viewBox="0 0 24 24" fill="none" width="16">
          <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"
                stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </button>
    </div>

  </div>
}
  `,
  styles: [`
    /* ── FAB ────────────────────────────────────────── */
    :host {
      position: fixed; bottom: 28px; right: 28px;
      z-index: 9999; font-family: inherit;
    }

    .chat-fab {
      width: 56px; height: 56px; border-radius: 50%; border: none;
      background: #D46119;
      color: #fff; display: flex; align-items: center; justify-content: center;
      cursor: pointer; box-shadow: 0 4px 20px rgba(212,97,25,.35);
      transition: transform .2s, box-shadow .2s;
      position: relative;
    }
    .chat-fab:hover { transform: scale(1.08); box-shadow: 0 6px 26px rgba(212,97,25,.5); }
    .fab-open { background: #B30D0D; }
    .fab-badge {
      position: absolute; top: -4px; right: -4px;
      min-width: 18px; height: 18px; padding: 0 4px;
      background: #B30D0D; color: #fff; border-radius: 99px;
      font-size: .65rem; font-weight: 800;
      display: flex; align-items: center; justify-content: center;
      border: 2px solid #F0DEBB;
    }

    /* ── Panel ──────────────────────────────────────── */
    .chat-panel {
      position: fixed; bottom: 96px; right: 28px;
      width: 370px; max-height: 560px;
      background: #FFFFFF; border: 1px solid rgba(0,0,0,.10);
      border-radius: 20px; display: flex; flex-direction: column;
      box-shadow: 0 16px 48px rgba(0,0,0,.12);
      overflow: hidden;
      animation: slideUp .22s ease-out;
    }
    @keyframes slideUp {
      from { opacity:0; transform: translateY(16px) scale(.97); }
      to   { opacity:1; transform: translateY(0) scale(1); }
    }

    /* ── Header ─────────────────────────────────────── */
    .chat-header {
      display: flex; align-items: center; justify-content: space-between;
      padding: 14px 16px;
      background: #247E81;
      border-bottom: 1px solid rgba(0,0,0,.08);
    }
    .chat-header-left { display: flex; align-items: center; gap: 10px; }
    .bot-avatar {
      width: 34px; height: 34px; border-radius: 50%;
      background: rgba(255,255,255,.15); border: 1px solid rgba(255,255,255,.25);
      display: flex; align-items: center; justify-content: center;
    }
    .bot-avatar svg circle, .bot-avatar svg path { stroke: #fff; }
    .chat-title { display: block; font-size: .9rem; font-weight: 800; color: #fff; }
    .chat-online { display: block; font-size: .68rem; color: rgba(255,255,255,.75); }
    .chat-close {
      background: none; border: none; cursor: pointer; padding: 4px;
      border-radius: 6px; display: flex; align-items: center;
      transition: background .15s;
    }
    .chat-close:hover { background: rgba(255,255,255,.15); }
    .chat-close svg line { stroke: rgba(255,255,255,.7); }

    /* ── Messages ───────────────────────────────────── */
    .chat-messages {
      flex: 1; overflow-y: auto; padding: 14px 12px;
      display: flex; flex-direction: column; gap: 10px;
      min-height: 0; max-height: 340px;
      background: #FAFAF7;
      scrollbar-width: thin; scrollbar-color: #d4d4d4 transparent;
    }
    .msg-row {
      display: flex; gap: 7px; align-items: flex-end;
    }
    .msg-user { flex-direction: row-reverse; }
    .msg-avatar-sm {
      width: 24px; height: 24px; border-radius: 50%; flex-shrink: 0;
      background: rgba(36,126,129,.08); border: 1px solid rgba(36,126,129,.2);
      display: flex; align-items: center; justify-content: center; margin-bottom: 2px;
    }
    .msg-bubble {
      max-width: 80%; padding: 9px 13px; border-radius: 14px;
      font-size: .82rem; line-height: 1.5; position: relative;
    }
    .msg-bot  .msg-bubble {
      background: #FFFFFF; color: #334155; border-radius: 4px 14px 14px 14px;
      border: 1px solid rgba(0,0,0,.08);
      box-shadow: 0 1px 4px rgba(0,0,0,.04);
    }
    .msg-user .msg-bubble {
      background: #D46119;
      color: #fff; border-radius: 14px 4px 14px 14px;
    }
    .msg-time {
      display: block; font-size: .6rem; opacity: .5; margin-top: 3px; text-align: right;
    }

    /* typing indicator */
    .typing-bubble {
      display: flex; align-items: center; gap: 4px; padding: 10px 14px;
    }
    .dot {
      width: 7px; height: 7px; background: #247E81; border-radius: 50%;
      animation: bounce .9s infinite;
    }
    .dot:nth-child(2) { animation-delay: .15s; }
    .dot:nth-child(3) { animation-delay: .30s; }
    @keyframes bounce { 0%,80%,100%{transform:translateY(0)} 40%{transform:translateY(-6px)} }

    /* ── Quick chips ────────────────────────────────── */
    .quick-chips {
      display: flex; gap: 6px; flex-wrap: wrap;
      padding: 8px 12px; border-top: 1px solid rgba(0,0,0,.06);
      background: #FFFFFF;
    }
    .chip {
      padding: 4px 10px; border-radius: 99px; border: 1px solid rgba(0,0,0,.10);
      background: #F8F4EE; color: #64748b; font-size: .7rem; font-weight: 600;
      cursor: pointer; transition: all .15s; white-space: nowrap;
    }
    .chip:hover { background: rgba(36,126,129,.08); color: #247E81; border-color: #247E81; }

    /* ── Input ──────────────────────────────────────── */
    .chat-input-row {
      display: flex; gap: 8px; padding: 10px 12px;
      border-top: 1px solid rgba(0,0,0,.06); background: #FFFFFF;
    }
    .chat-input {
      flex: 1; background: #F8F4EE; border: 1px solid rgba(0,0,0,.10);
      border-radius: 10px; color: #1e293b; font-size: .82rem;
      padding: 8px 12px; outline: none; transition: border .15s;
    }
    .chat-input::placeholder { color: #94a3b8; }
    .chat-input:focus { border-color: #D46119; }
    .send-btn {
      width: 36px; height: 36px; border-radius: 10px; border: none;
      background: #D46119;
      color: #fff; display: flex; align-items: center; justify-content: center;
      cursor: pointer; flex-shrink: 0; transition: opacity .15s, background .15s;
    }
    .send-btn:hover { background: #c0570f; }
    .send-btn:disabled { opacity: .4; cursor: not-allowed; }

    /* rich HTML in bot messages */
    .msg-bubble :global(strong) { color: #247E81; }
    .msg-bubble :global(.tag-ok)    { color:#1A9E5E; font-weight:700; }
    .msg-bubble :global(.tag-warn)  { color:#D46119; font-weight:700; }
    .msg-bubble :global(.tag-err)   { color:#B30D0D; font-weight:700; }
    .msg-bubble :global(.tag-val)   { color:#6B4F9B; font-weight:800; font-family:monospace; }
    .msg-bubble :global(ul)         { margin:4px 0 0 16px; padding:0; }
    .msg-bubble :global(li)         { margin:2px 0; }
  `]
})
export class ChatbotComponent implements AfterViewChecked {
  private readonly pumpStore = inject(PumpStore);

  @ViewChild('messagesContainer') private messagesEl!: ElementRef<HTMLDivElement>;

  readonly open    = signal(false);
  readonly typing  = signal(false);
  readonly unread  = signal(0);
  readonly messages = signal<ChatMessage[]>([
    this.botHtml(
      `👋 Hi! I'm your <strong>Pump Tracker Assistant</strong>.<br>Ask me about pump status, temperature, pressure, GPS, or how to use the simulator!`
    )
  ]);

  draft = '';

  readonly quickChips = [
    'All pump status',
    'How many pumps?',
    'Any faults?',
    'How to adjust values?',
    'How to send telemetry?',
    'GPS status'
  ];

  private shouldScroll = false;

  // ─────────────────────────────────────────────────────────────────────────
  toggleOpen(): void {
    this.open.update(v => !v);
    if (this.open()) {
      this.unread.set(0);
      this.shouldScroll = true;
    }
  }

  sendChip(text: string): void {
    this.draft = text;
    this.send();
  }

  send(): void {
    const text = this.draft.trim();
    if (!text) return;
    this.draft = '';

    // append user message
    this.messages.update(m => [...m, this.userMsg(text)]);
    this.shouldScroll = true;

    // show typing indicator then respond
    this.typing.set(true);
    setTimeout(() => {
      this.typing.set(false);
      const reply = this.respond(text);
      this.messages.update(m => [...m, reply]);
      this.shouldScroll = true;
      if (!this.open()) this.unread.update(n => n + 1);
    }, 600 + Math.random() * 400);
  }

  ngAfterViewChecked(): void {
    if (this.shouldScroll && this.messagesEl) {
      const el = this.messagesEl.nativeElement;
      el.scrollTop = el.scrollHeight;
      this.shouldScroll = false;
    }
  }

  // ── NLP + response engine ─────────────────────────────────────────────────
  private respond(input: string): ChatMessage {
    const q      = input.toLowerCase();
    const pumps  = this.pumpStore.pumps();
    const intent = this.detectIntent(q);
    const named  = this.extractPumpName(q, pumps);

    switch (intent) {

      case 'GREET':
        return this.botMsg(`Hello! 👋 I'm here to help. Ask me about pump status, sensor readings, GPS, or how to use the simulator controls!`);

      case 'COUNT':
        return this.botHtml(
          `There are currently <span class="tag-val">${pumps.length}</span> pump stations registered:<br>
           <ul>${pumps.map(p => `<li><strong>${p.name}</strong> — <span class="${this.statusCls(p.status)}">${p.status}</span></li>`).join('')}</ul>`
        );

      case 'STATUS_ALL':
        return this.buildStatusAll(pumps);

      case 'STATUS_PUMP':
        return named
          ? this.buildStatusOne(named)
          : this.botMsg(`Which pump? Try asking "status of North Field Gamma" or "show pump PS-NF-003".`);

      case 'FAULT':
        return this.buildFaults(pumps);

      case 'TURN_ON':
        return this.botHtml(
          `To turn a pump <span class="tag-ok">ON</span>: go to <strong>/simulator</strong>, find the pump card, and click the <strong>OFF → ON</strong> toggle button in the top-right of the card. The card will glow blue when active. ⚡`
        );

      case 'TURN_OFF':
        return this.botHtml(
          `To turn a pump <span class="tag-err">OFF</span>: go to <strong>/simulator</strong>, find the pump card, and click the <strong>ON → OFF</strong> toggle. The card dims and greyscale when off. Sending telemetry is disabled while off.`
        );

      case 'TEMPERATURE':
        if (named?.latestTelemetry?.temperature != null) {
          const t = named.latestTelemetry.temperature;
          const cls = t > 50 ? 'tag-err' : t > 40 ? 'tag-warn' : 'tag-ok';
          return this.botHtml(`🌡 <strong>${named.name}</strong> temperature: <span class="${cls} tag-val">${t.toFixed(1)} °C</span>${t > 50 ? ' — ⚠️ HIGH! Check cooling system.' : t > 40 ? ' — slightly elevated.' : ' — normal range.'}`);
        }
        return named
          ? this.botMsg(`No recent telemetry available for ${named.name}. Use the simulator to ingest a reading first.`)
          : this.botMsg(`To check temperature: visit the <strong>Pump Detail</strong> page for any pump and look at the live graph, or use /simulator to send a reading.`);

      case 'PRESSURE':
        if (named?.latestTelemetry?.pressure != null) {
          const p = named.latestTelemetry.pressure;
          const cls = p > 12 ? 'tag-err' : p > 9 ? 'tag-warn' : 'tag-ok';
          return this.botHtml(`⬆ <strong>${named.name}</strong> pressure: <span class="${cls} tag-val">${p.toFixed(2)} bar</span>${p > 12 ? ' — ⚠️ HIGH PRESSURE alert!' : p > 9 ? ' — elevated, monitor closely.' : ' — within normal range.'}`);
        }
        return named
          ? this.botMsg(`No recent telemetry for ${named.name}. Ingest a reading via the simulator.`)
          : this.botMsg(`Pressure data is shown on the Pump Detail page. Normal range is 4–9 bar. Above 12 bar triggers a HIGH_PRESSURE alert.`);

      case 'RPM':
        if (named?.latestTelemetry?.rpm != null) {
          const r = named.latestTelemetry.rpm;
          return this.botHtml(`⚙ <strong>${named.name}</strong> RPM: <span class="tag-val">${r}</span> rpm. Typical operating range is 1000–2000 rpm.`);
        }
        return named
          ? this.botMsg(`No RPM data for ${named.name} yet.`)
          : this.botMsg(`RPM is visible on the Pump Detail graph. Typical range: 1000–2000 rpm. You can adjust it via the ⚙ RPM bar in the simulator.`);

      case 'FLOW':
        if (named?.latestTelemetry?.flowRate != null) {
          const f = named.latestTelemetry.flowRate;
          const cls = f < 5 ? 'tag-warn' : 'tag-ok';
          return this.botHtml(`↘ <strong>${named.name}</strong> flow rate: <span class="${cls} tag-val">${f.toFixed(1)} m³/h</span>${f < 5 ? ' — LOW FLOW, check for blockage.' : ' — normal.'}`);
        }
        return named
          ? this.botMsg(`No flow data for ${named.name} yet.`)
          : this.botMsg(`Flow rate is shown in the Pump Detail telemetry graph. Low flow (< 5 m³/h) may indicate a blockage or pump fault.`);

      case 'VIBRATION':
        if (named?.latestTelemetry?.vibration != null) {
          const v = named.latestTelemetry.vibration;
          const cls = v > 10 ? 'tag-err' : v > 5 ? 'tag-warn' : 'tag-ok';
          return this.botHtml(`〜 <strong>${named.name}</strong> vibration: <span class="${cls} tag-val">${v.toFixed(2)} mm/s</span>${v > 10 ? ' — ⚠️ Abnormal vibration! Check for mechanical fault.' : v > 5 ? ' — elevated, monitor.' : ' — normal.'}`);
        }
        return named
          ? this.botMsg(`No vibration data for ${named.name} yet.`)
          : this.botMsg(`Vibration is monitored in mm/s. Above 10 mm/s triggers a VIBRATION_ANOMALY alert. Adjust via the 〜 bar in the simulator.`);

      case 'VOLTAGE':
        if (named?.latestTelemetry?.voltage != null) {
          return this.botHtml(`⚡ <strong>${named.name}</strong> voltage: <span class="tag-val">${named.latestTelemetry.voltage.toFixed(1)} V</span>. Normal supply is ~415 V three-phase.`);
        }
        return this.botMsg(`Supply voltage is typically 415 V (3-phase). The simulator uses 415 V automatically when sending telemetry.`);

      case 'GPS_STATUS':
        if (named) {
          return this.botHtml(
            `📡 <strong>${named.name}</strong> GPS: <span class="tag-ok">Active</span><br>
             Lat <span class="tag-val">${named.latitude?.toFixed(5)}</span>, Lon <span class="tag-val">${named.longitude?.toFixed(5)}</span><br>
             Zone: <strong>${named.zoneName ?? 'Unassigned'}</strong><br>
             In the simulator you can click the GPS chip to toggle between OK / LOST mode.`
          );
        }
        return this.botHtml(
          `📡 All pump GPS chips are shown on the Geofence Map at <strong>/geofences</strong>. In the Pump Simulator at <strong>/simulator</strong>, click the <strong>GPS OK / GPS LOST</strong> chip on any card to toggle the sensor state. LOST pumps send lat/lon = 0,0.`
        );

      case 'GPS_LOCATION':
        if (named) {
          return this.botHtml(
            `📍 <strong>${named.name}</strong> is located at:<br>
             Latitude: <span class="tag-val">${named.latitude?.toFixed(6)}</span><br>
             Longitude: <span class="tag-val">${named.longitude?.toFixed(6)}</span><br>
             Zone: <strong>${named.zoneName ?? 'Unassigned'}</strong><br>
             View it on the <strong>/geofences</strong> map!`
          );
        }
        return this.botHtml(
          `All pump locations are visible on the <strong>Geofence Map</strong> at <strong>/geofences</strong>. Each pump marker shows its live GPS coordinates. Click a marker to see station details.`
        );

      case 'HOW_ADJUST':
        return this.botHtml(
          `🎚 <strong>How to adjust sensor values in the simulator:</strong><br>
           <ul>
             <li>Go to <strong>/simulator</strong></li>
             <li>Each pump card shows 5 equalizer bars: 🌡 Temp, ⬆ Pressure, ⚙ RPM, ↘ Flow, 〜 Vibration</li>
             <li><strong>Click and drag</strong> a bar up/down to set the value</li>
             <li>Works with touch on mobile too</li>
             <li>The numeric value updates live as you drag</li>
           </ul>`
        );

      case 'HOW_SEND':
        return this.botHtml(
          `📤 <strong>How to send telemetry:</strong><br>
           <ul>
             <li>Open <strong>/simulator</strong></li>
             <li>Make sure the pump is turned <span class="tag-ok">ON</span></li>
             <li>Adjust bars to desired values</li>
             <li>Click the blue <strong>Send Telemetry</strong> button</li>
             <li>A ✓ <span class="tag-ok">Telemetry ingested</span> message confirms success</li>
             <li>Data immediately appears on the Pump Detail graph</li>
           </ul>`
        );

      case 'HOW_TOGGLE':
        return this.botHtml(
          `🔘 <strong>Toggle pump ON / OFF:</strong><br>
           In the <strong>/simulator</strong>, each card has an <strong>ON / OFF button</strong> in the top-right corner.<br>
           • <span class="tag-ok">ON</span> — pump is active, bars are live, telemetry can be sent<br>
           • <span class="tag-err">OFF</span> — card dims, Send Telemetry is disabled<br>
           This does NOT affect the actual pump status in the database — it's simulator-only.`
        );

      case 'HELP':
        return this.botHtml(
          `🤖 <strong>I can help you with:</strong><br>
           <ul>
             <li>📊 Pump status — "status of all pumps"</li>
             <li>🌡 Sensor values — "temperature of Gamma pump"</li>
             <li>⚡ Turn on/off — "how to turn pump on"</li>
             <li>📡 GPS — "GPS status", "where is pump Alpha"</li>
             <li>🎚 Simulator help — "how to adjust values", "how to send telemetry"</li>
             <li>🚨 Faults — "any faults?", "which pumps are down?"</li>
           </ul>
           Just type your question naturally!`
        );

      default:
        return this.botHtml(
          `🤔 I'm not sure about that. Try asking:<br>
           <ul>
             <li>"Status of all pumps"</li>
             <li>"Temperature of pump Alpha"</li>
             <li>"How to adjust values?"</li>
             <li>"Any pump faults?"</li>
             <li>"Where is pump Gamma?"</li>
           </ul>
           Or type <strong>help</strong> for a full list.`
        );
    }
  }

  // ── Intent detection ───────────────────────────────────────────────────────
  private detectIntent(q: string): Intent {
    if (/\b(hi|hello|hey|good\s*(morning|afternoon|evening)|greet)\b/.test(q)) return 'GREET';
    if (/\b(help|what can you|what do you|commands?)\b/.test(q)) return 'HELP';
    if (/\bhow\s+many\b/.test(q) || /\bcount\b/.test(q) || /\btotal\s+pump/.test(q)) return 'COUNT';
    if (/\bfault|down|offline|broken|fail|error|alarm\b/.test(q)) return 'FAULT';
    if (/\b(status|state|health|condition)\b/.test(q) && !/specific|single/.test(q)) {
      // if user names a specific pump → STATUS_PUMP
      return this.pumpStore.pumps().some(p => q.includes(p.name.toLowerCase()) || q.includes(p.stationCode.toLowerCase()))
        ? 'STATUS_PUMP' : 'STATUS_ALL';
    }
    if (/\b(on|start|enable|activate|power\s*on)\b/.test(q) && /\b(turn|switch|set|put)\b/.test(q)) return 'TURN_ON';
    if (/\b(off|stop|disable|deactivate|power\s*off)\b/.test(q) && /\b(turn|switch|set|put)\b/.test(q)) return 'TURN_OFF';
    if (/\btoggle\b/.test(q)) return 'HOW_TOGGLE';
    if (/\b(temp|temperature|heat|hot|cool|thermal)\b/.test(q)) return 'TEMPERATURE';
    if (/\b(pressure|psi|bar|high.?press|low.?press)\b/.test(q)) return 'PRESSURE';
    if (/\b(rpm|rotation|speed|spin)\b/.test(q)) return 'RPM';
    if (/\b(flow|inflow|outflow|litre|liter|cubic|m3|volume)\b/.test(q)) return 'FLOW';
    if (/\b(vibrat|vib|shake|tremor|oscillat)\b/.test(q)) return 'VIBRATION';
    if (/\b(voltage|volt|power|watt|current|ampere|amp)\b/.test(q)) return 'VOLTAGE';
    if (/\b(gps|sensor|signal|satellite|location|coordinate|lat|lon|where|position)\b/.test(q)) {
      return /\b(where|location|lat|lon|coordinate|position|place|map)\b/.test(q) ? 'GPS_LOCATION' : 'GPS_STATUS';
    }
    if (/\b(adjust|drag|bar|equalizer|change|set|modify|configure|value)\b/.test(q)) return 'HOW_ADJUST';
    if (/\b(send|ingest|submit|push|transmit|upload)\b/.test(q)) return 'HOW_SEND';
    if (/\ball|list|show|every|each/.test(q)) return 'STATUS_ALL';
    return 'UNKNOWN';
  }

  // ── Extract pump by name or code ──────────────────────────────────────────
  private extractPumpName(q: string, pumps: PumpStation[]): PumpStation | null {
    return pumps.find(p =>
      q.includes(p.name.toLowerCase()) ||
      q.includes(p.stationCode.toLowerCase()) ||
      q.includes((p.name.split(' ').pop() ?? '').toLowerCase())  // last word e.g. "Gamma"
    ) ?? null;
  }

  // ── Rich responses ────────────────────────────────────────────────────────
  private buildStatusAll(pumps: PumpStation[]): ChatMessage {
    if (pumps.length === 0) return this.botMsg(`No pumps loaded yet. Make sure you're logged in and the backend is running.`);
    const rows = pumps.map(p =>
      `<li><strong>${p.stationCode}</strong> ${p.name} — <span class="${this.statusCls(p.status)}">${p.status}</span>` +
      (p.latestTelemetry ? ` | 🌡 ${p.latestTelemetry.temperature?.toFixed(1) ?? '—'}°C ⬆ ${p.latestTelemetry.pressure?.toFixed(1) ?? '—'} bar` : '') +
      `</li>`
    ).join('');
    return this.botHtml(`📊 <strong>All ${pumps.length} pump stations:</strong><ul>${rows}</ul>`);
  }

  private buildStatusOne(pump: PumpStation): ChatMessage {
    const t = pump.latestTelemetry;
    return this.botHtml(
      `📌 <strong>${pump.name}</strong> (${pump.stationCode})<br>
       Status: <span class="${this.statusCls(pump.status)}">${pump.status}</span><br>
       Zone: <strong>${pump.zoneName ?? 'Unassigned'}</strong><br>
       ${pump.manufacturer ? `Model: <strong>${pump.manufacturer} ${pump.model ?? ''}</strong><br>` : ''}
       ${t ? `🌡 Temp: <span class="tag-val">${t.temperature?.toFixed(1) ?? '—'} °C</span> &nbsp;
              ⬆ Pressure: <span class="tag-val">${t.pressure?.toFixed(2) ?? '—'} bar</span> &nbsp;
              ↘ Flow: <span class="tag-val">${t.flowRate?.toFixed(1) ?? '—'} m³/h</span> &nbsp;
              ⚙ RPM: <span class="tag-val">${t.rpm ?? '—'}</span>` : 'No recent telemetry. Use the simulator to send a reading!'}`
    );
  }

  private buildFaults(pumps: PumpStation[]): ChatMessage {
    const bad = pumps.filter(p => p.status === 'FAULT' || p.status === 'OFFLINE' || p.status === 'MAINTENANCE');
    if (bad.length === 0) return this.botHtml(`✅ <span class="tag-ok">All pumps are healthy!</span> No faults or offline stations detected.`);
    const rows = bad.map(p => `<li><strong>${p.name}</strong> — <span class="${this.statusCls(p.status)}">${p.status}</span></li>`).join('');
    return this.botHtml(`🚨 <strong>${bad.length} pump(s) need attention:</strong><ul>${rows}</ul>Check the <strong>Alert Centre</strong> at /alerts for active alarms.`);
  }

  // ── Helpers ───────────────────────────────────────────────────────────────
  private statusCls(status: string): string {
    switch (status) {
      case 'ONLINE':      return 'tag-ok';
      case 'STANDBY':     return 'tag-ok';
      case 'FAULT':       return 'tag-err';
      case 'OFFLINE':     return 'tag-err';
      case 'MAINTENANCE': return 'tag-warn';
      default:            return '';
    }
  }

  private now(): string {
    return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  private botMsg(text: string): ChatMessage {
    return { from: 'bot', text, time: this.now() };
  }

  private botHtml(html: string): ChatMessage {
    return { from: 'bot', text: '', html, time: this.now() };
  }

  private userMsg(text: string): ChatMessage {
    return { from: 'user', text, time: this.now() };
  }
}
