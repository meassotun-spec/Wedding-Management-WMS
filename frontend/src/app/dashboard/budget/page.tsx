'use client';

import { useEffect, useState } from 'react';
import { Trash2, AlertTriangle } from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { apiFetch, fmtCurrency } from '@/lib/api';
import { Badge, EmptyWeddingState, PageHeader, StatCard, btnDanger, btnPrimary, inputCls } from '@/components/ui';

const BLANK_FORM = {
  category: 'Venue',
  title: '',
  amount: '',
  paidAmount: '0',
  dueDate: '',
  status: 'planned',
};

function hasBudgetPermission(role: string, accessRole?: string): boolean {
  return role === 'admin' ||
    ((role === 'couple' || role === 'agency') && accessRole === 'owner');
}

function ErrorNotice({ message }: { message: string }) {
  return (
    <div role="alert" className="mb-5 flex items-center gap-2 rounded-2xl border border-[#f0c7c2] bg-[#fdf1ef] p-4 text-sm text-[#8e2920]">
      <AlertTriangle className="h-5 w-5 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

function AccessDenied() {
  return (
    <div className="rounded-2xl border border-[#f0c7c2] bg-[#fdf1ef] p-8 text-center text-[#8e2920]" role="alert">
      <AlertTriangle className="mx-auto mb-3 h-7 w-7" />
      <h2 className="mb-2 text-xl font-semibold">Access Denied</h2>
      <p>You do not have permission to access budget and expenses.</p>
      <p className="mt-1 text-sm">Only the wedding owner or admin can access this page.</p>
    </div>
  );
}

export default function BudgetPage() {
  const { user, weddings, activeWeddingId } = useAuth();
  const selectedWedding = weddings.find((w) => String(w.id) === String(activeWeddingId));

  if (!user) {
    return <div role="status" className="p-6 text-[#667067]">Loading account...</div>;
  }

  const roleCanManage =
    user.role === 'admin' || user.role === 'couple' || user.role === 'agency';

  if (!activeWeddingId && roleCanManage) return <EmptyWeddingState />;

  const canManageBudget = Boolean(activeWeddingId) &&
    hasBudgetPermission(user.role, selectedWedding?.access_role);

  return (
    <div>
      <PageHeader
        eyebrow="Scope #7"
        title="Budget & Expense Management"
        description="Monitor planned budget, actual expenses, paid deposits, and over-budget alerts."
      />

      {canManageBudget ? (
        <BudgetWorkspace
          key={`${user.id}:${user.role}:${activeWeddingId}`}
          weddingId={String(activeWeddingId)}
        />
         ) : (
        <AccessDenied />
      )}
    </div>
  );
}

// Only mounted for an authorized role and wedding. Changing the account or
// wedding remounts this component, preventing the previous data from flashing.
function BudgetWorkspace({ weddingId }: { weddingId: string }) {
  const [data, setData] = useState<any>(null);
  const [form, setForm] = useState({ ...BLANK_FORM });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);

   useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setLoadError('');
      setData(null);
      try {
        const result = await apiFetch(`/weddings/${weddingId}/expenses`);
        if (!result) throw new Error('No budget data was returned.');
        if (!cancelled) setData(result);
      } catch (error) {
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : 'Unable to load budget and expenses.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [weddingId, revision]);

  if (loading) {
    return (
      <div role="status" className="rounded-2xl border border-[#e5dfd5] bg-white p-6 text-center text-[#667067]">
        Loading budget and expenses...
      </div>
    );
  }

  if (loadError || !data) {
    return (
      <div>
        <ErrorNotice message={loadError || 'Unable to load budget and expenses.'} />
        <button type="button" className={btnPrimary} onClick={() => setRevision((n) => n + 1)}>Try Again</button>
      </div>
    );
  }

  const cur = data.currency || 'USD';

  return (
    <div>
      {actionError && <ErrorNotice message={actionError} />}

      <div className="mb-5 grid gap-4 sm:grid-cols-4">
        <StatCard label="Planned Budget" value={fmtCurrency(data.budget, cur)} tone="sage" />
        <StatCard label="Total Expenses" value={fmtCurrency(data.totalExpenses, cur)} tone={data.overBudget ? 'alert' : 'default'} />
        <StatCard label="Total Paid" value={fmtCurrency(data.totalPaid, cur)} />
        <StatCard label="Balance Remaining" value={fmtCurrency(data.remainingBalance, cur)} />
      </div>

       {data.overBudget && (
        <div className="mb-5 flex items-center gap-2 rounded-2xl border border-[#f0c7c2] bg-[#fdf1ef] p-4 text-sm text-[#8e2920]">
          <AlertTriangle className="h-5 w-5" />
          Warning: Expenses exceed your planned budget by {fmtCurrency(Math.abs(data.budgetVariance), cur)}.
        </div>
      )}

      <form
        className="rounded-2xl border border-[#e5dfd5] bg-white p-5"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          setActionError('');
          setBusy(true);
          try {
            await apiFetch(`/weddings/${weddingId}/expenses`, {
              method: 'POST',
              body: JSON.stringify({
                category: form.category,
                title: form.title,
                amount: Number(form.amount) || 0,
                paidAmount: Number(form.paidAmount) || 0,
                dueDate: form.dueDate || undefined,
                status: form.status,
              }),
            });
            setForm({ ...BLANK_FORM });
            setRevision((n) => n + 1);
          } catch (error) {
                setActionError(error instanceof Error ? error.message : 'Unable to add expense.');
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="grid gap-3 sm:grid-cols-6">
          <input className={inputCls} aria-label="Expense category" placeholder="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
          <input className={inputCls} aria-label="Expense title" required placeholder="Expense title *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <input className={inputCls} aria-label="Expense amount" type="number" min="0" step="0.01" required placeholder="Amount *" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          <input className={inputCls} aria-label="Paid amount" type="number" min="0" step="0.01" placeholder="Paid" value={form.paidAmount} onChange={(e) => setForm({ ...form, paidAmount: e.target.value })} />
          <input className={inputCls} aria-label="Due date" type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
          <button disabled={busy} type="submit" className={btnPrimary}>{busy ? 'Please wait...' : 'Add Expense'}</button>
        </div>
      </form>

      <div className="mt-5 overflow-x-auto rounded-2xl border border-[#e5dfd5] bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#ece6dc] bg-[#f7f4ef] text-xs uppercase text-[#5d685f]">
            <tr>
              <th className="p-3.5">Title</th>
              <th className="p-3.5">Category</th>
              <th className="p-3.5">Amount</th>
              <th className="p-3.5">Paid</th>
                <th className="p-3.5">Due Date</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f0ebe2]">
            {!data.items?.length && <tr><td colSpan={7} className="p-6 text-center text-[#667067]">No expenses recorded.</td></tr>}
            {data.items?.map((item: any) => (
              <tr key={item.id}>
                <td className="p-3.5 font-medium text-[#22382c]">{item.title}</td>
                <td className="p-3.5"><Badge>{item.category}</Badge></td>
                <td className="p-3.5">{fmtCurrency(item.amount, cur)}</td>
                <td className="p-3.5">{fmtCurrency(item.paid_amount, cur)}</td>
                <td className="p-3.5">{item.due_date || '—'}</td>
                <td className="p-3.5">
                  <Badge tone={item.status === 'paid' ? 'success' : item.status === 'overdue' ? 'danger' : 'warning'}>
                    {item.status}
                  </Badge>
                </td>
                <td className="p-3.5">
                  <button
                    type="button"
                    aria-label={`Delete expense ${item.title}`}
                    disabled={busy}
                    className={btnDanger}
                    onClick={async () => {
                      if (busy || !window.confirm('Delete this expense?')) return;
                      setActionError('');
                            setBusy(true);
                      try {
                        await apiFetch(`/weddings/${weddingId}/expenses/${item.id}`, { method: 'DELETE' });
                        setRevision((n) => n + 1);
                      } catch (error) {
                        setActionError(error instanceof Error ? error.message : 'Unable to delete expense.');
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
