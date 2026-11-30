import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  Play,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { AutomationRun, AutomationWorkflow, WorkflowStatus } from '../types';
import { api, formatDateShort } from '../lib/api';

interface AutomationPageProps {
  onNotify: (msg: string, isError?: boolean) => void;
  onRefreshNotifications: () => void;
}

const STATUS_META: Record<
  WorkflowStatus,
  { label: string; colorClass: string; Icon: typeof Clock }
> = {
  not_started: { label: 'Not started', colorClass: 'text-slate-400', Icon: Clock },
  in_progress: { label: 'In progress', colorClass: 'text-blue-400', Icon: Loader2 },
  waiting_for_approval: {
    label: 'Waiting for approval',
    colorClass: 'text-amber-400',
    Icon: ShieldCheck,
  },
  completed: { label: 'Completed', colorClass: 'text-emerald-400', Icon: CheckCircle2 },
  failed: { label: 'Failed', colorClass: 'text-red-400', Icon: XCircle },
};

export function AutomationPage({ onNotify, onRefreshNotifications }: AutomationPageProps) {
  const [workflows, setWorkflows] = useState<AutomationWorkflow[]>([]);
  const [runs, setRuns] = useState<AutomationRun[]>([]);
  const [runningKey, setRunningKey] = useState<string | null>(null);

  const loadAutomation = () => {
    api
      .getAutomation()
      .then((res) => {
        setWorkflows(res.workflows);
        setRuns(res.runs);
      })
      .catch((err) => onNotify(err.message, true));
  };

  useEffect(() => {
    loadAutomation();
  }, []);

  const handleRun = async (key: string) => {
    setRunningKey(key);
    setWorkflows((prev) =>
      prev.map((w) => (w.key === key ? { ...w, status: 'in_progress', lastError: null } : w))
    );
    try {
      const res = await api.runAutomationWorkflow(key);
      setWorkflows(res.workflows);
      setRuns(res.runs);
      onRefreshNotifications();
      onNotify(res.latestRun.summary);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Workflow failed.';
      onNotify(msg, true);
      loadAutomation();
    } finally {
      setRunningKey(null);
    }
  };

  const handleApprove = async (key: string) => {
    try {
      const res = await api.approveAutomationWorkflow(key);
      setWorkflows(res.workflows);
      setRuns(res.runs);
      onNotify('Workflow approved and marked completed.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Approval failed.', true);
    }
  };

  const handleReject = async (key: string) => {
    try {
      const res = await api.rejectAutomationWorkflow(key);
      setWorkflows(res.workflows);
      setRuns(res.runs);
      onNotify('Workflow output rejected and reset.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Reject failed.', true);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-white tracking-tight">Automation Center</h1>
        <p className="text-sm text-slate-400 mt-1">
          Execute and monitor HM Drama growth pipelines. Publishing, staging, and public actions
          always pause for your explicit approval.
        </p>
      </div>

      <div className="bg-[#11131C] border border-white/[0.08] rounded-xl divide-y divide-white/[0.06]">
        {workflows.map((wf, index) => {
          const meta = STATUS_META[wf.status] ?? STATUS_META.not_started;
          const isRunning = runningKey === wf.key || wf.status === 'in_progress';
          const Icon = meta.Icon;

          return (
            <div
              key={wf.key}
              className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1 max-w-2xl">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs font-mono text-slate-500">
                    {String(index + 1).padStart(2, '0')}.
                  </span>
                  <h2 className="text-sm font-semibold text-white">{wf.name}</h2>
                  <span className={`inline-flex items-center gap-1.5 text-xs ${meta.colorClass}`}>
                    <Icon className={`w-3.5 h-3.5 ${isRunning ? 'animate-spin' : ''}`} />
                    {meta.label}
                  </span>
                  {wf.requiresApproval && (
                    <span className="text-[11px] text-slate-400">· Approval Gate Enabled</span>
                  )}
                </div>

                <p className="text-xs text-slate-400">{wf.description}</p>

                {wf.lastOutputSummary && (
                  <p className="text-xs text-slate-300 pt-1">
                    Last Result: {wf.lastOutputSummary}
                  </p>
                )}

                {wf.lastError && (
                  <p className="text-xs text-red-400 flex items-center gap-1.5 pt-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    {wf.lastError}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {wf.status === 'waiting_for_approval' && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleApprove(wf.key)}
                      className="px-3 py-1.5 text-xs font-medium text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 rounded-lg hover:bg-emerald-500/25 whitespace-nowrap"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReject(wf.key)}
                      className="px-3 py-1.5 text-xs font-medium text-red-300 bg-red-500/10 border border-red-500/20 rounded-lg hover:bg-red-500/20 whitespace-nowrap"
                    >
                      Reject
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => handleRun(wf.key)}
                  disabled={isRunning}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-500 transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  {isRunning ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Play className="w-3.5 h-3.5" />
                  )}
                  Run Workflow
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Recent Execution History */}
      <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-6">
        <h2 className="text-base font-semibold text-white mb-4">Recent Workflow Runs</h2>
        {runs.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 text-center">
            No workflow runs recorded yet. Click "Run Workflow" on any pipeline above.
          </p>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {runs.slice(0, 10).map((run) => {
              const meta = STATUS_META[run.status] ?? STATUS_META.not_started;
              return (
                <div
                  key={run.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-mono text-indigo-300">{run.workflowKey}</span>
                    <span className="text-slate-500"> · </span>
                    <span className={meta.colorClass}>{meta.label}</span>
                    <p className="text-slate-300 mt-0.5">{run.summary}</p>
                  </div>
                  <span className="font-mono text-slate-500 shrink-0">
                    {formatDateShort(run.createdAt)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
