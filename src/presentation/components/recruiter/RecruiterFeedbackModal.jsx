import React, { useState } from 'react';
import { feedbackApi } from '../../../infrastructure/api';

const CATEGORIES = [
  'Giao diện tuyển dụng',
  'Đăng tin & Quản lý tin',
  'Quản lý ứng viên (ATS)',
  'Dịch vụ & Thanh toán',
  'Góp ý tính năng mới',
  'Khác',
];

/**
 * RecruiterFeedbackModal - Modal góp ý cho nền tảng KiemJob (cổng Nhà tuyển dụng)
 * Đồng bộ hoàn toàn với hệ thống thiết kế Recruiter (Plus Jakarta Sans, #005c55, bo góc 2xl/3xl, Material Symbols)
 */
export default function RecruiterFeedbackModal({ isOpen, onClose, currentUser }) {
  const [subject, setSubject] = useState(CATEGORIES[0]);
  const [rating, setRating] = useState(5);
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!content.trim()) return;

    setLoading(true);
    setError('');

    try {
      await feedbackApi.sendFeedback({
        subject,
        category: subject,
        rating: Number(rating),
        content: content.trim(),
        email: currentUser?.email || '',
      });

      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        setContent('');
        onClose();
      }, 2000);
    } catch (err) {
      const errMsg =
        err?.response?.data?.message ||
        err?.message ||
        'Có lỗi xảy ra khi gửi góp ý. Vui lòng thử lại sau.';
      setError(errMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs animate-in fade-in duration-150 font-['Plus_Jakarta_Sans',sans-serif]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden flex flex-col text-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 bg-gradient-to-r from-[#005c55] to-[#007952] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-[24px]">rate_review</span>
            <div>
              <h3 className="font-bold text-base sm:text-lg leading-tight">
                Góp ý nền tảng KiemJob
              </h3>
              <p className="text-[11px] text-white/80">
                Cổng Nhà tuyển dụng
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
            aria-label="Đóng"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Body */}
        {success ? (
          <div className="p-8 text-center flex flex-col items-center gap-3">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <span className="material-symbols-outlined text-[32px]">check_circle</span>
            </div>
            <h4 className="font-bold text-lg text-[#131b2e]">Cảm ơn Quý doanh nghiệp!</h4>
            <p className="text-sm text-slate-500 max-w-xs leading-relaxed">
              Ý kiến đóng góp đã được ghi nhận để đội ngũ KiemJob không ngừng hoàn thiện trải nghiệm tuyển dụng.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            {error && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
                <span className="material-symbols-outlined text-[16px] shrink-0">error</span>
                <span>{error}</span>
              </div>
            )}

            {/* Chủ đề */}
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase tracking-wider">
                Chủ đề góp ý
              </label>
              <div className="grid grid-cols-2 gap-2">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSubject(cat)}
                    className={`px-3 py-2 text-xs font-semibold rounded-xl border text-left transition-all cursor-pointer ${
                      subject === cat
                        ? 'bg-[#005c55]/10 border-[#005c55] text-[#005c55] shadow-xs'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Đánh giá sao */}
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1 uppercase tracking-wider">
                Mức độ hài lòng
              </label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setRating(s)}
                    className="p-1 hover:scale-110 transition-transform focus:outline-none cursor-pointer"
                  >
                    <span
                      className={`material-symbols-outlined text-[28px] ${
                        s <= rating ? 'text-amber-400' : 'text-slate-300'
                      }`}
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      star
                    </span>
                  </button>
                ))}
                <span className="text-xs text-slate-500 ml-2 font-medium">
                  {rating === 5
                    ? 'Rất hài lòng'
                    : rating >= 4
                    ? 'Hài lòng'
                    : rating === 3
                    ? 'Bình thường'
                    : 'Cần cải thiện'}
                </span>
              </div>
            </div>

            {/* Nội dung */}
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1 uppercase tracking-wider">
                Nội dung chi tiết <span className="text-red-500">*</span>
              </label>
              <textarea
                required
                rows={3}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Chia sẻ ý kiến đóng góp hoặc tính năng mong muốn cải tiến..."
                className="w-full p-3 rounded-2xl border border-slate-200 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#005c55]/30 focus:border-[#005c55] resize-none"
              />
            </div>

            {/* Footer Buttons */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-5 py-2 text-xs font-bold text-white bg-[#005c55] hover:bg-[#007952] rounded-xl shadow-sm transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[16px]">
                  {loading ? 'sync' : 'send'}
                </span>
                <span>{loading ? 'Đang gửi...' : 'Gửi góp ý'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
