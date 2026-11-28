import React, { useEffect, useMemo, useRef } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Circle,
  Polygon,
  Popup,
  Tooltip,
  GeoJSON,
  useMap,
  useMapEvents
} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { City } from '../data/cities';
import { CityOffice } from '../data/offices';

interface MapProps {
  cities: City[];
  offices?: CityOffice[];
  searchedLocation: { name: string; lat: number; lng: number } | null;
  selectedCity?: City | null;
  radiusKm: number;
  onSelectCity?: (city: City) => void;
  onSelectOffice?: (office: CityOffice) => void;
  onMapClick?: (lat: number, lng: number) => void;
  showSurgeHexagons?: boolean;
  showCityPins?: boolean;
  showOfficePins?: boolean;
  activeTab?: 'cities' | 'offices';
  activeCityBoundary?: any | null;
  selectedCityName?: string | null;
  isCaptainInsideBoundary?: boolean;
}

function generateHexagonVertices(lat: number, lng: number, radiusKm: number): [number, number][] {
  const points: [number, number][] = [];
  const radiusLat = radiusKm / 110.574;
  const radiusLng = radiusKm / (111.32 * Math.cos((lat * Math.PI) / 180));

  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i;
    points.push([
      lat + radiusLat * Math.sin(angle),
      lng + radiusLng * Math.cos(angle)
    ]);
  }
  return points;
}

const createCustomIcon = (bgColor: string, symbol: string) => {
  return L.divIcon({
    className: 'custom-map-marker',
    html: `
      <div style="
        background: ${bgColor};
        color: #0b0d10;
        width: 32px;
        height: 32px;
        border-radius: 50% 50% 50% 0;
        transform: rotate(-45deg);
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 4px 10px rgba(0,0,0,0.5);
        border: 2px solid #ffffff;
      ">
        <span style="
          transform: rotate(45deg);
          font-weight: 900;
          font-size: 14px;
        ">${symbol}</span>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -30]
  });
};

const registeredOfficeIcon = createCustomIcon('#8B5CF6', '🏛️');
const corporateCampusIcon = createCustomIcon('#10B981', '🏬');
const searchLocationIcon = createCustomIcon('#EF4444', '📍');

function MapViewController({
  selectedCityCenter,
  activeCityBoundary,
  selectedCityName
}: {
  searchCenter?: [number, number] | null;
  selectedCityCenter: [number, number] | null;
  radiusKm?: number;
  activeCityBoundary?: any | null;
  selectedCityName?: string | null;
}) {
  const map = useMap();
  const lastFittedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    // Only auto-frame when an explicit city is selected and hasn't been fitted yet
    if (!selectedCityCenter || !selectedCityName) {
      lastFittedKeyRef.current = null;
      return;
    }

    const fitKey = `${selectedCityName}:${activeCityBoundary ? 'poly' : 'center'}`;
    if (lastFittedKeyRef.current === fitKey) {
      return;
    }

    if (activeCityBoundary) {
      try {
        const geoLayer = L.geoJSON(activeCityBoundary);
        const bounds = geoLayer.getBounds();
        if (bounds.isValid()) {
          lastFittedKeyRef.current = fitKey;
          map.flyToBounds(bounds, { padding: [45, 45], maxZoom: 13, duration: 1.0 });
          return;
        }
      } catch (err) {
        console.warn('Could not fit bounds to city boundary:', err);
      }
    }

    lastFittedKeyRef.current = fitKey;
    map.flyTo(selectedCityCenter, 11, { duration: 1.0 });
  }, [selectedCityCenter, selectedCityName, activeCityBoundary, map]);

  return null;
}

function MapClickHandler({ onMapClick }: { onMapClick?: (lat: number, lng: number) => void }) {
  const lastGestureRef = useRef<number>(0);

  useMapEvents({
    dragstart() {
      lastGestureRef.current = Date.now();
    },
    dragend() {
      lastGestureRef.current = Date.now();
    },
    zoomstart() {
      lastGestureRef.current = Date.now();
    },
    zoomend() {
      lastGestureRef.current = Date.now();
    },
    click(e) {
      // Guard against accidental clicks firing right after a drag or pinch-zoom gesture
      if (Date.now() - lastGestureRef.current < 350) {
        return;
      }
      onMapClick?.(e.latlng.lat, e.latlng.lng);
    }
  });
  return null;
}

export const MapView: React.FC<MapProps> = ({
  cities,
  offices = [],
  searchedLocation,
  selectedCity = null,
  radiusKm,
  onSelectCity,
  onSelectOffice,
  onMapClick,
  showSurgeHexagons = false,
  showCityPins = true,
  showOfficePins = true,
  activeCityBoundary = null,
  selectedCityName = null,
  isCaptainInsideBoundary = false
}) => {
  const searchCenter = useMemo<[number, number] | null>(() => {
    if (!searchedLocation) return null;
    return [searchedLocation.lat, searchedLocation.lng];
  }, [searchedLocation]);

  const selectedCityCenter = useMemo<[number, number] | null>(() => {
    if (!selectedCity) return null;
    return [selectedCity.lat, selectedCity.lng];
  }, [selectedCity]);

  const getOfficeIcon = (type: CityOffice['type']) => {
    return type === 'registered_office' ? registeredOfficeIcon : corporateCampusIcon;
  };

  const copyToClipboard = (text: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
    }
  };

  return (
    <div className="relative w-full h-full min-h-[420px] rounded-xl overflow-hidden shadow-inner border border-slate-800">
      <MapContainer
        center={[21.0, 78.5]}
        zoom={5}
        scrollWheelZoom={true}
        attributionControl={false}
        className="w-full h-full z-0"
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {/* Dynamic Municipal City Boundary (GeoJSON Polygon - Google Maps style) */}
        {activeCityBoundary && (
          <GeoJSON
            key={selectedCityName ?? 'active-boundary'}
            data={activeCityBoundary}
            style={() => ({
              color: isCaptainInsideBoundary ? '#10B981' : '#DC2626',
              weight: 2.5,
              opacity: 0.95,
              fillColor: isCaptainInsideBoundary ? '#10B981' : '#EF4444',
              fillOpacity: 0.08
            })}
          />
        )}

        {/* Custom Point / Address Reference Location (Only shown when an official city is NOT selected) */}
        {searchCenter && !selectedCity && (
          <>
            <Marker position={searchCenter} icon={searchLocationIcon}>
              <Popup>
                <div className="text-xs text-slate-800 p-1 select-text">
                  <div className="flex items-center justify-between gap-2 mb-1 border-b border-slate-200 pb-1">
                    <span className="font-bold text-xs text-rose-600 select-text cursor-text">
                      📍 {searchedLocation?.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => searchedLocation?.name && copyToClipboard(searchedLocation.name)}
                      className="text-[9px] bg-slate-100 hover:bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded border border-slate-300 font-semibold cursor-pointer shrink-0"
                    >
                      📋 Copy
                    </button>
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono select-text cursor-text">
                    Lat: {searchCenter[0].toFixed(4)}, Lng: {searchCenter[1].toFixed(4)}
                  </div>
                  <p className="mt-1 text-slate-600 text-[11px] select-text">
                    Reference point for distance calculations to nearest servicing hubs.
                  </p>
                </div>
              </Popup>
            </Marker>
            <Circle
              center={searchCenter}
              radius={radiusKm * 1000}
              pathOptions={{
                color: '#EF4444',
                fillColor: '#EF4444',
                fillOpacity: 0.08,
                weight: 1.5,
                dashArray: '4, 4'
              }}
            />
          </>
        )}

        {/* 1. Official Servicing City Zones (Yellow Hotspot Highlights — no 'R' pin clutter) */}
        {showCityPins &&
          cities.map((city) => {
            const isSelected = selectedCity?.id === city.id;
            const zoneRadiusMeters = city.active ? 9000 : 6000;

            return (
              <React.Fragment key={city.id}>
                {showSurgeHexagons && city.active && (
                  <Polygon
                    positions={generateHexagonVertices(city.lat, city.lng, 8.5)}
                    pathOptions={{
                      color: '#F59E0B',
                      fillColor: '#FBBF24',
                      fillOpacity: 0.14,
                      weight: 1
                    }}
                  />
                )}

                <Circle
                  center={[city.lat, city.lng]}
                  radius={zoneRadiusMeters}
                  pathOptions={{
                    color: isSelected ? '#DC2626' : city.active ? '#EAB308' : '#64748B',
                    fillColor: isSelected ? '#EF4444' : city.active ? '#FACC15' : '#94A3B8',
                    fillOpacity: isSelected ? 0.22 : city.active ? 0.16 : 0.1,
                    weight: isSelected ? 2.5 : 1.5
                  }}
                  eventHandlers={{
                    click: (e) => {
                      L.DomEvent.stopPropagation(e);
                      onSelectCity?.(city);
                    }
                  }}
                >
                  <Tooltip
                    direction="top"
                    offset={[0, -6]}
                    opacity={0.95}
                    className="city-map-tooltip"
                  >
                    <span className="font-semibold">
                      {city.name} {!city.active && '(Inactive)'}
                    </span>
                  </Tooltip>
                </Circle>
              </React.Fragment>
            );
          })}

        {/* 2. Physical Corporate & Regional Offices (Toggled by showOfficePins) */}
        {showOfficePins &&
          offices.map((office) => {
            const isNearby = (office.distance ?? 999) <= radiusKm;
            return (
              <Marker
                key={office.id}
                position={[office.lat, office.lng]}
                icon={getOfficeIcon(office.type)}
                eventHandlers={{
                  click: () => onSelectOffice?.(office)
                }}
              >
                <Tooltip
                  direction="top"
                  offset={[0, -28]}
                  opacity={0.95}
                  className="city-map-tooltip"
                >
                  <span className="select-text cursor-text">{office.name}</span>
                </Tooltip>

                <Popup>
                  <div className="text-slate-900 text-xs p-1 max-w-[260px] select-text">
                    <div className="flex items-start justify-between gap-1.5 mb-1 pb-1 border-b border-slate-200">
                      <div>
                        <span className="bg-blue-600 text-white text-[9px] px-1.5 py-0.5 rounded font-bold uppercase inline-block mb-0.5">
                          {office.type.replace('_', ' ')}
                        </span>
                        <div className="font-bold text-sm text-blue-950 select-text cursor-text leading-tight">
                          {office.name}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(office.name)}
                        className="text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded border border-slate-300 font-semibold cursor-pointer shrink-0"
                      >
                        📋 Copy
                      </button>
                    </div>

                    <div className="text-slate-700 text-[11px] mb-1 leading-snug select-text cursor-text">
                      {office.address}
                    </div>

                    <div className="flex items-center justify-between text-slate-500 text-[10px] font-medium mb-1 select-text">
                      <span>PIN: {office.pincode} • Timing: {office.timing}</span>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(`${office.address} PIN: ${office.pincode}`)}
                        className="text-[9px] text-blue-600 hover:text-blue-900 underline cursor-pointer"
                      >
                        Copy Address
                      </button>
                    </div>

                    <div className="flex items-center flex-wrap gap-1.5 text-[10px] mb-1">
                      <span className="text-emerald-700 font-bold">✓ Verified Office Location</span>
                      <span className="bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded font-bold text-[9px]">Active Serviceable Zone</span>
                    </div>

                    {office.distance !== undefined && (
                      <div className="font-bold text-slate-800 text-xs mt-1 border-t border-slate-200 pt-1 select-text">
                        Road Distance: <span className={isNearby ? 'text-emerald-700 font-bold' : 'text-blue-700'}>{office.distance} km</span>
                      </div>
                    )}
                  </div>
                </Popup>
              </Marker>
            );
          })}

        <MapClickHandler onMapClick={onMapClick} />
        <MapViewController
          searchCenter={searchCenter}
          selectedCityCenter={selectedCityCenter}
          radiusKm={radiusKm}
          activeCityBoundary={activeCityBoundary}
          selectedCityName={selectedCityName}
        />
      </MapContainer>
    </div>
  );
};
