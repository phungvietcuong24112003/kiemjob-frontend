import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { conversationApi } from '../../infrastructure/api/conversationApi';
import { webSocketService } from '../../infrastructure/websocket/WebSocketService';
import { hasAuthCookie } from '../../infrastructure/utils/cookieUtils';
import { USER } from '../../config/storageKeys';
import { ROLES } from '../../domain/constants/roles';
import {
  getNotificationPermission,
  showChatNotification,
  handleEnableNotifications,
  playNotificationSound,
  flashTabTitle,
} from '../../infrastructure/utils/notificationUtils';

const ChatContext = createContext(null);

export function formatChatTime(time) {
  if (!time) return 'Mới';
  try {
    const d = new Date(time);
    if (isNaN(d.getTime())) return time;
    const now = new Date();
    const isToday =
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear();

    if (isToday) {
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }

    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const isYesterday =
      d.getDate() === yesterday.getDate() &&
      d.getMonth() === yesterday.getMonth() &&
      d.getFullYear() === yesterday.getFullYear();

    if (isYesterday) {
      return 'Hôm qua';
    }

    return `${d.getDate()}/${d.getMonth() + 1}`;
  } catch {
    return 'Mới';
  }
}

export function ChatProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(() => {
    if (!hasAuthCookie()) return null;
    try {
      const stored = localStorage.getItem(USER);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [conversations, setConversations] = useState([]);
  const [loadingConversations, setLoadingConversations] = useState(false);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState(() =>
    getNotificationPermission()
  );
  const [activeChatToast, setActiveChatToast] = useState(null);

  const dismissChatToast = useCallback(() => {
    setActiveChatToast(null);
  }, []);

  // Tự động tắt popup thông báo tin nhắn mới sau 6 giây
  useEffect(() => {
    if (!activeChatToast) return;
    const timer = setTimeout(() => {
      setActiveChatToast(null);
    }, 6000);
    return () => clearTimeout(timer);
  }, [activeChatToast]);

  const enableNotifications = useCallback(async () => {
    return handleEnableNotifications(setNotificationPermission);
  }, []);


  // Dọn dẹp cache tin nhắn cũ trong localStorage nếu có
  useEffect(() => {
    try {
      if (typeof localStorage !== 'undefined') {
        Object.keys(localStorage).forEach((key) => {
          if (key.startsWith('kiemjob_chat_thread_')) {
            localStorage.removeItem(key);
          }
        });
      }
    } catch { }
  }, []);

  // Sync user from localStorage if cookie exists
  const loadUser = useCallback(() => {
    if (!hasAuthCookie()) {
      setCurrentUser(null);
      setConversations([]);
      try {
        webSocketService.disconnect();
      } catch {}
      return;
    }
    try {
      const stored = localStorage.getItem(USER);
      if (stored) {
        setCurrentUser(JSON.parse(stored));
      } else {
        setCurrentUser(null);
        try {
          webSocketService.disconnect();
        } catch {}
      }
    } catch {
      setCurrentUser(null);
      try {
        webSocketService.disconnect();
      } catch {}
    }
  }, []);

  useEffect(() => {
    loadUser();
    window.addEventListener('authChange', loadUser);
    window.addEventListener('storage', loadUser);
    return () => {
      window.removeEventListener('authChange', loadUser);
      window.removeEventListener('storage', loadUser);
    };
  }, [loadUser]);

  const isLoggedIn = Boolean(currentUser);

  // Fetch real conversations from backend
  const fetchConversations = useCallback(async () => {
    if (!hasAuthCookie()) {
      setConversations([]);
      return;
    }

    setLoadingConversations(true);
    try {
      const res = await conversationApi.getConversations();
      if (Array.isArray(res)) {
        setConversations((prev) => {
          // Bảo lưu unreadCount đang có trong state khi gộp danh sách mới
          return res.map((conv) => {
            const existing = prev.find((p) => String(p.id) === String(conv.id));
            const existingUnread = existing?.unreadCount || 0;
            return {
              ...conv,
              unreadCount: Math.max(conv.unreadCount || 0, existingUnread),
            };
          });
        });
      } else {
        setConversations([]);
      }
    } catch (err) {
      console.warn('Chưa thể tải danh sách cuộc trò chuyện từ API:', err);
      setConversations([]);
    } finally {
      setLoadingConversations(false);
    }
  }, []);

  useEffect(() => {
    if (!isLoggedIn) {
      setIsChatOpen(false);
      setIsMinimized(false);
      setConversations([]);
      return;
    }

    fetchConversations();
  }, [isLoggedIn, fetchConversations]);


  // Refs để lưu trữ trạng thái mới nhất cho WebSocket listener mà không gây re-subscribe liên tục
  const conversationsRef = useRef(conversations);
  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

  const activeConversationIdRef = useRef(activeConversationId);
  useEffect(() => {
    activeConversationIdRef.current = activeConversationId;
  }, [activeConversationId]);

  const isChatOpenRef = useRef(isChatOpen);
  useEffect(() => {
    isChatOpenRef.current = isChatOpen;
  }, [isChatOpen]);

  const isMinimizedRef = useRef(isMinimized);
  useEffect(() => {
    isMinimizedRef.current = isMinimized;
  }, [isMinimized]);

  // Cache ID các tin nhắn đã kích hoạt thông báo (tránh lặp lại khi nhận từ nhiều kênh WS)
  const processedMessageIdsRef = useRef(new Set());

  // Xử lý thông báo tin nhắn đến (chuông, popup toast, nhấp nháy tab, desktop notification)
  const handleIncomingMessageNotification = useCallback((newMsg) => {
    if (!newMsg?.conversationId || !newMsg?.id) {
      return;
    }

    // 1. Không hiển thị thông báo cho tin nhắn do chính ứng viên gửi
    const senderType = String(newMsg.senderType || '').toLowerCase();
    if (senderType === 'candidate' || senderType === 'role_candidate') {
      return;
    }

    // 2. Khử trùng lặp: nếu ID tin nhắn này đã được xử lý thông báo trong phiên thì bỏ qua
    if (processedMessageIdsRef.current.has(newMsg.id)) {
      return;
    }
    processedMessageIdsRef.current.add(newMsg.id);
    if (processedMessageIdsRef.current.size > 200) {
      const first = processedMessageIdsRef.current.values().next().value;
      processedMessageIdsRef.current.delete(first);
    }

    const conversationId = newMsg.conversationId;

    // Tìm thông tin hội thoại trong danh sách hiện tại
    const conversation = conversationsRef.current.find(
      (c) => String(c.id) === String(conversationId)
    );

    const isCurrentActive =
      isChatOpenRef.current &&
      !isMinimizedRef.current &&
      String(activeConversationIdRef.current) === String(conversationId);

    // Cập nhật danh sách hội thoại và số tin chưa đọc
    setConversations((prev) => {
      const exists = prev.some((c) => String(c.id) === String(conversationId));
      if (!exists) {
        const optimisticConv = {
          id: conversationId,
          companyName: newMsg.senderName || 'Nhà tuyển dụng',
          recruiterName: newMsg.senderName || 'Nhà tuyển dụng',
          companyLogo: newMsg.senderAvatar || null,
          lastMessage: newMsg.content,
          lastMessageTime: newMsg.createdAt || new Date().toISOString(),
          unreadCount: isCurrentActive ? 0 : 1,
        };
        fetchConversations();
        return [optimisticConv, ...prev];
      }

      return prev.map((c) => {
        if (String(c.id) !== String(conversationId)) {
          return c;
        }

        return {
          ...c,
          lastMessage: newMsg.content,
          lastMessageTime: newMsg.createdAt || new Date().toISOString(),
          unreadCount: isCurrentActive
            ? 0
            : (c.unreadCount || 0) + 1,
        };
      });
    });

    const senderName =
      newMsg.senderName ||
      conversation?.companyName ||
      conversation?.recruiterName ||
      'Nhà tuyển dụng';

    const senderAvatar =
      newMsg.senderAvatar ||
      conversation?.companyLogo ||
      null;

    // 1. Luôn luôn phát âm thanh chuông khi có tin nhắn từ đối phương
    playNotificationSound();

    // 2. Nhấp nháy tiêu đề tab nếu người dùng đang ở tab/cửa sổ khác
    if (typeof document !== 'undefined' && (document.hidden || !document.hasFocus())) {
      flashTabTitle(senderName);
    }

    // 3. Kích hoạt In-App Toast thông báo nổi trên màn hình (luôn xuất hiện để phản hồi rõ ràng)
    setActiveChatToast({
      id: newMsg.id,
      conversationId,
      senderName,
      senderAvatar,
      content: newMsg.content,
      createdAt: newMsg.createdAt,
    });

    // 4. Hiển thị thông báo màn hình OS (Desktop Notification nếu đã cấp quyền)
    showChatNotification({
      title: 'KiemJob - Tin nhắn mới',
      senderName,
      content: newMsg.content,
      conversationId,
      onClick: () => {
        setActiveConversationId(conversationId);
        setIsChatOpen(true);
        setIsMinimized(false);

        setConversations((prev) =>
          prev.map((c) =>
            String(c.id) === String(conversationId)
              ? { ...c, unreadCount: 0 }
              : c
          )
        );
      },
    });
  }, [fetchConversations]);

  // Nhận thông báo tin nhắn mới cho tài khoản Candidate qua /user/queue/messages
  useEffect(() => {
    const role = String(currentUser?.role || '')
      .toLowerCase()
      .replace(/^role_/, '');

    if (
      !isLoggedIn ||
      !currentUser?.email ||
      role !== 'candidate'
    ) {
      return;
    }

    console.log('[ChatContext] Đăng ký nhận thông báo qua /user/queue/messages cho:', currentUser.email);

    const unsubscribe = webSocketService.subscribeToUserMessages(
      (newMsg) => {
        console.log('[ChatContext] Nhận tin nhắn từ /user/queue/messages:', newMsg);
        handleIncomingMessageNotification(newMsg);
      }
    );

    return () => {
      unsubscribe();
    };
  }, [
    isLoggedIn,
    currentUser?.email,
    currentUser?.role,
    handleIncomingMessageNotification,
  ]);


  // Connect WebSocket when candidate logs in & listen to status
  useEffect(() => {
    if (!isLoggedIn || !currentUser?.email) {
      setWsConnected(false);
      try {
        webSocketService.disconnect();
      } catch {}
      return;
    }

    setWsConnected(webSocketService.isConnected());

    const removeListener = webSocketService.addListener((event) => {
      if (event === 'connected') {
        setWsConnected(true);
        fetchConversations();
      } else if (event === 'disconnected' || event === 'error') {
        setWsConnected(false);
      }
    });

    webSocketService
      .connect()
      .then((client) => {
        setWsConnected(Boolean(client));
      })
      .catch(() => {
        setWsConnected(false);
      });

    return () => {
      removeListener();
    };
  }, [isLoggedIn, currentUser]);

  // Load messages when activeConversationId changes
  useEffect(() => {
    if (!activeConversationId || !isLoggedIn) {
      setMessages([]);
      return;
    }

    let isMounted = true;
    setLoadingMessages(true);

    // Tải tin nhắn từ backend bằng REST
    conversationApi
      .getMessages(activeConversationId)
      .then((res) => {
        if (isMounted && Array.isArray(res)) {
          setMessages(res);
        }
      })
      .catch((err) => {
        console.warn('Lỗi tải tin nhắn cuộc hội thoại:', err);
      })
      .finally(() => {
        if (isMounted) setLoadingMessages(false);
      });

    // Subscribe WebSocket cho cuộc trò chuyện đang active
    const unsubscribe = webSocketService.subscribeToConversation(activeConversationId, (newMsg) => {
      if (!isMounted || !newMsg) return;

      // Xử lý thông báo (chuông, toast, cập nhật snippet hội thoại nếu chưa xử lý)
      handleIncomingMessageNotification(newMsg);

      setMessages((prev) => {
        // 1. Đã có id thật thì bỏ qua
        if (prev.some((m) => m.id === newMsg.id)) {
          return prev;
        }

        // 2. Tìm tin nhắn optimistic tạm thời vừa gửi
        const optimisticIndex = prev.findIndex((m) => {
          const isTemp =
            m.isOptimistic === true ||
            (typeof m.id === 'string' && m.id.startsWith('temp_')) ||
            (typeof m.id === 'number' && m.id > 1000000000000);

          if (!isTemp) return false;

          const sameContent = (m.content || '').trim() === (newMsg.content || '').trim();
          const sameSender =
            !m.senderType ||
            !newMsg.senderType ||
            m.senderType.toLowerCase() === newMsg.senderType.toLowerCase();

          return sameContent && sameSender;
        });

        let updated;
        if (optimisticIndex !== -1) {
          updated = [...prev];
          updated[optimisticIndex] = newMsg;
        } else {
          updated = [...prev, newMsg];
        }

        // 3. Khử trùng lặp an toàn theo ID
        const seenIds = new Set();
        const deduplicated = [];
        for (const msg of updated) {
          if (msg.id && !seenIds.has(msg.id)) {
            seenIds.add(msg.id);
            deduplicated.push(msg);
          }
        }

        return deduplicated;
      });

      // Cập nhật tóm tắt tin nhắn ở danh sách cuộc trò chuyện
      setConversations((prev) =>
        prev.map((c) =>
          String(c.id) === String(activeConversationId)
            ? { ...c, lastMessage: newMsg.content, lastMessageTime: 'Vừa xong' }
            : c
        )
      );
    });

    return () => {
      isMounted = false;
      if (unsubscribe) unsubscribe();
    };
  }, [activeConversationId, isLoggedIn, handleIncomingMessageNotification]);

  // Polling REST fallback 10s khi WebSocket chưa kết nối
  useEffect(() => {
    if (!activeConversationId || !isLoggedIn || wsConnected) return;

    const intervalId = setInterval(async () => {
      try {
        const res = await conversationApi.getMessages(activeConversationId);
        if (Array.isArray(res)) {
          setMessages((prev) => {
            // Giữ lại các tin nhắn optimistic chưa được đồng bộ
            const pendingOptimistic = prev.filter(
              (m) => m.isOptimistic || (typeof m.id === 'string' && m.id.startsWith('temp_'))
            );
            const combined = [...res, ...pendingOptimistic];
            const seen = new Set();
            return combined.filter((m) => {
              if (!m.id || seen.has(m.id)) return false;
              seen.add(m.id);
              return true;
            });
          });
        }
      } catch { }
    }, 10000);

    return () => clearInterval(intervalId);
  }, [activeConversationId, isLoggedIn, wsConnected]);

  // Active conversation object
  const activeConversation = conversations.find((c) => String(c.id) === String(activeConversationId)) || null;

  // Total unread count
  const unreadTotal = isLoggedIn
    ? conversations.reduce((acc, c) => acc + (c.unreadCount || 0), 0)
    : 0;

  // Open chat with a specific conversation
  const openChat = useCallback((conversationId) => {
    const targetId = conversationId || conversations[0]?.id;
    if (!targetId) return;

    setActiveConversationId(targetId);
    setIsChatOpen(true);
    setIsMinimized(false);
    setActiveChatToast(null);

    // Mark as read locally
    setConversations((prev) =>
      prev.map((c) => (String(c.id) === String(targetId) ? { ...c, unreadCount: 0 } : c))
    );
  }, [conversations]);

  // Create or open chat with a specific recruiter
  const openChatWithRecruiter = useCallback(async ({ candidateId, recruiterId, companyId }) => {
    try {
      const res = await conversationApi.createConversation({
        candidateId: candidateId || undefined,
        recruiterId: recruiterId || undefined,
        companyId: companyId || undefined,
      });

      if (res && res.id) {
        setConversations((prev) => {
          const exists = prev.some((c) => String(c.id) === String(res.id));
          return exists ? prev.map((c) => (String(c.id) === String(res.id) ? res : c)) : [res, ...prev];
        });
        setActiveConversationId(res.id);
        setIsChatOpen(true);
        setIsMinimized(false);
        return res;
      }
    } catch (err) {
      console.error('Không thể tạo hoặc mở cuộc trò chuyện với nhà tuyển dụng:', err);
      throw err;
    }
  }, []);

  // Close chat completely
  const closeChat = useCallback(() => {
    setIsChatOpen(false);
    setIsMinimized(false);
  }, []);

  // Minimize chat to floating circle
  const minimizeChat = useCallback(() => {
    setIsMinimized(true);
  }, []);

  // Restore chat from minimized
  const restoreChat = useCallback(() => {
    setIsMinimized(false);
  }, []);

  // Mark all as read
  const markAllAsRead = useCallback(() => {
    setConversations((prev) => prev.map((c) => ({ ...c, unreadCount: 0 })));
  }, []);

  // Send message as candidate
  const sendMessage = useCallback(async (content) => {
    const text = content?.trim();
    if (!text || !activeConversationId) return;

    const tempId = `temp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const optimisticMsg = {
      id: tempId,
      conversationId: activeConversationId,
      senderType: currentUser?.role || ROLES.CANDIDATE,
      content: text,
      createdAt: new Date().toISOString(),
      isOptimistic: true,
    };

    // Update message thread optimistically
    setMessages((prev) => [...prev, optimisticMsg]);

    // Update conversation snippet in list
    setConversations((prev) =>
      prev.map((c) =>
        String(c.id) === String(activeConversationId)
          ? { ...c, lastMessage: `Bạn: ${text}`, lastMessageTime: 'Vừa xong' }
          : c
      )
    );

    // 1. Gửi qua WebSocket
    const wsSent = webSocketService.sendMessage(activeConversationId, text);

    // 2. Nếu WebSocket chưa kết nối hoặc thất bại, fallback sang REST API
    if (!wsSent) {
      try {
        const saved = await conversationApi.sendMessage(activeConversationId, text);
        if (saved && saved.id) {
          setMessages((prev) =>
            prev.map((m) => (m.id === tempId ? saved : m))
          );
        }
      } catch (err) {
        setMessages((prev) => prev.filter((m) => m.id !== tempId));
        console.error('Lỗi gửi tin nhắn qua REST API fallback:', err);
        throw new Error('Kết nối chat chưa sẵn sàng. Vui lòng thử lại sau giây lát.');
      }
    }
  }, [activeConversationId, currentUser]);

  const deleteConversation = useCallback(async (conversationId) => {
    if (!conversationId) return;
    await conversationApi.deleteConversation(conversationId);
    setConversations((prev) => prev.filter((c) => String(c.id) !== String(conversationId)));
    setMessagesByConv((prev) => {
      const next = { ...prev };
      delete next[conversationId];
      return next;
    });
    if (String(activeConversationId) === String(conversationId)) {
      setActiveConversationId(null);
      setIsChatOpen(false);
    }
  }, [activeConversationId]);

  return (
    <ChatContext.Provider
      value={{
        currentUser,
        isLoggedIn,
        conversations,
        loadingConversations,
        activeConversationId,
        activeConversation,
        isChatOpen,
        isMinimized,
        messages,
        loadingMessages,
        unreadTotal,
        wsConnected,
        openChat,
        openChatWithRecruiter,
        closeChat,
        minimizeChat,
        restoreChat,
        markAllAsRead,
        sendMessage,
        deleteConversation,
        fetchConversations,
        enableNotifications,
        notificationPermission,
        activeChatToast,
        dismissChatToast,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
}

export function useChat() {
  const context = useContext(ChatContext);
  return context || {};
}

export default ChatContext;
