/**
 * ringtoneAudio.js
 * Sử dụng Web Audio API để phát âm thanh chuông gọi và chuông chờ tự động
 * Không phụ thuộc vào file MP3 ngoài, không lo lỗi 404 hoặc đường dẫn tĩnh.
 */

class SoundEffects {
  constructor() {
    this.audioCtx = null;
    this.ringInterval = null;
    this.dialInterval = null;
  }

  getAudioContext() {
    if (!this.audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        this.audioCtx = new AudioContextClass();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  /**
   * Phát âm thanh chuông gọi đến (Ringtone - Messenger style)
   */
  startRinging() {
    this.stopAll();
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const playBeep = () => {
      try {
        const now = ctx.currentTime;
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();

        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(440, now); // A4
        osc1.frequency.exponentialRampToValueAtTime(880, now + 0.3);

        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(554.37, now); // C#5
        osc2.frequency.exponentialRampToValueAtTime(1108.73, now + 0.3);

        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(ctx.destination);

        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 0.35);
        osc2.stop(now + 0.35);
      } catch (err) {
        console.warn('Lỗi phát chuông:', err);
      }
    };

    playBeep();
    this.ringInterval = setInterval(playBeep, 1500);
  }

  /**
   * Phát âm thanh tút tút chờ người nhận nhấc máy (Dialing tone)
   */
  startDialing() {
    this.stopAll();
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const playDial = () => {
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(425, now); // Tần số chuẩn Dial Tone

        gain.gain.setValueAtTime(0.08, now);
        gain.gain.setValueAtTime(0.08, now + 0.8);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now);
        osc.stop(now + 0.9);
      } catch (err) {
        console.warn('Lỗi phát âm thanh dialing:', err);
      }
    };

    playDial();
    this.dialInterval = setInterval(playDial, 3000);
  }

  /**
   * Dừng toàn bộ âm thanh
   */
  stopAll() {
    if (this.ringInterval) {
      clearInterval(this.ringInterval);
      this.ringInterval = null;
    }
    if (this.dialInterval) {
      clearInterval(this.dialInterval);
      this.dialInterval = null;
    }
  }
}

export const soundEffects = new SoundEffects();
export default soundEffects;
