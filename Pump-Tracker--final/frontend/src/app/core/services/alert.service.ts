import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { ApiResponse, PumpAlert, PageResponse } from '../models';

@Injectable({ providedIn: 'root' })
export class AlertService {
  private readonly api = inject(ApiService);

  getActive(tenantId: number, page = 0, size = 50): Observable<PageResponse<PumpAlert>> {
    return this.api.get<PageResponse<PumpAlert>>(`/alerts?tenantId=${tenantId}&page=${page}&size=${size}`);
  }

  getByPump(pumpId: number, page = 0, size = 20): Observable<PageResponse<PumpAlert>> {
    return this.api.get<PageResponse<PumpAlert>>(`/alerts/pump/${pumpId}?page=${page}&size=${size}`);
  }

  acknowledge(alertId: number): Observable<ApiResponse<void>> {
    return this.api.patch<ApiResponse<void>>(`/alerts/${alertId}/acknowledge`, {});
  }

  resolve(alertId: number): Observable<ApiResponse<void>> {
    return this.api.patch<ApiResponse<void>>(`/alerts/${alertId}/resolve`, {});
  }
}
