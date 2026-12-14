import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Droplets,
  FileText,
  MessageSquare,
  Plus,
  Trash2,
  Truck,
  Upload,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api, { resolveMediaUrl } from '../api/client';
import DashboardLayout from '../components/layout/DashboardLayout';
import AnimatedCounter from '../components/ui/AnimatedCounter';
import { PriceBadge, StatusChip } from '../components/ui/Badges';
import Modal from '../components/ui/Modal';
import { EmptyState, ErrorState, SkeletonCard } from '../components/ui/States';

export default function SupplierDashboardPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('overview');
  const [listingModalOpen, setListingModalOpen] = useState(false);
  const [editingListing, setEditingListing] = useState(null);
  const [listingForm, setListingForm] = useState({
    capacityLitres: 12000,
    price: 1450,
    etaMinutes: 40,
    description: '',
    isAvailable: true,
  });

  // Profile onboarding form state
  const [profileForm, setProfileForm] = useState({
    businessName: '',
    vehicleNumber: '',
    phone: '',
    zones: [],
  });
  const [docFiles, setDocFiles] = useState([]);

  // Quality report form state
  const [reportForm, setReportForm] = useState({
    sourceType: 'Cauvery treated',
    testDate: new Date().toISOString().slice(0, 10),
    labName: 'Bengaluru NABL Water Testing Lab',
    tdsLevel: '200',
    phLevel: '7.2',
  });
  const [reportFile, setReportFile] = useState(null);

  // Complaint reply state
  const [replyText, setReplyText] = useState({});

  const { data: zones = [] } = useQuery({
    queryKey: ['zones'],
    queryFn: async () => (await api.get('/zones')).data.data || [],
  });

  const {
    data: profileBundle,
    isLoading: loadingProfile,
    isError: errorProfile,
    refetch: refetchProfile,
  } = useQuery({
    queryKey: ['supplier-me-profile'],
    queryFn: async () => (await api.get('/suppliers/me/profile')).data.data,
  });

  const { data: analytics } = useQuery({
    queryKey: ['supplier-analytics'],
    queryFn: async () => (await api.get('/analytics/overview')).data.data,
  });

  const { data: orders = [], isLoading: loadingOrders } = useQuery({
    queryKey: ['supplier-orders'],
    queryFn: async () => (await api.get('/orders/mine?limit=50')).data.data || [],
    refetchInterval: 20000,
  });

  const { data: complaints = [] } = useQuery({
    queryKey: ['supplier-complaints'],
    queryFn: async () => (await api.get('/complaints?limit=50')).data.data || [],
  });

  useEffect(() => {
    if (profileBundle?.profile) {
      setProfileForm({
        businessName: profileBundle.profile.businessName || '',
        vehicleNumber: profileBundle.profile.vehicleNumber || '',
        phone: profileBundle.profile.phone || '',
        zones: (profileBundle.profile.zones || []).map((z) => z._id || z),
      });
    }
  }, [profileBundle]);

  const saveProfileMutation = useMutation({
    mutationFn: async () => {
      const fd = new FormData();
      fd.append('businessName', profileForm.businessName);
      fd.append('vehicleNumber', profileForm.vehicleNumber);
      fd.append('phone', profileForm.phone);
      fd.append('zones', JSON.stringify(profileForm.zones));
      Array.from(docFiles).forEach((f) => fd.append('documents', f));
      return api.post('/suppliers/profile', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    },
    onSuccess: () => {
      toast.success('Supplier profile & documents saved!');
      setDocFiles([]);
      queryClient.invalidateQueries({ queryKey: ['supplier-me-profile'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to save profile'),
  });

  const saveListingMutation = useMutation({
    mutationFn: (payload) =>
      editingListing
        ? api.patch(`/listings/${editingListing._id}`, payload)
        : api.post('/listings', payload),
    onSuccess: (res) => {
      toast.success(res.data.message || 'Listing saved');
      setListingModalOpen(false);
      setEditingListing(null);
      queryClient.invalidateQueries({ queryKey: ['supplier-me-profile'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to save listing'),
  });

  const deleteListingMutation = useMutation({
    mutationFn: (id) => api.delete(`/listings/${id}`),
    onSuccess: () => {
      toast.success('Listing deleted');
      queryClient.invalidateQueries({ queryKey: ['supplier-me-profile'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Delete failed'),
  });

  const orderStatusMutation = useMutation({
    mutationFn: ({ id, status, note }) => api.patch(`/orders/${id}/status`, { status, note }),
    onSuccess: (res) => {
      toast.success(res.data.message);
      queryClient.invalidateQueries({ queryKey: ['supplier-orders'] });
      queryClient.invalidateQueries({ queryKey: ['supplier-analytics'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Status update failed'),
  });

  const uploadReportMutation = useMutation({
    mutationFn: async () => {
      const fd = new FormData();
      fd.append('sourceType', reportForm.sourceType);
      fd.append('testDate', reportForm.testDate);
      fd.append('labName', reportForm.labName);
      if (reportForm.tdsLevel) fd.append('tdsLevel', reportForm.tdsLevel);
      if (reportForm.phLevel) fd.append('phLevel', reportForm.phLevel);
      if (reportFile) fd.append('report', reportFile);
      return api.post('/quality-reports', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    },
    onSuccess: (res) => {
      toast.success(res.data.message);
      setReportFile(null);
      queryClient.invalidateQueries({ queryKey: ['supplier-me-profile'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Upload failed'),
  });

  const replyComplaintMutation = useMutation({
    mutationFn: ({ id, comment }) => api.patch(`/complaints/${id}`, { comment }),
    onSuccess: () => {
      toast.success('Response added to complaint');
      setReplyText({});
      queryClient.invalidateQueries({ queryKey: ['supplier-complaints'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Reply failed'),
  });

  const pendingOrdersCount = orders.filter((o) => o.status === 'REQUESTED').length;

  const tabs = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'orders', label: 'Orders', icon: Truck, badge: pendingOrdersCount },
    { id: 'listings', label: 'Tanker Listings', icon: Droplets },
    { id: 'quality', label: 'Water Quality', icon: FileText },
    { id: 'profile', label: 'Onboarding & Docs', icon: Upload },
    { id: 'complaints', label: 'Complaints', icon: MessageSquare, badge: complaints.filter((c) => c.status === 'OPEN').length },
  ];

  const profile = profileBundle?.profile;
  const listings = profileBundle?.listings || [];
  const qualityReports = profileBundle?.qualityReports || [];

  const toggleZoneSelection = (zId) => {
    setProfileForm((prev) => ({
      ...prev,
      zones: prev.zones.includes(zId)
        ? prev.zones.filter((id) => id !== zId)
        : [...prev.zones, zId],
    }));
  };

  return (
    <DashboardLayout
      title="Supplier Operations Console"
      subtitle={profile ? `${profile.businessName} • ${profile.vehicleNumber}` : 'Complete onboarding to receive orders'}
      tabs={tabs}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {loadingProfile ? (
        <SkeletonCard count={3} />
      ) : errorProfile ? (
        <ErrorState message="Could not load supplier workspace." onRetry={refetchProfile} />
      ) : (
        <div className="space-y-6">
          {/* Status Banner */}
          {!profile ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <span>Please complete your supplier onboarding profile & upload documents to get verified by BWSSB.</span>
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className="rounded-xl bg-amber-700 px-4 py-1.5 text-xs font-semibold text-white"
              >
                Complete Onboarding
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Verification Status:
                </span>
                <StatusChip status={profile.status} />
                {profile.violationCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Cap Violations: {profile.violationCount}
                  </span>
                )}
              </div>
              {profile.rejectionReason && (
                <p className="text-xs text-rose-600">Rejection reason: {profile.rejectionReason}</p>
              )}
              {profile.suspensionReason && (
                <p className="text-xs text-rose-600">Suspension reason: {profile.suspensionReason}</p>
              )}
            </div>
          )}

          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { label: 'Total Orders', value: analytics?.totalOrders || 0 },
                  { label: 'Active / Pending', value: analytics?.pendingOrders || 0 },
                  { label: 'Revenue (₹)', value: analytics?.totalRevenue || 0, prefix: '₹' },
                  { label: 'Open Complaints', value: analytics?.openComplaints || 0 },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                  >
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      {kpi.label}
                    </p>
                    <p className="mt-2 font-heading text-2xl font-extrabold text-[#0B3C5D] dark:text-[#1FB6C1]">
                      <AnimatedCounter value={kpi.value} prefix={kpi.prefix || ''} />
                    </p>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <h2 className="mb-4 font-heading text-base font-bold text-slate-900 dark:text-white">
                  Daily Orders & Revenue Trend
                </h2>
                {analytics?.ordersByDay?.length ? (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.ordersByDay}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="orders" fill="#1FB6C1" radius={[6, 6, 0, 0]} name="Orders" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <EmptyState title="No order analytics yet" description="Orders will appear here as citizens book your tankers." />
                )}
              </div>
            </div>
          )}

          {/* ORDERS TAB */}
          {activeTab === 'orders' && (
            <div className="space-y-4">
              {loadingOrders ? (
                <SkeletonCard count={3} />
              ) : orders.length === 0 ? (
                <EmptyState title="No orders received yet" description="Once verified, citizens in your service zones can book your tankers." />
              ) : (
                orders.map((order) => (
                  <div
                    key={order._id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-heading font-bold text-[#0B3C5D] dark:text-[#1FB6C1]">
                            {order.orderCode}
                          </span>
                          <StatusChip status={order.status} />
                          <StatusChip status={order.paymentStatus} />
                        </div>
                        <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                          {order.capacityLitres.toLocaleString()}L • ₹{order.lockedPrice.toLocaleString()} (Locked)
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Citizen: {order.citizen?.name} ({order.citizen?.phone || 'N/A'}) • {order.zone?.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Address: {order.address} • Slot: {order.slotDate} ({order.slotTime})
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {order.status === 'REQUESTED' && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                orderStatusMutation.mutate({ id: order._id, status: 'ACCEPTED' })
                              }
                              className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                            >
                              Accept Order
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                orderStatusMutation.mutate({
                                  id: order._id,
                                  status: 'REJECTED',
                                  note: 'Tanker unavailable for this slot',
                                })
                              }
                              className="rounded-xl border border-rose-300 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {order.status === 'ACCEPTED' && (
                          <button
                            type="button"
                            onClick={() =>
                              orderStatusMutation.mutate({ id: order._id, status: 'ON_THE_WAY' })
                            }
                            className="rounded-xl bg-[#0B3C5D] px-4 py-2 text-xs font-semibold text-white"
                          >
                            Mark On The Way
                          </button>
                        )}
                        {order.status === 'ON_THE_WAY' && (
                          <button
                            type="button"
                            onClick={() =>
                              orderStatusMutation.mutate({ id: order._id, status: 'DELIVERED' })
                            }
                            className="rounded-xl bg-[#1FB6C1] px-4 py-2 text-xs font-semibold text-slate-950"
                          >
                            Mark Delivered
                          </button>
                        )}
                        {order.status === 'DELIVERED' && (
                          <button
                            type="button"
                            onClick={() =>
                              orderStatusMutation.mutate({ id: order._id, status: 'COMPLETED' })
                            }
                            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white"
                          >
                            Complete Order
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* LISTINGS TAB */}
          {activeTab === 'listings' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
                  My Tanker Listings
                </h2>
                <button
                  type="button"
                  disabled={!profile}
                  onClick={() => {
                    setEditingListing(null);
                    setListingForm({
                      capacityLitres: 12000,
                      price: 1450,
                      etaMinutes: 40,
                      description: '',
                      isAvailable: true,
                    });
                    setListingModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B3C5D] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 dark:bg-[#1FB6C1] dark:text-slate-950"
                >
                  <Plus className="h-4 w-4" />
                  Add Tanker Listing
                </button>
              </div>

              {listings.length === 0 ? (
                <EmptyState title="No tanker listings yet" description="Add your 6,000L / 12,000L tanker capacity and pricing." />
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {listings.map((l) => (
                    <div
                      key={l._id}
                      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="font-heading text-lg font-bold text-slate-900 dark:text-white">
                            {l.capacityLitres.toLocaleString()} Litres
                          </p>
                          <p className="text-sm font-bold text-[#0B3C5D] dark:text-[#1FB6C1]">
                            ₹{l.price.toLocaleString()} • ETA ~{l.etaMinutes}m
                          </p>
                        </div>
                        <PriceBadge badge={l.worstPriceBadge} />
                      </div>
                      {l.description && (
                        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{l.description}</p>
                      )}
                      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                        <span className="text-xs font-medium text-slate-500">
                          {l.isAvailable ? 'Available for booking' : 'Paused'}
                        </span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingListing(l);
                              setListingForm({
                                capacityLitres: l.capacityLitres,
                                price: l.price,
                                etaMinutes: l.etaMinutes,
                                description: l.description || '',
                                isAvailable: l.isAvailable,
                              });
                              setListingModalOpen(true);
                            }}
                            className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteListingMutation.mutate(l._id)}
                            className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 dark:border-rose-900"
                            aria-label="Delete listing"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* WATER QUALITY TAB */}
          {activeTab === 'quality' && (
            <div className="grid gap-6 lg:grid-cols-2">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  uploadReportMutation.mutate();
                }}
                className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <h2 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
                  Upload Water Source Test Report
                </h2>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Water Source Type
                  </label>
                  <select
                    value={reportForm.sourceType}
                    onChange={(e) => setReportForm((f) => ({ ...f, sourceType: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="Cauvery treated">Cauvery treated</option>
                    <option value="Borewell">Borewell</option>
                    <option value="Tertiary-treated">Tertiary-treated</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                      Test Date
                    </label>
                    <input
                      type="date"
                      required
                      value={reportForm.testDate}
                      onChange={(e) => setReportForm((f) => ({ ...f, testDate: e.target.value }))}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                      Lab Name
                    </label>
                    <input
                      type="text"
                      value={reportForm.labName}
                      onChange={(e) => setReportForm((f) => ({ ...f, labName: e.target.value }))}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                      TDS (ppm)
                    </label>
                    <input
                      type="number"
                      value={reportForm.tdsLevel}
                      onChange={(e) => setReportForm((f) => ({ ...f, tdsLevel: e.target.value }))}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                      pH Level
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={reportForm.phLevel}
                      onChange={(e) => setReportForm((f) => ({ ...f, phLevel: e.target.value }))}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Lab Report File (PDF or Image) *
                  </label>
                  <input
                    type="file"
                    accept=".pdf,image/png,image/jpeg,image/webp"
                    required
                    onChange={(e) => setReportFile(e.target.files?.[0] || null)}
                    className="w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-[#EAF6FB] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#0B3C5D]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={!profile || uploadReportMutation.isPending}
                  className="rounded-xl bg-[#0B3C5D] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50 dark:bg-[#1FB6C1] dark:text-slate-950"
                >
                  {uploadReportMutation.isPending ? 'Uploading...' : 'Upload Quality Report'}
                </button>
              </form>

              <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <h2 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
                  Uploaded Reports (30-Day Validity)
                </h2>
                {qualityReports.length === 0 ? (
                  <EmptyState title="No quality reports" description="Upload a recent water test report to boost citizen trust." />
                ) : (
                  qualityReports.map((r) => (
                    <div
                      key={r._id}
                      className="rounded-xl border border-slate-100 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/50"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900 dark:text-white">{r.sourceType}</span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            r.isExpired
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {r.isExpired ? 'Expired' : 'Valid'}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        Tested {new Date(r.testDate).toLocaleDateString()} • {r.labName}
                      </p>
                      <a
                        href={resolveMediaUrl(r.fileUrl)}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-block text-xs font-semibold text-[#0B3C5D] hover:underline dark:text-[#1FB6C1]"
                      >
                        View {r.fileName}
                      </a>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* PROFILE / ONBOARDING TAB */}
          {activeTab === 'profile' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveProfileMutation.mutate();
              }}
              className="max-w-3xl space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <h2 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
                Supplier Business Profile & Verification Documents
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Business Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={profileForm.businessName}
                    onChange={(e) => setProfileForm((p) => ({ ...p, businessName: e.target.value }))}
                    placeholder="Cauvery Pure Tankers"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Vehicle Registration Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={profileForm.vehicleNumber}
                    onChange={(e) => setProfileForm((p) => ({ ...p, vehicleNumber: e.target.value }))}
                    placeholder="KA-01-MN-4421"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm uppercase dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Dispatch Phone *
                </label>
                <input
                  type="text"
                  required
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="9880111001"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Service Zones in Bengaluru *
                </label>
                <div className="flex flex-wrap gap-2">
                  {zones.map((z) => {
                    const selected = profileForm.zones.includes(z._id);
                    return (
                      <button
                        key={z._id}
                        type="button"
                        onClick={() => toggleZoneSelection(z._id)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          selected
                            ? 'border-[#0B3C5D] bg-[#0B3C5D] text-white dark:border-[#1FB6C1] dark:bg-[#1FB6C1] dark:text-slate-950'
                            : 'border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {selected && <CheckCircle2 className="mr-1 inline h-3.5 w-3.5" />}
                        {z.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Upload Trade License / Vehicle RC / Permit (PDF or Images)
                </label>
                <input
                  type="file"
                  multiple
                  accept=".pdf,image/png,image/jpeg,image/webp"
                  onChange={(e) => setDocFiles(e.target.files || [])}
                  className="w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-[#EAF6FB] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#0B3C5D]"
                />
                {profile?.documents?.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {profile.documents.map((d, i) => (
                      <a
                        key={i}
                        href={resolveMediaUrl(d.url)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-[#0B3C5D] dark:bg-slate-800 dark:text-[#1FB6C1]"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        {d.name}
                      </a>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={saveProfileMutation.isPending}
                className="rounded-xl bg-[#0B3C5D] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#092f4a] dark:bg-[#1FB6C1] dark:text-slate-950"
              >
                {saveProfileMutation.isPending ? 'Saving...' : 'Save & Submit for Verification'}
              </button>
            </form>
          )}

          {/* COMPLAINTS TAB */}
          {activeTab === 'complaints' && (
            <div className="space-y-4">
              {complaints.length === 0 ? (
                <EmptyState title="No complaints" description="Great job! No citizen complaints have been filed against your fleet." />
              ) : (
                complaints.map((c) => (
                  <div
                    key={c._id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {c.order?.orderCode} — {c.category}
                        </span>
                        <StatusChip status={c.status} />
                      </div>
                      <span className="text-xs text-slate-400">
                        {new Date(c.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">{c.description}</p>
                    {c.comments?.length > 0 && (
                      <div className="mt-3 space-y-1.5 border-l-2 border-[#1FB6C1] pl-3">
                        {c.comments.map((cm, idx) => (
                          <p key={idx} className="text-xs text-slate-600 dark:text-slate-400">
                            <strong>
                              {cm.authorName} ({cm.role}):
                            </strong>{' '}
                            {cm.message}
                          </p>
                        ))}
                      </div>
                    )}
                    <div className="mt-3 flex gap-2">
                      <input
                        type="text"
                        value={replyText[c._id] || ''}
                        onChange={(e) =>
                          setReplyText((prev) => ({ ...prev, [c._id]: e.target.value }))
                        }
                        placeholder="Add supplier explanation / response..."
                        className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!replyText[c._id]?.trim()) return;
                          replyComplaintMutation.mutate({ id: c._id, comment: replyText[c._id] });
                        }}
                        className="rounded-xl bg-[#0B3C5D] px-4 py-1.5 text-xs font-semibold text-white"
                      >
                        Reply
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* Listing Add/Edit Modal */}
      <Modal
        open={listingModalOpen}
        onClose={() => setListingModalOpen(false)}
        title={editingListing ? 'Edit Tanker Listing' : 'New Tanker Listing'}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveListingMutation.mutate(listingForm);
          }}
          className="space-y-4"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Tanker Capacity (Litres)
            </label>
            <select
              value={listingForm.capacityLitres}
              onChange={(e) =>
                setListingForm((f) => ({ ...f, capacityLitres: Number(e.target.value) }))
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {[3000, 6000, 9000, 12000, 15000, 20000].map((cap) => (
                <option key={cap} value={cap}>
                  {cap.toLocaleString()} Litres
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Price (₹)
              </label>
              <input
                type="number"
                required
                min={100}
                value={listingForm.price}
                onChange={(e) => setListingForm((f) => ({ ...f, price: Number(e.target.value) }))}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Estimated Arrival (mins)
              </label>
              <input
                type="number"
                required
                min={10}
                value={listingForm.etaMinutes}
                onChange={(e) =>
                  setListingForm((f) => ({ ...f, etaMinutes: Number(e.target.value) }))
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Description
            </label>
            <input
              type="text"
              value={listingForm.description}
              onChange={(e) => setListingForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="e.g., Food-grade SS tank with 50m hose"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={listingForm.isAvailable}
              onChange={(e) => setListingForm((f) => ({ ...f, isAvailable: e.target.checked }))}
            />
            Listing currently available for booking
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setListingModalOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saveListingMutation.isPending}
              className="rounded-xl bg-[#0B3C5D] px-5 py-2 text-sm font-semibold text-white"
            >
              Save Listing
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
