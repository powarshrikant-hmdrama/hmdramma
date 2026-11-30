import { useEffect, useState } from 'react';
import { Link2, Loader2, MessageSquare, RefreshCw, Send, Sparkles } from 'lucide-react';
import type { AuthStatus, YouTubeCommentItem, YouTubeVideoItem } from '../types';
import { api, formatDateShort } from '../lib/api';

interface CommentsPageProps {
  authStatus: AuthStatus;
  onConnectYouTube: () => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function CommentsPage({ authStatus, onConnectYouTube, onNotify }: CommentsPageProps) {
  const [videos, setVideos] = useState<YouTubeVideoItem[]>([]);
  const [selectedVideoId, setSelectedVideoId] = useState<string>('');
  const [comments, setComments] = useState<YouTubeCommentItem[]>([]);
  const [loading, setLoading] = useState(false);

  const [replyLang, setReplyLang] = useState<'Hindi' | 'Marathi' | 'English'>('Hindi');
  const [draftReplies, setDraftReplies] = useState<Record<string, string>>({});
  const [generatingFor, setGeneratingFor] = useState<string | null>(null);
  const [postingFor, setPostingFor] = useState<string | null>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<{
    questions: string[];
    feedbackThemes: string[];
    audienceInterests: string[];
    nextEpisodeIdeasFromComments: string[];
  } | null>(null);

  const loadComments = async (vid?: string) => {
    if (!authStatus.connected) return;
    setLoading(true);
    try {
      const res = await api.getComments(vid || undefined);
      setComments(res.comments);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load comments.', true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authStatus.connected) return;
    api
      .getChannelVideos()
      .then((res) => setVideos(res.videos))
      .catch(() => {});
    loadComments();
  }, [authStatus.connected]);

  const handleSuggestReply = async (c: YouTubeCommentItem) => {
    setGeneratingFor(c.topLevelCommentId);
    try {
      const { reply } = await api.suggestCommentReply({
        videoTitle: c.videoTitle,
        authorName: c.authorDisplayName,
        commentText: c.textOriginal,
        replyLanguage: replyLang,
      });
      setDraftReplies((prev) => ({ ...prev, [c.topLevelCommentId]: reply }));
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Reply draft failed.', true);
    } finally {
      setGeneratingFor(null);
    }
  };

  const handleApproveAndPost = async (c: YouTubeCommentItem) => {
    const text = (draftReplies[c.topLevelCommentId] ?? '').trim();
    if (!text) {
      onNotify('Write or generate a reply before posting.', true);
      return;
    }
    setPostingFor(c.topLevelCommentId);
    try {
      await api.postCommentReply(c.topLevelCommentId, text);
      onNotify(`Posted reply to ${c.authorDisplayName} on YouTube.`);
      setDraftReplies((prev) => {
        const next = { ...prev };
        delete next[c.topLevelCommentId];
        return next;
      });
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to post reply.', true);
    } finally {
      setPostingFor(null);
    }
  };

  const handleAnalyzeComments = async () => {
    if (comments.length === 0) return;
    setAnalyzing(true);
    try {
      const title =
        videos.find((v) => v.id === selectedVideoId)?.title ?? 'Recent HM Drama Videos';
      const res = await api.analyzeComments(title, comments);
      setAnalysis(res.analysis);
      onNotify('Extracted audience questions and episode requests.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Comment analysis failed.', true);
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-white tracking-tight">
            Comment Management
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Review real viewer comments, analyze audience feedback, and draft manual replies in
            Hindi, Marathi, or English.
          </p>
        </div>

        {authStatus.connected && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              value={replyLang}
              onChange={(e) => setReplyLang(e.target.value as 'Hindi' | 'Marathi' | 'English')}
              className="bg-[#11131C] border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
            >
              <option value="Hindi">Reply Language: Hindi</option>
              <option value="Marathi">Reply Language: Marathi</option>
              <option value="English">Reply Language: English</option>
            </select>
            <button
              type="button"
              onClick={handleAnalyzeComments}
              disabled={analyzing || comments.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-500 disabled:opacity-50 whitespace-nowrap"
            >
              {analyzing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              Analyze Themes
            </button>
          </div>
        )}
      </div>

      {!authStatus.connected ? (
        <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-12 text-center space-y-3">
          <MessageSquare className="w-8 h-8 text-indigo-400 mx-auto" />
          <h2 className="text-base font-semibold text-white">
            Connect YouTube to Manage Real Viewer Comments
          </h2>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Replies are never posted automatically—you review and edit every message before sending
            through your authorized YouTube channel.
          </p>
          <button
            type="button"
            onClick={onConnectYouTube}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-500"
          >
            <Link2 className="w-3.5 h-3.5" />
            Connect YouTube Account
          </button>
        </div>
      ) : (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <select
              value={selectedVideoId}
              onChange={(e) => {
                setSelectedVideoId(e.target.value);
                loadComments(e.target.value || undefined);
              }}
              className="bg-[#11131C] border border-white/10 rounded-lg px-3.5 py-2 text-xs text-white max-w-md w-full"
            >
              <option value="">All Recent Videos</option>
              {videos.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.title} ({v.commentCount} comments)
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => loadComments(selectedVideoId || undefined)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs text-slate-300 bg-[#11131C] border border-white/10 rounded-lg hover:text-white w-fit"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh Comments
            </button>
          </div>

          {analysis && (
            <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <h3 className="font-semibold text-white mb-1.5">Audience Questions</h3>
                <ul className="space-y-1 text-slate-300">
                  {analysis.questions.map((q, i) => (
                    <li key={i}>• {q}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="font-semibold text-white mb-1.5">Feedback & Interests</h3>
                <ul className="space-y-1 text-slate-300">
                  {analysis.feedbackThemes.map((f, i) => (
                    <li key={i}>• {f}</li>
                  ))}
                  {analysis.nextEpisodeIdeasFromComments.map((idea, i) => (
                    <li key={`idea-${i}`} className="text-indigo-300">
                      • Next Episode Request: {idea}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {comments.length === 0 ? (
            <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-10 text-center text-xs text-slate-400">
              {loading ? 'Loading comments from YouTube...' : 'No comments found for this selection.'}
            </div>
          ) : (
            <div className="space-y-3">
              {comments.map((c) => (
                <div
                  key={c.topLevelCommentId}
                  className="bg-[#11131C] border border-white/[0.08] rounded-xl p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="text-xs text-slate-400">
                        <span className="text-white font-medium">{c.authorDisplayName}</span> · on{' '}
                        <span className="text-slate-300">{c.videoTitle}</span> ·{' '}
                        <span className="font-mono">{formatDateShort(c.publishedAt)}</span>
                      </div>
                      <p className="text-sm text-slate-200 mt-1.5">{c.textOriginal}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSuggestReply(c)}
                      disabled={generatingFor === c.topLevelCommentId}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-indigo-300 bg-[#171925] border border-white/10 rounded-lg hover:text-white whitespace-nowrap shrink-0"
                    >
                      {generatingFor === c.topLevelCommentId ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      Draft {replyLang} Reply
                    </button>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-white/[0.06]">
                    <input
                      type="text"
                      value={draftReplies[c.topLevelCommentId] ?? ''}
                      onChange={(e) =>
                        setDraftReplies((prev) => ({
                          ...prev,
                          [c.topLevelCommentId]: e.target.value,
                        }))
                      }
                      placeholder={`Write or edit reply in ${replyLang} (manual approval required)...`}
                      className="flex-1 bg-[#171925] border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder:text-slate-500"
                    />
                    <button
                      type="button"
                      onClick={() => handleApproveAndPost(c)}
                      disabled={postingFor === c.topLevelCommentId}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-500 disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Approve & Post Reply
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
