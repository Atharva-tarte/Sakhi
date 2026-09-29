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
  function startActivationCountdown() {
    stopActivationCountdown();
    activationRemainingMs = ACTIVATION_TOTAL_MS;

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
  function transitionToSosActive() {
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
    showToast("🚨 SOS ACTIVE: Live location & alerts dispatched to chosen contacts");
  }

  function startElapsedTimer() {
    stopElapsedTimer();
    emergencyElapsedSeconds = 42; // Start from reference 00:42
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
    if (drawerEmergencyDetails) {
      drawerEmergencyDetails.classList.add('active');
    }
  };

  if (btnSosViewDetails) btnSosViewDetails.addEventListener('click', openDetailsHandler);
  if (cardActiveCalls) cardActiveCalls.addEventListener('click', openDetailsHandler);
  if (cardActiveSms) cardActiveSms.addEventListener('click', openDetailsHandler);
  if (cardActiveNotifs) cardActiveNotifs.addEventListener('click', openDetailsHandler);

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
      stopElapsedTimer();

      if (resolvedDurationText) {
        resolvedDurationText.textContent = formatTime(emergencyElapsedSeconds);
      }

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
  let currentEstimatedTime = "32 min";
  let currentEtaTime = "18 min";
  let currentTrustedContact = "Mother";

  function updateJourneyUI() {
    if (journeyDestVal) journeyDestVal.textContent = currentDestination;
    if (setupEstimatedDuration) setupEstimatedDuration.textContent = currentEstimatedTime;
    if (setupTrustedContactName) setupTrustedContactName.textContent = currentTrustedContact;
    if (activeEtaDuration) activeEtaDuration.textContent = currentEtaTime;
    if (activeSharingWithName) activeSharingWithName.textContent = currentTrustedContact;
    if (activeDestinationName) activeDestinationName.textContent = currentDestination;
    if (completedDuration) completedDuration.textContent = currentEstimatedTime;
    if (completedDestination) completedDestination.textContent = currentDestination;
    if (completedContact) completedContact.textContent = `${currentTrustedContact} (Notified)`;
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
    if (sheetSelectDestination) sheetSelectDestination.classList.remove('active');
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
      if (sheetSelectDestination) sheetSelectDestination.classList.add('active');
    });
  }

  if (btnCloseDestSheet) {
    btnCloseDestSheet.addEventListener('click', () => {
      if (sheetSelectDestination) sheetSelectDestination.classList.remove('active');
    });
  }

  if (sheetSelectDestination) {
    sheetSelectDestination.addEventListener('click', (e) => {
      if (e.target === sheetSelectDestination) {
        sheetSelectDestination.classList.remove('active');
      }
    });

    sheetSelectDestination.querySelectorAll('.dest-option-item').forEach(btn => {
      btn.addEventListener('click', () => {
        sheetSelectDestination.querySelectorAll('.dest-option-item').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentDestination = btn.getAttribute('data-dest');
        currentEstimatedTime = btn.getAttribute('data-time') || "32 min";
        currentEtaTime = btn.getAttribute('data-eta') || "18 min";
        updateJourneyUI();
        sheetSelectDestination.classList.remove('active');
        showToast(`📍 Destination set to ${currentDestination}`);
      });
    });
  }

  // Trusted Contact Selector Drawer
  if (btnSelectTrustedContact) {
    btnSelectTrustedContact.addEventListener('click', () => {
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

    sheetSelectContact.querySelectorAll('.contact-select-item').forEach(btn => {
      btn.addEventListener('click', () => {
        sheetSelectContact.querySelectorAll('.contact-select-item').forEach(b => {
          b.classList.remove('active');
          const radio = b.querySelector('.contact-select-radio');
          if (radio) radio.textContent = '○';
        });
        btn.classList.add('active');
        const radio = btn.querySelector('.contact-select-radio');
        if (radio) radio.textContent = '●';
        currentTrustedContact = btn.getAttribute('data-name');
        updateJourneyUI();
        sheetSelectContact.classList.remove('active');
        showToast(`🛡️ Journey sharing contact set to ${currentTrustedContact}`);
      });
    });
  }

  // Start Journey Button -> Transition to State B: Journey Active
  if (btnStartJourney) {
    btnStartJourney.addEventListener('click', () => {
      if (screenJourneySetup) screenJourneySetup.classList.remove('active');
      if (screenJourneyActive) screenJourneyActive.classList.add('active');
      updateJourneyUI();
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
    cardEmergencyContacts.addEventListener('click', () => openDrawer(drawerContacts));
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
  if (btnStartTimer) {
    btnStartTimer.addEventListener('click', () => {
      showToast("⏱️ Safety countdown started! Check-in scheduled.");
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

  // Contact dictionary and initial selection (Mother + Father selected, Best friend unselected)
  const locShareContacts = [
    { id: 'mother', name: 'Mother', initial: 'M' },
    { id: 'father', name: 'Father', initial: 'F' },
    { id: 'bestfriend', name: 'Best friend', initial: 'B' }
  ];

  let selectedLocShareContacts = new Set(['mother', 'father']);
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
      renderSetupContactCards();
    }
  }

  function closeLocationSharingFlow() {
    if (!locationSharingContainer) return;
    locationSharingContainer.classList.remove('open');
    locationSharingContainer.setAttribute('aria-hidden', 'true');
    if (modalStopSharingConfirm) modalStopSharingConfirm.classList.remove('active');
  }

  function renderSetupContactCards() {
    if (!locShareContactsList) return;
    const cards = locShareContactsList.querySelectorAll('.locshare-contact-card');
    cards.forEach(card => {
      const contactId = card.getAttribute('data-contact-id');
      const isSelected = selectedLocShareContacts.has(contactId);
      card.classList.toggle('selected', isSelected);
      const checkbox = card.querySelector('.locshare-checkbox');
      if (checkbox) checkbox.classList.toggle('checked', isSelected);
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

  function renderActiveLocationSharing() {
    // 1. Render chips
    if (activeSharedChipsContainer) {
      activeSharedChipsContainer.innerHTML = '';
      locShareContacts.forEach(contact => {
        if (selectedLocShareContacts.has(contact.id)) {
          const chip = document.createElement('span');
          chip.className = 'shared-chip';
          chip.innerHTML = `
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
              <circle cx="12" cy="7" r="4"></circle>
            </svg>
            <span>${contact.name}</span>
          `;
          activeSharedChipsContainer.appendChild(chip);
        }
      });
    }

    // 2. Update map markers (Per Section 12: Mother is primary visible contact marker matching reference image)
    const showMother = selectedLocShareContacts.has('mother');
    const showFather = !showMother && selectedLocShareContacts.has('father');
    const showBestFriend = !showMother && !showFather && selectedLocShareContacts.has('bestfriend');

    if (markerContactMother) {
      markerContactMother.style.display = showMother ? 'flex' : 'none';
    }
    if (markerContactFather) {
      markerContactFather.style.display = showFather ? 'flex' : 'none';
    }
    if (markerContactBestFriend) {
      markerContactBestFriend.style.display = showBestFriend ? 'flex' : 'none';
    }

    // 3. Update duration
    if (locShareDurationText) {
      locShareDurationText.textContent = `Sharing for ${locSharingElapsedMinutes} min`;
    }
  }

  // Contact list click listeners
  if (locShareContactsList) {
    locShareContactsList.querySelectorAll('.locshare-contact-card').forEach(card => {
      card.addEventListener('click', () => {
        const contactId = card.getAttribute('data-contact-id');
        if (contactId) toggleLocShareContact(contactId);
      });
    });
  }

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

      const names = Array.from(selectedLocShareContacts).map(id => {
        const c = locShareContacts.find(item => item.id === id);
        return c ? c.name : id;
      }).join(', ');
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

  // Toggle: Location Privacy (Initial ON)
  if (toggleLocationPrivacy) {
    toggleLocationPrivacy.addEventListener('click', () => {
      const isNowActive = toggleLocationPrivacy.classList.toggle('active');
      toggleLocationPrivacy.setAttribute('aria-checked', isNowActive ? 'true' : 'false');
      showToast(isNowActive 
        ? "🛡️ Location privacy enabled: Only during safety/emergency modes" 
        : "⚠️ Location privacy disabled: Standard continuous location tracking");
    });
  }

  // Toggle: Location History (Initial OFF)
  if (toggleLocationHistory) {
    toggleLocationHistory.addEventListener('click', () => {
      const isNowActive = toggleLocationHistory.classList.toggle('active');
      toggleLocationHistory.setAttribute('aria-checked', isNowActive ? 'true' : 'false');
      showToast(isNowActive 
        ? "🗺️ Route history recording enabled" 
        : "🔒 Route history cleared & disabled");
    });
  }

  // Interactive Profile Rows
  if (cardUserProfile) {
    cardUserProfile.addEventListener('click', () => showToast("Account: Atharva (Verified Guardian User)"));
  }
  if (rowSosSettings) {
    rowSosSettings.addEventListener('click', () => showToast("SOS Settings: 2.0s hold, auto audio record"));
  }
  if (rowAlertPreferences) {
    rowAlertPreferences.addEventListener('click', () => showToast("Alert preferences: SMS, Siren, and Live GPS push"));
  }
  if (rowVoiceSafety) {
    rowVoiceSafety.addEventListener('click', () => showToast("Voice safety: Keyword 'Help me' recognition active"));
  }
  if (rowNotifications) {
    rowNotifications.addEventListener('click', () => showToast("Notifications: Safety check-ins & critical alerts active"));
  }
  if (rowHelpSupport) {
    rowHelpSupport.addEventListener('click', () => showToast("Help & Support: 24/7 Women Helpline 1091 / Emergency 112"));
  }

  // Interactive Privacy Cards
  if (cardPermissions) {
    cardPermissions.addEventListener('click', () => showToast("App permissions: Location (Precise), Contacts, Mic (Granted)"));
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
    btnConfirmDeleteData.addEventListener('click', () => {
      if (modalDeleteDataConfirm) modalDeleteDataConfirm.classList.remove('active');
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
    if (chatAiResponseText) {
      chatAiResponseText.textContent = "I hear you. Remember you are in control. Here are recommended safety measures:";
    }
  }

  // Chat State Input & Send Button
  function sendChatMsg() {
    if (!inputAiChat) return;
    const text = inputAiChat.value.trim();
    if (!text) return;

    // Append new bubble row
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
        Understood. Please stay in a well-lit location, keep your phone unlocked, and reach out to someone you trust if you feel uneasy.
      </p>
    `;

    if (aiChatThreadContainer) {
      aiChatThreadContainer.appendChild(userRow);
      aiChatThreadContainer.appendChild(aiCard);
      aiChatThreadContainer.scrollTop = aiChatThreadContainer.scrollHeight;
    }

    inputAiChat.value = '';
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

  // Global test hooks for prototype inspection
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
});
