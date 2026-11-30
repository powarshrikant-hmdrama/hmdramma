import type {
  AppNotification,
  AuthStatus,
  AutomationRun,
  AutomationWorkflow,
  CalendarEntry,
  ChannelOverviewResponse,
  ChannelSettings,
  ContentPlanItem,
  DramaStory,
  PrivacyStatus,
  SeoPack,
  ThumbnailConcept,
  YouTubeCommentItem,
  YouTubeVideoItem,
} from '../types';

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      ...(options?.body && !(options.body instanceof FormData)
        ? { 'Content-Type': 'application/json' }
        : {}),
      ...(options?.headers ?? {}),
    },
  });
  const text = await res.text();
  let data: unknown = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }
  if (!res.ok) {
    const errObj = data as { error?: string; details?: string };
    const message = errObj.details
      ? `${errObj.error ?? 'Request failed'}: ${errObj.details}`
      : errObj.error ?? `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

export const api = {
  getAuthStatus: () => requestJson<AuthStatus>('/api/auth/status'),
  getYouTubeAuthUrl: () => requestJson<{ url: string }>('/api/auth/youtube/url'),
  disconnectYouTube: () =>
    requestJson<{ ok: boolean; status: AuthStatus }>('/api/auth/youtube/disconnect', {
      method: 'POST',
    }),

  getChannelOverview: () => requestJson<ChannelOverviewResponse>('/api/youtube/overview'),
  getChannelVideos: () =>
    requestJson<{ connected: boolean; videos: YouTubeVideoItem[] }>('/api/youtube/videos'),
  updateVideoMetadata: (
    videoId: string,
    payload: { title: string; description: string; tags: string[]; privacyStatus?: PrivacyStatus }
  ) =>
    requestJson<{ ok: boolean }>(`/api/youtube/videos/${encodeURIComponent(videoId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getComments: (videoId?: string) =>
    requestJson<{ connected: boolean; comments: YouTubeCommentItem[] }>(
      videoId
        ? `/api/youtube/comments?videoId=${encodeURIComponent(videoId)}`
        : '/api/youtube/comments'
    ),
  postCommentReply: (parentCommentId: string, replyText: string) =>
    requestJson<{ ok: boolean; replyId: string }>('/api/youtube/comments/reply', {
      method: 'POST',
      body: JSON.stringify({ parentCommentId, replyText }),
    }),

  generateStory: (payload: {
    language: string;
    category: string;
    duration: string;
    sceneCount: number;
    mood: string;
    endingType: string;
    targetAudience: string;
    premise?: string;
  }) =>
    requestJson<{ story: DramaStory }>('/api/ai/generate-story', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getStories: () => requestJson<{ stories: DramaStory[] }>('/api/stories'),
  updateStoryStatus: (id: number, status: DramaStory['status']) =>
    requestJson<{ story: DramaStory }>(`/api/stories/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  deleteStory: (id: number) =>
    requestJson<{ ok: boolean }>(`/api/stories/${id}`, { method: 'DELETE' }),

  generateSeoPack: (payload: {
    topic: string;
    category: string;
    language: string;
    format: 'Shorts' | 'Long-form';
  }) =>
    requestJson<{ seoPack: SeoPack }>('/api/ai/seo-pack', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getSeoPacks: () => requestJson<{ seoPacks: SeoPack[] }>('/api/seo-packs'),
  deleteSeoPack: (id: number) =>
    requestJson<{ ok: boolean }>(`/api/seo-packs/${id}`, { method: 'DELETE' }),

  generateThumbnailConcept: (payload: {
    title: string;
    aspectRatio: '16:9' | '9:16';
    category: string;
    language: string;
    mood: string;
  }) =>
    requestJson<{ concept: ThumbnailConcept }>('/api/ai/thumbnail-concept', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getThumbnails: () => requestJson<{ concepts: ThumbnailConcept[] }>('/api/thumbnails'),
  deleteThumbnail: (id: number) =>
    requestJson<{ ok: boolean }>(`/api/thumbnails/${id}`, { method: 'DELETE' }),

  analyzePerformance: () =>
    requestJson<{
      insights: {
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
      };
    }>('/api/ai/analyze-performance', { method: 'POST' }),

  getStrategyPlans: () => requestJson<{ plans: ContentPlanItem[] }>('/api/strategy'),
  generateStrategy: (weekLabel: string) =>
    requestJson<{ plans: ContentPlanItem[] }>('/api/ai/generate-strategy', {
      method: 'POST',
      body: JSON.stringify({ weekLabel }),
    }),
  updateStrategyPlan: (
    id: number,
    updates: Partial<
      Pick<
        ContentPlanItem,
        | 'topic'
        | 'hookSuggestion'
        | 'retentionTip'
        | 'recommendedDay'
        | 'format'
        | 'language'
        | 'category'
        | 'status'
      >
    >
  ) =>
    requestJson<{ plan: ContentPlanItem }>(`/api/strategy/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    }),
  deleteStrategyPlan: (id: number) =>
    requestJson<{ ok: boolean }>(`/api/strategy/${id}`, { method: 'DELETE' }),

  analyzeComments: (videoTitle: string, comments: YouTubeCommentItem[]) =>
    requestJson<{
      analysis: {
        questions: string[];
        feedbackThemes: string[];
        audienceInterests: string[];
        nextEpisodeIdeasFromComments: string[];
      };
    }>('/api/ai/analyze-comments', {
      method: 'POST',
      body: JSON.stringify({ videoTitle, comments }),
    }),
  suggestCommentReply: (payload: {
    videoTitle: string;
    authorName: string;
    commentText: string;
    replyLanguage: 'Hindi' | 'Marathi' | 'English';
  }) =>
    requestJson<{ reply: string }>('/api/ai/suggest-reply', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getCalendar: () => requestJson<{ entries: CalendarEntry[] }>('/api/calendar'),
  createCalendarEntry: (payload: Omit<CalendarEntry, 'id' | 'createdAt'>) =>
    requestJson<{ entry: CalendarEntry }>('/api/calendar', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateCalendarEntry: (id: number, updates: Partial<CalendarEntry>) =>
    requestJson<{ entry: CalendarEntry }>(`/api/calendar/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    }),
  deleteCalendarEntry: (id: number) =>
    requestJson<{ ok: boolean }>(`/api/calendar/${id}`, { method: 'DELETE' }),

  getAutomation: () =>
    requestJson<{ workflows: AutomationWorkflow[]; runs: AutomationRun[] }>('/api/automation'),
  runAutomationWorkflow: (key: string) =>
    requestJson<{
      workflows: AutomationWorkflow[];
      runs: AutomationRun[];
      latestRun: AutomationRun;
    }>(`/api/automation/${encodeURIComponent(key)}/run`, { method: 'POST' }),
  approveAutomationWorkflow: (key: string) =>
    requestJson<{ workflows: AutomationWorkflow[]; runs: AutomationRun[] }>(
      `/api/automation/${encodeURIComponent(key)}/approve`,
      { method: 'POST' }
    ),
  rejectAutomationWorkflow: (key: string) =>
    requestJson<{ workflows: AutomationWorkflow[]; runs: AutomationRun[] }>(
      `/api/automation/${encodeURIComponent(key)}/reject`,
      { method: 'POST' }
    ),

  getSettings: () => requestJson<{ settings: ChannelSettings }>('/api/settings'),
  updateSettings: (updates: Partial<ChannelSettings>) =>
    requestJson<{ settings: ChannelSettings }>('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify(updates),
    }),
  resetLocalStudioData: () =>
    requestJson<{ ok: boolean }>('/api/settings/reset-local', { method: 'POST' }),

  getNotifications: () => requestJson<{ notifications: AppNotification[] }>('/api/notifications'),
  markAllNotificationsRead: () =>
    requestJson<{ ok: boolean; notifications: AppNotification[] }>(
      '/api/notifications/read-all',
      { method: 'POST' }
    ),
};

export function uploadVideoWithProgress(
  formData: FormData,
  onProgress: (percent: number) => void
): Promise<{ videoId: string; privacyStatus: string; publishAt: string | null }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/youtube/upload');
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || '{}') as {
          error?: string;
          videoId?: string;
          privacyStatus?: string;
          publishAt?: string | null;
        };
        if (xhr.status >= 200 && xhr.status < 300 && parsed.videoId) {
          resolve({
            videoId: parsed.videoId,
            privacyStatus: parsed.privacyStatus ?? 'private',
            publishAt: parsed.publishAt ?? null,
          });
        } else {
          reject(new Error(parsed.error || `Upload failed (${xhr.status})`));
        }
      } catch {
        reject(new Error(`Upload failed (${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error('Network error while uploading video.'));
    xhr.send(formData);
  });
}

export function formatCompactNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return new Intl.NumberFormat('en-US', {
    notation: value >= 10000 ? 'compact' : 'standard',
    maximumFractionDigits: 1,
  }).format(value);
}

export function formatExactNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return new Intl.NumberFormat('en-US').format(value);
}

export function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
