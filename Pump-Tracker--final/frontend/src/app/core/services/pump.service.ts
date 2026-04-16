import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { ApiResponse, PageResponse, PumpStation, CreatePumpRequest, PumpStatus } from '../models';

@Injectable({ providedIn: 'root' })
export class PumpService {
  private readonly api = inject(ApiService);

  getAll(page = 0, size = 20, sort = 'name'): Observable<ApiResponse<PageResponse<PumpStation>>> {
    return this.api.get('/pumps', { page, size, sort });
  }

  getById(id: number): Observable<ApiResponse<PumpStation>> {
    return this.api.get(`/pumps/${id}`);
  }

  create(request: CreatePumpRequest): Observable<ApiResponse<PumpStation>> {
    return this.api.post('/pumps', request);
  }

  updateStatus(id: number, status: PumpStatus): Observable<ApiResponse<PumpStation>> {
    return this.api.patch(`/pumps/${id}/status`, undefined, { status });
  }

  delete(id: number): Observable<ApiResponse<void>> {
    return this.api.delete(`/pumps/${id}`);
  }

  getPumpsOutsideZone(): Observable<ApiResponse<PumpStation[]>> {
    return this.api.get('/pumps/out-of-zone');
  }
}
