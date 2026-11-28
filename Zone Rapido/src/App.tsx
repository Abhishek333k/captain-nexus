import { useState, useMemo, useEffect, useRef } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from './firebase';
import { City, ServiceType, RAPIDO_OFFICIAL_CITIES } from './data/cities';
import { CityOffice, ROPPEN_STATUTORY_OFFICES } from './data/offices';
import { fetchBulkRoadDistances, calculateHaversineDistance } from './utils/geo';
import { fetchCityBoundary, isPointInsideGeoJSON } from './utils/boundaryService';
import { MapView } from './components/MapView';
import { SearchAutocomplete } from './components/SearchAutocomplete';
import { AdBanner } from './components/AdBanner';
import { GuideModal } from './components/GuideModal';
import { BetaBanner } from './components/BetaBanner';
import { MethodologyModal } from './components/MethodologyModal';
import { WelcomeBetaModal } from './components/WelcomeBetaModal';
import { CityCardSkeleton } from './components/CityCardSkeleton';
import { ReportDiscrepancyModal } from './components/ReportDiscrepancyModal';
import { CityDetailDrawer } from './components/CityDetailDrawer';

const SERVICE_OPTIONS: { id: ServiceType; label: string }[] = [
  { id: 'bike', label: 'Bike Taxi' },
  { id: 'auto', label: 'Auto' },
  { id: 'cab', label: 'Cab' },
  { id: 'e_rickshaw', label: 'E-Rickshaw' },
  { id: 'tuk_tuk', label: 'Tuk-Tuk' },
  { id: 'b2b', label: 'B2B Delivery' }
];

export function App() {
  const [isInitialSplash, setIsInitialSplash] = useState(true);
  const [isWelcomeBetaOpen, setIsWelcomeBetaOpen] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [isMethodologyOpen, setIsMethodologyOpen] = useState(false);
  const [mobileView, setMobileView] = useState<'list' | 'map'>('list');
  const searchInputRef = useRef<HTMLInputElement>(null);
  const cityListRef = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState<'cities' | 'offices'>('cities');
  const [cities, setCities] = useState<City[]>(() => {
    try {
      const local = localStorage.getItem('silenvault_rapido_cities_cache');
      if (local) {
        const parsed = JSON.parse(local) as City[];
        const map = new Map<string, City>();
        RAPIDO_OFFICIAL_CITIES.forEach((c) => map.set(c.id, { ...c }));
        parsed.forEach((c) => {
          const existing = map.get(c.id);
          map.set(c.id, existing ? { ...existing, ...c } : c);
        });
        return Array.from(map.values());
      }
    } catch {}
    return RAPIDO_OFFICIAL_CITIES;
  });

  // Sync latest city updates & newly registered cities from Firestore in realtime
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'cities'),
      (snap) => {
        if (!snap.empty) {
          const map = new Map<string, City>();
          RAPIDO_OFFICIAL_CITIES.forEach((c) => map.set(c.id, { ...c }));
          snap.forEach((docSnap) => {
            const data = docSnap.data() as City;
            const existing = map.get(docSnap.id);
            map.set(docSnap.id, existing ? { ...existing, ...data, id: docSnap.id } : { ...data, id: docSnap.id });
          });
          const merged = Array.from(map.values());
          setCities(merged);
          try {
            localStorage.setItem('silenvault_rapido_cities_cache', JSON.stringify(merged));
          } catch {}
        }
      },
      (err) => {
        console.warn('Realtime cities sync fallback to static:', err);
      }
    );

    return () => {
      unsub();
    };
  }, []);
  const [offices] = useState<CityOffice[]>(ROPPEN_STATUTORY_OFFICES);
  const [radiusKm, setRadiusKm] = useState<number>(30); // 30km standard limit
  const [selectedService, setSelectedService] = useState<ServiceType | 'all'>('all');
  const [searchedLocation, setSearchedLocation] = useState<{ name: string; lat: number; lng: number } | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  // Theme & State
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [roadDistances, setRoadDistances] = useState<Record<string, number>>({});
  const [isCalculatingRoad, setIsCalculatingRoad] = useState(false);

  // Dynamic Municipal City Boundary State (Option A)
  const [selectedCity, setSelectedCity] = useState<City | null>(null);
  const [activeBoundary, setActiveBoundary] = useState<{ cityName: string; geojson: any } | null>(null);
  const [isLoadingBoundary, setIsLoadingBoundary] = useState(false);
  const [isInsideBoundary, setIsInsideBoundary] = useState(false);

  // Layer Visibility Controls
  const [showCityPins, setShowCityPins] = useState(true);
  const [showOfficePins, setShowOfficePins] = useState(true);
  const [showSurgeHexagons, setShowSurgeHexagons] = useState(false);

  // Community Discrepancy & Address Reporting Modal
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [reportTargetCity, setReportTargetCity] = useState<{ id?: string; name?: string }>({});

  const handleOpenReportModal = (target?: { id?: string; name?: string }) => {
    setReportTargetCity(target || {});
    setIsReportModalOpen(true);
  };

  // Splash screen auto dismiss & 1st-timer welcome beta prompt
  useEffect(() => {
    let welcomeTimer: ReturnType<typeof setTimeout> | undefined;
    const timer = setTimeout(() => {
      setIsInitialSplash(false);
      try {
        const hasSeenWelcome = localStorage.getItem('silenvault_welcome_beta_seen');
        if (!hasSeenWelcome) {
          welcomeTimer = setTimeout(() => {
            setIsWelcomeBetaOpen(true);
          }, 400);
        }
      } catch {}
    }, 1200);
    return () => {
      clearTimeout(timer);
      if (welcomeTimer) clearTimeout(welcomeTimer);
    };
  }, []);

  const handleCloseWelcomeBeta = () => {
    setIsWelcomeBetaOpen(false);
    try {
      localStorage.setItem('silenvault_welcome_beta_seen', 'true');
    } catch {}
  };

  // Global Keyboard Shortcuts (Ctrl+F for search, Esc to clear / dismiss)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        if (searchInputRef.current) {
          searchInputRef.current.focus();
          searchInputRef.current.select();
        }
      } else if (e.key === 'Escape') {
        setIsGuideOpen(false);
        if (selectedCity) setSelectedCity(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedCity]);

  const handleSelectLocation = (loc: { name: string; lat: number; lng: number }) => {
    setIsSearching(true);
    // CRITICAL FIX: Reset previous explicit city selection and cached road distances
    // so the new searched coordinates become the primary reference and trigger fresh routing!
    setSelectedCity(null);
    setRoadDistances({});
    setSearchedLocation(loc);
    setIsSearching(false);
  };

  // Pure Road Distance ranking for Cities with instant fallback sorting
  const rankedCities = useMemo(() => {
    let list = [...cities];

    if (selectedService !== 'all') {
      list = list.filter((c) => c.services.includes(selectedService));
    }

    if (!searchedLocation) {
      // Prioritize active cities first, then alphabetically, followed by inactive/upcoming hubs
      return list
        .sort((a, b) => (b.active === a.active ? a.name.localeCompare(b.name) : b.active ? 1 : -1))
        .map((c) => ({ ...c, distance: undefined }));
    }

    return list
      .map((c) => {
        const roadDist = roadDistances[c.id];
        // If road distance is still calculating over network, use fast haversine estimate so ranking is never empty or scrambled
        const estimate = calculateHaversineDistance(
          searchedLocation.lat,
          searchedLocation.lng,
          c.lat,
          c.lng
        );
        return {
          ...c,
          distance: roadDist ?? estimate,
          isEstimated: roadDist === undefined
        };
      })
      .sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0));
  }, [cities, selectedService, searchedLocation, roadDistances]);

  // Pure Road Distance ranking for Statutory Offices with instant fallback sorting
  const rankedOffices = useMemo(() => {
    if (!searchedLocation) {
      return offices.map((o) => ({ ...o, distance: undefined }));
    }

    return offices
      .map((o) => {
        const roadDist = roadDistances[o.id];
        const estimate = calculateHaversineDistance(
          searchedLocation.lat,
          searchedLocation.lng,
          o.lat,
          o.lng
        );
        return {
          ...o,
          distance: roadDist ?? estimate,
          isEstimated: roadDist === undefined
        };
      })
      .sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0));
  }, [offices, searchedLocation, roadDistances]);

  // When explicit city is selected or a location is searched, fetch its official municipal boundary
  const targetBoundaryCityId = selectedCity?.id ?? (searchedLocation && rankedCities.length > 0 ? rankedCities[0].id : null);

  useEffect(() => {
    const targetCity = targetBoundaryCityId ? cities.find((c) => c.id === targetBoundaryCityId) ?? null : null;
    if (!targetCity) {
      setActiveBoundary(null);
      setIsInsideBoundary(false);
      return;
    }

    let isMounted = true;
    async function loadBoundary() {
      setIsLoadingBoundary(true);
      const geo = await fetchCityBoundary(targetCity!.id, targetCity!.name, targetCity!.state);
      if (isMounted) {
        if (geo) {
          setActiveBoundary({
            cityName: targetCity!.name,
            geojson: geo
          });
          if (searchedLocation) {
            const inside = isPointInsideGeoJSON(searchedLocation.lat, searchedLocation.lng, geo);
            setIsInsideBoundary(inside);
          } else {
            setIsInsideBoundary(false);
          }
        } else {
          setActiveBoundary(null);
          setIsInsideBoundary(false);
        }
        setIsLoadingBoundary(false);
      }
    }

    loadBoundary();
    return () => {
      isMounted = false;
    };
  }, [targetBoundaryCityId, searchedLocation, cities]);

  // Automatically calculate true road distances via OSRM Table API when reference location is selected
  useEffect(() => {
    if (!searchedLocation) return;

    let isMounted = true;
    async function resolveRoadDistances() {
      setIsCalculatingRoad(true);

      const destinations = [
        ...cities.map((c) => ({ id: c.id, lat: c.lat, lng: c.lng })),
        ...offices.map((o) => ({ id: o.id, lat: o.lat, lng: o.lng }))
      ];

      const resolved = await fetchBulkRoadDistances(
        searchedLocation!.lat,
        searchedLocation!.lng,
        destinations
      );

      if (isMounted && Object.keys(resolved).length > 0) {
        setRoadDistances(resolved);
      }
      setIsCalculatingRoad(false);
    }

    resolveRoadDistances();
    return () => {
      isMounted = false;
    };
  }, [searchedLocation, cities, offices]);

  // Scroll directory list to top whenever a new city, map point, or location is selected
  useEffect(() => {
    if (searchedLocation && cityListRef.current) {
      cityListRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [searchedLocation]);

  return (
    <div
      className={`flex flex-col h-screen h-[100dvh] w-screen select-none overflow-hidden font-sans transition-colors duration-200 overscroll-none pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] ${
        isDarkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-100 text-slate-900'
      }`}
    >
      {/* Splash Screen */}
      {isInitialSplash && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950 transition-opacity duration-300">
          <div className="relative flex flex-col items-center">
            <div className="w-20 h-20 mb-4 rounded-3xl bg-amber-400 p-3 shadow-2xl shadow-amber-400/20 flex items-center justify-center transform hover:scale-105 transition-transform">
              <img src="/logo.svg" alt="Rapido Logo" className="w-full h-full object-contain" />
            </div>
            <h1 className="text-xl font-black text-white tracking-wider">RAPIDO</h1>
            <p className="text-xs text-slate-400 mt-1 font-medium">City Coverage & Verified Local Offices</p>
            <div className="mt-6 flex items-center space-x-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping"></span>
              <span className="text-[11px] text-slate-500 font-medium">Loading coverage map...</span>
            </div>
          </div>
        </div>
      )}

      {/* Top Navbar */}
      <header
        className={`h-14 border-b px-3 sm:px-4 flex items-center justify-between shrink-0 transition-colors ${
          isDarkMode
            ? 'border-slate-800 bg-slate-900/90'
            : 'border-slate-200 bg-white/95 shadow-sm'
        }`}
      >
        <div className="flex items-center space-x-2 sm:space-x-3 min-w-0">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-amber-400 p-1 flex items-center justify-center shadow-lg shadow-amber-400/20 shrink-0">
            <img src="/logo.svg" alt="Rapido" className="w-full h-full object-contain" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center space-x-1.5 sm:space-x-2">
              <span className={`font-black text-xs sm:text-sm tracking-wide shrink-0 ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                RAPIDO
              </span>
              <button
                onClick={() => setIsMethodologyOpen(true)}
                title="View Data Methodology & Verification Sources"
                className="text-[9px] sm:text-[10px] bg-amber-500/10 text-amber-500 hover:bg-amber-500/20 px-1.5 py-0.5 rounded border border-amber-500/20 font-bold shrink-0 transition-colors"
              >
                Beta v0.9 ↗
              </button>
            </div>
            <p className="text-[10px] text-slate-400 leading-none truncate hidden sm:block">Active Operating Cities • Verified City Offices</p>
          </div>
        </div>

        {/* Tab & Feature Controls */}
        <div className="flex items-center space-x-1.5 sm:space-x-2">
          {/* Main List Mode */}
          <div
            id="tour-offices-tab"
            className={`flex p-0.5 sm:p-1 rounded-xl border ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'}`}
          >
            <button
              onClick={() => {
                setActiveTab('cities');
                setShowCityPins(true);
              }}
              className={`px-2 sm:px-3 py-1 text-[11px] sm:text-xs font-bold rounded-lg transition-all ${
                activeTab === 'cities'
                  ? 'bg-amber-400 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
              }`}
            >
              Cities
            </button>
            <button
              onClick={() => {
                setActiveTab('offices');
                setShowOfficePins(true);
              }}
              className={`px-2 sm:px-3 py-1 text-[11px] sm:text-xs font-bold rounded-lg transition-all ${
                activeTab === 'offices'
                  ? 'bg-blue-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
              }`}
            >
              City Offices
            </button>
          </div>

          {/* Road Distance Status Indicator */}
          {isCalculatingRoad && (
            <div className="hidden lg:flex items-center space-x-1.5 px-2.5 py-1 text-xs rounded-xl border bg-amber-500/10 border-amber-500/30 text-amber-400 font-medium">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
              <span>Calculating distance...</span>
            </div>
          )}

          {/* Municipal Boundary Status Indicator */}
          {isLoadingBoundary && (
            <div className="hidden lg:flex items-center space-x-1.5 px-2.5 py-1 text-xs rounded-xl border bg-blue-500/10 border-blue-500/30 text-blue-400 font-medium">
              <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse"></span>
              <span>Loading boundary...</span>
            </div>
          )}

          {/* Dark / Light Theme Toggle */}
          <button
            onClick={() => setIsDarkMode((prev) => !prev)}
            title="Toggle Dark/Light Mode"
            className={`px-2 sm:px-2.5 py-1 text-xs rounded-xl border transition-all ${
              isDarkMode
                ? 'bg-slate-900 border-slate-800 text-amber-300 hover:bg-slate-800'
                : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50 shadow-sm'
            }`}
          >
            {isDarkMode ? '☀️' : '🌙'}
          </button>

          {/* Guide / Tutorial ? Button */}
          <button
            onClick={() => setIsGuideOpen(true)}
            title="User Guide & Tutorial (Press ?)"
            className="w-7 h-7 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs flex items-center justify-center shadow-lg shadow-amber-400/20 transition-all hover:scale-105 shrink-0"
          >
            ?
          </button>

          {/* Report Discrepancy Button */}
          <button
            type="button"
            onClick={() => handleOpenReportModal()}
            title="Report Address Discrepancy or Update"
            className="px-2 sm:px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-[11px] flex items-center space-x-1 border border-slate-700 transition-colors shrink-0"
          >
            <span>📢</span>
            <span className="hidden sm:inline">Report Update</span>
          </button>

          {/* Map Layer Toggles */}
          <div
            id="tour-map-controls"
            className={`hidden xl:flex items-center space-x-1.5 px-2 py-1 rounded-xl border text-[11px] ${
              isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'
            }`}
          >
            <button
              onClick={() => setShowCityPins((prev) => !prev)}
              className={`px-2 py-0.5 rounded font-medium transition-colors ${
                showCityPins ? 'bg-amber-400/20 text-amber-500' : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              Cities: {showCityPins ? 'ON' : 'OFF'}
            </button>
            <span className="text-slate-400">|</span>
            <button
              onClick={() => setShowOfficePins((prev) => !prev)}
              className={`px-2 py-0.5 rounded font-medium transition-colors ${
                showOfficePins ? 'bg-blue-500/20 text-blue-500' : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              Offices: {showOfficePins ? 'ON' : 'OFF'}
            </button>
            <span className="text-slate-400">|</span>
            <button
              onClick={() => setShowSurgeHexagons((prev) => !prev)}
              className={`px-2 py-0.5 rounded font-medium transition-colors ${
                showSurgeHexagons ? 'bg-emerald-500/20 text-emerald-500' : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              Hex: {showSurgeHexagons ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>
      </header>

      {/* Operational Public Beta Transparency Banner */}
      <BetaBanner isDarkMode={isDarkMode} onOpenMethodology={() => setIsMethodologyOpen(true)} />

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden relative">
        {/* Left Control Panel */}
        <div
          className={`w-full md:w-[440px] lg:w-[480px] border-r flex flex-col h-full shrink-0 transition-colors ${
            mobileView === 'list' ? 'flex' : 'hidden md:flex'
          } ${
            isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}
        >
          <div className={`p-4 border-b space-y-3 shrink-0 ${isDarkMode ? 'border-slate-800' : 'border-slate-200'}`}>
            {/* Google-Style Suggestive Autocomplete Search Bar */}
            <div id="tour-search-container">
              <SearchAutocomplete
                inputRef={searchInputRef}
                onSelectLocation={handleSelectLocation}
                isSearching={isSearching}
                cities={cities}
              />
            </div>

            {/* Dynamic Commute Radius Slider */}
            <div>
              <div className="flex justify-between items-center text-xs mb-1">
                <span className={`font-semibold ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                  {activeTab === 'cities' ? 'Max Commute Limit:' : 'Proximity Radius:'}
                </span>
                <span className="font-bold text-amber-500 bg-amber-400/10 px-2 py-0.5 rounded border border-amber-400/20">
                  {radiusKm} km
                </span>
              </div>
              <input
                type="range"
                min="5"
                max="100"
                step="5"
                value={radiusKm}
                onChange={(e) => setRadiusKm(Number(e.target.value))}
                className="w-full accent-amber-400 h-1.5 bg-slate-700/50 rounded-lg cursor-pointer"
              />
            </div>

            {/* Service Filter Matrix (Active in Cities tab) */}
            {activeTab === 'cities' && (
              <div id="tour-service-filters">
                <span className={`block text-[11px] font-semibold mb-1.5 uppercase tracking-wider ${
                  isDarkMode ? 'text-slate-400' : 'text-slate-500'
                }`}>
                  Service Category Filter
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedService('all')}
                    className={`px-2.5 py-1 text-[11px] rounded-lg border font-medium transition-all ${
                      selectedService === 'all'
                        ? 'bg-amber-400 text-slate-950 border-amber-400 font-bold shadow'
                        : isDarkMode
                        ? 'bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700'
                        : 'bg-slate-100 text-slate-600 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    All
                  </button>
                  {SERVICE_OPTIONS.map((opt) => (
                    <button
                      type="button"
                      key={opt.id}
                      onClick={() => setSelectedService(opt.id)}
                      className={`px-2.5 py-1 text-[11px] rounded-lg border font-medium transition-all ${
                        selectedService === opt.id
                          ? 'bg-amber-400 text-slate-950 border-amber-400 font-bold shadow'
                          : isDarkMode
                          ? 'bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700'
                          : 'bg-slate-100 text-slate-600 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Location Context Banner & Boundary Status */}
          {searchedLocation && (
            <div className={`px-4 py-2 border-b space-y-1.5 text-xs ${
              isDarkMode ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="flex items-center justify-between">
                <div className="truncate mr-2">
                  <span className={isDarkMode ? 'text-slate-400' : 'text-slate-500'}>Reference: </span>
                  <span className="font-semibold text-amber-500 truncate">{searchedLocation.name}</span>
                </div>
                <button
                  onClick={() => {
                    setSearchedLocation(null);
                    setSelectedCity(null);
                  }}
                  className="text-[11px] text-slate-400 hover:text-rose-500 shrink-0 font-medium"
                >
                  Clear
                </button>
              </div>

              {/* Boundary Verdict */}
              {activeBoundary && (
                <div className="flex items-center justify-between pt-1 border-t border-slate-800/40 text-[11px]">
                  <span className="text-slate-400">
                    City Border: <strong className="text-slate-200">{selectedCity?.name ?? rankedCities[0]?.name}</strong>
                  </span>
                  {isInsideBoundary ? (
                    <span className="bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-bold px-2 py-0.5 rounded">
                      ✓ Within Official Municipal Area
                    </span>
                  ) : (selectedCity?.clusterName || rankedCities[0]?.clusterName) ? (
                    <span className="bg-purple-500/15 text-purple-300 border border-purple-500/30 font-medium px-2 py-0.5 rounded">
                      ✓ Covered under {(selectedCity?.clusterName ?? rankedCities[0]?.clusterName)?.split('(')[0].trim()} Corridor
                    </span>
                  ) : (
                    <span className="bg-blue-500/15 text-blue-400 border border-blue-500/30 font-medium px-2 py-0.5 rounded">
                      Outside City Center (Nearby Coverage)
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Tab 1: Active Cities List */}
          {activeTab === 'cities' && (
            <div ref={cityListRef} id="tour-city-list" className="flex-1 overflow-y-auto p-4 space-y-2.5 pb-24 md:pb-4">
              <div className="flex justify-between items-center text-xs text-slate-400 px-1 mb-1">
                <span>Rapido Operating Directory</span>
                <span>Road Transportation Distance</span>
              </div>

              {isSearching ? (
                <CityCardSkeleton />
              ) : (
                rankedCities.map((city, idx) => {
                  const currentDistance = city.distance;
                  const isEligible = currentDistance !== undefined && currentDistance <= radiusKm;
                  const isSelected = selectedCity?.id === city.id;
                  return (
                    <div
                      key={city.id}
                      onClick={() => {
                        setSelectedCity(city);
                        setRoadDistances({});
                        setSearchedLocation({ name: city.name, lat: city.lat, lng: city.lng });
                        if (typeof window !== 'undefined' && window.innerWidth < 768) {
                          setMobileView('map');
                        }
                      }}
                      className={`p-3 rounded-xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'border-amber-400 ring-2 ring-amber-400/40 bg-amber-400/10'
                          : isEligible && city.active
                          ? isDarkMode
                            ? 'bg-slate-950/90 border-emerald-500/40 hover:border-emerald-400 shadow-sm'
                            : 'bg-white border-emerald-500/50 hover:border-emerald-500 shadow-sm'
                          : isDarkMode
                          ? 'bg-slate-950/40 border-slate-800/80 opacity-75'
                          : 'bg-slate-50 border-slate-200 opacity-75'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="max-w-[70%] select-text">
                          <div className="flex items-center space-x-2">
                            <span className="text-xs font-bold text-slate-400">#{idx + 1}</span>
                            <h4 className={`text-sm font-bold tracking-wide select-text cursor-text ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                              {city.name}
                            </h4>
                            <span className="text-[10px] text-slate-400 select-text">({city.state})</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (typeof navigator !== 'undefined' && navigator.clipboard) {
                                  navigator.clipboard.writeText(city.name);
                                }
                              }}
                              title="Copy city name"
                              className="text-[9px] bg-slate-800 hover:bg-slate-700 text-slate-300 px-1.5 py-0.5 rounded border border-slate-700 cursor-pointer shrink-0"
                            >
                              📋
                            </button>
                          </div>

                          {city.notes && (
                            <p className="text-[11px] text-amber-500/90 mt-1 leading-snug select-text cursor-text">
                              Note: {city.notes}
                            </p>
                          )}

                          {city.address && (
                            <div className={`mt-2 p-2 rounded-lg border text-xs leading-relaxed select-text ${
                              isDarkMode 
                                ? 'bg-slate-900/90 border-slate-800 text-slate-300' 
                                : 'bg-slate-100/90 border-slate-200 text-slate-700'
                            }`}>
                              <div className="font-bold flex items-center justify-between text-[11px] text-amber-400">
                                <span className="flex items-center space-x-1.5">
                                  <span>🏢</span>
                                  <span>City Office:</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (typeof navigator !== 'undefined' && navigator.clipboard) {
                                      navigator.clipboard.writeText(`${city.address}${city.pincode ? ` PIN: ${city.pincode}` : ''}`);
                                    }
                                  }}
                                  title="Copy address"
                                  className="text-[9px] bg-slate-800 hover:bg-slate-700 text-slate-300 px-1.5 py-0.2 rounded border border-slate-700 cursor-pointer font-normal"
                                >
                                  Copy
                                </button>
                              </div>
                              <p className="mt-0.5 text-[11px] leading-snug select-text cursor-text">{city.address}</p>
                              <div className="flex flex-wrap items-center gap-2 mt-1 text-[10px]">
                                {city.pincode && (
                                  <span className="font-mono text-slate-400 select-text">PIN: {city.pincode}</span>
                                )}
                                {city.landmarkNote && (
                                  <span className="text-amber-500/90 italic select-text">📍 {city.landmarkNote}</span>
                                )}
                              </div>
                            </div>
                          )}

                          {city.additionalOffices && city.additionalOffices.length > 0 && (
                            <div className="mt-2 space-y-1.5">
                              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center space-x-1">
                                <span>📍</span>
                                <span>Additional Verified Regional Hubs ({city.additionalOffices.length}):</span>
                              </div>
                              {city.additionalOffices.map((addOffice, addIdx) => (
                                <div
                                  key={addIdx}
                                  className={`p-2 rounded-lg border text-xs leading-relaxed select-text ${
                                    isDarkMode
                                      ? 'bg-slate-900/60 border-slate-800 text-slate-300'
                                      : 'bg-blue-50/70 border-blue-200 text-slate-700'
                                  }`}
                                >
                                  <div className="font-bold flex items-center justify-between text-[11px] text-blue-400">
                                    <span>{addOffice.name}</span>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        if (typeof navigator !== 'undefined' && navigator.clipboard) {
                                          navigator.clipboard.writeText(`${addOffice.address}${addOffice.pincode ? ` PIN: ${addOffice.pincode}` : ''}`);
                                        }
                                      }}
                                      title="Copy address"
                                      className="text-[9px] bg-slate-800 hover:bg-slate-700 text-slate-300 px-1.5 py-0.2 rounded border border-slate-700 cursor-pointer font-normal"
                                    >
                                      Copy
                                    </button>
                                  </div>
                                  <p className="mt-0.5 text-[11px] leading-snug select-text cursor-text">{addOffice.address}</p>
                                  <div className="flex flex-wrap items-center gap-2 mt-1 text-[10px]">
                                    {addOffice.pincode && (
                                      <span className="font-mono text-slate-400 select-text">PIN: {addOffice.pincode}</span>
                                    )}
                                    {addOffice.landmarkNote && (
                                      <span className="text-blue-400 italic select-text">📍 {addOffice.landmarkNote}</span>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          <div className="flex flex-wrap gap-1 mt-2">
                            {city.services.map((svc) => (
                              <span
                                key={svc}
                                className={`px-1.5 py-0.5 rounded text-[9px] uppercase font-semibold select-text ${
                                  isDarkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-200 text-slate-700'
                                }`}
                              >
                                {svc.replace('_', ' ')}
                              </span>
                            ))}
                          </div>

                          {city.clusterName && (
                            <div className="flex flex-wrap items-center gap-1.5 mt-2">
                              <span className="text-[9px] bg-purple-500/15 text-purple-300 border border-purple-500/30 px-1.5 py-0.5 rounded font-mono font-medium">
                                🌐 {city.clusterName}
                              </span>
                              {city.isSubDistrict && (
                                <span className="text-[9px] bg-blue-500/10 text-blue-300 border border-blue-500/20 px-1.5 py-0.5 rounded font-mono">
                                  Sub-District Corridor
                                </span>
                              )}
                            </div>
                          )}

                          <div className="mt-2.5 pt-1.5 border-t border-slate-800/40 flex items-center justify-between">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenReportModal({ id: city.id, name: city.name });
                              }}
                              title="Suggest correction or report address update"
                              className="text-[10px] text-slate-400 hover:text-amber-400 font-medium transition-colors cursor-pointer flex items-center space-x-1"
                            >
                              <span>📍</span>
                              <span>Suggest Address Update</span>
                            </button>
                          </div>
                        </div>

                        {currentDistance !== undefined ? (
                          <div className="text-right shrink-0">
                            <div
                              className={`text-sm font-black ${
                                isEligible && city.active ? 'text-emerald-500' : isDarkMode ? 'text-slate-400' : 'text-slate-500'
                              }`}
                            >
                              {currentDistance} km
                            </div>
                            <span
                              className={`inline-block mt-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                !city.active
                                  ? 'bg-slate-800 text-slate-400 border border-slate-700'
                                  : isEligible
                                  ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                                  : isDarkMode
                                  ? 'bg-slate-800 text-slate-500 border border-slate-700'
                                  : 'bg-slate-200 text-slate-600 border border-slate-300'
                              }`}
                            >
                              {!city.active ? 'Inactive Hub' : isEligible ? 'Eligible' : 'Out of Range'}
                            </span>
                          </div>
                        ) : !city.active ? (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
                            Inactive Hub
                          </span>
                        ) : (
                          <span className={`text-[10px] px-2 py-0.5 rounded font-semibold ${
                            isDarkMode ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30' : 'bg-emerald-100 text-emerald-800'
                          }`}>
                            Active Hub
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Tab 2: Verified City Offices List */}
          {activeTab === 'offices' && (
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5 pb-24 md:pb-4">
              <div className="flex justify-between items-center text-xs text-slate-400 px-1 mb-1">
                <span>Official City Offices</span>
                <span>Road Driving Distance</span>
              </div>

              {rankedOffices.map((office) => {
                const currentDistance = office.distance;
                const isNearby = currentDistance !== undefined && currentDistance <= radiusKm;
                return (
                  <div
                    key={office.id}
                    onClick={() => {
                      setSelectedCity(null);
                      setRoadDistances({});
                      setSearchedLocation({ name: office.name, lat: office.lat, lng: office.lng });
                      if (typeof window !== 'undefined' && window.innerWidth < 768) {
                        setShowOfficePins(true);
                        setMobileView('map');
                      }
                    }}
                    className={`p-4 rounded-xl border shadow-sm cursor-pointer transition-all ${
                      isDarkMode ? 'bg-slate-950/90 border-blue-500/40 hover:border-blue-400' : 'bg-white border-blue-500/40 hover:border-blue-500'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="max-w-[75%] select-text">
                        <div className="flex items-center space-x-1.5 mb-1">
                          <span className="bg-blue-600 text-white text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider">
                            {office.type.replace('_', ' ')}
                          </span>
                          <span className="text-[10px] text-slate-400 font-medium">Verified Location</span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <h4 className={`text-sm font-bold tracking-wide select-text cursor-text ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                            {office.name}
                          </h4>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (typeof navigator !== 'undefined' && navigator.clipboard) {
                                navigator.clipboard.writeText(`${office.name}, ${office.address}`);
                              }
                            }}
                            title="Copy office address"
                            className="text-[9px] bg-slate-800 hover:bg-slate-700 text-slate-300 px-1.5 py-0.5 rounded border border-slate-700 cursor-pointer shrink-0"
                          >
                            📋
                          </button>
                        </div>
                        <div className="text-[11px] text-amber-500 font-medium mt-0.5">
                          {office.city}, {office.state}
                        </div>
                        <p className={`text-[11px] mt-2 leading-snug ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                          {office.address}
                        </p>
                        {office.landmarkNote && (
                          <p className="text-[11px] text-cyan-500 mt-1 font-medium">
                            📍 Landmark: {office.landmarkNote}
                          </p>
                        )}
                        <div className="text-[10px] text-slate-400 mt-2 flex flex-wrap gap-2">
                          <span>PIN: {office.pincode}</span>
                          <span>Hours: {office.timing}</span>
                        </div>
                        <div className="text-[10px] text-emerald-500 mt-1.5 font-medium">
                          ✓ Local Support & Onboarding Center
                        </div>
                        <div className="mt-2.5 pt-1.5 border-t border-slate-800/40 flex items-center justify-between">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenReportModal({ name: `${office.name} (${office.city})` });
                            }}
                            title="Report moved or closed office"
                            className="text-[10px] text-slate-400 hover:text-blue-400 font-medium transition-colors cursor-pointer flex items-center space-x-1"
                          >
                            <span>📍</span>
                            <span>Report Office Shift</span>
                          </button>
                        </div>
                      </div>

                      {currentDistance !== undefined ? (
                        <div className="text-right shrink-0">
                          <div className="text-sm font-black text-blue-500">
                            {currentDistance} km
                          </div>
                          <span
                            className={`inline-block mt-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              isNearby
                                ? 'bg-blue-500/10 text-blue-500 border border-blue-500/20'
                                : isDarkMode
                                ? 'bg-slate-800 text-slate-500 border border-slate-700'
                                : 'bg-slate-200 text-slate-600 border border-slate-300'
                            }`}
                          >
                            {isNearby ? 'In Reach' : 'National Office'}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[10px] text-blue-500 bg-blue-500/10 border border-blue-500/20 px-2 py-0.5 rounded font-bold">
                          {office.city}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* AdSense Placement: After list frame, sticky at sidebar bottom, invisible until filled */}
          <AdBanner />
        </div>

        {/* Right / Interactive Map Canvas */}
        <div className={`flex-1 h-full p-2 sm:p-3 flex flex-col relative ${
          mobileView === 'map' ? 'flex' : 'hidden md:flex'
        } ${isDarkMode ? 'bg-slate-950' : 'bg-slate-100'}`}>
          <MapView
            cities={rankedCities}
            offices={rankedOffices}
            searchedLocation={searchedLocation}
            selectedCity={selectedCity}
            radiusKm={radiusKm}
            showSurgeHexagons={showSurgeHexagons}
            showCityPins={showCityPins}
            showOfficePins={showOfficePins}
            activeCityBoundary={activeBoundary?.geojson ?? null}
            selectedCityName={activeBoundary?.cityName ?? null}
            isCaptainInsideBoundary={isInsideBoundary}
            onSelectCity={(city) => {
              setSelectedCity(city);
              setRoadDistances({});
              setSearchedLocation({ name: city.name, lat: city.lat, lng: city.lng });
            }}
            onSelectOffice={(office) => {
              setSelectedCity(null);
              setRoadDistances({});
              setSearchedLocation({ name: office.name, lat: office.lat, lng: office.lng });
            }}
            onMapClick={(lat, lng) => {
              setSelectedCity(null);
              setRoadDistances({});
              setSearchedLocation({
                name: `Map Point (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
                lat,
                lng
              });
            }}
          />

          {/* Google Maps-Style Slide-Over City Detail Drawer */}
          <CityDetailDrawer
            city={selectedCity}
            isDarkMode={isDarkMode}
            onClose={() => setSelectedCity(null)}
            onReportUpdate={(target) => handleOpenReportModal(target)}
          />
        </div>

        {/* Mobile Floating View Mode Switcher (Thumb Ergonomics) */}
        <div className="md:hidden fixed bottom-5 left-1/2 -translate-x-1/2 z-40 flex items-center bg-slate-900/95 border border-slate-700/80 rounded-full p-1 shadow-2xl backdrop-blur-md">
          <button
            onClick={() => setMobileView('list')}
            className={`flex items-center space-x-1.5 px-4 py-2 rounded-full text-xs font-bold transition-all ${
              mobileView === 'list'
                ? 'bg-amber-400 text-slate-950 shadow-md shadow-amber-400/20'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <span>📋</span>
            <span>Directory</span>
          </button>
          <button
            onClick={() => setMobileView('map')}
            className={`flex items-center space-x-1.5 px-4 py-2 rounded-full text-xs font-bold transition-all ${
              mobileView === 'map'
                ? 'bg-amber-400 text-slate-950 shadow-md shadow-amber-400/20'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <span>🗺️</span>
            <span>Live Map</span>
          </button>
        </div>
      </div>

      {/* Guide Tutorial Modal */}
      <GuideModal isOpen={isGuideOpen} onClose={() => setIsGuideOpen(false)} />

      {/* Methodology & Verification Modal */}
      <MethodologyModal
        isOpen={isMethodologyOpen}
        onClose={() => setIsMethodologyOpen(false)}
        isDarkMode={isDarkMode}
      />

      {/* 1st-Timer Welcome Beta Pop-Up */}
      <WelcomeBetaModal
        isOpen={isWelcomeBetaOpen}
        onClose={handleCloseWelcomeBeta}
        isDarkMode={isDarkMode}
      />

      {/* Community Discrepancy & Address Reporting Modal */}
      <ReportDiscrepancyModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        defaultCityId={reportTargetCity.id}
        defaultCityName={reportTargetCity.name}
      />
    </div>
  );
}

export default App;
