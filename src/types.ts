export type LanguageOption = 'Hindi' | 'Marathi' | 'English' | 'Hindi-Marathi Mix';

export type DramaCategory =
  | 'Saas-Bahu Drama'
  | 'Family Drama'
  | 'Emotional Story'
  | 'Revenge Story'
  | 'Love & Relationship'
  | 'Suspense & Thriller'
  | 'Short Cinematic Drama'
  | 'AI-Generated Drama';

export type VideoDurationOption =
  | '30 seconds'
  | '50 seconds'
  | '60 seconds'
  | '90 seconds'
  | 'Long-form (8-12 min)';

export type PrivacyStatus = 'private' | 'unlisted' | 'public';

export type WorkflowStatus =
  | 'not_started'
  | 'in_progress'
  | 'waiting_for_approval'
  | 'completed'
  | 'failed';

export interface AuthStatus {
  connected: boolean;
  oauthConfigured: boolean;
  geminiConfigured: boolean;
  callbackUrl: string;
  channelId: string | null;
  channelTitle: string | null;
  channelCustomUrl: string | null;
  channelThumbnail: string | null;
  updatedAt: string | null;
}

export interface YouTubeVideoItem {
  id: string;
  title: string;
  description: string;
  publishedAt: string;
  thumbnailUrl: string;
  privacyStatus: string;
  durationSeconds: number;
  durationLabel: string;
  isShort: boolean;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  tags: string[];
}

export interface DailyAnalyticsPoint {
  date: string;
  views: number;
  estimatedMinutesWatched: number;
  subscribersGained: number;
  subscribersLost: number;
  averageViewDuration: number;
  averageViewPercentage: number;
}

export interface ChannelOverviewResponse {
  connected: boolean;
  oauthConfigured: boolean;
  channel: {
    id: string;
    title: string;
    description: string;
    customUrl: string;
    thumbnailUrl: string;
    subscriberCount: number;
    viewCount: number;
    videoCount: number;
    publishedAt: string;
  } | null;
  analyticsAvailable: boolean;
  analyticsNote: string | null;
  last7DaysViews: number | null;
  last28DaysViews: number | null;
  last28DaysSubscribersGained: number | null;
  last28DaysSubscribersLost: number | null;
  last28DaysWatchTimeMinutes: number | null;
  averageViewDurationSeconds: number | null;
  averageViewPercentage: number | null;
  dailySeries: DailyAnalyticsPoint[];
  topVideos: YouTubeVideoItem[];
  recentVideos: YouTubeVideoItem[];
  allVideos: YouTubeVideoItem[];
}

export interface StoryCharacter {
  name: string;
  role: string;
  age: string;
  appearance: string;
  wardrobe: string;
  personality: string;
}

export interface StoryScene {
  sceneNumber: number;
  title: string;
  durationSeconds: number;
  location: string;
  lighting: string;
  cameraAngle: string;
  action: string;
  dialogue: string;
  googleFlowPrompt: string;
}

export interface DramaStory {
  id: number;
  title: string;
  language: string;
  category: string;
  duration: string;
  sceneCount: number;
  mood: string;
  endingType: string;
  targetAudience: string;
  concept: string;
  hook: string;
  endingSummary: string;
  characters: StoryCharacter[];
  scenes: StoryScene[];
  scriptText: string;
  thumbnailPrompt: string;
  youtubeMetadata: {
    titles: string[];
    description: string;
    tags: string[];
    hashtags: string[];
  };
  status: 'draft' | 'approved' | 'produced';
  createdAt: string;
}

export interface SeoTitleSuggestion {
  title: string;
  angle: string;
  clarityScoreNote: string;
  curiosityHook: string;
}

export interface SeoPack {
  id: number;
  topic: string;
  category: string;
  language: string;
  format: string;
  titles: SeoTitleSuggestion[];
  abTitles: string[];
  description: string;
  tags: string[];
  hashtags: string[];
  thumbnailText: string[];
  keywords: string[];
  disclaimer: string;
  createdAt: string;
}

export interface ThumbnailConcept {
  id: number;
  title: string;
  aspectRatio: '16:9' | '9:16';
  category: string;
  language: string;
  overlayText: string;
  expression: string;
  composition: string;
  colors: string[];
  background: string;
  aiPrompt: string;
  previewPreset: 'family' | 'thriller' | 'custom';
  createdAt: string;
}

export interface CalendarEntry {
  id: number;
  title: string;
  description: string;
  tags: string[];
  hashtags: string[];
  category: string;
  language: string;
  privacyStatus: PrivacyStatus;
  scheduledFor: string;
  youtubeVideoId: string | null;
  youtubeScheduledActive: boolean;
  approvalStatus: 'pending_approval' | 'approved' | 'published' | 'draft';
  storyId: number | null;
  notes: string;
  createdAt: string;
}

export interface ContentPlanItem {
  id: number;
  weekLabel: string;
  topic: string;
  category: string;
  language: string;
  format: 'Shorts' | 'Long-form';
  recommendedDay: string;
  hookSuggestion: string;
  retentionTip: string;
  rationale: string;
  status: 'pending' | 'approved' | 'rejected' | 'completed';
  createdAt: string;
}

export interface AutomationWorkflow {
  id: number;
  key: string;
  name: string;
  description: string;
  requiresApproval: boolean;
  status: WorkflowStatus;
  lastRunAt: string | null;
  lastOutputSummary: string | null;
  lastError: string | null;
}

export interface AutomationRun {
  id: number;
  workflowKey: string;
  status: WorkflowStatus;
  summary: string;
  payload: unknown;
  createdAt: string;
}

export interface ChannelSettings {
  channelName: string;
  defaultLanguage: LanguageOption;
  defaultPrivacy: PrivacyStatus;
  weeklyTargetVideos: number;
  preferredCategories: DramaCategory[];
  notifyApprovalRequired: boolean;
  notifyWeeklyReport: boolean;
  notifyUploadStatus: boolean;
  updatedAt: string;
}

export interface AppNotification {
  id: number;
  title: string;
  message: string;
  type: 'info' | 'approval' | 'success' | 'warning';
  isRead: boolean;
  actionTab: string | null;
  createdAt: string;
}

export interface YouTubeCommentItem {
  threadId: string;
  topLevelCommentId: string;
  videoId: string;
  videoTitle: string;
  authorDisplayName: string;
  authorProfileImageUrl: string;
  textOriginal: string;
  likeCount: number;
  publishedAt: string;
  totalReplyCount: number;
}
