'use client';

import { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useAction, useApi } from '@/components/use-api';
import { apiFetch, humanize } from '@/lib/api';
import { MODULES, type Level, type ModuleKey } from '@/lib/permissions';
import { Card, LoadingState, Notice, btnSecondary, useConfirm } from '@/components/ui';

const ROLES = ['couple', 'agency', 'vendor', 'guest'] as const;
type Role = (typeof ROLES)[number];
type Row = { module: ModuleKey; roles: Record<Role, { level: Level; allowed: Level[] }> };

const LEVEL_LABELS: Record<Level, string> = { none: 'No access', view: 'View only', manage: 'Can edit' };

export function PermissionsTab() {
  const { data, error: loadError, loading, reload } = useApi<Row[]>('/permissions');
  const [rows, setRows] = useState<Row[]>([]);
  const { busy, error, message, run } = useAction();
  const confirm = useConfirm();

  useEffect(() => { if (data) setRows(data); }, [data]);

  const change = (role: Role, module: ModuleKey, level: Level) => run(async () => {
    setRows(await apiFetch<Row[]>('/permissions', { method: 'PUT', body: JSON.stringify({ role, module, level }) }));
    return `${humanize(role)} accounts, ${MODULES[module]}: ${LEVEL_LABELS[level].toLowerCase()}.`;
  });

  const reset = async () => {
    if (!(await confirm({
      title: 'Reset all role permissions?',
      body: 'Every role goes back to its original access.',
      confirmLabel: 'Reset permissions',
    }))) return;
    await run(async () => {
      setRows(await apiFetch<Row[]>('/permissions', { method: 'DELETE' }));
      return 'Permissions are back to the defaults.';
    });
  };

  if (loading) return <LoadingState label="Loading permissions..." />;

  return (
    <>
      {loadError && <Notice tone="danger">Could not load permissions: {loadError} <button type="button" className="underline" onClick={reload}>Retry</button></Notice>}
      {error && <Notice tone="danger">{error}</Notice>}
      {message && <Notice tone="success">{message}</Notice>}
      {rows.length > 0 && (
        <Card
          flush
          title="What each role can do"
          description="Changes save at once. Everyone still only sees weddings they own or were added to, and admins always have full access. Plain text marks access that is fixed for that role."
          actions={<button type="button" className={btnSecondary} disabled={busy} onClick={() => void reset()}><RotateCcw className="h-4 w-4" /> Reset to defaults</button>}
        >
          <table className="data-table">
            <thead><tr><th>Area</th>{ROLES.map((role) => <th key={role}>{humanize(role)}</th>)}</tr></thead>
            <tbody>
              {rows.map(({ module, roles }) => (
                <tr key={module}>
                  <td className="font-medium">{MODULES[module] ?? module}</td>
                  {ROLES.map((role) => {
                    const { level, allowed } = roles[role];
                    return (
                      <td key={role} data-label={humanize(role)}>
                        <span>
                          {allowed.length < 2 ? <span className="text-sm text-muted">{LEVEL_LABELS[level]}</span> : (
                            <select
                              aria-label={`${MODULES[module]} access for ${role}`}
                              className="select-sm"
                              disabled={busy}
                              value={level}
                              onChange={(e) => void change(role, module, e.target.value as Level)}
                            >
                              {allowed.map((option) => <option key={option} value={option}>{LEVEL_LABELS[option]}</option>)}
                            </select>
                          )}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
