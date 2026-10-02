/**
 * Automated Verification Suite for Map & Live Location System
 * AI-Based Women Safety & Security Alert System
 *
 * Verifies:
 * 1. Configuration: Zero Google Maps, OSM tile templates, fallback mirrors, attribution
 * 2. Location Service: Centralized hardware watcher, reference-counted subscriptions, clean teardown
 * 3. Geometry Engine: Haversine distance calculations, cross-track point-to-segment distance
 * 4. Routing Engine: Street corridor routing, off-route detection threshold & accuracy buffering
 * 5. Mock Places: Valid coordinates for all Pune locations
 */

const assert = require('assert');

console.log('======================================================');
console.log('RUNNING MAP & LIVE LOCATION AUTOMATED TEST SUITE');
console.log('======================================================\n');

let passedCount = 0;
let failedCount = 0;
const asyncQueue = [];

function test(name, fn) {
  asyncQueue.push(async () => {
    try {
      await fn();
      console.log(`  [PASS] ${name}`);
      passedCount++;
    } catch (err) {
      console.error(`  [FAIL] ${name}:`, err.message);
      failedCount++;
    }
  });
}

// -----------------------------------------------------------------------------
// 1. Map Config Tests
// -----------------------------------------------------------------------------
console.log('1. MAP CONFIGURATION & ZERO GOOGLE MAPS DEPENDENCY:');

const mapConfigCode = require('fs').readFileSync('js/mapConfig.js', 'utf8');

test('No Google Maps references in mapConfig.js', () => {
  assert(!mapConfigCode.includes('maps.googleapis.com'));
  assert(!mapConfigCode.includes('maps.google.com'));
});

test('Valid OpenStreetMap tile URL template configured', () => {
  assert(mapConfigCode.includes('https://tile.openstreetmap.org/{z}/{x}/{y}.png'));
  assert(mapConfigCode.includes('OpenStreetMap') && mapConfigCode.includes('contributors'));
});

test('Fallback tile mirrors configured', () => {
  assert(mapConfigCode.includes('a.tile.openstreetmap.org'));
  assert(mapConfigCode.includes('b.tile.openstreetmap.org'));
});

test('Routing engine configuration present with offRouteThresholdMeters', () => {
  assert(mapConfigCode.includes('offRouteThresholdMeters: 75'));
  assert(mapConfigCode.includes('router.project-osrm.org'));
});

// -----------------------------------------------------------------------------
// 2. Location Service & Geometry Tests
// -----------------------------------------------------------------------------
console.log('\n2. LOCATION SERVICE & GEOMETRIC CALCULATIONS:');

// Mock browser window & navigator
const window = {
  addEventListener: () => {}
};
global.window = window;
global.navigator = { onLine: true, permissions: null };

eval(require('fs').readFileSync('js/mapConfig.js', 'utf8'));
eval(require('fs').readFileSync('js/locationService.js', 'utf8'));
eval(require('fs').readFileSync('js/routingService.js', 'utf8'));

test('Haversine distance calculation is accurate within ~1% for Pune points', () => {
  // Swargate (18.5015, 73.8540) to Deccan (18.5165, 73.8398): ~2.2 km
  const dist = window.SafetyLocationService.calculateDistanceMeters(18.5015, 73.8540, 18.5165, 73.8398);
  assert(dist > 2000 && dist < 2400, `Calculated distance ${dist} should be around 2.2km`);
});

test('Perpendicular distance to polyline is ~0 for points directly on segment', () => {
  const line = [[73.8540, 18.5015], [73.8398, 18.5165]];
  const midPoint = [(73.8540 + 73.8398) / 2, (18.5015 + 18.5165) / 2];
  const dist = window.SafetyLocationService.distanceToPolylineMeters(midPoint, line);
  assert(dist < 5, `Distance for midpoint on segment should be < 5m, got ${dist}`);
});

test('Perpendicular distance accurately measures lateral deviation', () => {
  const line = [[73.8500, 18.5200], [73.8600, 18.5200]]; // Horizontal line
  // Point 0.001 deg North: ~111 meters
  const testPt = [73.8550, 18.5210];
  const dist = window.SafetyLocationService.distanceToPolylineMeters(testPt, line);
  assert(dist > 100 && dist < 125, `Lateral distance should be ~111m, got ${dist}`);
});

test('LocationService supports reference-counted multi-consumer subscriptions', () => {
  const locService = new window.SafetyLocationService();
  assert.strictEqual(locService.consumers.size, 0);

  const unsub1 = locService.subscribe('sos', () => {});
  assert.strictEqual(locService.consumers.size, 1);
  assert(locService.consumers.has('sos'));

  const unsub2 = locService.subscribe('journey', () => {});
  assert.strictEqual(locService.consumers.size, 2);

  unsub1();
  assert.strictEqual(locService.consumers.size, 1);
  assert(!locService.consumers.has('sos'));
  assert(locService.consumers.has('journey'));

  unsub2();
  assert.strictEqual(locService.consumers.size, 0);
});

// -----------------------------------------------------------------------------
// 3. Routing Engine & Off-Route Detection Tests
// -----------------------------------------------------------------------------
console.log('\n3. OPEN-SOURCE ROUTING & OFF-ROUTE ENGINE:');

test('Routing service returns null and NEVER fabricates synthetic routes on network failure', async () => {
  const router = new window.SafetyRoutingService({
    routing: { serviceUrl: 'http://127.0.0.1:9999/unreachable', timeoutMs: 100 }
  });
  const origin = [73.8567, 18.5204];
  const dest = [73.8824, 18.5362];

  const route = await router.calculateRoute(origin, dest);
  assert.strictEqual(route, null, 'Route must be null when routing server is unreachable - never fabricated');
  assert.strictEqual(router.currentRoute, null);
});

test('Runtime provider reconfiguration helpers update tile and routing settings cleanly', () => {
  assert(typeof window.setTileProvider === 'function');
  assert(typeof window.setRoutingProvider === 'function');

  window.setTileProvider({
    providerName: 'CustomSelfHosted',
    tileUrl: 'https://tiles.myserver.org/{z}/{x}/{y}.png'
  });
  assert.strictEqual(window.SAFETY_MAP_CONFIG.providerName, 'CustomSelfHosted');
  assert.strictEqual(window.SAFETY_MAP_CONFIG.tileUrl, 'https://tiles.myserver.org/{z}/{x}/{y}.png');

  window.setRoutingProvider({
    providerName: 'CustomValhalla',
    serviceUrl: 'https://routing.myserver.org/route'
  });
  assert.strictEqual(window.SAFETY_MAP_CONFIG.routing.providerName, 'CustomValhalla');
  assert.strictEqual(window.SAFETY_MAP_CONFIG.routing.serviceUrl, 'https://routing.myserver.org/route');
});

test('Off-Route detection correctly flags ON_ROUTE for points along route', () => {
  const router = new window.SafetyRoutingService();
  const origin = [73.8500, 18.5200];
  const dest = [73.8600, 18.5200];
  router.currentRoute = {
    coordinates: [origin, [73.8550, 18.5200], dest]
  };

  const report = router.evaluateDeviation({
    latitude: 18.5201, // ~11m deviation
    longitude: 73.8550,
    accuracy: 10
  });

  assert.strictEqual(report.status, 'ON_ROUTE');
});

test('Off-Route detection correctly flags OFF_ROUTE when deviating beyond 75m threshold', () => {
  const router = new window.SafetyRoutingService();
  const origin = [73.8500, 18.5200];
  const dest = [73.8600, 18.5200];
  router.currentRoute = {
    coordinates: [origin, [73.8550, 18.5200], dest]
  };

  // Point deviating ~160m North (0.0015 deg lat) with 15m GPS accuracy
  const report = router.evaluateDeviation({
    latitude: 18.5215,
    longitude: 73.8550,
    accuracy: 15
  });

  assert.strictEqual(report.status, 'OFF_ROUTE');
  assert(report.effectiveDistanceMeters > 75);
});

// -----------------------------------------------------------------------------
// 4. Mock Places Coordinates Tests
// -----------------------------------------------------------------------------
console.log('\n4. JOURNEY PLACES DATASET VALIDATION:');

const placesCode = require('fs').readFileSync('js/journeyPlaces.js', 'utf8');

test('All saved and mock places have valid coordinates in Pune area [73..74, 18..19]', () => {
  const coordMatches = placesCode.matchAll(/coordinates:\s*\[([0-9.]+),\s*([0-9.]+)\]/g);
  let count = 0;
  for (const match of coordMatches) {
    const lng = parseFloat(match[1]);
    const lat = parseFloat(match[2]);
    assert(lng >= 73.0 && lng <= 74.5, `Longitude ${lng} out of range`);
    assert(lat >= 18.0 && lat <= 19.5, `Latitude ${lat} out of range`);
    count++;
  }
  assert(count >= 15, `Expected at least 15 geocoded places, found ${count}`);
});

// -----------------------------------------------------------------------------
// 5. Codebase Hygiene & Zero Google Maps Audit
// -----------------------------------------------------------------------------
console.log('\n5. CODEBASE-WIDE ZERO GOOGLE MAPS AUDIT:');

const fs = require('fs');
const filesToCheck = ['index.html', 'live.html', 'js/mapConfig.js', 'js/locationService.js', 'js/mapService.js', 'js/mapSync.js', 'js/routingService.js', 'js/journeyPlaces.js', 'js/app.js'];

filesToCheck.forEach(file => {
  test(`File '${file}' has ZERO Google Maps API script tags or SDK calls`, () => {
    const content = fs.readFileSync(file, 'utf8');
    assert(!content.includes('maps.googleapis.com/maps/api/js'), `Found Google Maps script in ${file}`);
    assert(!content.includes('google.maps.'), `Found google.maps namespace in ${file}`);
  });
});

(async () => {
  for (const runner of asyncQueue) {
    await runner();
  }

  console.log('\n======================================================');
  console.log(`TEST RESULTS: ${passedCount} Passed, ${failedCount} Failed`);
  console.log('======================================================');

  if (failedCount > 0) {
    process.exit(1);
  }
})();
