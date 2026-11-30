import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar as CalendarIcon,
  CheckCircle2,
  Edit3,
  Film,
  Loader2,
  Lock,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AuthStatus,
  CalendarEntry,
  PrivacyStatus,
  YouTubeVideoItem,
} from '../types';
import { api, formatDateShort, uploadVideoWithProgress } from '../lib/api';

interface UploadManagerPageProps {
  authStatus: AuthStatus;
  initialDraft?: {
    title: string;
    description: string;
    tags: string[];
  } | null;
  onNotify: (msg: string, isError?: boolean) => void;
  onConnectYouTube: () => void;
  onRefreshChannel: () => void;
}

export function UploadManagerPage({
  authStatus,
  initialDraft,
  onNotify,
  onConnectYouTube,
  onRefreshChannel,
}: UploadManagerPageProps) {
  const [activeSubTab, setActiveSubTab] = useState<'upload' | 'calendar' | 'catalog'>('upload');

  // Upload Form State — strictly defaults privacy to 'private'
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [title, setTitle] = useState(initialDraft?.title ?? '');
  const [description, setDescription] = useState(initialDraft?.description ?? '');
  const [tagsInput, setTagsInput] = useState((initialDraft?.tags ?? []).join(', '));
  const [hashtagsInput, setHashtagsInput] = useState('#HMDrama #HindiDrama #Shorts');
  const [privacyStatus, setPrivacyStatus] = useState<PrivacyStatus>('private');
  const [madeForKids, setMadeForKids] = useState(false);
  const [useScheduledPublish, setUseScheduledPublish] = useState(false);
  const [scheduledPublishAt, setScheduledPublishAt] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [lastUploadResult, setLastUploadResult] = useState<{
    videoId: string;
    privacyStatus: string;
    publishAt: string | null;
  } | null>(null);

  // Calendar State
  const [entries, setEntries] = useState<CalendarEntry[]>([]);
  const [newPlanTitle, setNewPlanTitle] = useState('');
  const [newPlanDate, setNewPlanDate] = useState('');
  const [newPlanCategory, setNewPlanCategory] = useState('Saas-Bahu Drama');
  const [newPlanLanguage, setNewPlanLanguage] = useState('Hindi');

  // Existing Videos Metadata Editor State
  const [videos, setVideos] = useState<YouTubeVideoItem[]>([]);
  const [editingVideo, setEditingVideo] = useState<YouTubeVideoItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editTags, setEditTags] = useState('');
  const [editPrivacy, setEditPrivacy] = useState<PrivacyStatus>('private');
  const [savingMeta, setSavingMeta] = useState(false);

  useEffect(() => {
    if (initialDraft) {
      setTitle(initialDraft.title);
      setDescription(initialDraft.description);
      setTagsInput(initialDraft.tags.join(', '));
      setActiveSubTab('upload');
    }
  }, [initialDraft]);

  const loadCalendar = () => {
    api
      .getCalendar()
      .then((res) => setEntries(res.entries))
      .catch((err) => onNotify(err.message, true));
  };

  const loadVideos = () => {
    if (!authStatus.connected) return;
    api
      .getChannelVideos()
      .then((res) => setVideos(res.videos))
      .catch((err) => onNotify(err.message, true));
  };

  useEffect(() => {
    loadCalendar();
  }, []);

  useEffect(() => {
    loadVideos();
  }, [authStatus.connected]);

  const handleOpenConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!authStatus.connected) {
      onNotify('Connect your YouTube channel before uploading.', true);
      return;
    }
    if (!videoFile) {
      onNotify('Select a video file first.', true);
      return;
    }
    if (!title.trim()) {
      onNotify('Enter a video title.', true);
      return;
    }
    if (useScheduledPublish && privacyStatus !== 'private') {
      onNotify(
        'YouTube scheduled publishing requires privacy to be set to Private until the scheduled time.',
        true
      );
      return;
    }
    setConfirmOpen(true);
  };

  const executeUpload = async () => {
    if (!videoFile) return;
    setConfirmOpen(false);
    setUploading(true);
    setUploadProgress(0);
    setLastUploadResult(null);

    try {
      const formData = new FormData();
      formData.append('video', videoFile);
      if (thumbnailFile) {
        formData.append('thumbnail', thumbnailFile);
      }
      const fullDescription = [description.trim(), hashtagsInput.trim()].filter(Boolean).join('\n\n');
      formData.append('title', title.trim());
      formData.append('description', fullDescription);
      formData.append('tags', tagsInput);
      formData.append('privacyStatus', privacyStatus);
      formData.append('madeForKids', madeForKids ? 'true' : 'false');
      formData.append('confirmedByUser', 'true');
      if (useScheduledPublish && scheduledPublishAt) {
        formData.append('scheduledPublishAt', scheduledPublishAt);
      }

      const res = await uploadVideoWithProgress(formData, setUploadProgress);
      setLastUploadResult(res);
      onNotify(`Uploaded "${title}" to YouTube (${res.privacyStatus}).`);
      onRefreshChannel();
      loadVideos();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Upload failed.', true);
    } finally {
      setUploading(false);
    }
  };

  const handleAddCalendarPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlanTitle.trim() || !newPlanDate) {
      onNotify('Enter a title and target date/time for the planner.', true);
      return;
    }
    try {
      const { entry } = await api.createCalendarEntry({
        title: newPlanTitle.trim(),
        description: '',
        tags: [],
        hashtags: ['#HMDrama'],
        category: newPlanCategory,
        language: newPlanLanguage,
        privacyStatus: 'private',
        scheduledFor: newPlanDate,
        youtubeVideoId: null,
        youtubeScheduledActive: false,
        approvalStatus: 'pending_approval',
        storyId: null,
        notes: 'Planned locally in HM Drama Publishing Calendar.',
      });
      setEntries((prev) => [...prev, entry]);
      setNewPlanTitle('');
      setNewPlanDate('');
      onNotify('Added slot to Publishing Calendar (defaults to Private).');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to add calendar item.', true);
    }
  };

  const handleApproveEntry = async (entry: CalendarEntry) => {
    try {
      const { entry: updated } = await api.updateCalendarEntry(entry.id, {
        approvalStatus: entry.approvalStatus === 'approved' ? 'pending_approval' : 'approved',
      });
      setEntries((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Update failed.', true);
    }
  };

  const handleLoadEntryIntoUpload = (entry: CalendarEntry) => {
    setTitle(entry.title);
    setDescription(entry.description);
    setTagsInput(entry.tags.join(', '));
    setHashtagsInput(entry.hashtags.join(' '));
    setPrivacyStatus('private'); // Always default to Private for safety
    if (entry.scheduledFor) {
      setScheduledPublishAt(entry.scheduledFor);
    }
    setActiveSubTab('upload');
    onNotify('Loaded calendar plan into Upload Manager (Privacy set to Private).');
  };

  const handleSaveExistingMetadata = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVideo) return;
    setSavingMeta(true);
    try {
      await api.updateVideoMetadata(editingVideo.id, {
        title: editTitle,
        description: editDesc,
        tags: editTags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        privacyStatus: editPrivacy,
      });
      onNotify(`Updated YouTube metadata for "${editTitle}".`);
      setEditingVideo(null);
      loadVideos();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update video metadata.', true);
    } finally {
      setSavingMeta(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-white tracking-tight">
            Upload & Publishing Manager
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Upload videos safely with Private defaults, manage your publishing calendar, and update
            YouTube video metadata.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#11131C] border border-white/[0.08] rounded-lg shrink-0">
          {(
            [
              { id: 'upload', label: 'Upload Video' },
              { id: 'calendar', label: `Calendar (${entries.length})` },
              { id: 'catalog', label: 'Edit Channel Videos' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveSubTab(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeSubTab === t.id
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Upload Video Tab */}
      {activeSubTab === 'upload' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleOpenConfirm}
            className="lg:col-span-8 bg-[#11131C] border border-white/[0.08] rounded-xl p-6 space-y-5"
          >
            {!authStatus.connected && (
              <div className="flex items-center justify-between gap-4 bg-amber-500/10 border border-amber-500/20 rounded-lg p-3.5 text-xs text-amber-200">
                <span>
                  Connect your YouTube channel to upload videos directly via YouTube Data API v3.
                </span>
                <button
                  type="button"
                  onClick={onConnectYouTube}
                  className="px-3 py-1.5 bg-indigo-600 text-white rounded-md font-medium whitespace-nowrap shrink-0"
                >
                  Connect Now
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Video File (MP4 / MOV / WebM)
                </label>
                <input
                  type="file"
                  accept="video/*"
                  onChange={(e) => setVideoFile(e.target.files?.[0] ?? null)}
                  className="w-full text-xs text-slate-300 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-[#171925] file:text-indigo-300 hover:file:bg-[#1E2130] bg-[#090A0F] border border-white/10 rounded-lg p-1.5"
                />
                {videoFile && (
                  <p className="text-[11px] text-slate-400 mt-1 font-mono">
                    {videoFile.name} · {(videoFile.size / (1024 * 1024)).toFixed(1)} MB
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Custom Thumbnail Image (Optional)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setThumbnailFile(e.target.files?.[0] ?? null)}
                  className="w-full text-xs text-slate-300 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-[#171925] file:text-indigo-300 hover:file:bg-[#1E2130] bg-[#090A0F] border border-white/10 rounded-lg p-1.5"
                />
                {thumbnailFile && (
                  <p className="text-[11px] text-slate-400 mt-1 font-mono">{thumbnailFile.name}</p>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Video Title ({title.length}/100)
              </label>
              <input
                type="text"
                maxLength={100}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter clickable, accurate title for your HM Drama video..."
                className="w-full bg-[#171925] border border-white/10 rounded-lg px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Description
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Write story synopsis, cast credits, and call-to-subscribe..."
                className="w-full bg-[#171925] border border-white/10 rounded-lg px-3.5 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Tags (comma-separated)
                </label>
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="Hindi Drama, HM Drama, Family Story"
                  className="w-full bg-[#171925] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Hashtags (appended to description)
                </label>
                <input
                  type="text"
                  value={hashtagsInput}
                  onChange={(e) => setHashtagsInput(e.target.value)}
                  className="w-full bg-[#171925] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/[0.06]">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Privacy Visibility (Defaults to Private)
                </label>
                <div className="grid grid-cols-3 gap-1 p-1 bg-[#171925] rounded-lg border border-white/[0.06]">
                  {(['private', 'unlisted', 'public'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPrivacyStatus(p)}
                      className={`py-1.5 text-xs font-medium capitalize rounded-md transition-colors ${
                        privacyStatus === p
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Audience Setting (COPPA)
                </label>
                <div className="grid grid-cols-2 gap-1 p-1 bg-[#171925] rounded-lg border border-white/[0.06]">
                  <button
                    type="button"
                    onClick={() => setMadeForKids(false)}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                      !madeForKids ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Not Made for Kids
                  </button>
                  <button
                    type="button"
                    onClick={() => setMadeForKids(true)}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                      madeForKids ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Made for Kids
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-[#171925] border border-white/[0.06] rounded-lg p-4 space-y-3">
              <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useScheduledPublish}
                  onChange={(e) => {
                    setUseScheduledPublish(e.target.checked);
                    if (e.target.checked) setPrivacyStatus('private');
                  }}
                  className="rounded border-white/20 accent-indigo-600"
                />
                <span>
                  Use official YouTube Scheduled Publish (`status.publishAt` while Private)
                </span>
              </label>

              {useScheduledPublish && (
                <div>
                  <input
                    type="datetime-local"
                    value={scheduledPublishAt}
                    onChange={(e) => setScheduledPublishAt(e.target.value)}
                    className="bg-[#11131C] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    YouTube requires videos with a scheduled publishAt timestamp to upload as
                    Private first.
                  </p>
                </div>
              )}
            </div>

            {uploading && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-slate-300 font-mono tabular-nums">
                  <span>Uploading to YouTube...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="w-full h-2 bg-[#171925] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-indigo-500 transition-all duration-200"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            {lastUploadResult && (
              <div className="flex items-center gap-2.5 text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-3.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Uploaded successfully! Video ID:{' '}
                  <span className="font-mono">{lastUploadResult.videoId}</span> · Visibility:{' '}
                  <span className="capitalize">{lastUploadResult.privacyStatus}</span>
                  {lastUploadResult.publishAt
                    ? ` · Scheduled for ${formatDateShort(lastUploadResult.publishAt)}`
                    : ''}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Lock className="w-3.5 h-3.5 text-slate-400" />
                <span>Requires explicit confirmation dialog before upload</span>
              </div>
              <button
                type="submit"
                disabled={uploading}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-500 transition-colors disabled:opacity-60"
              >
                {uploading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Upload className="w-4 h-4" />
                )}
                Review & Upload to YouTube
              </button>
            </div>
          </form>

          {/* Safety Rules Sidebar */}
          <div className="lg:col-span-4 bg-[#11131C] border border-white/[0.08] rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-white">Publishing Safeguards</h2>
            <div className="space-y-3 text-xs text-slate-400 leading-relaxed">
              <p>
                <span className="text-slate-200 font-medium">1. Private Default:</span> Every new
                video defaults to Private so you can inspect captions, thumbnail framing, and audio
                inside YouTube Studio before going live.
              </p>
              <p>
                <span className="text-slate-200 font-medium">2. Explicit Confirmation:</span> No
                file is transmitted to YouTube until you verify the target visibility in the
                confirmation modal.
              </p>
              <p>
                <span className="text-slate-200 font-medium">3. Scheduled Publishing:</span> Local
                Publishing Calendar dates are planning notes only unless you enable YouTube
                <span className="font-mono text-slate-300"> publishAt </span> during a real upload.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Publishing Calendar Tab */}
      {activeSubTab === 'calendar' && (
        <div className="space-y-6">
          <form
            onSubmit={handleAddCalendarPlan}
            className="bg-[#11131C] border border-white/[0.08] rounded-xl p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
          >
            <div className="md:col-span-4">
              <label className="block text-xs text-slate-400 mb-1.5">Planned Episode Title</label>
              <input
                type="text"
                value={newPlanTitle}
                onChange={(e) => setNewPlanTitle(e.target.value)}
                placeholder="E.g., Maa Ka Faisla — Part 2"
                className="w-full bg-[#171925] border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs text-slate-400 mb-1.5">Target Date & Time</label>
              <input
                type="datetime-local"
                value={newPlanDate}
                onChange={(e) => setNewPlanDate(e.target.value)}
                className="w-full bg-[#171925] border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs text-slate-400 mb-1.5">Category</label>
              <select
                value={newPlanCategory}
                onChange={(e) => setNewPlanCategory(e.target.value)}
                className="w-full bg-[#171925] border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
              >
                <option value="Saas-Bahu Drama">Saas-Bahu Drama</option>
                <option value="Family Drama">Family Drama</option>
                <option value="Emotional Story">Emotional Story</option>
                <option value="Suspense & Thriller">Suspense & Thriller</option>
              </select>
            </div>
            <div className="md:col-span-1">
              <label className="block text-xs text-slate-400 mb-1.5">Lang</label>
              <select
                value={newPlanLanguage}
                onChange={(e) => setNewPlanLanguage(e.target.value)}
                className="w-full bg-[#171925] border border-white/10 rounded-lg px-2 py-2 text-xs text-white"
              >
                <option value="Hindi">Hindi</option>
                <option value="Marathi">Marathi</option>
                <option value="English">English</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-500 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Plan
              </button>
            </div>
          </form>

          <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-6">
            <h2 className="text-base font-semibold text-white mb-4">
              Publishing Calendar (Planning Queue)
            </h2>
            {entries.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500">
                <CalendarIcon className="w-7 h-7 text-slate-600 mx-auto mb-2" />
                No planned releases yet. Add a release slot above or stage a script from AI Story
                Studio.
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {entries.map((entry) => (
                  <div
                    key={entry.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <div className="text-sm font-medium text-white">{entry.title}</div>
                      <div className="text-xs text-slate-400 mt-1 font-mono">
                        Target: {entry.scheduledFor.replace('T', ' ')} · {entry.language} ·{' '}
                        {entry.category} · Privacy: {entry.privacyStatus} · Status:{' '}
                        <span
                          className={
                            entry.approvalStatus === 'approved'
                              ? 'text-emerald-400'
                              : 'text-amber-400'
                          }
                        >
                          {entry.approvalStatus.replace('_', ' ')}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleApproveEntry(entry)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#171925] border border-white/10 rounded-lg hover:text-white whitespace-nowrap"
                      >
                        {entry.approvalStatus === 'approved' ? 'Approved' : 'Approve'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleLoadEntryIntoUpload(entry)}
                        className="px-3 py-1.5 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-500 whitespace-nowrap"
                      >
                        Prepare Upload
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.deleteCalendarEntry(entry.id);
                          setEntries((prev) => prev.filter((e) => e.id !== entry.id));
                        }}
                        className="p-1.5 text-slate-500 hover:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Existing Channel Catalog Editor Tab */}
      {activeSubTab === 'catalog' && (
        <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-6">
          <h2 className="text-base font-semibold text-white mb-4">
            Edit Uploaded YouTube Video Metadata
          </h2>
          {!authStatus.connected ? (
            <div className="py-10 text-center text-xs text-slate-400">
              Connect your YouTube account to inspect and update metadata on existing channel
              videos.
            </div>
          ) : videos.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              No uploaded videos found on this channel.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {videos.map((v) => (
                <div
                  key={v.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {v.thumbnailUrl ? (
                      <img
                        src={v.thumbnailUrl}
                        alt={v.title}
                        referrerPolicy="no-referrer"
                        className="w-20 h-11 rounded object-cover border border-white/10 shrink-0"
                      />
                    ) : (
                      <div className="w-20 h-11 rounded bg-[#171925] flex items-center justify-center shrink-0">
                        <Film className="w-4 h-4 text-slate-500" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{v.title}</p>
                      <p className="text-xs text-slate-400 font-mono">
                        {v.privacyStatus} · {v.durationLabel} · {v.viewCount} views
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingVideo(v);
                      setEditTitle(v.title);
                      setEditDesc(v.description);
                      setEditTags(v.tags.join(', '));
                      setEditPrivacy((v.privacyStatus as PrivacyStatus) || 'private');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#171925] border border-white/10 rounded-lg hover:text-white shrink-0"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit Metadata
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Explicit Upload Confirmation Modal */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-[#11131C] border border-white/15 rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-amber-300">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h3 className="text-base font-semibold text-white">Confirm YouTube Upload</h3>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              You are about to upload <span className="text-white font-medium">"{title}"</span> to
              channel <span className="text-white font-medium">{authStatus.channelTitle}</span>{' '}
              with visibility set to{' '}
              <span className="uppercase font-mono text-indigo-300">{privacyStatus}</span>.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="px-4 py-2 text-xs font-medium text-slate-300 bg-[#171925] rounded-lg hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeUpload}
                className="px-4 py-2 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-500"
              >
                Confirm & Upload Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Existing Video Metadata Modal */}
      {editingVideo && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveExistingMetadata}
            className="bg-[#11131C] border border-white/15 rounded-xl max-w-lg w-full p-6 space-y-4"
          >
            <h3 className="text-base font-semibold text-white">Update YouTube Video Metadata</h3>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Title</label>
              <input
                type="text"
                maxLength={100}
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full bg-[#171925] border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Description</label>
              <textarea
                rows={4}
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="w-full bg-[#171925] border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Tags</label>
                <input
                  type="text"
                  value={editTags}
                  onChange={(e) => setEditTags(e.target.value)}
                  className="w-full bg-[#171925] border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Visibility</label>
                <select
                  value={editPrivacy}
                  onChange={(e) => setEditPrivacy(e.target.value as PrivacyStatus)}
                  className="w-full bg-[#171925] border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                >
                  <option value="private">Private</option>
                  <option value="unlisted">Unlisted</option>
                  <option value="public">Public</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingVideo(null)}
                className="px-4 py-2 text-xs text-slate-300 bg-[#171925] rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingMeta}
                className="px-4 py-2 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-500 disabled:opacity-50"
              >
                {savingMeta ? 'Saving...' : 'Save to YouTube'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
