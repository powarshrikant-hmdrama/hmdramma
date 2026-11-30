import { useState } from 'react';
import {
  ArrowUpRight,
  Clock,
  Eye,
  Film,
  Link2,
  PlaySquare,
  RefreshCw,
  Sparkles,
  TrendingUp,
  Upload,
  Users,
} from 'lucide-react';
import type { AuthStatus, ChannelOverviewResponse } from '../types';
import { formatCompactNumber, formatDateShort, formatExactNumber } from '../lib/api';
import { DailyMetricChart } from './Charts';

interface OverviewPageProps {
  authStatus: AuthStatus;
  overview: ChannelOverviewResponse | null;
  loading: boolean;
  onRefresh: () => void;
  onConnectYouTube: () => void;
  onNavigate: (tab: string) => void;
}

export function OverviewPage({
  authStatus,
  overview,
  loading,
  onRefresh,
  onConnectYouTube,
  onNavigate,
}: OverviewPageProps) {
  const [chartMetric, setChartMetric] = useState<
    'views' | 'estimatedMinutesWatched' | 'subscribersGained'
  >('views');

  const isConnected = Boolean(overview?.connected && overview.channel);
  const channel = overview?.channel;

  const netSub28d =
    overview?.last28DaysSubscribersGained !== null &&
    overview?.last28DaysSubscribersGained !== undefined &&
    overview?.last28DaysSubscribersLost !== null &&
    overview?.last28DaysSubscribersLost !== undefined
      ? overview.last28DaysSubscribersGained - overview.last28DaysSubscribersLost
      : null;

  const avgEngagementRate = (() => {
    if (!overview?.allVideos || overview.allVideos.length === 0) return null;
    const totalViews = overview.allVideos.reduce((acc, v) => acc + v.viewCount, 0);
    if (totalViews === 0) return null;
    const totalEng = overview.allVideos.reduce(
      (acc, v) => acc + v.likeCount + v.commentCount,
      0
    );
    return ((totalEng / totalViews) * 100).toFixed(2);
  })();

  const totalLikesRecent = overview?.allVideos
    ? overview.allVideos.reduce((acc, v) => acc + v.likeCount, 0)
    : null;
  const totalCommentsRecent = overview?.allVideos
    ? overview.allVideos.reduce((acc, v) => acc + v.commentCount, 0)
    : null;

  const watchHours28d =
    overview?.last28DaysWatchTimeMinutes !== null &&
    overview?.last28DaysWatchTimeMinutes !== undefined
      ? (overview.last28DaysWatchTimeMinutes / 60).toFixed(1)
      : null;

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-white tracking-tight">
            Channel Overview
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            {isConnected
              ? `Live YouTube Data & Analytics for ${channel?.title}`
              : 'Connect your HM Drama YouTube channel to load real subscribers, views, and retention metrics.'}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-200 bg-[#11131C] border border-white/10 rounded-lg hover:bg-[#171925] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Data
          </button>

          {!isConnected ? (
            <button
              type="button"
              onClick={onConnectYouTube}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-500 transition-colors whitespace-nowrap shrink-0"
            >
              <Link2 className="w-3.5 h-3.5" />
              Connect YouTube Account
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('story-studio')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-500 transition-colors whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              New AI Drama Script
            </button>
          )}
        </div>
      </div>

      {/* Disconnected Empty State Banner */}
      {!isConnected && (
        <div className="bg-[#11131C] border border-white/10 rounded-xl p-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <img
              src="/src/assets/images/hm_drama_avatar_1796035577111.jpg"
              alt="HM Drama Channel Emblem"
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-lg object-cover border border-white/10 shrink-0"
            />
            <div>
              <h2 className="text-base font-semibold text-white">
                YouTube Channel Not Connected
              </h2>
              <p className="text-sm text-slate-400 mt-1 max-w-2xl">
                No synthetic or placeholder numbers are shown here. Authorize your Google account
                to read real subscribers, watch time, uploaded videos, and comment threads via the
                official YouTube Data API v3 and Analytics API.
                {!authStatus.oauthConfigured &&
                  ' (Configure GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in environment secrets first.)'}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-400">
                <span>AI Story Studio Ready</span>
                <span aria-hidden="true">·</span>
                <span>Title & SEO Tools Ready</span>
                <span aria-hidden="true">·</span>
                <span>Thumbnail Planner Ready</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="px-4 py-2 text-xs font-medium text-slate-300 bg-[#171925] border border-white/10 rounded-lg hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              OAuth Setup Guide
            </button>
            <button
              type="button"
              onClick={onConnectYouTube}
              className="px-4 py-2 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-500 transition-colors whitespace-nowrap shrink-0"
            >
              Authorize YouTube
            </button>
          </div>
        </div>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Subscribers</span>
            <Users className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="mt-3 text-2xl font-semibold text-white font-mono tabular-nums">
            {isConnected ? formatCompactNumber(channel?.subscriberCount) : '—'}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            {netSub28d !== null
              ? `${netSub28d >= 0 ? '+' : ''}${formatExactNumber(netSub28d)} net in last 28d`
              : isConnected
              ? 'Analytics growth pending'
              : 'Connect channel for live count'}
          </div>
        </div>

        <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Channel Views</span>
            <Eye className="w-4 h-4 text-blue-400" />
          </div>
          <div className="mt-3 text-2xl font-semibold text-white font-mono tabular-nums">
            {isConnected ? formatCompactNumber(channel?.viewCount) : '—'}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            {overview?.last28DaysViews !== null && overview?.last28DaysViews !== undefined
              ? `${formatExactNumber(overview.last28DaysViews)} in last 28d`
              : isConnected
              ? '28d breakdown unavailable'
              : 'Connect channel for live views'}
          </div>
        </div>

        <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Views (Last 7 Days)</span>
            <TrendingUp className="w-4 h-4 text-violet-400" />
          </div>
          <div className="mt-3 text-2xl font-semibold text-white font-mono tabular-nums">
            {overview?.last7DaysViews !== null && overview?.last7DaysViews !== undefined
              ? formatExactNumber(overview.last7DaysViews)
              : '—'}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            {watchHours28d !== null
              ? `${watchHours28d} hrs watch time (28d)`
              : isConnected
              ? 'Requires Analytics API scope'
              : 'Requires YouTube Analytics API'}
          </div>
        </div>

        <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Uploaded Videos</span>
            <Film className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-3 text-2xl font-semibold text-white font-mono tabular-nums">
            {isConnected ? formatExactNumber(channel?.videoCount) : '—'}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            {avgEngagementRate !== null
              ? `${avgEngagementRate}% avg engagement`
              : isConnected
              ? 'No public video engagement yet'
              : 'Connect channel to sync catalog'}
          </div>
        </div>
      </div>

      {/* Main Chart + Engagement Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-[#11131C] border border-white/[0.08] rounded-xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-base font-semibold text-white">
                28-Day Channel Performance
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Official daily metrics from YouTube Analytics API
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#171925] rounded-lg border border-white/[0.06]">
              {(
                [
                  { id: 'views', label: 'Views' },
                  { id: 'estimatedMinutesWatched', label: 'Watch Mins' },
                  { id: 'subscribersGained', label: 'New Subs' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setChartMetric(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    chartMetric === tab.id
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {overview?.analyticsNote && (
            <div className="mb-4 text-xs text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
              {overview.analyticsNote}
            </div>
          )}

          <DailyMetricChart
            data={overview?.dailySeries ?? []}
            metric={chartMetric}
            accentColor={
              chartMetric === 'views'
                ? '#6366F1'
                : chartMetric === 'estimatedMinutesWatched'
                ? '#3B82F6'
                : '#8B5CF6'
            }
            unitLabel={
              chartMetric === 'views'
                ? 'views'
                : chartMetric === 'estimatedMinutesWatched'
                ? 'mins watched'
                : 'subscribers gained'
            }
          />
        </div>

        {/* Audience Engagement Indicators & Quick Actions */}
        <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-6 flex flex-col justify-between gap-6">
          <div>
            <h2 className="text-base font-semibold text-white">
              Audience Engagement Indicators
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Computed strictly from fetched YouTube API data
            </p>

            <div className="mt-5 space-y-4">
              <div className="flex items-center justify-between py-2 border-b border-white/[0.06]">
                <span className="text-xs text-slate-400">Avg View Duration</span>
                <span className="text-sm font-mono tabular-nums text-white">
                  {overview?.averageViewDurationSeconds !== null &&
                  overview?.averageViewDurationSeconds !== undefined
                    ? `${overview.averageViewDurationSeconds}s`
                    : '—'}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-white/[0.06]">
                <span className="text-xs text-slate-400">Avg Percentage Viewed</span>
                <span className="text-sm font-mono tabular-nums text-white">
                  {overview?.averageViewPercentage !== null &&
                  overview?.averageViewPercentage !== undefined
                    ? `${overview.averageViewPercentage}%`
                    : '—'}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-white/[0.06]">
                <span className="text-xs text-slate-400">Likes (Recent Catalog)</span>
                <span className="text-sm font-mono tabular-nums text-white">
                  {isConnected ? formatExactNumber(totalLikesRecent) : '—'}
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-xs text-slate-400">Comments (Recent Catalog)</span>
                <span className="text-sm font-mono tabular-nums text-white">
                  {isConnected ? formatExactNumber(totalCommentsRecent) : '—'}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-4 border-t border-white/[0.06]">
            <button
              type="button"
              onClick={() => onNavigate('upload-manager')}
              className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-medium text-slate-200 bg-[#171925] hover:bg-[#1E2130] border border-white/[0.08] rounded-lg transition-colors"
            >
              <span className="flex items-center gap-2">
                <Upload className="w-3.5 h-3.5 text-indigo-400" />
                Stage Private Upload
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('automation')}
              className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-medium text-slate-200 bg-[#171925] hover:bg-[#1E2130] border border-white/[0.08] rounded-lg transition-colors"
            >
              <span className="flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 text-blue-400" />
                Open Automation Workflows
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
            </button>
          </div>
        </div>
      </div>

      {/* Top Performing Videos & Recent Uploads */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-white">Top Performing Videos</h2>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-xs text-indigo-400 hover:text-indigo-300 transition-colors whitespace-nowrap shrink-0"
            >
              Full Analytics
            </button>
          </div>

          {!isConnected ? (
            <div className="py-10 text-center text-xs text-slate-500">
              Connect your YouTube account to rank your top-performing dramas.
            </div>
          ) : overview?.topVideos.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              No uploaded videos found on this channel yet.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {overview?.topVideos.map((video) => (
                <div key={video.id} className="py-3 flex items-center gap-3.5">
                  {video.thumbnailUrl ? (
                    <img
                      src={video.thumbnailUrl}
                      alt={video.title}
                      referrerPolicy="no-referrer"
                      className="w-20 h-11 rounded object-cover border border-white/10 shrink-0"
                    />
                  ) : (
                    <div className="w-20 h-11 rounded bg-[#171925] border border-white/10 flex items-center justify-center shrink-0">
                      <PlaySquare className="w-4 h-4 text-slate-500" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-100 truncate">{video.title}</p>
                    <p className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
                      {video.isShort ? 'Short' : 'Long-form'} · {video.durationLabel} ·{' '}
                      {formatDateShort(video.publishedAt)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-semibold text-white font-mono tabular-nums">
                      {formatCompactNumber(video.viewCount)}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                      {formatCompactNumber(video.likeCount)} likes
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-white">Recent Uploads</h2>
            <button
              type="button"
              onClick={() => onNavigate('upload-manager')}
              className="text-xs text-indigo-400 hover:text-indigo-300 transition-colors whitespace-nowrap shrink-0"
            >
              Manage Uploads
            </button>
          </div>

          {!isConnected ? (
            <div className="py-10 text-center text-xs text-slate-500">
              Connect your YouTube account to monitor recent channel uploads.
            </div>
          ) : overview?.recentVideos.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              No recent uploads available.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {overview?.recentVideos.map((video) => (
                <div key={video.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-100 truncate">{video.title}</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Visibility: <span className="capitalize text-slate-300">{video.privacyStatus}</span>
                      {' · '}
                      <span className="font-mono tabular-nums">{formatDateShort(video.publishedAt)}</span>
                    </p>
                  </div>
                  <div className="text-right shrink-0 font-mono tabular-nums">
                    <div className="text-sm text-white">{formatExactNumber(video.viewCount)} views</div>
                    <div className="text-[11px] text-slate-500">
                      {formatExactNumber(video.commentCount)} comments
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
