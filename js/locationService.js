/**
 * Device GPS & Location Tracking Service
 * AI-Based Women Safety & Security Alert System
 *
 * Implements real-time browser/device geolocation tracking:
 * - High-accuracy watchPosition stream
 * - Permissions handling (prompt, granted, denied)
 * - Accuracy verification, speed, heading, staleness detection
 * - Offline / online state detection
 * - Clean teardown and resource release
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
     * Start continuous high-precision GPS tracking
     */
    startWatching() {
      if (!('geolocation' in navigator)) {
        this.gpsState = 'unavailable';
        this._notifyError(new Error('Geolocation is not supported on this device.'));
        this._notifyStateChange();
        return false;
      }

      if (this.watchId !== null) {
        // Already watching
        return true;
      }

      this.gpsState = 'initializing';
      this._notifyStateChange();

      const options = {
        enableHighAccuracy: this.config.gps?.enableHighAccuracy ?? true,
        timeout: this.config.gps?.timeoutMs ?? 12000,
        maximumAge: this.config.gps?.maximumAgeMs ?? 0
      };

      // Primary continuous watcher
      this.watchId = navigator.geolocation.watchPosition(
        (pos) => this._handlePositionSuccess(pos),
        (err) => this._handlePositionError(err),
        options
      );

      // Start staleness watchdog
      this._resetStaleWatchdog();
      return true;
    }

    /**
     * Stop continuous GPS tracking and release hardware watcher
     */
    stopWatching() {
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
     * Fetch a single immediate position fix
     */
    async getCurrentPosition() {
      return new Promise((resolve, reject) => {
        if (!('geolocation' in navigator)) {
          reject(new Error('Geolocation is not supported'));
          return;
        }

        const options = {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0
        };

        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const data = this._formatPosition(pos);
            this.lastPosition = data;
            this.lastTimestamp = Date.now();
            resolve(data);
          },
          (err) => reject(err),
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

      this._notifyLocation(formatted);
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
          this.gpsState = 'unavailable';
          break;
        case error.TIMEOUT:
          // Keep current state or flag if delayed
          if (!this.lastPosition) {
            this.gpsState = 'unavailable';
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
  }

  // Export singleton instance
  window.SafetyLocationService = SafetyLocationService;
  window.locationService = new SafetyLocationService();
})(window);
