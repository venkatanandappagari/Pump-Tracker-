// ─── API Response Wrapper ────────────────────────────────────────────────────
export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  errors?: Record<string, string>;
  timestamp: string;
  path?: string;
}

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
  first: boolean;
  last: boolean;
  empty: boolean;
}

// ─── Auth ────────────────────────────────────────────────────────────────────
export type UserRole = 'SUPER_ADMIN' | 'TENANT_ADMIN' | 'OPERATOR' | 'VIEWER';

export interface LoginRequest {
  username: string;
  password: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
  userId: number;
  username: string;
  email: string;
  fullName: string;
  role: UserRole;
  tenantId: number;
  tenantName: string;
  issuedAt: string;
}

// ─── Pump Stations ───────────────────────────────────────────────────────────
export type PumpStatus = 'ONLINE' | 'OFFLINE' | 'MAINTENANCE' | 'FAULT' | 'STANDBY';

export interface PumpStation {
  id: number;
  stationCode: string;
  name: string;
  description?: string;
  status: PumpStatus;
  manufacturer?: string;
  model?: string;
  serialNumber?: string;
  installDate?: string;
  latitude: number;
  longitude: number;
  maxPressure?: number;
  maxFlowRate?: number;
  tenantId: number;
  zoneId?: number;
  zoneName?: string;
  createdAt: string;
  updatedAt: string;
  latestTelemetry?: TelemetryReading;
}

export interface CreatePumpRequest {
  stationCode: string;
  name: string;
  description?: string;
  status: PumpStatus;
  manufacturer?: string;
  model?: string;
  serialNumber?: string;
  installDate?: string;
  latitude: number;
  longitude: number;
  maxPressure?: number;
  maxFlowRate?: number;
  zoneId?: number;
}

// ─── Telemetry ───────────────────────────────────────────────────────────────
export interface TelemetryReading {
  id?: number;
  pumpStationId: number;
  pumpStationCode: string;
  pumpStationName: string;
  recordedAt: string;
  pressure?: number;
  flowRate?: number;
  temperature?: number;
  vibration?: number;
  voltage?: number;
  current?: number;
  power?: number;
  rpm?: number;
  latitude?: number;
  longitude?: number;
  inZone: boolean;
}

export interface TelemetryIngestRequest {
  pumpStationId: number;
  recordedAt?: string;
  pressure?: number;
  flowRate?: number;
  temperature?: number;
  vibration?: number;
  voltage?: number;
  current?: number;
  power?: number;
  rpm?: number;
  latitude?: number;
  longitude?: number;
  rawPayload?: string;
}

// ─── Zones ───────────────────────────────────────────────────────────────────
export interface ZoneCoordinate {
  latitude: number;
  longitude: number;
}

export interface Zone {
  id: number;
  name: string;
  description?: string;
  color: string;
  zoneType?: string;
  active: boolean;
  tenantId: number;
  coordinates: ZoneCoordinate[];
  pumpCount: number;
  createdAt: string;
}

// ─── Alerts ──────────────────────────────────────────────────────────────────
export type AlertType =
  | 'OUT_OF_ZONE' | 'HIGH_PRESSURE' | 'LOW_PRESSURE' | 'HIGH_TEMPERATURE'
  | 'LOW_FLOW' | 'DEVICE_OFFLINE' | 'VIBRATION_ANOMALY' | 'POWER_FAULT';

export type AlertSeverity = 'INFO' | 'WARNING' | 'CRITICAL' | 'EMERGENCY';

export interface PumpAlert {
  id: number;
  pumpStationId: number;
  pumpStationCode: string;
  pumpStationName: string;
  type: AlertType;
  severity: AlertSeverity;
  title: string;
  message: string;
  metricValue?: number;
  thresholdValue?: number;
  latitude?: number;
  longitude?: number;
  triggeredAt: string;
  acknowledgedAt?: string;
  acknowledgedBy?: string;
  resolvedAt?: string;
  active: boolean;
}

// ─── Dashboard ───────────────────────────────────────────────────────────────
export interface DashboardStats {
  totalPumps: number;
  onlinePumps: number;
  offlinePumps: number;
  faultPumps: number;
  maintenancePumps: number;
  activeAlerts: number;
  criticalAlerts: number;
  totalZones: number;
  avgPressureBar: number;
  avgFlowRateM3h: number;
  pumpsOutOfZone: number;
}

// ─── WebSocket Messages ──────────────────────────────────────────────────────
export interface WsTelemetryMessage {
  pumpStationId: number;
  stationCode: string;
  stationName: string;
  recordedAt: string;
  pressure?: number;
  flowRate?: number;
  temperature?: number;
  vibration?: number;
  voltage?: number;
  current?: number;
  power?: number;
  rpm?: number;
  latitude?: number;
  longitude?: number;
  inZone: boolean;
  status: PumpStatus;
}

export interface WsAlertMessage {
  alertId: number;
  pumpStationId: number;
  stationCode: string;
  stationName: string;
  tenantId: number;
  type: AlertType;
  severity: AlertSeverity;
  title: string;
  message: string;
  latitude?: number;
  longitude?: number;
  triggeredAt: string;
}
