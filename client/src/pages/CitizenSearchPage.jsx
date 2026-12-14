import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Clock,
  FileCheck2,
  Filter,
  MapPin,
  Search,
  Star,
  Truck,
} from 'lucide-react';
import api from '../api/client';
import Navbar from '../components/layout/Navbar';
import { ZoneSelectorMap } from '../components/map/LeafletMap';
import { PriceBadge, VerifiedBadge } from '../components/ui/Badges';
import { EmptyState, ErrorState, SkeletonCard } from '../components/ui/States';

export default function CitizenSearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [zone, setZone] = useState(searchParams.get('zone') || '');
  const [capacity, setCapacity] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [minRating, setMinRating] = useState('');
  const [maxEta, setMaxEta] = useState('');
  const [hasQualityReport, setHasQualityReport] = useState(false);
  const [sort, setSort] = useState('price_asc');
  const [searchText, setSearchText] = useState('');
  const [showMap, setShowMap] = useState(true);

  const { data: zones = [] } = useQuery({
    queryKey: ['zones'],
    queryFn: async () => {
      const res = await api.get('/zones');
      return res.data.data || [];
    },
  });

  const queryParams = useMemo(() => {
    const params = new URLSearchParams();
    if (zone) params.set('zone', zone);
    if (capacity) params.set('capacity', capacity);
    if (maxPrice) params.set('maxPrice', maxPrice);
    if (minRating) params.set('minRating', minRating);
    if (maxEta) params.set('maxEta', maxEta);
    if (hasQualityReport) params.set('hasQualityReport', 'true');
    if (sort) params.set('sort', sort);
    if (searchText.trim()) params.set('search', searchText.trim());
    return params.toString();
  }, [zone, capacity, maxPrice, minRating, maxEta, hasQualityReport, sort, searchText]);

  const {
    data: suppliers = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['suppliers-search', queryParams],
    queryFn: async () => {
      const res = await api.get(`/suppliers?${queryParams}`);
      return res.data.data || [];
    },
  });

  const handleZoneChange = (zoneId) => {
    setZone(zoneId);
    if (zoneId) setSearchParams({ zone: zoneId });
    else setSearchParams({});
  };

  const resetFilters = () => {
    handleZoneChange('');
    setCapacity('');
    setMaxPrice('');
    setMinRating('');
    setMaxEta('');
    setHasQualityReport(false);
    setSearchText('');
    setSort('price_asc');
  };

  return (
    <div className="min-h-screen bg-[#F6FAFC] dark:bg-slate-950">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-heading text-2xl font-bold text-slate-900 sm:text-3xl dark:text-white">
              Search Verified Water Tankers
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Compare prices against official BWSSB zone caps and book in under 2 minutes.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowMap((s) => !s)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-xs hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <MapPin className="h-4 w-4 text-[#1FB6C1]" />
            {showMap ? 'Hide Zone Map' : 'Show Zone Map'}
          </button>
        </div>

        {/* Interactive Zone Picker Map */}
        {showMap && zones.length > 0 && (
          <div className="mb-6">
            <ZoneSelectorMap
              zones={zones}
              selectedZoneId={zone}
              onSelectZone={handleZoneChange}
              height="250px"
            />
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              Tip: Click any blue Bangalore zone circle on the map to filter suppliers serving that ward.
            </p>
          </div>
        )}

        {/* Filter Bar */}
        <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Zone / Ward
              </label>
              <select
                value={zone}
                onChange={(e) => handleZoneChange(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="">All Bangalore Zones</option>
                {zones.map((z) => (
                  <option key={z._id} value={z._id}>
                    {z.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Tanker Size
              </label>
              <select
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="">Any Capacity</option>
                <option value="6000">6,000 Litres</option>
                <option value="12000">12,000 Litres</option>
                <option value="15000">15,000 Litres</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Max Price (₹)
              </label>
              <input
                type="number"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="e.g. 1600"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Min Rating / Max ETA
              </label>
              <div className="flex gap-2">
                <select
                  value={minRating}
                  onChange={(e) => setMinRating(e.target.value)}
                  className="w-1/2 rounded-xl border border-slate-300 bg-white px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="">Any ★</option>
                  <option value="4">4+ ★</option>
                  <option value="3">3+ ★</option>
                </select>
                <select
                  value={maxEta}
                  onChange={(e) => setMaxEta(e.target.value)}
                  className="w-1/2 rounded-xl border border-slate-300 bg-white px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="">Any ETA</option>
                  <option value="35">≤ 35m</option>
                  <option value="45">≤ 45m</option>
                  <option value="60">≤ 60m</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Sort By
              </label>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="rating_desc">Highest Rated</option>
                <option value="eta_asc">Fastest Delivery</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Search Supplier
              </label>
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Business name..."
                  className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={hasQualityReport}
                onChange={(e) => setHasQualityReport(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#0B3C5D]"
              />
              Valid Water Quality Report Available
            </label>

            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
            >
              <Filter className="h-3.5 w-3.5" />
              Reset all filters
            </button>
          </div>
        </div>

        {/* Results */}
        {isLoading ? (
          <SkeletonCard count={6} />
        ) : isError ? (
          <ErrorState message="Failed to fetch verified suppliers." onRetry={refetch} />
        ) : suppliers.length === 0 ? (
          <EmptyState
            title="No matching verified suppliers found"
            description="Try removing a price or quality report filter, or choose another Bangalore zone."
            action={
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-xl bg-[#0B3C5D] px-4 py-2 text-sm font-semibold text-white"
              >
                Reset Filters
              </button>
            }
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {suppliers.map((sup) => (
              <motion.div
                key={sup._id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
                        {sup.businessName}
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {sup.vehicleNumber} • {sup.zones?.map((z) => z.name).join(', ')}
                      </p>
                    </div>
                    <VerifiedBadge />
                  </div>

                  {/* Rating + ETA + Quality Tag */}
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-1 font-semibold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {sup.avgRating ? sup.avgRating.toFixed(1) : 'New'} ({sup.totalReviews})
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      <Clock className="h-3.5 w-3.5 text-[#1FB6C1]" />
                      ~{sup.minEta} mins
                    </span>
                    {sup.latestQualityReport && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-medium ${
                          sup.latestQualityReport.isExpired
                            ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                            : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                        }`}
                      >
                        <FileCheck2 className="h-3.5 w-3.5" />
                        {sup.latestQualityReport.sourceType}
                        {sup.latestQualityReport.isExpired ? ' (Expired)' : ''}
                      </span>
                    )}
                  </div>

                  {/* Tanker Listings */}
                  <div className="mt-4 space-y-2">
                    {sup.listings?.map((listing) => (
                      <div
                        key={listing._id}
                        className="rounded-xl border border-slate-100 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-800/50"
                      >
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                            <Truck className="h-4 w-4 text-[#0B3C5D] dark:text-[#1FB6C1]" />
                            {listing.capacityLitres.toLocaleString()} L
                          </span>
                          <span className="text-base font-extrabold text-[#0B3C5D] dark:text-[#1FB6C1]">
                            ₹{listing.price.toLocaleString()}
                          </span>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                          <PriceBadge
                            badge={listing.priceBadge}
                            overCapPercent={listing.overCapPercent}
                            maxCap={listing.maxPriceCap}
                          />
                          {listing.maxPriceCap && (
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              Cap: ₹{listing.maxPriceCap}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <Link
                    to={`/suppliers/${sup._id}${zone ? `?zone=${zone}` : ''}`}
                    className="flex w-full items-center justify-center rounded-xl bg-[#0B3C5D] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#092f4a] dark:bg-[#1FB6C1] dark:text-slate-950"
                  >
                    Compare & Book Tanker
                  </Link>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
