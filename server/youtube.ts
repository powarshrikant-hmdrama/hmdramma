import fs from 'fs';
import { google } from 'googleapis';
import type {
  AuthStatus,
  ChannelOverviewResponse,
  DailyAnalyticsPoint,
  PrivacyStatus,
  YouTubeCommentItem,
  YouTubeVideoItem,
} from '../src/types.ts';
import { deleteOAuthToken, getStoredOAuthToken, saveOAuthToken } from './db.ts';

const YOUTUBE_SCOPES = [
  'https://www.googleapis.com/auth/youtube.readonly',
  'https://www.googleapis.com/auth/youtube.upload',
  'https://www.googleapis.com/auth/youtube.force-ssl',
  'https://www.googleapis.com/auth/yt-analytics.readonly',
];

export function getAppBaseUrl(): string {
  const configured = process.env.APP_URL?.trim();
  if (configured && configured !== 'MY_APP_URL') {
    return configured.replace(/\/+$/, '');
  }
  return 'http://localhost:3000';
}

export function getYouTubeCallbackUrl(): string {
  return `${getAppBaseUrl()}/api/auth/youtube/callback`;
}

export function isOAuthConfigured(): boolean {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  return Boolean(clientId && clientSecret);
}

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY');
}

export function createOAuthClient() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new Error(
      'Google OAuth is not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in environment secrets.'
    );
  }
  return new google.auth.OAuth2(clientId, clientSecret, getYouTubeCallbackUrl());
}

export function getAuthStatus(): AuthStatus {
  const stored = getStoredOAuthToken();
  return {
    connected: Boolean(stored?.accessToken),
    oauthConfigured: isOAuthConfigured(),
    geminiConfigured: isGeminiConfigured(),
    callbackUrl: getYouTubeCallbackUrl(),
    channelId: stored?.channelId ?? null,
    channelTitle: stored?.channelTitle ?? null,
    channelCustomUrl: stored?.channelCustomUrl ?? null,
    channelThumbnail: stored?.channelThumbnail ?? null,
    updatedAt: stored?.updatedAt ?? null,
  };
}

export function buildYouTubeAuthUrl(state: string): string {
  const client = createOAuthClient();
  return client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: YOUTUBE_SCOPES,
    state,
    include_granted_scopes: true,
  });
}

export async function handleYouTubeOAuthCallback(code: string): Promise<AuthStatus> {
  const client = createOAuthClient();
  const { tokens } = await client.getToken(code);
  if (!tokens.access_token) {
    throw new Error('Google OAuth did not return an access token.');
  }
  client.setCredentials(tokens);

  const youtube = google.youtube({ version: 'v3', auth: client });
  const channelRes = await youtube.channels.list({
    part: ['snippet', 'statistics', 'contentDetails'],
    mine: true,
  });

  const channel = channelRes.data.items?.[0];
  saveOAuthToken({
    channelId: channel?.id ?? null,
    channelTitle: channel?.snippet?.title ?? 'Connected YouTube Channel',
    channelCustomUrl: channel?.snippet?.customUrl ?? null,
    channelThumbnail:
      channel?.snippet?.thumbnails?.high?.url ??
      channel?.snippet?.thumbnails?.default?.url ??
      null,
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token ?? null,
    expiryDate: tokens.expiry_date ?? null,
    scope: tokens.scope ?? null,
  });

  return getAuthStatus();
}

export async function disconnectYouTubeAccount(): Promise<void> {
  const stored = getStoredOAuthToken();
  if (stored?.accessToken && isOAuthConfigured()) {
    try {
      const client = createOAuthClient();
      await client.revokeToken(stored.accessToken);
    } catch {
      // Token may already be expired/revoked; still clear local record
    }
  }
  deleteOAuthToken();
}

async function getAuthorizedOAuthClient() {
  const stored = getStoredOAuthToken();
  if (!stored) {
    throw new Error('YouTube account is not connected.');
  }
  const client = createOAuthClient();
  client.setCredentials({
    access_token: stored.accessToken,
    refresh_token: stored.refreshToken ?? undefined,
    expiry_date: stored.expiryDate ?? undefined,
  });

  client.on('tokens', (newTokens) => {
    if (newTokens.access_token) {
      saveOAuthToken({
        channelId: stored.channelId,
        channelTitle: stored.channelTitle,
        channelCustomUrl: stored.channelCustomUrl,
        channelThumbnail: stored.channelThumbnail,
        accessToken: newTokens.access_token,
        refreshToken: newTokens.refresh_token ?? stored.refreshToken,
        expiryDate: newTokens.expiry_date ?? stored.expiryDate,
        scope: newTokens.scope ?? stored.scope,
      });
    }
  });

  return client;
}

export function parseIsoDurationToSeconds(isoDuration: string | undefined | null): number {
  if (!isoDuration) return 0;
  const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(isoDuration);
  if (!match) return 0;
  const hours = Number(match[1] ?? 0);
  const minutes = Number(match[2] ?? 0);
  const seconds = Number(match[3] ?? 0);
  return hours * 3600 + minutes * 60 + seconds;
}

export function formatDurationLabel(totalSeconds: number): string {
  if (totalSeconds <= 0) return '0:00';
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function formatDateYMD(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export async function fetchYouTubeVideos(maxResults = 30): Promise<YouTubeVideoItem[]> {
  const auth = await getAuthorizedOAuthClient();
  const youtube = google.youtube({ version: 'v3', auth });

  const channelRes = await youtube.channels.list({
    part: ['contentDetails'],
    mine: true,
  });
  const uploadsPlaylistId =
    channelRes.data.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;

  if (!uploadsPlaylistId) {
    return [];
  }

  const playlistRes = await youtube.playlistItems.list({
    part: ['contentDetails'],
    playlistId: uploadsPlaylistId,
    maxResults: Math.min(maxResults, 50),
  });

  const videoIds = (playlistRes.data.items ?? [])
    .map((item) => item.contentDetails?.videoId)
    .filter((id): id is string => Boolean(id));

  if (videoIds.length === 0) {
    return [];
  }

  const videosRes = await youtube.videos.list({
    part: ['snippet', 'statistics', 'contentDetails', 'status'],
    id: videoIds,
  });

  return (videosRes.data.items ?? []).map((v) => {
    const durationSeconds = parseIsoDurationToSeconds(v.contentDetails?.duration);
    return {
      id: v.id ?? '',
      title: v.snippet?.title ?? 'Untitled Video',
      description: v.snippet?.description ?? '',
      publishedAt: v.snippet?.publishedAt ?? '',
      thumbnailUrl:
        v.snippet?.thumbnails?.medium?.url ??
        v.snippet?.thumbnails?.default?.url ??
        '',
      privacyStatus: v.status?.privacyStatus ?? 'private',
      durationSeconds,
      durationLabel: formatDurationLabel(durationSeconds),
      isShort: durationSeconds > 0 && durationSeconds <= 60,
      viewCount: Number(v.statistics?.viewCount ?? 0),
      likeCount: Number(v.statistics?.likeCount ?? 0),
      commentCount: Number(v.statistics?.commentCount ?? 0),
      tags: v.snippet?.tags ?? [],
    };
  });
}

export async function fetchChannelOverview(): Promise<ChannelOverviewResponse> {
  const stored = getStoredOAuthToken();
  if (!stored) {
    return {
      connected: false,
      oauthConfigured: isOAuthConfigured(),
      channel: null,
      analyticsAvailable: false,
      analyticsNote: 'Connect your YouTube channel to load real YouTube Data & Analytics metrics.',
      last7DaysViews: null,
      last28DaysViews: null,
      last28DaysSubscribersGained: null,
      last28DaysSubscribersLost: null,
      last28DaysWatchTimeMinutes: null,
      averageViewDurationSeconds: null,
      averageViewPercentage: null,
      dailySeries: [],
      topVideos: [],
      recentVideos: [],
      allVideos: [],
    };
  }

  const auth = await getAuthorizedOAuthClient();
  const youtube = google.youtube({ version: 'v3', auth });

  const channelRes = await youtube.channels.list({
    part: ['snippet', 'statistics', 'contentDetails'],
    mine: true,
  });

  const ch = channelRes.data.items?.[0];
  if (!ch) {
    throw new Error('No YouTube channel found for the authorized Google account.');
  }

  const allVideos = await fetchYouTubeVideos(30);
  const topVideos = [...allVideos].sort((a, b) => b.viewCount - a.viewCount).slice(0, 6);
  const recentVideos = [...allVideos]
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
    .slice(0, 6);

  let analyticsAvailable = false;
  let analyticsNote: string | null = null;
  let dailySeries: DailyAnalyticsPoint[] = [];
  let last7DaysViews: number | null = null;
  let last28DaysViews: number | null = null;
  let last28DaysSubscribersGained: number | null = null;
  let last28DaysSubscribersLost: number | null = null;
  let last28DaysWatchTimeMinutes: number | null = null;
  let averageViewDurationSeconds: number | null = null;
  let averageViewPercentage: number | null = null;

  try {
    const youtubeAnalytics = google.youtubeAnalytics({ version: 'v2', auth });
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(endDate.getDate() - 28);

    const reportRes = await youtubeAnalytics.reports.query({
      ids: 'channel==MINE',
      startDate: formatDateYMD(startDate),
      endDate: formatDateYMD(endDate),
      metrics:
        'views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,subscribersGained,subscribersLost',
      dimensions: 'day',
      sort: 'day',
    });

    const rows = reportRes.data.rows ?? [];
    dailySeries = rows.map((row) => ({
      date: String(row[0] ?? ''),
      views: Number(row[1] ?? 0),
      estimatedMinutesWatched: Number(row[2] ?? 0),
      averageViewDuration: Number(row[3] ?? 0),
      averageViewPercentage: Number(row[4] ?? 0),
      subscribersGained: Number(row[5] ?? 0),
      subscribersLost: Number(row[6] ?? 0),
    }));

    analyticsAvailable = true;
    last28DaysViews = dailySeries.reduce((acc, r) => acc + r.views, 0);
    last7DaysViews = dailySeries.slice(-7).reduce((acc, r) => acc + r.views, 0);
    last28DaysSubscribersGained = dailySeries.reduce((acc, r) => acc + r.subscribersGained, 0);
    last28DaysSubscribersLost = dailySeries.reduce((acc, r) => acc + r.subscribersLost, 0);
    last28DaysWatchTimeMinutes = dailySeries.reduce(
      (acc, r) => acc + r.estimatedMinutesWatched,
      0
    );

    const nonZeroDays = dailySeries.filter((d) => d.views > 0);
    if (nonZeroDays.length > 0) {
      averageViewDurationSeconds = Math.round(
        nonZeroDays.reduce((acc, d) => acc + d.averageViewDuration, 0) / nonZeroDays.length
      );
      averageViewPercentage = Number(
        (
          nonZeroDays.reduce((acc, d) => acc + d.averageViewPercentage, 0) / nonZeroDays.length
        ).toFixed(1)
      );
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Analytics data unavailable';
    analyticsAvailable = false;
    analyticsNote = `YouTube Analytics API note: ${msg}. Ensure "YouTube Analytics API" is enabled in Google Cloud Console.`;
  }

  return {
    connected: true,
    oauthConfigured: isOAuthConfigured(),
    channel: {
      id: ch.id ?? '',
      title: ch.snippet?.title ?? stored.channelTitle ?? 'HM Drama',
      description: ch.snippet?.description ?? '',
      customUrl: ch.snippet?.customUrl ?? '',
      thumbnailUrl:
        ch.snippet?.thumbnails?.high?.url ??
        ch.snippet?.thumbnails?.default?.url ??
        '',
      subscriberCount: Number(ch.statistics?.subscriberCount ?? 0),
      viewCount: Number(ch.statistics?.viewCount ?? 0),
      videoCount: Number(ch.statistics?.videoCount ?? 0),
      publishedAt: ch.snippet?.publishedAt ?? '',
    },
    analyticsAvailable,
    analyticsNote,
    last7DaysViews,
    last28DaysViews,
    last28DaysSubscribersGained,
    last28DaysSubscribersLost,
    last28DaysWatchTimeMinutes,
    averageViewDurationSeconds,
    averageViewPercentage,
    dailySeries,
    topVideos,
    recentVideos,
    allVideos,
  };
}

export async function uploadVideoToYouTube(params: {
  videoFilePath: string;
  thumbnailFilePath?: string;
  title: string;
  description: string;
  tags: string[];
  privacyStatus: PrivacyStatus;
  madeForKids: boolean;
  scheduledPublishAt?: string;
}): Promise<{ videoId: string; privacyStatus: string; publishAt: string | null }> {
  const auth = await getAuthorizedOAuthClient();
  const youtube = google.youtube({ version: 'v3', auth });

  const statusPayload: {
    privacyStatus: PrivacyStatus;
    selfDeclaredMadeForKids: boolean;
    publishAt?: string;
  } = {
    privacyStatus: params.privacyStatus,
    selfDeclaredMadeForKids: params.madeForKids,
  };

  if (params.privacyStatus === 'private' && params.scheduledPublishAt) {
    statusPayload.publishAt = new Date(params.scheduledPublishAt).toISOString();
  }

  const insertRes = await youtube.videos.insert({
    part: ['snippet', 'status'],
    requestBody: {
      snippet: {
        title: params.title,
        description: params.description,
        tags: params.tags,
        categoryId: '24', // Entertainment
      },
      status: statusPayload,
    },
    media: {
      body: fs.createReadStream(params.videoFilePath),
    },
  });

  const videoId = insertRes.data.id;
  if (!videoId) {
    throw new Error('YouTube did not return a video ID after upload.');
  }

  if (params.thumbnailFilePath) {
    await youtube.thumbnails.set({
      videoId,
      media: {
        body: fs.createReadStream(params.thumbnailFilePath),
      },
    });
  }

  return {
    videoId,
    privacyStatus: insertRes.data.status?.privacyStatus ?? params.privacyStatus,
    publishAt: insertRes.data.status?.publishAt ?? null,
  };
}

export async function updateYouTubeVideoMetadata(params: {
  videoId: string;
  title: string;
  description: string;
  tags: string[];
  privacyStatus?: PrivacyStatus;
}): Promise<void> {
  const auth = await getAuthorizedOAuthClient();
  const youtube = google.youtube({ version: 'v3', auth });

  const existing = await youtube.videos.list({
    part: ['snippet', 'status'],
    id: [params.videoId],
  });
  const current = existing.data.items?.[0];
  if (!current) {
    throw new Error('Video not found on YouTube.');
  }

  await youtube.videos.update({
    part: ['snippet', 'status'],
    requestBody: {
      id: params.videoId,
      snippet: {
        title: params.title,
        description: params.description,
        tags: params.tags,
        categoryId: current.snippet?.categoryId ?? '24',
      },
      status: {
        privacyStatus: params.privacyStatus ?? current.status?.privacyStatus ?? 'private',
      },
    },
  });
}

export async function fetchYouTubeComments(videoId?: string): Promise<YouTubeCommentItem[]> {
  const auth = await getAuthorizedOAuthClient();
  const youtube = google.youtube({ version: 'v3', auth });

  let targetVideos: Array<{ id: string; title: string }> = [];
  if (videoId) {
    const vRes = await youtube.videos.list({ part: ['snippet'], id: [videoId] });
    const item = vRes.data.items?.[0];
    targetVideos = [{ id: videoId, title: item?.snippet?.title ?? 'Selected Video' }];
  } else {
    const videos = await fetchYouTubeVideos(8);
    targetVideos = videos.map((v) => ({ id: v.id, title: v.title }));
  }

  const allComments: YouTubeCommentItem[] = [];
  for (const vid of targetVideos) {
    try {
      const res = await youtube.commentThreads.list({
        part: ['snippet'],
        videoId: vid.id,
        maxResults: 20,
        order: 'relevance',
      });
      for (const thread of res.data.items ?? []) {
        const top = thread.snippet?.topLevelComment?.snippet;
        if (!top || !thread.snippet?.topLevelComment?.id) continue;
        allComments.push({
          threadId: thread.id ?? '',
          topLevelCommentId: thread.snippet.topLevelComment.id,
          videoId: vid.id,
          videoTitle: vid.title,
          authorDisplayName: top.authorDisplayName ?? 'Viewer',
          authorProfileImageUrl: top.authorProfileImageUrl ?? '',
          textOriginal: top.textOriginal ?? '',
          likeCount: Number(top.likeCount ?? 0),
          publishedAt: top.publishedAt ?? '',
          totalReplyCount: Number(thread.snippet.totalReplyCount ?? 0),
        });
      }
    } catch {
      // Comments may be disabled on a specific video; continue smoothly
    }
  }

  return allComments;
}

export async function postYouTubeCommentReply(
  parentCommentId: string,
  replyText: string
): Promise<{ id: string }> {
  const auth = await getAuthorizedOAuthClient();
  const youtube = google.youtube({ version: 'v3', auth });

  const res = await youtube.comments.insert({
    part: ['snippet'],
    requestBody: {
      snippet: {
        parentId: parentCommentId,
        textOriginal: replyText,
      },
    },
  });

  return { id: res.data.id ?? '' };
}
