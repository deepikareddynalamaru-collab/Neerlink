import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Droplets,
  FileText,
  Lock,
  MapPin,
  Phone,
  Star,
  Truck,
} from 'lucide-react';
import api, { resolveMediaUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/layout/Navbar';
import { LocationPickerMap } from '../components/map/LeafletMap';
import { PriceBadge, VerifiedBadge } from '../components/ui/Badges';
import Modal from '../components/ui/Modal';
import { EmptyState, ErrorState, SkeletonCard } from '../components/ui/States';

export default function SupplierDetailPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();

  const preselectedZone = searchParams.get('zone') || '';
  const [bookingListing, setBookingListing] = useState(null);
  const [zoneId, setZoneId] = useState(preselectedZone);
  const [address, setAddress] = useState('');
  const [coordinates, setCoordinates] = useState([77.7499, 12.9698]);
  const todayLocal = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const [slotDate, setSlotDate] = useState(todayLocal);
  const [slotTime, setSlotTime] = useState('09:00 AM - 11:00 AM');
  const [notes, setNotes] = useState('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['supplier-detail', id],
    queryFn: async () => {
      const res = await api.get(`/suppliers/${id}`);
      return res.data.data;
    },
  });

  useEffect(() => {
    if (data?.supplier?.zones?.length && !zoneId) {
      const firstZone = data.supplier.zones[0];
      setZoneId(firstZone._id);
      if (firstZone.center?.coordinates) {
        setCoordinates(firstZone.center.coordinates);
      }
    } else if (data?.supplier?.zones?.length && zoneId) {
      const matched = data.supplier.zones.find((z) => z._id === zoneId);
      if (matched?.center?.coordinates) {
        setCoordinates(matched.center.coordinates);
      }
    }
  }, [data, zoneId]);

  const bookMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.post('/orders', payload);
      return res.data;
    },
    onSuccess: (res) => {
      toast.success(`Booking ${res.data.orderCode} confirmed! Price locked at ₹${res.data.lockedPrice}`);
      setBookingListing(null);
      navigate('/orders');
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Booking failed');
    },
  });

  const handleOpenBook = (listing) => {
    if (!isAuthenticated) {
      toast('Please sign in as a Citizen to book a tanker', { icon: '🔐' });
      navigate('/login');
      return;
    }
    if (user.role !== 'CITIZEN') {
      toast.error('Only Citizen accounts can place tanker bookings');
      return;
    }
    setBookingListing(listing);
  };

  const handleConfirmBooking = (e) => {
    e.preventDefault();
    if (!address.trim() || address.trim().length < 5) {
      toast.error('Please enter a complete delivery address');
      return;
    }
    bookMutation.mutate({
      listingId: bookingListing._id,
      zoneId,
      address: address.trim(),
      coordinates,
      slotDate,
      slotTime,
      notes,
    });
  };

  return (
    <div className="min-h-screen bg-[#F6FAFC] dark:bg-slate-950">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Link
          to="/search"
          className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-[#0B3C5D] hover:underline dark:text-[#1FB6C1]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Supplier Search
        </Link>

        {isLoading ? (
          <SkeletonCard count={3} />
        ) : isError || !data ? (
          <ErrorState message="Could not load supplier details." onRetry={refetch} />
        ) : (
          <div className="space-y-6">
            {/* Supplier Header Card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="font-heading text-2xl font-bold text-slate-900 dark:text-white">
                      {data.supplier.businessName}
                    </h1>
                    {data.supplier.status === 'VERIFIED' && <VerifiedBadge />}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-slate-600 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Truck className="h-4 w-4 text-[#1FB6C1]" />
                      {data.supplier.vehicleNumber}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Phone className="h-4 w-4 text-[#1FB6C1]" />
                      {data.supplier.phone}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 text-[#1FB6C1]" />
                      Serves: {data.supplier.zones?.map((z) => z.name).join(', ')}
                    </span>
                  </div>
                </div>

                {/* Rating Breakdown Box */}
                <div className="rounded-xl bg-[#EAF6FB]/80 px-4 py-3 dark:bg-slate-800">
                  <div className="flex items-center gap-2">
                    <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
                    <span className="font-heading text-xl font-bold text-slate-900 dark:text-white">
                      {data.supplier.avgRating ? data.supplier.avgRating.toFixed(1) : 'New'}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      ({data.supplier.totalReviews} reviews)
                    </span>
                  </div>
                  <div className="mt-1.5 flex gap-3 text-[11px] text-slate-600 dark:text-slate-300">
                    <span>Service: {data.supplier.avgServiceRating || '-'}</span>
                    <span>Timeliness: {data.supplier.avgTimeRating || '-'}</span>
                    <span>Water Quality: {data.supplier.avgQualityRating || '-'}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Available Tankers */}
            <section>
              <h2 className="mb-3 font-heading text-lg font-bold text-slate-900 dark:text-white">
                Available Tanker Capacities & Locked Pricing
              </h2>
              {data.listings.length === 0 ? (
                <EmptyState title="No active tanker listings" description="This supplier currently has no available tankers." />
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {data.listings.map((listing) => {
                    const zoneEval =
                      listing.zoneEvaluations?.find((ze) => ze.zoneId === zoneId) ||
                      listing.zoneEvaluations?.[0];
                    return (
                      <div
                        key={listing._id}
                        className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="font-heading text-xl font-bold text-slate-900 dark:text-white">
                              {listing.capacityLitres.toLocaleString()} Litres
                            </span>
                            <span className="font-heading text-2xl font-extrabold text-[#0B3C5D] dark:text-[#1FB6C1]">
                              ₹{listing.price.toLocaleString()}
                            </span>
                          </div>
                          {listing.description && (
                            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                              {listing.description}
                            </p>
                          )}
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <PriceBadge
                              badge={zoneEval?.badge || listing.priceBadge}
                              overCapPercent={zoneEval?.overCapPercent || 0}
                              maxCap={zoneEval?.maxPrice}
                            />
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              <Clock className="h-3.5 w-3.5" />
                              ETA ~{listing.etaMinutes} mins
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleOpenBook(listing)}
                          className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B3C5D] py-2.5 text-sm font-semibold text-white hover:bg-[#092f4a] dark:bg-[#1FB6C1] dark:text-slate-950"
                        >
                          <Lock className="h-4 w-4" />
                          Book Now & Lock Price (₹{listing.price.toLocaleString()})
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Water Quality Reports & Reviews */}
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <h2 className="mb-3 flex items-center gap-2 font-heading text-lg font-bold text-slate-900 dark:text-white">
                  <Droplets className="h-5 w-5 text-[#1FB6C1]" />
                  Water Quality & Source Reports
                </h2>
                {data.qualityReports.length === 0 ? (
                  <EmptyState
                    title="No lab reports uploaded yet"
                    description="Check back later or prefer suppliers with verified recent lab reports."
                  />
                ) : (
                  <div className="space-y-3">
                    {data.qualityReports.map((rep) => (
                      <div
                        key={rep._id}
                        className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/50"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {rep.sourceType}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              rep.isExpired
                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                                : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                            }`}
                          >
                            {rep.isExpired ? 'Expired (>30 days)' : 'Valid Report'}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          Tested on {new Date(rep.testDate).toLocaleDateString()} • {rep.labName}
                          {rep.tdsLevel ? ` • TDS: ${rep.tdsLevel} ppm` : ''}
                          {rep.phLevel ? ` • pH: ${rep.phLevel}` : ''}
                        </p>
                        <a
                          href={resolveMediaUrl(rep.fileUrl)}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#0B3C5D] hover:underline dark:text-[#1FB6C1]"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          View Report ({rep.fileName})
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <h2 className="mb-3 flex items-center gap-2 font-heading text-lg font-bold text-slate-900 dark:text-white">
                  <Star className="h-5 w-5 text-amber-400" />
                  Resident Ratings & Reviews
                </h2>
                {data.reviews.length === 0 ? (
                  <EmptyState
                    title="No reviews yet"
                    description="Completed bookings can be rated by residents."
                  />
                ) : (
                  <div className="space-y-3">
                    {data.reviews.map((rev) => (
                      <div
                        key={rev._id}
                        className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/50"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {rev.citizen?.name || 'Resident'}
                          </span>
                          <span className="text-slate-400">
                            {new Date(rev.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="mt-1 flex gap-3 text-xs text-amber-700 dark:text-amber-300">
                          <span>Service: {rev.serviceRating}/5</span>
                          <span>Timeliness: {rev.timeRating}/5</span>
                          <span>Water Quality: {rev.qualityRating}/5</span>
                        </div>
                        {rev.comment && (
                          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                            {rev.comment}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}
      </main>

      {/* Booking Modal */}
      <Modal
        open={Boolean(bookingListing)}
        onClose={() => setBookingListing(null)}
        title={`Book ${bookingListing?.capacityLitres?.toLocaleString() || ''}L Water Tanker`}
        maxWidth="max-w-xl"
      >
        {bookingListing && (
          <form onSubmit={handleConfirmBooking} className="space-y-4">
            <div className="flex items-center justify-between rounded-xl bg-[#EAF6FB] p-3.5 dark:bg-slate-800">
              <div>
                <p className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">
                  Locked Booking Price
                </p>
                <p className="font-heading text-xl font-extrabold text-[#0B3C5D] dark:text-[#1FB6C1]">
                  ₹{bookingListing.price.toLocaleString()}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                Pay on Delivery • Price Locked
              </span>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Delivery Zone
              </label>
              <select
                value={zoneId}
                onChange={(e) => {
                  setZoneId(e.target.value);
                  const z = data?.supplier?.zones?.find((item) => item._id === e.target.value);
                  if (z?.center?.coordinates) setCoordinates(z.center.coordinates);
                }}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {data?.supplier?.zones?.map((z) => (
                  <option key={z._id} value={z._id}>
                    {z.name} ({z.ward})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Pin Exact Delivery Location on Map (click map to adjust)
              </label>
              <LocationPickerMap coordinates={coordinates} onChange={setCoordinates} height="190px" />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Full Delivery Address *
              </label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Apartment / House No, Tower, Street, Landmark"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <Calendar className="h-3.5 w-3.5" />
                  Delivery Date
                </label>
                <input
                  type="date"
                  required
                  value={slotDate}
                  min={todayLocal}
                  onChange={(e) => setSlotDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Time Slot
                </label>
                <select
                  value={slotTime}
                  onChange={(e) => setSlotTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option>07:00 AM - 09:00 AM</option>
                  <option>09:00 AM - 11:00 AM</option>
                  <option>12:00 PM - 02:00 PM</option>
                  <option>04:00 PM - 06:00 PM</option>
                  <option>06:00 PM - 08:00 PM</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Delivery Notes (optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., Call security at Gate 2, sump inlet on right"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setBookingListing(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={bookMutation.isPending}
                className="rounded-xl bg-[#0B3C5D] px-5 py-2 text-sm font-semibold text-white hover:bg-[#092f4a] disabled:opacity-60 dark:bg-[#1FB6C1] dark:text-slate-950"
              >
                {bookMutation.isPending ? 'Locking Price...' : 'Confirm Booking'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
