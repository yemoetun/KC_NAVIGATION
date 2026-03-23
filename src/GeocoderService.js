import CONFIG from './config.js';

export default class GeocoderService {
  async search(query) {
    const url =
      `https://api.mapbox.com/geocoding/v5/mapbox.places/` +
      `${encodeURIComponent(query)}.json` +
      `?country=${CONFIG.GEOCODER_COUNTRY}` +
      `&access_token=${CONFIG.MAPBOX_TOKEN}` +
      `&limit=${CONFIG.GEOCODER_LIMIT}`;

    try {
      const res = await fetch(url);
      const data = await res.json();
      return (data.features || []).map((f) => ({
        name: f.text,
        fullName: f.place_name,
        lng: f.center[0],
        lat: f.center[1],
      }));
    } catch (err) {
      console.error('Geocoder error:', err);
      return [];
    }
  }
}
