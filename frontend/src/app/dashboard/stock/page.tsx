'use client';

import { useState } from 'react';
import { ArrowUpDown, Package, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { useAction, useApi } from '@/components/use-api';
import { apiFetch, humanize } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import {
  Badge, Card, Drawer, EmptyState, EmptyWeddingState, Field, LoadingState, Notice, PageHeader,
  btnDanger, btnPrimary, btnSecondary, inputCls, useConfirm,
} from '@/components/ui';

const BLANK_ITEM = { name: '', category: 'Drinks', unit: 'case', requiredQty: '20', availableQty: '0' };
const BLANK_MOVE = { itemId: '', movementType: 'in', quantity: '1', note: '' };
const ADDS_STOCK = ['in', 'returned'];

export default function StockPage() {
  const { t } = useI18n();
  const { activeWeddingId, can } = useAuth();
  const canEdit = can('stock', 'manage');
  const path = activeWeddingId ? `/weddings/${activeWeddingId}/stock` : null;
  const stock = useApi<any[]>(path);
  const ledger = useApi<any[]>(path && `${path}/movements`);
  const { busy, error, message, run, clear } = useAction();
  const confirm = useConfirm();
  const [form, setForm] = useState(BLANK_ITEM);
  const [move, setMove] = useState(BLANK_MOVE);
  const [panel, setPanel] = useState<'item' | 'move' | null>(null);

  if (!activeWeddingId) return <EmptyWeddingState />;

  const items = stock.data ?? [];
  const movements = ledger.data ?? [];
  const reload = () => { stock.reload(); ledger.reload(); };
  const openPanel = (next: 'item' | 'move') => { clear(); setPanel(next); };
  const closePanel = () => { clear(); setPanel(null); };

  const addItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await run(async () => {
      await apiFetch(path!, {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          requiredQty: Number(form.requiredQty) || 0,
          availableQty: Number(form.availableQty) || 0,
        }),
      });
      return t('{name} added.', { name: form.name });
    });
    if (!ok) return;
    setForm(BLANK_ITEM);
    setPanel(null);
    reload();
  };

  const recordMove = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await run(async () => {
      await apiFetch(`${path}/${move.itemId}/movements`, {
        method: 'POST',
        body: JSON.stringify({
          movementType: move.movementType,
          quantity: Number(move.quantity) || 1,
          note: move.note || undefined,
        }),
      });
      return t('Stock movement recorded.');
    });
    if (!ok) return;
    setMove(BLANK_MOVE);
    setPanel(null);
    reload();
  };

  const removeItem = async (item: any) => {
    if (!(await confirm({ title: t('Delete {name}?', { name: item.name }), body: t('The item is removed from your stock list. This cannot be undone.'), confirmLabel: t('Delete item') }))) return;
    if (await run(async () => {
      await apiFetch(`${path}/${item.id}`, { method: 'DELETE' });
      return t('{name} deleted.', { name: item.name });
    })) reload();
  };

  return (
    <div>
      <PageHeader
        eyebrow="Scope #5"
        title={t('Stock Preparation & Ledger')}
        description={t('What you need, what you have, and every movement in between.')}
        actions={canEdit && (
          <>
            <button type="button" className={btnSecondary} disabled={items.length === 0} onClick={() => openPanel('move')}>
              <ArrowUpDown className="h-4 w-4" /> {t('Record movement')}
            </button>
            <button type="button" className={btnPrimary} onClick={() => openPanel('item')}><Plus className="h-4 w-4" /> {t('Add item')}</button>
          </>
        )}
      />
      {error && !panel && <Notice tone="danger">{t(error)}</Notice>}
      {(stock.error || ledger.error) && (<Notice tone="danger">{t('Could not load stock:')} {stock.error || ledger.error} <button type="button" className="underline" onClick={reload}>{t('Retry')}</button></Notice>)}
      {message && <Notice tone="success">{t(message)}</Notice>}

      {stock.loading ? <LoadingState label={t('Loading stock...')} /> : (<div className="grid items-start gap-6 xl:grid-cols-12">
          <Card flush title={t('Items')} className="xl:col-span-8">
            {items.length === 0 ? (<EmptyState icon={Package} title={t('No stock items yet')} action={canEdit && (
                <button type="button" className={btnPrimary} onClick={() => openPanel('item')}><Plus className="h-4 w-4" /> {t('Add item')}</button>
              )}>{t('List the drinks, favours and supplies you need to have ready.')}</EmptyState>) : (<table className="data-table">
                <thead><tr><th>{t('Item')}</th><th className="num">{t('Required')}</th><th className="num">{t('In stock')}</th><th>{t('Status')}</th><th><span className="sr-only">{t('Actions')}</span></th></tr></thead>
                <tbody>
                  {items.map((i) => (
                    <tr key={i.id} id={`stock-${i.id}`}>
                      <td>
                        <p className="font-medium">{i.name}</p>
                        <p className="text-[13px] text-muted">{i.category} · {i.unit}</p>
                      </td>
                      <td data-label={t('Required')} className="num">{i.required_qty}</td>
                      <td data-label={t('In stock')} className="num font-medium">{i.available_qty}</td>
                      <td data-label={t('Status')}><span><Badge tone={i.status === 'ready' ? 'success' : i.status === 'shortage' ? 'danger' : 'warning'}>{t(humanize(i.status))}</Badge></span></td>
                      <td>
                        {canEdit && (<div className="flex sm:justify-end">
                            <button type="button" className={btnDanger} disabled={busy} onClick={() => void removeItem(i)} aria-label={t('Delete {name}', { name: i.name })} title={t('Delete')}>
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>)}
          </Card>

          <Card flush title={t('Recent movements')} className="xl:col-span-4">
            {movements.length === 0 ? (<p className="px-5 pb-5 text-sm text-muted">{ledger.loading ? t('Loading movements...') : t('No movements recorded yet.')}</p>) : (<ul className="max-h-[32rem] divide-y divide-line overflow-y-auto border-t border-line">
                {movements.map((m) => {
                  const adds = ADDS_STOCK.includes(m.movement_type);
                  return (
                    <li key={m.id} className="flex items-center justify-between gap-3 px-5 py-3.5 text-sm">
                      <div className="min-w-0">
                        <p className="font-medium">{m.item_name}</p>
                        <p className="text-[13px] text-muted [overflow-wrap:anywhere]">{t(humanize(m.movement_type))} · {m.note || m.actor_name || t('Logged')}</p>
                      </div>
                      <span className={`font-semibold tabular-nums ${adds ? 'text-success' : 'text-danger'}`}>{adds ? '+' : '−'}{m.quantity}</span>
                    </li>
                  );
                })}
              </ul>)}
          </Card>
        </div>)}

      <Drawer open={panel === 'item'} onClose={closePanel} title={t('Add stock item')} error={error}>
        <form onSubmit={addItem} className="grid gap-4 sm:grid-cols-2">
          <Field label={t('Item name *')} className="sm:col-span-2">
            <input className={inputCls} required placeholder={t('Sparkling water')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label={t('Category')}>
            <input className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
          </Field>
          <Field label={t('Unit')}>
            <input className={inputCls} placeholder={t('pcs, case')} value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} />
          </Field>
          <Field label={t('Required')}>
            <input className={inputCls} type="number" min="0" value={form.requiredQty} onChange={(e) => setForm({ ...form, requiredQty: e.target.value })} />
          </Field>
          <Field label={t('Available now')}>
            <input className={inputCls} type="number" min="0" value={form.availableQty} onChange={(e) => setForm({ ...form, availableQty: e.target.value })} />
          </Field>
          <div className="mt-2 flex gap-2 sm:col-span-2">
            <button type="submit" disabled={busy} className={btnPrimary}>{busy ? t('Saving...') : t('Add item')}</button>
            <button type="button" className={btnSecondary} onClick={closePanel}>{t('Cancel')}</button>
          </div>
        </form>
      </Drawer>

      <Drawer open={panel === 'move'} onClose={closePanel} title={t('Record stock movement')} error={error}>
        <form onSubmit={recordMove} className="grid gap-4 sm:grid-cols-2">
          <Field label={t('Stock item *')} className="sm:col-span-2">
            <select className={inputCls} required value={move.itemId} onChange={(e) => setMove({ ...move, itemId: e.target.value })}>
              <option value="">{t('Select an item')}</option>
              {items.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.available_qty} {i.unit})</option>)}
            </select>
          </Field>
          <Field label={t('Movement')}>
            <select className={inputCls} value={move.movementType} onChange={(e) => setMove({ ...move, movementType: e.target.value })}>
              <option value="in">{t('Stock in (+)')}</option>
              <option value="returned">{t('Returned (+)')}</option>
              <option value="out">{t('Stock out (−)')}</option>
              <option value="damaged">{t('Damaged (−)')}</option>
            </select>
          </Field>
          <Field label={t('Quantity')}>
            <input className={inputCls} type="number" min="1" value={move.quantity} onChange={(e) => setMove({ ...move, quantity: e.target.value })} />
          </Field>
          <Field label={t('Note')} className="sm:col-span-2">
            <input className={inputCls} value={move.note} onChange={(e) => setMove({ ...move, note: e.target.value })} />
          </Field>
          <div className="mt-2 flex gap-2 sm:col-span-2">
            <button type="submit" disabled={busy} className={btnPrimary}>{busy ? t('Saving...') : t('Record movement')}</button>
            <button type="button" className={btnSecondary} onClick={closePanel}>{t('Cancel')}</button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
