/**
 * Women Safety & Security Alert System — Frontend Prototype Controller
 * UI/UX Presentation & Client-side Interaction Simulation
 */

document.addEventListener('DOMContentLoaded', () => {
  // DOM References
  const sosButton = document.getElementById('sosButton');
  const sosProgressBar = document.getElementById('sosProgressBar');
  const modalSosAlert = document.getElementById('modalSosAlert');
  const btnCancelSos = document.getElementById('btnCancelSos');
  const btnConfirmSos = document.getElementById('btnConfirmSos');
  const sosCountdown = document.getElementById('sosCountdown');
  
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
  // 1. SOS BUTTON "HOLD TO ALERT" INTERACTIVE SYSTEM
  // =========================================================================
  let holdTimer = null;
  let holdProgress = 0;
  let countdownInterval = null;
  const HOLD_DURATION_MS = 1800; // 1.8 seconds hold to trigger
  const circumference = 515; // 2 * Math.PI * 82

  function updateProgress(percent) {
    if (!sosProgressBar) return;
    const offset = circumference - (percent / 100) * circumference;
    sosProgressBar.style.strokeDashoffset = offset;
  }

  function startHold() {
    holdProgress = 0;
    sosButton.classList.add('holding');
    const startTime = Date.now();

    holdTimer = setInterval(() => {
      const elapsed = Date.now() - startTime;
      holdProgress = Math.min((elapsed / HOLD_DURATION_MS) * 100, 100);
      updateProgress(holdProgress);

      if (holdProgress >= 100) {
        clearInterval(holdTimer);
        holdTimer = null;
        sosButton.classList.remove('holding');
        updateProgress(0);
        triggerSosEmergencyModal();
      }
    }, 25);
  }

  function cancelHold() {
    if (holdTimer) {
      clearInterval(holdTimer);
      holdTimer = null;
      if (holdProgress > 10 && holdProgress < 100) {
        showToast("Hold for 2 seconds to trigger emergency alert");
      }
    }
    holdProgress = 0;
    sosButton.classList.remove('holding');
    updateProgress(0);
  }

  if (sosButton) {
    // Mouse Events
    sosButton.addEventListener('mousedown', startHold);
    window.addEventListener('mouseup', cancelHold);

    // Touch Events
    sosButton.addEventListener('touchstart', (e) => {
      e.preventDefault();
      startHold();
    }, { passive: false });
    window.addEventListener('touchend', cancelHold);
    window.addEventListener('touchcancel', cancelHold);

    // Click fallback for quick feedback
    sosButton.addEventListener('click', (e) => {
      if (holdProgress < 100) {
        showToast("Press and hold for 2 seconds to alert");
      }
    });
  }

  // Trigger SOS Emergency Simulation Modal
  function triggerSosEmergencyModal() {
    if (!modalSosAlert) return;
    modalSosAlert.classList.add('active');
    
    let count = 5;
    sosCountdown.textContent = count;
    
    if (countdownInterval) clearInterval(countdownInterval);
    countdownInterval = setInterval(() => {
      count--;
      if (count <= 0) {
        clearInterval(countdownInterval);
        sosCountdown.textContent = "0";
        showToast("🚨 Simulated emergency alert dispatched to guardians & 112");
      } else {
        sosCountdown.textContent = count;
      }
    }, 1000);
  }

  if (btnCancelSos) {
    btnCancelSos.addEventListener('click', () => {
      if (countdownInterval) clearInterval(countdownInterval);
      modalSosAlert.classList.remove('active');
      showToast("✅ Emergency alert cancelled safely. You are protected.");
    });
  }

  if (btnConfirmSos) {
    btnConfirmSos.addEventListener('click', () => {
      if (countdownInterval) clearInterval(countdownInterval);
      modalSosAlert.classList.remove('active');
      showToast("🚨 Alert transmitted to 4 Guardians (Simulated Mode)");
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
  // 3. QUICK ACTIONS & TOP HEADER EVENTS
  // =========================================================================
  if (cardShareLocation) {
    cardShareLocation.addEventListener('click', () => openDrawer(drawerLocation));
  }

  if (cardSafetyTimer) {
    cardSafetyTimer.addEventListener('click', () => openDrawer(drawerTimer));
  }

  if (cardJourneyMode) {
    cardJourneyMode.addEventListener('click', () => openDrawer(drawerJourney));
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
    toolLocationSharing.addEventListener('click', () => openDrawer(drawerLocation));
  }

  if (toolJourneyMode) {
    toolJourneyMode.addEventListener('click', () => openDrawer(drawerJourney));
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

  if (cardSafetyCenterAi) {
    cardSafetyCenterAi.addEventListener('click', () => openDrawer(drawerAi));
  }

  if (btnSafetyCenterChatNow) {
    btnSafetyCenterChatNow.addEventListener('click', (e) => {
      e.stopPropagation();
      openDrawer(drawerAi);
    });
  }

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

  // AI Assistant Drawer Trigger
  if (cardAiAssistant) {
    cardAiAssistant.addEventListener('click', (e) => {
      openDrawer(drawerAi);
    });
  }
  if (btnChatNow) {
    btnChatNow.addEventListener('click', (e) => {
      e.stopPropagation();
      openDrawer(drawerAi);
    });
  }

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

  const btnStartJourney = document.getElementById('btnStartJourney');
  if (btnStartJourney) {
    btnStartJourney.addEventListener('click', () => {
      showToast("🚗 Monitored Journey Active: ETA 27 mins to Home");
      setTimeout(() => closeDrawer(drawerJourney), 800);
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
});
