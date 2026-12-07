/**
 * Device GPS & Location Tracking Service with Reference-Counted Multi-Consumer Subscriptions
 * AI-Based Women Safety & Security Alert System
 *
 * Implements real-time browser/device geolocation tracking:
 * - Centralized hardware watcher with reference counting (no duplicate watchers)
 * - Consumer-based subscriptions (e.g. 'sos', 'locshare', 'journey')
 * - High-accuracy watchPosition stream with adaptive battery profile
 * - Permissions handling (prompt, granted, denied)
 * - Accuracy verification, speed, heading, staleness watchdog
 * - Native bridge abstraction (window.NativeLocationBridge for Capacitor/Cordova/Android background tracking)
 * - Geometric utility methods (Haversine distance, cross-track point-to-segment distance)
 * - Clean teardown and hardware resource release
 */

(function (window) {
  'use strict';

  class SafetyLocationService {
    constructor(config = window.SAFETY_MAP_CONFIG) {
      this.config = config || {};
      this.watchId = null;
      this.lastPosition = null;
      this.lastTimestamp = null;
      this.staleTimer = null;

      // Multi-Consumer Reference Counting
      this.consumers = new Map(); // consumerId => { options, callback }

      // Observable States
      this.permissionState = 'unknown'; // 'unknown' | 'prompt' | 'granted' | 'denied'
      this.gpsState = 'idle'; // 'idle' | 'initializing' | 'active' | 'low-accuracy' | 'unavailable' | 'stale'
      this.networkState = navigator.onLine ? 'online' : 'offline';

      // Event Callbacks
      this.locationListeners = new Set();
      this.stateListeners = new Set();
      this.errorListeners = new Set();

      this._initNetworkMonitoring();
      this._checkInitialPermissions();
      this._bindNativeBridge();
    }

    _initNetworkMonitoring() {
      window.addEventListener('online', () => {
        this.networkState = 'online';
        this._notifyStateChange();
      });
      window.addEventListener('offline', () => {
        this.networkState = 'offline';
        this._notifyStateChange();
      });
    }

    async _checkInitialPermissions() {
      if (navigator.permissions && navigator.permissions.query) {
        try {
          const status = await navigator.permissions.query({ name: 'geolocation' });
          this.permissionState = status.state;
          status.onchange = () => {
            this.permissionState = status.state;
            this._notifyStateChange();
          };
        } catch (e) {
          // Permissions query not supported on some platforms
          this.permissionState = 'prompt';
        }
      }
    }

    /**
     * Native Background Geolocation Bridge Interface
     * Supports Capacitor NativeSafety continuous multi-provider GPS + custom native bridges
     */
    _bindNativeBridge() {
      this._nativeListenerAttached = false;
      const attachBridge = () => {
        if (window.NativeLocationBridge && typeof window.NativeLocationBridge.onLocationUpdate === 'function') {
          window.NativeLocationBridge.onLocationUpdate((nativePos) => {
            this.ingestNativePosition(nativePos);
          });
        }
        if (!this._nativeListenerAttached && window.Capacitor?.Plugins?.NativeSafety?.addListener) {
          try {
            window.Capacitor.Plugins.NativeSafety.addListener('nativeLocationUpdate', (nativePos) => {
              this.ingestNativePosition(nativePos);
            });
            this._nativeListenerAttached = true;
          } catch (e) {
            console.warn('[LocationService] Capacitor nativeLocationUpdate bind notice:', e);
          }
        }
      };

      attachBridge();
      if (!this._nativeListenerAttached) {
        window.addEventListener('DOMContentLoaded', attachBridge);
        setTimeout(attachBridge, 800);
      }
    }

    ingestNativePosition(nativePos) {
      if (!nativePos || nativePos.latitude == null || nativePos.longitude == null) return;
      this._handlePositionSuccess({
        coords: {
          latitude: Number(nativePos.latitude),
          longitude: Number(nativePos.longitude),
          accuracy: nativePos.accuracy != null ? Number(nativePos.accuracy) : 25,
          altitude: nativePos.altitude != null ? Number(nativePos.altitude) : null,
          speed: nativePos.speed != null ? Number(nativePos.speed) : null,
          heading: nativePos.heading != null ? Number(nativePos.heading) : null
        },
        timestamp: nativePos.timestamp || Date.now()
      });
    }

    /**
     * Reference-Counted Consumer Subscription
     * When any feature (SOS, Journey, Location Sharing) subscribes, GPS hardware watcher activates.
     * When all features unsubscribe, hardware watcher turns off cleanly to save battery.
     *
     * @param {string} consumerId - e.g. 'sos', 'locshare-setup', 'locshare-active', 'journey'
     * @param {Function} [onLocationCallback]
     * @param {Object} [options] - Consumer specific requirements
     */
    subscribe(consumerId, onLocationCallback = null, options = {}) {
      if (!consumerId) consumerId = `consumer_${Date.now()}`;
      
      this.consumers.set(consumerId, {
        callback: onLocationCallback,
        options: options
      });

      console.log(`[LocationService] Subscribed: '${consumerId}' (Active consumers: ${this.consumers.size})`);

      // Ensure native Android multi-provider location updates also start immediately
      if (window.Capacitor?.Plugins?.NativeSafety?.startNativeLocationUpdates) {
        window.Capacitor.Plugins.NativeSafety.startNativeLocationUpdates()
          .then((res) => {
            if (res && res.latitude != null && res.longitude != null) {
              this.ingestNativePosition(res);
            }
          })
          .catch(() => {});
      }

      // Ensure hardware watcher is active
      if (this.watchId === null) {
        this._startHardwareWatcher();
      }

      // If last position exists, immediately emit to subscriber
      if (this.lastPosition && typeof onLocationCallback === 'function') {
        try {
          onLocationCallback(this.lastPosition);
        } catch (e) {
          console.error(`[LocationService] Error in consumer callback '${consumerId}':`, e);
        }
      }

      // Return unsubscription function
      return () => this.unsubscribe(consumerId);
    }

    /**
     * Unsubscribe a consumer. If zero consumers remain, releases GPS hardware.
     */
    unsubscribe(consumerId) {
      if (!this.consumers.has(consumerId)) return;
      this.consumers.delete(consumerId);
      console.log(`[LocationService] Unsubscribed: '${consumerId}' (Active consumers: ${this.consumers.size})`);

      if (this.consumers.size === 0) {
        this._stopHardwareWatcher();
      }
    }

    /**
     * Backward-compatible manual start
     */
    startWatching() {
      return this.subscribe('default');
    }

    /**
     * Backward-compatible manual stop
     */
    stopWatching() {
      this.unsubscribe('default');
    }

    _startHardwareWatcher() {
      if (!('geolocation' in navigator)) {
        this.gpsState = 'unavailable';
        this._notifyError(new Error('Geolocation is not supported on this device.'));
        this._notifyStateChange();
        return false;
      }

      if (this.watchId !== null) return true;

      this.gpsState = 'initializing';
      this._notifyStateChange();

      // Check if any consumer needs emergency high accuracy
      let highAccuracy = this.config.gps?.enableHighAccuracy ?? true;
      let timeout = this.config.gps?.timeoutMs ?? 12000;
      let maximumAge = this.config.gps?.maximumAgeMs ?? 0;

      const options = {
        enableHighAccuracy: highAccuracy,
        timeout: timeout,
        maximumAge: maximumAge
      };

      try {
        this.watchId = navigator.geolocation.watchPosition(
          (pos) => this._handlePositionSuccess(pos),
          (err) => this._handlePositionError(err),
          options
        );
      } catch (err) {
        console.error('[LocationService] watchPosition exception:', err);
        this.gpsState = 'unavailable';
        this._notifyStateChange();
        return false;
      }

      // Also pull fast native LocationManager fix concurrently when in Android APK
      if (window.Capacitor?.Plugins?.NativeSafety?.getBestLocation) {
        window.Capacitor.Plugins.NativeSafety.getBestLocation()
          .then((res) => {
            if (res && res.success && res.latitude != null && res.longitude != null) {
              this.ingestNativePosition(res);
            }
          })
          .catch(() => {});
      }

      this._resetStaleWatchdog();
      return true;
    }

    _stopHardwareWatcher() {
      if (this.watchId !== null) {
        navigator.geolocation.clearWatch(this.watchId);
        this.watchId = null;
      }

      if (this.staleTimer) {
        clearInterval(this.staleTimer);
        this.staleTimer = null;
      }

      this.gpsState = 'idle';
      this._notifyStateChange();
    }

    /**
     * Fetch a single immediate position fix (Native Android first, then WebView GPS/Network)
     */
    async getCurrentPosition() {
      // 1. Try instant native LocationManager fix first on Android APK
      if (window.Capacitor?.Plugins?.NativeSafety?.getBestLocation) {
        try {
          const nativeLoc = await window.Capacitor.Plugins.NativeSafety.getBestLocation();
          if (nativeLoc && nativeLoc.success && nativeLoc.latitude != null && nativeLoc.longitude != null) {
            this.ingestNativePosition(nativeLoc);
            return this.lastPosition;
          }
        } catch (e) {
          console.warn('[LocationService] Native getBestLocation fallback:', e);
        }
      }

      return new Promise((resolve, reject) => {
        if (!('geolocation' in navigator)) {
          reject(new Error('Geolocation is not supported'));
          return;
        }

        const options = {
          enableHighAccuracy: true,
          timeout: 5000,
          maximumAge: 60000
        };

        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const data = this._formatPosition(pos);
            this.lastPosition = data;
            this.lastTimestamp = Date.now();
            resolve(data);
          },
          () => {
            // Coarse network location fallback so indoor GPS never hangs
            navigator.geolocation.getCurrentPosition(
              (coarsePos) => {
                const data = this._formatPosition(coarsePos);
                this.lastPosition = data;
                this.lastTimestamp = Date.now();
                resolve(data);
              },
              (err2) => reject(err2),
              { enableHighAccuracy: false, timeout: 6000, maximumAge: 300000 }
            );
          },
          options
        );
      });
    }

    _handlePositionSuccess(position) {
      const formatted = this._formatPosition(position);
      this.lastPosition = formatted;
      this.lastTimestamp = Date.now();
      this.permissionState = 'granted';

      // Evaluate accuracy state
      const maxAcc = this.config.gps?.maxAcceptableAccuracyMeters || 60;
      if (formatted.accuracy && formatted.accuracy > maxAcc) {
        this.gpsState = 'low-accuracy';
      } else {
        this.gpsState = 'active';
      }

      // Notify global listeners
      this._notifyLocation(formatted);

      // Notify consumer callbacks
      this.consumers.forEach((sub, id) => {
        if (typeof sub.callback === 'function') {
          try {
            sub.callback(formatted);
          } catch (e) {
            console.error(`[LocationService] Consumer callback error '${id}':`, e);
          }
        }
      });

      this._notifyStateChange();
      this._resetStaleWatchdog();
    }

    _handlePositionError(error) {
      switch (error.code) {
        case error.PERMISSION_DENIED:
          this.permissionState = 'denied';
          this.gpsState = 'unavailable';
          break;
        case error.POSITION_UNAVAILABLE:
          if (!this.lastPosition) this.gpsState = 'unavailable';
          break;
        case error.TIMEOUT:
          if (!this.lastPosition) {
            this.gpsState = 'unavailable';
            // Fallback to native Android multi-provider fix or coarse WebView location
            if (window.Capacitor?.Plugins?.NativeSafety?.getBestLocation) {
              window.Capacitor.Plugins.NativeSafety.getBestLocation()
                .then((res) => {
                  if (res && res.success && res.latitude != null) this.ingestNativePosition(res);
                })
                .catch(() => {});
            }
          }
          break;
        default:
          this.gpsState = 'unavailable';
          break;
      }

      this._notifyError(error);
      this._notifyStateChange();
    }

    _formatPosition(position) {
      const coords = position.coords;
      return {
        latitude: coords.latitude,
        longitude: coords.longitude,
        accuracy: coords.accuracy !== null ? Math.round(coords.accuracy * 10) / 10 : null,
        altitude: coords.altitude !== null ? Math.round(coords.altitude * 10) / 10 : null,
        speed: coords.speed !== null ? Math.round(coords.speed * 10) / 10 : null,
        heading: coords.heading !== null ? Math.round(coords.heading * 10) / 10 : null,
        timestamp: position.timestamp || Date.now(),
        isoTime: new Date(position.timestamp || Date.now()).toISOString()
      };
    }

    _resetStaleWatchdog() {
      if (this.staleTimer) {
        clearInterval(this.staleTimer);
      }

      const thresholdMs = (this.config.gps?.staleThresholdSeconds || 30) * 1000;
      this.staleTimer = setInterval(() => {
        if (this.watchId !== null && this.lastTimestamp) {
          const elapsed = Date.now() - this.lastTimestamp;
          if (elapsed > thresholdMs && this.gpsState !== 'stale' && this.gpsState !== 'unavailable') {
            this.gpsState = 'stale';
            this._notifyStateChange();
          }
        }
      }, 5000);
    }

    // Event Subscriptions
    onLocation(callback) {
      this.locationListeners.add(callback);
      if (this.lastPosition) {
        callback(this.lastPosition);
      }
      return () => this.locationListeners.delete(callback);
    }

    onStateChange(callback) {
      this.stateListeners.add(callback);
      callback(this.getState());
      return () => this.stateListeners.delete(callback);
    }

    onError(callback) {
      this.errorListeners.add(callback);
      return () => this.errorListeners.delete(callback);
    }

    getState() {
      return {
        permissionState: this.permissionState,
        gpsState: this.gpsState,
        networkState: this.networkState,
        isStale: this.gpsState === 'stale',
        activeConsumersCount: this.consumers.size,
        lastUpdated: this.lastTimestamp,
        staleSeconds: this.lastTimestamp ? Math.floor((Date.now() - this.lastTimestamp) / 1000) : null
      };
    }

    _notifyLocation(pos) {
      this.locationListeners.forEach((fn) => {
        try {
          fn(pos);
        } catch (e) {
          console.error('[SafetyLocationService] location callback error:', e);
        }
      });
    }

    _notifyStateChange() {
      const state = this.getState();
      this.stateListeners.forEach((fn) => {
        try {
          fn(state);
        } catch (e) {
          console.error('[SafetyLocationService] state callback error:', e);
        }
      });
    }

    _notifyError(err) {
      this.errorListeners.forEach((fn) => {
        try {
          fn(err);
        } catch (e) {
          console.error('[SafetyLocationService] error callback error:', e);
        }
      });
    }

    /* =========================================================================
       GEOMETRY UTILITIES (Provider-Independent Haversine & Cross-Track Distance)
       ========================================================================= */
    
    /**
     * Calculate Great-Circle distance between two points in meters (Haversine formula)
     */
    static calculateDistanceMeters(lat1, lon1, lat2, lon2) {
      const R = 6371000; // Earth radius in meters
      const toRad = Math.PI / 180;
      const dLat = (lat2 - lat1) * toRad;
      const dLon = (lon2 - lon1) * toRad;
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      return R * c;
    }

    /**
     * Calculate minimum perpendicular distance from a point to a route line string
     * @param {Array<number>} point - [lng, lat]
     * @param {Array<Array<number>>} polyline - [[lng1, lat1], [lng2, lat2], ...]
     * @returns {number} Minimum distance in meters
     */
    static distanceToPolylineMeters(point, polyline) {
      if (!Array.isArray(polyline) || polyline.length < 2) return Infinity;

      let minDistance = Infinity;
      const pLng = point[0];
      const pLat = point[1];

      for (let i = 0; i < polyline.length - 1; i++) {
        const aLng = polyline[i][0];
        const aLat = polyline[i][1];
        const bLng = polyline[i + 1][0];
        const bLat = polyline[i + 1][1];

        const dist = SafetyLocationService._distanceToSegmentMeters(pLat, pLng, aLat, aLng, bLat, bLng);
        if (dist < minDistance) {
          minDistance = dist;
        }
      }

      return minDistance;
    }

    static _distanceToSegmentMeters(pLat, pLng, aLat, aLng, bLat, bLng) {
      // Projected coordinates approximation in planar meters around average latitude
      const avgLat = ((aLat + bLat) / 2) * (Math.PI / 180);
      const mPerDegLat = 111132.92;
      const mPerDegLng = 111412.84 * Math.cos(avgLat);

      const px = pLng * mPerDegLng;
      const py = pLat * mPerDegLat;
      const ax = aLng * mPerDegLng;
      const ay = aLat * mPerDegLat;
      const bx = bLng * mPerDegLng;
      const by = bLat * mPerDegLat;

      const dx = bx - ax;
      const dy = by - ay;
      const lenSq = dx * dx + dy * dy;

      if (lenSq === 0) {
        return Math.hypot(px - ax, py - ay);
      }

      // Projection factor t
      let t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
      t = Math.max(0, Math.min(1, t));

      const projX = ax + t * dx;
      const projY = ay + t * dy;

      return Math.hypot(px - projX, py - projY);
    }
  }

  // Export singleton instance
  window.SafetyLocationService = SafetyLocationService;
  window.locationService = new SafetyLocationService();
})(window);
