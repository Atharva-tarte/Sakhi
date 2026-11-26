/**
 * Open-Source Routing & Off-Route Detection Service
 * AI-Based Women Safety & Security Alert System
 *
 * Implements real-world street routing and deviation monitoring:
 * - Provider-independent: Uses OpenStreetMap / OSRM routing protocol (zero Google Maps API)
 * - Fetches real street geometry, distance, and duration between GPS origin and selected destination
 * - STRICT POLICY: NEVER fabricate or synthesize routes. If OSRM or network routing is unavailable,
 *   returns null and flags error so UI can display "Route unavailable" while keeping map visible.
 * - Off-Route Deviation Engine: Calculates perpendicular distance from user GPS to route Polyline
 * - Accounts for GPS horizontal accuracy error radius to avoid false alerts
 * - Status categories: 'ON_ROUTE' | 'SLIGHT_DEVIATION' | 'OFF_ROUTE'
 */

(function (window) {
  'use strict';

  class SafetyRoutingService {
    constructor(config = window.SAFETY_MAP_CONFIG) {
      this.config = config?.routing || {
        enabled: true,
        serviceUrl: 'https://router.project-osrm.org/route/v1/driving',
        timeoutMs: 6000,
        offRouteThresholdMeters: 75,
        warningThresholdMeters: 45
      };

      this.currentRoute = null; // { coordinates, distanceMeters, durationSeconds, destination }
      this.deviationListeners = new Set();
      this.lastDeviationStatus = 'ON_ROUTE';
    }

    /**
     * Calculate real street route from origin [lng, lat] to destination [lng, lat]
     * @param {Array<number>} origin - [lng, lat]
     * @param {Array<number>} destination - [lng, lat]
     * @param {Object} [meta] - { destName: string }
     * @returns {Promise<Object|null>} Real route data, or null if routing is unavailable
     */
    async calculateRoute(origin, destination, meta = {}) {
      if (!Array.isArray(origin) || !Array.isArray(destination)) {
        throw new Error('Invalid origin or destination coordinates.');
      }

      const oLng = origin[0];
      const oLat = origin[1];
      const dLng = destination[0];
      const dLat = destination[1];

      const serviceUrl = this.config.serviceUrl || window.SAFETY_MAP_CONFIG?.routing?.serviceUrl;
      const timeoutMs = this.config.timeoutMs || window.SAFETY_MAP_CONFIG?.routing?.timeoutMs || 6000;

      // Try OSRM route service
      try {
        const url = `${serviceUrl}/${oLng},${oLat};${dLng},${dLat}?overview=full&geometries=geojson&steps=false`;
        
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), timeoutMs);

        const response = await fetch(url, { signal: controller.signal });
        clearTimeout(timeout);

        if (response.ok) {
          const data = await response.json();
          if (data.code === 'Ok' && data.routes && data.routes.length > 0) {
            const primaryRoute = data.routes[0];
            const coordinates = primaryRoute.geometry.coordinates; // [[lng, lat], ...]
            const distanceMeters = primaryRoute.distance;
            const durationSeconds = primaryRoute.duration;

            this.currentRoute = {
              type: 'osrm',
              coordinates: coordinates,
              distanceMeters: distanceMeters,
              distanceKm: Math.round((distanceMeters / 1000) * 10) / 10,
              durationSeconds: durationSeconds,
              durationMinutes: Math.ceil(durationSeconds / 60),
              origin: origin,
              destination: destination,
              destName: meta.destName || 'Destination'
            };

            return this.currentRoute;
          }
        }
      } catch (err) {
        console.warn('[RoutingService] OSRM route service unavailable or timed out:', err.message);
      }

      // STRICT REQUIREMENT: NEVER display a fabricated, synthetic, or interpolated route.
      // If real routing fails or is offline, clear route and return null.
      this.currentRoute = null;
      return null;
    }

    /**
     * Check if current user position has deviated from the active route
     * @param {Object} pos - { latitude, longitude, accuracy }
     * @returns {Object} Deviation report
     */
    evaluateDeviation(pos) {
      if (!this.currentRoute || !this.currentRoute.coordinates) {
        return { status: 'NO_ACTIVE_ROUTE', distanceMeters: 0 };
      }

      const userPt = [pos.longitude, pos.latitude];
      const rawDistance = window.SafetyLocationService.distanceToPolylineMeters(userPt, this.currentRoute.coordinates);

      // Buffer with GPS accuracy to prevent false alarms in tunnels or tall buildings
      const accuracyBuffer = Math.min(pos.accuracy || 20, 40);
      const effectiveDistance = Math.max(0, rawDistance - (accuracyBuffer * 0.5));

      const offRouteLimit = window.SAFETY_MAP_CONFIG?.routing?.offRouteThresholdMeters || this.config.offRouteThresholdMeters || 75;
      const warningLimit = window.SAFETY_MAP_CONFIG?.routing?.warningThresholdMeters || this.config.warningThresholdMeters || 45;

      let status = 'ON_ROUTE';
      if (effectiveDistance > offRouteLimit) {
        status = 'OFF_ROUTE';
      } else if (effectiveDistance > warningLimit) {
        status = 'SLIGHT_DEVIATION';
      }

      const report = {
        status: status, // 'ON_ROUTE' | 'SLIGHT_DEVIATION' | 'OFF_ROUTE'
        rawDistanceMeters: Math.round(rawDistance),
        effectiveDistanceMeters: Math.round(effectiveDistance),
        accuracyMeters: pos.accuracy || 20,
        thresholdMeters: offRouteLimit
      };

      if (status !== this.lastDeviationStatus) {
        this.lastDeviationStatus = status;
        this._notifyDeviationChange(report);
      }

      return report;
    }

    onDeviationChange(callback) {
      this.deviationListeners.add(callback);
      return () => this.deviationListeners.delete(callback);
    }

    _notifyDeviationChange(report) {
      this.deviationListeners.forEach(fn => {
        try {
          fn(report);
        } catch (e) {
          console.error('[RoutingService] deviation callback error:', e);
        }
      });
    }

    clearRoute() {
      this.currentRoute = null;
      this.lastDeviationStatus = 'ON_ROUTE';
    }
  }

  // Export singleton instance
  window.SafetyRoutingService = SafetyRoutingService;
  window.safetyRoutingService = new SafetyRoutingService();
})(window);
