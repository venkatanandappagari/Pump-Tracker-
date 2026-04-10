import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { ApiResponse, Zone, PageResponse } from '../models';

@Injectable({ providedIn: 'root' })
export class ZoneService {
  private readonly api = inject(ApiService);

  getAll(page = 0, size = 50): Observable<ApiResponse<Zone[]>> {
    return this.api.get<ApiResponse<Zone[]>>(`/zones?page=${page}&size=${size}`);
  }

  getById(id: number): Observable<ApiResponse<Zone>> {
    return this.api.get<ApiResponse<Zone>>(`/zones/${id}`);
  }

  create(payload: Partial<Zone>): Observable<ApiResponse<Zone>> {
    return this.api.post<ApiResponse<Zone>>('/zones', payload);
  }

  delete(id: number): Observable<ApiResponse<void>> {
    return this.api.delete<ApiResponse<void>>(`/zones/${id}`);
  }

  findContaining(lat: number, lng: number): Observable<ApiResponse<Zone>> {
    return this.api.get<ApiResponse<Zone>>(`/zones/containing-point?lat=${lat}&lng=${lng}`);
  }
}
