import L from 'leaflet';
import { MapContainer, TileLayer, Marker, Popup, Circle, CircleMarker, useMapEvents } from 'react-leaflet';

function createPinIcon(color = '#0B3C5D') {
  return L.divIcon({
    className: 'custom-neerlink-pin',
    html: `<div style="width:18px;height:18px;border-radius:9999px;background:${color};border:3px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

function ClickHandler({ onPick }) {
  useMapEvents({
    click(e) {
      if (onPick) {
        onPick([Number(e.latlng.lng.toFixed(5)), Number(e.latlng.lat.toFixed(5))]);
      }
    },
  });
  return null;
}

export function ZoneSelectorMap({ zones = [], selectedZoneId, onSelectZone, height = '280px' }) {
  const selected = zones.find((z) => z._id === selectedZoneId);
  const center = selected
    ? [selected.center.coordinates[1], selected.center.coordinates[0]]
    : [12.9716, 77.6412];

  return (
    <div style={{ height }} className="w-full overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800">
      <MapContainer center={center} zoom={11} className="h-full w-full">
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {zones.map((zone) => {
          const isSelected = zone._id === selectedZoneId;
          const pos = [zone.center.coordinates[1], zone.center.coordinates[0]];
          return (
            <Circle
              key={zone._id}
              center={pos}
              radius={(zone.radiusKm || 3) * 450}
              pathOptions={{
                color: isSelected ? '#0B3C5D' : '#1FB6C1',
                fillColor: isSelected ? '#1FB6C1' : '#38bdf8',
                fillOpacity: isSelected ? 0.35 : 0.16,
                weight: isSelected ? 3 : 1.5,
              }}
              eventHandlers={{
                click: () => onSelectZone && onSelectZone(zone._id),
              }}
            >
              <Popup>
                <div className="text-xs">
                  <p className="font-bold text-slate-900">{zone.name}</p>
                  <p className="text-slate-600">{zone.ward}</p>
                  {zone.priceCaps?.map((c) => (
                    <p key={c.capacityLitres} className="mt-0.5">
                      {c.capacityLitres.toLocaleString()}L cap: ₹{c.maxPrice}
                    </p>
                  ))}
                </div>
              </Popup>
            </Circle>
          );
        })}
      </MapContainer>
    </div>
  );
}

export function LocationPickerMap({ coordinates = [77.6412, 12.9716], onChange, height = '220px' }) {
  const center = [coordinates[1], coordinates[0]];

  return (
    <div style={{ height }} className="w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
      <MapContainer center={center} zoom={13} className="h-full w-full">
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <ClickHandler onPick={onChange} />
        <Marker position={center} icon={createPinIcon('#1FB6C1')}>
          <Popup>Delivery Pin ({center[0]}, {center[1]})</Popup>
        </Marker>
      </MapContainer>
    </div>
  );
}

export function OfficialHeatmap({ zones = [], suppliers = [], orderPoints = [], height = '420px' }) {
  return (
    <div style={{ height }} className="w-full overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800">
      <MapContainer center={[12.9716, 77.6412]} zoom={11} className="h-full w-full">
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {/* Zone Demand Heat Circles */}
        {zones.map((z) => {
          const latLng = [z.coordinates[1], z.coordinates[0]];
          const hasOverpriced = z.overpricedCount > 0;
          const color = hasOverpriced ? '#f59e0b' : '#1FB6C1';
          const radius = Math.max(1200, (z.orderCount || 1) * 260);
          return (
            <Circle
              key={z._id}
              center={latLng}
              radius={radius}
              pathOptions={{
                color,
                fillColor: color,
                fillOpacity: 0.25,
                weight: 2,
              }}
            >
              <Popup>
                <div className="text-xs">
                  <p className="font-bold text-slate-900">{z.name}</p>
                  <p>Total Orders: {z.orderCount}</p>
                  <p>Avg Price: ₹{z.avgPrice}</p>
                  <p>Overpriced Orders: {z.overpricedCount}</p>
                </div>
              </Popup>
            </Circle>
          );
        })}

        {/* Supplier Pins */}
        {suppliers.map((s) => {
          if (!s.location?.coordinates) return null;
          const pos = [s.location.coordinates[1], s.location.coordinates[0]];
          const pinColor =
            s.status === 'SUSPENDED'
              ? '#e11d48'
              : s.isFlaggedForReview
              ? '#f59e0b'
              : s.status === 'VERIFIED'
              ? '#10b981'
              : '#64748b';
          return (
            <Marker key={s._id} position={pos} icon={createPinIcon(pinColor)}>
              <Popup>
                <div className="text-xs">
                  <p className="font-bold text-slate-900">{s.businessName}</p>
                  <p>Status: {s.status}</p>
                  <p>Rating: {s.avgRating || 'N/A'} ★</p>
                  <p>Cap Violations: {s.violationCount}</p>
                </div>
              </Popup>
            </Marker>
          );
        })}

        {/* Recent Order Demand Dots */}
        {orderPoints.map((o) => {
          if (!o.location?.coordinates) return null;
          const pos = [o.location.coordinates[1], o.location.coordinates[0]];
          const color =
            o.priceBadgeAtBooking === 'RED'
              ? '#e11d48'
              : o.priceBadgeAtBooking === 'AMBER'
              ? '#f59e0b'
              : '#0B3C5D';
          return (
            <CircleMarker
              key={o._id}
              center={pos}
              radius={4}
              pathOptions={{ color, fillColor: color, fillOpacity: 0.7 }}
            >
              <Popup>
                <div className="text-xs">
                  <p className="font-semibold">{o.orderCode}</p>
                  <p>{o.capacityLitres?.toLocaleString()}L — ₹{o.lockedPrice}</p>
                  <p>Status: {o.status}</p>
                </div>
              </Popup>
            </CircleMarker>
          );
        })}
      </MapContainer>
    </div>
  );
}
