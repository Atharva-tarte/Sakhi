/**
 * AI-Based Women Safety and Security Alert System
 * Journey Mode - Places & Destination Search Manager
 * 
 * Features:
 * - Local mock places dataset (17 Pune-style locations across categories)
 * - Category-tinted modern SVG line icons (no emojis)
 * - Real-time case-insensitive search & filtering (name, address, category)
 * - 250ms debounced search with subtle shimmer/loading state
 * - Substring match highlighting (teal/bold)
 * - "Use '<typed text>' as destination" fallback option
 * - In-memory "Recent" destinations tracking
 * - Dynamic route preview SVG regeneration & dash-draw animation
 */

(function () {
  'use strict';

  // Category Icons (Modern SVG Line Icons)
  const CATEGORY_ICONS = {
    residential: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2" ry="2"></rect><path d="M9 22v-4h6v4"></path><path d="M8 6h.01"></path><path d="M16 6h.01"></path><path d="M12 6h.01"></path><path d="M12 10h.01"></path><path d="M12 14h.01"></path><path d="M16 10h.01"></path><path d="M16 14h.01"></path><path d="M8 10h.01"></path><path d="M8 14h.01"></path></svg>`,
    home: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>`,
    library: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path><line x1="9" y1="7" x2="15" y2="7"></line><line x1="9" y1="11" x2="13" y2="11"></line></svg>`,
    metro: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="15" rx="3"></rect><path d="M4 11h16"></path><path d="M12 3v8"></path><circle cx="8" cy="15" r="1"></circle><circle cx="16" cy="15" r="1"></circle><path d="M8 18l-3 4"></path><path d="M16 18l3 4"></path></svg>`,
    station: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="15" rx="3"></rect><path d="M4 11h16"></path><circle cx="8" cy="15" r="1"></circle><circle cx="16" cy="15" r="1"></circle><path d="M8 18l-3 4"></path><path d="M16 18l3 4"></path></svg>`,
    mall: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path><line x1="3" y1="6" x2="21" y2="6"></line><path d="M16 10a4 4 0 0 1-8 0"></path></svg>`,
    hospital: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="4"></rect><line x1="12" y1="8" x2="12" y2="16"></line><line x1="8" y1="12" x2="16" y2="12"></line></svg>`,
    college: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"></path><path d="M6 12v5c3 3 9 3 12 0v-5"></path></svg>`,
    park: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 20 17 4 17"></polygon><rect x="10.5" y="17" width="3" height="5"></rect></svg>`,
    police: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>`,
    restaurant: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8h1a4 4 0 0 1 0 8h-1"></path><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"></path><line x1="6" y1="1" x2="6" y2="4"></line><line x1="10" y1="1" x2="10" y2="4"></line><line x1="14" y1="1" x2="14" y2="4"></line></svg>`,
    custom: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>`
  };

  // 1. Saved Places (The 4 core places from design) with Pune coordinates [lng, lat]
  const SAVED_PLACES = [
    {
      id: 'saved_sunrise',
      name: 'Sunrise apartments',
      address: 'Main Street, Sector 4',
      distance: '8.4 km',
      category: 'residential',
      time: '32 min',
      eta: '18 min',
      coordinates: [73.8824, 18.5362], // Kalyani Nagar/Viman Nagar area
      isSaved: true
    },
    {
      id: 'saved_home',
      name: 'Home (Green Valley Apt)',
      address: 'Hill Road, Pune',
      distance: '6.2 km',
      category: 'home',
      time: '24 min',
      eta: '14 min',
      coordinates: [73.8291, 18.5089], // Kothrud/Hill area
      isSaved: true
    },
    {
      id: 'saved_library',
      name: 'City Center Library',
      address: 'University Road, Ganeshkhind',
      distance: '3.5 km',
      category: 'library',
      time: '15 min',
      eta: '9 min',
      coordinates: [73.8340, 18.5410], // SPPU / University Road
      isSaved: true
    },
    {
      id: 'saved_metro',
      name: 'Metro Station North',
      address: 'Transit Corridor, Civil Court',
      distance: '4.1 km',
      category: 'metro',
      time: '18 min',
      eta: '11 min',
      coordinates: [73.8560, 18.5300], // Civil Court Interchange
      isSaved: true
    }
  ];

  // 2. Initial Recent Places
  const INITIAL_RECENT_PLACES = [
    {
      id: 'recent_phoenix',
      name: 'Phoenix Marketcity',
      address: 'Viman Nagar, Pune',
      distance: '11.5 km',
      category: 'mall',
      time: '38 min',
      eta: '22 min',
      coordinates: [73.9168, 18.5621],
      isRecent: true
    },
    {
      id: 'recent_symbiosis',
      name: 'Symbiosis College Campus',
      address: 'SB Road, Shivajinagar',
      distance: '4.8 km',
      category: 'college',
      time: '19 min',
      eta: '12 min',
      coordinates: [73.8322, 18.5284],
      isRecent: true
    },
    {
      id: 'recent_ruby',
      name: 'Ruby Hall Clinic',
      address: 'Sassoon Road, Sangamvadi',
      distance: '5.2 km',
      category: 'hospital',
      time: '20 min',
      eta: '12 min',
      coordinates: [73.8763, 18.5312],
      isRecent: true
    }
  ];

  // 3. Searchable Pune Database
  const ALL_MOCK_PLACES = [
    ...SAVED_PLACES,
    ...INITIAL_RECENT_PLACES,
    {
      id: 'place_police_shiva',
      name: 'Shivajinagar Police Station',
      address: 'FC Road, Shivajinagar, Pune',
      distance: '2.8 km',
      category: 'police',
      time: '12 min',
      eta: '8 min',
      coordinates: [73.8512, 18.5305]
    },
    {
      id: 'place_deccan',
      name: 'Deccan Gymkhana & Sports Club',
      address: 'Prabhat Road, Deccan, Pune',
      distance: '3.2 km',
      category: 'park',
      time: '14 min',
      eta: '9 min',
      coordinates: [73.8398, 18.5165]
    },
    {
      id: 'place_amanora',
      name: 'Amanora Mall Town Centre',
      address: 'Hadapsar Bypass, Magarpatta, Pune',
      distance: '14.2 km',
      category: 'mall',
      time: '45 min',
      eta: '28 min',
      coordinates: [73.9317, 18.5083]
    },
    {
      id: 'place_railway',
      name: 'Pune Central Railway Station',
      address: 'Agarkar Nagar, Camp, Pune',
      distance: '6.0 km',
      category: 'station',
      time: '22 min',
      eta: '13 min',
      coordinates: [73.8744, 18.5289]
    },
    {
      id: 'place_fc_college',
      name: 'Fergusson College Main Gate',
      address: 'FC Road, Deccan, Pune',
      distance: '3.0 km',
      category: 'college',
      time: '13 min',
      eta: '8 min',
      coordinates: [73.8427, 18.5236]
    },
    {
      id: 'place_koregaon_park',
      name: 'Koregaon Park (Lane 5 Cafe Area)',
      address: 'North Main Road, KP, Pune',
      distance: '7.5 km',
      category: 'restaurant',
      time: '26 min',
      eta: '16 min',
      coordinates: [73.8943, 18.5381]
    },
    {
      id: 'place_kothrud',
      name: 'Kothrud Bus Stand',
      address: 'Paud Road, Kothrud, Pune',
      distance: '5.8 km',
      category: 'station',
      time: '22 min',
      eta: '14 min',
      coordinates: [73.8122, 18.5042]
    },
    {
      id: 'place_jehangir',
      name: 'Jehangir Hospital Emergency Gate',
      address: 'Near Pune Station, Sassoon Road',
      distance: '5.9 km',
      category: 'hospital',
      time: '21 min',
      eta: '13 min',
      coordinates: [73.8748, 18.5301]
    },
    {
      id: 'place_sarasbaug',
      name: 'Saras Baug & Peshwe Park',
      address: 'Sadashiv Peth, Swargate, Pune',
      distance: '4.4 km',
      category: 'park',
      time: '17 min',
      eta: '10 min',
      coordinates: [73.8540, 18.5015]
    },
    {
      id: 'place_social',
      name: 'FC Road Social & Cafe',
      address: 'FC Road, Deccan Gymkhana, Pune',
      distance: '3.1 km',
      category: 'restaurant',
      time: '14 min',
      eta: '9 min',
      coordinates: [73.8435, 18.5222]
    }
  ];

  // In-memory recent places (initialized with copy of INITIAL_RECENT_PLACES)
  let inMemoryRecentPlaces = [...INITIAL_RECENT_PLACES];

  /**
   * Helper: Escape HTML string to avoid XSS
   */
  function escapeHTML(str) {
    if (!str) return '';
    return str.replace(/[&<>'"]/g, tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag));
  }

  /**
   * Helper: Highlight matches in a string with teal span
   */
  function highlightMatch(text, query) {
    if (!query || !query.trim()) return escapeHTML(text);
    const escapedText = escapeHTML(text);
    const escapedQuery = escapeHTML(query.trim());
    // Safe regex for matching
    const safeRegexQuery = escapedQuery.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');
    const regex = new RegExp(`(${safeRegexQuery})`, 'gi');
    return escapedText.replace(regex, '<mark class="dest-match-highlight">$1</mark>');
  }

  /**
   * Filter places based on search text
   */
  function filterPlaces(query) {
    if (!query || !query.trim()) return [];
    const q = query.toLowerCase().trim();
    
    // Deduplicate against unique id
    const seen = new Set();
    const results = [];

    for (const place of ALL_MOCK_PLACES) {
      if (seen.has(place.id)) continue;
      const matchName = place.name.toLowerCase().includes(q);
      const matchAddress = place.address.toLowerCase().includes(q);
      const matchCategory = (place.category || '').toLowerCase().includes(q);

      if (matchName || matchAddress || matchCategory) {
        seen.add(place.id);
        results.push(place);
      }
    }
    return results;
  }

  /**
   * JourneyPlacesManager Object
   */
  class JourneyPlacesManager {
    constructor() {
      this.selectedPlace = SAVED_PLACES[0]; // Default: Sunrise apartments
      this.currentSearchText = '';
      this.debounceTimer = null;
      this.isSearching = false;
      this.sheetEl = null;
      this.searchInput = null;
      this.clearBtn = null;
      this.listContainer = null;
      this.loadingIndicator = null;
      this.onPlaceSelectedCallback = null;
    }

    init(options = {}) {
      this.sheetEl = document.getElementById('sheetSelectDestination');
      this.searchInput = document.getElementById('inputDestSearch');
      this.clearBtn = document.getElementById('btnDestSearchClear');
      this.listContainer = document.getElementById('destOptionsListContainer');
      this.loadingIndicator = document.getElementById('destSearchLoadingBar');
      this.onPlaceSelectedCallback = options.onSelect || null;

      if (!this.sheetEl || !this.searchInput || !this.listContainer) {
        console.warn('[JourneyPlacesManager] Elements not found, init aborted.');
        return;
      }

      this._bindEvents();
      this.render();
    }

    _bindEvents() {
      // Input typing with 250ms debounce
      this.searchInput.addEventListener('input', (e) => {
        const value = e.target.value;
        this.currentSearchText = value;

        // Toggle clear button
        if (this.clearBtn) {
          this.clearBtn.style.display = value.trim().length > 0 ? 'flex' : 'none';
        }

        // Show subtle shimmer/loading state during debounce
        if (this.loadingIndicator && value.trim().length > 0) {
          this.loadingIndicator.classList.add('loading');
        }

        clearTimeout(this.debounceTimer);
        this.debounceTimer = setTimeout(() => {
          if (this.loadingIndicator) {
            this.loadingIndicator.classList.remove('loading');
          }
          this.render();
        }, 220);
      });

      // Clear button
      if (this.clearBtn) {
        this.clearBtn.addEventListener('click', () => {
          this.clearSearch();
          this.searchInput.focus();
        });
      }

      // Enter key selects first result or custom typed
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

      // Handle keyboard scroll and expansion when focused
      this.searchInput.addEventListener('focus', () => {
        if (this.sheetEl) {
          this.sheetEl.classList.add('search-focused');
        }
      });

      this.searchInput.addEventListener('blur', () => {
        if (this.sheetEl) {
          this.sheetEl.classList.remove('search-focused');
        }
      });
    }

    clearSearch() {
      this.currentSearchText = '';
      if (this.searchInput) this.searchInput.value = '';
      if (this.clearBtn) this.clearBtn.style.display = 'none';
      if (this.loadingIndicator) this.loadingIndicator.classList.remove('loading');
      this.render();
    }

    /**
     * Render the sheet content based on state
     */
    render() {
      if (!this.listContainer) return;

      const query = (this.currentSearchText || '').trim();

      // State A: Empty search input -> Saved Places + Recent Destinations
      if (!query) {
        let html = '';

        // Section 1: Saved Places
        html += `<div class="dest-section-header" role="heading" aria-level="4">
          <span>SAVED PLACES</span>
        </div>`;

        SAVED_PLACES.forEach(place => {
          html += this._renderPlaceItemHTML(place, '');
        });

        // Section 2: Recent Destinations
        if (inMemoryRecentPlaces.length > 0) {
          html += `<div class="dest-section-header recent" role="heading" aria-level="4">
            <span>RECENT DESTINATIONS</span>
          </div>`;

          inMemoryRecentPlaces.slice(0, 3).forEach(place => {
            html += this._renderPlaceItemHTML(place, '');
          });
        }

        this.listContainer.innerHTML = html;
        this._attachItemClickListeners();
        return;
      }

      // State B: Search Query Active -> Filtered Results + Custom Destination Option
      const results = filterPlaces(query);
      let html = '';

      // Always show Custom Typed Option at the top of query results
      const escapedQuery = escapeHTML(query);
      html += `<div class="dest-custom-destination-wrapper">
        <button class="dest-option-item dest-custom-option" data-custom-query="${escapedQuery}" aria-label="Use ${escapedQuery} as custom destination">
          <div class="dest-icon-container category-custom">
            ${CATEGORY_ICONS.custom}
          </div>
          <div class="dest-meta">
            <strong class="dest-custom-title">Use &ldquo;<span class="dest-custom-highlight">${escapedQuery}</span>&rdquo; as destination</strong>
            <span class="dest-custom-sub">Custom pinpoint location • ~7.5 km</span>
          </div>
          <span class="dest-custom-action-badge">Select</span>
        </button>
      </div>`;

      if (results.length > 0) {
        html += `<div class="dest-section-header" role="heading" aria-level="4">
          <span>SEARCH RESULTS (${results.length})</span>
        </div>`;

        results.forEach(place => {
          html += this._renderPlaceItemHTML(place, query);
        });
      } else {
        // Friendly Empty State (Never a dead end!)
        html += `<div class="dest-empty-state">
          <div class="dest-empty-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              <line x1="8" y1="11" x2="14" y2="11"></line>
            </svg>
          </div>
          <h4>No places found for &ldquo;${escapedQuery}&rdquo;</h4>
          <p>Don't worry, you can still select the option above to navigate directly to this custom destination.</p>
        </div>`;
      }

      this.listContainer.innerHTML = html;
      this._attachItemClickListeners();
    }

    _renderPlaceItemHTML(place, query) {
      const isSelected = this.selectedPlace && (this.selectedPlace.name.toLowerCase() === place.name.toLowerCase());
      const activeClass = isSelected ? 'active' : '';
      const category = place.category || 'residential';
      const iconSVG = CATEGORY_ICONS[category] || CATEGORY_ICONS.residential;

      const highlightedName = highlightMatch(place.name, query);
      const highlightedAddress = highlightMatch(`${place.address} • ${place.distance}`, query);

      return `
        <button class="dest-option-item ${activeClass}" 
                data-place-id="${place.id}"
                data-dest="${escapeHTML(place.name)}" 
                data-address="${escapeHTML(place.address)}"
                data-distance="${escapeHTML(place.distance)}"
                data-time="${escapeHTML(place.time)}" 
                data-eta="${escapeHTML(place.eta)}"
                data-category="${escapeHTML(category)}"
                data-coords="${place.coordinates ? JSON.stringify(place.coordinates) : ''}"
                aria-label="${escapeHTML(place.name)}, ${escapeHTML(place.address)}"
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
      // 1. Regular Place Items
      this.listContainer.querySelectorAll('.dest-option-item:not(.dest-custom-option)').forEach(item => {
        item.addEventListener('click', () => {
          let coords = null;
          try {
            const raw = item.getAttribute('data-coords');
            if (raw) coords = JSON.parse(raw);
          } catch (e) {}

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

      // 2. Custom Typed Option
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

      // Add to recent if not already in recent
      this._addToRecent(place);

      // Notify callback
      if (typeof this.onPlaceSelectedCallback === 'function') {
        this.onPlaceSelectedCallback(place);
      }

      // Close bottom sheet
      this.closeSheet();
    }

    selectCustomPlace(customText) {
      if (!customText || !customText.trim()) return;
      const cleanName = customText.trim();

      // For custom typed place, calculate an offset relative to default center
      const customPlace = {
        id: `custom_${Date.now()}`,
        name: cleanName,
        address: 'Custom destination location',
        distance: '7.5 km',
        time: '25 min',
        eta: '15 min',
        category: 'custom',
        coordinates: [73.8567 + 0.025, 18.5204 + 0.018]
      };

      this.selectPlace(customPlace);
    }

    _addToRecent(place) {
      if (!place || !place.name) return;
      // Filter out duplicates by name
      inMemoryRecentPlaces = inMemoryRecentPlaces.filter(p => p.name.toLowerCase() !== place.name.toLowerCase());
      // Prepend to top
      inMemoryRecentPlaces.unshift({
        ...place,
        isRecent: true
      });
      // Cap at 5 recent places
      if (inMemoryRecentPlaces.length > 5) {
        inMemoryRecentPlaces = inMemoryRecentPlaces.slice(0, 5);
      }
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
      this.sheetEl.classList.remove('search-focused');
      if (this.searchInput) this.searchInput.blur();
    }
  }

  // Export globally
  window.JourneyPlacesManager = JourneyPlacesManager;
  window.journeyPlacesManager = new JourneyPlacesManager();

})();
