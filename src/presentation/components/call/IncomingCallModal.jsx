import React from 'react';

export default function IncomingCallModal({ incomingCall, onAccept, onReject, isAccepting }) {
  if (!incomingCall) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/75 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-sm bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-slate-100 flex flex-col items-center text-center animate-in zoom-in-95 duration-200">
        {/* Avatar với hiệu ứng nhịp đập chuông reo */}
        <div className="relative mb-6">
          <div className="absolute inset-0 rounded-full bg-emerald-500/20 animate-ping" />
          <div className="relative w-24 h-24 rounded-full overflow-hidden border-4 border-emerald-500 shadow-xl flex items-center justify-center bg-slate-100">
            {incomingCall.callerAvatar ? (
              <img
                src={incomingCall.callerAvatar}
                alt={incomingCall.callerName}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-[#005c55] text-white flex items-center justify-center font-bold text-3xl">
                {(incomingCall.callerName || 'U').charAt(0).toUpperCase()}
              </div>
            )}
          </div>
          <span className="absolute bottom-1 right-1 w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-md">
            <span className="material-symbols-outlined text-[16px]">videocam</span>
          </span>
        </div>

        {/* Thông tin cuộc gọi */}
        <h3 className="text-xl font-black text-slate-800 mb-1">
          {incomingCall.callerName || 'Người dùng KiemJob'}
        </h3>
        <p className="text-xs font-semibold text-emerald-600 uppercase tracking-wider mb-8">
          Đang gọi video cho bạn...
        </p>

        {/* 2 nút hành động: Từ chối (Đỏ) & Chấp nhận (Xanh) */}
        <div className="flex items-center justify-center gap-6 w-full">
          {/* Nút từ chối */}
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={onReject}
              disabled={isAccepting}
              className="w-14 h-14 rounded-full bg-red-500 hover:bg-red-600 active:scale-95 text-white flex items-center justify-center shadow-lg shadow-red-500/30 transition-all cursor-pointer disabled:opacity-50"
              title="Từ chối cuộc gọi"
            >
              <span className="material-symbols-outlined text-2xl">call_end</span>
            </button>
            <span className="text-xs font-medium text-slate-500">Từ chối</span>
          </div>

          {/* Nút chấp nhận */}
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={onAccept}
              disabled={isAccepting}
              className="w-16 h-16 rounded-full bg-emerald-500 hover:bg-emerald-600 active:scale-95 text-white flex items-center justify-center shadow-xl shadow-emerald-500/40 transition-all cursor-pointer disabled:opacity-50"
              title="Chấp nhận cuộc gọi"
            >
              {isAccepting ? (
                <span className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <span className="material-symbols-outlined text-3xl">videocam</span>
              )}
            </button>
            <span className="text-xs font-bold text-emerald-600">Trả lời</span>
          </div>
        </div>
      </div>
    </div>
  );
}
