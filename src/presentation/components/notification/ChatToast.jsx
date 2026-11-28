import React from 'react';
import { useChat } from '../../../application/context/ChatContext';
import { useRecruiterChat } from '../../../application/context/RecruiterChatContext';
import { ROLES } from '../../../domain/constants/roles';

export default function ChatToast({ userRole }) {
  const isRecruiter = userRole === ROLES.RECRUITER || userRole === 'recruiter';

  // Lựa chọn context phù hợp theo vai trò của người dùng
  const candidateChat = useChat();
  const recruiterChat = useRecruiterChat();

  const chat = isRecruiter ? recruiterChat : candidateChat;

  if (!chat) return null;

  const { activeChatToast, dismissChatToast, openChat } = chat;

  if (!activeChatToast) return null;

  const handleClick = () => {
    if (typeof openChat === 'function') {
      openChat(activeChatToast.conversationId);
    }
    if (typeof dismissChatToast === 'function') {
      dismissChatToast();
    }
  };

  const handleDismiss = (e) => {
    e?.stopPropagation();
    if (typeof dismissChatToast === 'function') {
      dismissChatToast();
    }
  };

  const initialLetter = activeChatToast.senderName
    ? activeChatToast.senderName.trim().charAt(0).toUpperCase()
    : '💬';

  return (
    <div
      key={activeChatToast.id || Date.now()}
      role="alert"
      aria-live="polite"
      className="fixed top-20 right-4 sm:right-6 z-[9999] max-w-sm w-[calc(100vw-2rem)] sm:w-96 bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-teal-200/90 p-4 animate-in slide-in-from-top-4 duration-300 font-['Plus_Jakarta_Sans',sans-serif] hover:shadow-teal-900/15 transition-all"
    >
      <div className="flex items-start gap-3">
        {/* Avatar người gửi hoặc icon chữ cái */}
        <div className="relative shrink-0">
          {activeChatToast.senderAvatar ? (
            <img
              src={activeChatToast.senderAvatar}
              alt={activeChatToast.senderName || 'Avatar'}
              className="w-11 h-11 rounded-full object-cover border-2 border-white shadow-xs"
              onError={(e) => {
                e.target.style.display = 'none';
                if (e.target.nextSibling) {
                  e.target.nextSibling.style.display = 'flex';
                }
              }}
            />
          ) : null}
          <div
            className={`w-11 h-11 rounded-full bg-gradient-to-tr from-[#005c55] to-[#008f84] text-white flex items-center justify-center font-bold text-sm shadow-xs ${
              activeChatToast.senderAvatar ? 'hidden' : 'flex'
            }`}
          >
            {initialLetter}
          </div>
          <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-white rounded-full"></span>
        </div>

        {/* Nội dung thông báo tin nhắn (bấm vào để mở chat) */}
        <div
          className="flex-1 min-w-0 cursor-pointer select-none group"
          onClick={handleClick}
          title="Nhấp để mở cuộc trò chuyện"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#005c55] flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              Tin nhắn mới
            </span>
            <span className="text-[10px] text-slate-400 font-medium shrink-0">
              Vừa xong
            </span>
          </div>

          <h4 className="text-xs font-bold text-slate-900 truncate mt-1 group-hover:text-[#005c55] transition-colors">
            {activeChatToast.senderName || 'Người gửi'}
          </h4>

          <p className="text-[11px] text-slate-600 line-clamp-2 mt-0.5 leading-relaxed break-words">
            {activeChatToast.content || 'Đã gửi một tin nhắn cho bạn'}
          </p>

          <div className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-[#005c55] group-hover:underline">
            <span>Trả lời ngay</span>
            <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
          </div>
        </div>

        {/* Nút đóng Toast */}
        <button
          type="button"
          onClick={handleDismiss}
          className="text-slate-400 hover:text-slate-700 hover:bg-slate-100 p-1 -mr-1 -mt-1 rounded-lg transition-colors cursor-pointer shrink-0"
          title="Đóng thông báo"
          aria-label="Đóng thông báo"
        >
          <span className="material-symbols-outlined text-[18px]">close</span>
        </button>
      </div>
    </div>
  );
}
