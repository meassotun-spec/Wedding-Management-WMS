'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { apiFetch, errorMessage, fmtCurrency, humanize as label } from '@/lib/api';
import {
  AccessDenied, Badge, Card, Drawer, EmptyState, EmptyWeddingState, Field, LoadingState, Notice, PageHeader,
  btnDanger, btnGhost, btnPrimary, btnSecondary, inputCls, useConfirm,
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
  if (!user) return <LoadingState label="Loading your account..." />;

  const wedding = weddings?.find((item) => String(item.id) === String(activeWeddingId));
  const mode = getMode(user.role, wedding?.access_role);

  if (!mode) {
    return (
      <div>
        <PageHeader eyebrow="Scope #2" title="Services & Decoration" description="Manage wedding services." />
        <AccessDenied>Only the wedding owner, admin or assigned vendors can access this page.</AccessDenied>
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
  const canEdit = useAuth().can('services', 'manage');
  const [items, setItems] = useState<Service[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [form, setForm] = useState<ServiceForm>(EMPTY_FORM);
  const [formOpen, setFormOpen] = useState(false);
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
  const confirm = useConfirm();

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
    setFormOpen(false);
  };

  const closeForm = () => {
    if (actionLock.current) return;
    setError('');
    // Keep a half-typed new service; an abandoned edit is discarded.
    if (editingId !== null) resetForm();
    else setFormOpen(false);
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
    setFormOpen(true);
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
    if (!(await confirm({ title: `Delete ${item.name}?`, body: 'This cannot be undone.', confirmLabel: 'Delete service' }))) return;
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
        actions={isManager && canEdit && !loadError && (
          <button type="button" className={btnPrimary} onClick={() => { setError(''); setMessage(''); setFormOpen(true); }}>
            <Plus className="h-4 w-4" /> Add service
          </button>
        )}
      />

      {error && !formOpen && <Notice tone="danger">{error}</Notice>}
      {message && <Notice tone="success">{message}</Notice>}
      {loadError && (
        <Notice tone="danger">
          Could not load services: {loadError}{' '}
          <button type="button" className="underline" disabled={busy} onClick={refresh}>Retry</button>
        </Notice>
      )}
      {!isManager && canEdit && (
        <Notice tone="info">
          You can move your assigned services to Booked or Completed where allowed. The wedding owner manages everything else.
        </Notice>
      )}

      {!loadError && (
        <Card flush>
          {loading ? (
            <p role="status" className="px-5 py-12 text-center text-sm text-muted">Loading services...</p>
          ) : items.length === 0 ? (
            <EmptyState
              icon={Sparkles}
              title={isManager ? 'No services yet' : 'No services assigned to you yet'}
              action={isManager && canEdit && <button type="button" className={btnPrimary} onClick={() => setFormOpen(true)}><Plus className="h-4 w-4" /> Add service</button>}
            >
              {isManager ? 'Add the venue, catering, decor and everyone else you are booking.' : 'The wedding owner assigns services to you.'}
            </EmptyState>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Service</th><th>Vendor</th><th className="num">Qty × unit</th><th className="num">Total</th><th>Status</th>
                  {isManager && canEdit && <th><span className="sr-only">Actions</span></th>}
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const statuses = allowedStatuses(mode, item.status);
                  return (
                    <tr key={item.id} id={`service-${item.id}`}>
                      <td>
                        <p className="font-medium">{item.name}</p>
                        <p className="text-[13px] text-muted">{label(item.category)}</p>
                        {item.notes && <p className="mt-1 max-w-xs whitespace-pre-wrap break-words text-[13px] text-muted">{item.notes}</p>}
                      </td>
                      <td data-label="Vendor">
                        <div className="min-w-0">
                          {item.vendor_name || '—'}
                          {item.vendor_phone && <p className="text-[13px] text-muted">{item.vendor_phone}</p>}
                          {isManager && (
                            <p className="text-[13px] text-muted">
                              {item.vendor_user_id == null ? 'No linked account' : vendorsLoading || vendorsError
                                ? 'Linked account'
                                : vendors.some((vendor) => String(vendor.id) === String(item.vendor_user_id)) ? 'Linked account' : 'Linked vendor unavailable'}
                            </p>
                          )}
                        </div>
                      </td>
                      <td data-label="Qty × unit" className="num">{item.quantity} × {fmtCurrency(Number(item.unit_cost), currency)}</td>
                      <td data-label="Total" className="num font-medium">{fmtCurrency(Number(item.total_cost), currency)}</td>
                      <td data-label="Status">
                        <span>
                          {canEdit && statuses.length > 1 ? (
                            <select
                              aria-label={`Status for ${item.name}`}
                              className="select-sm"
                              value={item.status}
                              disabled={busy || loading}
                              onChange={(e) => void updateStatus(item, e.target.value)}
                            >
                              {statuses.map((status) => <option key={status} value={status}>{label(status)}</option>)}
                            </select>
                          ) : <Badge tone={item.status === 'completed' ? 'success' : 'neutral'}>{label(item.status)}</Badge>}
                        </span>
                      </td>
                      {isManager && canEdit && (
                        <td>
                          <div className="flex gap-1 sm:justify-end">
                            <button type="button" className={btnGhost} disabled={busy || loading} onClick={() => startEdit(item)} aria-label={`Edit ${item.name}`} title="Edit">
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button type="button" className={btnDanger} disabled={busy || loading} onClick={() => void deleteService(item)} aria-label={`Delete ${item.name}`} title="Delete">
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Card>
      )}

      {isManager && (
        <Drawer open={formOpen} onClose={closeForm} title={editingId === null ? 'Add service' : 'Edit service'} error={error}>
          {vendorsError && (
            <Notice tone="danger">
              Could not load vendors: {vendorsError}{' '}
              <button type="button" className="underline" disabled={busy} onClick={refresh}>Retry</button>
            </Notice>
          )}
          <form onSubmit={saveService}>
            <fieldset disabled={formDisabled} className="grid min-w-0 gap-4 sm:grid-cols-2">
              <Field label="Service or decor name *" className="sm:col-span-2">
                <input className={inputCls} required maxLength={160} placeholder="Stage flowers" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </Field>
              <Field label="Category">
                <select className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  {CATEGORIES.map((category) => <option key={category} value={category}>{label(category)}</option>)}
                </select>
              </Field>
              <Field label="Status">
                <select className={inputCls} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  {STATUSES.map((status) => <option key={status} value={status}>{label(status)}</option>)}
                </select>
              </Field>
              <Field label="Quantity *">
                <input className={inputCls} type="number" min="1" max="4294967295" step="1" required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
              </Field>
              <Field label={`Unit cost (${currency || 'USD'}) *`}>
                <input className={inputCls} type="number" min="0" max="9999999999.99" step="0.01" required value={form.unitCost} onChange={(e) => setForm({ ...form, unitCost: e.target.value })} />
              </Field>
              <Field
                label="Vendor account"
                className="sm:col-span-2"
                hint={vendorsLoading ? 'Loading vendors...' : vendors.length === 0
                  ? 'To link an account, first add the vendor to the team on the Weddings page.'
                  : 'Linked vendors can see this service and update its status.'}
              >
                <select className={inputCls} value={form.vendorUserId} onChange={(e) => {
                  const vendorId = e.target.value;
                  const vendor = vendors.find((entry) => String(entry.id) === vendorId);
                  setForm((previous) => ({
                    ...previous,
                    vendorUserId: vendorId,
                    vendorName: vendor?.full_name ?? previous.vendorName,
                  }));
                }}>
                  <option value="">No linked account</option>
                  {form.vendorUserId && !selectedVendor && (
                    <option value={form.vendorUserId} disabled>Previously assigned vendor (unavailable)</option>
                  )}
                  {vendors.map((vendor) => (
                    <option key={vendor.id} value={String(vendor.id)}>{vendor.full_name} — {vendor.email}</option>
                  ))}
                </select>
              </Field>
              <Field label="Vendor name">
                <input className={inputCls} maxLength={150} readOnly={Boolean(selectedVendor)} value={selectedVendor?.full_name ?? form.vendorName} onChange={(e) => setForm({ ...form, vendorName: e.target.value })} />
              </Field>
              <Field label="Vendor phone">
                <input className={inputCls} maxLength={40} type="tel" value={form.vendorPhone} onChange={(e) => setForm({ ...form, vendorPhone: e.target.value })} />
              </Field>
              <Field label="Notes" className="sm:col-span-2">
                <textarea rows={3} className={inputCls} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </Field>
              <div className="mt-2 flex gap-2 sm:col-span-2">
                <button type="submit" className={btnPrimary} disabled={formDisabled}>
                  {busy ? 'Saving...' : editingId === null ? 'Add service' : 'Save changes'}
                </button>
                <button type="button" className={btnSecondary} onClick={closeForm}>Cancel</button>
              </div>
            </fieldset>
          </form>
        </Drawer>
      )}
    </div>
  );
}
