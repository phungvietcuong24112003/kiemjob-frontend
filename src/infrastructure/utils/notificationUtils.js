
/**
 * Lấy trạng thái cấp quyền thông báo hiện tại của trình duyệt.
 * Trả về: 'unsupported' | 'default' | 'granted' | 'denied'
 */
export function getNotificationPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

/**
 * Xin quyền hiển thị thông báo trình duyệt.
 * Hàm này chỉ được gọi từ thao tác click chủ động của người dùng.
 */
export async function requestNotificationPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }

  if (Notification.permission === 'granted') {
    return 'granted';
  }

  if (Notification.permission === 'denied') {
    return 'denied';
  }

  try {
    const result = await Notification.requestPermission();
    console.log('[Notification] Quyền thông báo sau khi yêu cầu:', result);
    return result;
  } catch (err) {
    console.warn('[Notification] Lỗi khi xin quyền thông báo:', err);
    return 'default';
  }
}

/**
 * Hiển thị thông báo tin nhắn mới trên màn hình Windows Desktop.
 * Định dạng:
 * - Tiêu đề: 'KiemJob - Tin nhắn mới'
 * - Nội dung: '[Tên người gửi]: [Nội dung tin nhắn cắt ngắn]'
 */
export function showChatNotification({
  title,
  senderName,
  content,
  body,
  conversationId,
  onClick,
}) {
  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    Notification.permission !== 'granted'
  ) {
    console.log(
      '[Notification] Bỏ qua Desktop Notification Toast (permission =',
      typeof window !== 'undefined' && 'Notification' in window
        ? Notification.permission
        : 'unsupported',
      ')'
    );
    return null;
  }

  try {
    const notificationTitle = title || 'KiemJob - Tin nhắn mới';

    // Rút gọn nội dung nếu quá dài để hiển thị vừa vặn trên khay thông báo Windows
    const cleanSnippet = content
      ? content.length > 80
        ? content.slice(0, 80) + '...'
        : content
      : '';

    let notificationBody = body;
    if (!notificationBody) {
      if (senderName && cleanSnippet) {
        notificationBody = `${senderName}: ${cleanSnippet}`;
      } else {
        notificationBody = cleanSnippet || 'Bạn có tin nhắn mới';
      }
    }

    console.log('[Notification] Hiển thị Windows Desktop Toast:', {
      title: notificationTitle,
      body: notificationBody,
      conversationId,
    });

    // Không truyền icon .svg vì Windows Action Center không hỗ trợ ảnh SVG cho Native Toasts
    const notification = new Notification(notificationTitle, {
      body: notificationBody,
      tag: conversationId ? `kiemjob-chat-${conversationId}` : undefined,
    });

    notification.onclick = () => {
      try {
        window.focus();
      } catch {}

      if (typeof onClick === 'function') {
        onClick();
      }

      notification.close();
    };

    // Tự đóng sau 8 giây để tránh tràn khay thông báo nếu người dùng không bấm
    setTimeout(() => {
      try {
        notification.close();
      } catch {}
    }, 8000);

    return notification;
  } catch (err) {
    console.warn('Lỗi hiển thị thông báo desktop:', err);
    return null;
  }
}

/**
 * Điều phối thao tác bật thông báo dùng chung cho cả Candidate và Recruiter:
 * 1. Nếu 'denied': Hướng dẫn mở cài đặt trình duyệt để cho phép lại.
 * 2. Nếu 'granted': Phát thông báo thử nghiệm để người dùng xác nhận.
 * 3. Nếu 'default': Yêu cầu cấp quyền và phát thông báo thử nghiệm nếu được cấp.
 */
function emitDialogAlert(title, message, variant = 'info') {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent('kiemjob:dialog-alert', {
      detail: { title, message, variant },
    })
  );
}

export async function handleEnableNotifications(setPermissionState) {
  const current = getNotificationPermission();

  if (current === 'unsupported') {
    emitDialogAlert(
      'Không hỗ trợ thông báo',
      'Trình duyệt của bạn hiện không hỗ trợ tính năng thông báo Desktop.',
      'warning'
    );
    return 'unsupported';
  }

  if (current === 'denied') {
    emitDialogAlert(
      'Thông báo đang bị chặn',
      'Thông báo đã bị chặn trong cài đặt trình duyệt.\n\n' +
        'Để bật lại quyền thông báo:\n' +
        '1. Nhấp vào biểu tượng ổ khóa (hoặc cài đặt trang web) bên trái thanh địa chỉ URL.\n' +
        '2. Chuyển mục "Thông báo" (Notifications) sang "Cho phép" (Allow).\n' +
        '3. Tải lại trang (F5) để kích hoạt.',
      'warning'
    );
    if (typeof setPermissionState === 'function') {
      setPermissionState('denied');
    }
    return 'denied';
  }

  if (current === 'granted') {
    if (typeof setPermissionState === 'function') {
      setPermissionState('granted');
    }
    showChatNotification({
      title: 'KiemJob - Tin nhắn mới',
      senderName: 'Hệ thống KiemJob',
      content: 'Thông báo trên màn hình đang hoạt động bình thường!',
    });
    return 'granted';
  }

  // Trạng thái 'default': yêu cầu người dùng cấp quyền
  const result = await requestNotificationPermission();
  if (typeof setPermissionState === 'function') {
    setPermissionState(result);
  }

  if (result === 'granted') {
    showChatNotification({
      title: 'KiemJob - Tin nhắn mới',
      senderName: 'Hệ thống KiemJob',
      content: 'Đã bật thông báo trên màn hình thành công!',
    });
  } else if (result === 'denied') {
    emitDialogAlert(
      'Thông báo chưa được cấp quyền',
      'Bạn đã chọn chặn thông báo.\n' +
        'Nếu muốn nhận thông báo khi có tin nhắn mới, vui lòng mở cài đặt trình duyệt để cho phép.',
      'warning'
    );
  }

  return result;
}

// =========================================================================
// ÂM THANH VÀ TIÊU ĐỀ TAB THÔNG BÁO TIN NHẮN (SINGLETON AUDIO & TAB BLINK)
// =========================================================================

let cachedAudioCtx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;

  try {
    if (!cachedAudioCtx || cachedAudioCtx.state === 'closed') {
      cachedAudioCtx = new AudioCtx();
    }
    if (cachedAudioCtx.state === 'suspended') {
      cachedAudioCtx.resume().catch(() => {});
    }
    return cachedAudioCtx;
  } catch (err) {
    return null;
  }
}

// Khởi tạo và unlock trước audio context khi người dùng chạm hoặc click lần đầu
if (typeof window !== 'undefined') {
  const unlockAudio = () => {
    try {
      const ctx = getAudioContext();
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    } catch {}
  };
  window.addEventListener('click', unlockAudio, { once: true, passive: true });
  window.addEventListener('keydown', unlockAudio, { once: true, passive: true });
  window.addEventListener('touchstart', unlockAudio, { once: true, passive: true });
}

/**
 * Phát âm thanh thông báo tin nhắn nhẹ nhàng bằng Web Audio API (Dùng lại Singleton context).
 * Không vượt quá giới hạn 6 AudioContext của Chromium, tự động resume khi bị suspended.
 */
export function playNotificationSound() {
  if (typeof window === 'undefined') return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const playBeep = () => {
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        // Hai nốt chuông thanh thoát D5 (587.33Hz) -> A5 (880Hz)
        osc.frequency.setValueAtTime(587.33, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.08);

        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now);
        osc.stop(now + 0.28);
      } catch {}
    };

    if (ctx.state === 'suspended') {
      ctx.resume().then(playBeep).catch(() => {});
    } else {
      playBeep();
    }
  } catch (err) {
    // Trình duyệt chặn autoplay thì bỏ qua an toàn
  }
}

let originalTitle = typeof document !== 'undefined' ? document.title : 'KiemJob';
let titleBlinkInterval = null;

/**
 * Nhấp nháy tiêu đề tab trình duyệt khi có tin nhắn mới mà người dùng đang mở tab/cửa sổ khác.
 */
export function flashTabTitle(senderName) {
  if (typeof document === 'undefined') return;
  if (!document.title.includes('💬')) {
    originalTitle = document.title;
  }
  if (titleBlinkInterval) {
    clearInterval(titleBlinkInterval);
  }

  let isAlert = true;
  const alertText = `(1) 💬 Tin nhắn mới từ ${senderName || 'KiemJob'}!`;

  titleBlinkInterval = setInterval(() => {
    document.title = isAlert ? alertText : originalTitle;
    isAlert = !isAlert;
  }, 1000);

  const stopBlink = () => {
    if (titleBlinkInterval) {
      clearInterval(titleBlinkInterval);
      titleBlinkInterval = null;
    }
    document.title = originalTitle;
    window.removeEventListener('focus', stopBlink);
    window.removeEventListener('click', stopBlink);
  };

  window.addEventListener('focus', stopBlink, { once: true });
  window.addEventListener('click', stopBlink, { once: true });
}
