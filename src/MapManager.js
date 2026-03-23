import CONFIG from './config.js';

export default class MapManager {
  constructor(containerId, center) {
    mapboxgl.accessToken = CONFIG.MAPBOX_TOKEN;

    this.map = new mapboxgl.Map({
      container: containerId,
      style: CONFIG.MAP_STYLE,
      center: [center.lng, center.lat],
      zoom: CONFIG.MAP_ZOOM,
      pitch: CONFIG.MAP_PITCH,
      attributionControl: false,
    });

    this.userMarker = null;
    this.destMarker = null;
    this.userLocation = center;

    this.map.on('load', () => this._addUserMarker(center));
  }

  updateUserLocation(loc) {
    this.userLocation = loc;
    if (this.userMarker) this.userMarker.setLngLat([loc.lng, loc.lat]);
  }

  /** Center map on user and rotate to a bearing. */
  followUser(loc, bearing) {
    this.map.easeTo({
      center: [loc.lng, loc.lat],
      bearing: bearing,
      pitch: 60,
      zoom: 17,
      duration: 800,
    });
  }

  flyTo(loc, zoom = 15) {
    this.map.flyTo({ center: [loc.lng, loc.lat], zoom, pitch: CONFIG.MAP_PITCH, duration: 1500 });
  }

  setDestination(loc) {
    if (this.destMarker) this.destMarker.remove();
    const el = document.createElement('div');
    el.className = 'marker-dest';
    this.destMarker = new mapboxgl.Marker({ element: el })
      .setLngLat([loc.lng, loc.lat])
      .addTo(this.map);
  }

  /**
   * Fetch route with full step-by-step turn instructions.
   * Returns { distance, duration, coordinates, steps }
   */
  async drawRoute(start, end) {
    const url =
      `https://api.mapbox.com/directions/v5/mapbox/driving/` +
      `${start.lng},${start.lat};${end.lng},${end.lat}` +
      `?geometries=geojson&steps=true&banner_instructions=true&access_token=${CONFIG.MAPBOX_TOKEN}`;

    try {
      const res = await fetch(url);
      const data = await res.json();
      if (!data.routes?.[0]) return null;

      const route = data.routes[0];
      const geojson = { type: 'Feature', geometry: route.geometry };

      this._renderRouteLayer(geojson);
      this._fitRouteBounds(route.geometry.coordinates);

      // Extract step-by-step turn instructions
      const steps = [];
      if (route.legs?.[0]?.steps) {
        for (const step of route.legs[0].steps) {
          const maneuver = step.maneuver;
          steps.push({
            instruction: step.name ? `${this._maneuverText(maneuver)} onto ${step.name}` : this._maneuverText(maneuver),
            type: maneuver.type,
            modifier: maneuver.modifier || null,
            location: { lng: maneuver.location[0], lat: maneuver.location[1] },
            distance: step.distance,
            duration: step.duration,
          });
        }
      }

      return {
        distance: route.distance,
        duration: route.duration,
        coordinates: route.geometry.coordinates.map(c => ({ lng: c[0], lat: c[1] })),
        steps: steps,
      };
    } catch (err) {
      console.error('Route error:', err);
      return null;
    }
  }

  clearRoute() {
    ['route-line', 'route-glow'].forEach((id) => {
      if (this.map.getLayer(id)) this.map.removeLayer(id);
    });
    if (this.map.getSource('route')) this.map.removeSource('route');
    if (this.destMarker) { this.destMarker.remove(); this.destMarker = null; }
  }

  _maneuverText(maneuver) {
    const mod = maneuver.modifier || '';
    switch (maneuver.type) {
      case 'turn':
        if (mod.includes('left'))  return 'Turn left';
        if (mod.includes('right')) return 'Turn right';
        return 'Turn';
      case 'merge':       return 'Merge ' + mod;
      case 'fork':        return mod.includes('left') ? 'Keep left' : 'Keep right';
      case 'roundabout':
      case 'rotary':      return 'Enter roundabout';
      case 'exit roundabout':
      case 'exit rotary':  return 'Exit roundabout';
      case 'depart':      return 'Head ' + mod;
      case 'arrive':      return 'You have arrived';
      case 'continue':    return 'Continue ' + mod;
      case 'end of road':
        if (mod.includes('left'))  return 'At end of road, turn left';
        if (mod.includes('right')) return 'At end of road, turn right';
        return 'End of road';
      case 'new name':    return 'Continue';
      case 'on ramp':     return 'Take the ramp';
      case 'off ramp':    return 'Take the exit';
      default:            return maneuver.type.replace(/_/g, ' ');
    }
  }

  _addUserMarker(loc) {
    const el = document.createElement('div');
    el.className = 'marker-user';
    this.userMarker = new mapboxgl.Marker({ element: el })
      .setLngLat([loc.lng, loc.lat])
      .addTo(this.map);
  }

  _renderRouteLayer(geojson) {
    if (this.map.getSource('route')) {
      this.map.getSource('route').setData(geojson);
      return;
    }
    this.map.addSource('route', { type: 'geojson', data: geojson });
    this.map.addLayer({
      id: 'route-glow',
      type: 'line',
      source: 'route',
      paint: { 'line-color': '#00d4ff', 'line-width': 8, 'line-opacity': 0.25, 'line-blur': 6 },
    });
    this.map.addLayer({
      id: 'route-line',
      type: 'line',
      source: 'route',
      paint: { 'line-color': '#00d4ff', 'line-width': 4, 'line-opacity': 0.85 },
    });
  }

  _fitRouteBounds(coords) {
    const bounds = coords.reduce(
      (b, c) => b.extend(c),
      new mapboxgl.LngLatBounds(coords[0], coords[0]),
    );
    this.map.fitBounds(bounds, { padding: 80, pitch: CONFIG.MAP_PITCH, duration: 1200 });
  }
}
