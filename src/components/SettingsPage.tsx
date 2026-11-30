import { useEffect, useState } from 'react';
import { CheckCircle2, Copy, Link2, Loader2, LogOut, Shield, Trash2 } from 'lucide-react';
import type { AuthStatus, ChannelSettings, DramaCategory, LanguageOption, PrivacyStatus } from '../types';
import { api } from '../lib/api';

interface SettingsPageProps {
  authStatus: AuthStatus;
  settings: ChannelSettings | null;
  onSettingsUpdated: (s: ChannelSettings) => void;
  onConnectYouTube: () => void;
  onDisconnectYouTube: () => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

const ALL_CATEGORIES: DramaCategory[] = [
  'Saas-Bahu Drama',
  'Family Drama',
  'Emotional Story',
  'Revenge Story',
  'Love & Relationship',
  'Suspense & Thriller',
  'Short Cinematic Drama',
  'AI-Generated Drama',
];

export function SettingsPage({
  authStatus,
  settings,
  onSettingsUpdated,
  onConnectYouTube,
  onDisconnectYouTube,
  onNotify,
}: SettingsPageProps) {
  const [channelName, setChannelName] = useState(settings?.channelName ?? 'HM Drama');
  const [defaultLanguage, setDefaultLanguage] = useState<LanguageOption>(
    settings?.defaultLanguage ?? 'Hindi'
  );
  const [defaultPrivacy, setDefaultPrivacy] = useState<PrivacyStatus>(
    settings?.defaultPrivacy ?? 'private'
  );
  const [weeklyTargetVideos, setWeeklyTargetVideos] = useState(
    settings?.weeklyTargetVideos ?? 4
  );
  const [preferredCategories, setPreferredCategories] = useState<DramaCategory[]>(
    settings?.preferredCategories ?? ['Saas-Bahu Drama', 'Family Drama']
  );
  const [notifyApprovalRequired, setNotifyApprovalRequired] = useState(
    settings?.notifyApprovalRequired ?? true
  );
  const [notifyWeeklyReport, setNotifyWeeklyReport] = useState(
    settings?.notifyWeeklyReport ?? true
  );
  const [notifyUploadStatus, setNotifyUploadStatus] = useState(
    settings?.notifyUploadStatus ?? true
  );

  const [saving, setSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (settings) {
      setChannelName(settings.channelName);
      setDefaultLanguage(settings.defaultLanguage);
      setDefaultPrivacy(settings.defaultPrivacy);
      setWeeklyTargetVideos(settings.weeklyTargetVideos);
      setPreferredCategories(settings.preferredCategories);
      setNotifyApprovalRequired(settings.notifyApprovalRequired);
      setNotifyWeeklyReport(settings.notifyWeeklyReport);
      setNotifyUploadStatus(settings.notifyUploadStatus);
    }
  }, [settings]);

  const toggleCategory = (cat: DramaCategory) => {
    setPreferredCategories((prev) => {
      if (prev.includes(cat)) {
        return prev.length > 1 ? prev.filter((c) => c !== cat) : prev;
      }
      return [...prev, cat];
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.updateSettings({
        channelName,
        defaultLanguage,
        defaultPrivacy,
        weeklyTargetVideos,
        preferredCategories,
        notifyApprovalRequired,
        notifyWeeklyReport,
        notifyUploadStatus,
      });
      onSettingsUpdated(res.settings);
      onNotify('Saved channel preferences.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save settings.', true);
    } finally {
      setSaving(false);
    }
  };

  const copyCallbackUrl = async () => {
    try {
      await navigator.clipboard.writeText(authStatus.callbackUrl);
      onNotify('Copied OAuth Redirect URI.');
    } catch {
      onNotify('Clipboard unavailable.', true);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-semibold text-white tracking-tight">Settings</h1>
        <p className="text-sm text-slate-400 mt-1">
          Manage YouTube OAuth connection, channel preferences, publishing defaults, and local
          workspace data.
        </p>
      </div>

      {/* YouTube Account Connection & OAuth Guide */}
      <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-white">YouTube Account Connection</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Official Google OAuth 2.0 (YouTube Data API v3 + YouTube Analytics API)
            </p>
          </div>

          {authStatus.connected ? (
            <button
              type="button"
              onClick={onDisconnectYouTube}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-red-300 bg-red-500/10 border border-red-500/20 rounded-lg hover:bg-red-500/20 shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              Disconnect Account
            </button>
          ) : (
            <button
              type="button"
              onClick={onConnectYouTube}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-500 shrink-0"
            >
              <Link2 className="w-3.5 h-3.5" />
              Connect YouTube Account
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="bg-[#171925] border border-white/[0.06] rounded-lg p-4">
            <div className="text-slate-400">Connection Status</div>
            <div className="mt-1.5 font-medium text-white flex items-center gap-2">
              {authStatus.connected ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>Connected to {authStatus.channelTitle}</span>
                </>
              ) : (
                <span className="text-amber-300">Not connected</span>
              )}
            </div>
          </div>

          <div className="bg-[#171925] border border-white/[0.06] rounded-lg p-4">
            <div className="text-slate-400">Server OAuth & AI Secrets</div>
            <div className="mt-1.5 space-y-1 text-slate-200">
              <div>
                Google OAuth Credentials:{' '}
                <span className={authStatus.oauthConfigured ? 'text-emerald-400' : 'text-amber-400'}>
                  {authStatus.oauthConfigured ? 'Configured on Server' : 'Missing Client ID / Secret'}
                </span>
              </div>
              <div>
                Gemini AI Secret:{' '}
                <span className={authStatus.geminiConfigured ? 'text-emerald-400' : 'text-amber-400'}>
                  {authStatus.geminiConfigured
                    ? 'Configured via Server Environment'
                    : 'Set GEMINI_API_KEY in Secrets'}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-[#171925] border border-white/[0.06] rounded-lg p-4 space-y-2.5 text-xs">
          <div className="font-semibold text-white flex items-center gap-2">
            <Shield className="w-4 h-4 text-indigo-400" />
            Google Cloud Console Setup Instructions
          </div>
          <ol className="list-decimal list-inside space-y-1.5 text-slate-300">
            <li>
              Enable <strong>YouTube Data API v3</strong> and <strong>YouTube Analytics API</strong>{' '}
              in Google Cloud Console.
            </li>
            <li>
              Create an <strong>OAuth 2.0 Web Application Client ID</strong> and register this exact
              Authorized Redirect URI:
            </li>
          </ol>
          <div className="flex items-center justify-between gap-2 bg-[#090A0F] border border-white/10 rounded px-3 py-2 font-mono text-[11px] text-indigo-300">
            <span className="truncate">{authStatus.callbackUrl}</span>
            <button
              type="button"
              onClick={copyCallbackUrl}
              className="text-slate-400 hover:text-white shrink-0"
              title="Copy Redirect URI"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-slate-400">
            3. Add <span className="font-mono text-slate-300">GOOGLE_CLIENT_ID</span> and{' '}
            <span className="font-mono text-slate-300">GOOGLE_CLIENT_SECRET</span> as server-side
            environment secrets (tokens remain strictly on the server in SQLite).
          </p>
        </div>
      </div>

      {/* Channel Preferences Form */}
      <form
        onSubmit={handleSave}
        className="bg-[#11131C] border border-white/[0.08] rounded-xl p-6 space-y-5"
      >
        <h2 className="text-base font-semibold text-white">Channel & Publishing Preferences</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Channel Display Name</label>
            <input
              type="text"
              value={channelName}
              onChange={(e) => setChannelName(e.target.value)}
              className="w-full bg-[#171925] border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Default Video Language</label>
            <select
              value={defaultLanguage}
              onChange={(e) => setDefaultLanguage(e.target.value as LanguageOption)}
              className="w-full bg-[#171925] border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
            >
              <option value="Hindi">Hindi</option>
              <option value="Marathi">Marathi</option>
              <option value="English">English</option>
              <option value="Hindi-Marathi Mix">Hindi-Marathi Mix</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">
              Default Upload Privacy (Recommended: Private)
            </label>
            <select
              value={defaultPrivacy}
              onChange={(e) => setDefaultPrivacy(e.target.value as PrivacyStatus)}
              className="w-full bg-[#171925] border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
            >
              <option value="private">Private (Recommended)</option>
              <option value="unlisted">Unlisted</option>
              <option value="public">Public</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">
              Weekly Upload Target (Videos/Week)
            </label>
            <input
              type="number"
              min={1}
              max={14}
              value={weeklyTargetVideos}
              onChange={(e) => setWeeklyTargetVideos(Number(e.target.value))}
              className="w-full bg-[#171925] border border-white/10 rounded-lg px-3 py-2 text-xs text-white font-mono"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs text-slate-400 mb-2">
            Focus Drama Categories (Used by AI Strategy & Automation)
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {ALL_CATEGORIES.map((cat) => {
              const active = preferredCategories.includes(cat);
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => toggleCategory(cat)}
                  className={`px-3 py-2 text-xs text-left rounded-lg border transition-colors ${
                    active
                      ? 'bg-indigo-600/20 border-indigo-500/40 text-white'
                      : 'bg-[#171925] border-white/[0.06] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2 pt-2 border-t border-white/[0.06] text-xs text-slate-300">
          <div className="text-slate-400 font-medium mb-1">Notification Preferences</div>
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={notifyApprovalRequired}
              onChange={(e) => setNotifyApprovalRequired(e.target.checked)}
              className="accent-indigo-600"
            />
            Notify when AI workflows pause for creator approval
          </label>
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={notifyWeeklyReport}
              onChange={(e) => setNotifyWeeklyReport(e.target.checked)}
              className="accent-indigo-600"
            />
            Notify when weekly growth reports are generated
          </label>
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={notifyUploadStatus}
              onChange={(e) => setNotifyUploadStatus(e.target.checked)}
              className="accent-indigo-600"
            />
            Notify on YouTube upload completions
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-500 disabled:opacity-50"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Save Settings
          </button>
        </div>
      </form>

      {/* Data & Account Settings */}
      <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-white">Local Studio Data</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Clear saved stories, SEO packs, thumbnail concepts, strategy plans, and calendar drafts
            stored in local SQLite.
          </p>
        </div>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-300 bg-red-500/10 border border-red-500/20 rounded-lg hover:bg-red-500/20 shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Local Drafts
          </button>
        ) : (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="px-3 py-2 text-xs text-slate-300 bg-[#171925] rounded-lg"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={async () => {
                await api.resetLocalStudioData();
                setConfirmReset(false);
                onNotify('Cleared local studio drafts and workflow history.');
              }}
              className="px-3 py-2 text-xs font-medium text-white bg-red-600 rounded-lg hover:bg-red-500"
            >
              Confirm Clear
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
