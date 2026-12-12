import { useCallback, useEffect, useMemo, useState } from 'react';
import rawTripData from './data/tripData.json';
import { APP_CONFIG } from './config';
import type { FeedbackEntry, TripDataset, VoteOption } from './types/trip';
import type { CostMode } from './utils/scoring';
import {
  fetchFeedback,
  getSavedAppsScriptUrl,
  saveAppsScriptUrl,
  submitFeedback,
} from './services/feedbackService';
import { importWorkbookFile, refreshFromAppsScriptSheets } from './utils/xlsxParser';
import { TopNav, type AppView } from './components/TopNav';
import { IndiaMapView } from './components/IndiaMapView';
import {
  DestinationExplorer,
  type DestinationItinerary,
} from './components/DestinationExplorer';
import { ComparisonView } from './components/ComparisonView';
import { GroupReviewsView } from './components/GroupReviewsView';
import { RulesModal, SetupModal } from './components/GroupModals';

const INITIAL_DATASET = rawTripData as TripDataset;

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function App() {
  const [dataset, setDataset] = useState<TripDataset>(INITIAL_DATASET);
  const [activeView, setActiveView] = useState<AppView>('map');
  const [selectedMapId, setSelectedMapId] = useState<string | null>(null);
  const [exploreId, setExploreId] = useState<string>(
    INITIAL_DATASET.destinations[1]?.id || INITIAL_DATASET.destinations[0]?.id || 'dandeli'
  );
  const [costMode, setCostMode] = useState<CostMode>('overview');

  const [favorites, setFavorites] = useState<Set<string>>(() => {
    const saved = readJsonStorage<string[]>(APP_CONFIG.storageKeys.favorites, [
      'dandeli',
      'gokarna',
    ]);
    return new Set(saved);
  });

  const [compareIds, setCompareIds] = useState<string[]>([
    'dandeli',
    'gokarna',
    'nagpur',
    'goa',
  ]);

  const [itineraries, setItineraries] = useState<Record<string, DestinationItinerary>>(() =>
    readJsonStorage<Record<string, DestinationItinerary>>(APP_CONFIG.storageKeys.itinerary, {})
  );

  const [scriptUrl, setScriptUrl] = useState<string>(() => getSavedAppsScriptUrl());
  const [feedbackEntries, setFeedbackEntries] = useState<FeedbackEntry[]>([]);
  const [feedbackSource, setFeedbackSource] = useState<'remote' | 'local'>('local');
  const [travelerName, setTravelerName] = useState<string>(
    () => localStorage.getItem(APP_CONFIG.storageKeys.travelerName) || ''
  );

  const [rulesOpen, setRulesOpen] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadFeedback = useCallback(async (url: string) => {
    const res = await fetchFeedback(url);
    setFeedbackEntries(res.entries);
    setFeedbackSource(res.source);
    if (res.error) {
      setStatusMsg(`Apps Script check: ${res.error}`);
    } else if (res.source === 'remote') {
      setStatusMsg(`Connected to Google Sheet Feedback (${res.entries.length} entries loaded).`);
    }
  }, []);

  useEffect(() => {
    loadFeedback(scriptUrl);
  }, [scriptUrl, loadFeedback]);

  const handleToggleFavorite = useCallback((id: string) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      localStorage.setItem(APP_CONFIG.storageKeys.favorites, JSON.stringify([...next]));
      return next;
    });
  }, []);

  const handleToggleCompare = useCallback((id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) {
        return prev.length > 2 ? prev.filter((x) => x !== id) : prev;
      }
      if (prev.length >= 4) {
        return [...prev.slice(1), id];
      }
      return [...prev, id];
    });
  }, []);

  const handleUpdateItinerary = useCallback(
    (destId: string, next: DestinationItinerary) => {
      setItineraries((prev) => {
        const updated = { ...prev, [destId]: next };
        localStorage.setItem(APP_CONFIG.storageKeys.itinerary, JSON.stringify(updated));
        return updated;
      });
    },
    []
  );

  const handleChangeTravelerName = useCallback((name: string) => {
    setTravelerName(name);
    localStorage.setItem(APP_CONFIG.storageKeys.travelerName, name);
  }, []);

  const handleSubmitFeedback = useCallback(
    async (payload: {
      destinationId: string;
      author: string;
      vote: VoteOption;
      comment: string;
      tags?: string[];
    }) => {
      const res = await submitFeedback(scriptUrl, payload);
      setFeedbackEntries((prev) => [res.entry, ...prev]);
      setFeedbackSource(res.source);
      if (res.error) {
        setStatusMsg(res.error);
      }
    },
    [scriptUrl]
  );

  const handleSaveScriptUrl = useCallback((url: string) => {
    const trimmed = url.trim();
    saveAppsScriptUrl(trimmed);
    setScriptUrl(trimmed);
  }, []);

  const handleRefreshLiveSheets = useCallback(async () => {
    if (!scriptUrl) return;
    try {
      const updated = await refreshFromAppsScriptSheets(scriptUrl, dataset);
      setDataset(updated);
      setStatusMsg('Sheet overview data refreshed live from Google Apps Script.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Live refresh failed.');
    }
  }, [scriptUrl, dataset]);

  const handleUploadXlsx = useCallback(
    async (file: File) => {
      try {
        const updated = await importWorkbookFile(file, dataset);
        setDataset(updated);
        setStatusMsg(`Imported "${file.name}" successfully.`);
      } catch (err) {
        setStatusMsg(err instanceof Error ? err.message : 'Failed to parse workbook.');
      }
    },
    [dataset]
  );

  const handleOpenExplorer = useCallback((id: string) => {
    setExploreId(id);
    setSelectedMapId(id);
    setActiveView('explore');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const exploreDestination = useMemo(
    () =>
      dataset.destinations.find((d) => d.id === exploreId) || dataset.destinations[0],
    [dataset.destinations, exploreId]
  );

  const appsScriptConnected = Boolean(scriptUrl) && feedbackSource === 'remote';

  return (
    <div className="min-h-screen bg-[#070b12] text-slate-100">
      <TopNav
        activeView={activeView}
        onChangeView={setActiveView}
        compareCount={compareIds.length}
        favoritesCount={favorites.size}
        reviewsCount={feedbackEntries.length}
        appsScriptConnected={appsScriptConnected}
        onOpenRules={() => setRulesOpen(true)}
        onOpenSetup={() => setSetupOpen(true)}
      />

      {activeView === 'map' && (
        <IndiaMapView
          destinations={dataset.destinations}
          originCoords={dataset.meta.originCoords}
          selectedId={selectedMapId}
          onSelectDestination={setSelectedMapId}
          onOpenExplorer={handleOpenExplorer}
          favorites={favorites}
          onToggleFavorite={handleToggleFavorite}
          compareIds={compareIds}
          onToggleCompare={handleToggleCompare}
          costMode={costMode}
          onChangeCostMode={setCostMode}
          feedbackEntries={feedbackEntries}
          travelerName={travelerName}
          onChangeTravelerName={handleChangeTravelerName}
          onSubmitFeedback={handleSubmitFeedback}
          onOpenReviews={() => setActiveView('reviews')}
        />
      )}

      {activeView === 'explore' && exploreDestination && (
        <DestinationExplorer
          destinations={dataset.destinations}
          destination={exploreDestination}
          onSelectDestination={(id) => {
            setExploreId(id);
            setSelectedMapId(id);
          }}
          onBackToMap={() => setActiveView('map')}
          isFavorite={favorites.has(exploreDestination.id)}
          onToggleFavorite={handleToggleFavorite}
          isCompared={compareIds.includes(exploreDestination.id)}
          onToggleCompare={handleToggleCompare}
          itinerary={
            itineraries[exploreDestination.id] || { day1: [], day2: [], day3: [] }
          }
          onUpdateItinerary={handleUpdateItinerary}
          feedbackEntries={feedbackEntries}
          travelerName={travelerName}
          onChangeTravelerName={handleChangeTravelerName}
          onSubmitFeedback={handleSubmitFeedback}
          appsScriptConnected={appsScriptConnected}
          onOpenSetup={() => setSetupOpen(true)}
        />
      )}

      {activeView === 'compare' && (
        <ComparisonView
          destinations={dataset.destinations}
          compareIds={compareIds}
          onToggleCompare={handleToggleCompare}
          favorites={favorites}
          onToggleFavorite={handleToggleFavorite}
          costMode={costMode}
          onChangeCostMode={setCostMode}
          onExplore={handleOpenExplorer}
          feedbackEntries={feedbackEntries}
        />
      )}

      {activeView === 'reviews' && (
        <GroupReviewsView
          destinations={dataset.destinations}
          feedbackEntries={feedbackEntries}
          travelerName={travelerName}
          onChangeTravelerName={handleChangeTravelerName}
          onSubmitFeedback={handleSubmitFeedback}
          onExplore={handleOpenExplorer}
          appsScriptConnected={appsScriptConnected}
        />
      )}

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} meta={dataset.meta} />

      <SetupModal
        open={setupOpen}
        onClose={() => setSetupOpen(false)}
        scriptUrl={scriptUrl}
        onSaveScriptUrl={handleSaveScriptUrl}
        onRefreshFeedback={() => loadFeedback(scriptUrl)}
        onRefreshLiveSheets={handleRefreshLiveSheets}
        onUploadXlsx={handleUploadXlsx}
        sheetUrl={dataset.meta.sheetUrl}
        syncedAt={dataset.syncedAt}
        statusMsg={statusMsg}
      />
    </div>
  );
}

export default App;
