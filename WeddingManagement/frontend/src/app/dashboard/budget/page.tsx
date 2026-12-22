'use client';

import { useCallback, useEffect, useState } from 'react';
import { Trash2, AlertTriangle } from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { apiFetch, fmtCurrency } from '@/lib/api';
import { Badge, EmptyWeddingState, PageHeader, StatCard, btnDanger, btnPrimary, inputCls } from '@/components/ui';

export default function BudgetPage() {
  const { activeWeddingId } = useAuth();
  const [data, setData] = useState<any>(null);
  const [form, setForm] = useState({ category: 'Venue', title: '', amount: '', paidAmount: '0', dueDate: '', status: 'planned' });

  const load = useCallback(async () => {
    if (!activeWeddingId) return;
    setData(await apiFetch(`/weddings/${activeWeddingId}/expenses`));
  }, [activeWeddingId]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  if (!activeWeddingId) return <EmptyWeddingState />;

  const cur = data?.currency || 'USD';

  return (
    <div>
      <PageHeader
        eyebrow="Scope #7"
        title="Budget & Expense Management"
        description="Monitor planned budget, actual expenses, paid deposits, and over-budget alerts."
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-4">
        <StatCard label="Planned Budget" value={fmtCurrency(data?.budget, cur)} tone="sage" />
        <StatCard label="Total Expenses" value={fmtCurrency(data?.totalExpenses, cur)} tone={data?.overBudget ? 'alert' : 'default'} />
        <StatCard label="Total Paid" value={fmtCurrency(data?.totalPaid, cur)} />
        <StatCard label="Balance Remaining" value={fmtCurrency(data?.remainingBalance, cur)} />
      </div>

      {data?.overBudget && (
        <div className="mb-5 flex items-center gap-2 rounded-2xl border border-[#f0c7c2] bg-[#fdf1ef] p-4 text-sm text-[#8e2920]">
          <AlertTriangle className="h-5 w-5" />
          Warning: Expenses exceed your planned budget by {fmtCurrency(Math.abs(data.budgetVariance), cur)}.
        </div>
      )}

      <form
        className="rounded-2xl border border-[#e5dfd5] bg-white p-5"
        onSubmit={async (e) => {
          e.preventDefault();
          await apiFetch(`/weddings/${activeWeddingId}/expenses`, {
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
          setForm({ category: 'Venue', title: '', amount: '', paidAmount: '0', dueDate: '', status: 'planned' });
          load();
        }}
      >
        <div className="grid gap-3 sm:grid-cols-6">
          <input className={inputCls} placeholder="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
          <input className={inputCls} required placeholder="Expense title *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <input className={inputCls} type="number" min="0" step="0.01" required placeholder="Amount *" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          <input className={inputCls} type="number" min="0" step="0.01" placeholder="Paid" value={form.paidAmount} onChange={(e) => setForm({ ...form, paidAmount: e.target.value })} />
          <input className={inputCls} type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
          <button type="submit" className={btnPrimary}>Add Expense</button>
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
            {!data?.items?.length && <tr><td colSpan={7} className="p-6 text-center text-[#667067]">No expenses recorded.</td></tr>}
            {data?.items?.map((item: any) => (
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
                    className={btnDanger}
                    onClick={async () => {
                      await apiFetch(`/weddings/${activeWeddingId}/expenses/${item.id}`, { method: 'DELETE' });
                      load();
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
