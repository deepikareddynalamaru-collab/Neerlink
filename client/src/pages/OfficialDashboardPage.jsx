import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Download,
  IndianRupee,
  MapPin,
  MessageSquareWarning,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api, { resolveMediaUrl } from '../api/client';
import DashboardLayout from '../components/layout/DashboardLayout';
import { OfficialHeatmap } from '../components/map/LeafletMap';
import AnimatedCounter from '../components/ui/AnimatedCounter';
import { StatusChip } from '../components/ui/Badges';
import Modal from '../components/ui/Modal';
import { EmptyState, ErrorState, SkeletonCard } from '../components/ui/States';

const PIE_COLORS = ['#0B3C5D', '#1FB6C1', '#f59e0b', '#e11d48'];

export default function OfficialDashboardPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('overview');

  // Modals for reject / suspend / resolve complaint / edit price caps
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [suspendTarget, setSuspendTarget] = useState(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [resolveTarget, setResolveTarget] = useState(null);
  const [resolveForm, setResolveForm] = useState({ status: 'RESOLVED', resolutionNote: '', comment: '' });
  const [capZone, setCapZone] = useState(null);
  const [capEdits, setCapEdits] = useState([]);

  const { data: overview, isLoading, isError, refetch } = useQuery({
    queryKey: ['official-overview'],
    queryFn: async () => (await api.get('/analytics/overview')).data.data,
  });

  const { data: priceTrend } = useQuery({
    queryKey: ['official-price-trend'],
    queryFn: async () => (await api.get('/analytics/price-trend')).data.data,
  });

  const { data: heatmap } = useQuery({
    queryKey: ['official-heatmap'],
    queryFn: async () => (await api.get('/analytics/heatmap')).data.data,
  });

  const { data: allSuppliers = [] } = useQuery({
    queryKey: ['official-suppliers'],
    queryFn: async () => (await api.get('/suppliers?status=ALL&limit=100')).data.data || [],
  });

  const { data: complaints = [] } = useQuery({
    queryKey: ['official-complaints'],
    queryFn: async () => (await api.get('/complaints?limit=100')).data.data || [],
  });

  const { data: zones = [] } = useQuery({
    queryKey: ['zones'],
    queryFn: async () => (await api.get('/zones')).data.data || [],
  });

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['official-overview'] });
    queryClient.invalidateQueries({ queryKey: ['official-suppliers'] });
    queryClient.invalidateQueries({ queryKey: ['official-complaints'] });
    queryClient.invalidateQueries({ queryKey: ['official-heatmap'] });
    queryClient.invalidateQueries({ queryKey: ['zones'] });
  };

  const verifyMutation = useMutation({
    mutationFn: ({ id, status, rejectionReason }) =>
      api.patch(`/suppliers/${id}/verify`, { status, rejectionReason }),
    onSuccess: (res) => {
      toast.success(res.data.message);
      setRejectTarget(null);
      setRejectReason('');
      refreshAll();
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Action failed'),
  });

  const suspendMutation = useMutation({
    mutationFn: ({ id, suspend, reason }) =>
      api.patch(`/suppliers/${id}/suspend`, { suspend, reason }),
    onSuccess: (res) => {
      toast.success(res.data.message);
      setSuspendTarget(null);
      setSuspendReason('');
      refreshAll();
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Action failed'),
  });

  const complaintMutation = useMutation({
    mutationFn: ({ id, ...payload }) => api.patch(`/complaints/${id}`, payload),
    onSuccess: () => {
      toast.success('Complaint updated');
      setResolveTarget(null);
      refreshAll();
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Update failed'),
  });

  const capMutation = useMutation({
    mutationFn: ({ zoneId, priceCaps }) => api.put(`/zones/${zoneId}/price-caps`, { priceCaps }),
    onSuccess: (res) => {
      toast.success(res.data.message);
      setCapZone(null);
      refreshAll();
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to update caps'),
  });

  const downloadCsv = async (endpoint, filename) => {
    try {
      const res = await api.get(endpoint, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success(`Exported ${filename}`);
    } catch {
      toast.error('CSV export failed');
    }
  };

  const pendingSuppliers = allSuppliers.filter((s) => s.status === 'PENDING');
  const flaggedSuppliers = allSuppliers.filter(
    (s) => s.isFlaggedForReview || s.violationCount > 0 || s.status === 'SUSPENDED'
  );
  const openComplaints = complaints.filter((c) => ['OPEN', 'IN_REVIEW'].includes(c.status));

  const tabs = [
    { id: 'overview', label: 'Map & Analytics', icon: BarChart3 },
    { id: 'verification', label: 'Verification Queue', icon: ShieldCheck, badge: pendingSuppliers.length },
    { id: 'complaints', label: 'Complaints', icon: MessageSquareWarning, badge: openComplaints.length },
    { id: 'flagged', label: 'Flagged & Suppliers', icon: ShieldAlert, badge: flaggedSuppliers.filter((s) => s.status !== 'SUSPENDED').length },
    { id: 'caps', label: 'Zone Price Caps', icon: IndianRupee },
  ];

  return (
    <DashboardLayout
      title="BWSSB Regulatory Dashboard"
      subtitle="Live Bangalore demand map, price compliance, verification queue & grievances"
      tabs={tabs}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {isLoading ? (
        <SkeletonCard count={4} />
      ) : isError ? (
        <ErrorState message="Could not load regulatory analytics." onRetry={refetch} />
      ) : (
        <div className="space-y-6">
          {/* Top Export Bar */}
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => downloadCsv('/orders/export/csv', 'neerlink-orders.csv')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5 text-[#1FB6C1]" />
              Export Orders CSV
            </button>
            <button
              type="button"
              onClick={() => downloadCsv('/complaints/export/csv', 'neerlink-complaints.csv')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5 text-[#1FB6C1]" />
              Export Complaints CSV
            </button>
          </div>

          {/* OVERVIEW: MAP + CHARTS */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { label: 'Total Orders', value: overview?.kpis?.totalOrders || 0 },
                  { label: 'Pending Verifications', value: overview?.kpis?.pendingVerifications || 0 },
                  { label: 'Open Complaints', value: overview?.kpis?.openComplaints || 0 },
                  { label: 'Flagged Suppliers', value: overview?.kpis?.flaggedSuppliers || 0 },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                  >
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {kpi.label}
                    </p>
                    <p className="mt-2 font-heading text-2xl font-extrabold text-[#0B3C5D] dark:text-[#1FB6C1]">
                      <AnimatedCounter value={kpi.value} />
                    </p>
                  </div>
                ))}
              </div>

              {/* Live Bangalore Demand Heatmap */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-slate-900 dark:text-white">
                      <MapPin className="h-5 w-5 text-[#1FB6C1]" />
                      Live Bangalore Demand Heat & Supplier Map
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Circles show zone order intensity (amber = overpriced bookings detected). Pins: Green=Verified, Amber=Flagged, Red=Suspended.
                    </p>
                  </div>
                </div>
                {heatmap && (
                  <OfficialHeatmap
                    zones={heatmap.zones}
                    suppliers={heatmap.suppliers}
                    orderPoints={heatmap.orderPoints}
                    height="380px"
                  />
                )}
              </div>

              {/* Charts Grid */}
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                  <h3 className="mb-4 font-heading text-base font-bold text-slate-900 dark:text-white">
                    Orders per Day
                  </h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={overview?.ordersPerDay || []}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Line type="monotone" dataKey="orders" stroke="#0B3C5D" strokeWidth={2.5} name="Total Orders" />
                        <Line type="monotone" dataKey="overpriced" stroke="#e11d48" strokeWidth={2} name="Overpriced" />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                  <h3 className="mb-4 font-heading text-base font-bold text-slate-900 dark:text-white">
                    Average Price by Zone (₹)
                  </h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={priceTrend?.zoneSummary || []}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="zone" tick={{ fontSize: 10 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="avgPrice" fill="#1FB6C1" radius={[6, 6, 0, 0]} name="Avg Price (₹)" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                  <h3 className="mb-4 font-heading text-base font-bold text-slate-900 dark:text-white">
                    Complaint Categories
                  </h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={overview?.complaintCategories || []}
                          dataKey="count"
                          nameKey="category"
                          cx="50%"
                          cy="50%"
                          outerRadius={85}
                          label={({ category, count }) => `${category}: ${count}`}
                        >
                          {(overview?.complaintCategories || []).map((_, idx) => (
                            <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                  <h3 className="mb-3 font-heading text-base font-bold text-slate-900 dark:text-white">
                    Top Rated vs. Flagged / Worst Suppliers
                  </h3>
                  <div className="space-y-4">
                    <div>
                      <p className="mb-1.5 text-xs font-bold uppercase text-emerald-700 dark:text-emerald-400">
                        Top Compliant Suppliers
                      </p>
                      <div className="space-y-1.5">
                        {(overview?.topSuppliers || []).map((s) => (
                          <div key={s._id} className="flex items-center justify-between rounded-lg bg-emerald-50/70 px-3 py-1.5 text-xs dark:bg-emerald-950/30">
                            <span className="font-semibold text-slate-900 dark:text-white">{s.businessName}</span>
                            <span className="font-bold text-emerald-700 dark:text-emerald-300">{s.avgRating} ★ ({s.totalReviews})</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="mb-1.5 text-xs font-bold uppercase text-rose-700 dark:text-rose-400">
                        Violators & Repeat Offenders
                      </p>
                      <div className="space-y-1.5">
                        {(overview?.worstSuppliers || []).map((s) => (
                          <div key={s._id} className="flex items-center justify-between rounded-lg bg-rose-50/70 px-3 py-1.5 text-xs dark:bg-rose-950/30">
                            <span className="font-semibold text-slate-900 dark:text-white">{s.businessName}</span>
                            <span className="font-bold text-rose-700 dark:text-rose-300">
                              {s.violationCount} violations • {s.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* VERIFICATION QUEUE TAB */}
          {activeTab === 'verification' && (
            <div className="space-y-4">
              <h2 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
                Supplier Verification Queue ({pendingSuppliers.length})
              </h2>
              {pendingSuppliers.length === 0 ? (
                <EmptyState icon={CheckCircle2} title="Verification queue is clear" description="All submitted supplier applications have been reviewed." />
              ) : (
                <div className="space-y-3">
                  {pendingSuppliers.map((sup) => (
                    <div
                      key={sup._id}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-heading text-base font-bold text-slate-900 dark:text-white">
                            {sup.businessName}
                          </h3>
                          <StatusChip status={sup.status} />
                        </div>
                        <p className="text-xs text-slate-500">
                          Vehicle: {sup.vehicleNumber} • Phone: {sup.phone} • Zones:{' '}
                          {sup.zones?.map((z) => z.name).join(', ')}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {sup.documents?.map((doc, idx) => (
                            <a
                              key={idx}
                              href={resolveMediaUrl(doc.url)}
                              target="_blank"
                              rel="noreferrer"
                              className="rounded-lg bg-[#EAF6FB] px-2.5 py-1 text-xs font-semibold text-[#0B3C5D] hover:underline"
                            >
                              {doc.name}
                            </a>
                          ))}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => verifyMutation.mutate({ id: sup._id, status: 'VERIFIED' })}
                          className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          Approve & Verify
                        </button>
                        <button
                          type="button"
                          onClick={() => setRejectTarget(sup)}
                          className="rounded-xl border border-rose-300 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* COMPLAINTS TAB */}
          {activeTab === 'complaints' && (
            <div className="space-y-4">
              <h2 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
                Citizen Grievance Queue ({complaints.length})
              </h2>
              {complaints.length === 0 ? (
                <EmptyState title="No complaints logged" />
              ) : (
                <div className="space-y-3">
                  {complaints.map((c) => (
                    <div
                      key={c._id}
                      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-heading font-bold text-slate-900 dark:text-white">
                              {c.order?.orderCode} • {c.category}
                            </span>
                            <StatusChip status={c.status} />
                          </div>
                          <p className="mt-1 text-xs text-slate-500">
                            Citizen: {c.citizen?.name} • Supplier: {c.supplier?.businessName} • Zone:{' '}
                            {c.zone?.name}
                          </p>
                          <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">{c.description}</p>
                          {c.comments?.length > 0 && (
                            <div className="mt-3 space-y-1.5 border-l-2 border-[#1FB6C1] pl-3">
                              {c.comments.map((cm, idx) => (
                                <p key={idx} className="text-xs text-slate-600 dark:text-slate-400">
                                  <strong>
                                    {cm.authorName} ({cm.role}):
                                  </strong>{' '}
                                  {cm.message}
                                  <span className="ml-2 text-[10px] text-slate-400">
                                    {cm.createdAt ? new Date(cm.createdAt).toLocaleString() : ''}
                                  </span>
                                </p>
                              ))}
                            </div>
                          )}
                          {c.resolutionNote && (
                            <p className="mt-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                              Resolution: {c.resolutionNote}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setResolveForm({
                              status: c.status === 'OPEN' ? 'IN_REVIEW' : 'RESOLVED',
                              resolutionNote: c.resolutionNote || '',
                              comment: '',
                            });
                            setResolveTarget(c);
                          }}
                          className="rounded-xl bg-[#0B3C5D] px-4 py-2 text-xs font-semibold text-white"
                        >
                          Review / Resolve
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* FLAGGED & ALL SUPPLIERS TAB */}
          {activeTab === 'flagged' && (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/50">
                  <tr>
                    <th className="px-4 py-3">Supplier</th>
                    <th className="px-4 py-3">Zones</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Violations</th>
                    <th className="px-4 py-3">Rating</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {allSuppliers.map((sup) => (
                    <tr key={sup._id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900 dark:text-white">{sup.businessName}</p>
                        <p className="text-xs text-slate-500">{sup.vehicleNumber}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                        {sup.zones?.map((z) => z.name).join(', ')}
                      </td>
                      <td className="px-4 py-3">
                        <StatusChip status={sup.status} />
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-bold ${
                            sup.violationCount >= 3 ? 'text-rose-600' : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {sup.isFlaggedForReview && <AlertTriangle className="h-3.5 w-3.5 text-rose-600" />}
                          {sup.violationCount}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs">{sup.avgRating ? `${sup.avgRating} ★` : 'New'}</td>
                      <td className="px-4 py-3 text-right">
                        {sup.status === 'SUSPENDED' ? (
                          <button
                            type="button"
                            onClick={() =>
                              suspendMutation.mutate({ id: sup._id, suspend: false, reason: 'Reinstated after review' })
                            }
                            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                          >
                            Reinstate
                          </button>
                        ) : sup.status === 'VERIFIED' ? (
                          <button
                            type="button"
                            onClick={() => setSuspendTarget(sup)}
                            className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white"
                          >
                            Suspend
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* ZONE PRICE CAPS TAB */}
          {activeTab === 'caps' && (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {zones.map((z) => (
                <div
                  key={z._id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-heading text-base font-bold text-slate-900 dark:text-white">
                        {z.name}
                      </h3>
                      <p className="text-xs text-slate-500">{z.ward}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setCapZone(z);
                        setCapEdits(z.priceCaps.map((c) => ({ ...c })));
                      }}
                      className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
                    >
                      Edit Caps
                    </button>
                  </div>
                  <div className="mt-4 space-y-2">
                    {z.priceCaps.map((c) => (
                      <div key={c.capacityLitres} className="flex justify-between text-sm">
                        <span className="text-slate-600 dark:text-slate-400">
                          {c.capacityLitres.toLocaleString()}L
                        </span>
                        <span className="font-bold text-[#0B3C5D] dark:text-[#1FB6C1]">
                          ₹{c.maxPrice.toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Reject Supplier Modal */}
      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={`Reject ${rejectTarget?.businessName || ''}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            verifyMutation.mutate({
              id: rejectTarget._id,
              status: 'REJECTED',
              rejectionReason: rejectReason,
            });
          }}
          className="space-y-4"
        >
          <textarea
            required
            rows={3}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Reason for rejection (e.g., Expired vehicle fitness certificate)"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRejectTarget(null)} className="rounded-xl border px-4 py-2 text-sm">
              Cancel
            </button>
            <button type="submit" className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white">
              Confirm Rejection
            </button>
          </div>
        </form>
      </Modal>

      {/* Suspend Supplier Modal */}
      <Modal
        open={Boolean(suspendTarget)}
        onClose={() => setSuspendTarget(null)}
        title={`Suspend ${suspendTarget?.businessName || ''}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            suspendMutation.mutate({
              id: suspendTarget._id,
              suspend: true,
              reason: suspendReason,
            });
          }}
          className="space-y-4"
        >
          <textarea
            required
            rows={3}
            value={suspendReason}
            onChange={(e) => setSuspendReason(e.target.value)}
            placeholder="Suspension reason (e.g., 3+ repeated price cap violations)"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSuspendTarget(null)} className="rounded-xl border px-4 py-2 text-sm">
              Cancel
            </button>
            <button type="submit" className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white">
              Suspend Supplier
            </button>
          </div>
        </form>
      </Modal>

      {/* Resolve Complaint Modal */}
      <Modal
        open={Boolean(resolveTarget)}
        onClose={() => setResolveTarget(null)}
        title={`Update Complaint (${resolveTarget?.order?.orderCode || ''})`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            complaintMutation.mutate({ id: resolveTarget._id, ...resolveForm });
          }}
          className="space-y-4"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold">Complaint Status</label>
            <select
              value={resolveForm.status}
              onChange={(e) => setResolveForm((f) => ({ ...f, status: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="OPEN">OPEN</option>
              <option value="IN_REVIEW">IN_REVIEW</option>
              <option value="RESOLVED">RESOLVED</option>
              <option value="REJECTED">REJECTED</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Resolution / Official Action Note</label>
            <textarea
              rows={3}
              value={resolveForm.resolutionNote}
              onChange={(e) => setResolveForm((f) => ({ ...f, resolutionNote: e.target.value }))}
              placeholder="e.g., Issued warning and directed refund for overcharge"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Public Comment (optional)</label>
            <input
              type="text"
              value={resolveForm.comment}
              onChange={(e) => setResolveForm((f) => ({ ...f, comment: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setResolveTarget(null)} className="rounded-xl border px-4 py-2 text-sm">
              Cancel
            </button>
            <button type="submit" className="rounded-xl bg-[#0B3C5D] px-4 py-2 text-sm font-semibold text-white">
              Save Update
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Price Caps Modal */}
      <Modal
        open={Boolean(capZone)}
        onClose={() => setCapZone(null)}
        title={`Edit Price Caps — ${capZone?.name || ''}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            capMutation.mutate({ zoneId: capZone._id, priceCaps: capEdits });
          }}
          className="space-y-4"
        >
          <p className="text-xs text-slate-500">
            Saving new caps instantly re-evaluates all supplier listings in {capZone?.name} and notifies violators.
          </p>
          {capEdits.map((c, idx) => (
            <div key={c.capacityLitres} className="flex items-center justify-between gap-4">
              <span className="text-sm font-semibold">{c.capacityLitres.toLocaleString()} Litres Cap (₹)</span>
              <input
                type="number"
                required
                min={100}
                value={c.maxPrice}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setCapEdits((prev) =>
                    prev.map((item, i) => (i === idx ? { ...item, maxPrice: val } : item))
                  );
                }}
                className="w-36 rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          ))}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCapZone(null)} className="rounded-xl border px-4 py-2 text-sm">
              Cancel
            </button>
            <button type="submit" className="rounded-xl bg-[#0B3C5D] px-4 py-2 text-sm font-semibold text-white">
              Apply & Re-evaluate
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
