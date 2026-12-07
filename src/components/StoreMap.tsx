import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { MapPin } from 'lucide-react';
import type { StoreRecord } from '../types/dashboard';
import { ratingColor } from '../types/dashboard';

interface StoreMapProps {
  stores: StoreRecord[];
  onSelectStore: (placeId: string) => void;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function StoreMap({ stores, onSelectStore }: StoreMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [24.5, 81.5],
      zoom: 5,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 18,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const coords: [number, number][] = [];

    for (const store of stores) {
      if (typeof store.lat !== 'number' || typeof store.lng !== 'number') continue;
      coords.push([store.lat, store.lng]);

      const color = ratingColor(store.rating);
      const marker = L.circleMarker([store.lat, store.lng], {
        radius: 6.5,
        fillColor: color,
        color: '#ffffff',
        weight: 1.5,
        opacity: 1,
        fillOpacity: 0.9,
      });

      const topIssue = store.top_complaints[0]
        ? `<div style="margin-top:4px;font-size:11px;color:#be123c;">Top issue: <strong>${escapeHtml(store.top_complaints[0].theme)}</strong> (${store.top_complaints[0].negative}×)</div>`
        : '';

      const popupHtml = `
        <div style="min-width:210px;font-family:Inter,sans-serif;">
          <div style="font-weight:700;font-size:13px;color:#0f172a;">${escapeHtml(store.name)}</div>
          <div style="font-size:11px;color:#64748b;margin-top:2px;">${escapeHtml(store.city)}, ${escapeHtml(store.state)}</div>
          <div style="display:flex;align-items:center;gap:8px;margin-top:6px;font-size:12px;">
            <span style="font-weight:700;color:${color};">${store.rating !== null ? store.rating.toFixed(1) + '★' : 'Unrated'}</span>
            <span style="color:#64748b;">${store.total_reviews.toLocaleString('en-IN')} reviews</span>
          </div>
          ${topIssue}
          <div style="display:flex;gap:8px;margin-top:10px;">
            <button
              data-open-store="${escapeHtml(store.place_id)}"
              style="flex:1;background:#e11d48;color:#fff;border:none;border-radius:8px;padding:6px 10px;font-size:11px;font-weight:600;cursor:pointer;"
            >
              Open Store Page
            </button>
            ${
              store.maps_url
                ? `<a href="${escapeHtml(store.maps_url)}" target="_blank" rel="noopener noreferrer" style="background:#f1f5f9;color:#334155;border-radius:8px;padding:6px 8px;font-size:11px;font-weight:600;text-decoration:none;">Maps ↗</a>`
                : ''
            }
          </div>
        </div>
      `;

      marker.bindPopup(popupHtml);
      marker.on('popupopen', (e) => {
        const el = e.popup.getElement();
        const btn = el?.querySelector<HTMLButtonElement>('[data-open-store]');
        if (btn) {
          btn.onclick = () => onSelectStore(store.place_id);
        }
      });

      marker.addTo(group);
    }

    if (coords.length > 0) {
      const bounds = L.latLngBounds(coords);
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 12 });
    }
  }, [stores, onSelectStore]);

  const mappedCount = stores.filter((s) => typeof s.lat === 'number' && typeof s.lng === 'number').length;

  return (
    <section id="map" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-600">
            <MapPin className="h-4 w-4" />
            <span>Pan-India Store Map</span>
          </div>
          <h2 className="mt-0.5 text-lg font-bold text-slate-900">
            {mappedCount} V-Mart Locations Color-Coded by Rating
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-emerald-600" />
            4.3★+
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-teal-600" />
            4.0–4.29★
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-amber-600" />
            3.5–3.99★
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-rose-600" />
            &lt; 3.5★
          </span>
        </div>
      </div>

      <div
        ref={containerRef}
        className="h-[380px] w-full overflow-hidden rounded-xl border border-slate-200 sm:h-[440px]"
      />
    </section>
  );
}
