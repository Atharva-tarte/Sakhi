/**
 * Centralized Map & Live-Location System Configuration
 * AI-Based Women Safety & Security Alert System
 *
 * NOTE: Open-source, provider-independent architecture.
 * ZERO Google Maps dependencies and zero Google Maps billing.
 * Tile provider, style URLs, and routing servers are fully configurable and dynamically replaceable.
 */

(function (window) {
  'use strict';

  const DEFAULT_MAP_CONFIG = {
    // Default fallback coordinate for map viewport initialization ONLY
    // (NEVER displayed as user GPS position)
    defaultCenter: [73.8567, 18.5204], // [longitude, latitude] for MapLibre
    defaultZoom: 15,
    minZoom: 3,
    maxZoom: 19,

    // Provider-independent tile configuration:
    // Any OpenStreetMap-compatible tile provider can be configured here (e.g. self-hosted tile server, Protomaps, Stadia, OSM).
    providerName: 'OpenStreetMap-Dark',
    
    // Configurable style URL (or null to generate dynamic raster style from tileUrl)
    styleUrl: null,

    // Primary tile URL template (Standard OpenStreetMap raster server, zero API key required)
    tileUrl: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',

    // Fallback mirror servers
    fallbackTileUrls: [
      'https://a.tile.openstreetmap.org/{z}/{x}/{y}.png',
      'https://b.tile.openstreetmap.org/{z}/{x}/{y}.png',
      'https://c.tile.openstreetmap.org/{z}/{x}/{y}.png'
    ],

    // Mandatory attribution
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',

    // Open-Source Routing Engine configuration for real street routing & off-route detection
    // Provider-independent: Can point to self-hosted OSRM, GraphHopper, Valhalla, or public demo instance.
    // NO synthetic/fabricated routes allowed.
    routing: {
      enabled: true,
      providerName: 'OSRM-Driving',
      serviceUrl: 'https://router.project-osrm.org/route/v1/driving',
      timeoutMs: 6000,
      offRouteThresholdMeters: 75, // Distance threshold beyond which user is flagged as off-route
      warningThresholdMeters: 45    // Warning threshold for slight deviation
    },

    // Geolocation and GPS Tracking Parameters
    gps: {
      enableHighAccuracy: true,
      timeoutMs: 12000,
      maximumAgeMs: 0,
      minUpdateIntervalMs: 2500, // Throttled backend sync interval
      maxAcceptableAccuracyMeters: 60,
      staleThresholdSeconds: 30, // When to flag coordinates as stale
      criticalStaleThresholdSeconds: 90 // When to flag coordinate as disconnected
    },

    // Backend Endpoints
    api: {
      sessionEndpoint: 'api/session.php',
      locationEndpoint: 'api/location.php',
      liveViewerUrl: 'live.html'
    },

    // UI Colors matching established safety-tech design tokens
    theme: {
      backgroundDark: '#0A0F1D',
      cardSurface: '#0E1626',
      accentCyan: '#06B6D4',
      accentTeal: '#2DD4BF',
      emergencyRed: '#EF4444',
      warningAmber: '#F59E0B',
      safeGreen: '#10B981',
      textMuted: '#94A3B8'
    }
  };

  /**
   * Generates a MapLibre-compliant style specification from configured tile URLs
   * Ensures provider independence without hardcoding external proprietary styles.
   */
  function buildMapLibreStyle(config) {
    if (config.styleUrl) {
      return config.styleUrl;
    }

    return {
      version: 8,
      name: 'SafetySystemDarkMap',
      sources: {
        'osm-tiles': {
          type: 'raster',
          tiles: [config.tileUrl, ...(config.fallbackTileUrls || [])],
          tileSize: 256,
          attribution: config.attribution
        }
      },
      layers: [
        {
          id: 'osm-tiles-layer',
          type: 'raster',
          source: 'osm-tiles',
          minzoom: config.minZoom,
          maxzoom: config.maxZoom,
          paint: {
            'raster-opacity': 0.95,
            'raster-contrast': 0.05
          }
        }
      ]
    };
  }

  /**
   * Dynamic Runtime Provider Reconfiguration Helpers
   */
  function setTileProvider(options = {}) {
    if (options.tileUrl) DEFAULT_MAP_CONFIG.tileUrl = options.tileUrl;
    if (options.fallbackTileUrls) DEFAULT_MAP_CONFIG.fallbackTileUrls = options.fallbackTileUrls;
    if (options.styleUrl !== undefined) DEFAULT_MAP_CONFIG.styleUrl = options.styleUrl;
    if (options.providerName) DEFAULT_MAP_CONFIG.providerName = options.providerName;
    if (options.attribution) DEFAULT_MAP_CONFIG.attribution = options.attribution;
    console.log('[MapConfig] Tile provider updated to:', DEFAULT_MAP_CONFIG.providerName, DEFAULT_MAP_CONFIG.tileUrl);
  }

  function setRoutingProvider(options = {}) {
    if (options.serviceUrl) DEFAULT_MAP_CONFIG.routing.serviceUrl = options.serviceUrl;
    if (options.providerName) DEFAULT_MAP_CONFIG.routing.providerName = options.providerName;
    if (options.timeoutMs) DEFAULT_MAP_CONFIG.routing.timeoutMs = options.timeoutMs;
    if (options.offRouteThresholdMeters) DEFAULT_MAP_CONFIG.routing.offRouteThresholdMeters = options.offRouteThresholdMeters;
    if (options.enabled !== undefined) DEFAULT_MAP_CONFIG.routing.enabled = options.enabled;
    console.log('[MapConfig] Routing provider updated to:', DEFAULT_MAP_CONFIG.routing.providerName, DEFAULT_MAP_CONFIG.routing.serviceUrl);
  }

  // Export to window
  window.SAFETY_MAP_CONFIG = DEFAULT_MAP_CONFIG;
  window.buildMapLibreStyle = buildMapLibreStyle;
  window.setTileProvider = setTileProvider;
  window.setRoutingProvider = setRoutingProvider;
})(window);
