'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertTriangle, Pencil, Trash2 } from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { apiFetch, fmtCurrency } from '@/lib/api';
import {
  Badge, EmptyWeddingState, PageHeader,
  btnDanger, btnPrimary, btnSecondary, inputCls,
} from '@/components/ui';

const CATEGORIES = ['decoration', 'venue', 'catering', 'photography', 'makeup', 'music', 'mc', 'attire', 'transport', 'other'];
const STATUSES = ['planned', 'booked', 'deposit_paid', 'completed', 'cancelled'];

type Service = {
  id: string | number;
  category: string;
  name: string;
  vendor_user_id?: number | string | null;
  vendor_name?: string | null;
  vendor_phone?: string | null;
  quantity: number | string;
  unit_cost: number | string;
  total_cost: number | string;
  status: string;
  notes?: string | null;
};

type Vendor = {
  id: number | string;
  full_name: string;
  email: string;
};

type Mode = 'manager' | 'vendor';
type Currency = Parameters<typeof fmtCurrency>[1];

const EMPTY_FORM = {
  category: 'decoration',
  name: '',
  vendorUserId: '',
  vendorName: '',
  vendorPhone: '',
  quantity: '1',
  unitCost: '0',
  status: 'planned',
  notes: '',
};

type ServiceForm = typeof EMPTY_FORM;

function getMode(role: unknown, accessRole: unknown): Mode | null {
  if (role === 'admin' ||
    ((role === 'agency' || role === 'couple') && accessRole === 'owner')) {
    return 'manager';
  }
  if (role === 'vendor' && accessRole === 'vendor') return 'vendor';
  return null;
}

function allowedStatuses(mode: Mode, current: string): string[] {
  if (mode === 'manager') return [...new Set([current, ...STATUSES])];
  if (current === 'planned') return ['planned', 'booked', 'completed'];
  if (current === 'booked') return ['booked', 'completed'];
  if (current === 'deposit_paid') return ['deposit_paid', 'completed'];
  return [current];
}

function label(value: string): string {
  if (value === 'mc') return 'MC';
  return value.replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Request failed. Please try again.';
}

function makePayload(form: ServiceForm, vendors: Vendor[], originalVendorId: string | null) {
  const name = form.name.trim();
  const quantity = Number(form.quantity);
  const unitCost = Number(form.unitCost);
  if (!name || name.length > 160) throw new Error('Enter a service name of 1–160 characters.');
  if (!CATEGORIES.includes(form.category)) throw new Error('Select a valid category.');
  if (!STATUSES.includes(form.status)) throw new Error('Select a valid status.');
  if (!form.quantity.trim() || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 4_294_967_295) {
    throw new Error('Quantity must be a positive whole number.');
  }
  if (!form.unitCost.trim() || !Number.isFinite(unitCost) || unitCost < 0) {
    throw new Error('Unit cost must be a valid non-negative amount.');
  }
  const unitCents = Math.round(unitCost * 100);
  const totalCents = unitCents * quantity;
  if (!Number.isSafeInteger(unitCents) || !Number.isSafeInteger(totalCents) ||
    unitCents > 999_999_999_999 || totalCents > 999_999_999_999) {
    throw new Error('Service cost is too large.');
  }
  if (form.vendorName.trim().length > 150 || form.vendorPhone.trim().length > 40) {
    throw new Error('Vendor name or phone is too long.');
  }

  const assigned = vendors.find((vendor) => String(vendor.id) === form.vendorUserId);
  const assignmentChanged = originalVendorId === null || originalVendorId !== form.vendorUserId;
  if (assignmentChanged && form.vendorUserId && !assigned) {
    throw new Error('Choose a vendor who is assigned to this wedding.');
  }

  return {
    category: form.category,
    name,
    vendorName: (assigned?.full_name || form.vendorName).trim(),
    vendorPhone: form.vendorPhone.trim(),
    quantity,
    unitCost: unitCents / 100,
    status: form.status,
    notes: form.notes.trim(),
    // If editing an unchanged assignment, preserve it even if the vendor
    // is no longer listed in the wedding team. The owner can unassign it.
    ...(assignmentChanged ? { vendorUserId: assigned ? Number(assigned.id) : null } : {}),
  };
}

export default function ServicesPage() {
  const { user, weddings, activeWeddingId, activeWedding } = useAuth();

  if (!activeWeddingId) return <EmptyWeddingState />;
  if (!user) return <div className="p-5 text-sm text-[#667067]">Loading your account...</div>;

  const wedding = weddings?.find((item) => String(item.id) === String(activeWeddingId));
  const mode = getMode(user.role, wedding?.access_role);

  if (!mode) {
    return (
      <div>
        <PageHeader eyebrow="Scope #2" title="Services & Decoration" description="Manage wedding services." />
        <div className="rounded-2xl border border-[#f0c7c2] bg-[#fdf1ef] p-8 text-center text-[#8e2920]">
          <AlertTriangle className="mx-auto mb-4 h-7 w-7" />
          <h2 className="text-xl font-semibold">Access Denied</h2>
          <p className="mt-2">Only the wedding owner, admin or assigned vendors can access this page.</p>
        </div>
      </div>
    );
  }

return (
    <ServicesWorkspace
      key={`${user.id}:${activeWeddingId}:${mode}`}
      weddingId={String(activeWeddingId)}
      userId={String(user.id)}
      mode={mode}
      currency={activeWedding?.currency}
    />
  );
}

function ServicesWorkspace({
  weddingId, userId, mode, currency,
}: { weddingId: string; userId: string; mode: Mode; currency: Currency }) {
  const isManager = mode === 'manager';
  const [items, setItems] = useState<Service[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [form, setForm] = useState<ServiceForm>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<Service['id'] | null>(null);
  const [originalVendorId, setOriginalVendorId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loadError, setLoadError] = useState('');
  const [vendorsError, setVendorsError] = useState('');
  const [loading, setLoading] = useState(true);
  const [vendorsLoading, setVendorsLoading] = useState(isManager);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const actionLock = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);

  const path = `/weddings/${weddingId}/services`;

  const refresh = () => {
    setLoading(true);
    setRevision((value) => value + 1);
  };

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError('');
    setItems([]);
    apiFetch<Service[]>(path)
      .then((rows) => {
        if (!cancelled) {
          // The backend is the authorization boundary. This extra filter
          // also avoids displaying any unrelated rows in the vendor UI.
          setItems(isManager ? rows : rows.filter((row) => String(row.vendor_user_id) === userId));
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoadError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [path, isManager, userId, revision]);

  useEffect(() => {
    if (!isManager) return;
    let cancelled = false;
    setVendorsLoading(true);
    setVendorsError('');
    apiFetch<Vendor[]>(`${path}/vendors`)
      .then((rows) => {
        if (!cancelled) setVendors(rows);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setVendors([]);
          setVendorsError(errorMessage(err));
        }
      })
      .finally(() => {
        if (!cancelled) setVendorsLoading(false);
      });
      return () => { cancelled = true; };
  }, [isManager, path, revision]);

  const runAction = async (action: () => Promise<void>, reloadOnError = false) => {
    if (actionLock.current) return;
    actionLock.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await action();
    } catch (err: unknown) {
      setError(errorMessage(err));
      if (reloadOnError) refresh();
    } finally {
      actionLock.current = false;
      setBusy(false);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setOriginalVendorId(null);
    setForm(EMPTY_FORM);
  };

  const startEdit = (item: Service) => {
    if (!isManager || actionLock.current || loading) return;
    setError('');
    setMessage('');
    const vendorId = item.vendor_user_id == null ? '' : String(item.vendor_user_id);
    setEditingId(item.id);
    setOriginalVendorId(vendorId);
    setForm({
      category: item.category,
      name: item.name,
      vendorUserId: vendorId,
      vendorName: item.vendor_name ?? '',
      vendorPhone: item.vendor_phone ?? '',
      quantity: String(item.quantity),
      unitCost: String(item.unit_cost),
      status: item.status,
      notes: item.notes ?? '',
    });
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const saveService = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isManager || loading || loadError || vendorsLoading || vendorsError) return;
    await runAction(async () => {
      const payload = makePayload(form, vendors, originalVendorId);
      const isEditing = editingId !== null;
       await apiFetch(isEditing ? `${path}/${editingId}` : path, {
        method: isEditing ? 'PATCH' : 'POST',
        body: JSON.stringify(payload),
      });
      resetForm();
      setMessage(isEditing ? 'Service updated.' : 'Service added.');
      refresh();
    });
  };

  const updateStatus = async (item: Service, status: string) => {
    if (loading || status === item.status || !allowedStatuses(mode, item.status).includes(status)) return;
    if (!isManager && String(item.vendor_user_id) !== userId) return;
    await runAction(async () => {
      await apiFetch(`${path}/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      // Avoid overwriting a newer status if this row is currently being edited.
      if (editingId === item.id) setForm((previous) => ({ ...previous, status }));
      setMessage('Service status updated.');
      refresh();
    }, true);
  };

   const deleteService = async (item: Service) => {
    if (!isManager || loading || actionLock.current) return;
    if (!window.confirm(`Delete "${item.name}"? This cannot be undone.`)) return;
    await runAction(async () => {
      await apiFetch(`${path}/${item.id}`, { method: 'DELETE' });
      if (editingId === item.id) resetForm();
      setMessage('Service deleted.');
      refresh();
    }, true);
  };

  const selectedVendor = vendors.find((vendor) => String(vendor.id) === form.vendorUserId);
  const formDisabled = busy || loading || Boolean(loadError) || vendorsLoading || Boolean(vendorsError);
  const totalCost = items.filter((item) => item.status !== 'cancelled')
    .reduce((sum, item) => sum + Number(item.total_cost || 0), 0);

  return (
    <div>
      <PageHeader
        eyebrow="Scope #2"
        title="Services & Decoration"
        description={loading || loadError
          ? (isManager ? 'Manage wedding services and vendor assignments.' : 'View your assigned services.')
          : `${isManager ? 'Total active service cost' : 'Your assigned active service cost'}: ${fmtCurrency(totalCost, currency)}`}
      />

       {error && <div role="alert" className="mb-4 rounded-xl border border-[#f0c7c2] bg-[#fdf1ef] p-3 text-sm text-[#8e2920]">{error}</div>}
      {message && <div role="status" className="mb-4 rounded-xl border border-[#d4e5d9] bg-[#eaf4ed] p-3 text-sm text-[#285437]">{message}</div>}
      {loadError && (
        <div role="alert" className="mb-4 rounded-xl border border-[#f0c7c2] bg-[#fdf1ef] p-3 text-sm text-[#8e2920]">
          <p>Could not load services: {loadError}</p>
          <button type="button" className={`${btnSecondary} mt-2`} disabled={busy} onClick={refresh}>Retry</button>
        </div>
      )}

      {isManager && !loadError && (
        <form ref={formRef} className="rounded-2xl border border-[#e5dfd5] bg-white p-5" onSubmit={saveService}>
          <h2 className="mb-4 text-lg font-semibold text-[#22382c]">{editingId === null ? 'Add Service' : 'Edit Service'}</h2>
          {vendorsError && (
            <div role="alert" className="mb-4 rounded-xl bg-[#fdf1ef] p-3 text-sm text-[#8e2920]">
              Could not load vendors: {vendorsError}
              <button type="button" className={`${btnSecondary} ml-2`} disabled={busy} onClick={refresh}>Retry</button>
            </div>
          )}
          <fieldset disabled={formDisabled} className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <label className="block text-sm text-[#556157]">
              Category
              <select className={`${inputCls} mt-1 w-full`} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {CATEGORIES.map((category) => <option key={category} value={category}>{label(category)}</option>)}
              </select>
            </label>
             <label className="block text-sm text-[#556157]">
              Service / Decor name *
              <input className={`${inputCls} mt-1 w-full`} required maxLength={160} placeholder="Service name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </label>
            <label className="block text-sm text-[#556157] sm:col-span-2">
              Assign Vendor
              <select className={`${inputCls} mt-1 w-full`} value={form.vendorUserId} onChange={(e) => {
                const vendorId = e.target.value;
                const vendor = vendors.find((entry) => String(entry.id) === vendorId);
                setForm((previous) => ({
                  ...previous,
                  vendorUserId: vendorId,
                  vendorName: vendor?.full_name ?? previous.vendorName,
                }));
              }}>
                <option value="">No linked account (manual vendor)</option>
                {form.vendorUserId && !selectedVendor && (
                  <option value={form.vendorUserId} disabled>Previously assigned vendor (unavailable)</option>
                )}
                {vendors.map((vendor) => (
                  <option key={vendor.id} value={String(vendor.id)}>{vendor.full_name} — {vendor.email}</option>
                ))}
              </select>
              <span className="mt-1 block text-xs text-[#667067]">
                {vendorsLoading ? 'Loading vendors...' : vendors.length === 0 ? 'Add a vendor to the wedding team first to link an account.' : 'Choose a vendor from this wedding team.'}
              </span>
               </label>
            <label className="block text-sm text-[#556157]">
              Vendor name
              <input className={`${inputCls} mt-1 w-full`} maxLength={150} readOnly={Boolean(selectedVendor)} value={selectedVendor?.full_name ?? form.vendorName} onChange={(e) => setForm({ ...form, vendorName: e.target.value })} placeholder="Vendor name" />
            </label>
            <label className="block text-sm text-[#556157]">
              Vendor phone
              <input className={`${inputCls} mt-1 w-full`} maxLength={40} type="tel" value={form.vendorPhone} onChange={(e) => setForm({ ...form, vendorPhone: e.target.value })} placeholder="Vendor phone" />
            </label>
            <label className="block text-sm text-[#556157]">
              Quantity *
              <input className={`${inputCls} mt-1 w-full`} type="number" min="1" max="4294967295" step="1" required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
            </label>
            <label className="block text-sm text-[#556157]">
              Unit cost *
              <input className={`${inputCls} mt-1 w-full`} type="number" min="0" max="9999999999.99" step="0.01" required value={form.unitCost} onChange={(e) => setForm({ ...form, unitCost: e.target.value })} />
            </label>
            <label className="block text-sm text-[#556157]">
              Status
              <select className={`${inputCls} mt-1 w-full`} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {STATUSES.map((status) => <option key={status} value={status}>{label(status)}</option>)}
              </select>
            </label>
            <label className="block text-sm text-[#556157] sm:col-span-1 xl:col-span-3">
              Notes
                <textarea rows={2} className={`${inputCls} mt-1 w-full`} placeholder="Optional notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </label>
            <div className="flex flex-wrap gap-2 sm:col-span-2 xl:col-span-4">
              <button type="submit" className={btnPrimary} disabled={formDisabled}>
                {busy ? 'Saving...' : editingId === null ? 'Add Service' : 'Save Changes'}
              </button>
              {editingId !== null && (
                <button type="button" className={btnSecondary} onClick={resetForm}>Cancel</button>
              )}
            </div>
          </fieldset>
        </form>
      )}

      {!isManager && (
        <div className="rounded-2xl border border-[#dce5da] bg-[#e7eee6] p-4 text-sm text-[#425a49]">
          You can view your assigned services and update their status to Booked or Completed where allowed. Other details are managed by the wedding owner.
        </div>
      )}

      {!loadError && (
        <div className="mt-5 overflow-x-auto rounded-2xl border border-[#e5dfd5] bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#ece6dc] bg-[#f7f4ef] text-xs uppercase text-[#5d685f]">
              <tr>
                 <th className="p-3.5">Service</th>
                <th className="p-3.5">Category</th>
                <th className="p-3.5">Vendor</th>
                <th className="p-3.5">Qty × Unit</th>
                <th className="p-3.5">Total</th>
                <th className="p-3.5">Status</th>
                {isManager && <th className="p-3.5">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0ebe2]">
              {(loading || items.length === 0) && (
                <tr>
                  <td colSpan={isManager ? 7 : 6} className="p-6 text-center text-[#667067]">
                    {loading ? 'Loading services...' : isManager ? 'No services added yet.' : 'No services have been assigned to you yet.'}
                  </td>
                </tr>
              )}
              {!loading && items.map((item) => {
                const statuses = allowedStatuses(mode, item.status);
                return (
                  <tr key={item.id}>
                    <td className="p-3.5 font-medium text-[#22382c]">
                      {item.name}
                      {item.notes && <div className="mt-1 max-w-xs break-words whitespace-pre-wrap text-xs font-normal text-[#667067]">{item.notes}</div>}
                    </td>
                    <td className="p-3.5"><Badge tone="gold">{label(item.category)}</Badge></td>
                    <td className="p-3.5">
                      {item.vendor_name || '—'}
                      {item.vendor_phone && <div className="text-xs text-[#667067]">{item.vendor_phone}</div>}
                      {isManager && <div className="mt-1 text-xs text-[#667067]">
                        {item.vendor_user_id == null ? 'Manual / unassigned' : vendorsLoading || vendorsError
                          ? 'Linked account'
                          : vendors.some((vendor) => String(vendor.id) === String(item.vendor_user_id)) ? 'Linked account' : 'Linked vendor unavailable'}
                      </div>}
                    </td>
                    <td className="p-3.5">{item.quantity} × {fmtCurrency(Number(item.unit_cost), currency)}</td>
                    <td className="p-3.5 font-medium">{fmtCurrency(Number(item.total_cost), currency)}</td>
                    <td className="p-3.5">
                      {statuses.length > 1 ? (
                        <select
                          aria-label={`Status for ${item.name}`}
                          className="rounded-lg border border-[#d8d2c7] bg-white px-2 py-1 text-xs disabled:opacity-60"
                          value={item.status}
                          disabled={busy || loading}
                          onChange={(e) => void updateStatus(item, e.target.value)}
                        >
                          {statuses.map((status) => <option key={status} value={status}>{label(status)}</option>)}
                        </select>
                      ) : <Badge tone={item.status === 'completed' ? 'success' : 'gold'}>{label(item.status)}</Badge>}
                    </td>
                    {isManager && (
                      <td className="p-3.5">
                        <div className="flex items-center gap-2">
                          <button type="button" className={btnSecondary} disabled={formDisabled} onClick={() => startEdit(item)} aria-label={`Edit ${item.name}`}>
                            <Pencil className="h-3.5 w-3.5" /> Edit
                          </button>
                          <button type="button" className={btnDanger} disabled={busy || loading} onClick={() => void deleteService(item)} aria-label={`Delete ${item.name}`}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}


              