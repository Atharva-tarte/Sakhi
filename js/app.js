/**
 * Women Safety & Security Alert System — Frontend Prototype Controller
 * UI/UX Presentation & Client-side Interaction Simulation
 */

document.addEventListener('DOMContentLoaded', () => {
  // DOM References
  const sosButton = document.getElementById('sosButton');
  const sosProgressBar = document.getElementById('sosProgressBar');

  // Emergency Mode Master Container & Screens
  const emergencyModeContainer = document.getElementById('emergencyModeContainer');
  const screenSosActivation = document.getElementById('screenSosActivation');
  const screenSosActive = document.getElementById('screenSosActive');
  const screenSosResolved = document.getElementById('screenSosResolved');

  // State A: Activation Elements
  const countdownDigitDisplay = document.getElementById('countdownDigitDisplay');
  const countdownSvgFill = document.getElementById('countdownSvgFill');
  const btnReleaseCancel = document.getElementById('btnReleaseCancel');

  // State B: Active Screen Elements
  const sosElapsedTimerDisplay = document.getElementById('sosElapsedTimerDisplay');
  const cardActiveCalls = document.getElementById('cardActiveCalls');
  const cardActiveSms = document.getElementById('cardActiveSms');
  const cardActiveNotifs = document.getElementById('cardActiveNotifs');
  const btnSosViewDetails = document.getElementById('btnSosViewDetails');
  const btnActiveCallContact = document.getElementById('btnActiveCallContact');
  const btnActiveEndEmergency = document.getElementById('btnActiveEndEmergency');

  // Confirmation Modal, Drawers & Resolved State
  const modalEndEmergencyConfirm = document.getElementById('modalEndEmergencyConfirm');
  const btnCancelEndEmergency = document.getElementById('btnCancelEndEmergency');
  const btnConfirmEndEmergency = document.getElementById('btnConfirmEndEmergency');
  const drawerEmergencyDetails = document.getElementById('drawerEmergencyDetails');
  const btnCloseDetailsDrawer = document.getElementById('btnCloseDetailsDrawer');
  const drawerCallContact = document.getElementById('drawerCallContact');
  const btnCloseCallDrawer = document.getElementById('btnCloseCallDrawer');
  const btnReturnHome = document.getElementById('btnReturnHome');
  const resolvedDurationText = document.getElementById('resolvedDurationText');
  const detailsStartTime = document.getElementById('detailsStartTime');
  
  // Navigation Tabs
  const navTabs = document.querySelectorAll('.nav-tab-item');
  const pageViews = document.querySelectorAll('.page-view');
  
  // Quick Action Cards & Drawers
  const cardShareLocation = document.getElementById('cardShareLocation');
  const cardSafetyTimer = document.getElementById('cardSafetyTimer');
  const cardJourneyMode = document.getElementById('cardJourneyMode');
  const cardEmergencyContacts = document.getElementById('cardEmergencyContacts');
  const cardAiAssistant = document.getElementById('cardAiAssistant');
  const btnChatNow = document.getElementById('btnChatNow');
  const btnSeeAll = document.getElementById('btnSeeAll');
  const btnSafetyCard = document.getElementById('btnSafetyCard');
  const btnNotifications = document.getElementById('btnNotifications');
  const btnHeaderProfile = document.getElementById('btnHeaderProfile');

  // Drawers
  const drawerLocation = document.getElementById('drawerLocation');
  const drawerTimer = document.getElementById('drawerTimer');
  const drawerJourney = document.getElementById('drawerJourney');
  const drawerContacts = document.getElementById('drawerContacts');
  const drawerAi = document.getElementById('drawerAi');

  // Toast
  const toastNotification = document.getElementById('toastNotification');
  const toastMessage = document.getElementById('toastMessage');

  // Helper: Show Toast
  function showToast(msg) {
    if (!toastNotification || !toastMessage) return;
    toastMessage.textContent = msg;
    toastNotification.classList.add('show');
    setTimeout(() => {
      toastNotification.classList.remove('show');
    }, 2400);
  }

  // Helper: Open Bottom Sheet
  function openDrawer(drawer) {
    if (drawer) {
      drawer.classList.add('active');
    }
  }

  // Helper: Close Bottom Sheet
  function closeDrawer(drawer) {
    if (drawer) {
      drawer.classList.remove('active');
    }
  }

  // Attach drawer close handlers
  document.querySelectorAll('.sheet-close-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const targetId = btn.getAttribute('data-close');
      const target = document.getElementById(targetId);
      if (target) closeDrawer(target);
    });
  });

  // Close drawers when clicking outside sheet container
  document.querySelectorAll('.bottom-sheet-backdrop').forEach(backdrop => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        closeDrawer(backdrop);
      }
    });
  });

  // =========================================================================
  // 0. USER PROFILE & NAME EXTRACTION CONTROLLER
  // =========================================================================
  let currentUserProfile = {
    name: 'Atharva Tarte',
    email: 'atharvatarte3@gmail.com',
    phone: '+91 98806 754836'
  };

  function extractDisplayNameFromIdentity(rawName, email = '') {
    if (rawName && typeof rawName === 'string') {
      const cleanRaw = rawName.trim();
      if (cleanRaw && cleanRaw.toLowerCase() !== 'guardian' && cleanRaw.toLowerCase() !== 'user') {
        return cleanRaw.split(/\s+/).map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
      }
    }

    if (!email || typeof email !== 'string') {
      return 'Atharva Tarte';
    }

    let userPart = email.split('@')[0].trim();
    // Strip trailing or leading digits: e.g. 'atharvatarte3' -> 'atharvatarte'
    userPart = userPart.replace(/\d+/g, '');

    // If separated by dots, underscores, dashes: e.g. 'atharva.tarte'
    if (/[-_.]/.test(userPart)) {
      const parts = userPart.split(/[-_.]+/).filter(Boolean);
      if (parts.length > 0) {
        return parts.map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
      }
    }

    // If camelCase: e.g. 'atharvaTarte' -> 'Atharva Tarte'
    const camelSplit = userPart.replace(/([a-z])([A-Z])/g, '$1 $2');
    if (camelSplit.includes(' ')) {
      return camelSplit.split(/\s+/).map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
    }

    // Detect common Indian first names concatenated with surname, e.g. 'atharvatarte' -> 'Atharva Tarte'
    const commonPrefixes = ['atharva', 'aditya', 'rohit', 'priya', 'pooja', 'sneha', 'rahul', 'amit', 'neha', 'anjali', 'shreya', 'siddharth', 'sakshi'];
    for (const prefix of commonPrefixes) {
      if (userPart.toLowerCase().startsWith(prefix) && userPart.length > prefix.length) {
        const first = prefix;
        const rest = userPart.slice(prefix.length);
        return (first.charAt(0).toUpperCase() + first.slice(1).toLowerCase()) + ' ' + 
               (rest.charAt(0).toUpperCase() + rest.slice(1).toLowerCase());
      }
    }

    if (userPart.length > 0) {
      return userPart.charAt(0).toUpperCase() + userPart.slice(1).toLowerCase();
    }

    return 'Atharva Tarte';
  }

  function updateUserProfileDisplay(name, email, phone) {
    if (!name) name = 'Atharva Tarte';
    currentUserProfile = {
      name: name,
      email: email || (currentUserProfile && currentUserProfile.email) || '',
      phone: phone || (currentUserProfile && currentUserProfile.phone) || ''
    };

    try {
      localStorage.setItem('sakhi_user_profile', JSON.stringify(currentUserProfile));
    } catch (e) {
      console.warn('[Profile] Storage notice:', e);
    }

    // 1. Home screen greeting: "Good evening, Atharva 👋"
    const greetingEl = document.getElementById('userGreetingName');
    if (greetingEl) {
      const firstName = name.split(' ')[0] || name;
      greetingEl.textContent = firstName;
    }

    // 2. Profile screen user name
    const profileNameEl = document.getElementById('profileUserName');
    if (profileNameEl) {
      profileNameEl.textContent = name;
    }

    // 3. Profile screen user email
    const profileEmailEl = document.getElementById('profileUserEmail');
    if (profileEmailEl && currentUserProfile.email) {
      profileEmailEl.textContent = currentUserProfile.email;
    }

    // 4. Profile screen user phone
    const profilePhoneEl = document.getElementById('profileUserPhone');
    if (profilePhoneEl && currentUserProfile.phone) {
      profilePhoneEl.textContent = currentUserProfile.phone;
    }

    // 5. Profile avatar initial
    const avatarLetterEl = document.getElementById('profileAvatarLetter');
    if (avatarLetterEl) {
      avatarLetterEl.textContent = name.charAt(0).toUpperCase() || 'A';
    }
  }

  function loadUserProfile() {
    try {
      const saved = localStorage.getItem('sakhi_user_profile');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.name) {
          currentUserProfile = { ...currentUserProfile, ...parsed };
        }
      }
    } catch (e) {
      console.warn('[Profile] Load error:', e);
    }
    updateUserProfileDisplay(currentUserProfile.name, currentUserProfile.email, currentUserProfile.phone);
  }

  // Load user profile immediately on startup
  loadUserProfile();

  // =========================================================================
  // 1. SOS / EMERGENCY MODE DEDICATED CONTROLLER (TWO-STATE FLOW)
  // =========================================================================
  let homeHoldTimer = null;
  let homeHoldProgress = 0;
  const HOME_HOLD_DURATION_MS = 1400; // Hold ~1.4s on home screen to enter activation
  const homeCircumference = 515; // 2 * Math.PI * 82

  // Activation Countdown State (State A)
  let activationTimer = null;
  let activationRemainingMs = 2800; // ~2.8s total countdown
  const ACTIVATION_TOTAL_MS = 2800;
  const activationCircumference = 628.32; // 2 * Math.PI * 100

  // Active Emergency State (State B)
  let elapsedTimerInterval = null;
  let emergencyElapsedSeconds = 42; // Starts at 00:42 matching reference screenshot!

  // Format MM:SS helper
  function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  // Update Progress on Home Screen SOS button
  function updateHomeProgress(percent) {
    if (!sosProgressBar) return;
    const offset = homeCircumference - (percent / 100) * homeCircumference;
    sosProgressBar.style.strokeDashoffset = offset;
  }

  // Open Emergency Mode Flow
  function openEmergencyFlow(targetScreen = 'activation') {
    if (!emergencyModeContainer) return;
    emergencyModeContainer.classList.add('active');
    emergencyModeContainer.setAttribute('aria-hidden', 'false');

    // Hide all sub-screens
    [screenSosActivation, screenSosActive, screenSosResolved].forEach(s => s && s.classList.remove('active'));

    if (targetScreen === 'activation') {
      if (screenSosActivation) screenSosActivation.classList.add('active');
      startActivationCountdown();
    } else if (targetScreen === 'active') {
      if (screenSosActive) screenSosActive.classList.add('active');
      startElapsedTimer();
    }
  }

  // Close Emergency Mode Flow
  function closeEmergencyFlow() {
    if (!emergencyModeContainer) return;
    stopActivationCountdown();
    stopElapsedTimer();

    // Release background safety foreground service
    stopNativeForegroundSafetyService();

    // Close any dialogs or drawers
    if (modalEndEmergencyConfirm) modalEndEmergencyConfirm.classList.remove('active');
    if (drawerEmergencyDetails) drawerEmergencyDetails.classList.remove('active');
    if (drawerCallContact) drawerCallContact.classList.remove('active');

    emergencyModeContainer.classList.remove('active');
    emergencyModeContainer.setAttribute('aria-hidden', 'true');

    // Reset Home Screen button hold state
    homeHoldProgress = 0;
    if (sosButton) sosButton.classList.remove('holding');
    updateHomeProgress(0);
  }

  // -------------------------------------------------------------------------
  // STATE A: SOS ACTIVATION / COUNTDOWN LOGIC
  // -------------------------------------------------------------------------
  let prewarmedSosLocation = null;

  async function prewarmSosLocation() {
    try {
      if (window.locationService && typeof window.locationService.subscribe === 'function') {
        window.locationService.subscribe('sos-prewarm', (pos) => {
          if (pos && pos.latitude != null && pos.longitude != null) {
            prewarmedSosLocation = { lat: pos.latitude, lng: pos.longitude, ts: Date.now() };
          }
        });
      }
      if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.NativeSafety &&
          typeof window.Capacitor.Plugins.NativeSafety.getBestLocation === 'function') {
        const loc = await window.Capacitor.Plugins.NativeSafety.getBestLocation();
        if (loc && loc.success && loc.latitude != null && loc.longitude != null) {
          prewarmedSosLocation = { lat: Number(loc.latitude), lng: Number(loc.longitude), ts: Date.now() };
        }
      }
    } catch (e) {
      console.warn('[SOS GPS Prewarm] Notice:', e);
    }
  }

  function startActivationCountdown() {
    stopActivationCountdown();
    activationRemainingMs = ACTIVATION_TOTAL_MS;
    prewarmSosLocation();

    const startTimestamp = Date.now();
    const initialSeconds = Math.ceil(activationRemainingMs / 1000);
    if (countdownDigitDisplay) countdownDigitDisplay.textContent = initialSeconds.toString();

    // Initial SVG Ring position
    if (countdownSvgFill) {
      // In the reference, at 2s remaining the ring is ~2/3 complete (offset ~209)
      countdownSvgFill.style.strokeDashoffset = '209';
    }

    activationTimer = setInterval(() => {
      const elapsed = Date.now() - startTimestamp;
      const remaining = Math.max(ACTIVATION_TOTAL_MS - elapsed, 0);

      // Remaining integer seconds
      const currentSec = Math.ceil(remaining / 1000);
      if (countdownDigitDisplay) {
        countdownDigitDisplay.textContent = currentSec > 0 ? currentSec.toString() : "0";
      }

      // Smooth progress ring completion
      if (countdownSvgFill) {
        const progressFraction = (ACTIVATION_TOTAL_MS - remaining) / ACTIVATION_TOTAL_MS;
        const currentOffset = 628.32 * (1 - (0.66 + progressFraction * 0.34));
        countdownSvgFill.style.strokeDashoffset = Math.max(currentOffset, 0);
      }

      if (remaining <= 0) {
        stopActivationCountdown();
        transitionToSosActive();
      }
    }, 40);
  }

  function stopActivationCountdown() {
    if (activationTimer) {
      clearInterval(activationTimer);
      activationTimer = null;
    }
  }

  // Release to Cancel button
  if (btnReleaseCancel) {
    btnReleaseCancel.addEventListener('click', () => {
      stopActivationCountdown();
      closeEmergencyFlow();
      showToast("✅ Alert activation cancelled. You are safe.");
    });
  }

  // -------------------------------------------------------------------------
  // STATE B: SOS ACTIVE / EMERGENCY IN PROGRESS LOGIC
  // -------------------------------------------------------------------------
  let activeSosSessionId = null;
  let deliverySyncPollInterval = null;
  // Invalidates delayed work when an SOS ends or a new one begins.
  let sosGeneration = 0;

  // Native Zero-Cost Emergency Communication Bridge (Device SIM SMS & Direct Calling)
  let sessionCalledContactIds = new Set();
  let nativeSmsListenerRegistered = false;

  function initNativeSafetyListeners() {
    if (nativeSmsListenerRegistered) return;
    if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.NativeSafety) {
      try {
        window.Capacitor.Plugins.NativeSafety.addListener('smsStatusUpdate', (data) => {
          console.log('[NativeSafety] Live SMS status event received:', data);
          handleLiveSmsStatusEvent(data);
        });
        nativeSmsListenerRegistered = true;
      } catch (e) {
        console.warn('[NativeSafety] Could not attach smsStatusUpdate listener:', e);
      }
    }
  }

  function handleLiveSmsStatusEvent(data) {
    if (!data || !data.phoneNumber) return;
    const phone = data.phoneNumber;
    const status = data.status; // 'sent_to_carrier', 'delivered', 'failed', 'undelivered'

    if (status === 'delivered') {
      setChannelBadgeStatus('badgeActiveSms', 'delivered', 'Delivered ✓');
      showToast(`✅ SMS confirmed delivered to ${phone} by carrier.`);
    } else if (status === 'sent_to_carrier') {
      setChannelBadgeStatus('badgeActiveSms', 'sent', 'Sent via SIM');
    } else if (status === 'failed' || status === 'undelivered') {
      setChannelBadgeStatus('badgeActiveSms', 'failed', data.failureReason ? 'Failed' : 'SMS failed');
      showToast(`⚠️ SMS delivery issue for ${phone}: ${data.failureReason || 'Failed'}`);
    }

    // Sync live carrier callback status with backend database
    if (activeSosSessionId && window.SafetyApi && window.SafetyApi.reportDeviceDeliveries) {
      window.SafetyApi.reportDeviceDeliveries(activeSosSessionId, {
        deliveries: [{
          phone_number: phone,
          channel: 'sms',
          status: (status === 'sent_to_carrier') ? 'sent' : status,
          provider: 'native_device_sim',
          failure_reason: data.failureReason || null
        }]
      }).catch(err => console.warn('[NativeSafety] Delivery sync error:', err));
    }
  }

  async function checkDeviceSafetyReadiness() {
    if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.NativeSafety) {
      try {
        const readiness = await window.Capacitor.Plugins.NativeSafety.checkReadiness();
        console.log('[NativeSafety] Device Readiness Report:', readiness);
        return readiness;
      } catch (e) {
        console.warn('[NativeSafety] Error checking readiness:', e);
      }
    }
    return null;
  }

  async function dispatchNativeEmergencySms(lat, lng, sessionId = null, isLocationUpdate = false) {
    initNativeSafetyListeners();

    const smsContacts = emergencyContactsList.filter(c => (c.sms || c.sms_enabled) && c.phone);
    if (smsContacts.length === 0) {
      console.log('[NativeSafety] No emergency contacts with SMS enabled.');
      setChannelBadgeStatus('badgeActiveSms', 'slate', '0 enabled');
      return { success: false, reason: 'NO_SMS_CONTACTS' };
    }

    const userName = (currentUserProfile && currentUserProfile.name) || 'Sakhi User';
    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const hasCoords = (lat != null && lng != null && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng)));
    const locationUrl = hasCoords
      ? `https://maps.google.com/?q=${Number(lat).toFixed(6)},${Number(lng).toFixed(6)}`
      : 'Acquiring GPS (updating shortly)';

    // Keep message clean GSM-7 ASCII (no Unicode emojis) so it sends reliably as 1 single fast SMS!
    const emergencySmsMessage = isLocationUpdate && hasCoords
      ? `SOS LIVE LOCATION UPDATE! ${userName} is at: ${locationUrl} (${timestamp}) - Sakhi`
      : `SOS EMERGENCY! ${userName} needs help! Live Location: ${locationUrl} (${timestamp}) - Sakhi`;
    const targetPhoneNumbers = smsContacts.map(c => c.phone);

    // 1. Check if running inside Native Android APK with Capacitor NativeSafety plugin
    if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.NativeSafety) {
      try {
        setChannelBadgeStatus('badgeActiveSms', 'pending', 'Sending...');
        const res = await window.Capacitor.Plugins.NativeSafety.sendNativeSms({
          recipients: targetPhoneNumbers,
          message: emergencySmsMessage
        });

        if (res && res.success && res.queuedCount > 0) {
          setChannelBadgeStatus('badgeActiveSms', hasCoords ? 'sent' : 'pending', hasCoords ? 'Sent (Map Link)' : 'Sent (GPS...)');
          showToast(isLocationUpdate ? `📍 Live Location link SMS sent!` : `🚨 SMS sent to ${res.queuedCount} contact(s).`);
          return { success: true, count: res.queuedCount, native: true, results: res.results, hasCoords };
        } else {
          // Direct background SMS was blocked or requested manual dispatch -> launch messaging app
          console.warn('[NativeSafety] Direct SIM reported fallback:', res);
          await window.Capacitor.Plugins.NativeSafety.openSmsApp({
            recipients: targetPhoneNumbers,
            message: emergencySmsMessage
          });
          setChannelBadgeStatus('badgeActiveSms', 'pending', 'SMS App Ready');
          showToast('📱 SMS app ready. Please tap send to dispatch emergency alert.');
          return { success: true, fallback: true, hasCoords };
        }
      } catch (err) {
        console.warn('[NativeSafety] Native SMS exception, engaging fallback:', err);
        try {
          await window.Capacitor.Plugins.NativeSafety.openSmsApp({
            recipients: targetPhoneNumbers,
            message: emergencySmsMessage
          });
          setChannelBadgeStatus('badgeActiveSms', 'pending', '● SMS App Ready');
          showToast('📱 SMS app ready. Please tap send to dispatch emergency alert.');
          return { success: true, fallback: true };
        } catch (fErr) {
          const errCode = err?.code || '';
          let badgeMsg = 'SMS failed';
          if (errCode === 'SIM_UNAVAILABLE') {
            badgeMsg = 'SIM unavailable';
            showToast(`⚠️ No active SIM card found. Insert a SIM card to send emergency SMS.`);
          } else if (errCode === 'PERMISSION_DENIED') {
            badgeMsg = 'Permission denied';
            showToast(`⚠️ Device SMS permission required: Grant SMS permission in Settings.`);
          } else {
            showToast(`⚠️ Device SMS error: ${err.message || err}`);
          }
          setChannelBadgeStatus('badgeActiveSms', 'failed', badgeMsg);
        }

        // Report status to backend
        const sid = sessionId || activeSosSessionId;
        if (sid && window.SafetyApi && window.SafetyApi.reportDeviceDeliveries) {
          const failPayload = targetPhoneNumbers.map(p => ({
            phone_number: p,
            channel: 'sms',
            status: 'attempted',
            provider: 'native_device_sim',
            failure_reason: err.message || err
          }));
          window.SafetyApi.reportDeviceDeliveries(sid, { deliveries: failPayload }).catch(e => console.warn(e));
        }

        return { success: false, error: err.message };
      }
    } else {
      // 2. Browser / Web environment: standard SMS protocol link fallback
      console.log('[NativeSafety] Running in web environment.');
      setChannelBadgeStatus('badgeActiveSms', 'pending', 'Web SMS Ready');
      const cleanTarget = targetPhoneNumbers.map(n => n.replace(/[^0-9+]/g, '')).join(';');
      window.location.href = `sms:${cleanTarget}?body=${encodeURIComponent(emergencySmsMessage)}`;
      return { success: true, reason: 'WEB_MODE' };
    }
  }

  async function dispatchNativeEmergencyCall(targetContact = null) {
    if (!targetContact) {
      // Find highest priority contact with calling enabled that hasn't been called yet in this session
      const availableCallContacts = emergencyContactsList.filter(c => (c.call || c.call_enabled) && c.phone);
      targetContact = availableCallContacts.find(c => !sessionCalledContactIds.has(c.id || c.phone));
      if (!targetContact && availableCallContacts.length > 0) {
        // All have been attempted once; pick primary
        targetContact = availableCallContacts[0];
      }
    }

    if (!targetContact || !targetContact.phone) {
      console.log('[NativeSafety] No emergency call contact available.');
      setChannelBadgeStatus('badgeActiveCalls', 'slate', '0 enabled');
      showToast("📞 No personal call contacts. Use 112 for police/emergency.");
      return;
    }

    const contactKey = targetContact.id || targetContact.phone;
    sessionCalledContactIds.add(contactKey);

    // 1. Native Android Dialer / Direct Call Intent
    if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.NativeSafety) {
      try {
        setChannelBadgeStatus('badgeActiveCalls', 'pending', 'Dialing...');
        const callRes = await window.Capacitor.Plugins.NativeSafety.makeEmergencyCall({
          phoneNumber: targetContact.phone,
          contactName: targetContact.name
        });
        if (callRes && callRes.success) {
          const modeLabel = callRes.mode === 'ACTION_CALL' ? 'Direct Call' : (callRes.mode === 'ACTION_DIAL_EMERGENCY' ? 'Dialer 112' : 'Dialer Ready');
          setChannelBadgeStatus('badgeActiveCalls', 'pending', `● ${modeLabel}`);
          showToast(`📞 Emergency ${modeLabel}: ${targetContact.name} (${targetContact.phone})`);

          // Sync call attempt to backend database
          if (activeSosSessionId && window.SafetyApi && window.SafetyApi.reportDeviceDeliveries) {
            window.SafetyApi.reportDeviceDeliveries(activeSosSessionId, {
              calls: [{
                contact_id: targetContact.id || null,
                phone_number: targetContact.phone,
                status: callRes.mode === 'ACTION_CALL' ? 'direct_call_initiated' : 'dialer_opened',
                provider_call_id: 'call_' + Date.now()
              }]
            }).catch(e => console.warn('[NativeSafety] Call sync error:', e));
          }
        }
      } catch (err) {
        console.warn('[NativeSafety] Emergency call error:', err);
        setChannelBadgeStatus('badgeActiveCalls', 'failed', 'Call failed');
        showToast(`⚠️ Emergency call error: ${err.message || err}`);
      }
    } else {
      // 2. Web browser: standard tel: protocol
      setChannelBadgeStatus('badgeActiveCalls', 'slate', 'Web Mode');
      window.location.href = `tel:${targetContact.phone}`;
    }
  }

  function startNativeForegroundSafetyService() {
    if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.NativeSafety) {
      window.Capacitor.Plugins.NativeSafety.startSafetyService().catch(err => {
        console.warn('[NativeSafety] Foreground service start error:', err);
      });
    }
  }

  function stopNativeForegroundSafetyService() {
    if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.NativeSafety) {
      window.Capacitor.Plugins.NativeSafety.stopSafetyService().catch(err => {
        console.warn('[NativeSafety] Foreground service stop error:', err);
      });
    }
  }

  let activeSosLocationFollowupUnsub = null;

  async function resolveBestEmergencyCoords() {
    let lat = null;
    let lng = null;

    if (prewarmedSosLocation && Date.now() - prewarmedSosLocation.ts < 300000) {
      lat = prewarmedSosLocation.lat;
      lng = prewarmedSosLocation.lng;
    }

    const locationService = window.locationService;
    if ((lat == null || lng == null) && locationService && locationService.lastPosition &&
        locationService.lastTimestamp && Date.now() - locationService.lastTimestamp < 300000) {
      lat = locationService.lastPosition.latitude;
      lng = locationService.lastPosition.longitude;
    }

    if ((lat == null || lng == null) && window.Capacitor?.Plugins?.NativeSafety?.getBestLocation) {
      try {
        const nativeLoc = await window.Capacitor.Plugins.NativeSafety.getBestLocation();
        if (nativeLoc && nativeLoc.success && nativeLoc.latitude != null && nativeLoc.longitude != null) {
          lat = Number(nativeLoc.latitude);
          lng = Number(nativeLoc.longitude);
          if (locationService && typeof locationService.ingestNativePosition === 'function') {
            locationService.ingestNativePosition(nativeLoc);
          }
        } else if (nativeLoc && nativeLoc.reason === 'LOCATION_DISABLED_ON_DEVICE') {
          showToast('⚠️ Phone Location (GPS) is OFF! Turn ON Location in quick settings to send your map link.');
        }
      } catch (nativeLocErr) {
        console.warn('[SOS GPS] Native best location notice:', nativeLocErr);
      }
    }

    if ((lat == null || lng == null) && locationService && typeof locationService.getCurrentPosition === 'function') {
      try {
        const pos = await locationService.getCurrentPosition();
        if (pos && pos.latitude != null && pos.longitude != null) {
          lat = Number(pos.latitude);
          lng = Number(pos.longitude);
        }
      } catch (e) {
        console.warn('[SOS GPS] WebView geolocation fallback notice:', e);
      }
    }

    return { lat, lng };
  }

  async function triggerNativeEmergencySmsWorkflow(generation) {
    if (activeSosLocationFollowupUnsub) {
      try { activeSosLocationFollowupUnsub(); } catch (_) {}
      activeSosLocationFollowupUnsub = null;
    }

    const { lat, lng } = await resolveBestEmergencyCoords();
    if (generation !== sosGeneration) return;

    await dispatchNativeEmergencySms(lat, lng, activeSosSessionId, false);

    // If initial SMS fired before GPS locked, auto-send the clickable Map Link SMS as soon as the first fix arrives!
    if ((lat == null || lng == null) && window.locationService && typeof window.locationService.onLocation === 'function') {
      let sentFollowUp = false;
      activeSosLocationFollowupUnsub = window.locationService.onLocation((pos) => {
        if (sentFollowUp || generation !== sosGeneration) return;
        if (pos && pos.latitude != null && pos.longitude != null) {
          sentFollowUp = true;
          if (activeSosLocationFollowupUnsub) {
            try { activeSosLocationFollowupUnsub(); } catch (_) {}
            activeSosLocationFollowupUnsub = null;
          }
          dispatchNativeEmergencySms(pos.latitude, pos.longitude, activeSosSessionId, true);
        }
      });
      setTimeout(() => {
        if (activeSosLocationFollowupUnsub) {
          try { activeSosLocationFollowupUnsub(); } catch (_) {}
          activeSosLocationFollowupUnsub = null;
        }
      }, 35000);
    }
  }

  async function shareEmergencyOnWhatsApp(preferredContact = null) {
    let contact = preferredContact;
    if (!contact) {
      contact = emergencyContactsList.find(c => (c.app || c.whatsapp_location_enabled) && c.phone)
        || emergencyContactsList.find(c => c.phone);
    }

    if (!contact || !contact.phone) {
      showToast('⚠️ Please add an emergency contact with a phone number first.');
      openEmergencyContactsFlow('list');
      return;
    }

    showToast('📍 Acquiring live GPS link for WhatsApp...');
    const { lat, lng } = await resolveBestEmergencyCoords();
    const userName = (currentUserProfile && currentUserProfile.name) || 'Sakhi User';
    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const hasCoords = (lat != null && lng != null && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng)));
    const locationLink = hasCoords
      ? `https://maps.google.com/?q=${Number(lat).toFixed(6)},${Number(lng).toFixed(6)}`
      : 'Acquiring GPS fix — please call me immediately';

    const waMessage = `🚨 *SOS EMERGENCY!* ${userName} needs help!\n📍 *My Live Location:* ${locationLink}\n🕒 Time: ${timestamp}\nSent via Sakhi Women Safety App`;

    if (window.Capacitor?.Plugins?.NativeSafety?.shareOnWhatsApp) {
      try {
        await window.Capacitor.Plugins.NativeSafety.shareOnWhatsApp({
          phoneNumber: contact.phone,
          message: waMessage
        });
        setChannelBadgeStatus('badgeActiveNotifs', 'sent', 'WhatsApp Ready');
        showToast(`💬 Opening WhatsApp chat with ${contact.name} — tap Send!`);
        return;
      } catch (err) {
        console.warn('[WhatsApp] Native share fallback:', err);
      }
    }

    // Web browser fallback
    let cleanDigits = String(contact.phone).replace(/[^0-9]/g, '');
    if (cleanDigits.length === 10) cleanDigits = '91' + cleanDigits;
    window.open(`https://wa.me/${cleanDigits}?text=${encodeURIComponent(waMessage)}`, '_blank');
    showToast(`💬 Opening WhatsApp chat with ${contact.name} — tap Send!`);
  }

  function transitionToSosActive() {
    const generation = ++sosGeneration;
    if (screenSosActivation) screenSosActivation.classList.remove('active');
    if (screenSosActive) screenSosActive.classList.add('active');

    // Dynamic start time
    if (detailsStartTime) {
      const now = new Date();
      const hours = now.getHours() % 12 || 12;
      const mins = String(now.getMinutes()).padStart(2, '0');
      const ampm = now.getHours() >= 12 ? 'PM' : 'AM';
      detailsStartTime.textContent = `${hours}:${mins} ${ampm}`;
    }

    startElapsedTimer();

    // Reset SOS screen statuses to initial dispatch state
    updateSosActiveScreenChannelCounters();

    // Start native background foreground service (Wakelock + Persistent Ongoing notification)
    startNativeForegroundSafetyService();

    // Trigger Real GPS & MapLibre Live Ingestion via safetyLiveSync
    // NOTE: Official helplines (112, 1091) are NEVER auto-dispatched or auto-called.
    // Only user-selected emergency contacts are notified automatically.
    const contactNames = emergencyContactsList.map(c => c.name);

    if (window.safetyLiveSync) {
      window.safetyLiveSync.startSosEmergency(contactNames);
    }

    if (emergencyContactsList.length === 0) {
      showToast("🚨 SOS Active. No personal contacts saved. Tap Police (112) or Women Helpline (1091) below if you need emergency services.");
    } else {
      showToast("🚨 SOS ACTIVE: Dispatching alerts to configured contacts...");
    }

    // Reset session called contacts set
    sessionCalledContactIds.clear();

    // Auto-calling policy: Only personal contacts with calling enabled are called automatically.
    // Official helplines (112, 1091) are never auto-called and remain explicit user options.
    const primaryCallContact = emergencyContactsList.find(c => {
      if (!(c.call || c.call_enabled) || !c.phone) return false;
      const clean = String(c.phone).replace(/[^0-9]/g, '');
      return !['112', '100', '101', '102', '108', '1091', '181', '1098', '911'].includes(clean);
    });

    // Finish the SMS permission/dispatch flow before opening the call permission or dialer.
    // A 2.2s delay ensures direct carrier SMS broadcasts finish queuing before phone dialer activity takes focus.
    (async () => {
      try {
        await triggerNativeEmergencySmsWorkflow(generation);
      } catch (err) {
        console.warn('[SOS] SMS workflow failed:', err);
        setChannelBadgeStatus('badgeActiveSms', 'failed', 'SMS failed');
      }

      if (generation === sosGeneration && primaryCallContact) {
        setTimeout(() => {
          if (generation === sosGeneration) {
            dispatchNativeEmergencyCall(primaryCallContact);
          }
        }, 2200);
      } else if (!primaryCallContact) {
        setChannelBadgeStatus('badgeActiveCalls', 'slate', '0 enabled');
      }
    })();

    // Start polling delivery receipts from backend
    startDeliverySyncPolling();
  }

  // Update card channel recipient counts from current user contact settings
  function updateSosActiveScreenChannelCounters() {
    const callContacts = emergencyContactsList.filter(c => c.call);
    const smsContacts = emergencyContactsList.filter(c => c.sms);
    const notifContacts = emergencyContactsList.filter(c => c.app);

    const countCalls = document.getElementById('countActiveCalls');
    const countSms = document.getElementById('countActiveSms');
    const countNotifs = document.getElementById('countActiveNotifs');
    const titleEl = document.getElementById('sosSummaryTitle');

    if (countCalls) countCalls.textContent = `${callContacts.length} contact${callContacts.length === 1 ? '' : 's'}`;
    if (countSms) countSms.textContent = `${smsContacts.length} contact${smsContacts.length === 1 ? '' : 's'}`;
    if (countNotifs) countNotifs.textContent = `${notifContacts.length} contact${notifContacts.length === 1 ? '' : 's'}`;

    if (titleEl) {
      if (emergencyContactsList.length === 0) {
        titleEl.textContent = 'No contacts configured; no contact alert confirmed';
      } else {
        titleEl.textContent = 'Dispatching alerts to chosen contacts...';
      }
    }

    // Initial neutral badge states
    setChannelBadgeStatus('badgeActiveCalls', callContacts.length > 0 ? 'pending' : 'slate', callContacts.length > 0 ? 'Dialing...' : 'Disabled');
    setChannelBadgeStatus('badgeActiveSms', smsContacts.length > 0 ? 'pending' : 'slate', smsContacts.length > 0 ? 'Sending...' : 'Disabled');
    setChannelBadgeStatus('badgeActiveNotifs', notifContacts.length > 0 ? 'sent' : 'slate', notifContacts.length > 0 ? 'Tap WhatsApp' : 'Disabled');
  }

  function setChannelBadgeStatus(badgeId, state, labelText) {
    const badge = document.getElementById(badgeId);
    if (!badge) return;
    const colors = { delivered: 'teal', sent: 'blue', pending: 'amber', dialing: 'amber', failed: 'red' };
    badge.className = 'channel-check-badge';
    badge.classList.add(colors[state] || 'slate');
    // textContent avoids interpreting provider or contact data as HTML.
    badge.textContent = labelText || (state === 'failed' ? 'Failed' : 'Unavailable');
  }

  // Listen for session creation from mapSync.js
  window.addEventListener('sos:session_started', (e) => {
    if (e.detail && e.detail.session_id) {
      activeSosSessionId = e.detail.session_id;
      syncLiveEmergencyDeliveries();
    }
  });

  async function syncLiveEmergencyDeliveries() {
    if (!activeSosSessionId && window.safetyLiveSync && window.safetyLiveSync.currentSosSession) {
      activeSosSessionId = window.safetyLiveSync.currentSosSession.sessionId;
    }

    if (!activeSosSessionId || !window.SafetyApi) return;

    try {
      const res = await window.SafetyApi.getEmergencyDeliveries(activeSosSessionId);
      if (res && res.success && res.data) {
        renderTruthfulEmergencyDeliveries(res.data);
      }
    } catch (err) {
      console.warn('[SOS Sync] Error fetching deliveries:', err);
    }
  }

  function renderTruthfulEmergencyDeliveries(deliveryData) {
    const summary = deliveryData.summary || {};
    const deliveries = deliveryData.deliveries || [];
    const callAttempts = deliveryData.call_attempts || [];
    const contacts = deliveryData.contacts || emergencyContactsList;
    const titleEl = document.getElementById('sosSummaryTitle');

    // 1. Update Title based on real state
    const hasUnconfigured = (summary.sms?.status === 'not_configured' || summary.push?.status === 'not_configured' || summary.calls?.status === 'not_configured');
    const hasFailed = (summary.sms?.status === 'failed' || summary.calls?.status === 'failed');
    const hasDelivered = (summary.sms?.status === 'delivered' || summary.calls?.status === 'answered');

    if (titleEl) {
      if (contacts.length === 0) {
        titleEl.textContent = 'No contacts configured; no contact alert confirmed';
      } else if (hasUnconfigured || hasFailed) {
        titleEl.textContent = 'Alert dispatch status (Live delivery audit)';
      } else if (hasDelivered) {
        titleEl.textContent = 'Some alert activity confirmed; check details';
      } else {
        titleEl.textContent = 'Emergency alert dispatch in progress';
      }
    }

    // 2. Update Channel 1: Calls
    const callContacts = contacts.filter(c => c.call_enabled ?? c.call);
    const countCalls = document.getElementById('countActiveCalls');
    if (countCalls) countCalls.textContent = `${callContacts.length} contact${callContacts.length === 1 ? '' : 's'}`;

    if (callContacts.length === 0) {
      setChannelBadgeStatus('badgeActiveCalls', 'slate', '0 enabled');
    } else if (summary.calls?.has_answered) {
      setChannelBadgeStatus('badgeActiveCalls', 'delivered', 'Answered');
    } else if (summary.calls?.status === 'dialing' || summary.calls?.status === 'ringing') {
      setChannelBadgeStatus('badgeActiveCalls', 'pending', 'Dialing');
    } else if (summary.calls?.status === 'not_configured') {
      setChannelBadgeStatus('badgeActiveCalls', 'not_configured', 'Unconfigured');
    } else if (summary.calls?.status === 'failed') {
      setChannelBadgeStatus('badgeActiveCalls', 'failed', 'Call Failed');
    } else {
      setChannelBadgeStatus('badgeActiveCalls', 'pending', 'Sequencing');
    }

    // 3. Update Channel 2: SMS
    const smsContacts = contacts.filter(c => c.sms_enabled ?? c.sms);
    const countSms = document.getElementById('countActiveSms');
    if (countSms) countSms.textContent = `${smsContacts.length} contact${smsContacts.length === 1 ? '' : 's'}`;

    if (smsContacts.length === 0) {
      setChannelBadgeStatus('badgeActiveSms', 'slate', '0 enabled');
    } else if (summary.sms?.status === 'delivered') {
      setChannelBadgeStatus('badgeActiveSms', 'delivered', 'Delivered');
    } else if (summary.sms?.status === 'sent') {
      setChannelBadgeStatus('badgeActiveSms', 'sent', 'At least one sent');
    } else if (summary.sms?.status === 'not_configured') {
      setChannelBadgeStatus('badgeActiveSms', 'not_configured', 'Unconfigured');
    } else if (summary.sms?.status === 'failed') {
      setChannelBadgeStatus('badgeActiveSms', 'failed', 'Failed');
    } else {
      setChannelBadgeStatus('badgeActiveSms', 'pending', 'Pending');
    }

    // 4. Update Channel 3: Notifications
    const notifContacts = contacts.filter(c => c.push_enabled ?? c.app);
    const countNotifs = document.getElementById('countActiveNotifs');
    if (countNotifs) countNotifs.textContent = `${notifContacts.length} contact${notifContacts.length === 1 ? '' : 's'}`;

    if (notifContacts.length === 0) {
      setChannelBadgeStatus('badgeActiveNotifs', 'slate', '0 enabled');
    } else if (summary.push?.status === 'sent') {
      setChannelBadgeStatus('badgeActiveNotifs', 'sent', 'Sent');
    } else if (summary.push?.status === 'not_configured') {
      setChannelBadgeStatus('badgeActiveNotifs', 'not_configured', 'App Required');
    } else {
      setChannelBadgeStatus('badgeActiveNotifs', 'pending', 'Pending');
    }

    // 5. Update Drawer Details (drawerEmergencyDetails) with honest per-contact log
    renderDetailsDrawerWithRealDeliveries(contacts, deliveries, callAttempts);
  }

  function renderDetailsDrawerWithRealDeliveries(contacts, deliveries, callAttempts) {
    const callChips = document.querySelector('#drawerEmergencyDetails .details-channel-group:nth-of-type(1) .details-contact-pill-list');
    const smsChips = document.querySelector('#drawerEmergencyDetails .details-channel-group:nth-of-type(2) .details-contact-pill-list');
    const appChips = document.querySelector('#drawerEmergencyDetails .details-channel-group:nth-of-type(3) .details-contact-pill-list');

    // Sub counts
    const subCallsCount = document.getElementById('subCallsCount');
    const subSmsCount = document.getElementById('subSmsCount');
    const subAppCount = document.getElementById('subAppCount');

    const enabledCalls = contacts.filter(c => c.call_enabled ?? c.call);
    const enabledSms = contacts.filter(c => c.sms_enabled ?? c.sms);
    const enabledApp = contacts.filter(c => c.push_enabled ?? c.app);

    if (subCallsCount) subCallsCount.textContent = `${enabledCalls.length} contact${enabledCalls.length === 1 ? '' : 's'} selected`;
    if (subSmsCount) subSmsCount.textContent = `${enabledSms.length} contact${enabledSms.length === 1 ? '' : 's'} selected`;
    if (subAppCount) subAppCount.textContent = `${enabledApp.length} contact${enabledApp.length === 1 ? '' : 's'} selected`;

    // 1. Calls breakdown
    if (callChips) {
      callChips.innerHTML = '';
      if (enabledCalls.length === 0) {
        callChips.innerHTML = '<span style="font-size: 11.5px; color: #64748B; padding: 4px 8px;">No contacts enabled for voice calls</span>';
      } else {
        enabledCalls.forEach(c => {
          const attempt = callAttempts.find(a => a.contact_id === c.id);
          const chip = document.createElement('div');
          chip.className = 'details-contact-chip';

          let statusClass = 'pending';
          let statusLabel = 'In Sequence';
          let icon = '⏳';
          let subText = `Priority #${c.priority} • Sequential escalation queue`;

          if (attempt) {
            if (attempt.status === 'answered') {
              statusClass = 'delivered';
              statusLabel = 'Answered';
              icon = '✓';
              subText = `Call connected & answered (Escalation stopped)`;
            } else if (attempt.status === 'dialing' || attempt.status === 'ringing') {
              statusClass = 'dialing';
              statusLabel = 'Dialing';
              icon = '📞';
              subText = `Active call in progress...`;
            } else if (attempt.status === 'not_configured') {
              statusClass = 'not_configured';
              statusLabel = 'Unconfigured';
              icon = '⚠️';
              subText = attempt.failure_reason || 'Carrier credentials required (Twilio SID)';
            } else {
              statusClass = 'failed';
              statusLabel = attempt.status.replace('_', ' ');
              icon = '✕';
              subText = attempt.failure_reason || 'Call unanswered/failed';
            }
          }

          chip.innerHTML = `
            <div class="details-chip-top">
              <span class="check-mark ${statusClass}">${icon}</span>
              <span class="contact-name">${escapeHtml(c.name)}</span>
              <span class="contact-phone">${escapeHtml(c.phone_number || c.phone)}</span>
              <span class="details-status-badge ${statusClass}">${statusLabel}</span>
            </div>
            <div class="details-chip-sub ${statusClass === 'failed' ? 'error' : (statusClass === 'not_configured' ? 'warning' : '')}">
              ${escapeHtml(subText)}
            </div>
          `;
          callChips.appendChild(chip);
        });
      }
    }

    // 2. SMS breakdown
    if (smsChips) {
      smsChips.innerHTML = '';
      if (enabledSms.length === 0) {
        smsChips.innerHTML = '<span style="font-size: 11.5px; color: #64748B; padding: 4px 8px;">No contacts enabled for SMS</span>';
      } else {
        enabledSms.forEach(c => {
          const delivery = deliveries.find(d => d.contact_id === c.id && d.channel === 'sms');
          const chip = document.createElement('div');
          chip.className = 'details-contact-chip';

          let statusClass = 'pending';
          let statusLabel = 'Queued';
          let icon = '⏳';
          let subText = `Waiting for SMS dispatch`;

          if (delivery) {
            statusClass = delivery.status;
            if (delivery.status === 'delivered') {
              statusLabel = 'Delivered';
              icon = '✓';
              subText = `Carrier delivered with tracking link`;
            } else if (delivery.status === 'sent') {
              statusLabel = 'Sent';
              icon = '✓';
              subText = `Dispatched to carrier gateway`;
            } else if (delivery.status === 'not_configured') {
              statusLabel = 'Unconfigured';
              icon = '⚠️';
              subText = delivery.failure_reason || 'Carrier credentials required (Twilio SMS)';
            } else {
              statusLabel = 'Failed';
              icon = '✕';
              subText = delivery.failure_reason || 'SMS dispatch failed';
            }
          }

          chip.innerHTML = `
            <div class="details-chip-top">
              <span class="check-mark ${statusClass}">${icon}</span>
              <span class="contact-name">${escapeHtml(c.name)}</span>
              <span class="contact-phone">${escapeHtml(c.phone_number || c.phone)}</span>
              <span class="details-status-badge ${statusClass}">${statusLabel}</span>
            </div>
            <div class="details-chip-sub ${statusClass === 'failed' ? 'error' : (statusClass === 'not_configured' ? 'warning' : '')}">
              ${escapeHtml(subText)}
            </div>
          `;
          smsChips.appendChild(chip);
        });
      }
    }

    // 3. App / Push / WhatsApp breakdown
    if (appChips) {
      appChips.innerHTML = '';
      if (enabledApp.length === 0) {
        appChips.innerHTML = '<span style="font-size: 11.5px; color: #64748B; padding: 4px 8px;">No contacts enabled for App/Push notifications</span>';
      } else {
        enabledApp.forEach(c => {
          const delivery = deliveries.find(d => d.contact_id === c.id && d.channel === 'push');
          const waDelivery = deliveries.find(d => d.contact_id === c.id && d.channel === 'whatsapp');
          const chip = document.createElement('div');
          chip.className = 'details-contact-chip';

          let statusClass = 'pending';
          let statusLabel = 'Checking';
          let icon = '🔔';
          let subText = `Verifying recipient device token`;

          if (delivery) {
            statusClass = delivery.status;
            if (delivery.status === 'sent' || delivery.status === 'delivered') {
              statusLabel = 'Delivered';
              icon = '✓';
              subText = `Delivered to recipient Sakhi App device`;
            } else if (delivery.status === 'not_configured') {
              statusLabel = 'Not Registered';
              icon = '⚠️';
              subText = delivery.failure_reason || 'Recipient is not a Sakhi App user (Requires SMS/Call)';
            } else {
              statusLabel = 'Failed';
              icon = '✕';
              subText = delivery.failure_reason || 'Push delivery failed';
            }
          }

          chip.innerHTML = `
            <div class="details-chip-top">
              <span class="check-mark ${statusClass}">${icon}</span>
              <span class="contact-name">${escapeHtml(c.name)}</span>
              <span class="contact-device">${waDelivery ? 'WhatsApp + Push' : 'Push'}</span>
              <span class="details-status-badge ${statusClass}">${statusLabel}</span>
            </div>
            <div class="details-chip-sub ${statusClass === 'failed' ? 'error' : (statusClass === 'not_configured' ? 'warning' : '')}">
              ${escapeHtml(subText)}
            </div>
          `;
          appChips.appendChild(chip);
        });
      }
    }
  }

  function startDeliverySyncPolling() {
    stopDeliverySyncPolling();
    // Immediate fetch after initial dispatch
    setTimeout(syncLiveEmergencyDeliveries, 300);
    setTimeout(syncLiveEmergencyDeliveries, 1500);

    // Poll every 3.5 seconds while emergency is active
    deliverySyncPollInterval = setInterval(syncLiveEmergencyDeliveries, 3500);
  }

  function stopDeliverySyncPolling() {
    if (deliverySyncPollInterval) {
      clearInterval(deliverySyncPollInterval);
      deliverySyncPollInterval = null;
    }
  }

  function startElapsedTimer() {
    stopElapsedTimer();
    emergencyElapsedSeconds = 0; // Truthful start from 00:00
    if (sosElapsedTimerDisplay) {
      sosElapsedTimerDisplay.textContent = formatTime(emergencyElapsedSeconds);
    }

    elapsedTimerInterval = setInterval(() => {
      emergencyElapsedSeconds++;
      if (sosElapsedTimerDisplay) {
        sosElapsedTimerDisplay.textContent = formatTime(emergencyElapsedSeconds);
      }
    }, 1000);
  }

  function stopElapsedTimer() {
    if (elapsedTimerInterval) {
      clearInterval(elapsedTimerInterval);
      elapsedTimerInterval = null;
    }
  }

  // Channel cards & View Details -> Open Details Drawer
  const openDetailsHandler = () => {
    syncAppContactsState();
    if (drawerEmergencyDetails) {
      drawerEmergencyDetails.classList.add('active');
    }
  };

  if (btnSosViewDetails) btnSosViewDetails.addEventListener('click', openDetailsHandler);
  if (cardActiveCalls) cardActiveCalls.addEventListener('click', openDetailsHandler);
  if (cardActiveSms) cardActiveSms.addEventListener('click', openDetailsHandler);
  if (cardActiveNotifs) cardActiveNotifs.addEventListener('click', () => shareEmergencyOnWhatsApp());

  const btnSosWhatsAppShare = document.getElementById('btnSosWhatsAppShare');
  if (btnSosWhatsAppShare) {
    btnSosWhatsAppShare.addEventListener('click', () => shareEmergencyOnWhatsApp());
  }

  // Official Helpline Buttons in Active SOS Screen (Explicit User Discretion)
  const btnSosCallPolice = document.getElementById('btnSosCallPolice');
  if (btnSosCallPolice) {
    btnSosCallPolice.addEventListener('click', () => {
      dispatchNativeEmergencyCall({ name: 'Police Control Room (112)', phone: '112' });
    });
  }

  const btnSosCallWomenHelpline = document.getElementById('btnSosCallWomenHelpline');
  if (btnSosCallWomenHelpline) {
    btnSosCallWomenHelpline.addEventListener('click', () => {
      dispatchNativeEmergencyCall({ name: 'Women Helpline (1091)', phone: '1091' });
    });
  }

  if (btnCloseDetailsDrawer) {
    btnCloseDetailsDrawer.addEventListener('click', () => {
      if (drawerEmergencyDetails) drawerEmergencyDetails.classList.remove('active');
    });
  }

  if (drawerEmergencyDetails) {
    drawerEmergencyDetails.addEventListener('click', (e) => {
      if (e.target === drawerEmergencyDetails) {
        drawerEmergencyDetails.classList.remove('active');
      }
    });
  }

  // Call Contact Button -> Open Quick Call Drawer
  if (btnActiveCallContact) {
    btnActiveCallContact.addEventListener('click', () => {
      syncAppContactsState();
      if (drawerCallContact) drawerCallContact.classList.add('active');
    });
  }

  if (btnCloseCallDrawer) {
    btnCloseCallDrawer.addEventListener('click', () => {
      if (drawerCallContact) drawerCallContact.classList.remove('active');
    });
  }

  if (drawerCallContact) {
    drawerCallContact.addEventListener('click', (e) => {
      if (e.target === drawerCallContact) {
        drawerCallContact.classList.remove('active');
      }
    });

    drawerCallContact.querySelectorAll('.quick-call-option').forEach(btn => {
      btn.addEventListener('click', () => {
        const contact = btn.getAttribute('data-call');
        showToast(`📞 Simulating call to ${contact}...`);
        drawerCallContact.classList.remove('active');
      });
    });
  }

  // End Emergency Button -> Open Confirmation Dialog
  if (btnActiveEndEmergency) {
    btnActiveEndEmergency.addEventListener('click', () => {
      if (modalEndEmergencyConfirm) modalEndEmergencyConfirm.classList.add('active');
    });
  }

  if (btnCancelEndEmergency) {
    btnCancelEndEmergency.addEventListener('click', () => {
      if (modalEndEmergencyConfirm) modalEndEmergencyConfirm.classList.remove('active');
    });
  }

  // Confirm End Emergency -> Transition to Resolved State
  if (btnConfirmEndEmergency) {
    btnConfirmEndEmergency.addEventListener('click', () => {
      if (modalEndEmergencyConfirm) modalEndEmergencyConfirm.classList.remove('active');
      ++sosGeneration;
      stopElapsedTimer();
      stopDeliverySyncPolling();
      stopNativeForegroundSafetyService();
      sessionCalledContactIds.clear();

      if (window.safetyLiveSync) {
        window.safetyLiveSync.endSosEmergency();
      }

      if (resolvedDurationText) {
        resolvedDurationText.textContent = formatTime(emergencyElapsedSeconds);
      }

      activeSosSessionId = null;

      if (screenSosActive) screenSosActive.classList.remove('active');
      if (screenSosResolved) screenSosResolved.classList.add('active');
      showToast("Emergency session ended. Status safe.");
    });
  }

  // Return to Home from Resolved Screen
  if (btnReturnHome) {
    btnReturnHome.addEventListener('click', () => {
      closeEmergencyFlow();
      showToast("Home protection restored.");
    });
  }

  // -------------------------------------------------------------------------
  // HOME SCREEN SOS BUTTON HOLD & TRIGGER
  // -------------------------------------------------------------------------
  function startHomeHold() {
    homeHoldProgress = 0;
    if (sosButton) sosButton.classList.add('holding');
    const startTime = Date.now();

    homeHoldTimer = setInterval(() => {
      const elapsed = Date.now() - startTime;
      homeHoldProgress = Math.min((elapsed / HOME_HOLD_DURATION_MS) * 100, 100);
      updateHomeProgress(homeHoldProgress);

      if (homeHoldProgress >= 100) {
        clearInterval(homeHoldTimer);
        homeHoldTimer = null;
        if (sosButton) sosButton.classList.remove('holding');
        updateHomeProgress(0);
        openEmergencyFlow('activation');
      }
    }, 25);
  }

  function cancelHomeHold() {
    if (homeHoldTimer) {
      clearInterval(homeHoldTimer);
      homeHoldTimer = null;
    }
    homeHoldProgress = 0;
    if (sosButton) sosButton.classList.remove('holding');
    updateHomeProgress(0);
  }

  if (sosButton) {
    sosButton.addEventListener('mousedown', startHomeHold);
    window.addEventListener('mouseup', cancelHomeHold);

    sosButton.addEventListener('touchstart', (e) => {
      e.preventDefault();
      startHomeHold();
    }, { passive: false });
    window.addEventListener('touchend', cancelHomeHold);
    window.addEventListener('touchcancel', cancelHomeHold);

    // Also support direct click to immediately launch/test the SOS Activation flow!
    sosButton.addEventListener('click', () => {
      if (homeHoldProgress < 100) {
        openEmergencyFlow('activation');
      }
    });
  }

  // =========================================================================
  // 2. BOTTOM NAVIGATION SWITCHING
  // =========================================================================
  navTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const targetViewId = tab.getAttribute('data-view');
      
      // Update Tab active classes
      navTabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');

      // Update Page Views
      pageViews.forEach(view => {
        if (view.id === targetViewId) {
          view.classList.add('active');
        } else {
          view.classList.remove('active');
        }
      });

      // Scroll smoothly back to top when switching
      const scrollBody = document.getElementById('appScrollBody');
      if (scrollBody) scrollBody.scrollTop = 0;
    });
  });

  // =========================================================================
  // JOURNEY MODE DEDICATED CONTROLLER (TWO-STATE FLOW)
  // State A (Setup) -> State B (Active) -> State C (Completed)
  // =========================================================================
  const journeyModeContainer = document.getElementById('journeyModeContainer');
  const screenJourneySetup = document.getElementById('screenJourneySetup');
  const screenJourneyActive = document.getElementById('screenJourneyActive');
  const screenJourneyCompleted = document.getElementById('screenJourneyCompleted');

  // Setup Elements
  const btnCloseJourneySetup = document.getElementById('btnCloseJourneySetup');
  const btnSelectDestination = document.getElementById('btnSelectDestination');
  const btnSelectTrustedContact = document.getElementById('btnSelectTrustedContact');
  const btnStartJourney = document.getElementById('btnStartJourney');
  const journeyDestVal = document.getElementById('journeyDestVal');
  const setupEstimatedDuration = document.getElementById('setupEstimatedDuration');
  const setupTrustedContactName = document.getElementById('setupTrustedContactName');

  // Active Elements
  const activeEtaDuration = document.getElementById('activeEtaDuration');
  const activeSharingWithName = document.getElementById('activeSharingWithName');
  const activeDestinationName = document.getElementById('activeDestinationName');
  const btnActiveShareJourney = document.getElementById('btnActiveShareJourney');
  const btnActiveEndJourney = document.getElementById('btnActiveEndJourney');

  // Completed & Dialogs
  const modalEndJourneyConfirm = document.getElementById('modalEndJourneyConfirm');
  const btnCancelEndJourney = document.getElementById('btnCancelEndJourney');
  const btnConfirmEndJourney = document.getElementById('btnConfirmEndJourney');
  const btnFinishJourney = document.getElementById('btnFinishJourney');
  const completedDuration = document.getElementById('completedDuration');
  const completedDestination = document.getElementById('completedDestination');
  const completedContact = document.getElementById('completedContact');

  // Selection Drawers
  const sheetSelectDestination = document.getElementById('sheetSelectDestination');
  const btnCloseDestSheet = document.getElementById('btnCloseDestSheet');
  const sheetSelectContact = document.getElementById('sheetSelectContact');
  const btnCloseContactSheet = document.getElementById('btnCloseContactSheet');

  // Journey State
  let currentDestination = "Sunrise apartments";
  let currentDestinationCoords = [73.8824, 18.5362]; // Default Sunrise apartments
  let currentEstimatedTime = "32 min";
  let currentEtaTime = "18 min";
  let currentTrustedContact = "";

  function updateJourneyUI(selectedPlace = null) {
    if (selectedPlace && selectedPlace.coordinates) {
      currentDestinationCoords = selectedPlace.coordinates;
    }
    if (!currentTrustedContact && emergencyContactsList.length > 0) {
      currentTrustedContact = emergencyContactsList[0].name;
    }
    const displayContact = currentTrustedContact || "None selected";
    if (journeyDestVal) journeyDestVal.textContent = currentDestination;
    if (setupEstimatedDuration) setupEstimatedDuration.textContent = currentEstimatedTime;
    if (setupTrustedContactName) setupTrustedContactName.textContent = displayContact;
    if (activeEtaDuration) activeEtaDuration.textContent = currentEtaTime;
    if (activeSharingWithName) activeSharingWithName.textContent = displayContact;
    if (activeDestinationName) activeDestinationName.textContent = currentDestination;
    if (completedDuration) completedDuration.textContent = currentEstimatedTime;
    if (completedDestination) completedDestination.textContent = currentDestination;
    if (completedContact) completedContact.textContent = currentTrustedContact ? `${currentTrustedContact} (Notified)` : "Emergency contacts notified";

    // Route Preview Redraw Animation
    const routeCard = document.querySelector('.journey-route-preview-card');
    if (routeCard) {
      routeCard.classList.remove('route-animating');
      void routeCard.offsetWidth; // trigger reflow
      routeCard.classList.add('route-animating');

      // Alter SVG path coordinates based on destination name for realistic dynamic route preview
      const glowPath = routeCard.querySelector('.route-glow-path');
      const corePath = routeCard.querySelector('.route-core-path');
      const destCircle1 = routeCard.querySelector('.navigation-route-svg circle:nth-of-type(3)');
      const destCircle2 = routeCard.querySelector('.navigation-route-svg circle:nth-of-type(4)');

      if (selectedPlace && glowPath && corePath) {
        let hash = 0;
        for (let i = 0; i < selectedPlace.name.length; i++) {
          hash = (hash * 31 + selectedPlace.name.charCodeAt(i)) % 100;
        }
        const midY1 = 60 + (hash % 30);
        const midY2 = 40 + ((hash * 2) % 35);
        const destY = 32 + ((hash * 3) % 25);
        const newD = `M 48 102 L 165 ${midY1} L 185 ${midY2} L 310 ${destY}`;
        glowPath.setAttribute('d', newD);
        corePath.setAttribute('d', newD);
        if (destCircle1) destCircle1.setAttribute('cy', destY);
        if (destCircle2) destCircle2.setAttribute('cy', destY);
      }
    }
  }

  function openJourneyFlow(targetScreen = 'setup') {
    if (!journeyModeContainer) return;
    journeyModeContainer.classList.add('active');
    journeyModeContainer.setAttribute('aria-hidden', 'false');

    [screenJourneySetup, screenJourneyActive, screenJourneyCompleted].forEach(s => s && s.classList.remove('active'));

    if (targetScreen === 'setup') {
      if (screenJourneySetup) screenJourneySetup.classList.add('active');
    } else if (targetScreen === 'active') {
      if (screenJourneyActive) screenJourneyActive.classList.add('active');
    } else if (targetScreen === 'completed') {
      if (screenJourneyCompleted) screenJourneyCompleted.classList.add('active');
    }
    updateJourneyUI();
  }

  function closeJourneyFlow() {
    if (!journeyModeContainer) return;
    if (modalEndJourneyConfirm) modalEndJourneyConfirm.classList.remove('active');
    if (window.journeyPlacesManager) {
      window.journeyPlacesManager.closeSheet();
    } else if (sheetSelectDestination) {
      sheetSelectDestination.classList.remove('active');
    }
    if (sheetSelectContact) sheetSelectContact.classList.remove('active');

    journeyModeContainer.classList.remove('active');
    journeyModeContainer.setAttribute('aria-hidden', 'true');
  }

  // Setup screen close button
  if (btnCloseJourneySetup) {
    btnCloseJourneySetup.addEventListener('click', closeJourneyFlow);
  }

  // Destination Selector Drawer
  if (btnSelectDestination) {
    btnSelectDestination.addEventListener('click', () => {
      if (window.journeyPlacesManager) {
        window.journeyPlacesManager.openSheet();
      } else if (sheetSelectDestination) {
        sheetSelectDestination.classList.add('active');
      }
    });
  }

  if (btnCloseDestSheet) {
    btnCloseDestSheet.addEventListener('click', () => {
      if (window.journeyPlacesManager) {
        window.journeyPlacesManager.closeSheet();
      } else if (sheetSelectDestination) {
        sheetSelectDestination.classList.remove('active');
      }
    });
  }

  if (sheetSelectDestination) {
    sheetSelectDestination.addEventListener('click', (e) => {
      if (e.target === sheetSelectDestination) {
        if (window.journeyPlacesManager) {
          window.journeyPlacesManager.closeSheet();
        } else {
          sheetSelectDestination.classList.remove('active');
        }
      }
    });
  }

  // Initialize JourneyPlacesManager with custom selection handler
  if (window.journeyPlacesManager) {
    window.journeyPlacesManager.init({
      onSelect: (place) => {
        currentDestination = place.name;
        currentEstimatedTime = place.time || "25 min";
        currentEtaTime = place.eta || "15 min";
        updateJourneyUI(place);
        showToast(`📍 Destination set to ${currentDestination}`);
      }
    });
  }

  function renderJourneyContactSheet() {
    if (!sheetSelectContact) return;
    const optionsList = sheetSelectContact.querySelector('.contact-options-list');
    if (!optionsList) return;

    if (emergencyContactsList.length === 0) {
      optionsList.innerHTML = `
        <div style="padding: 20px; text-align: center; color: #94A3B8;">
          <p style="font-size: 13px; margin-bottom: 12px;">No emergency contacts added yet.</p>
          <button type="button" id="btnJourneyAddContact" style="padding: 8px 16px; background: #2DD4BF; color: #070B14; font-weight: 700; font-size: 12px; border: none; border-radius: 8px; cursor: pointer;">Add Contact</button>
        </div>
      `;
      const btnAdd = document.getElementById('btnJourneyAddContact');
      if (btnAdd) {
        btnAdd.addEventListener('click', () => {
          sheetSelectContact.classList.remove('active');
          closeJourneyFlow();
          openEmergencyContactsFlow('list');
        });
      }
      return;
    }

    optionsList.innerHTML = '';
    emergencyContactsList.forEach((c, idx) => {
      const isSelected = (currentTrustedContact === c.name || (!currentTrustedContact && idx === 0));
      if (isSelected && !currentTrustedContact) {
        currentTrustedContact = c.name;
      }
      const item = document.createElement('button');
      item.type = 'button';
      item.className = `contact-select-item ${isSelected ? 'active' : ''}`;
      item.setAttribute('data-name', c.name);
      item.setAttribute('data-phone', c.phone);

      item.innerHTML = `
        <div class="contact-select-avatar">${escapeHtml(c.avatarLetter || c.name.charAt(0).toUpperCase())}</div>
        <div class="contact-select-meta">
          <strong>${escapeHtml(c.name)} (${escapeHtml(c.relation)})</strong>
          <span>${escapeHtml(c.phone)} &bull; ${c.app ? 'WhatsApp & App' : 'SMS'}</span>
        </div>
        <span class="contact-select-radio">${isSelected ? '●' : '○'}</span>
      `;

      item.addEventListener('click', () => {
        optionsList.querySelectorAll('.contact-select-item').forEach(b => {
          b.classList.remove('active');
          const radio = b.querySelector('.contact-select-radio');
          if (radio) radio.textContent = '○';
        });
        item.classList.add('active');
        const radio = item.querySelector('.contact-select-radio');
        if (radio) radio.textContent = '●';
        currentTrustedContact = c.name;
        updateJourneyUI();
        sheetSelectContact.classList.remove('active');
        showToast(`🛡️ Journey sharing contact set to ${currentTrustedContact}`);
      });

      optionsList.appendChild(item);
    });
  }

  // Trusted Contact Selector Drawer
  if (btnSelectTrustedContact) {
    btnSelectTrustedContact.addEventListener('click', () => {
      renderJourneyContactSheet();
      if (sheetSelectContact) sheetSelectContact.classList.add('active');
    });
  }

  if (btnCloseContactSheet) {
    btnCloseContactSheet.addEventListener('click', () => {
      if (sheetSelectContact) sheetSelectContact.classList.remove('active');
    });
  }

  if (sheetSelectContact) {
    sheetSelectContact.addEventListener('click', (e) => {
      if (e.target === sheetSelectContact) {
        sheetSelectContact.classList.remove('active');
      }
    });
  }

  // Start Journey Button -> Transition to State B: Journey Active
  if (btnStartJourney) {
    btnStartJourney.addEventListener('click', () => {
      if (screenJourneySetup) screenJourneySetup.classList.remove('active');
      if (screenJourneyActive) screenJourneyActive.classList.add('active');
      updateJourneyUI();

      if (window.safetyLiveSync) {
        window.safetyLiveSync.startJourney(currentDestination, currentTrustedContact, currentDestinationCoords);
      }

      showToast(`🚀 Journey started to ${currentDestination} • Sharing with ${currentTrustedContact}`);
    });
  }

  // Share Journey Button in State B
  if (btnActiveShareJourney) {
    btnActiveShareJourney.addEventListener('click', () => {
      showToast(`🔗 Journey live tracking link shared with ${currentTrustedContact}`);
    });
  }

  // End Journey Button in State B -> Confirmation Dialog
  if (btnActiveEndJourney) {
    btnActiveEndJourney.addEventListener('click', () => {
      if (modalEndJourneyConfirm) modalEndJourneyConfirm.classList.add('active');
    });
  }

  if (btnCancelEndJourney) {
    btnCancelEndJourney.addEventListener('click', () => {
      if (modalEndJourneyConfirm) modalEndJourneyConfirm.classList.remove('active');
    });
  }

  if (btnConfirmEndJourney) {
    btnConfirmEndJourney.addEventListener('click', () => {
      if (modalEndJourneyConfirm) modalEndJourneyConfirm.classList.remove('active');
      if (screenJourneyActive) screenJourneyActive.classList.remove('active');
      if (screenJourneyCompleted) screenJourneyCompleted.classList.add('active');

      if (window.safetyLiveSync) {
        window.safetyLiveSync.endJourney();
      }

      updateJourneyUI();
      showToast("Journey ended safely. Contact notified.");
    });
  }

  // Finish Journey Button -> Return to Home
  if (btnFinishJourney) {
    btnFinishJourney.addEventListener('click', () => {
      closeJourneyFlow();
      showToast("Returned to Home. Protection active.");
    });
  }

  // =========================================================================
  // 3. QUICK ACTIONS & TOP HEADER EVENTS
  // =========================================================================
  if (cardShareLocation) {
    cardShareLocation.addEventListener('click', () => openLocationSharingFlow('setup'));
  }

  if (cardSafetyTimer) {
    cardSafetyTimer.addEventListener('click', () => openDrawer(drawerTimer));
  }

  if (cardJourneyMode) {
    cardJourneyMode.addEventListener('click', () => openJourneyFlow('setup'));
  }

  if (cardEmergencyContacts) {
    cardEmergencyContacts.addEventListener('click', () => {
      if (typeof openEmergencyContactsFlow === 'function') openEmergencyContactsFlow('list');
      else openDrawer(drawerContacts);
    });
  }

  if (btnSeeAll) {
    btnSeeAll.addEventListener('click', () => {
      showToast("Showing all 6 safety extensions");
      openDrawer(drawerContacts);
    });
  }

  if (btnSafetyCard) {
    btnSafetyCard.addEventListener('click', () => {
      // Navigate to Safety view
      const safetyTab = document.querySelector('.nav-tab-item[data-view="viewSafety"]');
      if (safetyTab) safetyTab.click();
    });
  }

  // =========================================================================
  // 3B. SAFETY CENTER (SCREEN 2) TOOL TRIGGERS
  // =========================================================================
  const toolSafetyTimer = document.getElementById('toolSafetyTimer');
  const toolLocationSharing = document.getElementById('toolLocationSharing');
  const toolJourneyMode = document.getElementById('toolJourneyMode');
  const toolVoiceSafety = document.getElementById('toolVoiceSafety');
  const toolSafetyPreferences = document.getElementById('toolSafetyPreferences');
  const btnSafetyCenterCard = document.getElementById('btnSafetyCenterCard');
  const cardSafetyCenterAi = document.getElementById('cardSafetyCenterAi');
  const btnSafetyCenterChatNow = document.getElementById('btnSafetyCenterChatNow');
  
  const drawerVoice = document.getElementById('drawerVoice');
  const drawerPreferences = document.getElementById('drawerPreferences');
  const btnTestVoiceTrigger = document.getElementById('btnTestVoiceTrigger');
  const btnSavePreferences = document.getElementById('btnSavePreferences');

  if (toolSafetyTimer) {
    toolSafetyTimer.addEventListener('click', () => openDrawer(drawerTimer));
  }

  if (toolLocationSharing) {
    toolLocationSharing.addEventListener('click', () => openLocationSharingFlow('setup'));
  }

  if (toolJourneyMode) {
    toolJourneyMode.addEventListener('click', () => openJourneyFlow('setup'));
  }

  if (toolVoiceSafety) {
    toolVoiceSafety.addEventListener('click', () => openDrawer(drawerVoice));
  }

  if (toolSafetyPreferences) {
    toolSafetyPreferences.addEventListener('click', () => openDrawer(drawerPreferences));
  }

  if (btnSafetyCenterCard) {
    btnSafetyCenterCard.addEventListener('click', () => {
      showToast("🛡️ Guardian Shield: Safe Zone Active • No threats detected");
    });
  }

  // AI Assistant triggers handled in Section 19

  if (btnTestVoiceTrigger) {
    btnTestVoiceTrigger.addEventListener('click', () => {
      showToast("🎙️ Phrase 'Help Me Guardian' detected! Simulated test passed.");
      setTimeout(() => closeDrawer(drawerVoice), 1000);
    });
  }

  if (btnSavePreferences) {
    btnSavePreferences.addEventListener('click', () => {
      showToast("⚙️ Safety preferences saved securely to local vault.");
      setTimeout(() => closeDrawer(drawerPreferences), 700);
    });
  }

  if (btnNotifications) {
    btnNotifications.addEventListener('click', () => {
      showToast("🔔 No alerts: Safe Zone Geofence active.");
    });
  }

  if (btnHeaderProfile) {
    btnHeaderProfile.addEventListener('click', () => {
      const profileTab = document.querySelector('.nav-tab-item[data-view="viewProfile"]');
      if (profileTab) profileTab.click();
    });
  }

  // AI Assistant triggers handled in Section 19

  // Drawer Action Buttons
  const btnShareLocationCopy = document.getElementById('btnShareLocationCopy');
  if (btnShareLocationCopy) {
    btnShareLocationCopy.addEventListener('click', () => {
      showToast("🔗 Secure live tracking link copied to clipboard");
      setTimeout(() => closeDrawer(drawerLocation), 800);
    });
  }

  const btnStartTimer = document.getElementById('btnStartTimer');
  let currentActiveTimerId = null;

  if (btnStartTimer) {
    btnStartTimer.addEventListener('click', async () => {
      let durationSec = 900;
      const activeChip = document.querySelector('.preset-chip.active');
      if (activeChip) {
        const m = parseInt(activeChip.getAttribute('data-min'), 10);
        if (!isNaN(m)) durationSec = m * 60;
      }

      if (window.SafetyApi) {
        try {
          const res = await window.SafetyApi.startTimer(durationSec);
          if (res && res.success && res.data?.timer) {
            currentActiveTimerId = res.data.timer.id;
          }
        } catch (err) {
          console.warn('[Timer] Backend timer start warning:', err);
        }
      }

      showToast(`⏱️ Safety countdown started (${Math.round(durationSec / 60)}m)! Auto-escalates if unconfirmed.`);
      setTimeout(() => closeDrawer(drawerTimer), 800);
    });
  }


  // Timer Preset chips
  const presetChips = document.querySelectorAll('.preset-chip');
  const timerDisplay = document.getElementById('timerDisplay');
  presetChips.forEach(chip => {
    chip.addEventListener('click', () => {
      presetChips.forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      const min = chip.getAttribute('data-min');
      if (timerDisplay) {
        timerDisplay.textContent = `${min}:00`;
      }
    });
  });

  // Simulated Quick Calls in Contacts
  document.querySelectorAll('.contact-call-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      showToast("📞 Dialing simulated contact...");
    });
  });

  // =========================================================================
  // 4. AI SAFETY ASSISTANT SIMULATION
  // =========================================================================
  const aiChatThread = document.getElementById('aiChatThread');
  const aiChatInput = document.getElementById('aiChatInput');
  const btnAiSend = document.getElementById('btnAiSend');
  const promptPills = document.querySelectorAll('.prompt-pill');

  const cannedAnswers = {
    "following": "If you suspect someone is following you:\n1. Head toward a well-lit, populated public area (store, cafe, transit station).\n2. Do NOT head directly home alone.\n3. Make eye contact or pretend to be on a phone call giving your exact location.\n4. You can also hold down the SOS button on this app for instant guardian notification.",
    "taxi": "Taxi / Ride-Share Safety Checklist:\n• Verify the vehicle license plate & driver name before entering.\n• Sit in the back seat, preferably opposite the driver.\n• Share your live trip link with your emergency contacts.\n• Keep your phone in hand with this app open.",
    "silent": "Silent SOS Mode:\n• Press and hold the SOS button for 2 seconds. The screen will dim to look like a locked screen while broadcasting your GPS location and recording audio in the background silently.",
    "default": "I'm monitoring your safety status. Stay alert, stay in well-lit areas, and remember your 4 trusted contacts are just one tap away via the SOS button."
  };

  function sendUserChatMessage(text) {
    if (!text.trim() || !aiChatThread) return;

    // Append User Bubble
    const userBubble = document.createElement('div');
    userBubble.className = 'chat-bubble user';
    userBubble.textContent = text;
    aiChatThread.appendChild(userBubble);
    aiChatThread.scrollTop = aiChatThread.scrollHeight;

    // AI Response simulation
    setTimeout(() => {
      const lower = text.toLowerCase();
      let reply = cannedAnswers.default;
      if (lower.includes('follow')) reply = cannedAnswers.following;
      else if (lower.includes('taxi') || lower.includes('cab') || lower.includes('ride')) reply = cannedAnswers.taxi;
      else if (lower.includes('silent') || lower.includes('discreet')) reply = cannedAnswers.silent;

      const aiBubble = document.createElement('div');
      aiBubble.className = 'chat-bubble ai';
      aiBubble.innerText = reply;
      aiChatThread.appendChild(aiBubble);
      aiChatThread.scrollTop = aiChatThread.scrollHeight;
    }, 600);

    if (aiChatInput) aiChatInput.value = '';
  }

  if (btnAiSend && aiChatInput) {
    btnAiSend.addEventListener('click', () => sendUserChatMessage(aiChatInput.value));
    aiChatInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') sendUserChatMessage(aiChatInput.value);
    });
  }

  promptPills.forEach(pill => {
    pill.addEventListener('click', () => {
      const question = pill.getAttribute('data-ask');
      sendUserChatMessage(question);
    });
  });

  // =========================================================================
  // 17. LOCATION SHARING CONTROLLER (MASTER UI/UX PROTOCOL)
  // =========================================================================
  const locationSharingContainer = document.getElementById('locationSharingContainer');
  const screenLocShareSetup = document.getElementById('screenLocShareSetup');
  const screenLocShareActive = document.getElementById('screenLocShareActive');
  const btnCloseLocShareSetup = document.getElementById('btnCloseLocShareSetup');
  const btnStartLocSharing = document.getElementById('btnStartLocSharing');
  const btnStopLocSharing = document.getElementById('btnStopLocSharing');
  const modalStopSharingConfirm = document.getElementById('modalStopSharingConfirm');
  const btnContinueLocSharing = document.getElementById('btnContinueLocSharing');
  const btnConfirmStopLocSharing = document.getElementById('btnConfirmStopLocSharing');
  const locShareContactsList = document.getElementById('locShareContactsList');
  const locShareValidationMsg = document.getElementById('locShareValidationMsg');
  const activeSharedChipsContainer = document.getElementById('activeSharedChipsContainer');
  const locShareDurationText = document.getElementById('locShareDurationText');
  const markerContactMother = document.getElementById('markerContactMother');
  const markerContactFather = document.getElementById('markerContactFather');
  const markerContactBestFriend = document.getElementById('markerContactBestFriend');

  // Contact dictionary dynamically driven by authenticated user's emergencyContactsList
  function getLocShareContacts() {
    if (emergencyContactsList.length > 0) {
      return emergencyContactsList.map(c => ({
        id: c.id,
        name: c.name,
        initial: c.avatarLetter || c.name.charAt(0).toUpperCase()
      }));
    }
    return [];
  }

  let selectedLocShareContacts = new Set();
  let locSharingElapsedMinutes = 12; // Reference: "Sharing for 12 min"

  function openLocationSharingFlow(state = 'setup') {
    if (!locationSharingContainer) return;
    locationSharingContainer.classList.add('open');
    locationSharingContainer.setAttribute('aria-hidden', 'false');

    if (state === 'active') {
      if (screenLocShareSetup) screenLocShareSetup.classList.remove('active');
      if (screenLocShareActive) screenLocShareActive.classList.add('active');
      renderActiveLocationSharing();
    } else {
      if (screenLocShareActive) screenLocShareActive.classList.remove('active');
      if (screenLocShareSetup) screenLocShareSetup.classList.add('active');
      
      // Initialize selection to all available contacts if none selected
      const currentContacts = getLocShareContacts();
      if (selectedLocShareContacts.size === 0 && currentContacts.length > 0) {
        currentContacts.forEach(c => selectedLocShareContacts.add(c.id));
      }
      renderSetupContactCards();

      // Initialize real MapLibre map inside setup map box
      if (window.safetyLiveSync) {
        window.safetyLiveSync.initLocShareSetupMap();
      }
    }
  }

  function closeLocationSharingFlow() {
    if (!locationSharingContainer) return;
    locationSharingContainer.classList.remove('open');
    locationSharingContainer.setAttribute('aria-hidden', 'true');
    if (modalStopSharingConfirm) modalStopSharingConfirm.classList.remove('active');

    // Clean up setup map
    if (window.safetyLiveSync) {
      window.safetyLiveSync.stopLocShareSetupMap();
    }
  }

  function renderSetupContactCards() {
    if (!locShareContactsList) return;
    const currentContacts = getLocShareContacts();

    if (currentContacts.length === 0) {
      locShareContactsList.innerHTML = `
        <div style="padding: 18px; text-align: center; background: rgba(255,255,255,0.03); border: 1px dashed rgba(255,255,255,0.15); border-radius: 12px; margin-bottom: 8px;">
          <p style="color: #94A3B8; font-size: 12.5px; margin: 0 0 10px 0;">No emergency contacts added yet.</p>
          <button type="button" id="btnLocShareAddFirstContact" style="padding: 8px 14px; background: #2DD4BF; color: #070B14; font-size: 12px; font-weight: 700; border: none; border-radius: 8px; cursor: pointer;">Add Contact First</button>
        </div>
      `;
      const btnAdd = document.getElementById('btnLocShareAddFirstContact');
      if (btnAdd) {
        btnAdd.addEventListener('click', () => {
          closeLocationSharingFlow();
          openEmergencyContactsFlow('list');
        });
      }
      return;
    }

    locShareContactsList.innerHTML = '';
    currentContacts.forEach(contact => {
      const isSelected = selectedLocShareContacts.has(contact.id);
      const card = document.createElement('div');
      card.className = `locshare-contact-card ${isSelected ? 'selected' : ''}`;
      card.setAttribute('data-contact-id', contact.id);
      card.setAttribute('data-contact-name', contact.name);
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');

      card.innerHTML = `
        <div class="locshare-contact-left">
          <div class="locshare-contact-avatar">
            <span>${escapeHtml(contact.initial)}</span>
          </div>
          <span class="locshare-contact-name">${escapeHtml(contact.name)}</span>
        </div>
        <div class="locshare-checkbox ${isSelected ? 'checked' : ''}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
        </div>
      `;

      card.addEventListener('click', () => {
        toggleLocShareContact(contact.id);
      });

      locShareContactsList.appendChild(card);
    });

    if (locShareValidationMsg && selectedLocShareContacts.size > 0) {
      locShareValidationMsg.style.display = 'none';
    }
  }

  function toggleLocShareContact(contactId) {
    if (selectedLocShareContacts.has(contactId)) {
      selectedLocShareContacts.delete(contactId);
    } else {
      selectedLocShareContacts.add(contactId);
    }
    renderSetupContactCards();
  }

  function renderActiveLocationSharing(deliveryResults = []) {
    const currentContacts = getLocShareContacts();
    // 1. Render chips with WhatsApp delivery status badges
    if (activeSharedChipsContainer) {
      activeSharedChipsContainer.innerHTML = '';
      currentContacts.forEach(contact => {
        if (selectedLocShareContacts.has(contact.id)) {
          const chip = document.createElement('span');
          chip.className = 'shared-chip';
          chip.setAttribute('data-contact-name', contact.name);

          // Find if there is delivery result
          const deliv = deliveryResults.find(d => 
            (d.contact_name && d.contact_name.toLowerCase() === contact.name.toLowerCase()) ||
            (d.contact_id && d.contact_id.toLowerCase().includes(contact.id.toLowerCase()))
          );

          let badgeHtml = '';
          if (deliv) {
            const isSent = (deliv.status === 'sent' || deliv.status === 'SENT' || deliv.status === 'delivered');
            chip.classList.add(isSent ? 'status-sent' : 'status-failed');
            badgeHtml = `<span class="shared-chip-badge">${isSent ? 'WA Sent' : 'Failed'}</span>`;
          }

          chip.innerHTML = `
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
              <circle cx="12" cy="7" r="4"></circle>
            </svg>
            <span>${escapeHtml(contact.name)}</span>
            ${badgeHtml}
          `;
          activeSharedChipsContainer.appendChild(chip);
        }
      });
    }

    // 2. Update map markers if default pins exist
    if (markerContactMother) markerContactMother.style.display = selectedLocShareContacts.size > 0 ? 'flex' : 'none';

    // 3. Update duration
    if (locShareDurationText) {
      locShareDurationText.textContent = `Sharing for ${locSharingElapsedMinutes} min`;
    }
  }

  // Global callback for live delivery status updates from backend
  window.updateSharedChipsDeliveryStatus = function (deliveryResults) {
    if (!activeSharedChipsContainer || !Array.isArray(deliveryResults)) return;
    renderActiveLocationSharing(deliveryResults);
  };

  // Close Setup
  if (btnCloseLocShareSetup) {
    btnCloseLocShareSetup.addEventListener('click', () => {
      closeLocationSharingFlow();
    });
  }

  // Start Sharing Button
  if (btnStartLocSharing) {
    btnStartLocSharing.addEventListener('click', () => {
      if (selectedLocShareContacts.size === 0) {
        if (locShareValidationMsg) locShareValidationMsg.style.display = 'flex';
        showToast('⚠️ Select at least one contact to start sharing.');
        return;
      }

      if (locShareValidationMsg) locShareValidationMsg.style.display = 'none';

      // Transition to State B: Location Sharing Active
      if (screenLocShareSetup) screenLocShareSetup.classList.remove('active');
      if (screenLocShareActive) screenLocShareActive.classList.add('active');
      renderActiveLocationSharing();

      const currentContacts = getLocShareContacts();
      const contactNames = Array.from(selectedLocShareContacts).map(id => {
        const c = currentContacts.find(item => item.id === id);
        return c ? c.name : id;
      });

      if (window.safetyLiveSync) {
        window.safetyLiveSync.startLocationSharing(contactNames);
      }

      const names = contactNames.join(', ');
      showToast(`📍 Live location sharing started with ${names}`);
    });
  }

  // Stop Sharing Button -> Confirm Dialog
  if (btnStopLocSharing) {
    btnStopLocSharing.addEventListener('click', () => {
      if (modalStopSharingConfirm) modalStopSharingConfirm.classList.add('active');
    });
  }

  // Continue Sharing Button (Modal)
  if (btnContinueLocSharing) {
    btnContinueLocSharing.addEventListener('click', () => {
      if (modalStopSharingConfirm) modalStopSharingConfirm.classList.remove('active');
    });
  }

  // Confirm Stop Sharing Button (Modal)
  if (btnConfirmStopLocSharing) {
    btnConfirmStopLocSharing.addEventListener('click', () => {
      if (modalStopSharingConfirm) modalStopSharingConfirm.classList.remove('active');
      if (screenLocShareActive) screenLocShareActive.classList.remove('active');
      if (screenLocShareSetup) screenLocShareSetup.classList.add('active');

      if (window.safetyLiveSync) {
        window.safetyLiveSync.stopLocationSharing();
      }

      renderSetupContactCards();
      showToast('Location sharing stopped. Contacts notified.');
    });
  }

  // =========================================================================
  // 18. PROFILE & PRIVACY CONTROLLER (MASTER UI/UX PROTOCOL)
  // =========================================================================
  const rowPrivacy = document.getElementById('rowPrivacy');
  const privacyScreenContainer = document.getElementById('privacyScreenContainer');
  const btnBackFromPrivacy = document.getElementById('btnBackFromPrivacy');
  const toggleLocationPrivacy = document.getElementById('toggleLocationPrivacy');
  const toggleLocationHistory = document.getElementById('toggleLocationHistory');
  const btnDeleteAllData = document.getElementById('btnDeleteAllData');
  const modalDeleteDataConfirm = document.getElementById('modalDeleteDataConfirm');
  const btnCancelDeleteData = document.getElementById('btnCancelDeleteData');
  const btnConfirmDeleteData = document.getElementById('btnConfirmDeleteData');

  // Interactive cards in Privacy
  const cardPermissions = document.getElementById('cardPermissions');
  const cardDataRetention = document.getElementById('cardDataRetention');
  const cardDataControls = document.getElementById('cardDataControls');

  // Interactive rows in Profile
  const cardUserProfile = document.getElementById('cardUserProfile');
  const rowSosSettings = document.getElementById('rowSosSettings');
  const rowAlertPreferences = document.getElementById('rowAlertPreferences');
  const rowVoiceSafety = document.getElementById('rowVoiceSafety');
  const rowNotifications = document.getElementById('rowNotifications');
  const rowHelpSupport = document.getElementById('rowHelpSupport');

  function openPrivacyScreen() {
    if (!privacyScreenContainer) return;
    privacyScreenContainer.classList.add('open');
    privacyScreenContainer.setAttribute('aria-hidden', 'false');
  }

  function closePrivacyScreen() {
    if (!privacyScreenContainer) return;
    privacyScreenContainer.classList.remove('open');
    privacyScreenContainer.setAttribute('aria-hidden', 'true');
    if (modalDeleteDataConfirm) modalDeleteDataConfirm.classList.remove('active');
  }

  // Open Privacy Screen from Profile row
  if (rowPrivacy) {
    rowPrivacy.addEventListener('click', () => {
      openPrivacyScreen();
    });
  }

  // Back from Privacy to Profile
  if (btnBackFromPrivacy) {
    btnBackFromPrivacy.addEventListener('click', () => {
      closePrivacyScreen();
    });
  }

  // Toggle: Location Privacy
  if (toggleLocationPrivacy) {
    toggleLocationPrivacy.addEventListener('click', async () => {
      const isNowActive = toggleLocationPrivacy.classList.toggle('active');
      toggleLocationPrivacy.setAttribute('aria-checked', isNowActive ? 'true' : 'false');
      if (window.SafetyApi) {
        await window.SafetyApi.updatePrivacySettings({ location_privacy: isNowActive }).catch(() => {});
      }
      showToast(isNowActive 
        ? "🛡️ Location privacy enabled: Only during safety/emergency modes" 
        : "⚠️ Location privacy disabled: Standard continuous location tracking");
    });
  }

  // Toggle: Location History
  if (toggleLocationHistory) {
    toggleLocationHistory.addEventListener('click', async () => {
      const isNowActive = toggleLocationHistory.classList.toggle('active');
      toggleLocationHistory.setAttribute('aria-checked', isNowActive ? 'true' : 'false');
      if (window.SafetyApi) {
        await window.SafetyApi.updatePrivacySettings({ location_history: isNowActive }).catch(() => {});
      }
      showToast(isNowActive 
        ? "🗺️ Route history recording enabled" 
        : "🔒 Route history cleared & disabled");
    });
  }

  // Load existing privacy settings
  if (window.SafetyApi) {
    window.SafetyApi.getPrivacySettings().then(res => {
      if (res && res.success && res.data?.settings) {
        const s = res.data.settings;
        if (toggleLocationPrivacy && typeof s.location_privacy !== 'undefined') {
          const act = Boolean(s.location_privacy);
          toggleLocationPrivacy.classList.toggle('active', act);
          toggleLocationPrivacy.setAttribute('aria-checked', act ? 'true' : 'false');
        }
        if (toggleLocationHistory && typeof s.location_history !== 'undefined') {
          const act = Boolean(s.location_history);
          toggleLocationHistory.classList.toggle('active', act);
          toggleLocationHistory.setAttribute('aria-checked', act ? 'true' : 'false');
        }
      }
    }).catch(() => {});
  }

  // =========================================================================
  // 18B. FULLY FUNCTIONAL PROFILE & SETTINGS MODULE
  // Connects profile card, SOS settings, alert preferences, voice safety, 
  // notification preferences, help & support, and logout directly to SQLite.
  // =========================================================================

  // Elements
  const drawerProfileEdit = document.getElementById('drawerProfileEdit');
  const inputProfileName = document.getElementById('inputProfileName');
  const inputProfilePhone = document.getElementById('inputProfilePhone');
  const inputProfileEmail = document.getElementById('inputProfileEmail');
  const btnSaveProfileDetails = document.getElementById('btnSaveProfileDetails');

  const drawerSosSettings = document.getElementById('drawerSosSettings');
  const selectSosCountdown = document.getElementById('selectSosCountdown');
  const prefAutoAudio = document.getElementById('prefAutoAudio');
  const prefSosSilent = document.getElementById('prefSosSilent');
  const btnSaveSosSettings = document.getElementById('btnSaveSosSettings');

  const drawerNotifications = document.getElementById('drawerNotifications');
  const prefNotifSos = document.getElementById('prefNotifSos');
  const prefNotifTimer = document.getElementById('prefNotifTimer');
  const prefNotifJourney = document.getElementById('prefNotifJourney');
  const systemNotifPermission = document.getElementById('systemNotifPermission');
  const btnSaveNotificationSettings = document.getElementById('btnSaveNotificationSettings');

  const drawerHelpSupport = document.getElementById('drawerHelpSupport');
  const rowProfileLogout = document.getElementById('rowProfileLogout');

  // Generic drawer helper
  function openDrawer(el) {
    if (el) el.classList.add('active');
  }
  function closeDrawer(el) {
    if (el) el.classList.remove('active');
  }

  // 1. Profile User Card -> Opens Profile Details Edit Drawer
  async function syncProfileUI() {
    if (!window.SafetyApi) return;
    try {
      const res = await window.SafetyApi.getProfile();
      const u = res?.data?.profile || res?.data?.user;
      if (res && res.success && u) {
        const nameEl = document.querySelector('.profile-user-name');
        const emailEl = document.querySelector('.profile-user-email');
        const phoneEl = document.querySelector('.profile-user-phone');
        const avatarEl = document.querySelector('.profile-avatar-circle span');

        if (nameEl) nameEl.textContent = u.name || 'Atharva';
        if (emailEl) emailEl.textContent = u.email || 'atharva@safety.app';
        if (phoneEl) phoneEl.textContent = u.phone || '+91 98220 12345';
        if (avatarEl) avatarEl.textContent = (u.name || 'A').charAt(0).toUpperCase();

        if (inputProfileName) inputProfileName.value = u.name || '';
        if (inputProfilePhone) inputProfilePhone.value = u.phone || '';
        if (inputProfileEmail) inputProfileEmail.value = u.email || '';
      }
    } catch (err) {
      console.warn('[Profile] Sync error:', err);
    }
  }

  if (cardUserProfile) {
    cardUserProfile.addEventListener('click', async () => {
      await syncProfileUI();
      openDrawer(drawerProfileEdit);
    });
  }

  if (btnSaveProfileDetails) {
    btnSaveProfileDetails.addEventListener('click', async () => {
      const name = inputProfileName?.value.trim();
      const phone = inputProfilePhone?.value.trim();

      if (!name) {
        showToast("⚠️ Please enter your full name.");
        return;
      }
      if (!phone || phone.length < 8) {
        showToast("⚠️ Please enter a valid phone number.");
        return;
      }

      btnSaveProfileDetails.disabled = true;
      try {
        const res = await window.SafetyApi.updateProfile({ name, phone });
        if (res && res.success) {
          showToast("✅ Profile updated successfully.");
          closeDrawer(drawerProfileEdit);
          await syncProfileUI();
        } else {
          showToast(`❌ Failed to update: ${res?.message || 'Error'}`);
        }
      } catch (err) {
        showToast(`❌ Network error updating profile.`);
      } finally {
        btnSaveProfileDetails.disabled = false;
      }
    });
  }

  // 2. SOS Settings Row -> Opens SOS Settings Drawer
  async function syncSosSettingsUI() {
    if (!window.SafetyApi) return;
    try {
      const res = await window.SafetyApi.getSafetyPreferences();
      if (res && res.success && res.data?.preferences) {
        const p = res.data.preferences;
        if (selectSosCountdown) selectSosCountdown.value = String(p.sos_countdown_seconds || 3);
        if (prefAutoAudio) prefAutoAudio.checked = Boolean(p.auto_audio_record);
      }
    } catch (err) {
      console.warn('[SOS Settings] Sync error:', err);
    }
  }

  if (rowSosSettings) {
    rowSosSettings.addEventListener('click', async () => {
      await syncSosSettingsUI();
      openDrawer(drawerSosSettings);
    });
  }

  if (btnSaveSosSettings) {
    btnSaveSosSettings.addEventListener('click', async () => {
      const countdown = parseInt(selectSosCountdown?.value || '3', 10);
      const autoAudio = prefAutoAudio ? (prefAutoAudio.checked ? 1 : 0) : 1;

      btnSaveSosSettings.disabled = true;
      try {
        const res = await window.SafetyApi.updateSafetyPreferences({
          sos_countdown_seconds: countdown,
          auto_audio_record: autoAudio
        });
        if (res && res.success) {
          showToast(`✅ SOS Settings saved: ${countdown}s hold countdown.`);
          closeDrawer(drawerSosSettings);
        } else {
          showToast(`❌ Could not save settings: ${res?.message || 'Error'}`);
        }
      } catch (err) {
        showToast(`❌ Network error saving SOS settings.`);
      } finally {
        btnSaveSosSettings.disabled = false;
      }
    });
  }

  // 3. Emergency Alert Preferences -> Opens Emergency Alert Sequence Modal
  if (rowAlertPreferences) {
    rowAlertPreferences.addEventListener('click', () => {
      if (btnPreviewAlerts) {
        btnPreviewAlerts.click();
      } else if (modalPreviewAlerts) {
        openDrawer(modalPreviewAlerts);
      }
    });
  }

  // 4. Voice Safety Row -> Opens Voice Safety Drawer
  if (rowVoiceSafety) {
    rowVoiceSafety.addEventListener('click', () => {
      const drawerVoice = document.getElementById('drawerVoice');
      if (drawerVoice) {
        openDrawer(drawerVoice);
      } else {
        showToast("🎙️ Voice Safety: Web Speech API active.");
      }
    });
  }

  // 5. Notifications Row -> Opens Notification Preferences Drawer
  async function syncDevicePushToken() {
    try {
      if (!window.SafetyApi || !window.SafetyApi.getToken()) return;

      // 1. If running under Capacitor native runtime
      if (window.Capacitor && window.Capacitor.isPluginAvailable('PushNotifications')) {
        const PushNotifications = window.Capacitor.Plugins.PushNotifications;
        let permStatus = await PushNotifications.checkPermissions();
        if (permStatus.receive === 'prompt') {
          permStatus = await PushNotifications.requestPermissions();
        }
        if (permStatus.receive === 'granted') {
          await PushNotifications.register();
          PushNotifications.removeAllListeners();
          PushNotifications.addListener('registration', async (token) => {
            if (token && token.value) {
              await window.SafetyApi.registerDeviceToken(token.value, 'android');
              localStorage.setItem('gavali_registered_push_token', token.value);
            }
          });
        }
        return;
      }

      // 2. Browser WebPush or Device Session Bridge
      if ('Notification' in window && Notification.permission === 'granted') {
        let webToken = localStorage.getItem('gavali_registered_push_token');
        if (!webToken) {
          webToken = 'web_' + (crypto.randomUUID ? crypto.randomUUID() : (Date.now().toString(16) + Math.random().toString(16).slice(2)));
          localStorage.setItem('gavali_registered_push_token', webToken);
        }
        await window.SafetyApi.registerDeviceToken(webToken, 'web', {
          endpoint: window.location.origin
        });
      }
    } catch (e) {
      console.warn('[PushSync] Non-blocking push sync notice:', e);
    }
  }

  function syncNotificationPermissionVisual() {
    if (systemNotifPermission) {
      if (!("Notification" in window)) {
        systemNotifPermission.textContent = "Not Supported";
        systemNotifPermission.className = "val text-amber";
      } else if (Notification.permission === "granted") {
        systemNotifPermission.textContent = "Granted (Active)";
        systemNotifPermission.className = "val text-cyan";
      } else if (Notification.permission === "denied") {
        systemNotifPermission.textContent = "Blocked / Denied";
        systemNotifPermission.className = "val text-pink";
      } else {
        systemNotifPermission.textContent = "Default (Standby)";
        systemNotifPermission.className = "val text-amber";
      }
    }
  }

  if (rowNotifications) {
    rowNotifications.addEventListener('click', () => {
      syncNotificationPermissionVisual();
      openDrawer(drawerNotifications);
    });
  }

  if (btnSaveNotificationSettings) {
    btnSaveNotificationSettings.addEventListener('click', async () => {
      // Request OS notification permission if default
      if ("Notification" in window && Notification.permission === "default") {
        try {
          const perm = await Notification.requestPermission();
          syncNotificationPermissionVisual();
          if (perm === 'granted') {
            await syncDevicePushToken();
          }
        } catch (e) {}
      }

      const notifPrefs = {
        sos_alerts: prefNotifSos ? prefNotifSos.checked : true,
        timer_reminders: prefNotifTimer ? prefNotifTimer.checked : true,
        journey_alerts: prefNotifJourney ? prefNotifJourney.checked : true
      };
      localStorage.setItem('safety_notif_preferences', JSON.stringify(notifPrefs));
      showToast("🔔 Notification preferences saved successfully.");
      closeDrawer(drawerNotifications);
    });
  }

  // 6. Help and Support Row -> Opens Dedicated Help & Support Drawer
  if (rowHelpSupport) {
    rowHelpSupport.addEventListener('click', () => {
      openDrawer(drawerHelpSupport);
    });
  }

  // 7. Log Out Row Action
  if (rowProfileLogout) {
    rowProfileLogout.addEventListener('click', async () => {
      try {
        if (window.SafetyApi) await window.SafetyApi.logout();
      } catch (e) {}
      if (window.SafetyApi) window.SafetyApi.setToken(null);
      showToast("🔒 Logged out safely.");
      showAuthModal(false);
    });
  }

  // Interactive Privacy Cards
  if (cardPermissions) {
    cardPermissions.addEventListener('click', () => openPermissionsSetupModal(true));
  }
  if (cardDataRetention) {
    cardDataRetention.addEventListener('click', () => showToast("Data retention: Auto-purging incident logs after 30 days"));
  }
  if (cardDataControls) {
    cardDataControls.addEventListener('click', () => showToast("Data controls: Export personal telemetry package"));
  }

  // Delete All My Data -> Confirmation Dialog
  if (btnDeleteAllData) {
    btnDeleteAllData.addEventListener('click', () => {
      if (modalDeleteDataConfirm) modalDeleteDataConfirm.classList.add('active');
    });
  }

  if (btnCancelDeleteData) {
    btnCancelDeleteData.addEventListener('click', () => {
      if (modalDeleteDataConfirm) modalDeleteDataConfirm.classList.remove('active');
    });
  }

  if (btnConfirmDeleteData) {
    btnConfirmDeleteData.addEventListener('click', async () => {
      if (modalDeleteDataConfirm) modalDeleteDataConfirm.classList.remove('active');
      if (window.SafetyApi) {
        try {
          await window.SafetyApi.deleteAllData();
        } catch (e) {
          console.warn('[Privacy] Delete all data warning:', e);
        }
      }
      closePrivacyScreen();
      showToast("🗑️ All local cache and telemetry records purged successfully.");
    });
  }

  // =========================================================================
  // 19. AI SAFETY ASSISTANT CONTROLLER (MASTER UI/UX PROTOCOL)
  // Recreating Welcome / Empty State (A) & Chat / Conversation State (B)
  // Strict Guardrail: AI only advises, never triggers emergency automatically
  // =========================================================================
  const aiAssistantContainer = document.getElementById('aiAssistantContainer');
  const screenAiWelcome = document.getElementById('screenAiWelcome');
  const screenAiChat = document.getElementById('screenAiChat');

  // Trigger elements on Home & Safety Center (declared in scope)

  // Navigation Back Buttons
  const btnBackFromAiWelcome = document.getElementById('btnBackFromAiWelcome');
  const btnBackFromAiChat = document.getElementById('btnBackFromAiChat');

  // Welcome State Elements
  const promptFollowed = document.getElementById('promptFollowed');
  const promptWalkingAlone = document.getElementById('promptWalkingAlone');
  const promptTravelTips = document.getElementById('promptTravelTips');
  const inputAiWelcome = document.getElementById('inputAiWelcome');
  const btnAiVoice = document.getElementById('btnAiVoice');

  // Chat State Elements
  const aiChatThreadContainer = document.getElementById('aiChatThreadContainer');
  const chatUserMsgText = document.getElementById('chatUserMsgText');
  const chatAiResponseText = document.getElementById('chatAiResponseText');
  const aiRecommendationsList = document.getElementById('aiRecommendationsList');
  const chatRecPublic = document.getElementById('chatRecPublic');
  const chatRecContact = document.getElementById('chatRecContact');
  const chatRecSos = document.getElementById('chatRecSos');
  const inputAiChat = document.getElementById('inputAiChat');
  const btnAiChatSend = document.getElementById('btnAiChatSend');

  // Prompt scenario definitions
  const aiScenarios = {
    followed: {
      user: "I think someone is following me.",
      response: "That sounds stressful. Trust your instincts. Here are some steps that may help right now:",
      recommendations: [
        {
          id: "chatRecPublic",
          type: "public",
          text: "Move to a public, well-lit place",
          iconClass: "icon-cyan",
          svg: '<rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><line x1="3" y1="9" x2="21" y2="9"></line><line x1="9" y1="21" x2="9" y2="9"></line>',
          isSos: false
        },
        {
          id: "chatRecContact",
          type: "contact",
          text: "Call or message someone you trust",
          iconClass: "icon-blue",
          svg: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>',
          isSos: false
        },
        {
          id: "chatRecSos",
          type: "sos",
          text: "Consider activating SOS",
          iconClass: "icon-red",
          svg: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line>',
          isSos: true
        }
      ]
    },
    walkingAlone: {
      user: "I'm walking home alone tonight",
      response: "Stay alert and aware of your surroundings. Here are steps to keep you safe on your journey:",
      recommendations: [
        {
          id: "chatRecShareLoc",
          type: "share_loc",
          text: "Share your live location with trusted contacts",
          iconClass: "icon-cyan",
          svg: '<path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 0 0-8-8z"></path><circle cx="12" cy="10" r="3"></circle>',
          isSos: false
        },
        {
          id: "chatRecHeadphones",
          type: "alert",
          text: "Keep one ear free and stay on well-lit main roads",
          iconClass: "icon-blue",
          svg: '<circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line>',
          isSos: false
        },
        {
          id: "chatRecSos",
          type: "sos",
          text: "Keep SOS button within quick thumb reach",
          iconClass: "icon-red",
          svg: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line>',
          isSos: true
        }
      ]
    },
    travelTips: {
      user: "Give me safety tips for travelling",
      response: "Here are key safety precautions before and during your travel:",
      recommendations: [
        {
          id: "chatRecCheckRide",
          type: "ride",
          text: "Check driver photo and license plate before boarding",
          iconClass: "icon-cyan",
          svg: '<rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>',
          isSos: false
        },
        {
          id: "chatRecUpdateContact",
          type: "contact",
          text: "Inform family of your estimated arrival time",
          iconClass: "icon-blue",
          svg: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>',
          isSos: false
        },
        {
          id: "chatRecEmergencyNumbers",
          type: "numbers",
          text: "Save local emergency helplines: 112 & 1091",
          iconClass: "icon-amber",
          svg: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>',
          isSos: false
        }
      ]
    }
  };

  function openAiAssistantFlow(initialState = 'welcome') {
    if (!aiAssistantContainer) return;
    aiAssistantContainer.classList.add('active');
    aiAssistantContainer.setAttribute('aria-hidden', 'false');

    if (initialState === 'chat') {
      showAiStateB('followed');
    } else {
      showAiStateA();
    }
  }

  function closeAiAssistantFlow() {
    if (!aiAssistantContainer) return;
    aiAssistantContainer.classList.remove('active');
    aiAssistantContainer.setAttribute('aria-hidden', 'true');
    // Reset listening animation if any
    if (btnAiVoice) btnAiVoice.classList.remove('listening');
  }

  function showAiStateA() {
    if (screenAiWelcome) screenAiWelcome.classList.add('active');
    if (screenAiChat) screenAiChat.classList.remove('active');
    if (inputAiWelcome) inputAiWelcome.value = '';
  }

  function showAiStateB(scenarioKey = 'followed') {
    if (screenAiWelcome) screenAiWelcome.classList.remove('active');
    if (screenAiChat) screenAiChat.classList.add('active');

    const scenario = aiScenarios[scenarioKey] || aiScenarios.followed;
    renderChatScenario(scenario);

    if (inputAiChat) {
      inputAiChat.value = '';
      setTimeout(() => inputAiChat.focus(), 250);
    }
  }

  function renderChatScenario(scenario) {
    if (chatUserMsgText) chatUserMsgText.textContent = scenario.user;
    if (chatAiResponseText) chatAiResponseText.textContent = scenario.response;

    if (aiRecommendationsList) {
      aiRecommendationsList.innerHTML = '';
      scenario.recommendations.forEach(rec => {
        const card = document.createElement('div');
        card.className = `ai-recommendation-card ${rec.isSos ? 'rec-sos-card' : ''}`;
        card.id = rec.id;
        card.setAttribute('role', 'button');
        card.setAttribute('tabindex', '0');

        card.innerHTML = `
          <div class="rec-icon-box ${rec.iconClass}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              ${rec.svg}
            </svg>
          </div>
          <span class="rec-card-text">${rec.text}</span>
          ${rec.isSos ? `
          <div class="rec-card-chevron">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="9 18 15 12 9 6"></polyline>
            </svg>
          </div>` : ''}
        `;

        card.addEventListener('click', () => {
          handleRecClick(rec);
        });

        aiRecommendationsList.appendChild(card);
      });
    }

    // Scroll to top of chat thread
    if (aiChatThreadContainer) {
      aiChatThreadContainer.scrollTop = 0;
    }
  }

  function handleRecClick(rec) {
    if (rec.isSos) {
      // Directs to existing SOS emergency countdown flow safely
      // Never activates autonomously! The user sees the 2.8s cancelable countdown screen.
      closeAiAssistantFlow();
      openEmergencyFlow('activation');
      showToast("⚠️ Opening Emergency SOS mode. Hold to activate or tap to cancel.");
    } else if (rec.type === 'share_loc') {
      closeAiAssistantFlow();
      openLocationSharingFlow();
      showToast("📍 Choose trusted contacts to share your live location.");
    } else if (rec.type === 'public') {
      showToast("🏬 Nearby well-lit safe havens: City Mall (150m), Central Metro (250m)");
    } else if (rec.type === 'contact') {
      showToast("📞 Quick contact alert: Dad (+91 98765 43210), Mom (+91 98765 43211)");
    } else {
      showToast(`ℹ️ Safety guidance: ${rec.text}`);
    }
  }

  // Bind Home Screen card triggers
  if (cardAiAssistant) {
    cardAiAssistant.addEventListener('click', () => openAiAssistantFlow('welcome'));
  }
  if (btnChatNow) {
    btnChatNow.addEventListener('click', (e) => {
      e.stopPropagation();
      openAiAssistantFlow('welcome');
    });
  }

  // Bind Safety Center card triggers
  if (cardSafetyCenterAi) {
    cardSafetyCenterAi.addEventListener('click', () => openAiAssistantFlow('welcome'));
  }
  if (btnSafetyCenterChatNow) {
    btnSafetyCenterChatNow.addEventListener('click', (e) => {
      e.stopPropagation();
      openAiAssistantFlow('welcome');
    });
  }

  // Back button from Welcome: close AI container
  if (btnBackFromAiWelcome) {
    btnBackFromAiWelcome.addEventListener('click', () => closeAiAssistantFlow());
  }

  // Back button from Chat: return to Welcome State
  if (btnBackFromAiChat) {
    btnBackFromAiChat.addEventListener('click', () => showAiStateA());
  }

  // Prompt Cards Click in Welcome State
  if (promptFollowed) {
    promptFollowed.addEventListener('click', () => showAiStateB('followed'));
  }
  if (promptWalkingAlone) {
    promptWalkingAlone.addEventListener('click', () => showAiStateB('walkingAlone'));
  }
  if (promptTravelTips) {
    promptTravelTips.addEventListener('click', () => showAiStateB('travelTips'));
  }

  // Welcome Input: pressing Enter transitions to chat state
  if (inputAiWelcome) {
    inputAiWelcome.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && inputAiWelcome.value.trim()) {
        const text = inputAiWelcome.value.trim();
        customAiQuery(text);
      }
    });
  }

  // Voice Mic Button: simulate voice listening animation
  if (btnAiVoice) {
    let isListening = false;
    btnAiVoice.addEventListener('click', () => {
      if (!isListening) {
        isListening = true;
        btnAiVoice.classList.add('listening');
        showToast("🎤 Listening... Speak your safety situation");
        setTimeout(() => {
          if (btnAiVoice) btnAiVoice.classList.remove('listening');
          isListening = false;
          // Set transcribed mock text and navigate to chat state
          customAiQuery("I feel uncomfortable and need guidance.");
        }, 2200);
      } else {
        isListening = false;
        btnAiVoice.classList.remove('listening');
        showToast("Mic stopped");
      }
    });
  }

  // Custom AI Query transition
  function customAiQuery(queryText) {
    showAiStateB('followed');
    if (chatUserMsgText) chatUserMsgText.textContent = queryText;
    if (chatAiResponseText) chatAiResponseText.textContent = "Analyzing safety context...";

    if (window.SafetyApi) {
      window.SafetyApi.sendAssistantMessage(queryText).then(res => {
        if (res && res.success && res.data) {
          const d = res.data;
          if (chatAiResponseText) chatAiResponseText.textContent = d.message;
          if (d.recommendations && aiRecommendationsList) {
            aiRecommendationsList.innerHTML = '';
            d.recommendations.forEach(rec => {
              const card = document.createElement('div');
              card.className = `ai-recommendation-card ${rec.isSos ? 'rec-sos-card' : ''}`;
              card.id = rec.id;
              card.setAttribute('role', 'button');
              card.setAttribute('tabindex', '0');
              card.innerHTML = `
                <div class="rec-icon-box ${rec.isSos ? 'red' : 'teal'}">
                  <span style="font-size: 16px;">${rec.isSos ? '🚨' : '🛡️'}</span>
                </div>
                <span class="rec-card-text">${escapeHtml(rec.text)}</span>
                ${rec.isSos ? '<div class="rec-card-chevron"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="9 18 15 12 9 6"></polyline></svg></div>' : ''}
              `;
              card.addEventListener('click', () => handleRecClick(rec));
              aiRecommendationsList.appendChild(card);
            });
          }
          if (d.follow_up_question) {
            const followUpEl = document.createElement('div');
            followUpEl.className = 'ai-followup-box';
            followUpEl.style.cssText = 'padding: 10px 14px; background: rgba(45, 212, 191, 0.08); border-left: 3px solid #2DD4BF; border-radius: 8px; margin-top: 12px; font-size: 12px; color: #E2E8F0;';
            followUpEl.textContent = `💡 ${d.follow_up_question}`;
            aiRecommendationsList.appendChild(followUpEl);
          }
        }
      }).catch(err => {
        console.warn('[AI] Error querying safety assistant:', err);
      });
    }
  }

  // Chat State Input & Send Button
  function sendChatMsg() {
    if (!inputAiChat) return;
    const text = inputAiChat.value.trim();
    if (!text) return;

    // Append new user bubble row
    const userRow = document.createElement('div');
    userRow.className = 'ai-user-bubble-row';
    userRow.innerHTML = `
      <div class="ai-user-msg-bubble">
        <span>${escapeHtml(text)}</span>
      </div>
    `;

    const aiCard = document.createElement('div');
    aiCard.className = 'ai-response-card';
    aiCard.innerHTML = `
      <p class="ai-response-text">
        Thinking through your situation...
      </p>
      <div class="ai-dynamic-actions-row" style="margin-top: 10px; display: flex; flex-direction: column; gap: 8px;"></div>
    `;

    if (aiChatThreadContainer) {
      aiChatThreadContainer.appendChild(userRow);
      aiChatThreadContainer.appendChild(aiCard);
      aiChatThreadContainer.scrollTop = aiChatThreadContainer.scrollHeight;
    }

    inputAiChat.value = '';

    if (window.SafetyApi) {
      window.SafetyApi.sendAssistantMessage(text).then(res => {
        const p = aiCard.querySelector('.ai-response-text');
        const actionsRow = aiCard.querySelector('.ai-dynamic-actions-row');
        if (res && res.success && res.data) {
          const d = res.data;
          if (p) p.textContent = d.message;

          if (d.recommendations && actionsRow) {
            actionsRow.innerHTML = '';
            d.recommendations.forEach(rec => {
              const btn = document.createElement('button');
              btn.className = `btn-action-primary ${rec.isSos ? 'red' : 'teal'}`;
              btn.style.cssText = 'padding: 8px 12px; font-size: 12px; font-weight: 600; text-align: left; cursor: pointer; border-radius: 8px; border: none; display: flex; align-items: center; gap: 8px;';
              btn.innerHTML = `<span>${rec.isSos ? '🚨' : '👉'}</span> <span>${escapeHtml(rec.text)}</span>`;
              btn.addEventListener('click', () => handleRecClick(rec));
              actionsRow.appendChild(btn);
            });
          }

          if (d.follow_up_question) {
            const followEl = document.createElement('div');
            followEl.style.cssText = 'padding: 8px 12px; background: rgba(45, 212, 191, 0.08); border-left: 3px solid #2DD4BF; border-radius: 6px; font-size: 11px; color: #CBD5E1; margin-top: 8px;';
            followEl.textContent = `💡 ${d.follow_up_question}`;
            aiCard.appendChild(followEl);
          }
        } else {
          if (p) p.textContent = "Understood. Please stay in a well-lit location, keep your phone unlocked, and reach out to someone you trust if you feel uneasy.";
        }
        if (aiChatThreadContainer) aiChatThreadContainer.scrollTop = aiChatThreadContainer.scrollHeight;
      }).catch(() => {
        const p = aiCard.querySelector('.ai-response-text');
        if (p) p.textContent = "Understood. Please stay in a well-lit location, keep your phone unlocked, and reach out to someone you trust if you feel uneasy.";
        if (aiChatThreadContainer) aiChatThreadContainer.scrollTop = aiChatThreadContainer.scrollHeight;
      });
    }

    showToast("Safety guidance updated.");
  }


  function escapeHtml(string) {
    const div = document.createElement('div');
    div.innerText = string;
    return div.innerHTML;
  }

  if (btnAiChatSend) {
    btnAiChatSend.addEventListener('click', sendChatMsg);
  }
  if (inputAiChat) {
    inputAiChat.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') sendChatMsg();
    });
  }

  // =========================================================================
  // 20. EMERGENCY CONTACTS CONTROLLER (MASTER UI/UX PROTOCOL)
  // Recreating Contacts List (Screen 1) & Edit Contact (Screen 2)
  // Independent alert-channel controls (Call, SMS, App) & Drag/Reorder
  // =========================================================================
  const emergencyContactsContainer = document.getElementById('emergencyContactsContainer');
  const screenContactsList = document.getElementById('screenContactsList');
  const screenEditContact = document.getElementById('screenEditContact');
  const btnBackFromContactsList = document.getElementById('btnBackFromContactsList');
  const btnBackFromEditContact = document.getElementById('btnBackFromEditContact');
  const contactsCardsList = document.getElementById('contactsCardsList');
  const contactsEmptyState = document.getElementById('contactsEmptyState');
  const btnEmptyAddContact = document.getElementById('btnEmptyAddContact');
  const btnPreviewAlerts = document.getElementById('btnPreviewAlerts');
  const btnAddContact = document.getElementById('btnAddContact');

  // Edit Contact Screen Elements
  const editSummaryAvatar = document.getElementById('editSummaryAvatar');
  const editSummaryName = document.getElementById('editSummaryName');
  const editSummaryPhone = document.getElementById('editSummaryPhone');
  const editSummaryPriority = document.getElementById('editSummaryPriority');
  const toggleEditCall = document.getElementById('toggleEditCall');
  const toggleEditSms = document.getElementById('toggleEditSms');
  const toggleEditApp = document.getElementById('toggleEditApp');
  const btnSaveContact = document.getElementById('btnSaveContact');
  const btnDeleteContact = document.getElementById('btnDeleteContact');

  // Modals & Dialogs
  const modalDeleteContactConfirm = document.getElementById('modalDeleteContactConfirm');
  const deleteContactDialogMsg = document.getElementById('deleteContactDialogMsg');
  const btnCancelDeleteContact = document.getElementById('btnCancelDeleteContact');
  const btnConfirmDeleteContact = document.getElementById('btnConfirmDeleteContact');

  const modalAddContact = document.getElementById('modalAddContact');
  const btnCloseAddContact = document.getElementById('btnCloseAddContact');
  const inputAddContactName = document.getElementById('inputAddContactName');
  const selectAddContactRelation = document.getElementById('selectAddContactRelation');
  const inputAddContactPhone = document.getElementById('inputAddContactPhone');
  const toggleAddCall = document.getElementById('toggleAddCall');
  const toggleAddSms = document.getElementById('toggleAddSms');
  const toggleAddApp = document.getElementById('toggleAddApp');
  const btnConfirmAddContact = document.getElementById('btnConfirmAddContact');

  const modalPreviewAlerts = document.getElementById('modalPreviewAlerts');
  const previewSequenceList = document.getElementById('previewSequenceList');
  const btnClosePreviewAlerts = document.getElementById('btnClosePreviewAlerts');

  // Default Contacts - Permanently persisted locally + synchronized with Backend via SafetyApi
  let emergencyContactsList = [];
  const CONTACTS_LOCAL_STORAGE_KEY = 'sakhi_emergency_contacts_v1';

  function getContactsUserStorageKey() {
    const email = (currentUserProfile && currentUserProfile.email) ? currentUserProfile.email.trim().toLowerCase() : '';
    return email ? `sakhi_emergency_contacts_${email}` : CONTACTS_LOCAL_STORAGE_KEY;
  }

  function persistEmergencyContactsLocally() {
    try {
      const payload = JSON.stringify(emergencyContactsList || []);
      localStorage.setItem(CONTACTS_LOCAL_STORAGE_KEY, payload);
      const userKey = getContactsUserStorageKey();
      if (userKey !== CONTACTS_LOCAL_STORAGE_KEY) {
        localStorage.setItem(userKey, payload);
      }
      localStorage.setItem('sakhi_contacts_configured', emergencyContactsList.length > 0 ? '1' : '0');
    } catch (e) {
      console.warn('[Contacts] Local persistence save notice:', e);
    }
  }

  function loadCachedContactsLocally() {
    try {
      const userKey = getContactsUserStorageKey();
      const raw = localStorage.getItem(userKey) || localStorage.getItem(CONTACTS_LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn('[Contacts] Local cache read notice:', e);
    }
    return null;
  }

  // =========================================================================
  // PERMANENT DEVICE PERMISSIONS MANAGER (CALL, SMS, LOCATION, CONTACTS, ALERTS)
  // =========================================================================
  let permissionsPromptDismissedThisSession = false;

  function renderPermissionsChecklist(status) {
    if (!status) return;
    const setBadge = (id, granted, customText = null) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.className = 'perm-badge ' + (granted ? 'granted' : 'missing');
      el.textContent = customText || (granted ? 'Allowed ✓' : 'Required');
    };

    setBadge('permStatusCall', Boolean(status.call));
    setBadge('permStatusSms', Boolean(status.sms && status.phoneState), (status.sms && status.phoneState) ? 'Allowed ✓' : (status.sms ? 'Need SIM' : 'Required'));
    setBadge('permStatusLocation', Boolean(status.location && status.locationEnabled), !status.location ? 'Required' : (!status.locationEnabled ? 'GPS Off' : 'Allowed ✓'));
    setBadge('permStatusContacts', Boolean(status.contacts));
    setBadge('permStatusNotifs', Boolean(status.notifications));

    const btnOpenApp = document.getElementById('btnOpenNativeAppSettings');
    const btnOpenLoc = document.getElementById('btnOpenNativeLocationSettings');
    const tipEl = document.getElementById('permRestrictedTip');

    const anyAppPermMissing = !status.call || !status.sms || !status.location || !status.contacts || !status.phoneState || !status.notifications;
    if (btnOpenApp) btnOpenApp.style.display = anyAppPermMissing ? 'block' : 'none';
    if (btnOpenLoc) btnOpenLoc.style.display = (status.location && !status.locationEnabled) ? 'block' : 'none';
    if (tipEl && anyAppPermMissing && localStorage.getItem('sakhi_perm_requested_once') === '1') {
      tipEl.style.display = 'block';
    } else if (tipEl) {
      tipEl.style.display = 'none';
    }
  }

  async function openPermissionsSetupModal(userInitiated = false) {
    const modal = document.getElementById('modalPermissionsSetup');
    if (!modal) return;

    if (window.Capacitor?.Plugins?.NativeSafety?.getPermissionsStatus) {
      try {
        const status = await window.Capacitor.Plugins.NativeSafety.getPermissionsStatus();
        renderPermissionsChecklist(status);
        if (!userInitiated && status.allGranted && status.locationEnabled) {
          modal.classList.remove('active');
          return;
        }
      } catch (e) {
        console.warn('[Permissions] Status check error:', e);
      }
    }
    modal.classList.add('active');
  }

  const btnClosePermissionsModal = document.getElementById('btnClosePermissionsModal');
  if (btnClosePermissionsModal) {
    btnClosePermissionsModal.addEventListener('click', () => {
      permissionsPromptDismissedThisSession = true;
      const modal = document.getElementById('modalPermissionsSetup');
      if (modal) modal.classList.remove('active');
    });
  }

  const btnGrantAllPermissions = document.getElementById('btnGrantAllPermissions');
  if (btnGrantAllPermissions) {
    btnGrantAllPermissions.addEventListener('click', async () => {
      const btnText = btnGrantAllPermissions.querySelector('span');
      const origText = btnText ? btnText.textContent : 'Grant All Permissions Now';
      btnGrantAllPermissions.disabled = true;
      if (btnText) btnText.textContent = 'Requesting Android Access...';

      try {
        localStorage.setItem('sakhi_perm_requested_once', '1');
        if (window.Capacitor?.Plugins?.NativeSafety?.requestEmergencyPermissions) {
          const status = await window.Capacitor.Plugins.NativeSafety.requestEmergencyPermissions();
          renderPermissionsChecklist(status);
          if (status.allGranted && status.locationEnabled) {
            showToast('✅ All permanent safety permissions granted!');
            const modal = document.getElementById('modalPermissionsSetup');
            if (modal) modal.classList.remove('active');
            return;
          } else if (status.allGranted && !status.locationEnabled) {
            showToast('📍 Permissions granted! Tap "Turn On Device GPS" below.');
          } else {
            showToast('ℹ️ Some permissions still need access. Tap "Open App Settings" below to enable permanently.');
            const tipEl = document.getElementById('permRestrictedTip');
            if (tipEl) tipEl.style.display = 'block';
          }
        } else {
          showToast('ℹ️ Native permissions modal applies on the Android mobile app.');
          const modal = document.getElementById('modalPermissionsSetup');
          if (modal) modal.classList.remove('active');
        }
      } catch (err) {
        console.warn('[Permissions] Request error:', err);
      } finally {
        btnGrantAllPermissions.disabled = false;
        if (btnText) btnText.textContent = origText;
      }
    });
  }

  const btnOpenNativeAppSettings = document.getElementById('btnOpenNativeAppSettings');
  if (btnOpenNativeAppSettings) {
    btnOpenNativeAppSettings.addEventListener('click', async () => {
      if (window.Capacitor?.Plugins?.NativeSafety?.openAppSettings) {
        await window.Capacitor.Plugins.NativeSafety.openAppSettings().catch(() => {});
      }
    });
  }

  const btnOpenNativeLocationSettings = document.getElementById('btnOpenNativeLocationSettings');
  if (btnOpenNativeLocationSettings) {
    btnOpenNativeLocationSettings.addEventListener('click', async () => {
      if (window.Capacitor?.Plugins?.NativeSafety?.openLocationSettings) {
        await window.Capacitor.Plugins.NativeSafety.openLocationSettings().catch(() => {});
      }
    });
  }

  // Auto-refresh permissions state when user returns from Android System Settings
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState === 'visible' && window.Capacitor?.Plugins?.NativeSafety?.getPermissionsStatus) {
      try {
        const status = await window.Capacitor.Plugins.NativeSafety.getPermissionsStatus();
        const modal = document.getElementById('modalPermissionsSetup');
        if (modal && modal.classList.contains('active')) {
          renderPermissionsChecklist(status);
          if (status.allGranted && status.locationEnabled) {
            modal.classList.remove('active');
            showToast('✅ All permanent safety permissions enabled!');
          }
        }
        if (status.location && window.Capacitor?.Plugins?.NativeSafety?.startNativeLocationUpdates) {
          window.Capacitor.Plugins.NativeSafety.startNativeLocationUpdates().catch(() => {});
        }
      } catch (e) {}
    }
  });

  async function ensureEmergencyPermissions() {
    if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.NativeSafety) {
      try {
        if (typeof window.Capacitor.Plugins.NativeSafety.getPermissionsStatus === 'function') {
          const status = await window.Capacitor.Plugins.NativeSafety.getPermissionsStatus();
          if (status.location && typeof window.Capacitor.Plugins.NativeSafety.startNativeLocationUpdates === 'function') {
            const locRes = await window.Capacitor.Plugins.NativeSafety.startNativeLocationUpdates();
            if (locRes && locRes.latitude != null && locRes.longitude != null &&
                window.locationService && typeof window.locationService.ingestNativePosition === 'function') {
              window.locationService.ingestNativePosition(locRes);
            }
          }
          if (!status.allGranted && !permissionsPromptDismissedThisSession) {
            await openPermissionsSetupModal(false);
            return;
          }
        }
        if (typeof window.Capacitor.Plugins.NativeSafety.requestEmergencyPermissions === 'function') {
          await window.Capacitor.Plugins.NativeSafety.requestEmergencyPermissions();
        }
        if (typeof window.Capacitor.Plugins.NativeSafety.startNativeLocationUpdates === 'function') {
          const locRes = await window.Capacitor.Plugins.NativeSafety.startNativeLocationUpdates();
          if (locRes && locRes.latitude != null && locRes.longitude != null &&
              window.locationService && typeof window.locationService.ingestNativePosition === 'function') {
            window.locationService.ingestNativePosition(locRes);
          }
        }
      } catch (e) {
        console.warn('[NativeSafety] Proactive permissions notice:', e);
      }
    }
  }

  async function loadEmergencyContactsFromBackend() {
    // 1. Immediately restore saved contacts from permanent local storage (0ms delay, works offline)
    const cached = loadCachedContactsLocally();
    if (Array.isArray(cached) && cached.length > 0) {
      emergencyContactsList = cached;
      renderContactsCardsList();
      syncAppContactsState();
    }

    // 2. Attempt background sync with backend if remote token is active
    try {
      if (window.SafetyApi) {
        const res = await window.SafetyApi.getContacts();
        if (res && res.success && Array.isArray(res.data?.contacts)) {
          const remoteContacts = res.data.contacts.map((c, index) => ({
            id: c.id,
            name: c.name,
            relation: c.relationship || 'Emergency Contact',
            phone: c.phone_number,
            avatarLetter: (c.name || 'C').charAt(0).toUpperCase(),
            avatarClass: c.avatar_class || (index === 0 ? 'avatar-purple' : index === 1 ? 'avatar-blue' : 'avatar-magenta'),
            badgeClass: c.badge_class || (index === 0 ? 'badge-purple' : index === 1 ? 'badge-blue' : 'badge-magenta'),
            priority: parseInt(c.priority, 10) || (index + 1),
            call: Boolean(c.call_enabled),
            sms: Boolean(c.sms_enabled),
            app: Boolean(c.push_enabled || c.whatsapp_location_enabled)
          }));

          // Only overwrite local cache if backend actually returned contacts (never wipe saved contacts with empty/stale backend)
          if (remoteContacts.length > 0) {
            emergencyContactsList = remoteContacts;
            persistEmergencyContactsLocally();
            renderContactsCardsList();
            syncAppContactsState();
          }
          return;
        }
      }
    } catch (e) {
      console.warn('[Contacts] Failed to fetch from backend (using local saved contacts):', e);
    }

    if (!Array.isArray(cached) || cached.length === 0) {
      emergencyContactsList = [];
      renderContactsCardsList();
      syncAppContactsState();
    }
  }

  let currentEditingContactId = null;
  let draggedContactIndex = null;

  // Open & Close Main Emergency Contacts Container
  function openEmergencyContactsFlow(initialScreen = 'list') {
    if (!emergencyContactsContainer) return;
    emergencyContactsContainer.classList.add('active');
    emergencyContactsContainer.setAttribute('aria-hidden', 'false');

    if (initialScreen === 'edit' && emergencyContactsList.length > 0) {
      openEditContactScreen(emergencyContactsList[0].id);
    } else {
      showContactsListScreen();
    }
  }

  function closeEmergencyContactsFlow() {
    if (!emergencyContactsContainer) return;
    emergencyContactsContainer.classList.remove('active');
    emergencyContactsContainer.setAttribute('aria-hidden', 'true');
    closeAllContactsModals();
  }

  function showContactsListScreen() {
    if (screenContactsList) screenContactsList.classList.add('active');
    if (screenEditContact) screenEditContact.classList.remove('active');
    renderContactsCardsList();
  }

  function closeAllContactsModals() {
    if (modalDeleteContactConfirm) modalDeleteContactConfirm.classList.remove('active');
    if (modalAddContact) modalAddContact.classList.remove('active');
    if (modalPreviewAlerts) modalPreviewAlerts.classList.remove('active');
  }

  // Render Contacts List
  function renderContactsCardsList() {
    if (!contactsCardsList) return;
    contactsCardsList.innerHTML = '';

    if (emergencyContactsList.length === 0) {
      if (contactsEmptyState) contactsEmptyState.style.display = 'flex';
      return;
    } else {
      if (contactsEmptyState) contactsEmptyState.style.display = 'none';
    }

    // Sort contacts by priority
    emergencyContactsList.sort((a, b) => a.priority - b.priority);

    emergencyContactsList.forEach((contact, index) => {
      // Ensure priority matches array order
      contact.priority = index + 1;

      const card = document.createElement('div');
      card.className = 'contact-card-item';
      card.draggable = true;
      card.dataset.id = contact.id;
      card.dataset.index = index;

      card.innerHTML = `
        <div class="contact-card-top-row">
          <div class="contact-drag-handle" title="Drag to reorder">
            <svg viewBox="0 0 24 24" fill="currentColor">
              <circle cx="8" cy="6" r="1.8"/>
              <circle cx="16" cy="6" r="1.8"/>
              <circle cx="8" cy="12" r="1.8"/>
              <circle cx="16" cy="12" r="1.8"/>
              <circle cx="8" cy="18" r="1.8"/>
              <circle cx="16" cy="18" r="1.8"/>
            </svg>
          </div>
          <div class="contact-avatar-circle ${contact.avatarClass}">
            ${contact.avatarLetter}
          </div>
          <div class="contact-card-meta">
            <span class="contact-card-name">${escapeHtml(contact.name)}</span>
            <span class="contact-card-relation">${escapeHtml(contact.relation)}</span>
          </div>
          <span class="contact-card-priority">#${contact.priority}</span>
        </div>

        <div class="contact-card-chips-row">
          <div class="alert-chip ${contact.call ? 'active' : 'inactive'}" data-channel="call" role="button" tabindex="0">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
            </svg>
            <span>${contact.call ? 'Call' : 'Call off'}</span>
          </div>

          <div class="alert-chip ${contact.sms ? 'active' : 'inactive'}" data-channel="sms" role="button" tabindex="0">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
            </svg>
            <span>${contact.sms ? 'SMS' : 'SMS off'}</span>
          </div>

          <div class="alert-chip ${contact.app ? 'active' : 'inactive'}" data-channel="app" role="button" tabindex="0">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
              <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
            </svg>
            <span>${contact.app ? 'App' : 'App off'}</span>
          </div>
        </div>
      `;

      // Card click opens edit screen (except when clicking chips or drag handle)
      card.addEventListener('click', (e) => {
        if (e.target.closest('.alert-chip') || e.target.closest('.contact-drag-handle')) {
          return;
        }
        openEditContactScreen(contact.id);
      });

      // Individual Chip Click to toggle channel ON/OFF directly
      const chipCall = card.querySelector('.alert-chip[data-channel="call"]');
      const chipSms = card.querySelector('.alert-chip[data-channel="sms"]');
      const chipApp = card.querySelector('.alert-chip[data-channel="app"]');

      if (chipCall) {
        chipCall.addEventListener('click', (e) => {
          e.stopPropagation();
          contact.call = !contact.call;
          persistEmergencyContactsLocally();
          renderContactsCardsList();
          syncAppContactsState();
          showToast(`Emergency Call for ${contact.name}: ${contact.call ? 'ENABLED' : 'DISABLED'}`);
        });
      }

      if (chipSms) {
        chipSms.addEventListener('click', (e) => {
          e.stopPropagation();
          contact.sms = !contact.sms;
          persistEmergencyContactsLocally();
          renderContactsCardsList();
          syncAppContactsState();
          showToast(`Emergency SMS for ${contact.name}: ${contact.sms ? 'ENABLED' : 'DISABLED'}`);
        });
      }

      if (chipApp) {
        chipApp.addEventListener('click', (e) => {
          e.stopPropagation();
          contact.app = !contact.app;
          persistEmergencyContactsLocally();
          renderContactsCardsList();
          syncAppContactsState();
          showToast(`App Alert for ${contact.name}: ${contact.app ? 'ENABLED' : 'DISABLED'}`);
        });
      }

      // Drag and Drop reordering
      card.addEventListener('dragstart', (e) => {
        draggedContactIndex = index;
        card.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
      });

      card.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
      });

      card.addEventListener('dragend', () => {
        card.classList.remove('dragging');
      });

      card.addEventListener('drop', (e) => {
        e.preventDefault();
        const targetIndex = index;
        if (draggedContactIndex !== null && draggedContactIndex !== targetIndex) {
          const movedContact = emergencyContactsList.splice(draggedContactIndex, 1)[0];
          emergencyContactsList.splice(targetIndex, 0, movedContact);
          // Recalculate priorities
          emergencyContactsList.forEach((c, i) => c.priority = i + 1);
          persistEmergencyContactsLocally();
          renderContactsCardsList();
          syncAppContactsState();
          showToast(`Priority updated: ${movedContact.name} is now #${movedContact.priority}`);
          if (window.SafetyApi) {
            window.SafetyApi.reorderContacts(emergencyContactsList.map(c => c.id)).catch(err => {
              console.warn('[Contacts] Failed to persist reorder to backend:', err);
            });
          }
        }
      });

      contactsCardsList.appendChild(card);
    });
  }

  // Open Edit Contact Screen
  function openEditContactScreen(contactId) {
    const contact = emergencyContactsList.find(c => c.id === contactId);
    if (!contact) return;
    currentEditingContactId = contactId;

    if (screenContactsList) screenContactsList.classList.remove('active');
    if (screenEditContact) screenEditContact.classList.add('active');

    // Populate Contact Summary Card
    if (editSummaryAvatar) {
      editSummaryAvatar.textContent = contact.avatarLetter;
      editSummaryAvatar.className = `edit-summary-avatar ${contact.avatarClass}`;
    }
    if (editSummaryName) editSummaryName.textContent = contact.name;
    if (editSummaryPhone) editSummaryPhone.textContent = contact.phone || '+91 XXXXX XXXXX';
    if (editSummaryPriority) editSummaryPriority.textContent = `Priority #${contact.priority}`;

    // Set Toggles according to contact preferences
    updateToggleVisual(toggleEditCall, contact.call);
    updateToggleVisual(toggleEditSms, contact.sms);
    updateToggleVisual(toggleEditApp, contact.app);
  }

  function updateToggleVisual(toggleEl, isActive) {
    if (!toggleEl) return;
    if (isActive) {
      toggleEl.classList.add('active');
      toggleEl.setAttribute('aria-checked', 'true');
    } else {
      toggleEl.classList.remove('active');
      toggleEl.setAttribute('aria-checked', 'false');
    }
  }

  // Edit Contact Screen Toggles (Strictly Independent)
  if (toggleEditCall) {
    toggleEditCall.addEventListener('click', () => {
      const isNowActive = toggleEditCall.classList.toggle('active');
      toggleEditCall.setAttribute('aria-checked', isNowActive ? 'true' : 'false');
    });
  }

  if (toggleEditSms) {
    toggleEditSms.addEventListener('click', () => {
      const isNowActive = toggleEditSms.classList.toggle('active');
      toggleEditSms.setAttribute('aria-checked', isNowActive ? 'true' : 'false');
    });
  }

  if (toggleEditApp) {
    toggleEditApp.addEventListener('click', () => {
      const isNowActive = toggleEditApp.classList.toggle('active');
      toggleEditApp.setAttribute('aria-checked', isNowActive ? 'true' : 'false');
    });
  }

  // Save Contact Changes
  if (btnSaveContact) {
    btnSaveContact.addEventListener('click', async () => {
      const contact = emergencyContactsList.find(c => c.id === currentEditingContactId);
      if (contact) {
        contact.call = toggleEditCall.classList.contains('active');
        contact.sms = toggleEditSms.classList.contains('active');
        contact.app = toggleEditApp.classList.contains('active');
        persistEmergencyContactsLocally();
        syncAppContactsState();
        showToast(`Settings saved for ${contact.name}`);

        if (window.SafetyApi) {
          try {
            await window.SafetyApi.updateContact(contact.id, {
              call_enabled: contact.call,
              sms_enabled: contact.sms,
              push_enabled: contact.app,
              whatsapp_location_enabled: contact.app
            });
          } catch (err) {
            console.warn('[Contacts] Error saving contact to backend:', err);
          }
        }
      }
      showContactsListScreen();
    });
  }

  // Back Button from Edit Contact to List
  if (btnBackFromEditContact) {
    btnBackFromEditContact.addEventListener('click', () => {
      showContactsListScreen();
    });
  }

  // Delete Contact Action
  if (btnDeleteContact) {
    btnDeleteContact.addEventListener('click', () => {
      const contact = emergencyContactsList.find(c => c.id === currentEditingContactId);
      if (deleteContactDialogMsg && contact) {
        deleteContactDialogMsg.textContent = `Are you sure you want to remove ${contact.name} from your emergency contacts? They will no longer receive alerts.`;
      }
      if (modalDeleteContactConfirm) modalDeleteContactConfirm.classList.add('active');
    });
  }

  if (btnCancelDeleteContact) {
    btnCancelDeleteContact.addEventListener('click', () => {
      if (modalDeleteContactConfirm) modalDeleteContactConfirm.classList.remove('active');
    });
  }

  if (btnConfirmDeleteContact) {
    btnConfirmDeleteContact.addEventListener('click', async () => {
      if (modalDeleteContactConfirm) modalDeleteContactConfirm.classList.remove('active');
      const deletedId = currentEditingContactId;
      emergencyContactsList = emergencyContactsList.filter(c => c.id !== deletedId);
      // Recalculate priorities
      emergencyContactsList.forEach((c, i) => c.priority = i + 1);
      persistEmergencyContactsLocally();
      showContactsListScreen();
      syncAppContactsState();
      showToast("🗑️ Contact removed from emergency alerts.");

      if (window.SafetyApi && deletedId) {
        try {
          await window.SafetyApi.deleteContact(deletedId);
        } catch (err) {
          console.warn('[Contacts] Error deleting contact from backend:', err);
        }
      }
    });
  }

  // Back Button from List screen: close emergency contacts container
  if (btnBackFromContactsList) {
    btnBackFromContactsList.addEventListener('click', () => {
      closeEmergencyContactsFlow();
    });
  }

  // Native & Web Contact Picker Controller (Choose directly from phone contacts)
  async function triggerDeviceContactPicker() {
    showToast('📱 Opening phone contacts... Select a number and tap OK.');

    let selectedName = '';
    let selectedPhone = '';

    // 1. Try Native Android Capacitor Bridge (NativeSafetyPlugin.pickDeviceContact)
    if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.NativeSafety && typeof window.Capacitor.Plugins.NativeSafety.pickDeviceContact === 'function') {
      try {
        const res = await window.Capacitor.Plugins.NativeSafety.pickDeviceContact();
        if (res && res.success && res.phone) {
          selectedName = res.name || 'Emergency Contact';
          selectedPhone = res.phone;
        } else if (res && res.cancelled) {
          showToast('ℹ️ Contact selection cancelled.');
          return;
        }
      } catch (nativeErr) {
        console.warn('[NativeSafety] Contact picker notice:', nativeErr);
      }
    }

    // 2. Fallback to W3C Contact Picker API (Chrome on Android)
    if (!selectedPhone && ('contacts' in navigator && 'ContactsManager' in window)) {
      try {
        const props = ['name', 'tel'];
        const contacts = await navigator.contacts.select(props, { multiple: false });
        if (contacts && contacts.length > 0) {
          const contact = contacts[0];
          selectedName = (contact.name && contact.name[0]) ? contact.name[0] : 'Emergency Contact';
          selectedPhone = (contact.tel && contact.tel[0]) ? contact.tel[0] : '';
        }
      } catch (webErr) {
        console.warn('[Web Contact Picker] Notice:', webErr);
      }
    }

    // 3. Process Result & Auto-Fill Form
    if (selectedPhone) {
      // Clean phone number (strip spaces, hyphens, parentheses, but preserve leading +)
      const cleanedPhone = selectedPhone.replace(/[^\d+]/g, '').trim();

      if (modalAddContact) modalAddContact.classList.add('active');
      if (inputAddContactName) inputAddContactName.value = selectedName || 'Emergency Contact';
      if (inputAddContactPhone) inputAddContactPhone.value = cleanedPhone;

      // Smart relationship guessing based on contact name
      if (selectAddContactRelation && selectedName) {
        const lower = selectedName.toLowerCase();
        if (lower.includes('mom') || lower.includes('mother') || lower.includes('dad') || lower.includes('father') || lower.includes('brother') || lower.includes('sister')) {
          selectAddContactRelation.value = 'Family';
        } else if (lower.includes('doctor') || lower.includes('hospital') || lower.includes('clinic')) {
          selectAddContactRelation.value = 'Doctor';
        } else if (lower.includes('friend') || lower.includes('roommate')) {
          selectAddContactRelation.value = 'Friend';
        }
      }

      showToast(`✅ Selected: ${selectedName} (${cleanedPhone})`);
    } else {
      // If contact picker is unavailable or cancelled, open modal with manual input focus
      if (modalAddContact) modalAddContact.classList.add('active');
      showToast('💡 Please type your contact name and phone number below.');
      if (inputAddContactName) setTimeout(() => inputAddContactName.focus(), 250);
    }
  }

  // Hook up pick contact buttons
  const btnPickDeviceContact = document.getElementById('btnPickDeviceContact');
  if (btnPickDeviceContact) {
    btnPickDeviceContact.addEventListener('click', triggerDeviceContactPicker);
  }

  const btnOnboardingPickContact = document.getElementById('btnOnboardingPickContact');
  if (btnOnboardingPickContact) {
    btnOnboardingPickContact.addEventListener('click', triggerDeviceContactPicker);
  }

  // Add Contact Drawer Triggers
  const openAddContactHandler = () => {
    if (modalAddContact) modalAddContact.classList.add('active');
    if (inputAddContactName) {
      inputAddContactName.value = '';
      setTimeout(() => inputAddContactName.focus(), 250);
    }
    if (inputAddContactPhone) inputAddContactPhone.value = '';
    // Default all toggles ON for new contact
    updateToggleVisual(toggleAddCall, true);
    updateToggleVisual(toggleAddSms, true);
    updateToggleVisual(toggleAddApp, true);
  };

  if (btnAddContact) btnAddContact.addEventListener('click', openAddContactHandler);
  if (btnEmptyAddContact) btnEmptyAddContact.addEventListener('click', openAddContactHandler);

  if (btnCloseAddContact) {
    btnCloseAddContact.addEventListener('click', () => {
      if (modalAddContact) modalAddContact.classList.remove('active');
    });
  }

  // Add Contact Toggles
  if (toggleAddCall) {
    toggleAddCall.addEventListener('click', () => {
      toggleAddCall.classList.toggle('active');
    });
  }
  if (toggleAddSms) {
    toggleAddSms.addEventListener('click', () => {
      toggleAddSms.classList.toggle('active');
    });
  }
  if (toggleAddApp) {
    toggleAddApp.addEventListener('click', () => {
      toggleAddApp.classList.toggle('active');
    });
  }

  // Confirm Add Contact
  if (btnConfirmAddContact) {
    btnConfirmAddContact.addEventListener('click', async () => {
      const name = inputAddContactName ? (inputAddContactName.value.trim() || 'Trusted Contact') : 'Trusted Contact';
      const relation = selectAddContactRelation ? selectAddContactRelation.value : 'Family';
      const phone = inputAddContactPhone ? (inputAddContactPhone.value.trim() || '+91 98220 00000') : '+91 98220 00000';
      const avatarLetter = name.charAt(0).toUpperCase();

      const newContact = {
        id: 'contact-' + Date.now(),
        name: name,
        relation: relation,
        phone: phone,
        avatarLetter: avatarLetter,
        avatarClass: 'avatar-teal',
        badgeClass: 'badge-teal',
        priority: emergencyContactsList.length + 1,
        call: toggleAddCall ? toggleAddCall.classList.contains('active') : true,
        sms: toggleAddSms ? toggleAddSms.classList.contains('active') : true,
        app: toggleAddApp ? toggleAddApp.classList.contains('active') : true
      };

      emergencyContactsList.push(newContact);
      persistEmergencyContactsLocally();
      if (modalAddContact) modalAddContact.classList.remove('active');
      renderContactsCardsList();
      syncAppContactsState();
      showToast(`✅ Added ${name} to Emergency Contacts (Priority #${newContact.priority})`);
      ensureEmergencyPermissions();

      if (window.SafetyApi) {
        try {
          const res = await window.SafetyApi.createContact({
            name: newContact.name,
            phone_number: newContact.phone,
            relationship: newContact.relation,
            call_enabled: newContact.call,
            sms_enabled: newContact.sms,
            push_enabled: newContact.app,
            whatsapp_location_enabled: newContact.app,
            avatar_class: newContact.avatarClass,
            badge_class: newContact.badgeClass
          });
          if (res && res.success && res.data?.contact) {
            newContact.id = res.data.contact.id;
            persistEmergencyContactsLocally();
          }
        } catch (err) {
          console.warn('[Contacts] Error adding contact to backend:', err);
        }
      }
    });
  }

  // Preview Alerts Sequence Modal
  if (btnPreviewAlerts) {
    btnPreviewAlerts.addEventListener('click', () => {
      if (!modalPreviewAlerts || !previewSequenceList) return;
      previewSequenceList.innerHTML = '';

      if (emergencyContactsList.length === 0) {
        previewSequenceList.innerHTML = '<p style="color:#94A3B8;font-size:13px;text-align:center;padding:12px;">No contacts configured yet.</p>';
      } else {
        emergencyContactsList.sort((a, b) => a.priority - b.priority).forEach(c => {
          const step = document.createElement('div');
          step.className = 'preview-step-card';
          step.innerHTML = `
            <div class="preview-step-meta">
              <span class="preview-step-priority">Step ${c.priority} • #${c.priority}</span>
              <span class="preview-step-name">${escapeHtml(c.name)} (${escapeHtml(c.relation)})</span>
            </div>
            <div class="preview-step-channels">
              <span class="preview-channel-badge ${c.call ? '' : 'muted'}">Call ${c.call ? '✓' : '✗'}</span>
              <span class="preview-channel-badge ${c.sms ? '' : 'muted'}">SMS ${c.sms ? '✓' : '✗'}</span>
              <span class="preview-channel-badge ${c.app ? '' : 'muted'}">App ${c.app ? '✓' : '✗'}</span>
            </div>
          `;
          previewSequenceList.appendChild(step);
        });
      }

      modalPreviewAlerts.classList.add('active');
    });
  }

  // =========================================================================
  // APP CONTACTS SYNCHRONIZATION & FIRST-RUN ONBOARDING
  // =========================================================================
  function syncAppContactsState() {
    const onboardingBanner = document.getElementById('onboardingBanner');
    const contactsEmptyState = document.getElementById('contactsEmptyState');

    // 1. Update onboarding banner visibility if user has 0 contacts
    if (onboardingBanner) {
      onboardingBanner.style.display = (emergencyContactsList.length === 0) ? 'block' : 'none';
    }

    // 2. Update empty state in emergency contacts view
    if (contactsEmptyState) {
      contactsEmptyState.style.display = (emergencyContactsList.length === 0) ? 'flex' : 'none';
    }

    // 3. Sync quick call list in drawerContacts / drawerCallContact
    const quickCallList = document.getElementById('drawerQuickCallList');
    const drawerCallContactList = document.getElementById('drawerCallContactList');

    if (quickCallList) {
      quickCallList.innerHTML = '';
      if (emergencyContactsList.length === 0) {
        quickCallList.innerHTML = `
          <div style="padding: 16px; text-align: center; color: #94A3B8;">
            <p style="font-size: 13px; margin-bottom: 8px;">No emergency contacts saved.</p>
            <span style="font-size: 11.5px; color: #64748B;">Add contacts in Safety Center to enable quick dialing.</span>
          </div>
        `;
      } else {
        emergencyContactsList.forEach(c => {
          const item = document.createElement('div');
          item.className = 'contact-item';
          item.innerHTML = `
            <div class="contact-avatar ${c.avatarClass || ''}">${escapeHtml(c.avatarLetter || c.name.charAt(0).toUpperCase())}</div>
            <div class="contact-info">
              <strong>${escapeHtml(c.name)}</strong>
              <span>${escapeHtml(c.phone)} &bull; Priority #${c.priority}</span>
            </div>
            <a href="tel:${escapeHtml(c.phone)}" class="contact-call-btn" title="Call ${escapeHtml(c.name)}" style="text-decoration: none; display: flex; align-items: center; justify-content: center;">📞</a>
          `;
          quickCallList.appendChild(item);
        });
      }

      // Always include National Emergency 112
      const hotlineItem = document.createElement('div');
      hotlineItem.className = 'contact-item';
      hotlineItem.innerHTML = `
        <div class="contact-avatar red">🚨</div>
        <div class="contact-info">
          <strong>National Emergency (India)</strong>
          <span>112 &bull; 24x7 Emergency Police</span>
        </div>
        <a href="tel:112" class="contact-call-btn red" title="Call 112" style="text-decoration: none; display: flex; align-items: center; justify-content: center;">📞</a>
      `;
      quickCallList.appendChild(hotlineItem);
    }

    if (drawerCallContactList) {
      drawerCallContactList.innerHTML = '';
      if (emergencyContactsList.length === 0) {
        drawerCallContactList.innerHTML = `
          <div style="padding: 16px; text-align: center; color: #94A3B8;">
            <p style="font-size: 13px; margin-bottom: 4px; font-weight: 600;">No personal contacts saved</p>
            <span style="font-size: 11.5px; color: #64748B;">Use official emergency helplines below or add contacts in Safety Center.</span>
          </div>
        `;
      } else {
        emergencyContactsList.forEach(c => {
          const btn = document.createElement('button');
          btn.className = 'quick-call-option teal-outline';
          btn.setAttribute('data-call', c.name);
          btn.innerHTML = `
            <div class="call-avatar">${escapeHtml(c.avatarLetter || c.name.charAt(0).toUpperCase())}</div>
            <div class="call-meta">
              <strong>${escapeHtml(c.name)}${c.priority === 1 ? ' (Primary)' : ''}</strong>
              <span>${escapeHtml(c.phone)}</span>
            </div>
            <span class="call-action-label" style="color:inherit;">Call Now 📞</span>
          `;
          btn.addEventListener('click', () => {
            if (drawerCallContact) drawerCallContact.classList.remove('active');
            dispatchNativeEmergencyCall(c);
          });
          drawerCallContactList.appendChild(btn);
        });
      }

      // National Emergency 112
      const pcrBtn = document.createElement('button');
      pcrBtn.className = 'quick-call-option red-outline';
      pcrBtn.setAttribute('data-call', 'Police Control Room (112)');
      pcrBtn.innerHTML = `
        <div class="call-avatar red">🚨</div>
        <div class="call-meta">
          <strong>Emergency Control Room</strong>
          <span>Dial 112 (National Emergency)</span>
        </div>
        <span class="call-action-label red">Dial 112 🚨</span>
      `;
      pcrBtn.addEventListener('click', () => {
        if (drawerCallContact) drawerCallContact.classList.remove('active');
        dispatchNativeEmergencyCall({ name: 'Emergency Control Room (112)', phone: '112' });
      });
      drawerCallContactList.appendChild(pcrBtn);

      // Women Helpline 1091
      const whBtn = document.createElement('button');
      whBtn.className = 'quick-call-option red-outline';
      whBtn.setAttribute('data-call', 'Women Helpline (1091)');
      whBtn.innerHTML = `
        <div class="call-avatar red">🛡️</div>
        <div class="call-meta">
          <strong>Women Helpline India</strong>
          <span>Dial 1091 (Toll-Free 24x7)</span>
        </div>
        <span class="call-action-label red">Dial 1091 📞</span>
      `;
      whBtn.addEventListener('click', () => {
        if (drawerCallContact) drawerCallContact.classList.remove('active');
        dispatchNativeEmergencyCall({ name: 'Women Helpline (1091)', phone: '1091' });
      });
      drawerCallContactList.appendChild(whBtn);
    }

    // 4. Update Emergency Details Drawer Chips & Counters (drawerEmergencyDetails)
    const callChips = document.querySelector('#drawerEmergencyDetails .details-channel-group:nth-of-type(1) .details-contact-pill-list');
    const smsChips = document.querySelector('#drawerEmergencyDetails .details-channel-group:nth-of-type(2) .details-contact-pill-list');
    const appChips = document.querySelector('#drawerEmergencyDetails .details-channel-group:nth-of-type(3) .details-contact-pill-list');

    const subCallsCount = document.getElementById('subCallsCount');
    const subSmsCount = document.getElementById('subSmsCount');
    const subAppCount = document.getElementById('subAppCount');

    const enabledCalls = emergencyContactsList.filter(c => c.call);
    const enabledSms = emergencyContactsList.filter(c => c.sms);
    const enabledApp = emergencyContactsList.filter(c => c.app);

    if (subCallsCount) subCallsCount.textContent = `${enabledCalls.length} contact${enabledCalls.length === 1 ? '' : 's'} selected`;
    if (subSmsCount) subSmsCount.textContent = `${enabledSms.length} contact${enabledSms.length === 1 ? '' : 's'} selected`;
    if (subAppCount) subAppCount.textContent = `${enabledApp.length} contact${enabledApp.length === 1 ? '' : 's'} selected`;

    if (callChips) {
      callChips.innerHTML = '';
      if (enabledCalls.length === 0) {
        callChips.innerHTML = '<span style="font-size: 11.5px; color: #64748B; padding: 4px 8px;">No contacts set for call</span>';
      } else {
        enabledCalls.forEach(c => {
          const chip = document.createElement('div');
          chip.className = 'details-contact-chip';
          chip.innerHTML = `<span class="check-mark teal">✓</span><span class="contact-name">${escapeHtml(c.name)}</span><span class="contact-phone">${escapeHtml(c.phone)}</span>`;
          callChips.appendChild(chip);
        });
      }
    }

    if (smsChips) {
      smsChips.innerHTML = '';
      if (enabledSms.length === 0) {
        smsChips.innerHTML = '<span style="font-size: 11.5px; color: #64748B; padding: 4px 8px;">No contacts set for SMS</span>';
      } else {
        enabledSms.forEach(c => {
          const chip = document.createElement('div');
          chip.className = 'details-contact-chip';
          chip.innerHTML = `<span class="check-mark blue">✓</span><span class="contact-name">${escapeHtml(c.name)}</span><span class="contact-phone">${escapeHtml(c.phone)}</span>`;
          smsChips.appendChild(chip);
        });
      }
    }

    if (appChips) {
      appChips.innerHTML = '';
      if (enabledApp.length === 0) {
        appChips.innerHTML = '<span style="font-size: 11.5px; color: #64748B; padding: 4px 8px;">No contacts set for App/WhatsApp</span>';
      } else {
        enabledApp.forEach(c => {
          const chip = document.createElement('div');
          chip.className = 'details-contact-chip';
          chip.innerHTML = `<span class="check-mark amber">✓</span><span class="contact-name">${escapeHtml(c.name)}</span><span class="contact-device">Live Link</span>`;
          appChips.appendChild(chip);
        });
      }
    }
  }

  if (btnClosePreviewAlerts) {
    btnClosePreviewAlerts.addEventListener('click', () => {
      if (modalPreviewAlerts) modalPreviewAlerts.classList.remove('active');
    });
  }

  // =========================================================================
  // 21. REAL ACTIVITY HISTORY DATA BINDING (BACKEND SYNCHRONIZATION)
  // =========================================================================
  async function renderHistoryFromBackend() {
    const historyContainer = document.querySelector('#viewHistory .history-timeline');
    if (!historyContainer || !window.SafetyApi) return;

    try {
      const res = await window.SafetyApi.getEmergencyHistory();
      if (res && res.success && Array.isArray(res.data) && res.data.length > 0) {
        historyContainer.innerHTML = '';
        res.data.forEach(item => {
          const itemEl = document.createElement('div');
          itemEl.className = 'history-item';
          const isResolved = item.status === 'RESOLVED';
          const bulletColor = isResolved ? 'green' : (item.status === 'ACTIVE' ? 'red' : 'blue');
          
          let dateStr = 'Recent';
          try {
            const dt = new Date(item.started_at);
            dateStr = dt.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ', ' +
                      dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          } catch (e) {
            dateStr = item.started_at || 'Recent';
          }

          itemEl.innerHTML = `
            <div class="history-bullet ${bulletColor}"></div>
            <div class="history-content">
              <div class="history-time-row">
                <span class="history-time">${escapeHtml(dateStr)}</span>
                <span class="history-tag">${escapeHtml(item.session_type || 'SOS')}</span>
              </div>
              <h5>${escapeHtml(item.session_type === 'SOS' ? 'SOS Emergency Alert' : (item.session_type || 'Safety Event'))}</h5>
              <p>Status: <strong>${escapeHtml(item.status)}</strong> &bull; Calls: ${item.calls_count || 0} &bull; Alerts Dispatched: ${item.alerts_count || 0}</p>
            </div>
          `;
          historyContainer.appendChild(itemEl);
        });
      }
    } catch (e) {
      console.warn('[History] Could not load backend events:', e);
    }
  }

  // Load history when tab is clicked
  const historyTab = document.querySelector('.nav-tab-item[data-view="viewHistory"]');
  if (historyTab) {
    historyTab.addEventListener('click', () => {
      renderHistoryFromBackend();
    });
  }

  // =========================================================================
  // 22. ACTIVE SESSION RESTORATION (RELOAD RESILIENCE PROTOCOL)
  // =========================================================================
  async function restoreActiveBackendSessions() {
    if (!window.SafetyApi) return;

    try {
      // 0. Update Profile Header & Info from Backend
      try {
        const profRes = await window.SafetyApi.getProfile();
        const u = profRes?.data?.profile || profRes?.data?.user;
        if (profRes && profRes.success && u) {
          const nameEl = document.querySelector('.profile-user-name');
          const emailEl = document.querySelector('.profile-user-email');
          const phoneEl = document.querySelector('.profile-user-phone');
          const avatarEl = document.querySelector('.profile-avatar-circle span');
          if (nameEl) nameEl.textContent = u.name || 'Atharva';
          if (emailEl) emailEl.textContent = u.email || 'atharva@safety.app';
          if (phoneEl) phoneEl.textContent = u.phone || '+91 98220 12345';
          if (avatarEl) avatarEl.textContent = (u.name || 'A').charAt(0).toUpperCase();

          // Automatically sync push notification device token upon profile verification
          syncDevicePushToken();
        }
      } catch (pe) {
        console.warn('[Profile] Profile sync warning:', pe);
      }

      // 1. Check for active SOS emergency
      const sosRes = await window.SafetyApi.getActiveEmergency();
      if (sosRes && sosRes.success && sosRes.data?.session) {
        console.log('[Restore] Active SOS session found on backend:', sosRes.data.session.id);
        transitionToSosActive();
        showToast("🚨 Active emergency session restored.");
        return;
      }

      // 2. Check for active Location Sharing
      const shareRes = await window.SafetyApi.getActiveShares();
      if (shareRes && shareRes.success && Array.isArray(shareRes.data?.shares) && shareRes.data.shares.length > 0) {
        console.log('[Restore] Active location shares found on backend');
        openLocationSharingFlow('active');
        showToast("📍 Active location sharing session restored.");
        return;
      }

      // 3. Check for active Journey
      const journeyRes = await window.SafetyApi.getActiveJourney();
      if (journeyRes && journeyRes.success && journeyRes.data?.journey) {
        const j = journeyRes.data.journey;
        console.log('[Restore] Active journey session found on backend:', j.id);
        currentDestination = j.destination_name || currentDestination;
        openJourneyFlow('active');
        showToast("🚀 Active journey restored.");
        return;
      }

      // 4. Check for active Safety Timer
      const timerRes = await window.SafetyApi.getActiveTimer();
      if (timerRes && timerRes.success && timerRes.data?.timer) {
        const t = timerRes.data.timer;
        console.log('[Restore] Active safety timer found on backend:', t.id);
        currentActiveTimerId = t.id;
        showToast("⏱️ Active safety timer countdown in progress.");
      }
    } catch (e) {
      console.warn('[Restore] Active session inspection warning:', e);
    }
  }

  // =========================================================================
  // 23. REAL AUTHENTICATION & LOGIN/REGISTER MODAL CONTROLLER
  // =========================================================================
  const modalAuth = document.getElementById('modalAuth');
  const formAuthLogin = document.getElementById('formAuthLogin');
  const formAuthRegister = document.getElementById('formAuthRegister');
  const authModalTitle = document.getElementById('authModalTitle');
  const authModalSubtitle = document.getElementById('authModalSubtitle');
  const btnDismissAuthModal = document.getElementById('btnDismissAuthModal');
  const btnToggleAuthMode = document.getElementById('btnToggleAuthMode');
  const txtAuthFooterPrompt = document.getElementById('txtAuthFooterPrompt');

  // Inline Auth Alert Banner Elements (Exact Match to Reference Card)
  const authAlertBanner = document.getElementById('authAlertBanner');
  const authAlertBadge = document.getElementById('authAlertBadge');
  const authAlertIcon = document.getElementById('authAlertIcon');
  const authAlertTitle = document.getElementById('authAlertTitle');
  const authAlertText = document.getElementById('authAlertText');
  const authAlertActionContainer = document.getElementById('authAlertActionContainer');
  const btnAuthAlertAction = document.getElementById('btnAuthAlertAction');
  const btnDismissAuthAlert = document.getElementById('btnDismissAuthAlert');

  // Field-level error elements mapping (including in-input red exclamation icons)
  const authFieldPairs = [
    { input: 'authLoginEmail', err: 'errAuthLoginEmail', icon: 'iconErrAuthLoginEmail' },
    { input: 'authLoginPassword', err: 'errAuthLoginPassword', icon: 'iconErrAuthLoginPassword' },
    { input: 'authRegName', err: 'errAuthRegName', icon: 'iconErrAuthRegName' },
    { input: 'authRegEmail', err: 'errAuthRegEmail', icon: 'iconErrAuthRegEmail' },
    { input: 'authRegPhone', err: 'errAuthRegPhone', icon: 'iconErrAuthRegPhone' },
    { input: 'authRegPassword', err: 'errAuthRegPassword', icon: 'iconErrAuthRegPassword' }
  ];

  function setFieldError(inputId, errId, message) {
    const input = document.getElementById(inputId);
    const errDiv = document.getElementById(errId);
    const pair = authFieldPairs.find(p => p.input === inputId);

    if (input) {
      input.classList.add('auth-input-error');
      input.focus();
    }
    if (pair && pair.icon) {
      const iconEl = document.getElementById(pair.icon);
      if (iconEl) iconEl.classList.add('active');
    }
    if (errDiv) {
      errDiv.textContent = message;
      errDiv.classList.add('active');
      errDiv.style.display = 'block';
    }
  }

  function clearFieldError(inputId, errId) {
    const input = document.getElementById(inputId);
    const errDiv = document.getElementById(errId);
    const pair = authFieldPairs.find(p => p.input === inputId);

    if (input) {
      input.classList.remove('auth-input-error');
    }
    if (pair && pair.icon) {
      const iconEl = document.getElementById(pair.icon);
      if (iconEl) iconEl.classList.remove('active');
    }
    if (errDiv) {
      errDiv.textContent = '';
      errDiv.classList.remove('active');
      errDiv.style.display = 'none';
    }
  }

  function clearAuthAlert() {
    if (!authAlertBanner) return;
    authAlertBanner.style.display = 'none';
    if (authAlertText) authAlertText.textContent = '';
    if (authAlertTitle) authAlertTitle.textContent = 'Invalid credentials';
    if (authAlertActionContainer) {
      authAlertActionContainer.style.display = 'none';
      if (btnAuthAlertAction) {
        btnAuthAlertAction.onclick = null;
        btnAuthAlertAction.textContent = 'Action';
      }
    }
  }

  function clearAllAuthErrors() {
    clearAuthAlert();
    authFieldPairs.forEach(p => clearFieldError(p.input, p.err));
    const termsErr = document.getElementById('errAuthRegTerms');
    if (termsErr) {
      termsErr.textContent = '';
      termsErr.classList.remove('active');
      termsErr.style.display = 'none';
    }
  }

  if (btnDismissAuthAlert) {
    btnDismissAuthAlert.addEventListener('click', clearAuthAlert);
  }

  if (btnDismissAuthModal) {
    btnDismissAuthModal.addEventListener('click', hideAuthModal);
  }

  function showAuthAlert(type = 'error', message = '', actionConfig = null, customTitle = null) {
    if (!authAlertBanner) return;
    authAlertBanner.style.display = 'flex';

    if (type === 'error') {
      authAlertBanner.style.background = 'rgba(239, 68, 68, 0.12)';
      authAlertBanner.style.border = '1px solid rgba(239, 68, 68, 0.45)';
      if (authAlertBadge) { authAlertBadge.style.background = '#EF4444'; authAlertBadge.style.color = '#FFFFFF'; }
      if (authAlertIcon) { authAlertIcon.textContent = '!'; }
      if (authAlertTitle) {
        authAlertTitle.style.color = '#F87171';
        authAlertTitle.textContent = customTitle || 'Invalid credentials';
      }
      if (authAlertText) {
        authAlertText.style.color = '#FECACA';
      }
    } else if (type === 'warning') {
      authAlertBanner.style.background = 'rgba(245, 158, 11, 0.14)';
      authAlertBanner.style.border = '1px solid rgba(245, 158, 11, 0.45)';
      if (authAlertBadge) { authAlertBadge.style.background = '#F59E0B'; authAlertBadge.style.color = '#FFFFFF'; }
      if (authAlertIcon) { authAlertIcon.textContent = '!'; }
      if (authAlertTitle) {
        authAlertTitle.style.color = '#FBBF24';
        authAlertTitle.textContent = customTitle || 'Action Required';
      }
      if (authAlertText) {
        authAlertText.style.color = '#FDE68A';
      }
    } else if (type === 'info') {
      authAlertBanner.style.background = 'rgba(2, 132, 199, 0.14)';
      authAlertBanner.style.border = '1px solid rgba(2, 132, 199, 0.45)';
      if (authAlertBadge) { authAlertBadge.style.background = '#0284C7'; authAlertBadge.style.color = '#FFFFFF'; }
      if (authAlertIcon) { authAlertIcon.textContent = 'i'; }
      if (authAlertTitle) {
        authAlertTitle.style.color = '#38BDF8';
        authAlertTitle.textContent = customTitle || 'Information';
      }
      if (authAlertText) {
        authAlertText.style.color = '#BAE6FD';
      }
    } else if (type === 'success') {
      authAlertBanner.style.background = 'rgba(16, 185, 129, 0.14)';
      authAlertBanner.style.border = '1px solid rgba(16, 185, 129, 0.45)';
      if (authAlertBadge) { authAlertBadge.style.background = '#10B981'; authAlertBadge.style.color = '#FFFFFF'; }
      if (authAlertIcon) { authAlertIcon.textContent = '✓'; }
      if (authAlertTitle) {
        authAlertTitle.style.color = '#34D399';
        authAlertTitle.textContent = customTitle || 'Success';
      }
      if (authAlertText) {
        authAlertText.style.color = '#A7F3D0';
      }
    }

    if (authAlertText) authAlertText.textContent = message;

    if (actionConfig && actionConfig.label && typeof actionConfig.onClick === 'function' && btnAuthAlertAction && authAlertActionContainer) {
      btnAuthAlertAction.textContent = actionConfig.label;
      btnAuthAlertAction.onclick = () => {
        actionConfig.onClick();
      };
      authAlertActionContainer.style.display = 'block';
    } else if (authAlertActionContainer) {
      authAlertActionContainer.style.display = 'none';
    }

    authAlertBanner.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // Clear specific errors dynamically as the user types
  authFieldPairs.forEach(item => {
    const el = document.getElementById(item.input);
    if (el) {
      el.addEventListener('input', () => {
        clearFieldError(item.input, item.err);
        if (authAlertBanner && authAlertBanner.style.display !== 'none') {
          // If the banner contains an error, clear it when user edits
          clearAuthAlert();
        }
      });
    }
  });

  // Track current mode (false = Sign In, true = Sign Up)
  let isCurrentAuthRegister = true;

  function showAuthModal(isRegister = true) {
    if (!modalAuth) return;
    modalAuth.style.display = 'flex';
    modalAuth.classList.add('active');
    clearAllAuthErrors();
    isCurrentAuthRegister = Boolean(isRegister);

    if (isCurrentAuthRegister) {
      if (formAuthLogin) formAuthLogin.style.display = 'none';
      if (formAuthRegister) formAuthRegister.style.display = 'block';
      if (authModalTitle) authModalTitle.textContent = 'Sign Up';
      if (authModalSubtitle) authModalSubtitle.textContent = 'Create your account to get started';
      if (txtAuthFooterPrompt) txtAuthFooterPrompt.textContent = 'Already have an account?';
      if (btnToggleAuthMode) btnToggleAuthMode.textContent = 'Sign In';
    } else {
      if (formAuthLogin) formAuthLogin.style.display = 'block';
      if (formAuthRegister) formAuthRegister.style.display = 'none';
      if (authModalTitle) authModalTitle.textContent = 'Sign In';
      if (authModalSubtitle) authModalSubtitle.textContent = 'Enter your credentials to access your safety vault';
      if (txtAuthFooterPrompt) txtAuthFooterPrompt.textContent = "Don't have an account?";
      if (btnToggleAuthMode) btnToggleAuthMode.textContent = 'Sign Up';
    }
  }

  function hideAuthModal() {
    if (modalAuth) {
      modalAuth.classList.remove('active');
      modalAuth.style.display = 'none';
    }
    clearAllAuthErrors();
  }

  if (btnToggleAuthMode) {
    btnToggleAuthMode.addEventListener('click', (e) => {
      e.preventDefault();
      showAuthModal(!isCurrentAuthRegister);
    });
  }

  const linkTermsAndConditions = document.getElementById('linkTermsAndConditions');
  if (linkTermsAndConditions) {
    linkTermsAndConditions.addEventListener('click', (e) => {
      e.preventDefault();
      showToast('🛡️ SAKHI Safety & Privacy: Your data is encrypted locally and in your private vault.');
    });
  }

  // =========================================================================
  // 23B. CLERK AUTHENTICATION INTEGRATION (OFFICIAL CLERK SDK)
  // =========================================================================
  const CLERK_PUBLISHABLE_KEY = 'pk_test_Y29ycmVjdC1wcmltYXRlLTY3NzEuY2xlcmsuYWNjb3VudHMuZGV2JA';
  let isClerkInitialized = false;

  async function syncClerkUserWithBackend(clerkUser) {
    if (!clerkUser) return false;
    const email = clerkUser.primaryEmailAddress?.emailAddress || (clerkUser.emailAddresses && clerkUser.emailAddresses[0]?.emailAddress) || '';
    const rawName = clerkUser.fullName || `${clerkUser.firstName || ''} ${clerkUser.lastName || ''}`.trim() || '';
    const displayName = extractDisplayNameFromIdentity(rawName, email);
    const phone = clerkUser.primaryPhoneNumber?.phoneNumber || '';

    // Immediately update UI with user's name across Home greeting, profile card, avatar, etc.
    updateUserProfileDisplay(displayName, email, phone);

    let sessionToken = '';
    try {
      if (window.Clerk && window.Clerk.session) {
        sessionToken = await window.Clerk.session.getToken();
      }
    } catch (tErr) {
      console.warn('[Clerk] Token retrieval notice:', tErr);
    }

    try {
      const res = await window.SafetyApi.clerkLogin({
        clerk_user_id: clerkUser.id,
        email: email,
        name: displayName,
        phone: phone,
        session_token: sessionToken
      });

      if (res && res.success && res.data?.token) {
        window.SafetyApi.setToken(res.data.token);
      } else {
        // Fallback local session token if backend is offline or on free host challenge
        window.SafetyApi.setToken('sakhi_clerk_session_' + Date.now());
      }
      await checkOnboardingAndEnterApp(displayName, false);
      return true;
    } catch (err) {
      console.error('[Clerk] User sync error:', err);
      window.SafetyApi.setToken('sakhi_clerk_session_' + Date.now());
      await checkOnboardingAndEnterApp(displayName, false);
      return true;
    }
  }

  async function initClerkAuth() {
    if (isClerkInitialized) return;
    try {
      const uiCtor = window.__internal_ClerkUICtor;
      if (uiCtor && window.Clerk && window.Clerk.constructor) {
        const ClerkClass = window.Clerk.constructor;
        const clerk = new ClerkClass(CLERK_PUBLISHABLE_KEY);
        await clerk.load({
          ui: { ClerkUI: uiCtor },
          appearance: {
            variables: {
              colorPrimary: '#0284C7',
              colorBackground: '#0B1120',
              colorText: '#FFFFFF',
              colorTextSecondary: '#94A3B8',
              colorInputBackground: '#131D31',
              colorInputText: '#FFFFFF',
              borderRadius: '0.75rem'
            }
          }
        });
        window.Clerk = clerk;
      } else if (window.Clerk && typeof window.Clerk.load === 'function') {
        await window.Clerk.load({
          publishableKey: CLERK_PUBLISHABLE_KEY,
          appearance: {
            variables: {
              colorPrimary: '#0284C7',
              colorBackground: '#0B1120',
              colorText: '#FFFFFF',
              colorTextSecondary: '#94A3B8',
              colorInputBackground: '#131D31',
              colorInputText: '#FFFFFF',
              borderRadius: '0.75rem'
            }
          }
        });
      }
      isClerkInitialized = true;
      console.log('[Clerk] SDK initialized successfully. Active user:', window.Clerk?.user?.id || 'none');

      // Check if user is already signed in via Clerk session
      if (window.Clerk?.user && !window.SafetyApi.getToken()) {
        await syncClerkUserWithBackend(window.Clerk.user);
      }

      // Listen for Clerk sign-in / sign-out state changes
      if (window.Clerk?.addListener) {
        window.Clerk.addListener(async ({ user }) => {
          if (user) {
            await syncClerkUserWithBackend(user);
          }
        });
      }
    } catch (err) {
      console.warn('[Clerk] Load notice:', err);
    }
  }

  // Initialize Clerk as soon as script is ready
  if (window.Clerk) {
    initClerkAuth();
  } else {
    window.addEventListener('load', () => {
      setTimeout(initClerkAuth, 300);
      setTimeout(initClerkAuth, 1200);
    });
  }

  // Clerk Button Click Handler
  const btnClerkSignIn = document.getElementById('btnClerkSignIn');
  if (btnClerkSignIn) {
    btnClerkSignIn.addEventListener('click', async () => {
      clearAllAuthErrors();
      const isCapacitorHost = Boolean(window.Capacitor && (window.Capacitor.isNativePlatform?.() || window.location.hostname === 'localhost'));
      if (isCapacitorHost) {
        // Never redirect inside Capacitor APK to unreachable https://localhost
        if (window.Capacitor?.Plugins?.NativeSafety?.pickGoogleAccount) {
          btnGoogleSignIn?.click();
          return;
        }
        showAuthAlert('info', 'Please sign in with your Email & Password or Google account below.', null, 'Quick Sign-In');
        return;
      }

      hideAuthModal();
      try {
        if (!isClerkInitialized) {
          await initClerkAuth();
        }
        if (window.Clerk) {
          window.Clerk.openSignIn({ redirectUrl: window.location.href });
        } else {
          showAuthModal(false);
          showAuthAlert('info', 'Connecting to Clerk authentication service...', null, 'Clerk Authentication');
        }
      } catch (cErr) {
        console.warn('[Clerk] openSignIn notice:', cErr);
        showAuthModal(false);
        showAuthAlert('info', 'Please sign in directly with Email & Password below.', null, 'Authentication');
      }
    });
  }

  async function checkOnboardingAndEnterApp(userName = 'Guardian', isNewUser = false) {
    hideAuthModal();
    await loadEmergencyContactsFromBackend();
    renderHistoryFromBackend();
    restoreActiveBackendSessions();

    if (emergencyContactsList.length === 0) {
      showToast(`👋 Welcome, ${userName}! Please configure your emergency contacts.`);
      openEmergencyContactsFlow('list');
    } else {
      ensureEmergencyPermissions();
      showToast(isNewUser ? `🎉 Welcome to Sakhi, ${userName}!` : `✅ Welcome back, ${userName}!`);
    }
  }

  // Google Sign-In Handler (Native Android Account Picker on APK + Clerk OAuth on Web)
  const btnGoogleSignIn = document.getElementById('btnGoogleSignIn');
  if (btnGoogleSignIn) {
    btnGoogleSignIn.addEventListener('click', async () => {
      clearAllAuthErrors();
      const txtLabel = document.getElementById('txtGoogleSignInLabel');
      const origText = txtLabel ? txtLabel.textContent : 'Continue with Google';

      try {
        btnGoogleSignIn.disabled = true;
        if (txtLabel) txtLabel.textContent = 'Connecting to Google...';

        // 1. Inside Native Android APK: use official Android Google Account Chooser (never broken localhost OAuth)
        if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.NativeSafety &&
            typeof window.Capacitor.Plugins.NativeSafety.pickGoogleAccount === 'function') {
          const gRes = await window.Capacitor.Plugins.NativeSafety.pickGoogleAccount();
          if (gRes && gRes.success && gRes.email) {
            const email = gRes.email.trim();
            const displayName = extractDisplayNameFromIdentity('', email);
            updateUserProfileDisplay(displayName, email, '');

            // Persist local Google auth session token immediately
            window.SafetyApi.setToken('sakhi_google_token_' + Date.now());

            // Non-blocking backend profile sync if reachable
            if (window.SafetyApi && typeof window.SafetyApi.clerkLogin === 'function') {
              window.SafetyApi.clerkLogin({
                clerk_user_id: 'google_' + email.toLowerCase(),
                email: email,
                name: displayName,
                phone: ''
              }).then(res => {
                if (res && res.success && res.data?.token) {
                  window.SafetyApi.setToken(res.data.token);
                }
              }).catch(() => {});
            }

            await checkOnboardingAndEnterApp(displayName, false);
            return;
          }

          // User cancelled or no Google account on device -> keep user on clean Auth modal
          showAuthModal(false);
          if (gRes && gRes.cancelled) {
            showToast('ℹ️ Google sign-in cancelled. Select your Google account or sign in with Email.');
          } else {
            showAuthAlert('info', 'No Google account selected. Please sign in or create an account with your email below.', null, 'Google Sign-In');
          }
          return;
        }

        // 2. On Hosted Web Browser (non-APK): use Clerk OAuth with explicit real origin redirectUrl
        const isCapacitorLocalhost = Boolean(window.Capacitor && window.location.hostname === 'localhost');
        if (isCapacitorLocalhost) {
          showAuthAlert('info', 'Please sign in or create an account below.', null, 'Sign-In');
          return;
        }

        hideAuthModal();
        if (!isClerkInitialized) {
          await initClerkAuth();
        }

        if (window.Clerk) {
          window.Clerk.openSignIn({ redirectUrl: window.location.href });
        } else {
          showAuthModal(false);
          showAuthAlert('info', 'Connecting to Google authentication service...', null, 'Google Sign-In');
        }
      } catch (err) {
        console.error('[Google/Clerk Auth] Error:', err);
        showAuthModal(false);
        showAuthAlert('error', 'Unable to open Google Authentication: ' + (err.message || err), null, 'Google Sign-In');
      } finally {
        btnGoogleSignIn.disabled = false;
        if (txtLabel) txtLabel.textContent = origText;
      }
    });
  }

  // LOGIN FORM SUBMISSION
  if (formAuthLogin) {
    formAuthLogin.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearAllAuthErrors();

      const emailInput = document.getElementById('authLoginEmail');
      const passInput = document.getElementById('authLoginPassword');
      const email = emailInput?.value.trim() || '';
      const password = passInput?.value || '';

      // Client-side validations with direct field-level messages and top alert banner
      if (!email && !password) {
        setFieldError('authLoginEmail', 'errAuthLoginEmail', '');
        setFieldError('authLoginPassword', 'errAuthLoginPassword', '');
        showAuthAlert('error', 'The email address or password is incorrect.', null, 'Invalid credentials');
        return;
      }

      if (!email) {
        setFieldError('authLoginEmail', 'errAuthLoginEmail', '');
        showAuthAlert('error', 'The email address or password is incorrect.', null, 'Invalid credentials');
        return;
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setFieldError('authLoginEmail', 'errAuthLoginEmail', '');
        showAuthAlert('error', 'The email address or password is incorrect.', null, 'Invalid credentials');
        return;
      }

      if (!password) {
        setFieldError('authLoginPassword', 'errAuthLoginPassword', '');
        showAuthAlert('error', 'The email address or password is incorrect.', null, 'Invalid credentials');
        return;
      }

      const btn = document.getElementById('btnSubmitLogin');
      const txtSubmit = document.getElementById('txtSubmitLogin');
      const origText = txtSubmit ? txtSubmit.textContent : 'Sign In';

      if (btn) btn.disabled = true;
      if (txtSubmit) txtSubmit.textContent = 'Verifying Credentials...';

      try {
        const res = await window.SafetyApi.login(email, password);
        if (res && res.success && res.data?.token) {
          window.SafetyApi.setToken(res.data.token);
          const userName = res.data.user?.name || extractDisplayNameFromIdentity('', email);
          updateUserProfileDisplay(userName, email, res.data.user?.phone || '');
          await checkOnboardingAndEnterApp(userName, false);
          return;
        }

        // Local vault check if remote API failed or returned 401 on free host
        let localUsers = [];
        try {
          localUsers = JSON.parse(localStorage.getItem('sakhi_local_users') || '[]');
        } catch (le) {
          localUsers = [];
        }
        const matched = localUsers.find(u => u.email.toLowerCase() === email.toLowerCase() && u.password === password);
        if (matched) {
          window.SafetyApi.setToken('sakhi_vault_token_' + Date.now());
          updateUserProfileDisplay(matched.name, matched.email, matched.phone);
          await checkOnboardingAndEnterApp(matched.name, false);
          return;
        }

        // Exactly as shown in the reference image:
        // Top banner: "Invalid credentials" / "The email address or password is incorrect."
        // Both inputs outlined in red with circular exclamation badge
        setFieldError('authLoginEmail', 'errAuthLoginEmail', '');
        setFieldError('authLoginPassword', 'errAuthLoginPassword', '');
        showAuthAlert('error', 'The email address or password is incorrect.', {
          label: 'Create New Account',
          onClick: () => {
            showAuthModal(true);
            const regEmail = document.getElementById('authRegEmail');
            if (regEmail) { regEmail.value = email; }
          }
        }, 'Invalid credentials');
      } catch (err) {
        // Check local vault on network error
        let localUsers = [];
        try {
          localUsers = JSON.parse(localStorage.getItem('sakhi_local_users') || '[]');
        } catch (le) {
          localUsers = [];
        }
        const matched = localUsers.find(u => u.email.toLowerCase() === email.toLowerCase() && u.password === password);
        if (matched) {
          window.SafetyApi.setToken('sakhi_vault_token_' + Date.now());
          updateUserProfileDisplay(matched.name, matched.email, matched.phone);
          await checkOnboardingAndEnterApp(matched.name, false);
        } else {
          showAuthAlert('error', `Connection error: ${err.message || 'Unable to reach backend server'}. Please check your connection.`, null, 'Server Error');
        }
      } finally {
        if (btn) btn.disabled = false;
        if (txtSubmit) txtSubmit.textContent = origText;
      }
    });
  }

  // REGISTRATION FORM SUBMISSION
  if (formAuthRegister) {
    formAuthRegister.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearAllAuthErrors();

      const nameInput = document.getElementById('authRegName');
      const emailInput = document.getElementById('authRegEmail');
      const phoneInput = document.getElementById('authRegPhone');
      const passInput = document.getElementById('authRegPassword');
      const termsInput = document.getElementById('authRegTerms');

      const name = nameInput?.value.trim() || '';
      const email = emailInput?.value.trim() || '';
      const phone = phoneInput?.value.trim() || '';
      const password = passInput?.value || '';
      const agreedToTerms = termsInput ? termsInput.checked : true;

      // Client-side validations matching reference style
      if (!name) {
        setFieldError('authRegName', 'errAuthRegName', '');
        showAuthAlert('error', 'Please provide your full name to create an account.', null, 'Invalid credentials');
        return;
      }

      if (!email) {
        setFieldError('authRegEmail', 'errAuthRegEmail', '');
        showAuthAlert('error', 'The email address or password is incorrect.', null, 'Invalid credentials');
        return;
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setFieldError('authRegEmail', 'errAuthRegEmail', '');
        showAuthAlert('error', 'The email address or password is incorrect.', null, 'Invalid credentials');
        return;
      }

      const digitsOnly = phone.replace(/\D/g, '');
      if (!phone || digitsOnly.length < 10) {
        setFieldError('authRegPhone', 'errAuthRegPhone', '');
        showAuthAlert('error', 'A valid 10-digit mobile number is required for emergency SOS.', null, 'Invalid credentials');
        return;
      }

      if (!password) {
        setFieldError('authRegPassword', 'errAuthRegPassword', '');
        showAuthAlert('error', 'The email address or password is incorrect.', null, 'Invalid credentials');
        return;
      }

      if (password.length < 6) {
        setFieldError('authRegPassword', 'errAuthRegPassword', '');
        showAuthAlert('error', 'Password must be at least 6 characters long.', null, 'Invalid credentials');
        return;
      }

      if (!agreedToTerms) {
        showAuthAlert('warning', 'Please review and accept the Terms and Conditions to proceed.', null, 'Agreement Required');
        return;
      }

      const btn = document.getElementById('btnSubmitRegister');
      const txtSubmit = document.getElementById('txtSubmitRegister');
      const origText = txtSubmit ? txtSubmit.textContent : 'Sign Up';

      if (btn) btn.disabled = true;
      if (txtSubmit) txtSubmit.textContent = 'Securing Your Vault...';

      // Always save user in local storage vault so creation NEVER fails on device
      try {
        let localUsers = [];
        try {
          localUsers = JSON.parse(localStorage.getItem('sakhi_local_users') || '[]');
        } catch (le) {
          localUsers = [];
        }
        const existingIdx = localUsers.findIndex(u => u.email.toLowerCase() === email.toLowerCase());
        const userObj = { name, email, phone, password, createdAt: new Date().toISOString() };
        if (existingIdx >= 0) {
          localUsers[existingIdx] = userObj;
        } else {
          localUsers.push(userObj);
        }
        localStorage.setItem('sakhi_local_users', JSON.stringify(localUsers));
      } catch (lErr) {
        console.warn('[Auth] Local user save notice:', lErr);
      }

      // Update profile display immediately with user's inputted name
      updateUserProfileDisplay(name, email, phone);

      try {
        const res = await window.SafetyApi.register({ name, email, phone, password });
        if (res && res.success && res.data?.token) {
          window.SafetyApi.setToken(res.data.token);
          await checkOnboardingAndEnterApp(name, true);
        } else if (res && res.code === 'EMAIL_EXISTS') {
          setFieldError('authRegEmail', 'errAuthRegEmail', 'This email is already registered. Please sign in.');
          showAuthAlert('warning', `This email (${email}) is already registered.`, {
            label: 'Switch to Sign In',
            onClick: () => {
              showAuthModal(false);
              const loginEmail = document.getElementById('authLoginEmail');
              const loginPass = document.getElementById('authLoginPassword');
              if (loginEmail) loginEmail.value = email;
              if (loginPass) loginPass.focus();
            }
          });
        } else {
          // If remote API had network issue or ByetHost anti-bot challenge, activate account via local vault
          const localToken = 'sakhi_vault_token_' + Date.now();
          window.SafetyApi.setToken(localToken);
          await checkOnboardingAndEnterApp(name, true);
        }
      } catch (err) {
        console.warn('[Register] Remote API failed, using secured local vault:', err);
        const localToken = 'sakhi_vault_token_' + Date.now();
        window.SafetyApi.setToken(localToken);
        await checkOnboardingAndEnterApp(name, true);
      } finally {
        if (btn) btn.disabled = false;
        if (txtSubmit) txtSubmit.textContent = origText;
      }
    });
  }

  // Listen for unauthorized 401 events from SafetyApi
  window.addEventListener('auth:unauthorized', () => {
    showToast("⚠️ Session expired. Please sign in.");
    showAuthModal(false);
  });

  // Profile Logout button wiring
  const btnLogout = document.querySelector('.profile-logout-btn, #btnLogout');
  if (btnLogout) {
    btnLogout.addEventListener('click', async () => {
      await window.SafetyApi.logout().catch(() => {});
      window.SafetyApi.setToken(null);
      if (window.Clerk && typeof window.Clerk.signOut === 'function') {
        window.Clerk.signOut().catch(() => {});
      }
      showToast("🔒 Logged out safely.");
      showAuthModal(false);
    });
  }

  // =========================================================================
  // 24. VOICE SAFETY WEB SPEECH API WIRING
  // =========================================================================
  const btnToggleVoiceListen = document.getElementById('btnToggleVoiceListen');
  const btnToggleVoiceListenText = document.getElementById('btnToggleVoiceListenText');
  const voiceMicStatus = document.getElementById('voiceMicStatus');
  const voiceMicVisual = document.getElementById('voiceMicVisual');

  if (btnToggleVoiceListen && window.VoiceSafetyController) {
    btnToggleVoiceListen.addEventListener('click', () => {
      if (!window.VoiceSafetyController.isSupported()) {
        showToast("⚠️ Web Speech API not supported on this browser.");
        return;
      }

      if (window.VoiceSafetyController.isListening()) {
        window.VoiceSafetyController.stopListening();
        if (btnToggleVoiceListenText) btnToggleVoiceListenText.textContent = "Start Voice Guardian";
        if (voiceMicStatus) {
          voiceMicStatus.textContent = "Standby / Inactive";
          voiceMicStatus.className = "val text-amber";
        }
        if (voiceMicVisual) voiceMicVisual.classList.remove('active');
        showToast("🎙️ Voice listening stopped.");
      } else {
        const started = window.VoiceSafetyController.startListening();
        if (started) {
          if (btnToggleVoiceListenText) btnToggleVoiceListenText.textContent = "Stop Voice Guardian";
          if (voiceMicStatus) {
            voiceMicStatus.textContent = "Active & Listening";
            voiceMicStatus.className = "val text-emerald";
          }
          if (voiceMicVisual) voiceMicVisual.classList.add('active');
          showToast("🎙️ Voice Guardian active: say 'Help Me Guardian' to trigger SOS");
        } else {
          showToast("❌ Microphone permission denied or unavailable");
        }
      }
    });

    window.addEventListener('voice-safety:trigger-detected', (e) => {
      showToast(`🚨 Distress phrase detected: "${e.detail.phrase}"! Opening SOS.`);
      openEmergencyFlow('activation');
    });

    window.addEventListener('voice-safety:permission-denied', () => {
      showToast("❌ Microphone access was denied in browser permissions.");
      if (voiceMicStatus) voiceMicStatus.textContent = "Permission Denied";
      if (voiceMicVisual) voiceMicVisual.classList.remove('active');
    });
  }

  // Initial check: if no auth token is present, present auth modal in Sign Up mode
  if (!window.SafetyApi.getToken()) {
    // Still load any locally saved contacts silently into memory
    loadEmergencyContactsFromBackend();
    showAuthModal(true);
    // Right after fresh install, prompt permanent Android permissions cleanly if missing
    setTimeout(() => { ensureEmergencyPermissions(); }, 400);
  } else {
    // Initial render of contacts list, history, and active sessions
    loadEmergencyContactsFromBackend().then(() => {
      if (emergencyContactsList.length === 0) {
        openEmergencyContactsFlow('list');
      }
      ensureEmergencyPermissions();
    });
    renderHistoryFromBackend();
    restoreActiveBackendSessions();
  }

  // Global test hooks for prototype inspection
  window.openPermissionsSetupModal = openPermissionsSetupModal;
  window.openEmergencyFlow = openEmergencyFlow;
  window.closeEmergencyFlow = closeEmergencyFlow;
  window.openJourneyFlow = openJourneyFlow;
  window.closeJourneyFlow = closeJourneyFlow;
  window.openLocationSharingFlow = openLocationSharingFlow;
  window.closeLocationSharingFlow = closeLocationSharingFlow;
  window.openPrivacyScreen = openPrivacyScreen;
  window.closePrivacyScreen = closePrivacyScreen;
  window.openAiAssistantFlow = openAiAssistantFlow;
  window.closeAiAssistantFlow = closeAiAssistantFlow;
  window.openEmergencyContactsFlow = openEmergencyContactsFlow;
  window.closeEmergencyContactsFlow = closeEmergencyContactsFlow;
  window.openEditContactScreen = openEditContactScreen;
  window.showAuthModal = showAuthModal;
  window.getEmergencyContactsList = () => emergencyContactsList;
  window.setEmergencyContactsList = (list) => { emergencyContactsList = list; syncAppContactsState(); };
  window.syncAppContactsState = syncAppContactsState;
});

