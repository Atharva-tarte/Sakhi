/**
 * Voice Safety Controller (Speech Recognition & Hands-Free Trigger)
 * AI-Based Women Safety & Security Alert System
 * 
 * Interacts with the W3C Web Speech API (SpeechRecognition / webkitSpeechRecognition)
 * to listen for distress phrases ("Help Me Guardian", "Emergency", "Emergency SOS")
 * and dispatch safety events.
 */

window.VoiceSafetyController = (function () {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition || null;

  let recognition = null;
  let isListening = false;
  let continuousMode = true;
  let userTriggerPhrases = ["help me guardian", "emergency", "emergency sos", "help me"];

  function isSupported() {
    return SpeechRecognition !== null;
  }

  function init() {
    if (!isSupported()) {
      console.warn('[VoiceSafety] Web Speech API not supported on this browser engine.');
      return false;
    }

    try {
      recognition = new SpeechRecognition();
      recognition.continuous = continuousMode;
      recognition.interimResults = true;
      recognition.lang = 'en-IN'; // Default to Indian English / international English

      recognition.onstart = function () {
        isListening = true;
        window.dispatchEvent(new CustomEvent('voice-safety:started'));
      };

      recognition.onend = function () {
        // If meant to keep listening, auto-restart unless manually stopped
        if (isListening && continuousMode) {
          try {
            recognition.start();
          } catch (e) {
            // Already active or denied
          }
        } else {
          isListening = false;
          window.dispatchEvent(new CustomEvent('voice-safety:stopped'));
        }
      };

      recognition.onerror = function (event) {
        console.warn('[VoiceSafety] Speech recognition error:', event.error);
        if (event.error === 'not-allowed') {
          isListening = false;
          window.dispatchEvent(new CustomEvent('voice-safety:permission-denied'));
        }
      };

      recognition.onresult = function (event) {
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const transcript = event.results[i][0].transcript.toLowerCase().trim();
          console.log('[VoiceSafety] Heard phrase:', transcript);

          for (const phrase of userTriggerPhrases) {
            if (transcript.includes(phrase)) {
              console.warn('[VoiceSafety] Distress wake phrase detected:', phrase);
              window.dispatchEvent(new CustomEvent('voice-safety:trigger-detected', {
                detail: { phrase, transcript, timestamp: Date.now() }
              }));
              break;
            }
          }
        }
      };

      return true;
    } catch (e) {
      console.error('[VoiceSafety] Failed to initialize recognition:', e);
      return false;
    }
  }

  function startListening() {
    if (!recognition) {
      const ok = init();
      if (!ok) return false;
    }

    try {
      isListening = true;
      recognition.start();
      return true;
    } catch (err) {
      console.warn('[VoiceSafety] Could not start speech recognition:', err);
      return false;
    }
  }

  function stopListening() {
    isListening = false;
    if (recognition) {
      try {
        recognition.stop();
      } catch (err) {
        // ignored
      }
    }
  }

  function setTriggerPhrase(phrase) {
    if (phrase && typeof phrase === 'string') {
      userTriggerPhrases = [phrase.toLowerCase().trim(), "emergency", "help me guardian"];
    }
  }

  return {
    isSupported,
    startListening,
    stopListening,
    isListening: () => isListening,
    setTriggerPhrase
  };
})();
