import { useState } from 'react';
import { BarChart3, Link2, Loader2, Sparkles } from 'lucide-react';
import type { ChannelOverviewResponse } from '../types';
import { api, formatExactNumber } from '../lib/api';
import { DailyMetricChart } from './Charts';

interface AnalyticsPageProps {
  overview: ChannelOverviewResponse | null;
  onConnectYouTube: () => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

const CATEGORY_KEYWORDS: Array<{ category: string; keywords: string[] }> = [
  { category: 'Saas-Bahu Drama', keywords: ['saas', 'bahu', 'sasu', 'suna'] },
  { category: 'Family Drama', keywords: ['family', 'parivar', 'ghar', 'kutumb', 'maa', 'papa'] },
  { category: 'Emotional Story', keywords: ['emotional', 'rula', 'aansu', 'bhavuk', 'sacrifice'] },
  { category: 'Revenge Story', keywords: ['revenge', 'badla', 'karara', 'sabak'] },
  { category: 'Love & Relationship', keywords: ['love', 'pyar', 'prem', 'husband', 'wife', 'shaadi'] },
  { category: 'Suspense & Thriller', keywords: ['suspense', 'thriller', 'raaz', 'mystery', 'secret'] },
];

export function AnalyticsPage({ overview, onConnectYouTube, onNotify }: AnalyticsPageProps) {
  const [analyzing, setAnalyzing] = useState(false);
  const [insights, setInsights] = useState<{
    bestPerformingTopics: string[];
    titlePatternsAttractingViews: string[];
    attentionDropObservations: string[];
    nextContentRecommendations: string[];
    videosToImprove: Array<{
      videoTitle: string;
      reason: string;
      suggestedAction: string;
    }>;
    summaryNote: string;
  } | null>(null);

  const isConnected = Boolean(overview?.connected && overview.channel);
  const videos = overview?.allVideos ?? [];

  const shorts = videos.filter((v) => v.isShort);
  const longForm = videos.filter((v) => !v.isShort);
  const shortsViews = shorts.reduce((a, v) => a + v.viewCount, 0);
  const longViews = longForm.reduce((a, v) => a + v.viewCount, 0);

  const categoryBreakdown = CATEGORY_KEYWORDS.map((item) => {
    const matched = videos.filter((v) => {
      const hay = `${v.title} ${v.tags.join(' ')}`.toLowerCase();
      return item.keywords.some((kw) => hay.includes(kw));
    });
    return {
      category: item.category,
      count: matched.length,
      views: matched.reduce((a, v) => a + v.viewCount, 0),
    };
  }).filter((row) => row.count > 0);

  const handleRunInsights = async () => {
    setAnalyzing(true);
    try {
      const res = await api.analyzePerformance();
      setInsights(res.insights);
      onNotify('Generated AI growth interpretations from real channel data.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Analysis failed.', true);
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-white tracking-tight">
            YouTube Analytics & Growth Insights
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Official YouTube API metrics separated clearly from AI-generated strategic
            interpretations.
          </p>
        </div>

        {isConnected ? (
          <button
            type="button"
            onClick={handleRunInsights}
            disabled={analyzing}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-500 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            {analyzing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            Generate AI Growth Insights
          </button>
        ) : (
          <button
            type="button"
            onClick={onConnectYouTube}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-500 transition-colors whitespace-nowrap shrink-0"
          >
            <Link2 className="w-3.5 h-3.5" />
            Connect YouTube Channel
          </button>
        )}
      </div>

      {!isConnected ? (
        <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-12 text-center space-y-3">
          <BarChart3 className="w-9 h-9 text-indigo-400 mx-auto" />
          <h2 className="text-base font-semibold text-white">
            Connect YouTube to View Real Channel Analytics
          </h2>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Once connected, this page renders real views over time, subscriber gains, watch time,
            average view duration, retention percentage, and Shorts vs Long-form performance.
          </p>
        </div>
      ) : (
        <>
          {/* Section 1: Real YouTube API Metrics */}
          <div className="space-y-4">
            <div className="text-xs font-medium text-emerald-400">
              Verified Source: Official YouTube Data API v3 & YouTube Analytics API
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-5">
                <div className="text-xs text-slate-400">28-Day Views</div>
                <div className="text-2xl font-semibold text-white font-mono tabular-nums mt-2">
                  {formatExactNumber(overview?.last28DaysViews)}
                </div>
              </div>
              <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-5">
                <div className="text-xs text-slate-400">28-Day Watch Time</div>
                <div className="text-2xl font-semibold text-white font-mono tabular-nums mt-2">
                  {overview?.last28DaysWatchTimeMinutes !== null &&
                  overview?.last28DaysWatchTimeMinutes !== undefined
                    ? `${formatExactNumber(overview.last28DaysWatchTimeMinutes)} min`
                    : '—'}
                </div>
              </div>
              <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-5">
                <div className="text-xs text-slate-400">Average View Duration</div>
                <div className="text-2xl font-semibold text-white font-mono tabular-nums mt-2">
                  {overview?.averageViewDurationSeconds !== null &&
                  overview?.averageViewDurationSeconds !== undefined
                    ? `${overview.averageViewDurationSeconds} sec`
                    : '—'}
                </div>
              </div>
              <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-5">
                <div className="text-xs text-slate-400">Audience Retention (Avg %)</div>
                <div className="text-2xl font-semibold text-white font-mono tabular-nums mt-2">
                  {overview?.averageViewPercentage !== null &&
                  overview?.averageViewPercentage !== undefined
                    ? `${overview.averageViewPercentage}%`
                    : '—'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-6">
                <h2 className="text-sm font-semibold text-white mb-4">Views Over Time (28 Days)</h2>
                <DailyMetricChart
                  data={overview?.dailySeries ?? []}
                  metric="views"
                  accentColor="#6366F1"
                  unitLabel="views"
                />
              </div>

              <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-6">
                <h2 className="text-sm font-semibold text-white mb-4">
                  Subscriber Growth Over Time (28 Days)
                </h2>
                <DailyMetricChart
                  data={overview?.dailySeries ?? []}
                  metric="subscribersGained"
                  accentColor="#3B82F6"
                  unitLabel="subscribers gained"
                />
              </div>
            </div>

            {/* Shorts vs Long-Form & Category Comparison */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-6 space-y-4">
                <h2 className="text-sm font-semibold text-white">
                  Shorts vs Long-Form Comparison
                </h2>
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-[#171925] border border-white/[0.06] rounded-lg p-4">
                    <div className="text-xs text-slate-400">YouTube Shorts (≤ 60s)</div>
                    <div className="text-xl font-semibold text-white font-mono tabular-nums mt-2">
                      {formatExactNumber(shortsViews)} views
                    </div>
                    <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                      {shorts.length} videos ·{' '}
                      {shorts.length > 0
                        ? formatExactNumber(Math.round(shortsViews / shorts.length))
                        : 0}{' '}
                      avg/video
                    </div>
                  </div>

                  <div className="bg-[#171925] border border-white/[0.06] rounded-lg p-4">
                    <div className="text-xs text-slate-400">Long-Form (&gt; 60s)</div>
                    <div className="text-xl font-semibold text-white font-mono tabular-nums mt-2">
                      {formatExactNumber(longViews)} views
                    </div>
                    <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                      {longForm.length} videos ·{' '}
                      {longForm.length > 0
                        ? formatExactNumber(Math.round(longViews / longForm.length))
                        : 0}{' '}
                      avg/video
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-6 space-y-4">
                <h2 className="text-sm font-semibold text-white">
                  Performance by Drama Category (Matched via Title & Tags)
                </h2>
                {categoryBreakdown.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4">
                    No category keywords detected across fetched video titles/tags yet.
                  </p>
                ) : (
                  <div className="divide-y divide-white/[0.06]">
                    {categoryBreakdown.map((row) => (
                      <div key={row.category} className="py-2.5 flex items-center justify-between">
                        <span className="text-xs text-slate-200">{row.category}</span>
                        <span className="text-xs font-mono tabular-nums text-slate-400">
                          {row.count} videos · {formatExactNumber(row.views)} views
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Section 2: AI Interpretations */}
          <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-indigo-400">
                  AI-Generated Interpretations (Advisory Only)
                </div>
                <h2 className="text-base font-semibold text-white mt-0.5">
                  Strategic Diagnosis & Next-Video Opportunities
                </h2>
              </div>
              {!insights && (
                <button
                  type="button"
                  onClick={handleRunInsights}
                  disabled={analyzing}
                  className="px-3.5 py-2 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-500 disabled:opacity-50"
                >
                  {analyzing ? 'Analyzing...' : 'Analyze Channel Now'}
                </button>
              )}
            </div>

            {!insights ? (
              <p className="text-xs text-slate-400">
                Click "Generate AI Growth Insights" to inspect your real video metrics for winning
                topics, title hooks, attention drop risks, and videos worth refreshing.
              </p>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-slate-200 bg-[#171925] border border-white/[0.06] rounded-lg p-4">
                  {insights.summaryNote}
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-[#171925] border border-white/[0.06] rounded-lg p-4">
                    <h3 className="text-xs font-semibold text-white mb-2">
                      Best Performing Drama Topics
                    </h3>
                    <ul className="space-y-1.5 text-xs text-slate-300">
                      {insights.bestPerformingTopics.map((item, i) => (
                        <li key={i}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="bg-[#171925] border border-white/[0.06] rounded-lg p-4">
                    <h3 className="text-xs font-semibold text-white mb-2">
                      Title Patterns Attracting Views
                    </h3>
                    <ul className="space-y-1.5 text-xs text-slate-300">
                      {insights.titlePatternsAttractingViews.map((item, i) => (
                        <li key={i}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="bg-[#171925] border border-white/[0.06] rounded-lg p-4">
                    <h3 className="text-xs font-semibold text-white mb-2">
                      Attention & Retention Observations
                    </h3>
                    <ul className="space-y-1.5 text-xs text-slate-300">
                      {insights.attentionDropObservations.map((item, i) => (
                        <li key={i}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="bg-[#171925] border border-white/[0.06] rounded-lg p-4">
                    <h3 className="text-xs font-semibold text-white mb-2">
                      What to Create Next
                    </h3>
                    <ul className="space-y-1.5 text-xs text-slate-300">
                      {insights.nextContentRecommendations.map((item, i) => (
                        <li key={i}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {insights.videosToImprove.length > 0 && (
                  <div className="bg-[#171925] border border-white/[0.06] rounded-lg p-4">
                    <h3 className="text-xs font-semibold text-white mb-2.5">
                      Videos to Consider Improving
                    </h3>
                    <div className="divide-y divide-white/[0.06]">
                      {insights.videosToImprove.map((v, i) => (
                        <div key={i} className="py-2 text-xs">
                          <div className="font-medium text-white">{v.videoTitle}</div>
                          <div className="text-slate-400 mt-0.5">
                            {v.reason} — <span className="text-indigo-300">{v.suggestedAction}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
