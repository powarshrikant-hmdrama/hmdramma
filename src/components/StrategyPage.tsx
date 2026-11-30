import { useEffect, useState } from 'react';
import { Check, Edit3, Loader2, Sparkles, Trash2, X } from 'lucide-react';
import type { ContentPlanItem } from '../types';
import { api } from '../lib/api';

interface StrategyPageProps {
  onNotify: (msg: string, isError?: boolean) => void;
  onSendToStoryStudio: (premise: string) => void;
}

export function StrategyPage({ onNotify, onSendToStoryStudio }: StrategyPageProps) {
  const [plans, setPlans] = useState<ContentPlanItem[]>([]);
  const [weekLabel, setWeekLabel] = useState('This Week Slate');
  const [generating, setGenerating] = useState(false);
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'pending' | 'approved' | 'completed' | 'rejected'
  >('all');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTopic, setEditTopic] = useState('');
  const [editHook, setEditHook] = useState('');
  const [editDay, setEditDay] = useState('');

  useEffect(() => {
    api
      .getStrategyPlans()
      .then((res) => setPlans(res.plans))
      .catch((err) => onNotify(err.message, true));
  }, [onNotify]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    try {
      const res = await api.generateStrategy(weekLabel.trim() || 'Upcoming Week');
      setPlans((prev) => [...res.plans, ...prev]);
      onNotify(`Generated ${res.plans.length} weekly drama strategy items.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Strategy generation failed.', true);
    } finally {
      setGenerating(false);
    }
  };

  const updateStatus = async (id: number, status: ContentPlanItem['status']) => {
    try {
      const { plan } = await api.updateStrategyPlan(id, { status });
      setPlans((prev) => prev.map((p) => (p.id === plan.id ? plan : p)));
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Update failed.', true);
    }
  };

  const saveEdit = async (id: number) => {
    try {
      const { plan } = await api.updateStrategyPlan(id, {
        topic: editTopic,
        hookSuggestion: editHook,
        recommendedDay: editDay,
      });
      setPlans((prev) => prev.map((p) => (p.id === plan.id ? plan : p)));
      setEditingId(null);
      onNotify('Updated content plan item.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Save failed.', true);
    }
  };

  const filtered = plans.filter((p) => statusFilter === 'all' || p.status === statusFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-white tracking-tight">
            AI Content Strategy & Weekly Planner
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Review AI-recommended drama topics, hooks, and retention experiments. Approve, edit, or
            reject every recommendation.
          </p>
        </div>

        <form onSubmit={handleGenerate} className="flex items-center gap-2 shrink-0">
          <input
            type="text"
            value={weekLabel}
            onChange={(e) => setWeekLabel(e.target.value)}
            placeholder="Week label..."
            className="bg-[#11131C] border border-white/10 rounded-lg px-3 py-2 text-xs text-white w-40"
          />
          <button
            type="submit"
            disabled={generating}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-500 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            {generating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            Generate Weekly Plan
          </button>
        </form>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#11131C] border border-white/[0.08] rounded-lg w-fit">
        {(['all', 'pending', 'approved', 'completed', 'rejected'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setStatusFilter(tab)}
            className={`px-3 py-1.5 text-xs font-medium capitalize rounded-md transition-colors ${
              statusFilter === tab ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-12 text-center text-xs text-slate-400">
          No content strategy items match this filter. Click "Generate Weekly Plan" to get started.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="bg-[#11131C] border border-white/[0.08] rounded-xl p-5 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-400">
                    {item.weekLabel} · {item.recommendedDay} · {item.language} · {item.category} ·{' '}
                    {item.format} ·{' '}
                    <span
                      className={`capitalize font-medium ${
                        item.status === 'approved'
                          ? 'text-emerald-400'
                          : item.status === 'completed'
                          ? 'text-blue-400'
                          : item.status === 'rejected'
                          ? 'text-red-400'
                          : 'text-amber-400'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>

                  {editingId === item.id ? (
                    <div className="mt-2 space-y-2">
                      <input
                        type="text"
                        value={editTopic}
                        onChange={(e) => setEditTopic(e.target.value)}
                        className="w-full bg-[#171925] border border-white/15 rounded px-3 py-1.5 text-sm text-white"
                      />
                      <input
                        type="text"
                        value={editHook}
                        onChange={(e) => setEditHook(e.target.value)}
                        className="w-full bg-[#171925] border border-white/15 rounded px-3 py-1.5 text-xs text-white"
                      />
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editDay}
                          onChange={(e) => setEditDay(e.target.value)}
                          className="bg-[#171925] border border-white/15 rounded px-3 py-1 text-xs text-white w-36"
                        />
                        <button
                          type="button"
                          onClick={() => saveEdit(item.id)}
                          className="px-3 py-1 text-xs bg-indigo-600 text-white rounded"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-3 py-1 text-xs bg-[#171925] text-slate-300 rounded"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <h3 className="text-base font-semibold text-white mt-1">{item.topic}</h3>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateStatus(item.id, 'approved')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 rounded-lg hover:bg-emerald-500/20"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(item.id);
                      setEditTopic(item.topic);
                      setEditHook(item.hookSuggestion);
                      setEditDay(item.recommendedDay);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-slate-300 bg-[#171925] border border-white/10 rounded-lg hover:text-white"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => updateStatus(item.id, 'rejected')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-red-300 bg-red-500/10 border border-red-500/20 rounded-lg hover:bg-red-500/20"
                  >
                    <X className="w-3.5 h-3.5" />
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => updateStatus(item.id, 'completed')}
                    className="px-2.5 py-1.5 text-xs text-blue-300 bg-blue-500/10 border border-blue-500/20 rounded-lg hover:bg-blue-500/20"
                  >
                    Mark Done
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendToStoryStudio(item.topic)}
                    className="px-2.5 py-1.5 text-xs text-white bg-indigo-600 rounded-lg hover:bg-indigo-500"
                  >
                    Write Script
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await api.deleteStrategyPlan(item.id);
                      setPlans((prev) => prev.filter((p) => p.id !== item.id));
                    }}
                    className="p-1.5 text-slate-500 hover:text-red-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs pt-2 border-t border-white/[0.06]">
                <div>
                  <span className="text-slate-400 font-medium">Hook: </span>
                  <span className="text-slate-200">{item.hookSuggestion}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">Retention Tip: </span>
                  <span className="text-slate-200">{item.retentionTip}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">Rationale: </span>
                  <span className="text-slate-300">{item.rationale}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
