import CONFIG from './config.js';

export default class VoiceOrb {
  constructor(onResult) {
    this.onResult = onResult;
    this.container = document.getElementById('voice-orb');
    this.timerCircle = document.getElementById('timer-circle');
    this.listening = false;
    this.recognition = null;
    this.timerInterval = null;
    this.startTime = 0;
    this.audioContext = null;
    this.analyser = null;
    this._audioStream = null;

    this.container.addEventListener('click', () => this.toggle());
    this._initSpeechRecognition();
  }

  toggle() {
    this.listening ? this.stop() : this.start();
  }

  async start() {
    if (!this.recognition) return;
    this.listening = true;
    this.container.classList.add('listening');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
      const source = this.audioContext.createMediaStreamSource(stream);
      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = 256;
      source.connect(this.analyser);
      this._audioStream = stream;
      this._trackAmplitude();
    } catch (_e) { /* continue without amplitude */ }

    try { this.recognition.start(); } catch (_e) { /* already started */ }
    this._startTimer();
  }

  stop() {
    this.listening = false;
    this.container.classList.remove('listening');
    clearInterval(this.timerInterval);
    try { this.recognition?.stop(); } catch (_e) {}
    if (this._audioStream) {
      this._audioStream.getTracks().forEach((t) => t.stop());
      this._audioStream = null;
    }
    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
      this.analyser = null;
    }
  }

  _initSpeechRecognition() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    this.recognition = new SR();
    this.recognition.lang = 'en-US';
    this.recognition.interimResults = false;
    this.recognition.maxAlternatives = 1;
    this.recognition.continuous = false;

    this.recognition.onresult = (e) => {
      const transcript = e.results[0][0].transcript;
      this.stop();
      this.onResult(transcript);
    };
    this.recognition.onerror = () => this.stop();
    this.recognition.onend = () => { if (this.listening) this.stop(); };
  }

  _trackAmplitude() {
    if (!this.listening || !this.analyser) return;
    const data = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteFrequencyData(data);
    const avg = data.reduce((a, b) => a + b, 0) / data.length;
    const speed = Math.max(0.3, 1.5 - (avg / 128) * 1.2);
    this.container.style.setProperty('--breathe-speed', speed + 's');
    requestAnimationFrame(() => this._trackAmplitude());
  }

  _startTimer() {
    this.startTime = Date.now();
    const circumference = 2 * Math.PI * 42;
    this.timerCircle.style.strokeDasharray = circumference;
    this.timerCircle.style.strokeDashoffset = 0;

    this.timerInterval = setInterval(() => {
      const elapsed = Date.now() - this.startTime;
      const progress = Math.min(elapsed / CONFIG.LISTEN_DURATION, 1);
      this.timerCircle.style.strokeDashoffset = circumference * progress;
      if (elapsed >= CONFIG.LISTEN_DURATION) this.stop();
    }, 50);
  }
}
