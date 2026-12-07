/**
 * Safety API Client
 * AI-Based Women Safety & Security Alert System
 * 
 * Modular REST client connecting frontend views directly to the secure PHP/SQLite backend.
 */

window.SafetyApi = (function () {
  // Check if running inside native mobile APK (Capacitor runtime)
  const isCapacitorNative = (typeof window.Capacitor !== 'undefined' && 
                             typeof window.Capacitor.isNativePlatform === 'function' && 
                             window.Capacitor.isNativePlatform()) ||
                            (window.location.protocol === 'https:' && window.location.hostname === 'localhost' && !window.location.port);

  // Production backend API URL for mobile APK connectivity
  const PRODUCTION_API_URL = 'http://techbridge.byethost17.com/api';

  // Determine base API url dynamically for root or subfolder deployments (e.g., http://localhost/Gavali App/)
  const currentPath = window.location.pathname;
  let computedBase = '/api';
  if (currentPath.includes('/Gavali App')) {
    computedBase = '/Gavali%20App/api';
  } else {
    const segments = currentPath.split('/').filter(Boolean);
    if (segments.length > 0 && segments[0] !== 'api' && !segments[0].includes('.')) {
      computedBase = `/${encodeURIComponent(decodeURIComponent(segments[0]))}/api`;
    }
  }
  const BASE_URL = isCapacitorNative ? PRODUCTION_API_URL : computedBase;

  function getToken() {
    return localStorage.getItem('safety_auth_token') || sessionStorage.getItem('safety_auth_token') || '';
  }

  function setToken(token) {
    if (token) {
      localStorage.setItem('safety_auth_token', token);
      sessionStorage.setItem('safety_auth_token', token);
    } else {
      localStorage.removeItem('safety_auth_token');
      sessionStorage.removeItem('safety_auth_token');
    }
  }

  async function request(endpoint, options = {}) {
    const url = `${BASE_URL}${endpoint}`;
    const token = getToken();

    const headers = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      ...(options.headers || {})
    };

    if (token && !headers['Authorization']) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const config = {
      ...options,
      headers
    };

    try {
      const response = await fetch(url, config);
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        const isLocalToken = token && (
          token.startsWith('sakhi_vault_') ||
          token.startsWith('sakhi_google_') ||
          token.startsWith('sakhi_clerk_')
        );
        if (response.status === 401 && !isLocalToken && !endpoint.startsWith('/auth/login') && !endpoint.startsWith('/auth/register')) {
          setToken(null);
          window.dispatchEvent(new CustomEvent('auth:unauthorized', { detail: { endpoint } }));
        }
        return {
          success: false,
          status: response.status,
          error: data?.error || 'SERVER_ERROR',
          message: data?.message || `HTTP ${response.status} error`
        };
      }


      return data || { success: true };
    } catch (err) {
      console.warn(`[SafetyApi] Network/fetch error on ${endpoint}:`, err);
      return {
        success: false,
        error: 'NETWORK_ERROR',
        message: err.message
      };
    }
  }

  return {
    getToken,
    setToken,

    // Health & Auth
    checkHealth: () => request('/health', { method: 'GET' }),
    login: (email, password) => request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
    register: (userData) => request('/auth/register', { method: 'POST', body: JSON.stringify(userData) }),
    googleLogin: (idToken, extraPayload = {}) => request('/auth/google', { method: 'POST', body: JSON.stringify({ id_token: idToken, ...extraPayload }) }),
    clerkLogin: (payload) => request('/auth/clerk', { method: 'POST', body: JSON.stringify(payload || {}) }),
    logout: () => request('/auth/logout', { method: 'POST' }),

    // User Profile
    getProfile: () => request('/user/profile', { method: 'GET' }),
    updateProfile: (data) => request('/user/profile', { method: 'PUT', body: JSON.stringify(data) }),

    // Emergency Contacts
    getContacts: () => request('/contacts', { method: 'GET' }),
    createContact: (data) => request('/contacts', { method: 'POST', body: JSON.stringify(data) }),
    updateContact: (id, data) => request(`/contacts/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    deleteContact: (id) => request(`/contacts/${id}`, { method: 'DELETE' }),
    reorderContacts: (ids) => request('/contacts/reorder', { method: 'PUT', body: JSON.stringify({ contact_ids: ids }) }),

    // Emergencies / SOS
    getActiveEmergency: () => request('/emergencies/active', { method: 'GET' }),
    startEmergency: (data) => request('/emergencies', { method: 'POST', body: JSON.stringify(data || {}) }),
    getEmergencyStatus: (id) => request(`/emergencies/${id}/status`, { method: 'GET' }),
    getEmergencyDeliveries: (id) => request(`/emergencies/${id}/deliveries`, { method: 'GET' }),
    reportDeviceDeliveries: (id, payload) => request(`/emergencies/${id}/device-delivery-report`, { method: 'POST', body: JSON.stringify(payload || {}) }),
    endEmergency: (id, reason = 'USER_RESOLVED') => request(`/emergencies/${id}/end`, { method: 'POST', body: JSON.stringify({ reason }) }),
    escalateEmergency: (id) => request(`/emergencies/${id}/escalate`, { method: 'POST' }),

    // Live Location & Sharing
    sendLocationUpdate: (lat, lng, accuracy = null, speed = null, heading = null, altitude = null, sessionId = null) => {
      return request('/location/update', {
        method: 'POST',
        body: JSON.stringify({
          latitude: lat,
          longitude: lng,
          accuracy,
          speed,
          heading,
          altitude,
          session_id: sessionId
        })
      });
    },
    getLiveByToken: (token) => request(`/location/live?token=${encodeURIComponent(token)}`, { method: 'GET' }),
    startLocationSharing: (contacts, initialLocation = null) => {
      return request('/location/share/start', {
        method: 'POST',
        body: JSON.stringify({
          contacts,
          initial_location: initialLocation
        })
      });
    },
    stopLocationSharing: (sessionId, authSecret) => {
      return request('/location/share/stop', {
        method: 'POST',
        body: JSON.stringify({
          session_id: sessionId,
          auth_secret: authSecret
        })
      });
    },
    createShareToken: (contactName, contactId = null, channel = 'WHATSAPP') => {
      return request('/location/share/token', {
        method: 'POST',
        body: JSON.stringify({ contact_name: contactName, contact_id: contactId, channel })
      });
    },
    revokeShareToken: (token) => request('/location/share/revoke', { method: 'POST', body: JSON.stringify({ token }) }),
    getActiveShares: () => request('/location/active-shares', { method: 'GET' }),

    // Journeys
    getActiveJourney: () => request('/journeys/active', { method: 'GET' }),
    startJourney: (data) => request('/journeys', { method: 'POST', body: JSON.stringify(data) }),
    endJourney: (id, status = 'completed') => request(`/journeys/${id}/end`, { method: 'POST', body: JSON.stringify({ status }) }),
    reportJourneyDeviation: (id, data) => request(`/journeys/${id}/deviation`, { method: 'POST', body: JSON.stringify(data) }),

    // Safety Timers & Preferences
    getActiveTimer: () => request('/safety/timers/active', { method: 'GET' }),
    startTimer: (durationSeconds) => request('/safety/timers', { method: 'POST', body: JSON.stringify({ duration_seconds: durationSeconds }) }),
    cancelTimer: (id) => request(`/safety/timers/${id}/cancel`, { method: 'POST' }),
    checkinTimer: (id) => request(`/safety/timers/${id}/checkin`, { method: 'POST' }),
    getSafetyPreferences: () => request('/safety/preferences', { method: 'GET' }),
    updateSafetyPreferences: (data) => request('/safety/preferences', { method: 'PUT', body: JSON.stringify(data) }),

    // Privacy & Data Management
    getPrivacySettings: () => request('/privacy', { method: 'GET' }),
    updatePrivacySettings: (data) => request('/privacy', { method: 'PUT', body: JSON.stringify(data) }),
    deleteAllData: () => request('/privacy/delete-all', { method: 'POST', body: JSON.stringify({ confirm: true }) }),
    pruneLocations: () => request('/privacy/prune-locations', { method: 'POST' }),

    // AI Safety Assistant
    sendAssistantMessage: (message) => request('/assistant/message', { method: 'POST', body: JSON.stringify({ message }) }),
    getAssistantHistory: () => request('/assistant/history', { method: 'GET' }),
    clearAssistantHistory: () => request('/assistant/history', { method: 'DELETE' }),

    // Notifications & Device Tokens
    getNotifications: () => request('/notifications', { method: 'GET' }),
    markNotificationRead: (id) => request(`/notifications/${id}/read`, { method: 'POST' }),
    registerDeviceToken: (token, platform = 'android', meta = {}) => {
      return request('/device/register', {
        method: 'POST',
        body: JSON.stringify({ token, platform, ...meta })
      });
    },
    unregisterDeviceToken: (token) => {
      return request('/device/unregister', {
        method: 'POST',
        body: JSON.stringify({ token })
      });
    },

    // History
    getEmergencyHistory: () => request('/history/emergencies', { method: 'GET' }),
    getEmergencyDetails: (id) => request(`/history/emergencies/${id}`, { method: 'GET' })
  };
})();
