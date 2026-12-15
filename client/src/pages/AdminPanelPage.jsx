import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { FileClock, MapPin, Plus, Settings, Users } from 'lucide-react';
import api from '../api/client';
import DashboardLayout from '../components/layout/DashboardLayout';
import { StatusChip } from '../components/ui/Badges';
import Modal from '../components/ui/Modal';
import { EmptyState, ErrorState, SkeletonTable } from '../components/ui/States';

export default function AdminPanelPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('users');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    role: 'OFFICIAL',
  });

  const [zoneModalOpen, setZoneModalOpen] = useState(false);
  const [editingZone, setEditingZone] = useState(null);
  const [newZone, setNewZone] = useState({
    name: '',
    ward: '',
    lng: 77.6412,
    lat: 12.9716,
    radiusKm: 4.5,
    cap6k: 850,
    cap12k: 1500,
    isActive: true,
  });

  const [settingsForm, setSettingsForm] = useState({
    orderExpiryMinutes: 30,
    qualityReportValidityDays: 30,
    autoFlagViolationThreshold: 3,
    amberThresholdPercent: 10,
  });

  const { data: users = [], isLoading: loadingUsers, isError: errUsers, refetch } = useQuery({
    queryKey: ['admin-users', roleFilter],
    queryFn: async () => (await api.get(`/admin/users?role=${roleFilter}&limit=100`)).data.data || [],
  });

  const { data: zones = [] } = useQuery({
    queryKey: ['zones-admin'],
    queryFn: async () => (await api.get('/zones?includeInactive=true')).data.data || [],
  });

  const { data: auditLogs = [], isLoading: loadingLogs } = useQuery({
    queryKey: ['admin-audit-logs'],
    queryFn: async () => (await api.get('/admin/audit-logs?limit=100')).data.data || [],
  });

  const { data: settingsData } = useQuery({
    queryKey: ['admin-settings'],
    queryFn: async () => (await api.get('/admin/settings')).data.data,
  });

  useEffect(() => {
    if (settingsData) setSettingsForm(settingsData);
  }, [settingsData]);

  const createUserMutation = useMutation({
    mutationFn: (payload) => api.post('/admin/users', payload),
    onSuccess: () => {
      toast.success('User created');
      setUserModalOpen(false);
      setNewUser({ name: '', email: '', password: '', phone: '', role: 'OFFICIAL' });
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      queryClient.invalidateQueries({ queryKey: ['admin-audit-logs'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to create user'),
  });

  const patchUserMutation = useMutation({
    mutationFn: ({ id, ...payload }) => api.patch(`/admin/users/${id}`, payload),
    onSuccess: () => {
      toast.success('User updated');
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      queryClient.invalidateQueries({ queryKey: ['admin-audit-logs'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Update failed'),
  });

  const createZoneMutation = useMutation({
    mutationFn: () =>
      api.post('/zones', {
        name: newZone.name,
        ward: newZone.ward,
        coordinates: [Number(newZone.lng), Number(newZone.lat)],
        radiusKm: Number(newZone.radiusKm) || 4.5,
        priceCaps: [
          { capacityLitres: 6000, maxPrice: Number(newZone.cap6k) },
          { capacityLitres: 12000, maxPrice: Number(newZone.cap12k) },
        ],
      }),
    onSuccess: () => {
      toast.success('Zone created');
      setZoneModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['zones-admin'] });
      queryClient.invalidateQueries({ queryKey: ['admin-audit-logs'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to create zone'),
  });

  const patchZoneMutation = useMutation({
    mutationFn: ({ id, ...payload }) => api.patch(`/zones/${id}`, payload),
    onSuccess: () => {
      toast.success('Zone updated');
      setEditingZone(null);
      setZoneModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['zones-admin'] });
      queryClient.invalidateQueries({ queryKey: ['admin-audit-logs'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to update zone'),
  });

  const saveSettingsMutation = useMutation({
    mutationFn: (payload) => api.patch('/admin/settings', payload),
    onSuccess: () => {
      toast.success('System settings saved');
      queryClient.invalidateQueries({ queryKey: ['admin-audit-logs'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to save settings'),
  });

  const tabs = [
    { id: 'users', label: 'Users & Officials', icon: Users },
    { id: 'zones', label: 'Zones & Wards', icon: MapPin },
    { id: 'audit', label: 'Audit Logs', icon: FileClock },
    { id: 'settings', label: 'System Settings', icon: Settings },
  ];

  return (
    <DashboardLayout
      title="Platform Admin Console"
      subtitle="Manage users, BWSSB officials, Bangalore zones, system settings & immutable audit logs"
      tabs={tabs}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {/* USERS TAB */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="ALL">All Roles</option>
              <option value="CITIZEN">Citizen</option>
              <option value="SUPPLIER">Supplier</option>
              <option value="OFFICIAL">Official</option>
              <option value="ADMIN">Admin</option>
            </select>
            <button
              type="button"
              onClick={() => setUserModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B3C5D] px-4 py-2 text-sm font-semibold text-white dark:bg-[#1FB6C1] dark:text-slate-950"
            >
              <Plus className="h-4 w-4" />
              Create Official / User
            </button>
          </div>

          {loadingUsers ? (
            <SkeletonTable rows={6} />
          ) : errUsers ? (
            <ErrorState message="Could not load users." onRetry={refetch} />
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/50">
                  <tr>
                    <th className="px-4 py-3">Name & Email</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {users.map((u) => (
                    <tr key={u._id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900 dark:text-white">{u.name}</p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={u.role}
                          onChange={(e) => patchUserMutation.mutate({ id: u._id, role: e.target.value })}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        >
                          <option value="CITIZEN">CITIZEN</option>
                          <option value="SUPPLIER">SUPPLIER</option>
                          <option value="OFFICIAL">OFFICIAL</option>
                          <option value="ADMIN">ADMIN</option>
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <StatusChip status={u.isActive ? 'VERIFIED' : 'SUSPENDED'} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => patchUserMutation.mutate({ id: u._id, isActive: !u.isActive })}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                            u.isActive
                              ? 'border border-rose-300 text-rose-700 hover:bg-rose-50'
                              : 'bg-emerald-600 text-white'
                          }`}
                        >
                          {u.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ZONES TAB */}
      {activeTab === 'zones' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setEditingZone(null);
                setNewZone({
                  name: '',
                  ward: '',
                  lng: 77.6412,
                  lat: 12.9716,
                  radiusKm: 4.5,
                  cap6k: 850,
                  cap12k: 1500,
                  isActive: true,
                });
                setZoneModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B3C5D] px-4 py-2 text-sm font-semibold text-white"
            >
              <Plus className="h-4 w-4" />
              Add Bangalore Zone
            </button>
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {zones.map((z) => (
              <div
                key={z._id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-heading text-base font-bold text-slate-900 dark:text-white">{z.name}</h3>
                      <p className="text-xs text-slate-500">{z.ward}</p>
                    </div>
                    <StatusChip status={z.isActive ? 'VERIFIED' : 'SUSPENDED'} />
                  </div>
                  <div className="mt-3 space-y-1 text-xs">
                    {z.priceCaps?.map((c) => (
                      <div key={c.capacityLitres} className="flex justify-between">
                        <span>{c.capacityLitres.toLocaleString()}L cap</span>
                        <span className="font-bold">₹{c.maxPrice}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingZone(z);
                      setNewZone({
                        name: z.name,
                        ward: z.ward,
                        lng: z.center?.coordinates?.[0] ?? 77.6412,
                        lat: z.center?.coordinates?.[1] ?? 12.9716,
                        radiusKm: z.radiusKm ?? 4.5,
                        cap6k: z.priceCaps?.find((c) => c.capacityLitres === 6000)?.maxPrice ?? 850,
                        cap12k: z.priceCaps?.find((c) => c.capacityLitres === 12000)?.maxPrice ?? 1500,
                        isActive: z.isActive,
                      });
                      setZoneModalOpen(true);
                    }}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
                  >
                    Edit Zone
                  </button>
                  <button
                    type="button"
                    onClick={() => patchZoneMutation.mutate({ id: z._id, isActive: !z.isActive })}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                      z.isActive
                        ? 'border border-rose-300 text-rose-700 hover:bg-rose-50'
                        : 'bg-emerald-600 text-white hover:bg-emerald-700'
                    }`}
                  >
                    {z.isActive ? 'Disable' : 'Enable'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* AUDIT LOGS TAB */}
      {activeTab === 'audit' && (
        <div className="space-y-4">
          {loadingLogs ? (
            <SkeletonTable rows={6} />
          ) : auditLogs.length === 0 ? (
            <EmptyState title="No audit logs yet" />
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/50">
                  <tr>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Actor</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Target</th>
                    <th className="px-4 py-3">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {auditLogs.map((log) => (
                    <tr key={log._id}>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-xs font-semibold text-slate-900 dark:text-white">
                          {log.actor?.name || 'System'}
                        </p>
                        <p className="text-[11px] text-slate-500">{log.actor?.role}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-md bg-[#EAF6FB] px-2 py-0.5 text-xs font-bold text-[#0B3C5D] dark:bg-slate-800 dark:text-[#1FB6C1]">
                          {log.action}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs">{log.target}</td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                        {JSON.stringify(log.meta)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SETTINGS TAB */}
      {activeTab === 'settings' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveSettingsMutation.mutate(settingsForm);
          }}
          className="max-w-xl space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
            Platform Governance Settings
          </h2>
          <div>
            <label className="mb-1 block text-xs font-semibold">Order Auto-Expiry Window (Minutes)</label>
            <input
              type="number"
              value={settingsForm.orderExpiryMinutes}
              onChange={(e) =>
                setSettingsForm((s) => ({ ...s, orderExpiryMinutes: Number(e.target.value) }))
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Water Quality Report Validity (Days)</label>
            <input
              type="number"
              value={settingsForm.qualityReportValidityDays}
              onChange={(e) =>
                setSettingsForm((s) => ({ ...s, qualityReportValidityDays: Number(e.target.value) }))
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Auto-Flag Violation Threshold</label>
            <input
              type="number"
              value={settingsForm.autoFlagViolationThreshold}
              onChange={(e) =>
                setSettingsForm((s) => ({ ...s, autoFlagViolationThreshold: Number(e.target.value) }))
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <button
            type="submit"
            disabled={saveSettingsMutation.isPending}
            className="rounded-xl bg-[#0B3C5D] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Save Settings
          </button>
        </form>
      )}

      {/* Create User Modal */}
      <Modal open={userModalOpen} onClose={() => setUserModalOpen(false)} title="Create User / Official">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createUserMutation.mutate(newUser);
          }}
          className="space-y-3"
        >
          <input
            type="text"
            required
            placeholder="Full Name"
            value={newUser.name}
            onChange={(e) => setNewUser((u) => ({ ...u, name: e.target.value }))}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <input
            type="email"
            required
            placeholder="Email"
            value={newUser.email}
            onChange={(e) => setNewUser((u) => ({ ...u, email: e.target.value }))}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="Password (min 8 chars)"
            value={newUser.password}
            onChange={(e) => setNewUser((u) => ({ ...u, password: e.target.value }))}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <select
            value={newUser.role}
            onChange={(e) => setNewUser((u) => ({ ...u, role: e.target.value }))}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <option value="OFFICIAL">OFFICIAL (BWSSB)</option>
            <option value="ADMIN">ADMIN</option>
            <option value="CITIZEN">CITIZEN</option>
            <option value="SUPPLIER">SUPPLIER</option>
          </select>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setUserModalOpen(false)} className="rounded-xl border px-4 py-2 text-sm">
              Cancel
            </button>
            <button type="submit" className="rounded-xl bg-[#0B3C5D] px-4 py-2 text-sm font-semibold text-white">
              Create User
            </button>
          </div>
        </form>
      </Modal>

      {/* Create / Edit Zone Modal */}
      <Modal
        open={zoneModalOpen}
        onClose={() => {
          setZoneModalOpen(false);
          setEditingZone(null);
        }}
        title={editingZone ? `Edit Zone — ${editingZone.name}` : 'Add Bangalore Zone'}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (editingZone) {
              patchZoneMutation.mutate({
                id: editingZone._id,
                name: newZone.name,
                ward: newZone.ward,
                coordinates: [Number(newZone.lng), Number(newZone.lat)],
                radiusKm: Number(newZone.radiusKm) || 4.5,
                isActive: newZone.isActive,
              });
            } else {
              createZoneMutation.mutate();
            }
          }}
          className="space-y-3"
        >
          <input
            type="text"
            required
            placeholder="Zone Name (e.g., Koramangala)"
            value={newZone.name}
            onChange={(e) => setNewZone((z) => ({ ...z, name: e.target.value }))}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <input
            type="text"
            required
            placeholder="Ward (e.g., Ward 151 - Koramangala)"
            value={newZone.ward}
            onChange={(e) => setNewZone((z) => ({ ...z, ward: e.target.value }))}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500">Longitude</label>
              <input
                type="number"
                step="0.0001"
                value={newZone.lng}
                onChange={(e) => setNewZone((z) => ({ ...z, lng: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500">Latitude</label>
              <input
                type="number"
                step="0.0001"
                value={newZone.lat}
                onChange={(e) => setNewZone((z) => ({ ...z, lat: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500">Radius (km)</label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                max="30"
                value={newZone.radiusKm}
                onChange={(e) => setNewZone((z) => ({ ...z, radiusKm: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>
          {!editingZone ? (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">6,000L Cap (₹)</label>
                <input
                  type="number"
                  value={newZone.cap6k}
                  onChange={(e) => setNewZone((z) => ({ ...z, cap6k: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">12,000L Cap (₹)</label>
                <input
                  type="number"
                  value={newZone.cap12k}
                  onChange={(e) => setNewZone((z) => ({ ...z, cap12k: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>
          ) : (
            <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={newZone.isActive}
                onChange={(e) => setNewZone((z) => ({ ...z, isActive: e.target.checked }))}
              />
              Zone is active for bookings & supplier coverage
            </label>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setZoneModalOpen(false);
                setEditingZone(null);
              }}
              className="rounded-xl border px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button type="submit" className="rounded-xl bg-[#0B3C5D] px-4 py-2 text-sm font-semibold text-white">
              {editingZone ? 'Save Zone' : 'Create Zone'}
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
