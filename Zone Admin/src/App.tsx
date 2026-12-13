import { useState, useEffect } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { collection, doc, setDoc, onSnapshot } from 'firebase/firestore';
import { auth, db } from './firebase';
import { AdminLogin } from './components/AdminLogin';
import { CityEditModal } from './components/CityEditModal';
import { OfficePayloadModal } from './components/OfficePayloadModal';
import { FeedbackReportsTab } from './components/FeedbackReportsTab';
import { RAPIDO_OFFICIAL_CITIES, City } from '../../Zone Rapido/src/data/cities';
import { ROPPEN_STATUTORY_OFFICES, CityOffice } from '../../Zone Rapido/src/data/offices';

const CITIES_STORAGE_KEY = 'silenvault_admin_cities_override';

const AUTHORIZED_ADMIN_EMAILS = [
  'mabhishekramesh1@gmail.com'
];

function isAuthorizedAdmin(email: string | null | undefined): boolean {
  if (!email) return false;
  const cleanEmail = email.toLowerCase().trim();
  if (AUTHORIZED_ADMIN_EMAILS.includes(cleanEmail)) return true;
  if (cleanEmail.endsWith('@silenvault.com')) return true;
  return false;
}

type FleetPlatform = 'rapido' | 'uber' | 'ola';

export default function AdminApp() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [isSplashLoading, setIsSplashLoading] = useState(true);

  // Navigation: Active Fleet Platform (null = Hub Overview, 'rapido' = Rapido Manager)
  const [selectedFleet, setSelectedFleet] = useState<FleetPlatform | null>(() => {
    const path = window.location.pathname.toLowerCase();
    if (path.includes('/rapido')) return 'rapido';
    if (path.includes('/uber')) return 'uber';
    if (path.includes('/ola')) return 'ola';
    return null;
  });

  const [activeTab, setActiveTab] = useState<'cities' | 'offices' | 'boundaries' | 'reports' | 'vault'>('cities');
  const [cities, setCities] = useState<City[]>(RAPIDO_OFFICIAL_CITIES);
  const [offices, setOffices] = useState<CityOffice[]>(ROPPEN_STATUTORY_OFFICES);
  const [citySearchFilter, setCitySearchFilter] = useState('');
  const [officeSearchFilter, setOfficeSearchFilter] = useState('');

  // Modals
  const [editingCity, setEditingCity] = useState<City | null>(null);
  const [isCityModalOpen, setIsCityModalOpen] = useState(false);
  const [isPayloadModalOpen, setIsPayloadModalOpen] = useState(false);

  // GeoJSON state
  const [selectedCityId, setSelectedCityId] = useState<string | null>(null);
  const [rawGeoJson, setRawGeoJson] = useState('');

  // Quick form for new city
  const [newCityName, setNewCityName] = useState('');
  const [newCityState, setNewCityState] = useState('');
  const [newCityLat, setNewCityLat] = useState('');
  const [newCityLng, setNewCityLng] = useState('');
  const [newCityAddress, setNewCityAddress] = useState('');
  const [newCityLandmark, setNewCityLandmark] = useState('');
  const [newCityPincode, setNewCityPincode] = useState('');
  const [isAddingCity, setIsAddingCity] = useState(false);
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [addCityFeedback, setAddCityFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [pendingReportsCount, setPendingReportsCount] = useState<number>(0);
  const [adminToast, setAdminToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showAdminToast = (message: string, type: 'success' | 'error' = 'success') => {
    setAdminToast({ message, type });
    setTimeout(() => {
      setAdminToast((curr) => (curr?.message === message ? null : curr));
    }, 4500);
  };

  // Office inline edit
  const [editingOfficeId, setEditingOfficeId] = useState<string | null>(null);
  const [landmarkNote, setLandmarkNote] = useState('');

  // Splash auto dismiss
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsSplashLoading(false);
    }, 1000);
    return () => clearTimeout(timer);
  }, []);

  // Listen to browser popstate (back/forward)
  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname.toLowerCase();
      if (path.includes('/rapido')) setSelectedFleet('rapido');
      else if (path.includes('/uber')) setSelectedFleet('uber');
      else if (path.includes('/ola')) setSelectedFleet('ola');
      else setSelectedFleet(null);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        if (!isAuthorizedAdmin(user.email)) {
          await signOut(auth);
          setCurrentUser(null);
          setIsAuthLoading(false);
          return;
        }
      }
      setCurrentUser(user);
      setIsAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const navigateToFleet = (fleet: FleetPlatform | null) => {
    setSelectedFleet(fleet);
    if (fleet) {
      window.history.pushState({}, '', `/${fleet}`);
    } else {
      window.history.pushState({}, '', '/');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  // Realtime synchronization for operating cities and offline cache merge
  useEffect(() => {
    // 1. Initial offline cache read
    const mergedMap = new Map<string, City>();
    RAPIDO_OFFICIAL_CITIES.forEach((c) => mergedMap.set(c.id, { ...c }));
    try {
      const local = localStorage.getItem(CITIES_STORAGE_KEY);
      if (local) {
        const parsed = JSON.parse(local) as City[];
        parsed.forEach((c) => {
          const existing = mergedMap.get(c.id);
          mergedMap.set(c.id, existing ? { ...existing, ...c } : c);
        });
      }
    } catch (err) {
      console.warn('Failed to parse local cities cache:', err);
    }
    setCities(Array.from(mergedMap.values()));

    // 2. Realtime listener from Firestore
    const unsub = onSnapshot(
      collection(db, 'cities'),
      (snap) => {
        if (!snap.empty) {
          const liveMap = new Map<string, City>();
          RAPIDO_OFFICIAL_CITIES.forEach((c) => liveMap.set(c.id, { ...c }));
          snap.forEach((docSnap) => {
            const data = docSnap.data() as City;
            const existing = liveMap.get(docSnap.id);
            liveMap.set(docSnap.id, existing ? { ...existing, ...data, id: docSnap.id } : { ...data, id: docSnap.id });
          });
          const merged = Array.from(liveMap.values());
          setCities(merged);
          try {
            localStorage.setItem(CITIES_STORAGE_KEY, JSON.stringify(merged));
          } catch {}
        }
      },
      (err) => {
        console.warn('Firestore cities realtime listener error:', err);
      }
    );

    return () => {
      unsub();
    };
  }, []);

  // Realtime listener for pending community feedback reports
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'feedback_reports'),
      (snap) => {
        let count = 0;
        snap.forEach((d) => {
          const data = d.data();
          if (data?.status === 'pending') count++;
        });
        setPendingReportsCount(count);
      },
      (err) => {
        console.warn('Reports counter realtime error:', err);
      }
    );

    return () => {
      unsub();
    };
  }, []);

  const handleToggleCity = async (id: string) => {
    const existing = cities.find((c) => c.id === id);
    if (!existing) return;

    const toggledCity: City = { ...existing, active: !existing.active };

    // 1. Synchronously update local React state
    setCities((prev) => {
      const next = prev.map((c) => (c.id === id ? toggledCity : c));
      try {
        localStorage.setItem(CITIES_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });

    // 2. Persist full city document to Firestore
    try {
      await setDoc(doc(db, 'cities', id), toggledCity, { merge: true });
      showAdminToast(
        `✓ "${toggledCity.name}" is now marked ${toggledCity.active ? 'Active' : 'Disabled'} and synced live to Firestore.`,
        'success'
      );
    } catch (err: any) {
      console.error('Failed to sync city status to Firestore:', err);
      showAdminToast(
        `Failed to sync status to Firestore: ${err?.message || 'Check administrator credentials.'}`,
        'error'
      );
    }
  };

  const handleSaveCityEdit = async (updatedCity: City) => {
    setCities((prev) => {
      const next = prev.map((c) => (c.id === updatedCity.id ? updatedCity : c));
      try {
        localStorage.setItem(CITIES_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });

    try {
      await setDoc(doc(db, 'cities', updatedCity.id), updatedCity, { merge: true });
      showAdminToast(`✓ Saved "${updatedCity.name}" and broadcasted live to network.`, 'success');
    } catch (err: any) {
      console.error('Failed to persist city edit to Firestore:', err);
      showAdminToast(`Failed to persist to Firestore: ${err?.message || 'Check permissions'}`, 'error');
    }
  };

  const handleAutoGeocode = async (cityNameOverride?: string, stateOverride?: string) => {
    const queryCity = (cityNameOverride ?? newCityName).trim();
    const queryState = (stateOverride ?? newCityState).trim();
    if (!queryCity) {
      setAddCityFeedback({ type: 'error', message: 'Please enter a City Name first to detect coordinates.' });
      return null;
    }
    setIsGeocoding(true);
    setAddCityFeedback(null);
    try {
      const query = `${queryCity}, ${queryState ? queryState + ', ' : ''}India`;
      const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1`, {
        headers: { 'Accept-Language': 'en' }
      });
      const data = await res.json();
      if (data && data.length > 0) {
        const lat = parseFloat(data[0].lat).toFixed(4);
        const lng = parseFloat(data[0].lon).toFixed(4);
        setNewCityLat(lat);
        setNewCityLng(lng);
        setAddCityFeedback({
          type: 'success',
          message: `Coordinates detected: ${lat}, ${lng} (${data[0].display_name.split(',')[0]})`
        });
        return { lat, lng };
      } else {
        setAddCityFeedback({
          type: 'error',
          message: `Could not auto-find coordinates for "${queryCity}". Please enter manually.`
        });
        return null;
      }
    } catch {
      setAddCityFeedback({
        type: 'error',
        message: 'Geocoding request failed. Please enter coordinates manually.'
      });
      return null;
    } finally {
      setIsGeocoding(false);
    }
  };

  const handleAddCity = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddCityFeedback(null);

    const trimmedName = newCityName.trim();
    if (!trimmedName) {
      setAddCityFeedback({ type: 'error', message: 'City Name is required.' });
      return;
    }

    let lat = newCityLat.trim();
    let lng = newCityLng.trim();

    // Auto-detect coordinates if left blank
    if (!lat || !lng) {
      const detected = await handleAutoGeocode(trimmedName, newCityState);
      if (!detected) {
        setAddCityFeedback({
          type: 'error',
          message: 'Latitude and Longitude are required. Please auto-detect or enter manually.'
        });
        return;
      }
      lat = detected.lat;
      lng = detected.lng;
    }

    setIsAddingCity(true);
    const newId = trimmedName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    const item: City = {
      id: newId,
      name: trimmedName,
      state: newCityState.trim() || 'India',
      lat: parseFloat(lat),
      lng: parseFloat(lng),
      services: ['bike', 'auto', 'cab', 'b2b'],
      address: newCityAddress.trim() || undefined,
      landmarkNote: newCityLandmark.trim() || undefined,
      pincode: newCityPincode.trim() || undefined,
      active: true
    };

    try {
      await setDoc(doc(db, 'cities', item.id), item);

      setCities((prev) => {
        const exists = prev.some((c) => c.id === item.id);
        const next = exists ? prev.map((c) => (c.id === item.id ? item : c)) : [item, ...prev];
        try {
          localStorage.setItem(CITIES_STORAGE_KEY, JSON.stringify(next));
        } catch {}
        return next;
      });

      setAddCityFeedback({
        type: 'success',
        message: `✓ Successfully registered "${item.name}" into Rapido active network! Synced live.`
      });

      setNewCityName('');
      setNewCityState('');
      setNewCityLat('');
      setNewCityLng('');
      setNewCityAddress('');
      setNewCityLandmark('');
      setNewCityPincode('');
    } catch (err: any) {
      console.error('Failed to save new city to Firestore:', err);
      setAddCityFeedback({
        type: 'error',
        message: `Failed to save city: ${err?.message || 'Check administrator credentials.'}`
      });
    } finally {
      setIsAddingCity(false);
    }
  };

  const handleSaveOfficeLandmark = (id: string) => {
    setOffices((prev) =>
      prev.map((o) => (o.id === id ? { ...o, landmarkNote: landmarkNote || o.landmarkNote } : o))
    );
    setEditingOfficeId(null);
  };

  // Filtered lists
  const filteredCities = cities.filter((c) =>
    c.name.toLowerCase().includes(citySearchFilter.toLowerCase()) ||
    c.state.toLowerCase().includes(citySearchFilter.toLowerCase())
  );

  const filteredOffices = offices.filter((o) =>
    o.name.toLowerCase().includes(officeSearchFilter.toLowerCase()) ||
    o.city.toLowerCase().includes(officeSearchFilter.toLowerCase()) ||
    o.state.toLowerCase().includes(officeSearchFilter.toLowerCase())
  );

  if (isAuthLoading) {
    return (
      <div className="h-screen w-screen bg-slate-950 flex items-center justify-center text-slate-400 text-xs">
        <div className="flex items-center space-x-2">
          <div className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping"></div>
          <span>Verifying administrator authorization...</span>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <AdminLogin onLoginSuccess={() => {}} />;
  }

  return (
    <div className="flex flex-col h-screen h-[100dvh] w-screen bg-slate-950 text-slate-100 font-sans select-none overflow-hidden overscroll-none pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      {/* SilenVault Splash Screen */}
      {isSplashLoading && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950 transition-opacity duration-300">
          <div className="relative flex flex-col items-center">
            <div className="w-24 h-24 mb-4 rounded-3xl bg-slate-900 border border-slate-800 p-4 shadow-2xl flex items-center justify-center">
              <img src="/silenvault-logo.svg" alt="SilenVault Logo" className="w-full h-full object-contain" />
            </div>
            <h1 className="text-lg font-black text-white tracking-widest uppercase">SILENVAULT</h1>
            <p className="text-xs text-slate-400 mt-1 font-mono">Mobility Fleet Operations Control Plane</p>
            <div className="mt-5 flex items-center space-x-2">
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping"></span>
              <span className="text-[11px] text-slate-500 font-mono">Authenticating session...</span>
            </div>
          </div>
        </div>
      )}

      {/* Top Navbar */}
      <header className="h-auto sm:h-14 border-b border-slate-800 bg-slate-900 px-3 sm:px-6 py-2 sm:py-0 flex items-center justify-between shrink-0 gap-2">
        <div className="flex items-center space-x-2 sm:space-x-3 min-w-0">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-slate-950 border border-slate-700/80 p-1.5 flex items-center justify-center shadow-lg shadow-rose-500/10 shrink-0">
            <img src="/silenvault-logo.svg" alt="SilenVault" className="w-full h-full object-contain" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center space-x-2">
              <span className="font-bold text-xs sm:text-sm tracking-wide text-white truncate">SILENVAULT MOBILITY</span>
              <span className="text-[9px] sm:text-[10px] bg-rose-500/20 text-rose-400 px-1.5 sm:px-2 py-0.5 rounded border border-rose-500/30 font-bold uppercase shrink-0">
                Zone Admin
              </span>
            </div>
            <p className="text-[10px] text-slate-400 truncate max-w-[160px] sm:max-w-none">admin.taxi.silenvault.com • Authenticated Session</p>
          </div>
        </div>

        {/* Global Action & Sign Out */}
        <div className="flex items-center space-x-2 sm:space-x-3">
          <button
            onClick={() => {
              setSelectedFleet('rapido');
              setActiveTab('reports');
            }}
            className="px-2.5 sm:px-3 py-1.5 text-xs rounded-xl border border-purple-500/30 bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 font-semibold transition-colors flex items-center space-x-1.5"
            title="View community reports submitted from rapido.taxi"
          >
            <span>📢 Reports</span>
            {pendingReportsCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px] font-bold leading-none animate-pulse">
                {pendingReportsCount}
              </span>
            )}
          </button>

          {selectedFleet && (
            <button
              onClick={() => navigateToFleet(null)}
              className="px-3 py-1.5 text-xs rounded-xl border border-slate-700 bg-slate-950 hover:bg-slate-800 text-amber-400 font-semibold transition-colors flex items-center space-x-1.5"
            >
              <span>&larr;</span>
              <span>All Fleets</span>
            </button>
          )}

          <button
            onClick={handleSignOut}
            className="px-3 py-1.5 text-xs rounded-xl border border-slate-700 bg-slate-950 hover:bg-slate-800 text-slate-300 font-semibold transition-colors"
          >
            Sign Out
          </button>
        </div>
      </header>

      {/* MAIN VIEW AREA: Hub Dashboard Cards OR High-Density Platform Manager */}
      {!selectedFleet ? (
        /* ================= 1. FLEET HUB DASHBOARD (CARDS VIEW) ================= */
        <main className="flex-1 overflow-y-auto p-4 sm:p-8 max-w-6xl mx-auto w-full flex flex-col justify-start md:justify-center">
          <div className="text-center mb-10">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full border border-rose-500/30 bg-rose-500/10 text-rose-400 text-xs font-semibold mb-4">
              <span className="w-2 h-2 rounded-full bg-rose-500"></span>
              <span>Operations Control Plane</span>
            </div>
            <h1 className="text-3xl md:text-4xl font-black text-white tracking-tight">
              Select Fleet Management Dashboard
            </h1>
            <p className="text-slate-400 text-xs md:text-sm mt-2 max-w-xl mx-auto">
              Choose the transport fleet platform to manage operating city coverages, local offices, and service boundaries.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Card 1: Rapido Fleet (Active) */}
            <div
              onClick={() => navigateToFleet('rapido')}
              className="group cursor-pointer rounded-2xl border border-amber-400/40 bg-gradient-to-b from-slate-900 to-slate-950 p-6 shadow-2xl hover:border-amber-400 hover:scale-[1.02] transition-all relative overflow-hidden"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 rounded-2xl bg-amber-400 flex items-center justify-center font-black text-slate-950 text-xl shadow-lg shadow-amber-400/20">
                  R
                </div>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  Active System
                </span>
              </div>

              <h2 className="text-lg font-bold text-white mb-1 group-hover:text-amber-400 transition-colors">
                Rapido Operations
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed mb-6">
                Manage operating cities, verified city offices, service categories (Bike, Auto, Cab), and custom service boundaries.
              </p>

              <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between">
                <div className="text-[11px] text-slate-400 font-mono">
                  <span>{cities.length} Cities • {offices.length} Offices</span>
                </div>
                <span className="inline-flex items-center text-xs font-bold text-amber-400 group-hover:translate-x-1 transition-transform">
                  Open Console &rarr;
                </span>
              </div>
            </div>

            {/* Card 2: Uber Fleet (Upcoming) */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6 opacity-60 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 rounded-2xl bg-slate-800 text-white flex items-center justify-center font-black text-xl border border-slate-700">
                    U
                  </div>
                  <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-slate-800 text-slate-400">
                    Upcoming
                  </span>
                </div>
                <h2 className="text-lg font-bold text-white mb-1">Uber India Fleet</h2>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Dedicated dataset, hub coverage, and regulatory compliance records for Uber India Technologies.
                </p>
              </div>
              <div className="pt-4 mt-6 border-t border-slate-800/80 text-[11px] text-slate-500 font-mono">
                Platform Dataset Locked
              </div>
            </div>

            {/* Card 3: Ola Fleet (Upcoming) */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6 opacity-60 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center font-black text-xl border border-emerald-500/20">
                    O
                  </div>
                  <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-slate-800 text-slate-400">
                    Upcoming
                  </span>
                </div>
                <h2 className="text-lg font-bold text-white mb-1">Ola Mobility</h2>
                <p className="text-xs text-slate-400 leading-relaxed">
                  ANI Technologies registered hub nodes, service radius controls, and statutory depot locations.
                </p>
              </div>
              <div className="pt-4 mt-6 border-t border-slate-800/80 text-[11px] text-slate-500 font-mono">
                Platform Dataset Locked
              </div>
            </div>
          </div>

          {/* Quick Access to Community Feedback & Discrepancy Reports */}
          <div
            onClick={() => {
              setSelectedFleet('rapido');
              setActiveTab('reports');
            }}
            className="mt-6 p-4 rounded-2xl border border-purple-500/30 bg-purple-500/10 hover:bg-purple-500/15 cursor-pointer flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 transition-all group"
          >
            <div className="flex items-center space-x-3.5">
              <div className="w-11 h-11 rounded-xl bg-purple-600/20 border border-purple-500/40 text-purple-300 flex items-center justify-center text-xl shrink-0 group-hover:scale-105 transition-transform">
                📢
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <h3 className="text-sm font-bold text-white group-hover:text-purple-300 transition-colors">
                    Community Discrepancy & Office Reports
                  </h3>
                  {pendingReportsCount > 0 ? (
                    <span className="px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[10px] font-bold animate-pulse">
                      {pendingReportsCount} Pending
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-semibold">
                      Up to date
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Review verified office moves, address updates, and boundary suggestions reported by users on rapido.taxi. 1-click apply to live directory.
                </p>
              </div>
            </div>
            <span className="text-purple-400 text-xs font-bold inline-flex items-center space-x-1 shrink-0 group-hover:translate-x-1 transition-transform">
              <span>Open Reports Console</span>
              <span>&rarr;</span>
            </span>
          </div>
        </main>
      ) : (
        /* ================= 2. RAPIDO HIGH-DENSITY OPERATIONS CONSOLE ================= */
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Sub-header for Active Fleet Platform */}
          <div className="h-auto sm:h-12 border-b border-slate-800 bg-slate-950 px-3 sm:px-6 py-2 sm:py-0 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center space-x-2 sm:space-x-3">
              <button
                onClick={() => navigateToFleet(null)}
                className="text-xs text-slate-400 hover:text-white flex items-center space-x-1 font-semibold"
              >
                <span>&larr;</span>
                <span className="hidden sm:inline">Fleet Dashboard</span>
              </button>
              <span className="text-slate-600">/</span>
              <div className="flex items-center space-x-2">
                <span className="w-2 h-2 rounded-full bg-amber-400"></span>
                <span className="font-bold text-xs uppercase text-amber-400 tracking-wider">
                  {selectedFleet} Operations
                </span>
                <span className="text-[10px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded font-mono hidden sm:inline">
                  {cities.length} Cities | {offices.length} Offices
                </span>
              </div>
            </div>

            {/* Inner Tabs for the Active Fleet */}
            <div className="flex items-center space-x-1 sm:space-x-2 bg-slate-900 p-1 rounded-xl border border-slate-800 overflow-x-auto max-w-full">
              <button
                onClick={() => setActiveTab('cities')}
                className={`px-2.5 sm:px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                  activeTab === 'cities' ? 'bg-amber-400 text-slate-950 shadow' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Cities ({cities.length})
              </button>
              <button
                onClick={() => setActiveTab('offices')}
                className={`px-2.5 sm:px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                  activeTab === 'offices' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Offices ({offices.length})
              </button>
              <button
                onClick={() => setActiveTab('boundaries')}
                className={`px-2.5 sm:px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                  activeTab === 'boundaries' ? 'bg-emerald-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Boundaries
              </button>
              <button
                onClick={() => setActiveTab('reports')}
                className={`px-2.5 sm:px-3 py-1 text-xs font-bold rounded-lg transition-all flex items-center space-x-1.5 ${
                  activeTab === 'reports' ? 'bg-purple-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span>Community Reports</span>
                {pendingReportsCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px] font-bold">
                    {pendingReportsCount}
                  </span>
                )}
              </button>
              <button
                onClick={() => setActiveTab('vault')}
                className={`px-2.5 sm:px-3 py-1 text-xs font-bold rounded-lg transition-all flex items-center space-x-1.5 ${
                  activeTab === 'vault' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span>🔐</span>
                <span>Vault & Payloads</span>
              </button>
            </div>
          </div>

          {/* TAB 1: OPERATING CITIES (High Density Split-Pane with Search & In-Place Edit) */}
          {activeTab === 'cities' && (
            <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
              {/* Left Column: Searchable Table / List of Cities */}
              <div className="w-full md:w-3/5 border-b md:border-b-0 md:border-r border-slate-800 flex flex-col h-1/2 md:h-full">
                <div className="p-3 border-b border-slate-800 bg-slate-900/60 flex items-center justify-between gap-3">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      placeholder="Filter cities by name or state..."
                      value={citySearchFilter}
                      onChange={(e) => setCitySearchFilter(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                    />
                    {citySearchFilter && (
                      <button
                        onClick={() => setCitySearchFilter('')}
                        className="absolute right-2.5 top-1.5 text-slate-500 hover:text-white text-xs"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-400 font-mono shrink-0">
                    Showing {filteredCities.length} of {cities.length}
                  </span>
                </div>

                <div className="flex-1 overflow-y-auto divide-y divide-slate-800/60 p-2 space-y-1">
                  {filteredCities.map((city) => (
                    <div
                      key={city.id}
                      className="p-2.5 hover:bg-slate-900/90 rounded-xl flex items-center justify-between transition-colors border border-transparent hover:border-slate-800"
                    >
                      <div className="flex-1 min-w-0 pr-3">
                        <div className="flex items-center space-x-2">
                          <span className="font-bold text-xs text-white">{city.name}</span>
                          <span className="text-[10px] bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded font-medium">
                            {city.state}
                          </span>
                          <span className="text-[10px] text-slate-500 font-mono">
                            ({city.lat.toFixed(3)}, {city.lng.toFixed(3)})
                          </span>
                        </div>

                        {/* Physical City Office Address display */}
                        {city.address && (
                          <div className="mt-1.5 text-[11px] text-amber-300/90 flex items-start space-x-1.5 bg-amber-500/10 border border-amber-500/20 rounded-md px-2 py-1 max-w-xl">
                            <span className="shrink-0 text-xs">🏢</span>
                            <div className="truncate">
                              <span className="font-semibold text-amber-400">Office: </span>
                              <span>{city.address}</span>
                              {city.pincode && <span className="font-mono text-slate-400 ml-1">({city.pincode})</span>}
                              {city.landmarkNote && (
                                <span className="text-slate-400 italic ml-1.5">• 📍 {city.landmarkNote}</span>
                              )}
                            </div>
                          </div>
                        )}

                        <div className="flex items-center space-x-1.5 mt-1">
                          {city.services.map((s) => (
                            <span key={s} className="text-[9px] uppercase font-bold text-amber-400 bg-amber-400/10 px-1.5 py-0.2 rounded">
                              {s}
                            </span>
                          ))}
                          {city.notes && (
                            <span className="text-[10px] text-slate-400 italic">
                              • {city.notes}
                            </span>
                          )}
                        </div>

                        {/* Cluster Tag */}
                        {city.clusterName && (
                          <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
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
                      </div>

                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => {
                            setEditingCity(city);
                            setIsCityModalOpen(true);
                          }}
                          className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
                        >
                          ✏️ Edit
                        </button>
                        <button
                          onClick={() => handleToggleCity(city.id)}
                          className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-colors ${
                            city.active
                              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/30'
                              : 'bg-rose-500/20 text-rose-400 border border-rose-500/30 hover:bg-rose-500/30'
                          }`}
                        >
                          {city.active ? 'Active' : 'Disabled'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right Column: Register City Form & Quick Metrics */}
              <div className="w-full md:w-2/5 p-4 sm:p-6 overflow-y-auto bg-slate-900/30 flex flex-col justify-between h-1/2 md:h-full">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-bold text-sm text-amber-400">Register New Operating City</h3>
                    <span className="text-[10px] bg-amber-400/10 text-amber-400 px-2 py-0.5 rounded font-mono">
                      Realtime Publish
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mb-6 leading-relaxed">
                    Instantly expand Rapido's active directory. Newly registered cities automatically resolve routing and appear in the public portal.
                  </p>

                  {addCityFeedback && (
                    <div
                      className={`mb-4 p-3 rounded-xl border text-xs font-medium leading-relaxed flex items-start space-x-2 ${
                        addCityFeedback.type === 'success'
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                          : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                      }`}
                    >
                      <span className="font-bold">{addCityFeedback.type === 'success' ? '✓' : '⚠'}</span>
                      <span>{addCityFeedback.message}</span>
                    </div>
                  )}

                  <form onSubmit={handleAddCity} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">City Name</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Bhagalpur"
                        value={newCityName}
                        onChange={(e) => setNewCityName(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-semibold text-slate-300">State / Province</label>
                        <button
                          type="button"
                          onClick={() => handleAutoGeocode()}
                          disabled={isGeocoding || !newCityName.trim()}
                          className="text-[11px] text-amber-400 hover:text-amber-300 font-semibold flex items-center space-x-1 disabled:opacity-40"
                          title="Query OpenStreetMap Nominatim for GPS decimal coordinates"
                        >
                          <span>{isGeocoding ? 'Detecting coordinates...' : '📍 Auto-Detect Coordinates'}</span>
                        </button>
                      </div>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Bihar"
                        value={newCityState}
                        onChange={(e) => setNewCityState(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">Latitude</label>
                        <input
                          type="number"
                          step="any"
                          placeholder="e.g. 25.2425"
                          value={newCityLat}
                          onChange={(e) => setNewCityLat(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">Longitude</label>
                        <input
                          type="number"
                          step="any"
                          placeholder="e.g. 86.9842"
                          value={newCityLng}
                          onChange={(e) => setNewCityLng(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-semibold text-slate-300 flex items-center space-x-1">
                          <span>🏢</span>
                          <span>Physical City Office Address (Optional)</span>
                        </label>
                        <span className="text-[10px] text-slate-500 font-mono">Operations Hub</span>
                      </div>
                      <input
                        type="text"
                        placeholder="e.g. 3rd Floor, Sai Prithvi Arcade, Madhapur"
                        value={newCityAddress}
                        onChange={(e) => setNewCityAddress(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">Landmark Hint</label>
                        <input
                          type="text"
                          placeholder="e.g. Near Kavuri Hills"
                          value={newCityLandmark}
                          onChange={(e) => setNewCityLandmark(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">Postal Pincode</label>
                        <input
                          type="text"
                          placeholder="e.g. 500081"
                          value={newCityPincode}
                          onChange={(e) => setNewCityPincode(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none font-mono"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isAddingCity || isGeocoding}
                      className="w-full py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold rounded-xl text-xs transition-colors shadow-lg shadow-amber-400/20 disabled:opacity-50"
                    >
                      {isAddingCity
                        ? 'Registering & Publishing...'
                        : isGeocoding
                        ? 'Detecting GPS Coordinates...'
                        : '+ Register City into Rapido Network'}
                    </button>
                  </form>
                </div>

                <div className="p-4 rounded-xl border border-slate-800 bg-slate-950/80 mt-6">
                  <div className="text-xs font-bold text-slate-300 mb-1">Data Safety Protocol</div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Edits made here update the authorized state immediately. Public users accessing rapido.taxi.silenvault.com receive updated servicing geometry on refresh.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: REGISTERED OFFICES (With Bulk Ingestion, Clipboard Paste, and File Upload) */}
          {activeTab === 'offices' && (
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-4 border-b border-slate-800">
                <div>
                  <h3 className="font-bold text-base text-blue-400">
                    Official City Offices & Support Hubs ({offices.length})
                  </h3>
                  <p className="text-xs text-slate-400">
                    Manage corporate headquarters, regional branches, and legal service addresses.
                  </p>
                </div>

                <div className="flex items-center space-x-3 w-full md:w-auto">
                  <input
                    type="text"
                    placeholder="Search offices by name or city..."
                    value={officeSearchFilter}
                    onChange={(e) => setOfficeSearchFilter(e.target.value)}
                    className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 w-64"
                  />
                  <button
                    onClick={() => setIsPayloadModalOpen(true)}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-600/20 flex items-center space-x-2 shrink-0 transition-all hover:scale-105"
                  >
                    <span>📋</span>
                    <span>Bulk Upload / Paste Payload</span>
                  </button>
                </div>
              </div>

              {/* Office Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredOffices.map((office) => (
                  <div
                    key={office.id}
                    className="border border-slate-800 rounded-xl p-4 bg-slate-900/60 space-y-2 hover:border-slate-700 transition-colors flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex justify-between items-start mb-1">
                        <span className="font-bold text-xs text-white">{office.name}</span>
                        <span className="text-[10px] bg-blue-500/20 text-blue-300 px-1.5 py-0.5 rounded font-mono">
                          {office.state}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-relaxed">{office.address}</p>
                    </div>

                    {editingOfficeId === office.id ? (
                      <div className="pt-2 border-t border-slate-800 space-y-2">
                        <input
                          type="text"
                          value={landmarkNote}
                          placeholder="e.g. Near Metro Pillar 14"
                          onChange={(e) => setLandmarkNote(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1 text-xs text-white"
                        />
                        <div className="flex space-x-2">
                          <button
                            onClick={() => handleSaveOfficeLandmark(office.id)}
                            className="px-2.5 py-1 bg-emerald-500 text-slate-950 font-bold text-[10px] rounded"
                          >
                            Save
                          </button>
                          <button
                            onClick={() => setEditingOfficeId(null)}
                            className="px-2.5 py-1 bg-slate-800 text-slate-300 text-[10px] rounded"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex justify-between items-center pt-2 border-t border-slate-800">
                        <span className="text-xs text-cyan-400 truncate max-w-[200px]">
                          Landmark: {office.landmarkNote || 'None set'}
                        </span>
                        <button
                          onClick={() => {
                            setEditingOfficeId(office.id);
                            setLandmarkNote(office.landmarkNote || '');
                          }}
                          className="text-[11px] text-amber-400 hover:text-amber-300 font-semibold shrink-0"
                        >
                          Edit Landmark
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: GEOJSON BOUNDARY EDITOR */}
          {activeTab === 'boundaries' && (
            <div className="flex-1 p-6 overflow-y-auto space-y-4">
              <h3 className="font-bold text-sm text-emerald-400">Custom Municipal Boundary & GeoJSON Editor</h3>
              <p className="text-xs text-slate-400">
                Paste or inspect raw GeoJSON polygons to overwrite boundaries for any active operating city.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="border border-slate-800 rounded-xl p-4 bg-slate-900/60 space-y-3">
                  <label className="block text-xs font-semibold text-slate-300">Select City</label>
                  <select
                    value={selectedCityId || ''}
                    onChange={(e) => setSelectedCityId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                  >
                    <option value="">-- Choose City --</option>
                    {cities.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.state})
                      </option>
                    ))}
                  </select>

                  <label className="block text-xs font-semibold text-slate-300">Raw GeoJSON Polygon</label>
                  <textarea
                    rows={10}
                    value={rawGeoJson}
                    onChange={(e) => setRawGeoJson(e.target.value)}
                    placeholder='{"type": "Polygon", "coordinates": [...]}'
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg p-3 text-xs font-mono text-emerald-400 focus:outline-none"
                  />

                  <button
                    type="button"
                    onClick={() => {
                      if (!selectedCityId || !rawGeoJson) return;
                      alert(`Updated municipal boundary for city [${selectedCityId}].`);
                    }}
                    className="w-full py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-lg text-xs shadow"
                  >
                    Update & Publish Boundary
                  </button>
                </div>

                <div className="col-span-1 md:col-span-2 border border-slate-800 rounded-xl p-4 bg-slate-900/30 flex items-center justify-center text-slate-500 text-xs">
                  Map preview canvas will render the uploaded GeoJSON geometry before publishing.
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: COMMUNITY DISCREPANCY & OFFICE REPORTS */}
          {activeTab === 'reports' && (
            <FeedbackReportsTab
              cities={cities}
              onCityUpdated={(updated) => {
                setCities((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
              }}
            />
          )}

          {/* TAB 5: VAULT & PAYLOADS */}
          {activeTab === 'vault' && (
            <div className="flex-1 p-6 overflow-y-auto space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl border border-indigo-500/30 bg-indigo-950/20">
                <div>
                  <h3 className="font-bold text-sm text-indigo-300 flex items-center gap-2">
                    <span>🔐</span>
                    <span>Admin Backup & Payload Vault</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Store and sync bookmarklets, scripts, and bulk office payloads across your work PC and mobile devices.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPayloadModalOpen(true)}
                  className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-indigo-600/20 shrink-0 transition-all cursor-pointer"
                >
                  Open Payload Vault ↗
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* City Edit Drawer Modal */}
      <CityEditModal
        city={editingCity}
        isOpen={isCityModalOpen}
        onClose={() => {
          setIsCityModalOpen(false);
          setEditingCity(null);
        }}
        onSave={handleSaveCityEdit}
      />

      {/* Bulk Office Payload Modal */}
      <OfficePayloadModal
        isOpen={isPayloadModalOpen}
        onClose={() => setIsPayloadModalOpen(false)}
      />

      {/* Realtime Admin Toast Notification */}
      {adminToast && (
        <div className="fixed bottom-6 right-6 z-50 max-w-md shadow-2xl animate-fade-in pointer-events-none">
          <div
            className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-center space-x-2.5 backdrop-blur-md ${
              adminToast.type === 'success'
                ? 'bg-emerald-950/95 border-emerald-500/50 text-emerald-200 shadow-emerald-950/60'
                : 'bg-rose-950/95 border-rose-500/50 text-rose-200 shadow-rose-950/60'
            }`}
          >
            <span className="text-sm shrink-0">{adminToast.type === 'success' ? '✓' : '⚠'}</span>
            <span className="leading-snug">{adminToast.message}</span>
          </div>
        </div>
      )}
    </div>
  );
}
