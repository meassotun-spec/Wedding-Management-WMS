'use client';

import { useEffect, useState } from 'react';
import { PiggyBank, Plus, Receipt, Trash2, Wallet, WalletCards } from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { apiFetch, errorMessage, fmtCurrency, humanize } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import {
  AccessDenied, Badge, Card, Drawer, EmptyState, EmptyWeddingState, Field, LoadingState, Meter, Notice, PageHeader, StatCard,
  btnDanger, btnPrimary, btnSecondary, inputCls, useConfirm,
} from '@/components/ui';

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

export default function BudgetPage() {
  const { t } = useI18n();
  const { user, weddings, activeWeddingId } = useAuth();
  const selectedWedding = weddings.find((w) => String(w.id) === String(activeWeddingId));

  if (!user) {
    return <LoadingState label={t('Loading account...')} />;
  }

  const roleCanManage =
    user.role === 'admin' || user.role === 'couple' || user.role === 'agency';

  if (!activeWeddingId && roleCanManage) return <EmptyWeddingState />;

  const canManageBudget = Boolean(activeWeddingId) &&
    hasBudgetPermission(user.role, selectedWedding?.access_role);

  if (!canManageBudget) {
    return (
      <div>
        <PageHeader eyebrow="Scope #7" title={t('Budget & Expenses')} />
        <AccessDenied>{t('Only the wedding owner or admin can see the budget and expenses.')}</AccessDenied>
      </div>
    );
  }

  return <BudgetWorkspace key={`${user.id}:${user.role}:${activeWeddingId}`} weddingId={String(activeWeddingId)} />;
}

// Only mounted for an authorized role and wedding. Changing the account or
// wedding remounts this component, preventing the previous data from flashing.
function BudgetWorkspace({ weddingId }: { weddingId: string }) {
  const { t, date } = useI18n();
  const canEdit = useAuth().can('budget', 'manage');
  const [data, setData] = useState<any>(null);
  const [form, setForm] = useState({ ...BLANK_FORM });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const confirm = useConfirm();

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setLoadError('');
      setData(null);
      try {
        const result = await apiFetch(`/weddings/${weddingId}/expenses`);
        if (!result) throw new Error(t('No budget data was returned.'));
        if (!cancelled) setData(result);
      } catch (error) {
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : t('Unable to load budget and expenses.'));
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

  const reload = () => setRevision((n) => n + 1);

  const addExpense = async (e: React.FormEvent) => {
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
      setFormOpen(false);
      reload();
    } catch (error) {
      setActionError(errorMessage(error, t('Unable to add expense.')));
    } finally {
      setBusy(false);
    }
  };

  const removeExpense = async (item: any) => {
    if (busy) return;
    if (!(await confirm({ title: t('Delete {name}?', { name: item.title }), body: t('It will be removed from your totals. This cannot be undone.'), confirmLabel: t('Delete expense') }))) return;
    setActionError('');
    setBusy(true);
    try {
      await apiFetch(`/weddings/${weddingId}/expenses/${item.id}`, { method: 'DELETE' });
      reload();
    } catch (error) {
      setActionError(errorMessage(error, t('Unable to delete expense.')));
    } finally {
      setBusy(false);
    }
  };

  const closeForm = () => { setFormOpen(false); setActionError(''); };
  const addButton = canEdit && (
    <button type="button" className={btnPrimary} onClick={() => { setActionError(''); setFormOpen(true); }}>
      <Plus className="h-4 w-4" /> {t('Add expense')}
    </button>
  );
  const header = (
    <PageHeader
      eyebrow="Scope #7"
      title={t('Budget & Expenses')}
      description={t('What you planned, what it costs, and what is still to pay.')}
      actions={data && addButton}
    />
  );

  if (loading) return <div>{header}<LoadingState label={t('Loading budget and expenses...')} /></div>;

  if (loadError || !data) {
    return (
      <div>
        {header}
        <Notice tone="danger">
          {t(loadError) || t('Unable to load budget and expenses.')} <button type="button" className="underline" onClick={reload}>{t('Try again')}</button>
        </Notice>
      </div>
    );
  }

  const cur = data.currency || 'USD';
  const planned = Number(data.budget) || 0;
  const used = planned > 0 ? Math.round((Number(data.totalExpenses) / planned) * 100) : 0;

  return (
    <div>
      {header}
      {actionError && !formOpen && <Notice tone="danger">{t(actionError)}</Notice>}
      {data.overBudget && (<Notice tone="danger">{t('Expenses are {amount} over your planned budget.', { amount: fmtCurrency(Math.abs(data.budgetVariance), cur) })}</Notice>)}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Wallet} label={t('Planned budget')} value={fmtCurrency(data.budget, cur)} />
        <StatCard icon={Receipt} label={t('Total expenses')} value={fmtCurrency(data.totalExpenses, cur)} tone={data.overBudget ? 'alert' : 'default'} />
        <StatCard icon={WalletCards} label={t('Paid so far')} value={fmtCurrency(data.totalPaid, cur)} />
        <StatCard icon={PiggyBank} label={t('Balance remaining')} value={fmtCurrency(data.remainingBalance, cur)} />
      </div>

      {planned > 0 && (<Card className="mt-6">
          <div className="mb-3 flex items-baseline justify-between text-sm">
            <span className="font-medium">{t('Budget used')}</span>
            <span className="font-semibold tabular-nums">{used}%</span>
          </div>
          <Meter value={used} label={t('Budget used')} danger={data.overBudget} />
        </Card>)}

      <Card flush title={t('Expenses')} className="mt-6">
        {!data.items?.length ? (<EmptyState icon={Receipt} title={t('No expenses yet')} action={addButton}>{t('Record deposits and bills to see how much of the budget is left.')}</EmptyState>) : (<table className="data-table">
            <thead><tr><th>{t('Expense')}</th><th className="num">{t('Amount')}</th><th className="num">{t('Paid')}</th><th>{t('Due')}</th><th>{t('Status')}</th><th><span className="sr-only">{t('Actions')}</span></th></tr></thead>
            <tbody>
              {data.items.map((item: any) => (
                <tr key={item.id} id={`expense-${item.id}`}>
                  <td>
                    <p className="font-medium">{item.title}</p>
                    <p className="text-[13px] text-muted">{t(humanize(item.category))}</p>
                  </td>
                  <td data-label={t('Amount')} className="num font-medium">{fmtCurrency(item.amount, cur)}</td>
                  <td data-label={t('Paid')} className="num">{fmtCurrency(item.paid_amount, cur)}</td>
                  <td data-label={t('Due')} className="sm:whitespace-nowrap">{date(item.due_date)}</td>
                  <td data-label={t('Status')}><span><Badge tone={item.status === 'paid' ? 'success' : item.status === 'overdue' ? 'danger' : 'warning'}>{t(humanize(item.status))}</Badge></span></td>
                  <td>
                    {canEdit && (<div className="flex sm:justify-end">
                        <button type="button" aria-label={t('Delete expense {name}', { name: item.title })} title={t('Delete')} disabled={busy} className={btnDanger} onClick={() => void removeExpense(item)}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>)}
      </Card>

      <Drawer open={formOpen} onClose={closeForm} title={t('Add expense')} error={actionError}>
        <form onSubmit={addExpense} className="grid gap-4 sm:grid-cols-2">
          <Field label={t('Title *')} className="sm:col-span-2">
            <input className={inputCls} required placeholder={t('Ballroom deposit')} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </Field>
          <Field label={t('Category')}>
            <input className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
          </Field>
          <Field label={t('Due date')}>
            <input className={inputCls} type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
          </Field>
          <Field label={t('Amount ({cur}) *', { cur })}>
            <input className={inputCls} type="number" min="0" step="0.01" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          </Field>
          <Field label={t('Already paid ({cur})', { cur })}>
            <input className={inputCls} type="number" min="0" step="0.01" value={form.paidAmount} onChange={(e) => setForm({ ...form, paidAmount: e.target.value })} />
          </Field>
          <div className="mt-2 flex gap-2 sm:col-span-2">
            <button disabled={busy} type="submit" className={btnPrimary}>{busy ? t('Saving...') : t('Add expense')}</button>
            <button type="button" className={btnSecondary} onClick={closeForm}>{t('Cancel')}</button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
