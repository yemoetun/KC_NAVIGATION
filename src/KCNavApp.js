import PermissionManager from './PermissionManager.js';
import MapManager from './MapManager.js';
import VoiceOrb from './VoiceOrb.js';
import AINavigator from './AINavigator.js';
import GeocoderService from './GeocoderService.js';
import NavigationController from './NavigationController.js';

export default class KCNavApp {
  constructor() {
    this.mapManager = null;
    this.voiceOrb = null;
    this.ai = new AINavigator();
    this.geocoder = new GeocoderService();
    this.navController = new NavigationController();

    this.userLocation = null;
    this.pendingDest = null;
    this.pendingDestName = null;
    this.pendingRouteInfo = null;

    this.statusBar = document.getElementById('status-bar');
    this.navConfirm = document.getElementById('nav-confirm');
    this.navConfirmText = document.getElementById('nav-confirm-text');
    this.searchInput = document.getElementById('search-input');
    this.suggestionsEl = document.getElementById('suggestions');

    new PermissionManager((loc) => this._init(loc));
  }

  _init(userLocation) {
    this.userLocation = userLocation;
    this.mapManager = new MapManager('map', userLocation);
    this.voiceOrb = new VoiceOrb((transcript) => this._handleVoiceResult(transcript));
    this._bindEvents();
    this._setStatus('Tap the orb or search to navigate');
  }

  _bindEvents() {
    document.getElementById('loc-reset').addEventListener('click', () => {
      if (this.userLocation) this.mapManager.flyTo(this.userLocation);
    });

    let debounce;
    this.searchInput.addEventListener('input', () => {
      clearTimeout(debounce);
      const q = this.searchInput.value.trim();
      if (q.length < 2) { this.suggestionsEl.classList.remove('show'); return; }
      debounce = setTimeout(() => this._doSearch(q), 350);
    });

    this.searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const q = this.searchInput.value.trim();
        if (q) this._handleSearchSelect(q);
      }
    });

    document.getElementById('search-btn').addEventListener('click', () => {
      const q = this.searchInput.value.trim();
      if (q) this._handleSearchSelect(q);
    });

    document.getElementById('btn-nav-yes').addEventListener('click', () => this._confirmNavigation());
    document.getElementById('btn-nav-no').addEventListener('click', () => this._cancelPending());

    document.getElementById('btn-stop-nav').addEventListener('click', () => {
      this.navController.stopNavigation();
      this.mapManager.clearRoute();
      this._setStatus('Navigation stopped. Where to next?');
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.search-container')) this.suggestionsEl.classList.remove('show');
    });
  }

  async _doSearch(query) {
    const results = await this.geocoder.search(query);
    this.suggestionsEl.innerHTML = '';
    if (!results.length) { this.suggestionsEl.classList.remove('show'); return; }

    results.forEach((r) => {
      const div = document.createElement('div');
      div.className = 'suggestion-item';
      div.innerHTML = `<div class="sug-name">${r.name}</div><div class="sug-addr">${r.fullName}</div>`;
      div.addEventListener('click', () => {
        this.searchInput.value = r.name;
        this.suggestionsEl.classList.remove('show');
        this._showRouteConfirm({ lat: r.lat, lng: r.lng }, r.name);
      });
      this.suggestionsEl.appendChild(div);
    });
    this.suggestionsEl.classList.add('show');
  }

  async _handleSearchSelect(query) {
    this.suggestionsEl.classList.remove('show');
    this._setStatus(`Searching for "${query}"...`, true);
    const results = await this.geocoder.search(query);
    if (results.length > 0) {
      const r = results[0];
      this._showRouteConfirm({ lat: r.lat, lng: r.lng }, r.name);
    } else {
      this._setStatus(`No results found for "${query}"`);
    }
  }

  async _handleVoiceResult(transcript) {
    this._setStatus(`You said: "${transcript}"`, true);
    const aiResult = await this.ai.interpretCommand(transcript);
    this._setStatus(aiResult.response, true);

    if (aiResult.place) {
      const results = await this.geocoder.search(aiResult.place);
      if (results.length > 0) {
        const r = results[0];
        this._showRouteConfirm({ lat: r.lat, lng: r.lng }, r.name);
      } else {
        this._setStatus(`Could not find "${aiResult.place}" on the map.`);
      }
    }
  }

  async _showRouteConfirm(dest, name) {
    this.pendingDest = dest;
    this.pendingDestName = name;
    this.mapManager.setDestination(dest);

    const info = await this.mapManager.drawRoute(this.userLocation, dest);
    this.pendingRouteInfo = info;

    let extra = '';
    if (info) {
      const km = (info.distance / 1000).toFixed(1);
      const mins = Math.round(info.duration / 60);
      extra = ` (${km} km, ~${mins} min)`;
    }
    this.navConfirmText.textContent = `Navigate to ${name}?${extra}`;
    this.navConfirm.classList.add('show');
    this._setStatus(`Route to ${name} ready`);
  }

  _confirmNavigation() {
    this.navConfirm.classList.remove('show');
    if (!this.pendingDest) return;

    const steps = this.pendingRouteInfo?.steps || [];
    const coords = this.pendingRouteInfo?.coordinates || [];

    this.navController.startNavigation(
      this.pendingDest,
      this.pendingDestName,
      this.userLocation,
      steps,
      coords,
      // onLocationUpdate
      (loc) => {
        this.userLocation = loc;
        this.mapManager.updateUserLocation(loc);
        // Follow user on map with bearing toward next step
        const bearing = this._getBearingToNextStep(loc);
        this.mapManager.followUser(loc, bearing);
      },
      // onStepChange
      (step) => {
        this._setStatus(step.instruction, true);
      },
      // onArrival
      () => {
        this.mapManager.clearRoute();
        this._setStatus('You have arrived at your destination');
      },
    );
    this._setStatus(`Navigating to ${this.pendingDestName}`, true);
  }

  _getBearingToNextStep(userLoc) {
    const steps = this.navController.steps;
    const idx = this.navController.currentStepIndex;
    const nextStep = steps[idx + 1];
    if (nextStep) {
      return this._calcBearing(userLoc, nextStep.location);
    }
    if (this.pendingDest) {
      return this._calcBearing(userLoc, this.pendingDest);
    }
    return 0;
  }

  _calcBearing(from, to) {
    const dLng = ((to.lng - from.lng) * Math.PI) / 180;
    const lat1 = (from.lat * Math.PI) / 180;
    const lat2 = (to.lat * Math.PI) / 180;
    const y = Math.sin(dLng) * Math.cos(lat2);
    const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
    return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  }

  _cancelPending() {
    this.navConfirm.classList.remove('show');
    this.mapManager.clearRoute();
    this.pendingDest = null;
    this.pendingDestName = null;
    this.pendingRouteInfo = null;
    this._setStatus('Cancelled');
  }

  _setStatus(text, active = false) {
    this.statusBar.textContent = text;
    this.statusBar.classList.toggle('active', active);
  }
}
