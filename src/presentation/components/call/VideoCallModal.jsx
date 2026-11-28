import React, { useState, useEffect } from 'react';
import {
  LiveKitRoom,
  RoomAudioRenderer,
  VideoTrack,
  useTracks,
  useLocalParticipant,
  useRoomContext,
} from '@livekit/components-react';
import { Track } from 'livekit-client';
import { useDialog } from '../../../application/context/DialogContext';

function ActiveCallContent({ activeCall, onEndCall, isMediaSupported }) {
  const { alert: dialogAlert } = useDialog();
  const room = useRoomContext();
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled } = useLocalParticipant();
  const trackRefs = useTracks([
    { source: Track.Source.Camera, withPlaceholder: true },
  ]);

  // Bộ đếm thời gian cuộc gọi (00:00)
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatDuration = (secs) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const toggleMic = async () => {
    if (!isMediaSupported) {
      await dialogAlert({
        title: 'Không hỗ trợ Micro',
        message: 'Trình duyệt không hỗ trợ truy cập Micro trên kết nối HTTP không bảo mật.',
        variant: 'warning',
      });
      return;
    }
    if (localParticipant) {
      try {
        await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled);
      } catch (err) {
        console.warn('Lỗi bật/tắt micro:', err);
      }
    }
  };

  const toggleCam = async () => {
    if (!isMediaSupported) {
      await dialogAlert({
        title: 'Không hỗ trợ Camera',
        message: 'Trình duyệt không hỗ trợ truy cập Camera trên kết nối HTTP không bảo mật.',
        variant: 'warning',
      });
      return;
    }
    if (localParticipant) {
      try {
        await localParticipant.setCameraEnabled(!isCameraEnabled);
      } catch (err) {
        console.warn('Lỗi bật/tắt camera:', err);
      }
    }
  };

  const handleEnd = () => {
    try {
      room?.disconnect();
    } catch {}
    onEndCall();
  };

  // Tách video local và remote
  const localTrack = trackRefs.find((t) => t.participant.isLocal);
  const remoteTrack = trackRefs.find((t) => !t.participant.isLocal);

  return (
    <div className="relative w-full h-full bg-slate-950 flex flex-col justify-between overflow-hidden">
      {/* 1. Header cuộc gọi */}
      <div className="absolute top-0 left-0 right-0 z-20 p-4 sm:p-6 bg-gradient-to-b from-slate-950/80 to-transparent flex items-center justify-between text-white">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center font-bold text-sm">
            {(activeCall.partnerName || 'U').charAt(0).toUpperCase()}
          </div>
          <div>
            <h4 className="font-bold text-sm sm:text-base">{activeCall.partnerName || 'Đối phương'}</h4>
            <span className="text-xs text-emerald-400 font-mono font-medium">{formatDuration(seconds)}</span>
          </div>
        </div>

        {!isMediaSupported && (
          <span className="text-[11px] bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2.5 py-1 rounded-full font-medium">
            HTTP: Chỉ xem & nghe
          </span>
        )}
      </div>

      {/* 2. Khung hình video Remote (Người đối diện - chiếm toàn màn hình) */}
      <div className="relative flex-1 w-full h-full flex items-center justify-center bg-slate-900">
        {remoteTrack && remoteTrack.publication?.isSubscribed && !remoteTrack.publication?.isMuted ? (
          <VideoTrack
            trackRef={remoteTrack}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="flex flex-col items-center gap-3 text-white/70">
            <div className="w-24 h-24 rounded-full bg-slate-800 border-2 border-slate-700 flex items-center justify-center font-bold text-3xl">
              {(activeCall.partnerName || 'U').charAt(0).toUpperCase()}
            </div>
            <span className="text-sm font-medium">
              {remoteTrack ? 'Đối phương đang tắt camera' : 'Đang đợi đối phương kết nối...'}
            </span>
          </div>
        )}
      </div>

      {/* 3. Khung hình video Local (Bản thân - góc dưới bên phải) */}
      <div className="absolute bottom-24 right-4 z-20 w-32 sm:w-44 aspect-video rounded-2xl overflow-hidden shadow-2xl border-2 border-white/20 bg-slate-800">
        {localTrack && isCameraEnabled ? (
          <VideoTrack
            trackRef={localTrack}
            className="w-full h-full object-cover mirror"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-slate-800 text-white/50 text-xs font-medium text-center px-2">
            {!isMediaSupported ? 'Camera không hỗ trợ (HTTP)' : 'Camera tắt'}
          </div>
        )}
        <span className="absolute bottom-1.5 left-2 text-[10px] bg-slate-900/80 text-white px-1.5 py-0.5 rounded font-medium">
          Bạn
        </span>
      </div>

      {/* 4. Thanh điều khiển cuộc gọi dưới cùng */}
      <div className="absolute bottom-0 left-0 right-0 z-20 p-5 bg-gradient-to-t from-slate-950/90 to-transparent flex items-center justify-center gap-4">
        {/* Nút Mic */}
        <button
          type="button"
          onClick={toggleMic}
          className={`w-13 h-13 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-lg ${
            isMicrophoneEnabled ? 'bg-slate-700/80 hover:bg-slate-600 text-white' : 'bg-red-500 hover:bg-red-600 text-white'
          }`}
          title={isMicrophoneEnabled ? 'Tắt Micro' : 'Bật Micro'}
        >
          <span className="material-symbols-outlined text-[24px]">
            {isMicrophoneEnabled ? 'mic' : 'mic_off'}
          </span>
        </button>

        {/* Nút Camera */}
        <button
          type="button"
          onClick={toggleCam}
          className={`w-13 h-13 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-lg ${
            isCameraEnabled ? 'bg-slate-700/80 hover:bg-slate-600 text-white' : 'bg-red-500 hover:bg-red-600 text-white'
          }`}
          title={isCameraEnabled ? 'Tắt Camera' : 'Bật Camera'}
        >
          <span className="material-symbols-outlined text-[24px]">
            {isCameraEnabled ? 'videocam' : 'videocam_off'}
          </span>
        </button>

        {/* Nút Kết thúc (Đỏ lớn) */}
        <button
          type="button"
          onClick={handleEnd}
          className="px-7 h-13 rounded-full bg-red-600 hover:bg-red-700 active:scale-95 text-white font-bold text-sm flex items-center gap-2 transition-all cursor-pointer shadow-xl shadow-red-600/40"
          title="Kết thúc cuộc gọi"
        >
          <span className="material-symbols-outlined text-[24px]">call_end</span>
          <span className="hidden sm:inline">Kết thúc</span>
        </button>
      </div>
    </div>
  );
}

export default function VideoCallModal({ activeCall, onEndCall }) {
  if (!activeCall || !activeCall.token) return null;

  const [callError, setCallError] = useState(null);

  const isMediaSupported = typeof navigator !== 'undefined' &&
    Boolean(navigator?.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function');

  const handleDisconnected = (reason) => {
    console.log('[VideoCallModal] LiveKit room disconnected. Reason:', reason);
    // Lưu ý: KHÔNG tự động gọi onEndCall() ở đây để tránh cascade disconnect
    // khi LiveKit mất kết nối tạm thời hoặc unmount.
    // Nút "Kết thúc" hoặc WebSocket CALL_ENDED sẽ kết thúc cuộc gọi một cách chủ động.
  };

  const handleError = (error) => {
    console.error('[VideoCallModal] LiveKit room error:', error);
    setCallError(error?.message || 'Lỗi kết nối phòng video LiveKit');
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950 p-0 sm:p-6 animate-in fade-in duration-200">
      <div className="w-full h-full max-w-5xl sm:max-h-[85vh] bg-slate-900 sm:rounded-3xl shadow-2xl overflow-hidden border border-slate-800 flex flex-col">
        {callError && (
          <div className="bg-amber-500/90 text-white text-xs px-4 py-2 flex items-center justify-between z-30">
            <span>⚠️ {callError}</span>
            <button
              type="button"
              onClick={() => setCallError(null)}
              className="text-white hover:text-slate-200 underline text-[11px] cursor-pointer ml-2"
            >
              Đóng
            </button>
          </div>
        )}
        <div className="relative flex-1 w-full h-full">
          <LiveKitRoom
            serverUrl={activeCall.livekitUrl}
            token={activeCall.token}
            connect={true}
            video={isMediaSupported}
            audio={isMediaSupported}
            onDisconnected={handleDisconnected}
            onError={handleError}
            onMediaDeviceFailure={(failure, kind) => {
              console.warn('[VideoCallModal] Media device failure:', failure, kind);
            }}
            className="w-full h-full"
          >
            <ActiveCallContent activeCall={activeCall} onEndCall={onEndCall} isMediaSupported={isMediaSupported} />
            <RoomAudioRenderer />
          </LiveKitRoom>
        </div>
      </div>
    </div>
  );
}
