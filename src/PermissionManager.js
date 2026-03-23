import CONFIG from './config.js';

export default class PermissionManager {
  constructor(onGranted) {
    this.onGranted = onGranted;
    this.screen = document.getElementById('permission-screen');
    this.btn = document.getElementById('grant-btn');
    this.status = document.getElementById('perm-status');
    this.userLocation = null;

    this.btn.addEventListener('click', () => this.requestPermissions());
  }

  async requestPermissions() {
    this._setStatus('Requesting location...');
    try {
      const pos = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 10000,
        });
      });
      this.userLocation = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      this._setStatus('Location granted. Requesting microphone...');
    } catch (_e) {
      this._setStatus('Location denied — using Bangkok as default.');
      this.userLocation = { ...CONFIG.DEFAULT_CENTER };
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      this._setStatus('All set. Launching KC NAV...');
    } catch (_e) {
      this._setStatus('Microphone denied — voice features limited.');
    }

    setTimeout(() => {
      this.screen.classList.add('hidden');
      this.onGranted(this.userLocation);
    }, 600);
  }

  _setStatus(text) {
    this.status.textContent = text;
  }
}
