import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { 
  Radio, 
  Loader2, 
  RefreshCw,
  MapPin,
  Maximize2,
} from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

import { routesApi, vehiclesApi } from '../../services/api';
import { fetchRouteStreetGeometry } from '../../services/osrm';
import type { BackendRoute, BackendRouteStop, VehicleRecord } from '../../types';

// Distinct color palette per driver / vehicle route
const ROUTE_PALETTE = [
  { primary: '#2563eb', dark: '#1e40af', light: '#93c5fd', label: 'Azul' },      // Azul
  { primary: '#ec4899', dark: '#be185d', light: '#f9a8d4', label: 'Rosa' },      // Rosa
  { primary: '#10b981', dark: '#047857', light: '#6ee7b7', label: 'Verde' },     // Esmeralda
  { primary: '#f59e0b', dark: '#b45309', light: '#fcd34d', label: 'Ámbar' },     // Ámbar
  { primary: '#8b5cf6', dark: '#5b21b6', light: '#c4b5fd', label: 'Violeta' },   // Violeta
  { primary: '#06b6d4', dark: '#0e7490', light: '#67e8f9', label: 'Cian' },      // Cian
  { primary: '#f97316', dark: '#c2410c', light: '#fdba74', label: 'Naranja' },   // Naranja
  { primary: '#6366f1', dark: '#3730a3', light: '#a5b4fc', label: 'Índigo' },    // Índigo
];

export interface RouteMapPreviewProps {
  mode?: 'fleet-only' | 'routes';
}

// Custom Map Markers
const isVehicleLive = (v: VehicleRecord): boolean => {
  const lat = Number(v.currentLat);
  const lng = Number(v.currentLng);
  return isFinite(lat) && isFinite(lng) && lat !== 0 && lng !== 0;
};

const createLiveTruckIcon = (
  plate: string,
  speedKmh?: number,
  isLive = false,
  isSelected = false,
  driverLabel?: string,
  customColor?: string,
) => {
  const bg = customColor || (isSelected ? '#f59e0b' : isLive ? '#059669' : '#0284c7');
  return L.divIcon({
    className: 'rf-live-truck-marker',
    html: `
      <div style="position: relative; display: flex; flex-direction: column; align-items: center; cursor: pointer; transition: transform 0.2s;">
        <div style="background-color: ${bg}; color: #ffffff; padding: 3px 8px; border-radius: 8px; font-size: 11px; font-weight: 700; font-family: monospace; display: flex; align-items: center; gap: 5px; box-shadow: 0 4px 14px rgba(0,0,0,0.35); border: ${isSelected ? '2.5px solid #fde047' : '2px solid #ffffff'}; white-space: nowrap;">
          <span style="display: inline-block; width: 7px; height: 7px; border-radius: 50%; background: ${isLive ? '#34d399' : '#ffffff'}; box-shadow: 0 0 8px ${isLive ? '#34d399' : '#ffffff'};"></span>
          <span>${driverLabel ? `${driverLabel} · ` : ''}${plate}</span>
          ${isLive ? `<span style="background: rgba(255,255,255,0.25); padding: 1px 4px; border-radius: 4px; font-size: 9px; font-weight: 800;">EN VIVO</span>` : ''}
          ${speedKmh != null && speedKmh > 0 ? `<span style="opacity: 0.9; font-size: 9px;">${speedKmh}km/h</span>` : ''}
        </div>
        <div style="width: 0; height: 0; border-left: 5px solid transparent; border-right: 5px solid transparent; border-top: 6px solid ${bg};"></div>
      </div>`,
    iconSize: [140, 34],
    iconAnchor: [70, 34],
    popupAnchor: [0, -34],
  });
};

const createWarehouseMarkerIcon = (name: string) =>
  L.divIcon({
    className: 'rf-wh-marker',
    html: `
      <div style="background-color: #0f172a; color: #38bdf8; width: 30px; height: 30px; border-radius: 8px; display: flex; align-items: center; justify-content: center; border: 2px solid #38bdf8; box-shadow: 0 4px 10px rgba(0,0,0,0.4);" title="${name}">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
          <polyline points="9 22 9 12 15 12 15 22"/>
        </svg>
      </div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -15],
  });

const createStopMarkerIcon = (sequence: number, status: string, routeColor = '#2563eb') => {
  const isDelivered = status === 'delivered';
  const isFailed = status === 'failed';
  const bgColor = routeColor;
  const borderColor = isFailed ? '#ef4444' : '#ffffff';
  const content = isDelivered ? '✓' : isFailed ? '!' : `${sequence}`;

  return L.divIcon({
    className: 'rf-live-stop-marker',
    html: `
      <div style="background-color: ${bgColor}; color: #ffffff; width: 24px; height: 24px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-family: monospace; font-size: 10px; font-weight: 700; border: 2.5px solid ${borderColor}; box-shadow: 0 2px 8px rgba(0,0,0,0.35); opacity: ${isDelivered ? '0.88' : '1'};">
        ${content}
      </div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    popupAnchor: [0, -12],
  });
};

function LiveMapController({
  focusCenter,
  allCoordinates,
  resetTrigger,
  selectedVehicleId,
}: {
  focusCenter: [number, number] | null;
  allCoordinates: [number, number][];
  resetTrigger?: number;
  selectedVehicleId?: string;
}) {
  const map = useMap();
  const userInteractedRef = useRef(false);
  const hasFittedInitialRef = useRef(false);
  const lastSelectedVehicleRef = useRef(selectedVehicleId);

  // 1. Detect manual user gestures via native container DOM events (wheel, touch, mouse drag)
  useEffect(() => {
    const container = map.getContainer();
    const markUserInteracted = () => {
      userInteractedRef.current = true;
    };

    container.addEventListener('wheel', markUserInteracted, { passive: true });
    container.addEventListener('touchstart', markUserInteracted, { passive: true });
    container.addEventListener('pointerdown', markUserInteracted, { passive: true });
    container.addEventListener('mousedown', markUserInteracted, { passive: true });

    return () => {
      container.removeEventListener('wheel', markUserInteracted);
      container.removeEventListener('touchstart', markUserInteracted);
      container.removeEventListener('pointerdown', markUserInteracted);
      container.removeEventListener('mousedown', markUserInteracted);
    };
  }, [map]);

  // 2. Explicit "Ajustar Vista" button click
  useEffect(() => {
    if (resetTrigger && resetTrigger > 0) {
      userInteractedRef.current = false;
      if (focusCenter) {
        map.setView(focusCenter, 15, { animate: true });
      } else if (allCoordinates && allCoordinates.length > 0) {
        if (allCoordinates.length === 1) {
          map.setView(allCoordinates[0], 14, { animate: true });
        } else {
          map.fitBounds(allCoordinates as L.LatLngBoundsExpression, {
            padding: [45, 45],
            maxZoom: 15,
            animate: true,
          });
        }
      }
    }
  }, [resetTrigger, focusCenter, allCoordinates, map]);

  // 3. User changed selected vehicle from dropdown or marker click
  useEffect(() => {
    if (lastSelectedVehicleRef.current !== selectedVehicleId) {
      lastSelectedVehicleRef.current = selectedVehicleId;
      userInteractedRef.current = false;

      if (focusCenter) {
        map.setView(focusCenter, 15, { animate: true });
      } else if (allCoordinates && allCoordinates.length > 0) {
        if (allCoordinates.length === 1) {
          map.setView(allCoordinates[0], 14, { animate: true });
        } else {
          map.fitBounds(allCoordinates as L.LatLngBoundsExpression, {
            padding: [45, 45],
            maxZoom: 15,
            animate: true,
          });
        }
      }
    }
  }, [selectedVehicleId, focusCenter, allCoordinates, map]);

  // 4. Initial fit: runs ONLY once when data first loads, never on polling cycles
  useEffect(() => {
    if (!hasFittedInitialRef.current && allCoordinates && allCoordinates.length > 0) {
      hasFittedInitialRef.current = true;
      if (allCoordinates.length === 1) {
        map.setView(allCoordinates[0], 14, { animate: true });
      } else {
        map.fitBounds(allCoordinates as L.LatLngBoundsExpression, {
          padding: [45, 45],
          maxZoom: 15,
          animate: true,
        });
      }
    }
  }, [allCoordinates, map]);

  return null;
}

export const RouteMapPreview: React.FC<RouteMapPreviewProps> = ({ mode = 'fleet-only' }) => {
  const isRoutesMode = mode === 'routes';
  const [routes, setRoutes] = useState<BackendRoute[]>([]);
  const [vehicles, setVehicles] = useState<VehicleRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('all');
  const [selectedStop, setSelectedStop] = useState<BackendRouteStop | null>(null);
  const [routeGeometries, setRouteGeometries] = useState<Record<string, [number, number][]>>({});
  const [lastTelemetryPulse, setLastTelemetryPulse] = useState<Date>(new Date());
  const [mapResetTrigger, setMapResetTrigger] = useState<number>(0);

  // Fetch routes and live fleet positions
  const fetchLiveData = useCallback(async () => {
    try {
      const [routesData, fleetData] = await Promise.all([
        routesApi.getAll({}),
        vehiclesApi.getLiveFleet().catch(() => vehiclesApi.getAll()),
      ]);
      setRoutes(routesData || []);
      setVehicles(fleetData || []);
      setLastTelemetryPulse(new Date());
    } catch (err) {
      console.warn('Error consultando telemetría en vivo:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Initial load
  useEffect(() => {
    fetchLiveData();
  }, [fetchLiveData]);

  // Live polling every 4 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      fetchLiveData();
    }, 4000);
    return () => clearInterval(timer);
  }, [fetchLiveData]);

  // Deterministic color assignment per vehicle / driver
  const colorByVehicleId = useMemo(() => {
    const map: Record<string, (typeof ROUTE_PALETTE)[number]> = {};
    const orderedIds: string[] = [];

    vehicles.forEach((v) => {
      if (v.id && !orderedIds.includes(v.id)) orderedIds.push(v.id);
    });
    routes.forEach((r) => {
      const key = r.vehicleId || r.vehicle?.id || r.driverId || r.id;
      if (key && !orderedIds.includes(key)) orderedIds.push(key);
    });

    orderedIds.forEach((id, idx) => {
      map[id] = ROUTE_PALETTE[idx % ROUTE_PALETTE.length];
    });
    return map;
  }, [vehicles, routes]);

  const getRouteColor = useCallback(
    (route: BackendRoute) => {
      const key = route.vehicleId || route.vehicle?.id || route.driverId || route.id;
      return colorByVehicleId[key] || ROUTE_PALETTE[0];
    },
    [colorByVehicleId],
  );

  // Filter visible routes when a single vehicle is selected
  const visibleRoutes = useMemo(() => {
    if (!isRoutesMode) return [];
    if (selectedVehicleId === 'all') return routes;
    return routes.filter(
      (r) => r.vehicleId === selectedVehicleId || r.vehicle?.id === selectedVehicleId,
    );
  }, [isRoutesMode, routes, selectedVehicleId]);

  const geometrySignature = useMemo(
    () =>
      routes
        .map((r) => `${r.id}:${r.stops?.length || 0}`)
        .sort()
        .join('|'),
    [routes],
  );

  // Calculate and cache OSRM street geometries only when displaying routes
  useEffect(() => {
    if (!isRoutesMode || routes.length === 0) return;
    let isCancelled = false;

    async function loadGeometries() {
      const geoMap: Record<string, [number, number][]> = {};

      for (const route of routes) {
        const waypoints: [number, number][] = [];
        const whLat = Number(route.warehouse?.lat);
        const whLng = Number(route.warehouse?.lng);
        if (isFinite(whLat) && isFinite(whLng) && whLat !== 0) {
          waypoints.push([whLat, whLng]);
        }

        const sorted = [...(route.stops || [])].sort((a, b) => a.sequence - b.sequence);
        sorted.forEach((s) => {
          const dLat = Number(s.delivery?.lat);
          const dLng = Number(s.delivery?.lng);
          if (isFinite(dLat) && isFinite(dLng) && dLat !== 0) {
            waypoints.push([dLat, dLng]);
          }
        });

        if (isFinite(whLat) && isFinite(whLng) && whLat !== 0) {
          waypoints.push([whLat, whLng]);
        }

        if (waypoints.length >= 2) {
          try {
            const streetCoords = await fetchRouteStreetGeometry(waypoints);
            if (streetCoords.length > 0) {
              geoMap[route.id] = streetCoords;
            }
          } catch {}
        }
      }

      if (!isCancelled) {
        setRouteGeometries(geoMap);
      }
    }

    loadGeometries();

    return () => {
      isCancelled = true;
    };
  }, [isRoutesMode, geometrySignature]);

  // Compute all visible coordinates for bounds fitting
  const allCoordinates: [number, number][] = useMemo(() => {
    const coords: [number, number][] = [];

    // Add vehicles with telemetry (or assigned warehouse fallback)
    vehicles.forEach((v) => {
      const lat = Number(v.currentLat);
      const lng = Number(v.currentLng);
      if (isFinite(lat) && isFinite(lng) && lat !== 0 && lng !== 0) {
        coords.push([lat, lng]);
      } else {
        const assignedRoute = routes.find(
          (r) => r.vehicleId === v.id || r.vehicle?.id === v.id,
        );
        if (assignedRoute?.warehouse?.lat && assignedRoute?.warehouse?.lng) {
          coords.push([Number(assignedRoute.warehouse.lat), Number(assignedRoute.warehouse.lng)]);
        }
      }
    });

    // Include route stops & warehouses only in routes mode
    if (isRoutesMode) {
      visibleRoutes.forEach((r) => {
        const whLat = Number(r.warehouse?.lat);
        const whLng = Number(r.warehouse?.lng);
        if (isFinite(whLat) && isFinite(whLng) && whLat !== 0) {
          coords.push([whLat, whLng]);
        }
        r.stops?.forEach((s) => {
          const dLat = Number(s.delivery?.lat);
          const dLng = Number(s.delivery?.lng);
          if (isFinite(dLat) && isFinite(dLng) && dLat !== 0) {
            coords.push([dLat, dLng]);
          }
        });
      });
    }

    return coords.length > 0 ? coords : [[3.4516, -76.532]]; // Cali fallback
  }, [vehicles, routes, isRoutesMode, visibleRoutes]);

  // Selected vehicle object & focus center
  const selectedVehicle = useMemo(() => {
    if (selectedVehicleId === 'all') return null;
    return vehicles.find((v) => v.id === selectedVehicleId) || null;
  }, [vehicles, selectedVehicleId]);

  const focusCenter: [number, number] | null = useMemo(() => {
    if (selectedVehicle) {
      if (isVehicleLive(selectedVehicle)) {
        return [Number(selectedVehicle.currentLat), Number(selectedVehicle.currentLng)];
      }
      const assignedRoute = routes.find(
        (r) => r.vehicleId === selectedVehicle.id || r.vehicle?.id === selectedVehicle.id,
      );
      if (assignedRoute?.warehouse?.lat && assignedRoute?.warehouse?.lng) {
        return [Number(assignedRoute.warehouse.lat), Number(assignedRoute.warehouse.lng)];
      }
    }
    return null;
  }, [selectedVehicle, routes]);

  // Active route corresponding to selected vehicle (if any)
  const activeSelectedRoute = useMemo(() => {
    if (!selectedVehicle) return null;
    return (
      routes.find(
        (r) => r.vehicleId === selectedVehicle.id || r.vehicle?.id === selectedVehicle.id,
      ) || null
    );
  }, [routes, selectedVehicle]);

  // Vehicles with active GPS vs total
  const liveGpsCount = vehicles.filter(isVehicleLive).length;

  return (
    <div className="p-3.5 rounded-xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
      {/* Header with Title & Telemetry Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            {isRoutesMode ? 'Monitoreo en Vivo · Rutas por Conductor' : 'Ubicación de Flota en Tiempo Real'}
          </h3>
          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
            · {isRoutesMode ? `${visibleRoutes.length} ruta(s)` : `${liveGpsCount} de ${vehicles.length} vehículos en vivo`}
          </span>
        </div>

        {/* Vehicle Selector Dropdown */}
        <div className="flex items-center gap-2">
          <select
            value={selectedVehicleId}
            onChange={(e) => {
              setSelectedVehicleId(e.target.value);
              setSelectedStop(null);
            }}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs font-mono font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="all">
              {isRoutesMode ? `🗺️ Todas las Rutas (${routes.length})` : `🗺️ Toda la Flota (${vehicles.length} vehículos)`}
            </option>
            {vehicles.map((v) => {
              const live = isVehicleLive(v);
              return (
                <option key={v.id} value={v.id}>
                  {live ? '🟢' : '🚛'} {v.driver?.fullName || v.name || 'Sin conductor'} ({v.plate}) {live ? '· EN VIVO' : ''}
                </option>
              );
            })}
          </select>

          <button
            type="button"
            onClick={() => setMapResetTrigger((prev) => prev + 1)}
            title="Ajustar y re-centrar mapa"
            className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center gap-1"
          >
            <Maximize2 className="w-3.5 h-3.5 text-blue-500" />
            <span className="hidden sm:inline">Ajustar Vista</span>
          </button>

          <button
            type="button"
            onClick={fetchLiveData}
            title="Refrescar telemetría ahora"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Driver/Vehicle Color Legend (Routes Mode only) */}
      {isRoutesMode && routes.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setSelectedVehicleId('all');
              setSelectedStop(null);
            }}
            className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
              selectedVehicleId === 'all'
                ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 dark:border-white'
                : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Todas ({routes.length})
          </button>

          {routes.map((r) => {
            const palette = getRouteColor(r);
            const vId = r.vehicleId || r.vehicle?.id || '';
            const isActive = vId !== '' && selectedVehicleId === vId;
            const driverName = r.driver?.fullName || r.vehicle?.driver?.fullName || r.vehicle?.plate || 'Vehículo';
            const totalStops = r.stops?.length || 0;
            const doneStops = (r.stops || []).filter((s) => s.delivery?.status === 'delivered').length;

            return (
              <button
                key={`legend-${r.id}`}
                type="button"
                onClick={() => {
                  if (!vId) return;
                  setSelectedVehicleId(isActive ? 'all' : vId);
                  setSelectedStop(null);
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-all cursor-pointer ${
                  isActive
                    ? 'ring-2 ring-offset-1 dark:ring-offset-slate-950 font-semibold shadow-xs'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/80'
                }`}
                style={
                  isActive
                    ? {
                        backgroundColor: `${palette.primary}18`,
                        borderColor: palette.primary,
                        color: palette.primary,
                      }
                    : undefined
                }
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: palette.primary }}
                />
                <span>{driverName}</span>
                <span className="font-mono text-[10px] opacity-75">
                  · {r.vehicle?.plate || ''} ({doneStops}/{totalStops})
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Real Interactive Leaflet Live Tracking Map */}
      <div className={`relative w-full ${isRoutesMode ? 'h-[460px] sm:h-[580px]' : 'h-[360px] sm:h-[440px]'} rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-inner`}>
        {isLoading ? (
          <div className="w-full h-full flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-900 text-slate-500 space-y-2">
            <Loader2 className="w-7 h-7 text-blue-600 animate-spin" />
            <p className="text-xs font-medium">Conectando con telemetría de flota...</p>
          </div>
        ) : (
          <MapContainer
            center={focusCenter || allCoordinates[0] || [3.4516, -76.532]}
            zoom={13}
            scrollWheelZoom={true}
            bounceAtZoomLimits={false}
            className="h-full w-full z-0"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            <LiveMapController
              focusCenter={focusCenter}
              allCoordinates={allCoordinates}
              resetTrigger={mapResetTrigger}
              selectedVehicleId={selectedVehicleId}
            />

            {/* Warehouse Markers (Routes Mode only) */}
            {isRoutesMode &&
              visibleRoutes.map((r) => {
                if (!r.warehouse?.lat || !r.warehouse?.lng) return null;
                return (
                  <Marker
                    key={`wh-${r.id}-${r.warehouse.id}`}
                    position={[Number(r.warehouse.lat), Number(r.warehouse.lng)]}
                    icon={createWarehouseMarkerIcon(r.warehouse.name)}
                  >
                    <Popup>
                      <div className="text-xs font-sans">
                        <strong className="block text-blue-600">Centro de Despacho</strong>
                        <span>{r.warehouse.name}</span>
                      </div>
                    </Popup>
                  </Marker>
                );
              })}

            {/* Route Polylines colored by driver/vehicle (Routes Mode only) */}
            {isRoutesMode &&
              visibleRoutes.map((r) => {
                const palette = getRouteColor(r);
                let geom = routeGeometries[r.id];
                if (!geom || geom.length < 2) {
                  // Fallback straight path while OSRM geometry loads
                  const fallback: [number, number][] = [];
                  if (r.warehouse?.lat && r.warehouse?.lng) {
                    fallback.push([Number(r.warehouse.lat), Number(r.warehouse.lng)]);
                  }
                  [...(r.stops || [])]
                    .sort((a, b) => a.sequence - b.sequence)
                    .forEach((s) => {
                      if (s.delivery?.lat && s.delivery?.lng) {
                        fallback.push([Number(s.delivery.lat), Number(s.delivery.lng)]);
                      }
                    });
                  if (r.warehouse?.lat && r.warehouse?.lng) {
                    fallback.push([Number(r.warehouse.lat), Number(r.warehouse.lng)]);
                  }
                  geom = fallback;
                }
                if (geom.length < 2) return null;

                const isSelected = activeSelectedRoute?.id === r.id;

                return (
                  <React.Fragment key={`route-poly-${r.id}`}>
                    {/* Outer casing */}
                    <Polyline
                      positions={geom}
                      pathOptions={{
                        color: palette.dark,
                        weight: isSelected ? 8 : 6,
                        opacity: 0.45,
                        lineCap: 'round',
                        lineJoin: 'round',
                      }}
                    />
                    {/* Core colored line */}
                    <Polyline
                      positions={geom}
                      pathOptions={{
                        color: palette.primary,
                        weight: isSelected ? 5 : 4,
                        opacity: 0.95,
                        lineCap: 'round',
                        lineJoin: 'round',
                      }}
                    />
                  </React.Fragment>
                );
              })}

            {/* Delivery Stop Markers matching driver/vehicle route color (Routes Mode only) */}
            {isRoutesMode &&
              visibleRoutes.map((r) => {
                if (!r.stops) return null;
                const palette = getRouteColor(r);
                const driverName = r.driver?.fullName || r.vehicle?.driver?.fullName || r.vehicle?.plate || 'Conductor';

                return r.stops.map((stop) => {
                  if (!stop.delivery?.lat || !stop.delivery?.lng) return null;
                  const status = stop.delivery.status || 'pending';

                  return (
                    <Marker
                      key={`stop-${stop.id}`}
                      position={[Number(stop.delivery.lat), Number(stop.delivery.lng)]}
                      icon={createStopMarkerIcon(stop.sequence, status, palette.primary)}
                      eventHandlers={{
                        click: () => setSelectedStop(stop),
                      }}
                    >
                      <Popup>
                        <div className="text-xs font-sans">
                          <strong className="block" style={{ color: palette.primary }}>
                            Parada #{stop.sequence} · {driverName}
                          </strong>
                          <p className="font-semibold">{stop.delivery.customerName}</p>
                          <p className="text-slate-500 text-[11px]">{stop.delivery.address}</p>
                          <p className="text-[10px] font-mono mt-1 text-slate-400">
                            Estado: {status === 'delivered' ? '✓ Entregado' : status === 'failed' ? '! Novedad' : 'Pendiente'}
                          </p>
                        </div>
                      </Popup>
                    </Marker>
                  );
                });
              })}

            {/* Real-time Moving Vehicle Markers */}
            {vehicles.map((v) => {
              if (isRoutesMode && selectedVehicleId !== 'all' && selectedVehicleId !== v.id) {
                return null;
              }

              const live = isVehicleLive(v);
              let lat: number | null = live ? Number(v.currentLat) : null;
              let lng: number | null = live ? Number(v.currentLng) : null;

              if (lat === null || lng === null) {
                // Fallback to warehouse of vehicle's active route if no telemetry yet
                const assignedRoute = routes.find(
                  (r) => r.vehicleId === v.id || r.vehicle?.id === v.id,
                );
                if (assignedRoute?.warehouse?.lat && assignedRoute?.warehouse?.lng) {
                  lat = Number(assignedRoute.warehouse.lat);
                  lng = Number(assignedRoute.warehouse.lng);
                }
              }

              if (lat === null || lng === null || !isFinite(lat) || !isFinite(lng) || lat === 0) return null;

              const isSelected = selectedVehicleId === v.id;
              const shortDriver = v.driver?.fullName ? v.driver.fullName.split(' ')[0] : undefined;
              const routeColor = isRoutesMode ? colorByVehicleId[v.id]?.primary : undefined;

              return (
                <Marker
                  key={`truck-${v.id}`}
                  position={[lat, lng]}
                  icon={createLiveTruckIcon(
                    v.plate,
                    v.speedKmh ? Number(v.speedKmh) : undefined,
                    live,
                    isSelected,
                    shortDriver,
                    routeColor,
                  )}
                  zIndexOffset={live ? 900 : 500}
                  eventHandlers={{
                    click: () => {
                      setSelectedVehicleId(v.id);
                      setSelectedStop(null);
                    },
                  }}
                >
                  <Popup>
                    <div className="text-xs font-sans min-w-[160px]">
                      <div className="flex items-center justify-between pb-1 mb-1 border-b border-slate-200">
                        <strong className="font-mono text-blue-600 text-sm">{v.plate}</strong>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                            live
                              ? 'bg-emerald-500/15 text-emerald-600'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {live ? '● EN VIVO' : 'Estático'}
                        </span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-300 font-medium">
                        Conductor: {v.driver?.fullName || 'No asignado'}
                      </p>
                      <p className="text-slate-500 text-[11px]">
                        Velocidad: <strong>{v.speedKmh ? `${v.speedKmh} km/h` : 'Detenido (0 km/h)'}</strong>
                      </p>
                      {v.name && <p className="text-[11px] text-slate-500">{v.name}</p>}
                      {v.lastTelemetryAt && (
                        <p className="text-[10px] text-slate-400 font-mono mt-1">
                          Última señal: {new Date(v.lastTelemetryAt).toLocaleTimeString()}
                        </p>
                      )}
                    </div>
                  </Popup>
                </Marker>
              );
            })}
          </MapContainer>
        )}

        {/* Floating Telemetry Stats Badge */}
        <div className="absolute top-3 left-3 z-[400] flex flex-col gap-1.5 pointer-events-none">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900/90 text-white text-xs font-mono backdrop-blur-xs border border-slate-700 shadow-md pointer-events-auto">
            <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse shrink-0" />
            <span>Pulse Satelital: Activo</span>
            <span className="text-slate-400 text-[10px]">
              ({lastTelemetryPulse.toLocaleTimeString()})
            </span>
          </div>
        </div>

        {/* Selected Vehicle HUD / Details Overlay */}
        {selectedVehicle && (
          <div className="absolute bottom-3 left-3 z-[400] p-3 rounded-xl bg-slate-900/95 text-white border border-slate-700 max-w-xs text-xs font-mono shadow-xl backdrop-blur-xs space-y-1.5">
            <div className="flex items-center justify-between gap-3 pb-1 border-b border-slate-800">
              <span className="font-bold text-blue-400 text-sm">{selectedVehicle.plate}</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-300 border border-blue-500/30">
                {selectedVehicle.speedKmh ? `${selectedVehicle.speedKmh} km/h` : 'Estacionado'}
              </span>
            </div>

            <p className="font-sans text-slate-300 text-[11px]">
              Conductor: <strong>{selectedVehicle.driver?.fullName || 'Sin conductor'}</strong>
            </p>

            {activeSelectedRoute && (
              <p className="text-[10px] text-slate-400 font-mono">
                Ruta: {activeSelectedRoute.routeDate} ({activeSelectedRoute.stops?.length || 0} paradas)
              </p>
            )}

            <button
              type="button"
              onClick={() => setSelectedVehicleId('all')}
              className="text-[10px] text-blue-400 hover:text-blue-300 underline block pt-0.5 cursor-pointer"
            >
              ← Ver toda la flota
            </button>
          </div>
        )}

        {/* Selected Stop Details Popover */}
        {selectedStop && selectedStop.delivery && (
          <div className="absolute bottom-3 right-3 z-[400] p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 max-w-xs text-xs shadow-xl space-y-1.5">
            <div className="flex items-center justify-between pb-1 border-b border-slate-100 dark:border-slate-800">
              <span className="font-semibold text-xs flex items-center gap-1.5 text-blue-600">
                <MapPin className="w-3.5 h-3.5 text-rose-500" />
                Parada #{selectedStop.sequence}
              </span>
              <button
                type="button"
                onClick={() => setSelectedStop(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs px-1"
              >
                ✕
              </button>
            </div>

            <p className="font-bold text-slate-900 dark:text-white truncate">
              {selectedStop.delivery.customerName}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {selectedStop.delivery.address}
            </p>

            <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-800 font-mono text-[10px]">
              <span>Carga: {selectedStop.delivery.weightKg} kg</span>
              <span
                className={`px-1.5 py-0.5 rounded font-semibold ${
                  selectedStop.delivery.status === 'delivered'
                    ? 'bg-emerald-500/10 text-emerald-600'
                    : selectedStop.delivery.status === 'failed'
                    ? 'bg-rose-500/10 text-rose-600'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                }`}
              >
                {selectedStop.delivery.status === 'delivered'
                  ? 'Entregado'
                  : selectedStop.delivery.status === 'failed'
                  ? 'Novedad'
                  : 'Pendiente'}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
