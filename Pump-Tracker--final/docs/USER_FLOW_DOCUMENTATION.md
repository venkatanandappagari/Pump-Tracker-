# USER FLOW DOCUMENTATION

## PumpTracker – Enterprise Geo-Fenced IoT Monitoring Platform

**Version:** 1.0.0  
**Last Updated:** April 2026

---

## Table of Contents

1. [User Journey by Role](#1-user-journey-by-role)
2. [Admin Workflow](#2-admin-workflow)
3. [Operator Workflow](#3-operator-workflow)
4. [Monitoring Workflow](#4-monitoring-workflow)
5. [Alert Handling Workflow](#5-alert-handling-workflow)
6. [Simulator Usage Workflow](#6-simulator-usage-workflow)

---

## 1. User Journey by Role

### Role Permissions Matrix

| Feature | SUPER_ADMIN | TENANT_ADMIN | OPERATOR | VIEWER |
|---------|:-----------:|:------------:|:--------:|:------:|
| View Dashboard | ✅ | ✅ | ✅ | ✅ |
| View Pump List | ✅ | ✅ | ✅ | ✅ |
| View Pump Detail | ✅ | ✅ | ✅ | ✅ |
| Create Pump | ✅ | ✅ | ✅ | ❌ |
| Update Pump Status | ✅ | ✅ | ✅ | ❌ |
| Delete Pump | ✅ | ✅ | ❌ | ❌ |
| View Geofences | ✅ | ✅ | ✅ | ✅ |
| Create/Edit/Delete Zone | ✅ | ✅ | ❌ | ❌ |
| View Alerts | ✅ | ✅ | ✅ | ✅ |
| Acknowledge Alert | ✅ | ✅ | ✅ | ❌ |
| Resolve Alert | ✅ | ✅ | ✅ | ❌ |
| Use Telemetry Feed | ✅ | ✅ | ✅ | ✅ |
| Use Pump Simulator | ✅ | ✅ | ✅ | ❌ |
| Use AI Chatbot | ✅ | ✅ | ✅ | ✅ |

### User Journey Overview

```
┌── VIEWER ─────────────────────────────────────┐
│  Login → Dashboard → View Pumps → View Alerts │
│  View Geofence Map → Telemetry Feed → Chatbot │
│  (Read-Only Experience)                        │
└────────────────────────────────────────────────┘

┌── OPERATOR ───────────────────────────────────────────┐
│  Everything VIEWER can do, PLUS:                       │
│  Create Pumps → Update Status → Acknowledge Alerts     │
│  Resolve Alerts → Run Pump Simulator                   │
│  (Operational Management)                              │
└────────────────────────────────────────────────────────┘

┌── TENANT_ADMIN ───────────────────────────────────────┐
│  Everything OPERATOR can do, PLUS:                     │
│  Create/Edit/Delete Zones → Delete Pumps               │
│  Full Tenant Configuration                             │
│  (Administrative Control)                              │
└────────────────────────────────────────────────────────┘

┌── SUPER_ADMIN ─────────────────────────────────────────┐
│  Everything TENANT_ADMIN can do, PLUS:                  │
│  Cross-tenant access → Platform-level management        │
│  (Platform Control)                                     │
└─────────────────────────────────────────────────────────┘
```

---

## 2. Admin Workflow

### 2.1 Initial System Configuration

```
Admin logs in with admin / Admin@123
        │
        ▼
Dashboard loads (overview of all metrics)
        │
        ▼
Step 1: Create Geofence Zones
        ├── Navigate to Geofences → Map View
        ├── Click "Create Zone"
        ├── Define zone boundary (polygon coordinates)
        ├── Set name, description, color
        ├── Save → Zone appears on map
        └── Repeat for each operational area
        │
        ▼
Step 2: Register Pump Stations
        ├── Navigate to Pumps → "Add Pump"
        ├── Enter station code (e.g., PS-NF-003)
        ├── Enter name, manufacturer, model, serial number
        ├── Set GPS coordinates (lat/lng)
        ├── Assign to a zone (dropdown)
        ├── Set initial status (OFFLINE/ONLINE)
        ├── Save → Pump appears in list and on map
        └── Repeat for each pump
        │
        ▼
Step 3: Configure Alert Rules
        ├── Alert rules are seeded in database
        ├── Rules define thresholds:
        │   ├── Pressure > 15 bar → CRITICAL
        │   ├── Pressure < 0.5 bar → WARNING
        │   ├── Temperature > 80°C → CRITICAL
        │   ├── Flow rate < 2 m³/h → WARNING
        │   └── Vibration > 2.5 g → EMERGENCY
        └── Modify via database if needed
        │
        ▼
Step 4: Verify Setup
        ├── Dashboard shows correct pump counts
        ├── Geofence map shows zones + pumps
        ├── Run simulator to test telemetry flow
        └── Verify alerts trigger correctly
```

### 2.2 Ongoing Admin Tasks

```
Daily Admin Operations:
├── Review Dashboard
│   ├── Check pump status distribution
│   ├── Monitor active/critical alert count
│   └── Review average pressure & flow metrics
│
├── Manage Pump Stations
│   ├── Add new pumps as they're installed
│   ├── Update status (ONLINE ↔ MAINTENANCE)
│   ├── Reassign pumps between zones
│   └── Remove decommissioned pumps
│
├── Manage Geofence Zones
│   ├── Adjust zone boundaries as needed
│   ├── Create new zones for expansion
│   └── Deactivate/delete obsolete zones
│
└── Review Alert History
    ├── Check unacknowledged alerts
    ├── Investigate recurring alerts
    └── Resolve cleared conditions
```

---

## 3. Operator Workflow

### 3.1 Daily Monitoring Routine

```
Operator logs in
        │
        ▼
Dashboard (/dashboard)
├── Quick scan of metrics:
│   ├── 🟢 Online pumps count
│   ├── 🔴 Fault pumps count
│   ├── ⚠️  Active alerts count
│   ├── 🚨 Critical alerts count
│   └── 📍 Pumps out of zone
│
├── If alerts are high → Navigate to Alerts
├── If faults detected → Navigate to Pump Detail
└── If all normal → Routine monitoring
```

### 3.2 Pump Status Management

```
Navigate to Pumps (/pumps)
        │
        ▼
Review pump list table:
├── Sort by status to see faults first
├── Click on a pump with FAULT status
│       │
│       ▼
│   Pump Detail (/pumps/:id)
│   ├── Review live telemetry charts
│   │   ├── Pressure trend
│   │   ├── Temperature spike?
│   │   ├── Vibration anomaly?
│   │   └── Power/voltage issues?
│   │
│   ├── Check alert history tab
│   │   └── What triggered the fault?
│   │
│   ├── Decision:
│   │   ├── Needs maintenance → Set MAINTENANCE
│   │   ├── Can restart → Set ONLINE
│   │   └── Hardware failure → Keep FAULT, escalate
│   │
│   └── Update Status:
│       PATCH /pumps/{id}/status?status=MAINTENANCE
```

### 3.3 New Pump Registration

```
Navigate to Pumps → "Add Pump" button
        │
        ▼
Fill Pump Form:
├── Station Code: PS-NF-003 (follow naming convention)
├── Name: North Field Pump Gamma
├── Manufacturer: Grundfos
├── Model: CR 64-3
├── Serial Number: GF-2026-003
├── Install Date: 2026-04-16
├── Latitude: 18.5350
├── Longitude: 73.8720
├── Zone: North Field Zone (dropdown)
├── Max Pressure: 16.0 bar
├── Max Flow Rate: 64.0 m³/h
├── Status: OFFLINE (initial)
        │
        ▼
Click "Save"
├── Backend validates unique station code
├── Creates JTS Point from coordinates
├── Assigns to selected zone
├── Returns created pump
        │
        ▼
Pump appears in list and on geofence map
```

---

## 4. Monitoring Workflow

### 4.1 Real-Time Pump Monitoring

```
Select pump from list or dashboard
        │
        ▼
Pump Detail Page loads:
┌──────────────────────────────────────────┐
│  Pump: North Field Pump Alpha            │
│  Code: PS-NF-001    Status: 🟢 ONLINE    │
│  Zone: North Field Zone                  │
│  Location: 18.5304°N, 73.8667°E         │
├──────────────────────────────────────────┤
│                                          │
│  📊 Live Telemetry Charts               │
│  ┌────────┐ ┌────────┐ ┌────────┐      │
│  │Pressure│ │  Temp  │ │  Flow  │      │
│  │ 12.5bar│ │ 42.8°C │ │45.2m³/h│      │
│  │  ╱╲╱╲  │ │  ─╱╲─  │ │ ╱╲╱─  │      │
│  │ ╱    ╲ │ │ ╱    ╲ │ │╱     ╲│      │
│  └────────┘ └────────┘ └────────┘      │
│  ┌────────┐ ┌────────┐ ┌────────┐      │
│  │Vibrate │ │Voltage │ │  RPM   │      │
│  │ 0.8 g  │ │ 398.5V │ │ 2950   │      │
│  └────────┘ └────────┘ └────────┘      │
│                                          │
│  WebSocket: Connected 🟢                │
│  Last Reading: 2 seconds ago             │
│                                          │
├──────────────────────────────────────────┤
│  📋 Alert History                        │
│  • No active alerts ✅                   │
└──────────────────────────────────────────┘
```

### 4.2 Geofence Monitoring

```
Navigate to Geofences → Map (/geofences/map)
        │
        ▼
Leaflet Map displays:
├── Zone polygons with colored boundaries
│   ├── 🔵 North Field Zone (blue)
│   ├── 🔴 South Industrial Zone (red)
│   └── 🟢 River Station Zone (green)
│
├── Pump markers inside zones
│   ├── 🟢 Green marker = In-zone, Online
│   ├── 🟡 Yellow marker = In-zone, Maintenance
│   ├── 🔴 Red marker = Out-of-zone / Fault
│   └── ⚫ Gray marker = Offline
│
├── Click on marker → Pump info popup
│   ├── Name, code, status
│   ├── Last telemetry timestamp
│   └── Link to pump detail
│
└── Visual detection of out-of-zone pumps
    └── Marker outside polygon boundary = breach
```

---

## 5. Alert Handling Workflow

### 5.1 Alert Discovery

```
Method 1: Dashboard notification
├── Dashboard shows active alert count
├── Critical count highlighted in red
└── Click count → Navigate to Alerts page

Method 2: Real-time WebSocket
├── While on any page with WS connection
├── Alert toast notification appears
├── Shows: severity, pump name, alert type
└── Click → Navigate to alert details

Method 3: Alert page polling
├── Navigate to Alerts (/alerts)
├── View paginated active alerts table
└── Sort by severity/time
```

### 5.2 Alert Triage & Resolution

```
Alert List (/alerts)
        │
        ▼
Review alert table:
┌──────┬────────────┬──────────┬──────────┬─────────┬──────────┐
│ ID   │ Pump       │ Type     │ Severity │ Time    │ Actions  │
├──────┼────────────┼──────────┼──────────┼─────────┼──────────┤
│ 12   │ PS-NF-001  │ OUT_OF   │🔴CRITICAL│ 5m ago  │ ACK | RES│
│      │            │ _ZONE    │          │         │          │
│ 11   │ PS-SI-001  │ HIGH_    │🟡WARNING │ 15m ago │ ACK | RES│
│      │            │ PRESSURE │          │         │          │
└──────┴────────────┴──────────┴──────────┴─────────┴──────────┘
        │
        ▼
Triage Decision Tree:
├── 🔴 EMERGENCY / CRITICAL
│   ├── Acknowledge immediately
│   ├── Investigate pump detail page
│   ├── Check telemetry for anomalies
│   ├── Take corrective action
│   │   ├── Set pump to MAINTENANCE
│   │   ├── Dispatch field team
│   │   └── Adjust thresholds if false alarm
│   └── Resolve alert when issue cleared
│
├── 🟡 WARNING
│   ├── Acknowledge
│   ├── Monitor for escalation
│   └── Resolve if transient
│
└── ℹ️  INFO
    └── Acknowledge and resolve
```

### 5.3 Alert Actions

**Acknowledge:**
```
Click "ACK" button on alert row
    │
    ▼
PATCH /api/v1/alerts/{id}/acknowledge
    │
    ▼
Alert updated:
├── acknowledged_at = current timestamp
├── acknowledged_by = current user
├── is_active = true (still active)
└── Visual: ACK badge shown on alert
```

**Resolve:**
```
Click "RESOLVE" button on alert row
    │
    ▼
PATCH /api/v1/alerts/{id}/resolve
    │
    ▼
Alert updated:
├── resolved_at = current timestamp
├── is_active = false (removed from active list)
├── Auto-acknowledged if not already
└── Alert moves to history
```

---

## 6. Simulator Usage Workflow

### 6.1 Pump Simulator

```
Navigate to Simulator (/simulator)
        │
        ▼
PumpSimulatorComponent loads:
┌──────────────────────────────────────────┐
│  🔧 Pump Simulator                      │
├──────────────────────────────────────────┤
│                                          │
│  Select Pump: [North Field Pump Alpha ▼] │
│                                          │
│  ── Sensor Configuration ──              │
│  Pressure:     [12.0] ±[2.0] bar        │
│  Flow Rate:    [45.0] ±[5.0] m³/h       │
│  Temperature:  [42.0] ±[3.0] °C         │
│  Vibration:    [0.8]  ±[0.2] g          │
│  Voltage:      [400]  ±[10]  V          │
│  Current:      [15.0] ±[2.0] A          │
│  Power:        [8.5]  ±[1.0] kW         │
│  RPM:          [2950] ±[50]             │
│                                          │
│  ── GPS Location ──                      │
│  Latitude:     [18.5304]                 │
│  Longitude:    [73.8667]                 │
│                                          │
│  Interval:     [5] seconds               │
│                                          │
│  [▶ Start Simulation]  [⏹ Stop]         │
│                                          │
│  Status: Running (42 readings sent)      │
│  Last: pressure=13.2, flow=44.8, ...    │
└──────────────────────────────────────────┘
```

### 6.2 Simulation Execution

```
Click "Start Simulation"
        │
        ▼
Timer starts (every N seconds):
        │
        ├──> Generate readings:
        │    pressure = base ± random(noise)
        │    flowRate = base ± random(noise)
        │    temperature = base ± random(noise)
        │    ... (all sensors)
        │
        ├──> POST /api/v1/telemetry/ingest
        │    {pumpStationId, pressure, flowRate, ...}
        │
        ├──> Backend processes:
        │    1. Persist to telemetry_readings
        │    2. Check geofence (ST_Contains)
        │    3. Broadcast via WebSocket
        │    4. Generate alert if out-of-zone
        │
        ├──> UI Updates (via WebSocket):
        │    ├── Pump detail charts update live
        │    ├── Dashboard stats refresh
        │    └── Alert list updates if breach
        │
        └──> Repeat until "Stop" clicked
```

### 6.3 Testing Out-of-Zone Detection

```
To test geofence breach:

1. Select pump assigned to North Field Zone
   (boundary: lat 18.52-18.54, lng 73.86-73.88)

2. Set GPS coordinates OUTSIDE zone:
   Latitude: 18.60 (outside 18.52-18.54 range)
   Longitude: 73.90 (outside 73.86-73.88 range)

3. Start simulation

4. Expected result:
   ├── inZone = false in telemetry response
   ├── CRITICAL alert generated: "Geofence Breach"
   ├── Alert appears in Alert List
   ├── Dashboard "Pumps Out of Zone" increments
   └── Map shows pump marker in red outside zone
```

### 6.4 Telemetry Feed View

```
Navigate to Telemetry (/telemetry)
        │
        ▼
TelemetrySimulatorComponent:
├── Live data grid showing recent readings
├── All pumps' latest telemetry
├── Real-time updates via WebSocket
├── Color-coded status indicators
│   ├── 🟢 Normal values
│   ├── 🟡 Near threshold
│   └── 🔴 Threshold exceeded
└── Sortable/filterable table
```

---

*Document generated for PumpTracker v1.0.0 — Enterprise Geo-Fenced IoT Monitoring Platform*
