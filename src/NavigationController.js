export default class NavigationController {
  constructor() {
    this.navigating = false;
    this.destination = null;
    this.watchId = null;
    this._onLocationUpdate = null;
    this._onStepChange = null;
    this._onArrival = null;

    // Route data
    this.steps = [];
    this.coordinates = [];
    this.currentStepIndex = 0;

    // How close (meters) the user must be to advance to next step
    this.STEP_THRESHOLD = 40;
    // Arrival threshold
    this.ARRIVAL_THRESHOLD = 30;

    // DOM
    this.arrowEl = document.getElementById('nav-arrow');
    this.arrowSvg = null;
    this.distBadge = document.getElementById('distance-badge');
    this.distVal = document.getElementById('dist-val');
    this.destNameEl = document.getElementById('dest-name');
    this.stopBtn = document.getElementById('btn-stop-nav');
    this.turnInstr = document.getElementById('turn-instruction');
    this.turnIcon = document.getElementById('turn-icon');
    this.turnText = document.getElementById('turn-text');
    this.turnDist = document.getElementById('turn-dist');
  }

  /**
   * Begin turn-by-turn navigation.
   * @param {{ lat, lng }} dest
   * @param {string} destName
   * @param {{ lat, lng }} userLoc
   * @param {Array} steps — from MapManager.drawRoute
   * @param {Array} coordinates — full route polyline points
   * @param {Function} onLocationUpdate
   * @param {Function} onStepChange — called with step object
   * @param {Function} onArrival
   */
  startNavigation(dest, destName, userLoc, steps, coordinates, onLocationUpdate, onStepChange, onArrival) {
    this.navigating = true;
    this.destination = dest;
    this.steps = steps || [];
    this.coordinates = coordinates || [];
    this.currentStepIndex = 0;
    this._onLocationUpdate = onLocationUpdate;
    this._onStepChange = onStepChange;
    this._onArrival = onArrival;

    // Show UI
    this.arrowEl.classList.add('show');
    this.distBadge.classList.add('show');
    this.stopBtn.classList.add('show');
    this.turnInstr.classList.add('show');
    this.destNameEl.textContent = `to ${destName}`;
    this.arrowSvg = this.arrowEl.querySelector('svg');

    // Show first step
    this._showCurrentStep();
    this._updateDistanceAndArrow(userLoc);
    this._watchPosition();
  }

  stopNavigation() {
    this.navigating = false;
    this.destination = null;
    this.steps = [];
    this.coordinates = [];
    this.currentStepIndex = 0;

    this.arrowEl.classList.remove('show');
    this.distBadge.classList.remove('show');
    this.stopBtn.classList.remove('show');
    this.turnInstr.classList.remove('show');

    if (this.watchId !== null) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = null;
    }
  }

  /** Called on each GPS update. */
  _onGpsUpdate(userLoc) {
    if (!this.navigating) return;

    // Check arrival at final destination
    const distToDest = this._distMeters(userLoc, this.destination);
    if (distToDest < this.ARRIVAL_THRESHOLD) {
      this.stopNavigation();
      if (this._onArrival) this._onArrival();
      return;
    }

    // Check if we've reached the next step's maneuver point
    if (this.currentStepIndex < this.steps.length - 1) {
      const nextStep = this.steps[this.currentStepIndex + 1];
      if (nextStep) {
        const distToNext = this._distMeters(userLoc, nextStep.location);
        if (distToNext < this.STEP_THRESHOLD) {
          this.currentStepIndex++;
          this._showCurrentStep();
          if (this._onStepChange) this._onStepChange(this.steps[this.currentStepIndex]);
        }
      }
    }

    this._updateDistanceAndArrow(userLoc);

    if (this._onLocationUpdate) this._onLocationUpdate(userLoc);
  }

  _updateDistanceAndArrow(userLoc) {
    // Arrow points toward the NEXT step's maneuver point (not final dest)
    let target = this.destination;
    const currentStep = this.steps[this.currentStepIndex];
    const nextStep = this.steps[this.currentStepIndex + 1];

    if (nextStep) {
      target = nextStep.location;
    }

    const bearing = this._calcBearing(userLoc, target);
    if (this.arrowSvg) {
      this.arrowSvg.style.transform = `rotate(${bearing}deg)`;
    }

    // Distance to final destination
    const distKm = this._distKm(userLoc, this.destination);
    this.distVal.textContent = distKm < 1 ? `${Math.round(distKm * 1000)} m` : `${distKm.toFixed(1)} km`;

    // Distance to next maneuver
    if (nextStep) {
      const distToTurn = this._distMeters(userLoc, nextStep.location);
      if (distToTurn < 1000) {
        this.turnDist.textContent = `${Math.round(distToTurn)} m`;
      } else {
        this.turnDist.textContent = `${(distToTurn / 1000).toFixed(1)} km`;
      }
    } else if (currentStep) {
      this.turnDist.textContent = '';
    }
  }

  _showCurrentStep() {
    const step = this.steps[this.currentStepIndex];
    if (!step) return;

    this.turnText.textContent = step.instruction;
    this.turnIcon.innerHTML = this._getTurnIconSvg(step.type, step.modifier);
  }

  /** Returns an SVG string for the turn direction. */
  _getTurnIconSvg(type, modifier) {
    const mod = modifier || '';

    if (type === 'arrive') {
      return `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#00d4ff" stroke-width="2" stroke-linecap="round">
        <circle cx="12" cy="12" r="9"/><path d="M9 12l2 2 4-4"/></svg>`;
    }

    if (mod.includes('right') || type === 'off ramp') {
      return `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#00d4ff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 19V5"/><path d="M5 12l7-7 7 7"/></svg>`;
    }

    if (mod.includes('left')) {
      return `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#00d4ff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 19V5"/><path d="M5 12l7-7 7 7"/></svg>`;
    }

    if (type === 'roundabout' || type === 'rotary') {
      return `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#00d4ff" stroke-width="2" stroke-linecap="round">
        <circle cx="12" cy="12" r="4"/><path d="M12 2v4M12 18v4"/></svg>`;
    }

    // Default: straight arrow
    return `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#00d4ff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M12 19V5"/><path d="M5 12l7-7 7 7"/></svg>`;
  }

  _watchPosition() {
    if (!navigator.geolocation) return;
    this.watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        this._onGpsUpdate(loc);
      },
      () => {},
      { enableHighAccuracy: true },
    );
  }

  _calcBearing(from, to) {
    const dLng = ((to.lng - from.lng) * Math.PI) / 180;
    const lat1 = (from.lat * Math.PI) / 180;
    const lat2 = (to.lat * Math.PI) / 180;
    const y = Math.sin(dLng) * Math.cos(lat2);
    const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
    return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  }

  _distKm(from, to) {
    const R = 6371;
    const dLat = ((to.lat - from.lat) * Math.PI) / 180;
    const dLng = ((to.lng - from.lng) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((from.lat * Math.PI) / 180) * Math.cos((to.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  _distMeters(from, to) {
    return this._distKm(from, to) * 1000;
  }
}
