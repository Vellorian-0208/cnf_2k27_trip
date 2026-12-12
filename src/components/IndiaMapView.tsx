import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  AlertTriangle,
  ArrowRight,
  Bus,
  CheckCircle2,
  Clock,
  GitCompareArrows,
  Heart,
  MessageSquare,
  RotateCcw,
  Ship,
  ThumbsUp,
  TrainFront,
  X,
} from 'lucide-react';
import type { Coordinates, Destination, FeedbackEntry, VoteOption } from '../types/trip';
import { formatINR, getScenarioForMode, type CostMode } from '../utils/scoring';
import { buildConsensusMap } from '../utils/reviewIntelligence';

export type MapFilter =
  | 'all'
  | '3d2n'
  | '2d1n'
  | 'fits_8k'
  | 'pref_14h'
  | 'beaches'
  | 'hills_forest'
  | 'favorites';

interface IndiaMapViewProps {
  destinations: Destination[];
  originCoords: Coordinates;
  selectedId: string | null;
  onSelectDestination: (id: string | null) => void;
  onOpenExplorer: (id: string) => void;
  favorites: Set<string>;
  onToggleFavorite: (id: string) => void;
  compareIds: string[];
  onToggleCompare: (id: string) => void;
  costMode: CostMode;
  onChangeCostMode: (mode: CostMode) => void;
  feedbackEntries: FeedbackEntry[];
  travelerName: string;
  onChangeTravelerName: (name: string) => void;
  onSubmitFeedback: (payload: {
    destinationId: string;
    author: string;
    vote: VoteOption;
    comment: string;
  }) => Promise<void>;
  onOpenReviews: () => void;
}

function modeIcon(mode: string) {
  if (mode === 'train') return <TrainFront className="h-3.5 w-3.5 text-cyan-400" />;
  if (mode === 'ferry') return <Ship className="h-3.5 w-3.5 text-sky-400" />;
  return <Bus className="h-3.5 w-3.5 text-amber-400" />;
}

const PIN_LABEL_SIDE: Record<string, 'left' | 'right' | 'top' | 'bottom'> = {
  'kolad-alibaug': 'left',
  goa: 'left',
  gokarna: 'left',
  'udupi-mulki': 'left',
  dandeli: 'right',
  chikkamagaluru: 'right',
  pondicherry: 'right',
  'gopalpur-chilika': 'right',
  korba: 'right',
  nagpur: 'top',
  chikhaldara: 'left',
  'medak-pocharam': 'top',
  'ananthagiri-kotpally': 'left',
  somasila: 'bottom',
};

export function IndiaMapView({
  destinations,
  originCoords,
  selectedId,
  onSelectDestination,
  onOpenExplorer,
  favorites,
  onToggleFavorite,
  compareIds,
  onToggleCompare,
  costMode,
  onChangeCostMode,
  feedbackEntries,
  travelerName,
  onChangeTravelerName,
  onSubmitFeedback,
  onOpenReviews,
}: IndiaMapViewProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);

  const [filter, setFilter] = useState<MapFilter>('all');
  const [quickLikePrompt, setQuickLikePrompt] = useState(false);
  const [likingBusy, setLikingBusy] = useState(false);

  const filteredDestinations = useMemo(() => {
    return destinations.filter((d) => {
      const scen = getScenarioForMode(d, costMode);
      if (filter === '3d2n') return d.durationTier === '3d2n';
      if (filter === '2d1n') return d.durationTier === '2d1n';
      if (filter === 'fits_8k') return !d.isDemoted && scen.cost <= 8000;
      if (filter === 'pref_14h') return d.transitSummary.capStatus === 'pass_14';
      if (filter === 'beaches') return d.categories.some((c) => c.toLowerCase().includes('beach'));
      if (filter === 'hills_forest')
        return d.categories.some(
          (c) => c.includes('Hills') || c.includes('Wildlife') || c.includes('River')
        );
      if (filter === 'favorites') return favorites.has(d.id);
      return true;
    });
  }, [destinations, filter, favorites, costMode]);

  const selectedDest = useMemo(
    () => destinations.find((d) => d.id === selectedId) || null,
    [destinations, selectedId]
  );

  const consensusMap = useMemo(() => buildConsensusMap(feedbackEntries), [feedbackEntries]);

  useEffect(() => {
    setQuickLikePrompt(false);
  }, [selectedId]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [17.4, 78.6],
      zoom: 5,
      minZoom: 4,
      maxZoom: 12,
      zoomControl: false,
      attributionControl: true,
    });

    L.control.zoom({ position: 'bottomleft' }).addTo(map);

    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Tiles &copy; Esri &mdash; Esri, HERE, Garmin, &copy; OpenStreetMap',
        maxZoom: 16,
        className: 'esri-dark-base-tiles',
      }
    ).addTo(map);

    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 16,
        zIndex: 2,
        className: 'esri-dark-ref-tiles',
      }
    ).addTo(map);

    const markersLayer = L.layerGroup().addTo(map);
    const routeLayer = L.layerGroup().addTo(map);

    mapRef.current = map;
    layerGroupRef.current = markersLayer;
    routeLayerRef.current = routeLayer;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      routeLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerGroupRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    // Origin Pin (Hyderabad)
    const originIcon = L.divIcon({
      className: 'custom-origin-marker',
      iconSize: [140, 42],
      iconAnchor: [16, 21],
      html: `
        <div style="display:flex;align-items:center;gap:8px;pointer-events:auto;">
          <div style="position:relative;width:16px;height:16px;display:flex;align-items:center;justify-content:center;">
            <span class="origin-pulse" style="position:absolute;inset:-4px;border-radius:9999px;background:rgba(34,211,238,0.45);"></span>
            <span style="width:12px;height:12px;border-radius:9999px;background:#22d3ee;border:2px solid #070b12;box-shadow:0 0 12px #22d3ee;"></span>
          </div>
          <div style="background:rgba(8,13,23,0.92);border:1px solid rgba(34,211,238,0.45);color:#cffafe;padding:3px 9px;border-radius:9999px;font-size:11px;font-weight:600;white-space:nowrap;backdrop-filter:blur(8px);box-shadow:0 8px 20px rgba(0,0,0,0.45);">
            START · Hyderabad
          </div>
        </div>
      `,
    });

    L.marker([originCoords.lat, originCoords.lng], { icon: originIcon, zIndexOffset: 500 })
      .bindTooltip(
        `<div style="padding:10px 12px;min-width:210px;">
          <div style="font-weight:700;color:#22d3ee;font-size:12px;">BITS Pilani Hyderabad / Secunderabad</div>
          <div style="color:#94a3b8;font-size:11px;margin-top:3px;">3D/2N: Jan 23–27, 2027 · 2D/1N: Regular Weekends</div>
        </div>`,
        { className: 'atlas-tooltip', direction: 'top', offset: [0, -10] }
      )
      .addTo(layer);

    filteredDestinations.forEach((dest) => {
      const scen = getScenarioForMode(dest, costMode);
      const isSelected = dest.id === selectedId;
      const isFav = favorites.has(dest.id);
      const counts = consensusMap.get(dest.id);

      let dotColor = dest.durationTier === '2d1n' ? '#38bdf8' : '#10b981';
      let borderColor =
        dest.durationTier === '2d1n' ? 'rgba(56,189,248,0.55)' : 'rgba(16,185,129,0.5)';
      if (dest.isDemoted || dest.transitSummary.capStatus === 'violates_20') {
        dotColor = '#fb7185';
        borderColor = 'rgba(251,113,133,0.5)';
      } else if (scen.cost > 8000 || dest.overviewCost.budgetStatus === 'conditional') {
        dotColor = '#f59e0b';
        borderColor = 'rgba(245,158,11,0.5)';
      }

      if (isSelected) borderColor = '#fbbf24';

      const bg = isSelected ? 'rgba(245,158,11,0.24)' : 'rgba(9,15,27,0.92)';
      const costK = `₹${(scen.cost / 1000).toFixed(1)}k`;
      const side = PIN_LABEL_SIDE[dest.id] || 'right';

      const pillHtml = `
        <div style="display:inline-flex;align-items:center;gap:5px;padding:3px 8px;border-radius:9999px;background:${bg};border:1.5px solid ${borderColor};box-shadow:${
          isSelected ? '0 0 18px rgba(245,158,11,0.45)' : '0 6px 16px rgba(0,0,0,0.65)'
        };backdrop-filter:blur(10px);white-space:nowrap;">
          <span style="font-size:11px;font-weight:600;color:${
            isSelected ? '#fef3c7' : '#f1f5f9'
          };">${dest.shortName}</span>
          <span style="font-family:'JetBrains Mono',monospace;font-size:10px;font-weight:600;color:${
            scen.cost <= 8000 && !dest.isDemoted ? '#34d399' : '#fbbf24'
          };">${costK}</span>
          ${
            counts && counts.totalPositive > 0
              ? `<span style="color:#67e8f9;font-size:9.5px;font-weight:700;">👍${counts.totalPositive}</span>`
              : ''
          }
          ${isFav ? `<span style="color:#fb7185;font-size:9.5px;">♥</span>` : ''}
        </div>
      `;

      const dotHtml = `
        <span style="width:11px;height:11px;border-radius:9999px;background:${dotColor};border:2px solid #070b12;box-shadow:0 0 10px ${dotColor};display:block;flex-shrink:0;"></span>
      `;

      const markerHtml =
        side === 'left'
          ? `<div style="position:relative;width:12px;height:12px;cursor:pointer;">
               <div style="position:absolute;top:0;left:0;">${dotHtml}</div>
               <div style="position:absolute;top:50%;right:16px;transform:translateY(-50%);">${pillHtml}</div>
             </div>`
          : side === 'top'
          ? `<div style="position:relative;width:12px;height:12px;cursor:pointer;">
               <div style="position:absolute;top:0;left:0;">${dotHtml}</div>
               <div style="position:absolute;bottom:16px;left:50%;transform:translateX(-50%);">${pillHtml}</div>
             </div>`
          : side === 'bottom'
          ? `<div style="position:relative;width:12px;height:12px;cursor:pointer;">
               <div style="position:absolute;top:0;left:0;">${dotHtml}</div>
               <div style="position:absolute;top:16px;left:50%;transform:translateX(-50%);">${pillHtml}</div>
             </div>`
          : `<div style="position:relative;width:12px;height:12px;cursor:pointer;">
               <div style="position:absolute;top:0;left:0;">${dotHtml}</div>
               <div style="position:absolute;top:50%;left:16px;transform:translateY(-50%);">${pillHtml}</div>
             </div>`;

      const pinIcon = L.divIcon({
        className: 'custom-dest-marker',
        iconSize: [12, 12],
        iconAnchor: [6, 6],
        html: markerHtml,
      });

      const marker = L.marker([dest.coordinates.lat, dest.coordinates.lng], {
        icon: pinIcon,
        zIndexOffset: isSelected ? 1000 : 200,
      });

      const capBadge =
        dest.transitSummary.capStatus === 'pass_14'
          ? '≤14h Pref'
          : dest.transitSummary.capStatus === 'violates_20'
          ? '>20h Fails Cap'
          : '≤18h Flex';

      marker.bindTooltip(
        `<div style="padding:11px 13px;min-width:240px;max-width:275px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <span style="font-weight:700;font-size:13px;color:#f8fafc;">${dest.shortName}</span>
            <span style="font-family:'JetBrains Mono',monospace;font-size:12px;font-weight:700;color:${
              scen.cost <= 8000 ? '#34d399' : '#fbbf24'
            };">${formatINR(scen.cost)}/pp</span>
          </div>
          <div style="font-size:11px;color:#94a3b8;margin-top:3px;">${dest.durationLabel} · ${
          dest.terrainVibe
        }</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:7px;font-size:10.5px;">
            <span style="background:rgba(30,41,59,0.9);color:#cbd5e1;padding:2px 7px;border-radius:6px;">${
              dest.transitSummary.doorToDoorHoursText.split('/')[0].trim()
            }</span>
            <span style="background:rgba(30,41,59,0.9);color:${
              dest.transitSummary.capStatus === 'violates_20' ? '#fda4af' : '#67e8f9'
            };padding:2px 7px;border-radius:6px;">${capBadge}</span>
            ${
              counts && counts.totalPositive > 0
                ? `<span style="background:rgba(34,211,238,0.16);color:#67e8f9;padding:2px 7px;border-radius:6px;">👍 ${counts.totalPositive} likes</span>`
                : ''
            }
          </div>
          <div style="font-size:10.5px;color:#fbbf24;margin-top:7px;">Click pin to view route &amp; zoom in →</div>
        </div>`,
        { className: 'atlas-tooltip', direction: 'top', offset: [0, -14] }
      );

      marker.on('click', () => {
        onSelectDestination(dest.id);
      });

      marker.addTo(layer);
    });
  }, [
    filteredDestinations,
    originCoords,
    selectedId,
    favorites,
    costMode,
    consensusMap,
    onSelectDestination,
  ]);

  useEffect(() => {
    const map = mapRef.current;
    const routeLayer = routeLayerRef.current;
    if (!map || !routeLayer) return;

    routeLayer.clearLayers();

    if (!selectedDest) {
      map.flyTo([17.3, 78.7], 5, { duration: 1.0 });
      return;
    }

    const boundsPoints: L.LatLngExpression[] = [];

    selectedDest.schematicCorridor.forEach((leg, idx) => {
      const fromPt: L.LatLngExpression = [leg.from.lat, leg.from.lng];
      const toPt: L.LatLngExpression = [leg.to.lat, leg.to.lng];
      boundsPoints.push(fromPt, toPt);

      const lineColor = selectedDest.isDemoted
        ? '#fb7185'
        : leg.mode === 'train'
        ? '#22d3ee'
        : leg.mode === 'ferry'
        ? '#38bdf8'
        : '#f59e0b';

      L.polyline([fromPt, toPt], {
        color: lineColor,
        weight: 6,
        opacity: 0.18,
      }).addTo(routeLayer);

      L.polyline([fromPt, toPt], {
        color: lineColor,
        weight: 2.8,
        dashArray: '8, 10',
        opacity: 0.92,
        className: 'animated-route-line',
      }).addTo(routeLayer);

      if (idx > 0) {
        const hubIcon = L.divIcon({
          className: 'hub-node',
          iconSize: [120, 24],
          iconAnchor: [6, 12],
          html: `
            <div style="display:flex;align-items:center;gap:5px;">
              <span style="width:9px;height:9px;border-radius:9999px;background:#0f172a;border:2px solid #22d3ee;"></span>
              <span style="background:rgba(8,13,23,0.9);border:1px solid rgba(56,189,248,0.4);color:#bae6fd;padding:2px 7px;border-radius:6px;font-size:10px;font-weight:600;white-space:nowrap;">${leg.from.label}</span>
            </div>
          `,
        });
        L.marker(fromPt, { icon: hubIcon, interactive: false }).addTo(routeLayer);
      }
    });

    if (boundsPoints.length >= 2) {
      const bounds = L.latLngBounds(boundsPoints);
      const isDesktop = window.innerWidth >= 1024;
      map.flyToBounds(bounds, {
        paddingTopLeft: [45, 90],
        paddingBottomRight: isDesktop ? [460, 85] : [35, 290],
        duration: 1.1,
        maxZoom: selectedDest.durationTier === '2d1n' ? 8 : 7,
      });
    }
  }, [selectedDest]);

  const activeScenario = selectedDest ? getScenarioForMode(selectedDest, costMode) : null;
  const selectedConsensus = selectedDest ? consensusMap.get(selectedDest.id) : undefined;

  async function handleQuickLike() {
    if (!selectedDest) return;
    if (!travelerName.trim()) {
      setQuickLikePrompt(true);
      return;
    }
    setLikingBusy(true);
    try {
      await onSubmitFeedback({
        destinationId: selectedDest.id,
        author: travelerName.trim(),
        vote: 'like',
        comment: '',
      });
      setQuickLikePrompt(false);
    } finally {
      setLikingBusy(false);
    }
  }

  return (
    <div className="relative h-[calc(100vh-56px)] w-full overflow-hidden bg-[#070b12]">
      <div ref={mapContainerRef} className="h-full w-full" />

      {/* Top-left Constraint Filters + Cost Scenario Toggle */}
      <div className="pointer-events-none absolute top-3 right-3 left-3 z-[450] flex flex-col gap-2 sm:top-4 sm:right-auto sm:left-4 sm:max-w-3xl">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-800/80 bg-[#080d17]/90 p-1.5 backdrop-blur-xl shadow-2xl">
          {(
            [
              ['all', `All (${destinations.length})`],
              ['3d2n', '3D/2N (11)'],
              ['2d1n', '2D/1N (3)'],
              ['fits_8k', 'Fits ≤₹8k'],
              ['pref_14h', '≤14h Pref'],
              ['beaches', 'Beaches'],
              ['hills_forest', 'Hills & Rivers'],
              ['favorites', `★ Saved (${favorites.size})`],
            ] as [MapFilter, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`rounded-xl px-2.5 py-1.5 text-[11.5px] font-medium transition ${
                filter === key
                  ? 'bg-amber-500 text-slate-950 shadow-sm shadow-amber-500/25'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="pointer-events-auto inline-flex w-fit flex-wrap items-center gap-1 rounded-xl border border-slate-800/80 bg-[#080d17]/90 px-2 py-1 text-[11px] backdrop-blur-xl">
          <span className="mr-1 font-medium text-slate-400">Pricing Mode:</span>
          {(
            [
              ['overview', 'Sheet Baseline'],
              ['budget', 'Lowest Viable'],
              ['balanced', 'Balanced'],
              ['direct_bus', 'Direct Bus / Peak'],
            ] as [CostMode, string][]
          ).map(([mode, label]) => (
            <button
              key={mode}
              onClick={() => onChangeCostMode(mode)}
              className={`rounded-lg px-2 py-1 font-medium transition ${
                costMode === mode
                  ? 'bg-cyan-500/20 text-cyan-300 ring-1 ring-cyan-500/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Selected Destination Route & Preview Drawer */}
      {selectedDest && activeScenario && (
        <aside className="absolute right-3 bottom-16 left-3 z-[460] max-h-[58vh] overflow-y-auto rounded-2xl border border-slate-700/70 bg-[#090f1d]/95 shadow-2xl backdrop-blur-2xl sm:top-4 sm:right-4 sm:bottom-16 sm:left-auto sm:max-h-none sm:w-[410px]">
          <div className="relative h-36 w-full overflow-hidden sm:h-44">
            {selectedDest.photos[0] ? (
              <img
                src={selectedDest.photos[0].url}
                alt={selectedDest.shortName}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="h-full w-full bg-gradient-to-br from-slate-800 to-slate-950" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#090f1d] via-[#090f1d]/45 to-transparent" />

            <div className="absolute top-3 right-3 flex items-center gap-1.5">
              <button
                onClick={() => onToggleFavorite(selectedDest.id)}
                title="Save to personal shortlist"
                className={`rounded-full border p-2 backdrop-blur-md transition ${
                  favorites.has(selectedDest.id)
                    ? 'border-rose-400/50 bg-rose-500/25 text-rose-300'
                    : 'border-slate-700/80 bg-slate-950/65 text-slate-300 hover:text-white'
                }`}
              >
                <Heart
                  className={`h-4 w-4 ${favorites.has(selectedDest.id) ? 'fill-current' : ''}`}
                />
              </button>
              <button
                onClick={() => onSelectDestination(null)}
                title="Reset India Map"
                className="rounded-full border border-slate-700/80 bg-slate-950/65 p-2 text-slate-300 backdrop-blur-md transition hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="absolute right-4 bottom-3 left-4">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-full border border-amber-500/35 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                  {selectedDest.durationLabel} · {selectedDest.state}
                </span>
                {selectedDest.isDemoted && (
                  <span className="rounded-full border border-rose-500/40 bg-rose-500/20 px-2 py-0.5 text-[10px] font-semibold text-rose-200">
                    Demoted · &gt;20h Cap
                  </span>
                )}
                {selectedDest.unverifiedZeroStay && (
                  <span className="rounded-full border border-amber-500/40 bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                    Assumes ₹0 Host Stay
                  </span>
                )}
              </div>
              <h2 className="font-display mt-1 text-xl font-bold text-white">
                {selectedDest.name}
              </h2>
            </div>
          </div>

          <div className="space-y-3.5 p-4">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-slate-800 bg-slate-900/65 p-2.5">
                <div className="text-[10.5px] text-slate-400">{activeScenario.label}</div>
                <div
                  className={`font-mono-num text-lg font-bold ${
                    activeScenario.cost <= 8000 && !selectedDest.isDemoted
                      ? 'text-emerald-400'
                      : 'text-amber-300'
                  }`}
                >
                  {formatINR(activeScenario.cost)}{' '}
                  <span className="text-xs font-normal text-slate-400">/ person</span>
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/65 p-2.5">
                <div className="text-[10.5px] text-slate-400">Door-to-Door One Way</div>
                <div className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                  <span className="line-clamp-2">
                    {selectedDest.transitSummary.doorToDoorHoursText}
                  </span>
                </div>
              </div>
            </div>

            {/* 1-Tap Shared Like & Review Strip */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  onClick={handleQuickLike}
                  disabled={likingBusy}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25 disabled:opacity-50"
                >
                  <ThumbsUp className="h-3.5 w-3.5" />
                  <span>{likingBusy ? 'Saving...' : 'Like for Group'}</span>
                  <span className="font-mono-num">
                    {selectedConsensus?.totalPositive || 0}
                  </span>
                </button>

                <button
                  onClick={onOpenReviews}
                  className="inline-flex items-center gap-1 text-xs text-slate-300 hover:text-amber-300"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>{selectedConsensus?.reviewCount || 0} reviews →</span>
                </button>
              </div>

              {quickLikePrompt && (
                <div className="mt-2 flex gap-1.5">
                  <input
                    type="text"
                    value={travelerName}
                    onChange={(e) => onChangeTravelerName(e.target.value)}
                    placeholder="Your name..."
                    className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-white outline-none focus:border-amber-500"
                  />
                  <button
                    onClick={handleQuickLike}
                    className="rounded-lg bg-amber-500 px-2.5 py-1 text-xs font-bold text-slate-950"
                  >
                    Post Like
                  </button>
                </div>
              )}
            </div>

            {/* Schematic Travel Corridor */}
            <div className="rounded-xl border border-slate-800/90 bg-slate-900/50 p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                  Route Corridor
                </span>
                <span className="text-[10px] text-slate-400">Schematic · Sheet Estimates</span>
              </div>
              <div className="space-y-2">
                {selectedDest.schematicCorridor.map((leg, i) => (
                  <div key={i} className="flex items-start gap-2.5 text-xs">
                    <div className="mt-0.5 rounded-lg border border-slate-700/80 bg-slate-800/80 p-1.5">
                      {modeIcon(leg.mode)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-slate-200">
                        {leg.from.label} → {leg.to.label}
                      </div>
                      <div className="text-[11px] text-slate-400">{leg.label}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-start gap-2 text-slate-300">
                {selectedDest.isDemoted || selectedDest.overviewCost.budgetStatus === 'over' ? (
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                )}
                <span>{selectedDest.overviewCost.budgetFitText}</span>
              </div>
              <p className="rounded-lg border border-slate-800/80 bg-slate-950/60 p-2.5 text-[11.5px] leading-relaxed text-slate-300">
                <strong className="text-slate-100">Watch-out:</strong> {selectedDest.watchOuts}
              </p>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                onClick={() => onOpenExplorer(selectedDest.id)}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-400"
              >
                <span>Explore Full Guide</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                onClick={() => onToggleCompare(selectedDest.id)}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                  compareIds.includes(selectedDest.id)
                    ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-600 hover:text-white'
                }`}
              >
                <GitCompareArrows className="h-4 w-4" />
                <span>{compareIds.includes(selectedDest.id) ? 'Added' : 'Compare'}</span>
              </button>

              <button
                onClick={() => onSelectDestination(null)}
                title="Zoom back out to all India"
                className="rounded-xl border border-slate-700 bg-slate-900 p-2.5 text-slate-300 transition hover:border-slate-600 hover:text-white"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* Bottom Quick-Jump Destination Strip */}
      <div className="pointer-events-none absolute right-3 bottom-3 left-3 z-[450] flex justify-center">
        <div className="pointer-events-auto flex max-w-full items-center gap-1.5 overflow-x-auto rounded-2xl border border-slate-800/80 bg-[#080d17]/90 px-2.5 py-1.5 backdrop-blur-xl shadow-2xl">
          {filteredDestinations.map((dest) => {
            const scen = getScenarioForMode(dest, costMode);
            const active = dest.id === selectedId;
            const vc = consensusMap.get(dest.id);
            return (
              <button
                key={dest.id}
                onClick={() => onSelectDestination(dest.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? 'bg-amber-500 font-semibold text-slate-950'
                    : 'bg-slate-900/80 text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <span>{dest.shortName}</span>
                <span
                  className={`font-mono-num text-[10.5px] ${
                    active
                      ? 'text-slate-900'
                      : scen.cost <= 8000 && !dest.isDemoted
                      ? 'text-emerald-400'
                      : 'text-amber-300'
                  }`}
                >
                  ₹{(scen.cost / 1000).toFixed(1)}k
                </span>
                {vc && vc.totalPositive > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-[10px] opacity-85">
                    👍{vc.totalPositive}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
