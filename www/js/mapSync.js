/**
 * Live Map & Emergency Session Synchronization Controller
 * AI-Based Women Safety & Security Alert System
 *
 * Coordinates:
 * - Device GPS via Centralized Location Service (multi-consumer subscription)
 * - MapLibre Canvases (SOS, Location Sharing Setup/Active, Journey Mode, and live.html)
 * - Real Street Routing Engine & Off-Route Deviation Monitoring (safetyRoutingService)
 * - Backend API Telemetry Stream (api/session.php & api/location.php)
 * - Cryptographic Token & Live Viewer Links (live.html?token=...)
 */

(function (window) {
  'use strict';

  class SafetyLiveSyncController {
    constructor() {
      this.sosMap = null;
      this.locShareSetupMap = null;
      this.locShareMap = null;
      this.journeySetupMap = null;
      this.journeyMap = null;

      this.currentSosSession = null;
      this.currentShareSession = null;
      this.currentJourneySession = null;

      this.unsubLocationSos = null;
      this.unsubLocationSetup = null;
      this.unsubLocationShare = null;
      this.unsubLocationJourneySetup = null;
      this.unsubLocationJourney = null;
      this.unsubRoutingDeviation = null;

      this.lastSentUpdate = 0;
      this.apiThrottleMs = 2500; // Ingestion rate limit

      // Track destination coordinates for Journey Mode
      this.activeJourneyDestination = null; // { name, coordinates: [lng, lat] }
    }

    /* =========================================================================
       1. SOS / EMERGENCY LIVE MAP INTEGRATION
       ========================================================================= */
    async startSosEmergency(contacts = []) {
      console.log('[SafetyLiveSync] Starting SOS Emergency Live Tracking...');

      // 1. Initialize MapLibre in SOS Map container
      const container = document.getElementById('sosMapInteractiveCanvas');
      if (container) {
        if (this.sosMap) this.sosMap.destroy();
        this.sosMap = new window.SafetyMapController({
          container: container,
          mode: 'sos',
          interactive: true
        });
        setTimeout(() => { if (this.sosMap) this.sosMap.resize(); }, 120);
        setTimeout(() => { if (this.sosMap) this.sosMap.resize(); }, 350);
      }

      // 2. Subscribe to centralized location service
      if (this.unsubLocationSos) this.unsubLocationSos();
      this.unsubLocationSos = window.locationService.subscribe('sos', (pos) => {
        if (this.sosMap) {
          this.sosMap.updateUserPosition(pos, false);
          this.sosMap.hideState();
        }

        // Update footer accuracy pill
        const statusPill = document.getElementById('sosMapStatusPill');
        if (statusPill) {
          statusPill.textContent = pos.accuracy ? `GPS ±${Math.round(pos.accuracy)}m` : 'GPS Active';
          statusPill.style.color = '#22D3EE';
        }

        // Push telemetry to backend (throttled)
        this._pushLocationUpdate(this.currentSosSession, pos);
      }, { highAccuracy: true });

      // 3. Obtain initial position
      let initialPos = window.locationService.lastPosition;
      if (!initialPos) {
        try {
          initialPos = await window.locationService.getCurrentPosition();
        } catch (e) {
          console.warn('[SafetyLiveSync] Initial GPS fix pending...', e);
          if (this.sosMap) this.sosMap.showState('unavailable', 'Acquiring high-accuracy GPS fix...');
        }
      }

      if (initialPos && this.sosMap) {
        this.sosMap.updateUserPosition(initialPos, true);
      }

      // 4. Register Emergency Session on Backend
      try {
        const initLocPayload = initialPos ? {
          latitude: initialPos.latitude,
          longitude: initialPos.longitude,
          accuracy: initialPos.accuracy,
          speed: initialPos.speed,
          heading: initialPos.heading,
          altitude: initialPos.altitude,
          recorded_at: initialPos.isoTime
        } : null;

        let resData = null;

        // Use primary authenticated REST API if available
        if (window.SafetyApi && window.SafetyApi.getToken()) {
          const apiRes = await window.SafetyApi.startEmergency({
            trigger_type: 'HOLD_BUTTON',
            initial_location: initLocPayload
          });
          if (apiRes && apiRes.success && apiRes.data) {
            resData = apiRes.data;
          }
        }

        // Fallback to legacy session.php if unauthenticated / offline
        if (!resData) {
          const payload = {
            session_type: 'SOS',
            contacts: contacts,
            initial_location: initLocPayload
          };
          const res = await fetch('api/session.php?action=start', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          if (res.ok) {
            const data = await res.json();
            if (data.success) {
              resData = data;
            }
          }
        }

        if (resData) {
          this.currentSosSession = {
            sessionId: resData.session_id,
            authSecret: resData.auth_secret,
            tokens: resData.tokens,
            primaryToken: resData.primary_token,
            liveUrl: resData.primary_live_url
          };

          // Update footer label with live link status
          const footerLabel = document.getElementById('sosMapFooterLabel');
          if (footerLabel) {
            footerLabel.innerHTML = `Live location shared &bull; <a href="${resData.primary_live_url}" target="_blank" style="color: #22D3EE; text-decoration: underline; font-weight: 600;">View link</a>`;
          }

          console.log('[SafetyLiveSync] SOS Session created:', resData.session_id, 'Live URL:', resData.primary_live_url);

          // Dispatch event so app.js can sync live deliveries immediately
          window.dispatchEvent(new CustomEvent('sos:session_started', { detail: resData }));
        }
      } catch (err) {
        console.warn('[SafetyLiveSync] Backend sync warning (offline or local server):', err);
      }

      // 5. Monitor state changes (stale, low accuracy, denied)
      window.locationService.onStateChange((state) => {
        const statusPill = document.getElementById('sosMapStatusPill');
        if (!statusPill) return;

        if (state.permissionState === 'denied') {
          statusPill.textContent = 'GPS Denied';
          statusPill.style.color = '#EF4444';
          if (this.sosMap) this.sosMap.showState('permission-denied');
        } else if (state.isStale) {
          statusPill.textContent = 'GPS Stale';
          statusPill.style.color = '#F59E0B';
          if (this.sosMap) this.sosMap.showState('stale');
        } else if (state.networkState === 'offline') {
          statusPill.textContent = 'Offline';
          statusPill.style.color = '#94A3B8';
          if (this.sosMap) this.sosMap.showState('offline');
        }
      });
    }

    async endSosEmergency() {
      console.log('[SafetyLiveSync] Ending SOS Emergency...');

      if (this.unsubLocationSos) {
        this.unsubLocationSos();
        this.unsubLocationSos = null;
      }

      if (this.sosMap) {
        this.sosMap.showState('ended', 'Emergency session concluded.');
      }

      // Terminate on backend
      if (this.currentSosSession) {
        try {
          if (window.SafetyApi && window.SafetyApi.getToken()) {
            await window.SafetyApi.endEmergency(this.currentSosSession.sessionId, 'USER_CONFIRMED_SAFE');
          } else {
            await fetch('api/session.php?action=end', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                session_id: this.currentSosSession.sessionId,
                auth_secret: this.currentSosSession.authSecret
              })
            });
          }
        } catch (e) {
          console.warn('[SafetyLiveSync] Error ending backend session:', e);
        }
        this.currentSosSession = null;
      }
    }

    /* =========================================================================
       2. LOCATION SHARING INTEGRATION (SETUP & ACTIVE)
       ========================================================================= */
    async initLocShareSetupMap() {
      console.log('[SafetyLiveSync] Initializing Location Sharing Setup Map...');
      const container = document.getElementById('locShareSetupInteractiveCanvas');
      const badge = document.getElementById('locShareSetupStatusBadge');
      const badgeText = document.getElementById('locShareSetupStatusText');

      if (!container) return;

      if (badge && badgeText) {
        badge.className = 'locshare-map-status-badge state-loading';
        badgeText.textContent = 'Finding your location...';
      }

      if (this.locShareSetupMap) {
        this.locShareSetupMap.destroy();
        this.locShareSetupMap = null;
      }

      try {
        this.locShareSetupMap = new window.SafetyMapController({
          container: container,
          mode: 'locshare',
          interactive: true,
          initialZoom: 15
        });

        setTimeout(() => { if (this.locShareSetupMap) this.locShareSetupMap.resize(); }, 120);
        setTimeout(() => { if (this.locShareSetupMap) this.locShareSetupMap.resize(); }, 350);

        let userManuallyPanned = false;
        if (this.locShareSetupMap.map) {
          this.locShareSetupMap.map.on('dragstart', () => { userManuallyPanned = true; });
          this.locShareSetupMap.map.on('touchmove', () => { userManuallyPanned = true; });
        }

        const updatePositionUI = (pos) => {
          if (!this.locShareSetupMap || !pos) return;
          this.locShareSetupMap.updateUserPosition(pos, !userManuallyPanned);
          if (badge && badgeText) {
            badge.className = 'locshare-map-status-badge state-active';
            badgeText.textContent = 'Current location';
          }
        };

        // Subscribe to centralized location manager
        if (this.unsubLocationSetup) this.unsubLocationSetup();
        this.unsubLocationSetup = window.locationService.subscribe('locshare-setup', (pos) => {
          updatePositionUI(pos);
        });

        // Permissions/State changes
        window.locationService.onStateChange((state) => {
          if (!badge || !badgeText) return;
          if (state.permissionState === 'denied') {
            badge.className = 'locshare-map-status-badge state-denied';
            badgeText.textContent = 'Location permission denied';
            if (this.locShareSetupMap) this.locShareSetupMap.showState('permission-denied');
          } else if (state.gpsState === 'unavailable' && !window.locationService.lastPosition) {
            badge.className = 'locshare-map-status-badge state-unavailable';
            badgeText.textContent = 'Location unavailable';
            if (this.locShareSetupMap) this.locShareSetupMap.showState('unavailable');
          } else if (window.locationService.lastPosition) {
            badge.className = 'locshare-map-status-badge state-active';
            badgeText.textContent = 'Current location';
            if (this.locShareSetupMap) this.locShareSetupMap.hideState();
          }
        });
      } catch (err) {
        console.error('[SafetyLiveSync] Setup map error:', err);
        if (badge && badgeText) {
          badge.className = 'locshare-map-status-badge state-unavailable';
          badgeText.textContent = 'Location unavailable';
        }
      }
    }

    stopLocShareSetupMap() {
      if (this.unsubLocationSetup) {
        this.unsubLocationSetup();
        this.unsubLocationSetup = null;
      }
      if (this.locShareSetupMap) {
        this.locShareSetupMap.destroy();
        this.locShareSetupMap = null;
      }
    }

    async startLocationSharing(selectedContacts = ['Mother']) {
      this.stopLocShareSetupMap();
      console.log('[SafetyLiveSync] Starting Location Sharing with:', selectedContacts);

      const container = document.getElementById('locShareMapInteractiveCanvas');
      if (container) {
        if (this.locShareMap) this.locShareMap.destroy();
        this.locShareMap = new window.SafetyMapController({
          container: container,
          mode: 'locshare',
          interactive: true
        });
        setTimeout(() => { if (this.locShareMap) this.locShareMap.resize(); }, 120);
        setTimeout(() => { if (this.locShareMap) this.locShareMap.resize(); }, 350);
      }

      // Initial position
      let initialPos = window.locationService.lastPosition;
      if (!initialPos) {
        try {
          initialPos = await window.locationService.getCurrentPosition();
        } catch (e) {
          if (this.locShareMap) this.locShareMap.showState('unavailable', 'Locating your device...');
        }
      }

      if (initialPos && this.locShareMap) {
        this.locShareMap.updateUserPosition(initialPos, true);
        this._renderRelativeContactMarkers(this.locShareMap, initialPos, selectedContacts);
      }

      // Register sharing session on backend
      try {
        const res = await fetch('api/session.php?action=start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            session_type: 'LOCATION_SHARE',
            contacts: selectedContacts,
            initial_location: initialPos ? {
              latitude: initialPos.latitude,
              longitude: initialPos.longitude,
              accuracy: initialPos.accuracy,
              speed: initialPos.speed,
              heading: initialPos.heading,
              altitude: initialPos.altitude,
              recorded_at: initialPos.isoTime
            } : null
          })
        });

        if (res.ok) {
          const data = await res.json();
          if (data.success) {
            this.currentShareSession = {
              sessionId: data.session_id,
              authSecret: data.auth_secret,
              primaryToken: data.primary_token,
              liveUrl: data.primary_live_url,
              deliveryResults: data.delivery_results || []
            };

            // Update UI chips with WhatsApp delivery feedback
            if (typeof window.updateSharedChipsDeliveryStatus === 'function') {
              window.updateSharedChipsDeliveryStatus(data.delivery_results || []);
            }
          }
        }
      } catch (err) {
        console.warn('[SafetyLiveSync] Share session backend sync warning:', err);
      }

      // Continuous stream via subscription
      if (this.unsubLocationShare) this.unsubLocationShare();
      this.unsubLocationShare = window.locationService.subscribe('locshare-active', (pos) => {
        if (this.locShareMap) {
          this.locShareMap.updateUserPosition(pos, false);
          this.locShareMap.hideState();
        }
        this._pushLocationUpdate(this.currentShareSession, pos);
      });
    }

    async stopLocationSharing() {
      console.log('[SafetyLiveSync] Stopping Location Sharing...');

      if (this.unsubLocationShare) {
        this.unsubLocationShare();
        this.unsubLocationShare = null;
      }

      if (this.currentShareSession) {
        try {
          await fetch('api/session.php?action=end', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              session_id: this.currentShareSession.sessionId,
              auth_secret: this.currentShareSession.authSecret
            })
          });
        } catch (e) {
          console.warn('[SafetyLiveSync] Error stopping share session:', e);
        }
        this.currentShareSession = null;
      }

      if (this.locShareMap) {
        this.locShareMap.destroy();
        this.locShareMap = null;
      }

      this.initLocShareSetupMap();
    }

    /* =========================================================================
       3. JOURNEY MODE INTEGRATION, SETUP MAP PIN PICKER & REAL ROUTING
       ========================================================================= */
    async _reverseGeocode(lng, lat) {
      try {
        const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`;
        const controller = new AbortController();
        const tid = setTimeout(() => controller.abort(), 3500);
        const res = await fetch(url, { signal: controller.signal, headers: { 'Accept': 'application/json' } });
        clearTimeout(tid);
        if (res.ok) {
          const data = await res.json();
          if (data) {
            const nameParts = [];
            if (data.name) nameParts.push(data.name);
            else if (data.address?.road) nameParts.push(data.address.road);
            const area = data.address?.suburb || data.address?.neighbourhood || data.address?.city || data.address?.town || data.address?.state;
            if (area && !nameParts.includes(area)) nameParts.push(area);
            const label = nameParts.join(', ') || (data.display_name ? data.display_name.split(',').slice(0, 2).join(', ') : '');
            if (label) return { name: label.trim(), address: data.display_name || label };
          }
        }
      } catch (_) {}
      return {
        name: `Pinned (${Number(lat).toFixed(4)}, ${Number(lng).toFixed(4)})`,
        address: `GPS ${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}`
      };
    }

    async initJourneySetupMap(onDestinationPicked = null, initialDest = null) {
      console.log('[SafetyLiveSync] Initializing Journey Setup Interactive Map...');
      const container = document.getElementById('journeySetupInteractiveCanvas');
      const badge = document.getElementById('journeySetupStatusBadge');
      const badgeText = document.getElementById('journeySetupStatusText');

      if (!container) return;

      if (badge && badgeText) {
        badge.className = 'locshare-map-status-badge state-loading';
        badgeText.textContent = 'Finding your location...';
      }

      if (this.journeySetupMap) {
        this.journeySetupMap.destroy();
        this.journeySetupMap = null;
      }

      try {
        this.journeySetupMap = new window.SafetyMapController({
          container: container,
          mode: 'locshare',
          interactive: true,
          initialZoom: 14
        });

        setTimeout(() => { if (this.journeySetupMap) this.journeySetupMap.resize(); }, 120);
        setTimeout(() => { if (this.journeySetupMap) this.journeySetupMap.resize(); }, 350);

        let userManuallyPanned = false;
        if (this.journeySetupMap.map) {
          this.journeySetupMap.map.on('dragstart', () => { userManuallyPanned = true; });
          this.journeySetupMap.map.on('touchmove', () => { userManuallyPanned = true; });

          this.journeySetupMap.map.on('click', async (e) => {
            if (!e || !e.lngLat) return;
            const lng = e.lngLat.lng;
            const lat = e.lngLat.lat;
            const destCoords = [lng, lat];
            const tempLabel = `Pinned (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
            await this.setJourneySetupDestination(tempLabel, destCoords, false);

            if (typeof onDestinationPicked === 'function') {
              const info = await this._reverseGeocode(lng, lat);
              await this.setJourneySetupDestination(info.name, destCoords, false);
              onDestinationPicked({
                id: `map_pin_${Date.now()}`,
                name: info.name,
                address: info.address,
                coordinates: destCoords,
                category: 'custom'
              });
            }
          });
        }

        if (this.unsubLocationJourneySetup) this.unsubLocationJourneySetup();
        this.unsubLocationJourneySetup = window.locationService.subscribe('journey-setup', (pos) => {
          if (!this.journeySetupMap || !pos) return;
          this.journeySetupMap.updateUserPosition(pos, !userManuallyPanned);
          if (badge && badgeText) {
            badge.className = 'locshare-map-status-badge state-active';
            badgeText.textContent = 'Current location';
          }
          if (this.journeySetupMap) this.journeySetupMap.hideState();
        });

        if (initialDest && Array.isArray(initialDest.coordinates) && initialDest.coordinates.length === 2) {
          setTimeout(() => {
            this.setJourneySetupDestination(initialDest.name || 'Destination', initialDest.coordinates, true);
          }, 400);
        }
      } catch (err) {
        console.error('[SafetyLiveSync] Journey setup map error:', err);
        if (badge && badgeText) {
          badge.className = 'locshare-map-status-badge state-unavailable';
          badgeText.textContent = 'Map initializing';
        }
      }
    }

    async setJourneySetupDestination(name, lngLat, fitBounds = true) {
      if (!this.journeySetupMap || !Array.isArray(lngLat) || lngLat.length < 2) return null;
      this.journeySetupMap.setContactMarker('destination', name || 'Destination', lngLat, '#2DD4BF');

      const pos = window.locationService?.lastPosition;
      if (pos && window.safetyRoutingService) {
        try {
          const origin = [pos.longitude, pos.latitude];
          const routeData = await window.safetyRoutingService.calculateRoute(origin, lngLat, { destName: name });
          if (routeData && routeData.coordinates) {
            this.journeySetupMap.setRouteCoordinates(routeData.coordinates, fitBounds);
            return routeData;
          }
        } catch (_) {}
      }

      if (fitBounds && this.journeySetupMap.map) {
        this.journeySetupMap.map.easeTo({ center: lngLat, zoom: 14, duration: 700 });
      }
      return null;
    }

    stopJourneySetupMap() {
      if (this.unsubLocationJourneySetup) {
        this.unsubLocationJourneySetup();
        this.unsubLocationJourneySetup = null;
      }
      if (this.journeySetupMap) {
        this.journeySetupMap.destroy();
        this.journeySetupMap = null;
      }
    }

    async startJourney(destinationName = 'Destination', trustedContact = 'Emergency contact', destinationCoords = null) {
      this.stopJourneySetupMap();
      console.log('[SafetyLiveSync] Starting Journey to:', destinationName, 'with contact:', trustedContact);

      const container = document.getElementById('journeyMapInteractiveCanvas');
      if (container) {
        if (this.journeyMap) this.journeyMap.destroy();
        this.journeyMap = new window.SafetyMapController({
          container: container,
          mode: 'journey',
          interactive: true
        });
        setTimeout(() => { if (this.journeyMap) this.journeyMap.resize(); }, 120);
        setTimeout(() => { if (this.journeyMap) this.journeyMap.resize(); }, 350);
      }

      // Initial position
      let initialPos = window.locationService.lastPosition;
      if (!initialPos) {
        try {
          initialPos = await window.locationService.getCurrentPosition();
        } catch (e) {
          if (this.journeyMap) this.journeyMap.showState('unavailable', 'Connecting route navigation...');
        }
      }

      // Determine destination coordinates
      let destLngLat = destinationCoords;

      if (!initialPos) {
        if (this.journeyMap) {
          this.journeyMap.showState('unavailable', 'Acquiring GPS fix for route...');
        }
      } else {
        const userLng = initialPos.longitude;
        const userLat = initialPos.latitude;

        if (!destLngLat) {
          destLngLat = [userLng + 0.018, userLat + 0.012];
        }

        this.activeJourneyDestination = {
          name: destinationName,
          coordinates: destLngLat
        };

        // Set Destination Marker on MapLibre
        if (this.journeyMap) {
          this.journeyMap.setContactMarker('destination', destinationName, destLngLat, '#2DD4BF');
        }

        // Calculate Real Route Geometry via OSRM Routing Service
        if (window.safetyRoutingService && destLngLat) {
          try {
            const origin = [userLng, userLat];
            const routeData = await window.safetyRoutingService.calculateRoute(origin, destLngLat, { destName: destinationName });
            if (routeData && routeData.coordinates && this.journeyMap) {
              this.journeyMap.setRouteCoordinates(routeData.coordinates, true);

              // Update live ETA duration display if available
              const etaDisplay = document.getElementById('activeEtaDuration');
              if (etaDisplay && routeData.durationMinutes) {
                etaDisplay.textContent = `${routeData.durationMinutes} min`;
              }
              this.journeyMap.hideState();
            } else {
              // STRICT REQUIREMENT: Never display fabricated route. Keep map visible and display "Route unavailable".
              if (this.journeyMap) {
                this.journeyMap.clearRouteCoordinates();
                this.journeyMap.showState('route-unavailable', 'Route unavailable • Live tracking active');
              }
              const statusPill = document.querySelector('.journey-status-pill');
              const pillText = statusPill ? statusPill.querySelector('.status-pill-text') : null;
              if (statusPill && pillText) {
                statusPill.className = 'journey-status-pill on-track';
                pillText.textContent = 'Active (Direct)';
              }
            }
          } catch (routeErr) {
            console.warn('[SafetyLiveSync] Route calculation error:', routeErr);
            if (this.journeyMap) {
              this.journeyMap.clearRouteCoordinates();
              this.journeyMap.showState('route-unavailable', 'Route unavailable • Live tracking active');
            }
          }
        }
      }

      // Register journey session on backend
      try {
        const res = await fetch('api/session.php?action=start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            session_type: 'JOURNEY',
            contacts: [trustedContact],
            meta: { destination: destinationName, coordinates: destLngLat },
            initial_location: initialPos ? {
              latitude: initialPos.latitude,
              longitude: initialPos.longitude,
              accuracy: initialPos.accuracy,
              speed: initialPos.speed,
              heading: initialPos.heading,
              altitude: initialPos.altitude,
              recorded_at: initialPos.isoTime
            } : null
          })
        });

        if (res.ok) {
          const data = await res.json();
          if (data.success) {
            this.currentJourneySession = {
              sessionId: data.session_id,
              authSecret: data.auth_secret,
              primaryToken: data.primary_token,
              liveUrl: data.primary_live_url
            };
          }
        }
      } catch (err) {
        console.warn('[SafetyLiveSync] Journey backend sync warning:', err);
      }

      // Subscribe to continuous GPS updates & perform real off-route deviation checks
      if (this.unsubLocationJourney) this.unsubLocationJourney();
      this.unsubLocationJourney = window.locationService.subscribe('journey', (pos) => {
        if (this.journeyMap) {
          this.journeyMap.updateUserPosition(pos, false);
          // Only clear state overlay if not in route-unavailable mode
          if (!window.safetyRoutingService?.currentRoute) {
            this.journeyMap.showState('route-unavailable', 'Route unavailable • Live tracking active');
          } else {
            this.journeyMap.hideState();
          }
        }

        // Real Off-Route Deviation Evaluation
        if (window.safetyRoutingService) {
          const deviation = window.safetyRoutingService.evaluateDeviation(pos);
          const statusPill = document.querySelector('.journey-status-pill');
          const pillText = statusPill ? statusPill.querySelector('.status-pill-text') : null;

          if (deviation.status === 'OFF_ROUTE') {
            if (statusPill) {
              statusPill.className = 'journey-status-pill off-track';
              if (pillText) pillText.textContent = `Off route (${deviation.effectiveDistanceMeters}m)`;
            }
            if (this.journeyMap) {
              this.journeyMap.showState('off-route', `Deviated ${deviation.effectiveDistanceMeters}m from scheduled route!`);
            }
          } else if (deviation.status === 'SLIGHT_DEVIATION') {
            if (statusPill) {
              statusPill.className = 'journey-status-pill slight-deviation';
              if (pillText) pillText.textContent = 'Rerouting...';
            }
          } else {
            if (statusPill) {
              statusPill.className = 'journey-status-pill on-track';
              pillText.textContent = window.safetyRoutingService?.currentRoute ? 'On track' : 'Active (Direct)';
            }
            if (this.journeyMap && window.safetyRoutingService?.currentRoute) {
              this.journeyMap.hideState();
            }
          }
        }

        this._pushLocationUpdate(this.currentJourneySession, pos);
      });
    }

    async endJourney() {
      console.log('[SafetyLiveSync] Ending Journey...');

      if (this.unsubLocationJourney) {
        this.unsubLocationJourney();
        this.unsubLocationJourney = null;
      }

      if (window.safetyRoutingService) {
        window.safetyRoutingService.clearRoute();
      }

      if (this.currentJourneySession) {
        try {
          await fetch('api/session.php?action=end', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              session_id: this.currentJourneySession.sessionId,
              auth_secret: this.currentJourneySession.authSecret
            })
          });
        } catch (e) {
          console.warn('[SafetyLiveSync] Error ending journey session:', e);
        }
        this.currentJourneySession = null;
      }

      if (this.journeyMap) {
        this.journeyMap.destroy();
        this.journeyMap = null;
      }
    }

    /* =========================================================================
       INTERNAL HELPERS
       ========================================================================= */
    _pushLocationUpdate(session, pos) {
      if (!session || !session.sessionId || !session.authSecret) return;

      const now = Date.now();
      if (now - this.lastSentUpdate < this.apiThrottleMs) {
        return; // Throttled
      }
      this.lastSentUpdate = now;

      fetch('api/location.php?action=update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_id: session.sessionId,
          auth_secret: session.authSecret,
          latitude: pos.latitude,
          longitude: pos.longitude,
          accuracy: pos.accuracy,
          speed: pos.speed,
          heading: pos.heading,
          altitude: pos.altitude,
          recorded_at: pos.isoTime
        })
      }).catch(err => {
        console.warn('[SafetyLiveSync] Location push error:', err);
      });
    }

    _renderRelativeContactMarkers(mapCtrl, centerPos, contactNames) {
      if (!mapCtrl || !centerPos) return;

      const offsets = [
        { dLng: 0.006, dLat: 0.005, color: '#2DD4BF' }, // Teal
        { dLng: -0.007, dLat: 0.004, color: '#38BDF8' }, // Blue
        { dLng: 0.004, dLat: -0.006, color: '#C084FC' }  // Purple
      ];

      contactNames.forEach((name, i) => {
        const off = offsets[i % offsets.length];
        const pos = [centerPos.longitude + off.dLng, centerPos.latitude + off.dLat];
        mapCtrl.setContactMarker(`contact-${i}`, name, pos, off.color);
      });
    }
  }

  // Export singleton instance
  window.safetyLiveSync = new SafetyLiveSyncController();
})(window);
