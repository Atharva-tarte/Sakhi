/**
 * AI-Based Women Safety and Security Alert System
 * Journey Mode - Real Address Geocoding, Map Pin Selection & Saved Places Manager
 */

(function () {
  'use strict';

  const SAVED_PLACES_KEY = 'sakhi_journey_saved_places_v1';
  const RECENT_PLACES_KEY = 'sakhi_journey_recent_places_v1';

  const CATEGORY_ICONS = {
    residential: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2" ry="2"></rect><path d="M9 22v-4h6v4"></path></svg>`,
    home: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>`,
    custom: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>`
  };

  function loadStoredPlaces(key) {
    try {
      const raw = localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveStoredPlaces(key, items) {
    try {
      localStorage.setItem(key, JSON.stringify(items));
    } catch (_) {}
  }

  function escapeHTML(str) {
    if (!str) return '';
    return String(str).replace(/[&<>'"]/g, tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag));
  }

  function highlightMatch(text, query) {
    if (!query || !query.trim()) return escapeHTML(text);
    const escapedText = escapeHTML(text);
    const escapedQuery = escapeHTML(query.trim());
    const safeRegexQuery = escapedQuery.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');
    const regex = new RegExp(`(${safeRegexQuery})`, 'gi');
    return escapedText.replace(regex, '<mark class="dest-match-highlight">$1</mark>');
  }

  function estimateDistanceAndEta(destCoords) {
    const pos = window.locationService && window.locationService.lastPosition;
    if (!pos || !Array.isArray(destCoords) || destCoords.length < 2) {
      return { distance: 'Live route', time: '-- min', eta: '-- min' };
    }
    const meters = window.SafetyLocationService.calculateDistanceMeters(
      pos.latitude,
      pos.longitude,
      destCoords[1],
      destCoords[0]
    );
    const km = meters / 1000;
    const distanceStr = km < 1 ? `${Math.round(meters)} m` : `${km.toFixed(1)} km`;
    const mins = Math.max(2, Math.round((km / 24) * 60));
    return {
      distance: distanceStr,
      time: `${mins} min`,
      eta: `${mins} min`
    };
  }

  class JourneyPlacesManager {
    constructor() {
      this.selectedPlace = null;
      this.currentSearchText = '';
      this.debounceTimer = null;
      this.liveGeocodeResults = [];
      this.savedPlaces = loadStoredPlaces(SAVED_PLACES_KEY);
      this.recentPlaces = loadStoredPlaces(RECENT_PLACES_KEY);

      this.sheetEl = null;
      this.searchInput = null;
      this.clearBtn = null;
      this.listContainer = null;
      this.loadingIndicator = null;
      this.onPlaceSelectedCallback = null;
      this.onPickOnMapCallback = null;
    }

    init(options = {}) {
      this.sheetEl = document.getElementById('sheetSelectDestination');
      this.searchInput = document.getElementById('inputDestSearch');
      this.clearBtn = document.getElementById('btnDestSearchClear');
      this.listContainer = document.getElementById('destOptionsListContainer');
      this.loadingIndicator = document.getElementById('destSearchLoadingBar');
      this.onPlaceSelectedCallback = options.onSelect || null;
      this.onPickOnMapCallback = options.onPickOnMap || null;

      if (!this.sheetEl || !this.searchInput || !this.listContainer) {
        return;
      }

      this._bindEvents();
      this.render();
    }

    _bindEvents() {
      const btnPickOnMap = document.getElementById('btnJourneyPickOnMap');
      if (btnPickOnMap) {
        btnPickOnMap.addEventListener('click', () => {
          this.closeSheet();
          if (typeof this.onPickOnMapCallback === 'function') {
            this.onPickOnMapCallback();
          }
        });
      }

      this.searchInput.addEventListener('input', (e) => {
        const value = e.target.value;
        this.currentSearchText = value;

        if (this.clearBtn) {
          this.clearBtn.style.display = value.trim().length > 0 ? 'flex' : 'none';
        }

        clearTimeout(this.debounceTimer);
        if (!value.trim()) {
          this.liveGeocodeResults = [];
          if (this.loadingIndicator) this.loadingIndicator.classList.remove('loading');
          this.render();
          return;
        }

        if (this.loadingIndicator) {
          this.loadingIndicator.classList.add('loading');
        }

        // Render typed destination option immediately while live geocoding runs in background
        this.render();

        this.debounceTimer = setTimeout(() => {
          this._searchAddressOnlineAndLocal(value.trim());
        }, 280);
      });

      if (this.clearBtn) {
        this.clearBtn.addEventListener('click', () => {
          this.clearSearch();
          this.searchInput.focus();
        });
      }

      this.searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const firstOption = this.listContainer.querySelector('.dest-option-item');
          if (firstOption) {
            firstOption.click();
          } else if (this.currentSearchText.trim()) {
            this.selectCustomPlace(this.currentSearchText.trim());
          }
        }
      });
    }

    async _searchAddressOnlineAndLocal(query) {
      try {
        const controller = new AbortController();
        const tid = setTimeout(() => controller.abort(), 4500);
        const pos = window.locationService && window.locationService.lastPosition;
        let viewboxParam = '';
        if (pos && pos.longitude != null && pos.latitude != null) {
          const d = 0.6;
          viewboxParam = `&viewbox=${pos.longitude - d},${pos.latitude + d},${pos.longitude + d},${pos.latitude - d}`;
        }
        const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6${viewboxParam}&q=${encodeURIComponent(query)}`;
        const res = await fetch(url, { signal: controller.signal, headers: { 'Accept': 'application/json' } });
        clearTimeout(tid);

        if (res.ok) {
          const rows = await res.json();
          if (Array.isArray(rows) && query === (this.currentSearchText || '').trim()) {
            this.liveGeocodeResults = rows.map(r => {
              const coords = [parseFloat(r.lon), parseFloat(r.lat)];
              const est = estimateDistanceAndEta(coords);
              const shortName = r.name || (r.display_name ? r.display_name.split(',')[0].trim() : query);
              return {
                id: 'nom_' + String(r.place_id),
                name: shortName,
                address: r.display_name || shortName,
                distance: est.distance,
                time: est.time,
                eta: est.eta,
                category: 'custom',
                coordinates: coords
              };
            });
          }
        }
      } catch (_) {
        // Silent offline fallback: user still has recent/saved match & custom address option
      } finally {
        if (this.loadingIndicator) {
          this.loadingIndicator.classList.remove('loading');
        }
        this.render();
      }
    }

    clearSearch() {
      this.currentSearchText = '';
      this.liveGeocodeResults = [];
      if (this.searchInput) this.searchInput.value = '';
      if (this.clearBtn) this.clearBtn.style.display = 'none';
      if (this.loadingIndicator) this.loadingIndicator.classList.remove('loading');
      this.render();
    }

    render() {
      if (!this.listContainer) return;
      const query = (this.currentSearchText || '').trim();

      if (!query) {
        let html = '';

        if (this.recentPlaces.length > 0) {
          html += `<div class="dest-section-header recent" role="heading" aria-level="4">
            <span>RECENT DESTINATIONS</span>
          </div>`;
          this.recentPlaces.slice(0, 5).forEach(place => {
            html += this._renderPlaceItemHTML(place, '');
          });
        }

        if (this.savedPlaces.length > 0) {
          html += `<div class="dest-section-header" role="heading" aria-level="4">
            <span>SAVED PLACES</span>
          </div>`;
          this.savedPlaces.forEach(place => {
            html += this._renderPlaceItemHTML(place, '');
          });
        }

        if (!html) {
          html = `<div class="dest-empty-state">
            <h4>Search or Pin Your Destination</h4>
            <p>Type any address or landmark above, or tap <strong>Select Destination Directly on Map</strong> to drop a destination pin.</p>
          </div>`;
        }

        this.listContainer.innerHTML = html;
        this._attachItemClickListeners();
        return;
      }

      const escapedQuery = escapeHTML(query);
      let html = `<div class="dest-custom-destination-wrapper">
        <button type="button" class="dest-option-item dest-custom-option" data-custom-query="${escapedQuery}" aria-label="Use ${escapedQuery} as destination">
          <div class="dest-icon-container category-custom">
            ${CATEGORY_ICONS.custom}
          </div>
          <div class="dest-meta">
            <strong class="dest-custom-title">Use &ldquo;<span class="dest-custom-highlight">${escapedQuery}</span>&rdquo; as destination</strong>
            <span class="dest-custom-sub">Set typed address manually</span>
          </div>
          <span class="dest-custom-action-badge">Select</span>
        </button>
      </div>`;

      const combinedResults = this.liveGeocodeResults.length > 0
        ? this.liveGeocodeResults
        : this.recentPlaces.filter(p =>
            p.name.toLowerCase().includes(query.toLowerCase()) ||
            (p.address || '').toLowerCase().includes(query.toLowerCase())
          );

      if (combinedResults.length > 0) {
        html += `<div class="dest-section-header" role="heading" aria-level="4">
          <span>ADDRESS RESULTS (${combinedResults.length})</span>
        </div>`;
        combinedResults.forEach(place => {
          html += this._renderPlaceItemHTML(place, query);
        });
      }

      this.listContainer.innerHTML = html;
      this._attachItemClickListeners();
    }

    _renderPlaceItemHTML(place, query) {
      const isSelected = this.selectedPlace && (this.selectedPlace.name.toLowerCase() === (place.name || '').toLowerCase());
      const activeClass = isSelected ? 'active' : '';
      const category = place.category || 'custom';
      const iconSVG = CATEGORY_ICONS[category] || CATEGORY_ICONS.custom;

      const highlightedName = highlightMatch(place.name, query);
      const addrSub = [place.address, place.distance].filter(Boolean).join(' • ');
      const highlightedAddress = highlightMatch(addrSub, query);

      return `
        <button type="button" class="dest-option-item ${activeClass}" 
                data-place-id="${escapeHTML(place.id || '')}"
                data-dest="${escapeHTML(place.name)}" 
                data-address="${escapeHTML(place.address || '')}"
                data-distance="${escapeHTML(place.distance || '')}"
                data-time="${escapeHTML(place.time || '-- min')}" 
                data-eta="${escapeHTML(place.eta || '-- min')}"
                data-category="${escapeHTML(category)}"
                data-coords="${place.coordinates ? JSON.stringify(place.coordinates) : ''}"
                role="option"
                aria-selected="${isSelected ? 'true' : 'false'}">
          <div class="dest-icon-container category-${category}">
            ${iconSVG}
          </div>
          <div class="dest-meta">
            <strong>${highlightedName}</strong>
            <span>${highlightedAddress}</span>
          </div>
          <span class="dest-check" aria-hidden="true">✓</span>
        </button>
      `;
    }

    _attachItemClickListeners() {
      this.listContainer.querySelectorAll('.dest-option-item:not(.dest-custom-option)').forEach(item => {
        item.addEventListener('click', () => {
          let coords = null;
          try {
            const raw = item.getAttribute('data-coords');
            if (raw) coords = JSON.parse(raw);
          } catch (_) {}

          const place = {
            id: item.getAttribute('data-place-id'),
            name: item.getAttribute('data-dest'),
            address: item.getAttribute('data-address'),
            distance: item.getAttribute('data-distance'),
            time: item.getAttribute('data-time'),
            eta: item.getAttribute('data-eta'),
            category: item.getAttribute('data-category'),
            coordinates: coords
          };
          this.selectPlace(place);
        });
      });

      const customBtn = this.listContainer.querySelector('.dest-custom-option');
      if (customBtn) {
        customBtn.addEventListener('click', () => {
          const customName = customBtn.getAttribute('data-custom-query');
          this.selectCustomPlace(customName);
        });
      }
    }

    selectPlace(place) {
      this.selectedPlace = place;
      this._addToRecent(place);
      if (typeof this.onPlaceSelectedCallback === 'function') {
        this.onPlaceSelectedCallback(place);
      }
      this.closeSheet();
    }

    async selectCustomPlace(customText) {
      if (!customText || !customText.trim()) return;
      const cleanName = customText.trim();
      let coords = (this.liveGeocodeResults && this.liveGeocodeResults[0]?.coordinates) ? this.liveGeocodeResults[0].coordinates : null;

      // Quick bounded geocode lookup if not already resolved from live search
      if (!coords) {
        try {
          const controller = new AbortController();
          const tid = setTimeout(() => controller.abort(), 1200);
          const res = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(cleanName)}`, { signal: controller.signal });
          clearTimeout(tid);
          if (res.ok) {
            const rows = await res.json();
            if (Array.isArray(rows) && rows[0]) {
              coords = [parseFloat(rows[0].lon), parseFloat(rows[0].lat)];
            }
          }
        } catch (_) {}
      }

      if (!coords) {
        const pos = window.locationService && window.locationService.lastPosition;
        if (pos) {
          coords = [pos.longitude + 0.015, pos.latitude + 0.01];
        }
      }

      const est = estimateDistanceAndEta(coords);
      this.selectPlace({
        id: `custom_${Date.now()}`,
        name: cleanName,
        address: 'Custom destination',
        distance: est.distance,
        time: est.time,
        eta: est.eta,
        category: 'custom',
        coordinates: coords
      });
    }

    _addToRecent(place) {
      if (!place || !place.name) return;
      this.recentPlaces = this.recentPlaces.filter(p => p.name.toLowerCase() !== place.name.toLowerCase());
      this.recentPlaces.unshift({ ...place, isRecent: true });
      if (this.recentPlaces.length > 6) {
        this.recentPlaces = this.recentPlaces.slice(0, 6);
      }
      saveStoredPlaces(RECENT_PLACES_KEY, this.recentPlaces);
    }

    openSheet() {
      if (!this.sheetEl) return;
      this.sheetEl.classList.add('active');
      this.clearSearch();
      this.render();
    }

    closeSheet() {
      if (!this.sheetEl) return;
      this.sheetEl.classList.remove('active');
      if (this.searchInput) this.searchInput.blur();
    }
  }

  window.JourneyPlacesManager = JourneyPlacesManager;
  window.journeyPlacesManager = new JourneyPlacesManager();
})();
