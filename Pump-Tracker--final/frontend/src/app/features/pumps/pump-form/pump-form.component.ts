import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { ReactiveFormsModule, FormBuilder, Validators, AbstractControl } from '@angular/forms';
import { PumpStore } from '../store/pump.store';
import { PumpService } from '../../../core/services/pump.service';
import { ZoneService } from '../../../core/services/zone.service';
import { PumpStatus, Zone } from '../../../core/models';

@Component({
  selector: 'app-pump-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
    <div class="pump-form-page">
      <div class="form-header">
        <a routerLink="/pumps" class="back-link">← Back to Pumps</a>
        <h1>{{ isEdit() ? 'Edit Pump Station' : 'Register New Pump Station' }}</h1>
      </div>

      <form class="form-card" [formGroup]="form" (ngSubmit)="submit()">

        <!-- Basic Info -->
        <div class="form-section">
          <h2>Station Identity</h2>
          <div class="field-row">
            <div class="field">
              <label>Station Name *</label>
              <input formControlName="name" placeholder="e.g. North Field Pump #1" />
              @if (fc('name').invalid && fc('name').touched) {
                <span class="error">Station name is required.</span>
              }
            </div>
            <div class="field">
              <label>Station Code *</label>
              <input formControlName="stationCode" placeholder="e.g. NF-001" />
              @if (fc('stationCode').invalid && fc('stationCode').touched) {
                <span class="error">Station code is required.</span>
              }
            </div>
            <div class="field">
              <label>Status *</label>
              <select formControlName="status">
                <option value="OFFLINE">Offline</option>
                <option value="ONLINE">Online</option>
                <option value="MAINTENANCE">Maintenance</option>
                <option value="FAULT">Fault</option>
                <option value="STANDBY">Standby</option>
              </select>
            </div>
          </div>
          <div class="field">
            <label>Description</label>
            <textarea formControlName="description" rows="3" placeholder="Optional description"></textarea>
          </div>
        </div>

        <!-- Location -->
        <div class="form-section">
          <h2>GPS Location</h2>
          <div class="field-row">
            <div class="field">
              <label>Latitude *</label>
              <input type="number" formControlName="latitude" step="0.000001" placeholder="e.g. 24.7136" />
              @if (fc('latitude').invalid && fc('latitude').touched) {
                <span class="error">Latitude must be between −90 and 90.</span>
              }
            </div>
            <div class="field">
              <label>Longitude *</label>
              <input type="number" formControlName="longitude" step="0.000001" placeholder="e.g. 46.6753" />
              @if (fc('longitude').invalid && fc('longitude').touched) {
                <span class="error">Longitude must be between −180 and 180.</span>
              }
            </div>
          </div>
          <p class="coord-hint">Coordinates set the pump's registered home position used for geofence evaluation.</p>
        </div>

        <!-- Zone Assignment -->
        <div class="form-section">
          <h2>Zone Assignment</h2>
          <div class="field">
            <label>Assign to Zone</label>
            <select formControlName="zoneId">
              <option [value]="null">— No Zone —</option>
              @for (zone of zones(); track zone.id) {
                <option [value]="zone.id">{{ zone.name }}</option>
              }
            </select>
            <span class="coord-hint">Assign this pump to a geofence zone for boundary monitoring.</span>
          </div>
        </div>

        <!-- Hardware -->
        <div class="form-section">
          <h2>Hardware Details</h2>
          <div class="field-row">
            <div class="field">
              <label>Manufacturer</label>
              <input formControlName="manufacturer" placeholder="e.g. Grundfos" />
            </div>
            <div class="field">
              <label>Model</label>
              <input formControlName="model" placeholder="e.g. CR 10-5" />
            </div>
            <div class="field">
              <label>Serial Number</label>
              <input formControlName="serialNumber" placeholder="e.g. SN-20240001" />
            </div>
          </div>
          <div class="field-row">
            <div class="field">
              <label>Install Date</label>
              <input type="date" formControlName="installDate" />
            </div>
            <div class="field">
              <label>Max Pressure (bar)</label>
              <input type="number" formControlName="maxPressure" min="0" step="0.1" placeholder="e.g. 10.0" />
            </div>
            <div class="field">
              <label>Max Flow Rate (m³/h)</label>
              <input type="number" formControlName="maxFlowRate" min="0" step="0.1" placeholder="e.g. 50.0" />
            </div>
          </div>
        </div>

        @if (error()) {
          <div class="form-error">{{ error() }}</div>
        }

        <div class="form-actions">
          <a routerLink="/pumps" class="btn-cancel">Cancel</a>
          <button type="submit" class="btn-submit" [disabled]="form.invalid || loading()">
            @if (loading()) { Saving… }
            @else { {{ isEdit() ? 'Save Changes' : 'Register Pump' }} }
          </button>
        </div>
      </form>
    </div>
  `,
  styles: [`
    .pump-form-page { max-width: 960px; }
    .form-header { margin-bottom: 24px; }
    .back-link { color: #888; text-decoration: none; font-size: 0.875rem; display: inline-block; margin-bottom: 10px; font-weight: 600; }
    .back-link:hover { color: #D46119; }
    h1 { font-size: 1.4rem; font-weight: 800; color: #1F1F1F; margin: 0; }
    .form-card { background: #fff; border: 1px solid rgba(0,0,0,0.08); border-radius: 18px; padding: 36px; box-shadow: 0 4px 20px rgba(0,0,0,0.06); }
    .form-section { border-bottom: 1px solid rgba(0,0,0,0.06); padding-bottom: 24px; margin-bottom: 24px; }
    .form-section:last-of-type { border-bottom: none; }
    h2 { font-size: 0.78rem; font-weight: 700; color: #888; text-transform: uppercase; letter-spacing: 0.08em; margin: 0 0 16px; }
    .field-row { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 16px; }
    .field { display: flex; flex-direction: column; gap: 6px; margin-bottom: 4px; }
    label { font-size: 0.78rem; color: #555; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; }
    input, textarea, select {
      background: #fff; border: 1.5px solid rgba(0,0,0,0.14); border-radius: 14px;
      color: #1F1F1F; padding: 12px 16px; font-size: 0.9rem; outline: none;
      transition: border-color 0.2s, box-shadow 0.2s; width: 100%; box-sizing: border-box;
    }
    input:focus, textarea:focus, select:focus { border-color: #D46119; box-shadow: 0 0 0 3px rgba(212,97,25,0.12); }
    textarea { resize: vertical; font-family: inherit; }
    .error { color: #B30D0D; font-size: 0.75rem; font-weight: 600; }
    .coord-hint { font-size: 0.78rem; color: #888; margin: 8px 0 0; }
    .form-error { background: rgba(179,13,13,0.06); color: #B30D0D; border: 1px solid rgba(179,13,13,0.2); border-radius: 12px; padding: 12px 16px; font-size: 0.875rem; margin-bottom: 16px; font-weight: 600; }
    .form-actions { display: flex; justify-content: flex-end; gap: 12px; margin-top: 24px; }
    .btn-cancel { display: inline-flex; align-items: center; padding: 10px 24px; border-radius: 14px; background: #fff; border: 1.5px solid rgba(0,0,0,0.12); color: #555; text-decoration: none; font-weight: 700; font-size: 0.9rem; transition: all 0.2s; }
    .btn-cancel:hover { background: rgba(212,97,25,0.06); border-color: rgba(212,97,25,0.3); color: #D46119; }
    .btn-submit { padding: 12px 28px; border-radius: 14px; background: #D46119; color: #fff; font-weight: 700; font-size: 0.9rem; border: none; cursor: pointer; transition: all 0.2s; }
    .btn-submit:hover:not(:disabled) { background: #B84F0F; transform: translateY(-1px); box-shadow: 0 6px 20px rgba(212,97,25,0.3); }
    .btn-submit:disabled { opacity: 0.5; cursor: not-allowed; }
  `]
})
export class PumpFormComponent implements OnInit {
  private readonly fb        = inject(FormBuilder);
  private readonly router    = inject(Router);
  private readonly pumps     = inject(PumpService);
  private readonly zoneSvc   = inject(ZoneService);
  readonly pumpStore         = inject(PumpStore);

  readonly isEdit  = signal(false);
  readonly loading = signal(false);
  readonly error   = signal<string | null>(null);
  readonly zones   = signal<Zone[]>([]);

  readonly form = this.fb.group({
    name:         ['', Validators.required],
    stationCode:  ['', Validators.required],
    description:  [''],
    status:       ['OFFLINE' as PumpStatus, Validators.required],
    latitude:     [null as number | null, [Validators.required, Validators.min(-90), Validators.max(90)]],
    longitude:    [null as number | null, [Validators.required, Validators.min(-180), Validators.max(180)]],
    zoneId:       [null as number | null],
    manufacturer: [''],
    model:        [''],
    serialNumber: [''],
    installDate:  ['' as string | null],
    maxPressure:  [null as number | null],
    maxFlowRate:  [null as number | null],
  });

  fc(name: string): AbstractControl {
    return this.form.get(name)!;
  }

  ngOnInit(): void {
    // Load zones for dropdown
    this.zoneSvc.getAll().subscribe({
      next: res => this.zones.set(Array.isArray(res.data) ? res.data : (res.data as any)?.content ?? []),
      error: () => this.zones.set([])
    });

    // Patch form if editing
    const pump = this.pumpStore.selected();
    if (pump) {
      this.isEdit.set(true);
      this.form.patchValue({
        name:         pump.name,
        stationCode:  pump.stationCode,
        description:  pump.description ?? '',
        status:       pump.status,
        latitude:     pump.latitude,
        longitude:    pump.longitude,
        zoneId:       pump.zoneId ?? null,
        manufacturer: pump.manufacturer ?? '',
        model:        pump.model ?? '',
        serialNumber: pump.serialNumber ?? '',
        installDate:  pump.installDate ?? '',
        maxPressure:  pump.maxPressure ?? null,
        maxFlowRate:  pump.maxFlowRate ?? null,
      });
    }
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    const v = this.form.getRawValue();
    const payload = {
      name:         v.name!,
      stationCode:  v.stationCode!,
      description:  v.description || undefined,
      status:       (v.status ?? 'OFFLINE') as PumpStatus,
      latitude:     v.latitude!,
      longitude:    v.longitude!,
      zoneId:       v.zoneId ? Number(v.zoneId) : undefined,
      manufacturer: v.manufacturer || undefined,
      model:        v.model || undefined,
      serialNumber: v.serialNumber || undefined,
      installDate:  v.installDate || undefined,
      maxPressure:  v.maxPressure ?? undefined,
      maxFlowRate:  v.maxFlowRate ?? undefined,
    };
    this.pumps.create(payload).subscribe({
      next: () => this.router.navigate(['/pumps']),
      error: (err: any) => {
        this.error.set(err?.error?.message ?? err?.message ?? 'Failed to save pump station.');
        this.loading.set(false);
      }
    });
  }
}

