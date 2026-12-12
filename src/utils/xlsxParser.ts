import * as XLSX from 'xlsx';
import type { Destination, TripDataset } from '../types/trip';

function clean(v: unknown): string {
  if (v === null || v === undefined) return '';
  return String(v).replace(/\s+/g, ' ').trim();
}

function numVal(v: unknown, fallback = 0): number {
  if (typeof v === 'number' && !Number.isNaN(v)) return Math.round(v);
  const str = clean(v).replace(/,/g, '');
  const m = str.match(/[\d]+(?:\.\d+)?/);
  return m ? Math.round(Number(m[0])) : fallback;
}

function slugForName(name: string): string {
  const n = name.toLowerCase();
  if (n.includes('nagpur')) return 'nagpur';
  if (n.includes('gokarna')) return 'gokarna';
  if (n.includes('goa')) return 'goa';
  if (n.includes('dandeli')) return 'dandeli';
  if (n.includes('pondicherry') || n.includes('puducherry')) return 'pondicherry';
  if (n.includes('gopalpur')) return 'gopalpur-chilika';
  if (n.includes('kolad') || n.includes('alibaug')) return 'kolad-alibaug';
  if (n.includes('udupi') || n.includes('mulki')) return 'udupi-mulki';
  if (n.includes('chikkamagaluru')) return 'chikkamagaluru';
  if (n.includes('chikhaldara')) return 'chikhaldara';
  if (n.includes('korba')) return 'korba';
  if (n.includes('ananthagiri') || n.includes('kotpally')) return 'ananthagiri-kotpally';
  if (n.includes('medak') || n.includes('pocharam')) return 'medak-pocharam';
  if (n.includes('somasila')) return 'somasila';
  return n.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function mergeOverviewRows(rows: string[][], baseline: TripDataset): TripDataset {
  const byId = new Map<string, Destination>(
    baseline.destinations.map((d) => [d.id, structuredClone(d)])
  );
  const updated: Destination[] = [];

  for (const row of rows) {
    const destName = clean(row[1]);
    if (!destName || destName === 'Destination' || destName.toLowerCase().includes('average')) {
      continue;
    }
    const id = slugForName(destName);
    const existing = byId.get(id);
    if (!existing) continue;

    const intercity = numVal(row[11], existing.overviewCost.intercity);
    const stay2N = numVal(row[12], existing.overviewCost.stay2N);
    const localCommute = numVal(row[13], existing.overviewCost.localCommute);
    const foodAndActivities = numVal(row[14], existing.overviewCost.foodAndActivities);
    const total = numVal(row[15], intercity + stay2N + localCommute + foodAndActivities);

    existing.name = destName;
    existing.terrainVibe = clean(row[2]) || existing.terrainVibe;
    existing.transitSummary.oneWayText = clean(row[3]) || existing.transitSummary.oneWayText;
    existing.transitSummary.doorToDoorHoursText = clean(row[4]) || existing.transitSummary.doorToDoorHoursText;
    existing.transitSummary.capText = clean(row[5]) || existing.transitSummary.capText;
    existing.transitSummary.returnArrives = clean(row[6]) || existing.transitSummary.returnArrives;
    existing.adventureSummary = clean(row[7]) || existing.adventureSummary;
    existing.nightlifeSummary = clean(row[8]) || existing.nightlifeSummary;
    existing.staySummary = clean(row[9]) || existing.staySummary;
    existing.localTransportSummary = clean(row[10]) || existing.localTransportSummary;
    existing.overviewCost = {
      ...existing.overviewCost,
      intercity,
      stay2N,
      localCommute,
      foodAndActivities,
      total,
      peakRange: clean(row[16]) || existing.overviewCost.peakRange,
      budgetFitText: clean(row[17]) || existing.overviewCost.budgetFitText,
    };
    existing.confidence = clean(row[18]) || existing.confidence;
    existing.verifiedSourcesSummary = clean(row[19]) || existing.verifiedSourcesSummary;
    existing.watchOuts = clean(row[20]) || existing.watchOuts;
    updated.push(existing);
  }

  return {
    ...baseline,
    destinations: updated.length > 0 ? updated : baseline.destinations,
    syncedAt: new Date().toISOString(),
  };
}

export async function importWorkbookFile(file: File, baseline: TripDataset): Promise<TripDataset> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });

  const sheetName =
    wb.SheetNames.find((n) => n.toLowerCase().includes('destination ideas')) || wb.SheetNames[0];
  if (!sheetName) {
    throw new Error('No worksheets found in uploaded file.');
  }

  const ws = wb.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
  const strRows = rows.map((r) => (Array.isArray(r) ? r.map(clean) : []));
  return mergeOverviewRows(strRows, baseline);
}

export async function refreshFromAppsScriptSheets(
  scriptUrl: string,
  baseline: TripDataset
): Promise<TripDataset> {
  const sep = scriptUrl.includes('?') ? '&' : '?';
  const res = await fetch(`${scriptUrl}${sep}action=sheets`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const payload = (await res.json()) as {
    ok: boolean;
    sheets?: Record<string, string[][]>;
    error?: string;
  };
  if (!payload.ok || !payload.sheets) {
    throw new Error(payload.error || 'Apps Script did not return sheet data');
  }
  const overviewKey = Object.keys(payload.sheets).find((k) =>
    k.toLowerCase().includes('destination ideas')
  );
  if (!overviewKey) return baseline;
  return mergeOverviewRows(payload.sheets[overviewKey], baseline);
}
