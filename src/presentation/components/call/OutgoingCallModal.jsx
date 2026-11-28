import React from 'react';

export default function OutgoingCallModal({ activeCall, onCancel }) {
  if (!activeCall) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/75 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-sm bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-slate-100 flex flex-col items-center text-center animate-in zoom-in-95 duration-200">
        {/* Avatar đối phương */}
        <div className="relative mb-6">
          <div className="relative w-24 h-24 rounded-full overflow-hidden border-4 border-[#005c55] shadow-xl flex items-center justify-center bg-slate-100">
            {activeCall.partnerAvatar ? (
              <img
                src={activeCall.partnerAvatar}
                alt={activeCall.partnerName}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-[#005c55] text-white flex items-center justify-center font-bold text-3xl">
                {(activeCall.partnerName || 'U').charAt(0).toUpperCase()}
              </div>
            )}
          </div>
          <span className="absolute bottom-1 right-1 w-6 h-6 rounded-full bg-teal-500 text-white flex items-center justify-center shadow-md animate-pulse">
            <span className="material-symbols-outlined text-[16px]">call</span>
          </span>
        </div>

        {/* Tên người được gọi */}
        <h3 className="text-xl font-black text-slate-800 mb-1">
          {activeCall.partnerName || 'Đang kết nối...'}
        </h3>
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-8 flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
          <span>Đang đổ chuông...</span>
        </p>

        {/* Nút hủy gọi (Đỏ) */}
        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="w-14 h-14 rounded-full bg-red-500 hover:bg-red-600 active:scale-95 text-white flex items-center justify-center shadow-lg shadow-red-500/30 transition-all cursor-pointer"
            title="Hủy cuộc gọi"
          >
            <span className="material-symbols-outlined text-2xl">call_end</span>
          </button>
          <span className="text-xs font-medium text-slate-500">Hủy</span>
        </div>
      </div>
    </div>
  );
}
