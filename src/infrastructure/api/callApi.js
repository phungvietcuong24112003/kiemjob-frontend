import { apiClient } from './client';

export const callApi = {
  /**
   * Khởi tạo cuộc gọi mới từ conversationId
   * POST /api/calls/initiate
   */
  initiateCall(conversationId) {
    if (!conversationId) {
      throw new Error('conversationId không hợp lệ');
    }
    return apiClient.post('/calls/initiate', { conversationId });
  },

  /**
   * Chấp nhận cuộc gọi (Receiver)
   * POST /api/calls/{callId}/accept
   */
  acceptCall(callId) {
    if (!callId) {
      throw new Error('callId không hợp lệ');
    }
    return apiClient.post(`/calls/${callId}/accept`);
  },

  /**
   * Lấy token của chính mình khi cuộc gọi đã ACCEPTED (Caller / Receiver)
   * GET /api/calls/{callId}/token
   */
  getCallToken(callId) {
    if (!callId) {
      throw new Error('callId không hợp lệ');
    }
    return apiClient.get(`/calls/${callId}/token`);
  },

  /**
   * Từ chối cuộc gọi đến (Receiver)
   * POST /api/calls/{callId}/reject
   */
  rejectCall(callId) {
    if (!callId) {
      throw new Error('callId không hợp lệ');
    }
    return apiClient.post(`/calls/${callId}/reject`);
  },

  /**
   * Hủy cuộc gọi khi đang đổ chuông (Caller)
   * POST /api/calls/{callId}/cancel
   */
  cancelCall(callId) {
    if (!callId) {
      throw new Error('callId không hợp lệ');
    }
    return apiClient.post(`/calls/${callId}/cancel`);
  },

  /**
   * Kết thúc cuộc gọi đang diễn ra
   * POST /api/calls/{callId}/end
   */
  endCall(callId) {
    if (!callId) {
      throw new Error('callId không hợp lệ');
    }
    return apiClient.post(`/calls/${callId}/end`);
  },

  /**
   * Lấy cuộc gọi đang hoạt động (dùng phục hồi sau khi F5)
   * GET /api/calls/active
   */
  getActiveCall() {
    return apiClient.get('/calls/active');
  },
};

export default callApi;
