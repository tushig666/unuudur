import React, { useMemo, useState } from 'react';
import { Heart, MessageSquare, Reply, Send } from 'lucide-react';
import { useNewsStore } from '../../context/NewsStoreContext';
import { formatRelativeTimeMn } from '../../utils/format';

interface CommentSectionProps {
  articleId: string;
  displayedCount?: number;
}

export const CommentSection: React.FC<CommentSectionProps> = ({
  articleId,
  displayedCount,
}) => {
  const {
    comments,
    likedCommentIds,
    addComment,
    addReply,
    toggleCommentLike,
    siteSettings,
  } = useNewsStore();

  const [nickname, setNickname] = useState('');
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sortBy, setSortBy] = useState<'newest' | 'likes'>('newest');
  const [replyTargetId, setReplyTargetId] = useState<string | null>(null);
  const [replyName, setReplyName] = useState('');
  const [replyText, setReplyText] = useState('');
  const [replySubmitting, setReplySubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const articleComments = useMemo(() => {
    const approved = comments.filter(
      (c) => c.articleId === articleId && c.status === 'approved'
    );
    return [...approved].sort((a, b) => {
      if (sortBy === 'likes') {
        return b.likes - a.likes;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [comments, articleId, sortBy]);

  const totalReplies = useMemo(
    () => articleComments.reduce((sum, c) => sum + c.replies.length, 0),
    [articleComments]
  );

  const badgeCount =
    typeof displayedCount === 'number'
      ? displayedCount
      : articleComments.length + totalReplies;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!text.trim()) {
      setErrorMsg('Сэтгэгдэл бичих хэсгийг бөглөнө үү.');
      return;
    }
    setSubmitting(true);
    const ok = await addComment(articleId, text, nickname);
    setSubmitting(false);
    if (ok) {
      setText('');
      setErrorMsg('');
    }
  };

  const handleReplySubmit = async (e: React.FormEvent, commentId: string) => {
    e.preventDefault();
    if (replySubmitting) return;
    setReplySubmitting(true);
    const ok = await addReply(commentId, replyText, replyName);
    setReplySubmitting(false);
    if (ok) {
      setReplyText('');
      setReplyName('');
      setReplyTargetId(null);
    }
  };

  return (
    <section id="comments" className="space-y-6 pt-8 border-t border-[#242424]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#FFFFFF] flex items-center gap-2.5">
            <MessageSquare className="w-5 h-5 text-[#2878FF]" />
            Уншигчдын хэлэлцүүлэг
            <span className="text-sm font-mono font-normal text-[#A0A0A0] tabular-nums">
              ({badgeCount})
            </span>
          </h2>
          <p className="text-xs text-[#A0A0A0] mt-1">
            Бүртгэл, нэвтрэх шаардлагагүй. Хэрэв нэр оруулахгүй бол “Зочин уншигч” хэлбэрээр харагдана.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#111111] border border-[#242424] rounded-lg self-start">
          <button
            type="button"
            onClick={() => setSortBy('newest')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              sortBy === 'newest'
                ? 'bg-[#161616] text-[#FFFFFF]'
                : 'text-[#A0A0A0] hover:text-[#FFFFFF]'
            }`}
          >
            Шинээр
          </button>
          <button
            type="button"
            onClick={() => setSortBy('likes')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              sortBy === 'likes'
                ? 'bg-[#161616] text-[#FFFFFF]'
                : 'text-[#A0A0A0] hover:text-[#FFFFFF]'
            }`}
          >
            Их таалагдсан
          </button>
        </div>
      </div>

      {/* Comment Composer */}
      {siteSettings.allowAnonymousComments ? (
        <form
          onSubmit={handleSubmit}
          className="bg-[#111111] border border-[#242424] rounded-xl p-4 sm:p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="comment-nickname" className="block text-xs text-[#A0A0A0] mb-1.5">
                Хоч эсвэл нэр (Заавал биш)
              </label>
              <input
                id="comment-nickname"
                type="text"
                maxLength={40}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Зочин уншигч"
                className="w-full px-3.5 py-2.5 text-sm bg-[#0A0A0A] border border-[#242424] focus:border-[#2878FF] rounded-lg text-[#FFFFFF] placeholder-[#707070] focus:outline-none transition-colors"
              />
            </div>
          </div>

          <div>
            <label htmlFor="comment-body" className="block text-xs text-[#A0A0A0] mb-1.5">
              Таны сэтгэгдэл
            </label>
            <textarea
              id="comment-body"
              rows={3}
              maxLength={800}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              placeholder="Энэ үйл явдлын талаарх байр сууриа соёлтой илэрхийлнэ үү..."
              className="w-full px-3.5 py-2.5 text-sm bg-[#0A0A0A] border border-[#242424] focus:border-[#2878FF] rounded-lg text-[#FFFFFF] placeholder-[#707070] focus:outline-none transition-colors resize-y"
            />
            {errorMsg && <p className="text-xs text-[#EF4444] mt-1.5">{errorMsg}</p>}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-[11px] text-[#707070]">
              Зохистой харилцааг баримтална уу. Сэтгэгдэл шууд нийтлэгдэнэ.
            </span>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#2878FF] hover:bg-[#4690FF] disabled:opacity-60 text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              {submitting ? 'Илгээж байна...' : 'Сэтгэгдэл илгээх'}
            </button>
          </div>
        </form>
      ) : (
        <div className="p-4 rounded-xl bg-[#111111] border border-[#242424] text-xs text-[#A0A0A0]">
          Сэтгэгдэл бичих функц түр хаалттай байна.
        </div>
      )}

      {/* Comments List */}
      {articleComments.length === 0 ? (
        <div className="py-10 text-center bg-[#0A0A0A] border border-[#242424] rounded-xl">
          <p className="text-sm text-[#A0A0A0]">Одоогоор сэтгэгдэл алга. Анхны байр сууриа үлдээгээрэй.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {articleComments.map((comment) => {
            const isLiked = likedCommentIds.includes(comment.id);
            const isReplying = replyTargetId === comment.id;

            return (
              <div
                key={comment.id}
                className="bg-[#111111] border border-[#242424] rounded-xl p-4 sm:p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#FFFFFF]">{comment.authorName}</span>
                    {comment.isAnonymous && (
                      <>
                        <span aria-hidden="true" className="text-[#707070]">·</span>
                        <span className="text-[#707070]">Нэргүй оролцогч</span>
                      </>
                    )}
                  </div>
                  <span className="text-[#707070] tabular-nums">
                    {formatRelativeTimeMn(comment.createdAt)}
                  </span>
                </div>

                <p className="text-sm text-[#FFFFFF]/90 leading-relaxed whitespace-pre-line">
                  {comment.content}
                </p>

                <div className="flex items-center gap-4 pt-1 text-xs text-[#A0A0A0]">
                  <button
                    type="button"
                    onClick={() => toggleCommentLike(comment.id)}
                    className={`inline-flex items-center gap-1.5 transition-colors tabular-nums ${
                      isLiked ? 'text-[#2878FF] font-semibold' : 'hover:text-[#FFFFFF]'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-[#2878FF]' : ''}`} />
                    {comment.likes}
                  </button>

                  {siteSettings.allowAnonymousComments && (
                    <button
                      type="button"
                      onClick={() => setReplyTargetId(isReplying ? null : comment.id)}
                      className="inline-flex items-center gap-1.5 hover:text-[#FFFFFF] transition-colors"
                    >
                      <Reply className="w-3.5 h-3.5" />
                      Хариу бичих
                    </button>
                  )}
                </div>

                {/* Reply Form */}
                {isReplying && (
                  <form
                    onSubmit={(e) => handleReplySubmit(e, comment.id)}
                    className="mt-3 pt-3 border-t border-[#242424] space-y-2.5"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        maxLength={40}
                        value={replyName}
                        onChange={(e) => setReplyName(e.target.value)}
                        placeholder="Нэр (Заавал биш)"
                        className="px-3 py-2 text-xs bg-[#0A0A0A] border border-[#242424] focus:border-[#2878FF] rounded-lg text-[#FFFFFF] placeholder-[#707070] focus:outline-none"
                      />
                      <input
                        type="text"
                        maxLength={600}
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="Хариу сэтгэгдлээ бичнэ үү..."
                        className="sm:col-span-2 px-3 py-2 text-xs bg-[#0A0A0A] border border-[#242424] focus:border-[#2878FF] rounded-lg text-[#FFFFFF] placeholder-[#707070] focus:outline-none"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setReplyTargetId(null)}
                        className="px-3 py-1.5 text-xs text-[#A0A0A0] hover:text-[#FFFFFF]"
                      >
                        Болих
                      </button>
                      <button
                        type="submit"
                        disabled={replySubmitting}
                        className="px-3.5 py-1.5 text-xs font-medium bg-[#2878FF] hover:bg-[#4690FF] disabled:opacity-60 text-white rounded-md transition-colors"
                      >
                        {replySubmitting ? 'Илгээж...' : 'Илгээх'}
                      </button>
                    </div>
                  </form>
                )}

                {/* Nested Replies */}
                {comment.replies.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-[#242424]/60 space-y-3 pl-4 sm:pl-6">
                    {comment.replies.map((reply) => {
                      const replyLiked = likedCommentIds.includes(reply.id);
                      return (
                        <div key={reply.id} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-[#FFFFFF]">{reply.authorName}</span>
                            <span className="text-[#707070] tabular-nums">
                              {formatRelativeTimeMn(reply.createdAt)}
                            </span>
                          </div>
                          <p className="text-xs sm:text-[13px] text-[#A0A0A0] leading-relaxed">
                            {reply.content}
                          </p>
                          <button
                            type="button"
                            onClick={() => toggleCommentLike(reply.id)}
                            className={`inline-flex items-center gap-1 text-[11px] tabular-nums transition-colors ${
                              replyLiked ? 'text-[#2878FF] font-semibold' : 'text-[#707070] hover:text-[#FFFFFF]'
                            }`}
                          >
                            <Heart className={`w-3 h-3 ${replyLiked ? 'fill-[#2878FF]' : ''}`} />
                            {reply.likes}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
