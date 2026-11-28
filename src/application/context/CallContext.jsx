import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { callApi } from '../../infrastructure/api/callApi';
import { webSocketService } from '../../infrastructure/websocket/WebSocketService';
import { soundEffects } from '../../infrastructure/utils/ringtoneAudio';
import { hasAuthCookie } from '../../infrastructure/utils/cookieUtils';
import { USER } from '../../config/storageKeys';
import IncomingCallModal from '../../presentation/components/call/IncomingCallModal';
import OutgoingCallModal from '../../presentation/components/call/OutgoingCallModal';
import VideoCallModal from '../../presentation/components/call/VideoCallModal';
import { useDialog } from './DialogContext';

const CallContext = createContext(null);

export function useCall() {
  const context = useContext(CallContext);
  if (!context) {
    throw new Error('useCall phải được sử dụng bên trong CallProvider');
  }
  return context;
}

export function CallProvider({ children }) {
  const { alert: dialogAlert } = useDialog();
  // Trạng thái cuộc gọi: 'IDLE' | 'CALLING' (người gọi đang chờ) | 'RINGING' (người nhận đổ chuông) | 'ON_CALL' (đang đàm thoại)
  const [callState, setCallState] = useState('IDLE');
  const [activeCall, setActiveCall] = useState(null);
  const [incomingCall, setIncomingCall] = useState(null);
  const [isAccepting, setIsAccepting] = useState(false);

  // Người dùng hiện tại, đồng bộ hóa khi đăng nhập / đăng xuất
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const raw = localStorage.getItem(USER);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const syncUser = () => {
      try {
        const raw = localStorage.getItem(USER);
        setCurrentUser(raw ? JSON.parse(raw) : null);
      } catch {
        setCurrentUser(null);
      }
    };

    window.addEventListener('storage', syncUser);
    window.addEventListener('authChange', syncUser);
    return () => {
      window.removeEventListener('storage', syncUser);
      window.removeEventListener('authChange', syncUser);
    };
  }, []);

  const activeCallRef = useRef(activeCall);
  activeCallRef.current = activeCall;

  // 1. Quản lý âm thanh chuông theo trạng thái
  useEffect(() => {
    if (callState === 'RINGING') {
      soundEffects.startRinging();
    } else if (callState === 'CALLING') {
      soundEffects.startDialing();
    } else {
      soundEffects.stopAll();
    }

    return () => {
      soundEffects.stopAll();
    };
  }, [callState]);

  // 2. Tự động kiểm tra và phục hồi cuộc gọi đang active khi F5 hoặc mở lại trang
  useEffect(() => {
    if (!currentUser && !hasAuthCookie()) return;

    callApi
      .getActiveCall()
      .then((res) => {
        if (res && res.callId && res.token) {
          console.log('[CallContext] Phục hồi cuộc gọi đang active:', res);
          setActiveCall(res);
          setCallState('ON_CALL');
        }
      })
      .catch(() => {});
  }, [currentUser]);

  // 3. Đăng ký lắng nghe sự kiện cuộc gọi qua WebSocket (/user/queue/calls)
  useEffect(() => {
    if (!currentUser && !hasAuthCookie()) return;

    // Đảm bảo WebSocket kết nối khi có phiên đăng nhập
    webSocketService.connect().catch(() => {});

    console.log('[CallContext] Đăng ký nhận sự kiện /user/queue/calls cho:', currentUser?.email);

    const unsubscribe = webSocketService.subscribeToCallEvents(async (event) => {
      console.log('[CallContext] Nhận sự kiện /user/queue/calls:', event);
      if (!event || !event.type) return;

      switch (event.type) {
        case 'INCOMING_CALL': {
          // Bật popup cuộc gọi đến
          setIncomingCall({
            callId: event.callId,
            conversationId: event.conversationId,
            roomName: event.roomName,
            callerName: event.callerName,
            callerAvatar: event.callerAvatar,
          });
          setCallState('RINGING');
          break;
        }

        case 'CALL_ACCEPTED': {
          // Người nhận đã chấp nhận: Caller nhận thông báo này và tự gọi API lấy token của chính mình
          const current = activeCallRef.current;
          if (current && String(current.callId) === String(event.callId)) {
            soundEffects.stopAll();
            try {
              const res = await callApi.getCallToken(event.callId);
              if (res && res.token) {
                setActiveCall((prev) => ({
                  ...prev,
                  token: res.token,
                  livekitUrl: res.livekitUrl,
                }));
                setCallState('ON_CALL');
              }
            } catch (err) {
              console.error('Lỗi lấy LiveKit Token của Caller:', err);
              resetCall();
            }
          }
          break;
        }

        case 'CALL_REJECTED': {
          soundEffects.stopAll();
          dialogAlert({
            title: 'Cuộc gọi bị từ chối',
            message: 'Đối phương đã từ chối cuộc gọi.',
            variant: 'info',
          });
          resetCall();
          break;
        }

        case 'CALL_CANCELLED': {
          soundEffects.stopAll();
          resetCall();
          break;
        }

        case 'CALL_ENDED': {
          soundEffects.stopAll();
          resetCall();
          break;
        }

        case 'CALL_MISSED': {
          soundEffects.stopAll();
          resetCall();
          break;
        }

        default:
          break;
      }
    });

    return () => {
      unsubscribe();
    };
  }, [currentUser]);

  const resetCall = useCallback(() => {
    soundEffects.stopAll();
    setCallState('IDLE');
    setActiveCall(null);
    setIncomingCall(null);
    setIsAccepting(false);
  }, []);

  // Hành động 1: Người dùng nhấn Bắt đầu gọi
  const startCall = useCallback(
    async (conversationId, partnerName, partnerAvatar) => {
      if (!conversationId) return;
      if (callState !== 'IDLE') {
        await dialogAlert({
          title: 'Đang trong cuộc gọi',
          message: 'Bạn đang có một cuộc gọi khác.',
          variant: 'warning',
        });
        return;
      }

      try {
        setCallState('CALLING');
        setActiveCall({
          conversationId,
          partnerName,
          partnerAvatar,
        });

        const res = await callApi.initiateCall(conversationId);
        setActiveCall({
          callId: res.callId,
          conversationId: res.conversationId,
          roomName: res.roomName,
          livekitUrl: res.livekitUrl,
          partnerName: res.partnerName || partnerName,
          partnerAvatar: res.partnerAvatar || partnerAvatar,
        });
      } catch (err) {
        console.error('Lỗi khởi tạo cuộc gọi:', err);
        const errMsg = err?.response?.data?.message || err?.message || 'Không thể bắt đầu cuộc gọi';
        await dialogAlert({
          title: 'Lỗi cuộc gọi',
          message: errMsg,
          variant: 'error',
        });
        resetCall();
      }
    },
    [callState, resetCall]
  );

  // Hành động 2: Người nhận chấp nhận cuộc gọi
  const acceptIncomingCall = useCallback(async () => {
    if (!incomingCall || !incomingCall.callId) return;

    setIsAccepting(true);
    soundEffects.stopAll();

    try {
      const res = await callApi.acceptCall(incomingCall.callId);
      if (res && res.token) {
        setActiveCall({
          callId: res.callId,
          conversationId: res.conversationId,
          roomName: res.roomName,
          livekitUrl: res.livekitUrl,
          token: res.token,
          partnerName: incomingCall.callerName,
          partnerAvatar: incomingCall.callerAvatar,
        });
        setIncomingCall(null);
        setCallState('ON_CALL');
      }
    } catch (err) {
      console.error('Lỗi chấp nhận cuộc gọi:', err);
      const errMsg = err?.response?.data?.message || err?.message || 'Không thể chấp nhận cuộc gọi';
      await dialogAlert({
        title: 'Lỗi cuộc gọi',
        message: errMsg,
        variant: 'error',
      });
      resetCall();
    } finally {
      setIsAccepting(false);
    }
  }, [incomingCall, resetCall]);

  // Hành động 3: Người nhận từ chối cuộc gọi
  const rejectIncomingCall = useCallback(async () => {
    if (!incomingCall || !incomingCall.callId) return;

    soundEffects.stopAll();
    const callId = incomingCall.callId;
    resetCall();

    try {
      await callApi.rejectCall(callId);
    } catch (err) {
      console.warn('Lỗi từ chối cuộc gọi:', err);
    }
  }, [incomingCall, resetCall]);

  // Hành động 4: Người gọi bấm hủy khi đang đổ chuông
  const cancelOutgoingCall = useCallback(async () => {
    if (!activeCall || !activeCall.callId) {
      resetCall();
      return;
    }

    soundEffects.stopAll();
    const callId = activeCall.callId;
    resetCall();

    try {
      await callApi.cancelCall(callId);
    } catch (err) {
      console.warn('Lỗi hủy cuộc gọi:', err);
    }
  }, [activeCall, resetCall]);

  // Hành động 5: Kết thúc cuộc gọi đang diễn ra
  const endCurrentCall = useCallback(async () => {
    if (!activeCall || !activeCall.callId) {
      resetCall();
      return;
    }

    soundEffects.stopAll();
    const callId = activeCall.callId;
    resetCall();

    try {
      await callApi.endCall(callId);
    } catch (err) {
      console.warn('Lỗi kết thúc cuộc gọi:', err);
    }
  }, [activeCall, resetCall]);

  return (
    <CallContext.Provider
      value={{
        callState,
        activeCall,
        incomingCall,
        startCall,
        acceptIncomingCall,
        rejectIncomingCall,
        cancelOutgoingCall,
        endCurrentCall,
      }}
    >
      {children}

      {/* 1. Modal cuộc gọi đến (Receiver) */}
      {callState === 'RINGING' && incomingCall && (
        <IncomingCallModal
          incomingCall={incomingCall}
          onAccept={acceptIncomingCall}
          onReject={rejectIncomingCall}
          isAccepting={isAccepting}
        />
      )}

      {/* 2. Modal đang đổ chuông (Caller) */}
      {callState === 'CALLING' && activeCall && (
        <OutgoingCallModal
          activeCall={activeCall}
          onCancel={cancelOutgoingCall}
        />
      )}

      {/* 3. Màn hình đàm thoại Video Call (LiveKit Room) */}
      {callState === 'ON_CALL' && activeCall && activeCall.token && (
        <VideoCallModal
          activeCall={activeCall}
          onEndCall={endCurrentCall}
        />
      )}
    </CallContext.Provider>
  );
}

export default CallContext;
