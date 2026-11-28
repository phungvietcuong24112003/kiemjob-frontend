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
import { API_BASE } from '../../../config/site';

/**
 * Component hiển thị danh sách video và thanh điều khiển bên trong phòng LiveKit
 */
function ActiveRoomView({ onLeave }) {
  const room = useRoomContext();
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled } = useLocalParticipant();
  const trackRefs = useTracks([
    { source: Track.Source.Camera, withPlaceholder: true },
  ]);

  const toggleMic = async () => {
    if (localParticipant) {
      await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled);
    }
  };

  const toggleCam = async () => {
    if (localParticipant) {
      await localParticipant.setCameraEnabled(!isCameraEnabled);
    }
  };

  const handleDisconnect = () => {
    room?.disconnect();
    if (onLeave) onLeave();
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 text-white rounded-3xl overflow-hidden p-4 sm:p-6 shadow-2xl">
      {/* Header phòng */}
      <div className="flex items-center justify-between pb-4 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <span className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse" />
          <h2 className="text-base sm:text-lg font-bold">Phòng LiveKit: {room?.name || 'Đang kết nối...'}</h2>
        </div>
        <span className="text-xs text-slate-400 bg-slate-800 px-3 py-1 rounded-full">
          {trackRefs.length} người tham gia
        </span>
      </div>

      {/* Grid video */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4 py-4 min-h-[360px]">
        {trackRefs.map((trackRef) => {
          const isLocal = trackRef.participant.isLocal;
          return (
            <div
              key={`${trackRef.participant.identity}-${trackRef.source}`}
              className="relative bg-slate-950 rounded-2xl overflow-hidden border border-slate-800 flex items-center justify-center min-h-[220px]"
            >
              {trackRef.publication?.isSubscribed || isLocal ? (
                <VideoTrack
                  trackRef={trackRef}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-slate-500">
                  <span className="material-symbols-outlined text-4xl">videocam_off</span>
                  <span className="text-sm">Đang tải video...</span>
                </div>
              )}

              {/* Tên người tham gia */}
              <div className="absolute bottom-3 left-3 bg-slate-900/80 backdrop-blur-md px-3 py-1 rounded-lg text-xs font-medium flex items-center gap-2">
                <span>{trackRef.participant.name || trackRef.participant.identity}</span>
                {isLocal && <span className="text-emerald-400 font-bold">(Bạn)</span>}
              </div>
            </div>
          );
        })}
      </div>

      {/* Thanh điều khiển cuộc gọi */}
      <div className="flex items-center justify-center gap-4 pt-4 border-t border-slate-800">
        {/* Nút Mic */}
        <button
          type="button"
          onClick={toggleMic}
          className={`w-12 h-12 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-md ${
            isMicrophoneEnabled ? 'bg-slate-700 hover:bg-slate-600 text-white' : 'bg-red-500 hover:bg-red-600 text-white'
          }`}
          title={isMicrophoneEnabled ? 'Tắt Micro' : 'Bật Micro'}
        >
          <span className="material-symbols-outlined text-xl">
            {isMicrophoneEnabled ? 'mic' : 'mic_off'}
          </span>
        </button>

        {/* Nút Camera */}
        <button
          type="button"
          onClick={toggleCam}
          className={`w-12 h-12 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-md ${
            isCameraEnabled ? 'bg-slate-700 hover:bg-slate-600 text-white' : 'bg-red-500 hover:bg-red-600 text-white'
          }`}
          title={isCameraEnabled ? 'Tắt Camera' : 'Bật Camera'}
        >
          <span className="material-symbols-outlined text-xl">
            {isCameraEnabled ? 'videocam' : 'videocam_off'}
          </span>
        </button>

        {/* Nút Rời phòng / Kết thúc */}
        <button
          type="button"
          onClick={handleDisconnect}
          className="px-6 h-12 rounded-full bg-red-600 hover:bg-red-700 text-white font-bold text-sm flex items-center gap-2 transition-all cursor-pointer shadow-lg"
          title="Rời phòng kiểm thử"
        >
          <span className="material-symbols-outlined text-xl">call_end</span>
          <span>Rời phòng</span>
        </button>
      </div>
    </div>
  );
}

/**
 * Trang kiểm thử LiveKit - Giai đoạn 1 (Chỉ chạy ở DEV)
 */
export default function LiveKitTestPage() {
  const [roomName, setRoomName] = useState('kiemjob-test-room');
  const [identity, setIdentity] = useState(() => 'user_' + Math.floor(1000 + Math.random() * 9000));
  const [userName, setUserName] = useState('Người dùng thử nghiệm');
  const [livekitUrl, setLivekitUrl] = useState('');
  const [token, setToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isInRoom, setIsInRoom] = useState(false);

  // Lấy token tự động từ backend endpoint /api/dev/livekit/test-token
  const handleFetchTokenAndJoin = async (e) => {
    e.preventDefault();
    if (!roomName.trim() || !identity.trim()) {
      setError('Vui lòng nhập tên phòng và định danh người dùng');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const url = `${API_BASE}/dev/livekit/test-token?room=${encodeURIComponent(roomName.trim())}&identity=${encodeURIComponent(identity.trim())}&name=${encodeURIComponent(userName.trim())}`;
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`Máy chủ phản hồi lỗi: HTTP ${res.status}`);
      }

      const data = await res.json();
      if (!data.token) {
        throw new Error('Không nhận được token từ máy chủ');
      }

      setLivekitUrl(data.livekitUrl);
      setToken(data.token);
      setIsInRoom(true);
    } catch (err) {
      console.error('Lỗi lấy test token:', err);
      setError(err.message || 'Không thể lấy token thử nghiệm');
    } finally {
      setLoading(false);
    }
  };

  // Hoặc kết nối bằng token nhập thủ công
  const handleJoinManual = (e) => {
    e.preventDefault();
    if (!livekitUrl.trim() || !token.trim()) {
      setError('Vui lòng điền đầy đủ LiveKit URL và Token');
      return;
    }
    setError('');
    setIsInRoom(true);
  };

  return (
    <div className="min-h-screen bg-slate-100 p-4 sm:p-8 flex flex-col items-center justify-center font-sans">
      <div className="w-full max-w-4xl">
        {/* Banner tiêu đề */}
        <div className="mb-6 text-center">
          <span className="inline-block bg-teal-100 text-[#005c55] text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider mb-2">
            Giai đoạn 1 • Kiểm thử kết nối LiveKit WebRTC
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-800">
            KiemJob Video Call Sandbox
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Mở trang này trên 2 trình duyệt hoặc 2 tab khác nhau để kiểm tra hình ảnh và âm thanh trực tiếp.
          </p>
        </div>

        {isInRoom ? (
          <div className="h-[650px] w-full">
            <LiveKitRoom
              serverUrl={livekitUrl}
              token={token}
              connect={true}
              video={true}
              audio={true}
              onDisconnected={() => setIsInRoom(false)}
              onError={(err) => {
                console.error('LiveKit Room Error:', err);
                setError(`Lỗi kết nối LiveKit: ${err.message}`);
                setIsInRoom(false);
              }}
              className="h-full"
            >
              <ActiveRoomView onLeave={() => setIsInRoom(false)} />
              <RoomAudioRenderer />
            </LiveKitRoom>
          </div>
        ) : (
          <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-xl border border-slate-200">
            {error && (
              <div className="mb-5 p-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-2xl flex items-center gap-2">
                <span className="material-symbols-outlined text-lg">error</span>
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleFetchTokenAndJoin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                  Tên phòng kiểm thử (Room Name)
                </label>
                <input
                  type="text"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  placeholder="kiemjob-test-room"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#005c55]/30 focus:border-[#005c55]"
                  required
                />
                <span className="text-[11px] text-slate-400">
                  (Cả 2 tab trình duyệt phải nhập CÙNG tên phòng này để nhìn thấy nhau)
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                    Tên hiển thị (Display Name)
                  </label>
                  <input
                    type="text"
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    placeholder="Nguyễn Văn A"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#005c55]/30 focus:border-[#005c55]"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                    Định danh người dùng (Identity / account.id)
                  </label>
                  <input
                    type="text"
                    value={identity}
                    onChange={(e) => setIdentity(e.target.value)}
                    placeholder="user_123"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#005c55]/30 focus:border-[#005c55]"
                    required
                  />
                  <span className="text-[11px] text-slate-400">
                    (Mỗi tab nên có định danh khác nhau)
                  </span>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 px-6 rounded-2xl bg-[#005c55] hover:bg-[#007952] text-white font-bold text-sm shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {loading ? (
                    <span>Đang lấy token & kết nối LiveKit...</span>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-xl">video_call</span>
                      <span>Lấy Token từ Backend & Tham gia phòng</span>
                    </>
                  )}
                </button>
              </div>
            </form>

            <div className="my-6 flex items-center gap-3">
              <div className="flex-1 border-t border-slate-200" />
              <span className="text-xs text-slate-400 font-medium">Hoặc kết nối trực tiếp với Token có sẵn</span>
              <div className="flex-1 border-t border-slate-200" />
            </div>

            {/* Mục nhập LiveKit URL & Token thủ công */}
            <form onSubmit={handleJoinManual} className="space-y-3">
              <div>
                <input
                  type="text"
                  value={livekitUrl}
                  onChange={(e) => setLivekitUrl(e.target.value)}
                  placeholder="LiveKit Cloud URL (vd: wss://your-subdomain.livekit.cloud)"
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#005c55]/30 focus:border-[#005c55]"
                />
              </div>
              <div>
                <textarea
                  rows="2"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Dán LiveKit Access Token thủ công tại đây..."
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#005c55]/30 focus:border-[#005c55] resize-none"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-xl border border-[#005c55] text-[#005c55] hover:bg-[#005c55]/10 font-bold text-xs transition-colors cursor-pointer"
              >
                Kết nối bằng Token thủ công
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
