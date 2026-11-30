import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  Bell,
  CalendarClock,
  CheckCircle2,
  Clapperboard,
  Compass,
  Image as ImageIcon,
  LayoutDashboard,
  Link2,
  Menu,
  MessageSquare,
  SearchCheck,
  Settings,
  Upload,
  Workflow,
  X,
} from 'lucide-react';
import type {
  AppNotification,
  AuthStatus,
  ChannelOverviewResponse,
  ChannelSettings,
  DramaStory,
} from './types';
import { api } from './lib/api';
import { OverviewPage } from './components/OverviewPage';
import { StoryStudioPage } from './components/StoryStudioPage';
import { TitleSeoPage } from './components/TitleSeoPage';
import { ThumbnailStudioPage } from './components/ThumbnailStudioPage';
import { UploadManagerPage } from './components/UploadManagerPage';
import { AnalyticsPage } from './components/AnalyticsPage';
import { StrategyPage } from './components/StrategyPage';
import { CommentsPage } from './components/CommentsPage';
import { AutomationPage } from './components/AutomationPage';
import { SettingsPage } from './components/SettingsPage';

type NavTabId =
  | 'overview'
  | 'story-studio'
  | 'title-seo'
  | 'thumbnail-studio'
  | 'upload-manager'
  | 'analytics'
  | 'strategy'
  | 'comments'
  | 'automation'
  | 'settings';

const NAV_ITEMS: Array<{ id: NavTabId; label: string; Icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Dashboard', Icon: LayoutDashboard },
  { id: 'story-studio', label: 'AI Story Studio', Icon: Clapperboard },
  { id: 'title-seo', label: 'Title & SEO', Icon: SearchCheck },
  { id: 'thumbnail-studio', label: 'Thumbnail Studio', Icon: ImageIcon },
  { id: 'upload-manager', label: 'Upload & Calendar', Icon: Upload },
  { id: 'analytics', label: 'Analytics & Insights', Icon: BarChart3 },
  { id: 'strategy', label: 'Content Strategy', Icon: Compass },
  { id: 'comments', label: 'Comments', Icon: MessageSquare },
  { id: 'automation', label: 'Automation Center', Icon: Workflow },
  { id: 'settings', label: 'Settings', Icon: Settings },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTabId>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const [authStatus, setAuthStatus] = useState<AuthStatus>({
    connected: false,
    oauthConfigured: false,
    geminiConfigured: false,
    callbackUrl: '',
    channelId: null,
    channelTitle: null,
    channelCustomUrl: null,
    channelThumbnail: null,
    updatedAt: null,
  });
  const [overview, setOverview] = useState<ChannelOverviewResponse | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [settings, setSettings] = useState<ChannelSettings | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [toast, setToast] = useState<{ message: string; isError: boolean } | null>(null);

  // Cross-module handoff state
  const [storyPremiseSeed, setStoryPremiseSeed] = useState<string>('');
  const [seoSeed, setSeoSeed] = useState<{
    topic: string;
    category: string;
    language: string;
  } | null>(null);
  const [thumbSeed, setThumbSeed] = useState<{
    title: string;
    category: string;
    language: string;
  } | null>(null);
  const [uploadSeed, setUploadSeed] = useState<{
    title: string;
    description: string;
    tags: string[];
  } | null>(null);

  const notify = useCallback((message: string, isError = false) => {
    setToast({ message, isError });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  const loadNotifications = useCallback(() => {
    api
      .getNotifications()
      .then((res) => setNotifications(res.notifications))
      .catch(() => {});
  }, []);

  const refreshChannelData = useCallback(async () => {
    setLoadingOverview(true);
    try {
      const [statusRes, overviewRes, settingsRes] = await Promise.all([
        api.getAuthStatus(),
        api.getChannelOverview(),
        api.getSettings(),
      ]);
      setAuthStatus(statusRes);
      setOverview(overviewRes);
      setSettings(settingsRes.settings);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load channel data.', true);
    } finally {
      setLoadingOverview(false);
    }
  }, [notify]);

  useEffect(() => {
    refreshChannelData();
    loadNotifications();
  }, [refreshChannelData, loadNotifications]);

  // Listen for OAuth popup postMessage completion
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const origin = event.origin;
      if (
        !origin.endsWith('.run.app') &&
        !origin.includes('localhost') &&
        origin !== window.location.origin
      ) {
        return;
      }
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        notify('YouTube account connected successfully.');
        refreshChannelData();
        loadNotifications();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        notify(`YouTube authorization failed: ${event.data?.error ?? 'Cancelled'}`, true);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [notify, refreshChannelData, loadNotifications]);

  const handleConnectYouTube = async () => {
    try {
      const { url } = await api.getYouTubeAuthUrl();
      const popup = window.open(url, 'hm_youtube_oauth', 'width=600,height=720');
      if (!popup) {
        notify('Popup blocked by browser. Please allow popups for this site.', true);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to start YouTube OAuth.', true);
      setActiveTab('settings');
    }
  };

  const handleDisconnectYouTube = async () => {
    try {
      await api.disconnectYouTube();
      notify('Disconnected YouTube channel.');
      refreshChannelData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Disconnect failed.', true);
    }
  };

  const handleStageStoryInCalendar = async (story: DramaStory) => {
    try {
      const nextDate = new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 16);
      await api.createCalendarEntry({
        title: story.youtubeMetadata.titles[0] ?? story.title,
        description: story.youtubeMetadata.description,
        tags: story.youtubeMetadata.tags,
        hashtags: story.youtubeMetadata.hashtags,
        category: story.category,
        language: story.language,
        privacyStatus: 'private',
        scheduledFor: nextDate,
        youtubeVideoId: null,
        youtubeScheduledActive: false,
        approvalStatus: 'pending_approval',
        storyId: story.id,
        notes: 'Staged from AI Story Studio (defaults to Private).',
      });
      notify(`Staged "${story.title}" in Publishing Calendar as Private.`);
      setActiveTab('upload-manager');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to stage story.', true);
    }
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const activeNavLabel = NAV_ITEMS.find((i) => i.id === activeTab)?.label ?? 'Dashboard';

  const SidebarContent = (
    <div className="flex flex-col h-full">
      <div className="px-5 py-5 border-b border-white/[0.06] flex items-center gap-3">
        <img
          src="/src/assets/images/hm_drama_avatar_1796035577111.jpg"
          alt="HM Drama"
          referrerPolicy="no-referrer"
          className="w-9 h-9 rounded-lg object-cover border border-white/10 shrink-0"
        />
        <div className="min-w-0">
          <div className="text-sm font-semibold text-white truncate">
            {settings?.channelName || 'HM Drama'}
          </div>
          <div className="text-[11px] text-slate-400 truncate">AI Growth Bot</div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                active
                  ? 'bg-indigo-600/20 text-white border border-indigo-500/30'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] border border-transparent'
              }`}
            >
              <item.Icon className={`w-4 h-4 shrink-0 ${active ? 'text-indigo-400' : ''}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/[0.06] text-xs">
        <div className="text-slate-400">YouTube Status</div>
        <div className="mt-1 font-medium text-white truncate">
          {authStatus.connected ? authStatus.channelTitle : 'Not connected'}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#090A0F] text-slate-100 flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 bg-[#11131C] border-r border-white/[0.08] sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-[#11131C] border-r border-white/10 h-full z-10">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation"
              className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-14 bg-[#090A0F]/90 backdrop-blur border-b border-white/[0.08] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 text-slate-300 hover:text-white rounded-lg bg-[#11131C] border border-white/10"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="text-xs sm:text-sm font-medium text-slate-400 truncate">
              <span className="text-white">{settings?.channelName || 'HM Drama'}</span>
              <span className="mx-2 text-slate-600">/</span>
              <span className="text-slate-200">{activeNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Notifications Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotificationsOpen((prev) => !prev)}
                aria-label="Notifications"
                className="relative p-2 text-slate-300 hover:text-white bg-[#11131C] border border-white/10 rounded-lg transition-colors"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 px-1.5 min-w-[18px] h-[18px] rounded-full bg-indigo-600 text-[10px] font-mono text-white flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-[#11131C] border border-white/15 rounded-xl shadow-2xl p-4 z-50">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-semibold text-white">Notifications</span>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await api.markAllNotificationsRead();
                        setNotifications(res.notifications);
                      }}
                      className="text-[11px] text-indigo-400 hover:text-indigo-300"
                    >
                      Mark all read
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4 text-center">No notifications yet.</p>
                  ) : (
                    <div className="divide-y divide-white/[0.06] max-h-72 overflow-y-auto">
                      {notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            if (n.actionTab) {
                              setActiveTab(n.actionTab as NavTabId);
                            }
                            setNotificationsOpen(false);
                          }}
                          className="w-full text-left py-2.5 hover:bg-white/[0.03] px-1 rounded transition-colors"
                        >
                          <div className="text-xs font-medium text-white flex items-center justify-between gap-2">
                            <span className="truncate">{n.title}</span>
                            {!n.isRead && (
                              <span className="text-[10px] text-indigo-400 shrink-0">New</span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">
                            {n.message}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              aria-label="Open Settings"
              className="p-2 text-slate-300 hover:text-white bg-[#11131C] border border-white/10 rounded-lg transition-colors"
            >
              <Settings className="w-4 h-4" />
            </button>

            {authStatus.connected ? (
              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                className="flex items-center gap-2 pl-2 pr-3 py-1.5 bg-[#11131C] border border-white/10 rounded-lg text-xs text-white hover:border-white/20 whitespace-nowrap shrink-0"
              >
                <img
                  src={
                    authStatus.channelThumbnail ||
                    '/src/assets/images/hm_drama_avatar_1796035577111.jpg'
                  }
                  alt={authStatus.channelTitle || 'HM Drama'}
                  referrerPolicy="no-referrer"
                  className="w-5 h-5 rounded object-cover"
                />
                <span className="hidden sm:inline">{authStatus.channelTitle}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleConnectYouTube}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-500 transition-colors whitespace-nowrap shrink-0"
              >
                <Link2 className="w-3.5 h-3.5" />
                Connect YouTube
              </button>
            )}
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1320px] w-full mx-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
            >
              {activeTab === 'overview' && (
                <OverviewPage
                  authStatus={authStatus}
                  overview={overview}
                  loading={loadingOverview}
                  onRefresh={refreshChannelData}
                  onConnectYouTube={handleConnectYouTube}
                  onNavigate={(tab) => setActiveTab(tab as NavTabId)}
                />
              )}

              {activeTab === 'story-studio' && (
                <StoryStudioPage
                  defaultLanguage={settings?.defaultLanguage ?? 'Hindi'}
                  initialPremise={storyPremiseSeed}
                  onNotify={notify}
                  onSendToSeo={(topic, category, language) => {
                    setSeoSeed({ topic, category, language });
                    setActiveTab('title-seo');
                  }}
                  onSendToThumbnail={(title, category, language) => {
                    setThumbSeed({ title, category, language });
                    setActiveTab('thumbnail-studio');
                  }}
                  onSendToCalendar={handleStageStoryInCalendar}
                />
              )}

              {activeTab === 'title-seo' && (
                <TitleSeoPage
                  defaultLanguage={settings?.defaultLanguage ?? 'Hindi'}
                  initialContext={seoSeed}
                  onNotify={notify}
                  onApplyToUpload={(title, description, tags) => {
                    setUploadSeed({ title, description, tags });
                    setActiveTab('upload-manager');
                  }}
                />
              )}

              {activeTab === 'thumbnail-studio' && (
                <ThumbnailStudioPage
                  defaultLanguage={settings?.defaultLanguage ?? 'Hindi'}
                  initialContext={thumbSeed}
                  onNotify={notify}
                />
              )}

              {activeTab === 'upload-manager' && (
                <UploadManagerPage
                  authStatus={authStatus}
                  initialDraft={uploadSeed}
                  onNotify={notify}
                  onConnectYouTube={handleConnectYouTube}
                  onRefreshChannel={refreshChannelData}
                />
              )}

              {activeTab === 'analytics' && (
                <AnalyticsPage
                  overview={overview}
                  onConnectYouTube={handleConnectYouTube}
                  onNotify={notify}
                />
              )}

              {activeTab === 'strategy' && (
                <StrategyPage
                  onNotify={notify}
                  onSendToStoryStudio={(premise) => {
                    setStoryPremiseSeed(premise);
                    setActiveTab('story-studio');
                  }}
                />
              )}

              {activeTab === 'comments' && (
                <CommentsPage
                  authStatus={authStatus}
                  onConnectYouTube={handleConnectYouTube}
                  onNotify={notify}
                />
              )}

              {activeTab === 'automation' && (
                <AutomationPage
                  onNotify={notify}
                  onRefreshNotifications={loadNotifications}
                />
              )}

              {activeTab === 'settings' && (
                <SettingsPage
                  authStatus={authStatus}
                  settings={settings}
                  onSettingsUpdated={(s) => setSettings(s)}
                  onConnectYouTube={handleConnectYouTube}
                  onDisconnectYouTube={handleDisconnectYouTube}
                  onNotify={notify}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Floating Feedback Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-xl border text-xs flex items-center gap-2.5 shadow-xl ${
            toast.isError
              ? 'bg-[#1D1216] border-red-500/30 text-red-200'
              : 'bg-[#11131C] border-indigo-500/30 text-slate-100'
          }`}
        >
          {toast.isError ? (
            <CalendarClock className="w-4 h-4 text-red-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
