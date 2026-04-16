import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { ApiResponse, TelemetryReading, TelemetryIngestRequest } from '../models';

@Injectable({ providedIn: 'root' })
export class TelemetryService {
  private readonly api = inject(ApiService);

  ingest(request: TelemetryIngestRequest): Observable<ApiResponse<TelemetryReading>> {
    return this.api.post<ApiResponse<TelemetryReading>>('/telemetry/ingest', request);
  }

  getLatest(pumpId: number): Observable<ApiResponse<TelemetryReading>> {
    return this.api.get<ApiResponse<TelemetryReading>>(`/telemetry/pump/${pumpId}/latest`);
  }

  getHistory(pumpId: number, page = 0, size = 60): Observable<ApiResponse<any>> {
    return this.api.get<ApiResponse<any>>(`/telemetry/pump/${pumpId}`, { page, size, sort: 'recordedAt,asc' });
  }
}
