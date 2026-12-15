/**
 * Reusable MapLibre Map Component & Controller
 * AI-Based Women Safety & Security Alert System
 *
 * Provider-independent map engine rendering OpenStreetMap-compatible dark raster/vector tiles.
 * Shared across:
 * - SOS / Emergency Mode
 * - Location Sharing Setup & Active Screens
 * - Journey Mode Screen
 * - Emergency Contact Live Viewer (live.html)
 *
 * ZERO Google Maps dependencies.
 */

(function (window) {
  'use strict';

  class SafetyMapController {
    /**
     * @param {Object} options
     * @param {HTMLElement|string} options.container - DOM container or element ID
     * @param {string} options.mode - 'sos' | 'locshare' | 'journey' | 'live'
     * @param {Array<number>} [options.initialCenter] - [lng, lat]
     * @param {number} [options.initialZoom]
     * @param {boolean} [options.interactive] - Allow pan/zoom (default true)
     * @param {Function} [options.onRecenter] - Custom recenter handler
     */
    constructor(options = {}) {
      this.container = typeof options.container === 'string'
        ? document.getElementById(options.container)
        : options.container;

      this.mode = options.mode || 'sos';
      this.config = window.SAFETY_MAP_CONFIG || {};
      this.interactive = options.interactive !== undefined ? options.interactive : true;
      this.currentCenter = options.initialCenter || this.config.defaultCenter || [73.8567, 18.5204];
      this.currentZoom = options.initialZoom || this.config.defaultZoom || 15;

      this.map = null;
      this.isLoaded = false;
      this.userMarker = null;
      this.accuracyCircleLayerId = 'user-accuracy-circle';
      this.routeLayerId = 'journey-route-line';
      this.contactMarkers = new Map();
      this.stateOverlay = null;
      this.lastPosition = null;

      this._initDOMOverlay();
      this._initializeMapLibre();
    }

    _initDOMOverlay() {
      if (!this.container) return;

      // Ensure container has relative positioning
      this.container.style.position = 'relative';
      this.container.classList.add('safety-map-wrapper');
      this.container.classList.add('osm-dark-filter');

      // State banner overlay for GPS / Network / Staleness feedback
      this.stateOverlay = document.createElement('div');
      this.stateOverlay.className = 'safety-map-state-overlay hidden';
      this.stateOverlay.innerHTML = `
        <div class="map-state-pill" id="mapStatePill">
          <span class="map-state-icon">📡</span>
          <span class="map-state-msg">Acquiring GPS fix...</span>
        </div>
      `;
      this.container.appendChild(this.stateOverlay);

      // Recenter Button
      const recenterBtn = document.createElement('button');
      recenterBtn.className = 'safety-map-recenter-btn';
      recenterBtn.setAttribute('type', 'button');
      recenterBtn.setAttribute('aria-label', 'Re-center on my location');
      recenterBtn.innerHTML = `
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <polygon points="3 11 22 2 13 21 11 13 3 11"></polygon>
        </svg>
      `;
      recenterBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.recenter();
      });
      this.container.appendChild(recenterBtn);
    }

    _initializeMapLibre() {
      if (!this.container || typeof maplibregl === 'undefined') {
        console.warn('[SafetyMapController] MapLibre GL is not loaded yet or container missing.');
        return;
      }

      const styleSpec = window.buildMapLibreStyle
        ? window.buildMapLibreStyle(this.config)
        : (this.config.styleUrl || 'https://demotiles.maplibre.org/style.json');

      try {
        this.map = new maplibregl.Map({
          container: this.container,
          style: styleSpec,
          center: this.currentCenter,
          zoom: this.currentZoom,
          minZoom: this.config.minZoom || 3,
          maxZoom: this.config.maxZoom || 19,
          attributionControl: false,
          interactive: this.interactive
        });

        // Add subtle compact attribution bottom-left
        this.map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');

        this.map.on('load', () => {
          this.isLoaded = true;
          this._setupMapLayers();
          if (this.lastPosition) {
            this.updateUserPosition(this.lastPosition);
          }
        });

        this.map.on('error', (e) => {
          console.warn('[SafetyMapController] Map tile load warning:', e);
        });
      } catch (err) {
        console.error('[SafetyMapController] Failed to initialize MapLibre map:', err);
        this.showState('unavailable', 'Map rendering error. Retrying...');
      }
    }

    _setupMapLayers() {
      if (!this.map) return;

      // Accuracy circle source & layer (GeoJSON Polygon)
      if (!this.map.getSource('user-accuracy-source')) {
        this.map.addSource('user-accuracy-source', {
          type: 'geojson',
          data: {
            type: 'FeatureCollection',
            features: []
          }
        });

        let haloColor = '#06B6D4';
        if (this.mode === 'sos') haloColor = '#EF4444';
        else if (this.mode === 'locshare') haloColor = '#2563EB';

        this.map.addLayer({
          id: this.accuracyCircleLayerId,
          type: 'fill',
          source: 'user-accuracy-source',
          paint: {
            'fill-color': haloColor,
            'fill-opacity': 0.12
          }
        });

        this.map.addLayer({
          id: this.accuracyCircleLayerId + '-stroke',
          type: 'line',
          source: 'user-accuracy-source',
          paint: {
            'line-color': haloColor,
            'line-width': 1.5,
            'line-opacity': 0.4
          }
        });
      }

      // Journey route source & layer
      if (!this.map.getSource('journey-route-source')) {
        this.map.addSource('journey-route-source', {
          type: 'geojson',
          data: {
            type: 'FeatureCollection',
            features: []
          }
        });

        this.map.addLayer({
          id: this.routeLayerId + '-glow',
          type: 'line',
          source: 'journey-route-source',
          paint: {
            'line-color': '#06B6D4',
            'line-width': 8,
            'line-opacity': 0.35,
            'line-blur': 3
          }
        });

        this.map.addLayer({
          id: this.routeLayerId,
          type: 'line',
          source: 'journey-route-source',
          paint: {
            'line-color': '#22D3EE',
            'line-width': 4,
            'line-cap': 'round',
            'line-join': 'round'
          }
        });
      }
    }

    /**
     * Update user location beacon, accuracy radius, and map center
     */
    updateUserPosition(pos, recenter = true) {
      if (!pos || typeof pos.latitude !== 'number' || typeof pos.longitude !== 'number') {
        return;
      }

      this.lastPosition = pos;
      const lngLat = [pos.longitude, pos.latitude];
      this.currentCenter = lngLat;

      // 1. Create or update DOM user marker
      if (!this.userMarker && typeof maplibregl !== 'undefined' && this.map) {
        const markerEl = this._createUserMarkerElement();
        this.userMarker = new maplibregl.Marker({
          element: markerEl,
          anchor: 'center'
        }).setLngLat(lngLat).addTo(this.map);
      } else if (this.userMarker) {
        this.userMarker.setLngLat(lngLat);
        this._updateMarkerHeading(pos.heading);
      }

      // 2. Update GeoJSON accuracy circle
      if (this.isLoaded && this.map && this.map.getSource('user-accuracy-source')) {
        const accuracyMeters = pos.accuracy || 20;
        const circleFeature = this._createGeoJsonCircle(lngLat, accuracyMeters);
        this.map.getSource('user-accuracy-source').setData({
          type: 'FeatureCollection',
          features: [circleFeature]
        });
      }

      // 3. Smooth pan to user position
      if (recenter && this.map && this.interactive) {
        this.map.easeTo({
          center: lngLat,
          duration: 900,
          essential: true
        });
      }
    }

    _createUserMarkerElement() {
      const el = document.createElement('div');
      el.className = `safety-map-user-beacon beacon-mode-${this.mode}`;

      const isEmergency = (this.mode === 'sos');
      el.innerHTML = `
        <div class="beacon-pulse-ring-outer"></div>
        <div class="beacon-pulse-ring-inner"></div>
        <div class="beacon-core-disc ${isEmergency ? 'emergency-red' : 'safety-cyan'}">
          <div class="beacon-heading-arrow" style="display: none;"></div>
          <div class="beacon-center-white-dot"></div>
        </div>
      `;
      return el;
    }

    _updateMarkerHeading(heading) {
      if (!this.userMarker) return;
      const el = this.userMarker.getElement();
      const arrow = el.querySelector('.beacon-heading-arrow');
      if (arrow) {
        if (typeof heading === 'number' && !isNaN(heading)) {
          arrow.style.display = 'block';
          arrow.style.transform = `rotate(${heading}deg)`;
        } else {
          arrow.style.display = 'none';
        }
      }
    }

    /**
     * Approximates a circle as a GeoJSON polygon given center and radius in meters
     */
    _createGeoJsonCircle(center, radiusInMeters, points = 32) {
      const coords = {
        latitude: center[1],
        longitude: center[0]
      };

      const km = radiusInMeters / 1000;
      const ret = [];
      const distanceX = km / (111.320 * Math.cos((coords.latitude * Math.PI) / 180));
      const distanceY = km / 110.574;

      for (let i = 0; i < points; i++) {
        const theta = (i / points) * (2 * Math.PI);
        const x = distanceX * Math.cos(theta);
        const y = distanceY * Math.sin(theta);
        ret.push([coords.longitude + x, coords.latitude + y]);
      }
      ret.push(ret[0]);

      return {
        type: 'Feature',
        geometry: {
          type: 'Polygon',
          coordinates: [ret]
        }
      };
    }

    /**
     * Add or update auxiliary contact marker (e.g. Mother, Father, Destination)
     */
    setContactMarker(id, name, lngLat, color = '#2DD4BF') {
      if (!this.map || typeof maplibregl === 'undefined') return;

      if (this.contactMarkers.has(id)) {
        const existingMarker = this.contactMarkers.get(id);
        existingMarker.setLngLat(lngLat);
        const tagEl = existingMarker.getElement()?.querySelector('.contact-marker-tag');
        if (tagEl && name) {
          tagEl.textContent = name;
        }
        return;
      }

      const el = document.createElement('div');
      el.className = 'safety-map-contact-marker';
      el.innerHTML = `
        <div class="contact-marker-tag">${name}</div>
        <div class="contact-marker-pin" style="--pin-color: ${color}">
          <div class="contact-pin-glow"></div>
          <div class="contact-pin-dot"></div>
        </div>
      `;

      const marker = new maplibregl.Marker({
        element: el,
        anchor: 'bottom'
      }).setLngLat(lngLat).addTo(this.map);

      this.contactMarkers.set(id, marker);
    }

    removeContactMarker(id) {
      if (this.contactMarkers.has(id)) {
        this.contactMarkers.get(id).remove();
        this.contactMarkers.delete(id);
      }
    }

    /**
     * Set route line coordinates for Journey Mode
     * @param {Array<Array<number>>} coordinates - [[lng, lat], ...]
     * @param {boolean} [fitBounds=true]
     */
    setRouteCoordinates(coordinates, fitBounds = true) {
      if (!this.map || !this.isLoaded) return;
      const source = this.map.getSource('journey-route-source');
      if (source && Array.isArray(coordinates)) {
        source.setData({
          type: 'FeatureCollection',
          features: [
            {
              type: 'Feature',
              geometry: {
                type: 'LineString',
                coordinates: coordinates
              }
            }
          ]
        });

        // Fit bounds to whole route if multiple points exist
        if (fitBounds && coordinates.length > 1) {
          const bounds = new maplibregl.LngLatBounds();
          coordinates.forEach(pt => bounds.extend(pt));
          this.map.fitBounds(bounds, { padding: 45, maxZoom: 16 });
        }
      }
    }

    clearRouteCoordinates() {
      if (!this.map || !this.isLoaded) return;
      const source = this.map.getSource('journey-route-source');
      if (source) {
        source.setData({
          type: 'FeatureCollection',
          features: []
        });
      }
    }

    /**
     * Update UI State Overlay (Loading, Permission Denied, Stale, Offline, Off-Route)
     */
    showState(state, customMessage) {
      if (!this.stateOverlay) return;

      const pill = this.stateOverlay.querySelector('#mapStatePill');
      const icon = this.stateOverlay.querySelector('.map-state-icon');
      const msg = this.stateOverlay.querySelector('.map-state-msg');

      this.stateOverlay.classList.remove('hidden');
      pill.className = `map-state-pill state-${state}`;

      switch (state) {
        case 'permission-denied':
          icon.textContent = '🔒';
          msg.textContent = customMessage || 'Location access denied in browser settings.';
          break;
        case 'unavailable':
          icon.textContent = '⚠️';
          msg.textContent = customMessage || 'GPS signal unavailable. Searching...';
          break;
        case 'low-accuracy':
          icon.textContent = '📍';
          msg.textContent = customMessage || 'Low GPS accuracy. Move near window.';
          break;
        case 'stale':
          icon.textContent = '⏳';
          msg.textContent = customMessage || 'Stale location. Connecting...';
          break;
        case 'offline':
          icon.textContent = '🌐';
          msg.textContent = customMessage || 'Device offline. Reconnecting...';
          break;
        case 'off-route':
          icon.textContent = '⚠️';
          msg.textContent = customMessage || 'Off scheduled route! Alerting contact.';
          break;
        case 'route-unavailable':
          icon.textContent = '🗺️';
          msg.textContent = customMessage || 'Route unavailable • Live tracking active';
          break;
        case 'ended':
          icon.textContent = '✓';
          msg.textContent = customMessage || 'Emergency session ended.';
          break;
        case 'active':
          this.stateOverlay.classList.add('hidden');
          break;
        default:
          icon.textContent = '📡';
          msg.textContent = customMessage || 'Connecting to live location...';
          break;
      }
    }

    hideState() {
      if (this.stateOverlay) {
        this.stateOverlay.classList.add('hidden');
      }
    }

    recenter() {
      if (this.map && this.lastPosition) {
        const lngLat = [this.lastPosition.longitude, this.lastPosition.latitude];
        this.map.flyTo({
          center: lngLat,
          zoom: Math.max(this.map.getZoom(), 16),
          essential: true
        });
      }
    }

    resize() {
      if (this.map) {
        this.map.resize();
      }
    }

    destroy() {
      this.contactMarkers.forEach(m => m.remove());
      this.contactMarkers.clear();

      if (this.userMarker) {
        this.userMarker.remove();
        this.userMarker = null;
      }

      if (this.map) {
        this.map.remove();
        this.map = null;
      }
      this.isLoaded = false;
    }
  }

  // Export to window
  window.SafetyMapController = SafetyMapController;
})(window);
