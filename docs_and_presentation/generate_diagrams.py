"""
Gavali Women Safety App - Technical Architecture & Lifecycle Diagram Generator
Generates high-resolution, light-themed engineering diagrams using matplotlib.
Adheres strictly to the project style guide: clean light backgrounds, crisp vector-like typography,
sophisticated palette (#0d9488 teal, #0f172a slate dark, #3b82f6 blue, #ef4444 red/alert, #f8fafc light background).
"""

import os
import matplotlib.pyplot as plt
import matplotlib.patches as patches
from matplotlib.patches import FancyBboxPatch, ArrowStyle, ConnectionPatch
import numpy as np

# Output directory
OUT_DIR = r"c:\xampp\htdocs\Gavali App\docs_and_presentation\diagrams"
os.makedirs(OUT_DIR, exist_ok=True)

# Common styling constants
FONT_FAMILY = 'sans-serif'
COLOR_BG = '#FFFFFF'
COLOR_TEXT_MAIN = '#0F172A'
COLOR_TEXT_MUTED = '#475569'
COLOR_BORDER = '#CBD5E1'
COLOR_PRIMARY = '#0D9488'     # Teal
COLOR_PRIMARY_LIGHT = '#CCFBF1'
COLOR_ACCENT = '#2563EB'      # Blue
COLOR_ACCENT_LIGHT = '#DBEAFE'
COLOR_DANGER = '#DC2626'      # Red
COLOR_DANGER_LIGHT = '#FEE2E2'
COLOR_WARNING = '#D97706'     # Amber
COLOR_WARNING_LIGHT = '#FEF3C7'
COLOR_SUCCESS = '#16A34A'     # Green
COLOR_SUCCESS_LIGHT = '#DCFCE7'
COLOR_CARD_BG = '#F8FAFC'

plt.rcParams['font.sans-serif'] = ['DejaVu Sans', 'Arial', 'Helvetica']
plt.rcParams['axes.edgecolor'] = COLOR_BORDER

# -------------------------------------------------------------
# DIAGRAM 1: Layered System Architecture (Multi-Tier Isometric / Stacked)
# -------------------------------------------------------------
def generate_diagram_1():
    fig, ax = plt.subplots(figsize=(11, 7.5), dpi=300)
    fig.patch.set_facecolor(COLOR_BG)
    ax.set_facecolor(COLOR_BG)
    ax.set_xlim(0, 100)
    ax.set_ylim(0, 100)
    ax.axis('off')

    # Title
    ax.text(50, 96, "Figure 1: Gavali App Multi-Tier System Architecture", 
            ha='center', va='center', fontsize=14, fontweight='bold', color=COLOR_TEXT_MAIN)
    ax.text(50, 92.5, "Client Interface, REST Gateway, Domain Services, Telephony Abstraction & Persistence", 
            ha='center', va='center', fontsize=9.5, color=COLOR_TEXT_MUTED)

    layers = [
        ("Tier 1: Client Presentation Layer (Vanilla Web + Capacitor Wrapper)", 
         ["Mobile Browser Shell (WebKit/Blink)", "MapLibre GL JS v4.7.1 (Vector/Raster Engine)", "Voice Safety Speech Recognition", "SOS Trigger & Real-Time Telemetry Client"],
         75, COLOR_PRIMARY, COLOR_PRIMARY_LIGHT),
        ("Tier 2: API Gateway & Security Interception (PHP 8.2 Front Controller)", 
         ["Router & Request Dispatcher (api/index.php)", "Bearer Token Authentication Middleware", "CORS & Security Headers", "Input Validation & Rate Limiter"],
         57, COLOR_ACCENT, COLOR_ACCENT_LIGHT),
        ("Tier 3: Domain Business Logic & Service Controllers", 
         ["EmergencyService (Sequential Calling)", "Journey & Route Planning (OSRM)", "LocationSharingService (Tokenized)", "RuleBasedSafetyAdvisor & LLM Proxy"],
         39, '#6366F1', '#EEF2FF'),
        ("Tier 4: Telephony & Notification Gateway Integration", 
         ["Twilio Voice sequential calling adapter", "WhatsApp Cloud Interactive Location", "Firebase Cloud Messaging (FCM tokens)", "WebPush & Fallback SMS dispatch"],
         21, COLOR_WARNING, COLOR_WARNING_LIGHT),
        ("Tier 5: Persistence & Storage Layer (SQLite WAL Engine)", 
         ["safety_system.db (WAL Mode, Foreign Keys)", "17 Relational Tables & Indices", "Migrator.php (Versioned Schema)", "Audit Logs & State Ledger"],
         3, COLOR_SUCCESS, COLOR_SUCCESS_LIGHT)
    ]

    for title, boxes, y_pos, stroke, fill in layers:
        # Main tier container
        p = FancyBboxPatch((4, y_pos), 92, 14, boxstyle="round,pad=0.5,rounding_size=1.5",
                           ec=stroke, fc=fill, lw=1.5, alpha=0.9)
        ax.add_patch(p)
        ax.text(6, y_pos + 11.5, title, fontsize=10, fontweight='bold', color=stroke)

        # 4 internal components
        box_w = 21.5
        spacing = 1.3
        start_x = 5.5
        for i, box_text in enumerate(boxes):
            bx = start_x + i * (box_w + spacing)
            bp = FancyBboxPatch((bx, y_pos + 1.5), box_w, 8.5, boxstyle="round,pad=0.3,rounding_size=0.8",
                                ec=COLOR_BORDER, fc='#FFFFFF', lw=1.0)
            ax.add_patch(bp)
            ax.text(bx + box_w/2, y_pos + 5.7, box_text, ha='center', va='center', 
                    fontsize=7.2, color=COLOR_TEXT_MAIN, wrap=True, multialignment='center')

    # Draw vertical flow arrows between tiers
    arrow_props = dict(arrowstyle="-|>", color=COLOR_TEXT_MUTED, lw=1.5, mutation_scale=12)
    for y_arrow in [75, 57, 39, 21]:
        ax.annotate('', xy=(50, y_arrow - 0.2), xytext=(50, y_arrow + 0.5), arrowprops=arrow_props)
        ax.annotate('', xy=(25, y_arrow - 0.2), xytext=(25, y_arrow + 0.5), arrowprops=arrow_props)
        ax.annotate('', xy=(75, y_arrow - 0.2), xytext=(75, y_arrow + 0.5), arrowprops=arrow_props)

    plt.tight_layout()
    path = os.path.join(OUT_DIR, "fig1_system_architecture.png")
    plt.savefig(path, facecolor=fig.get_facecolor(), edgecolor='none')
    plt.close()
    print("Saved:", path)

# -------------------------------------------------------------
# DIAGRAM 2: Component Communication Flow
# -------------------------------------------------------------
def generate_diagram_2():
    fig, ax = plt.subplots(figsize=(11, 7), dpi=300)
    fig.patch.set_facecolor(COLOR_BG)
    ax.set_facecolor(COLOR_BG)
    ax.set_xlim(0, 100)
    ax.set_ylim(0, 100)
    ax.axis('off')

    ax.text(50, 96, "Figure 2: Component Communication & REST Interaction Pipeline", 
            ha='center', va='center', fontsize=14, fontweight='bold', color=COLOR_TEXT_MAIN)
    ax.text(50, 92.5, "Synchronous REST Request/Response Lifecycle and Telephony Webhook Handling", 
            ha='center', va='center', fontsize=9.5, color=COLOR_TEXT_MUTED)

    # Actor Columns
    columns = [
        ("Client App\n(Vanilla JS / SPA)", 15, COLOR_PRIMARY),
        ("API Gateway\n(index.php)", 38, COLOR_ACCENT),
        ("Domain Services\n(Emergency/Journey)", 61, '#6366F1'),
        ("External Services\n(Twilio/OSRM/Meta)", 85, COLOR_DANGER)
    ]

    for title, x, col in columns:
        p = FancyBboxPatch((x-10, 80), 20, 8, boxstyle="round,pad=0.3,rounding_size=1",
                           ec=col, fc='#FFFFFF', lw=2)
        ax.add_patch(p)
        ax.text(x, 84, title, ha='center', va='center', fontsize=8.5, fontweight='bold', color=col)
        # Lifeline
        ax.plot([x, x], [10, 80], color='#E2E8F0', linestyle='--', lw=1.5, zorder=0)

    # Sequence Messages
    messages = [
        (15, 38, 74, "1. POST /api/emergencies (Bearer Token, GPS Coordinates)", COLOR_PRIMARY, True),
        (38, 61, 66, "2. Authenticate & Dispatch triggerSOS(userId, payload)", COLOR_ACCENT, True),
        (61, 61, 58, "3. Lock Active Emergency, Query Priority Contacts 1..N", '#6366F1', False),
        (61, 85, 50, "4. POST /2010-04-01/Accounts/.../Calls.json (Contact #1)", COLOR_DANGER, True),
        (85, 61, 42, "5. HTTP 201 Created (callSid, status='queued')", COLOR_DANGER, False),
        (61, 38, 34, "6. Emergency State Recorded (session_id, token, attempt=1)", '#6366F1', False),
        (38, 15, 26, "7. HTTP 201 (emergencyId, shareToken, deliveryStatus)", COLOR_ACCENT, False),
        (85, 38, 18, "8. Webhook Callback: POST /telephony/status (call status update)", COLOR_DANGER, True),
        (38, 61, 11, "9. EmergencyService: onCallCompleted() -> Advance to Contact #2 if busy", '#6366F1', True)
    ]

    for x1, x2, y, text, color, forward in messages:
        if x1 == x2:
            # Self call
            ax.annotate('', xy=(x1, y-3), xytext=(x1+6, y-1.5),
                        arrowprops=dict(arrowstyle="-|>", color=color, lw=1.3))
            ax.plot([x1, x1+6, x1+6], [y, y, y-1.5], color=color, lw=1.3)
            ax.text(x1 + 7, y - 1.5, text, va='center', fontsize=7.2, color=COLOR_TEXT_MAIN, fontweight='bold')
        else:
            style = "-|>" if forward else "-|>"
            ls = '-' if forward else '--'
            ax.annotate('', xy=(x2, y), xytext=(x1, y),
                        arrowprops=dict(arrowstyle=style, color=color, lw=1.4, linestyle=ls, mutation_scale=10))
            mid_x = (x1 + x2) / 2
            ax.text(mid_x, y + 1.8, text, ha='center', va='bottom', fontsize=7.2, color=COLOR_TEXT_MAIN,
                    bbox=dict(boxstyle='square,pad=0.15', fc='#FFFFFF', ec='none', alpha=0.9))

    plt.tight_layout()
    path = os.path.join(OUT_DIR, "fig2_component_communication.png")
    plt.savefig(path, facecolor=fig.get_facecolor(), edgecolor='none')
    plt.close()
    print("Saved:", path)

# -------------------------------------------------------------
# DIAGRAM 3: Database Entity-Relationship (ER) Diagram
# -------------------------------------------------------------
def generate_diagram_3():
    fig, ax = plt.subplots(figsize=(12, 8), dpi=300)
    fig.patch.set_facecolor(COLOR_BG)
    ax.set_facecolor(COLOR_BG)
    ax.set_xlim(0, 120)
    ax.set_ylim(0, 100)
    ax.axis('off')

    ax.text(60, 97, "Figure 3: Gavali Relational Database Schema & Entity Relationships", 
            ha='center', va='center', fontsize=14, fontweight='bold', color=COLOR_TEXT_MAIN)
    ax.text(60, 94, "SQLite 3 Engine (WAL Mode, PRAGMA foreign_keys = ON, 17 Normalized Tables)", 
            ha='center', va='center', fontsize=9.5, color=COLOR_TEXT_MUTED)

    # Key Tables layout
    tables = [
        # Center Core
        ("users", 47, 68, 26, 20, [
            "PK id INTEGER",
            "name TEXT",
            "email TEXT UNIQUE",
            "phone_number TEXT",
            "password_hash TEXT",
            "role TEXT",
            "created_at DATETIME"
        ], COLOR_PRIMARY),

        # Top Left
        ("user_tokens", 8, 72, 28, 16, [
            "PK id INTEGER",
            "FK user_id INTEGER -> users",
            "token TEXT UNIQUE",
            "expires_at DATETIME",
            "created_at DATETIME"
        ], COLOR_ACCENT),

        # Top Right
        ("emergency_contacts", 85, 72, 30, 18, [
            "PK id INTEGER",
            "FK user_id INTEGER -> users",
            "name TEXT",
            "phone_number TEXT",
            "relationship TEXT",
            "priority INTEGER (1..N)",
            "call_enabled / sms_enabled INT"
        ], COLOR_ACCENT),

        # Middle Left
        ("privacy_settings", 8, 48, 28, 16, [
            "PK id INTEGER",
            "FK user_id INTEGER -> users",
            "location_stealth INT",
            "live_tracking_enabled INT",
            "updated_at DATETIME"
        ], '#6366F1'),

        # Middle Right
        ("safety_preferences", 85, 48, 30, 16, [
            "PK id INTEGER",
            "FK user_id INTEGER -> users",
            "countdown_seconds INT (3)",
            "auto_call_police INT (0)",
            "voice_activation INT"
        ], '#6366F1'),

        # Center Bottom
        ("emergency_sessions", 45, 38, 30, 20, [
            "PK id INTEGER",
            "FK user_id INTEGER -> users",
            "status TEXT (active/resolved)",
            "initial_lat / initial_lng REAL",
            "active_call_contact_id INT",
            "started_at DATETIME",
            "resolved_at DATETIME"
        ], COLOR_DANGER),

        # Bottom Left
        ("location_updates", 8, 18, 28, 16, [
            "PK id INTEGER",
            "FK session_id INTEGER -> emergency_sessions",
            "latitude / longitude REAL",
            "accuracy REAL",
            "speed / heading REAL",
            "recorded_at DATETIME"
        ], COLOR_WARNING),

        # Bottom Center-Right
        ("call_attempts", 45, 12, 30, 18, [
            "PK id INTEGER",
            "FK session_id INTEGER -> emergency_sessions",
            "FK contact_id INTEGER -> emergency_contacts",
            "attempt_number INTEGER",
            "call_sid TEXT",
            "call_status TEXT",
            "created_at DATETIME"
        ], COLOR_DANGER),

        # Bottom Right
        ("location_share_tokens", 85, 18, 30, 18, [
            "PK id INTEGER",
            "FK session_id INTEGER -> emergency_sessions",
            "token TEXT UNIQUE (64-hex)",
            "expires_at DATETIME",
            "revoked_at DATETIME",
            "is_active INTEGER"
        ], COLOR_SUCCESS)
    ]

    for name, x, y, w, h, cols, stroke in tables:
        # Header
        hp = FancyBboxPatch((x, y + h - 4.5), w, 4.5, boxstyle="round,pad=0.2,rounding_size=0.6",
                            ec=stroke, fc=stroke, lw=1)
        ax.add_patch(hp)
        ax.text(x + w/2, y + h - 2.2, name.upper(), ha='center', va='center',
                fontsize=8.5, fontweight='bold', color='#FFFFFF')

        # Body
        bp = FancyBboxPatch((x, y), w, h - 4.5, boxstyle="round,pad=0.2,rounding_size=0.6",
                            ec=stroke, fc='#FFFFFF', lw=1)
        ax.add_patch(bp)
        
        col_y = y + h - 6.5
        for col_str in cols:
            is_pk = "PK" in col_str
            is_fk = "FK" in col_str
            tc = COLOR_DANGER if is_pk else (COLOR_ACCENT if is_fk else COLOR_TEXT_MAIN)
            fw = 'bold' if (is_pk or is_fk) else 'normal'
            ax.text(x + 1.5, col_y, col_str, fontsize=6.8, color=tc, fontweight=fw, va='top')
            col_y -= 2.0

    # Draw Relationship Lines
    def connect_tables(p1, p2, label="1:N"):
        ax.plot([p1[0], p2[0]], [p1[1], p2[1]], color=COLOR_TEXT_MUTED, lw=1.2, linestyle=':')
        mid = ((p1[0]+p2[0])/2, (p1[1]+p2[1])/2)
        ax.text(mid[0], mid[1], label, fontsize=6.5, color=COLOR_TEXT_MUTED,
                bbox=dict(boxstyle='square,pad=0.1', fc='#FFFFFF', ec='none'))

    connect_tables((47, 78), (36, 80), "1:N")      # users -> user_tokens
    connect_tables((73, 78), (85, 80), "1:N")      # users -> emergency_contacts
    connect_tables((47, 72), (36, 56), "1:1")      # users -> privacy_settings
    connect_tables((73, 72), (85, 56), "1:1")      # users -> safety_preferences
    connect_tables((60, 68), (60, 58), "1:N")      # users -> emergency_sessions
    connect_tables((45, 45), (36, 26), "1:N")      # emergency_sessions -> location_updates
    connect_tables((60, 38), (60, 30), "1:N")      # emergency_sessions -> call_attempts
    connect_tables((75, 45), (85, 27), "1:N")      # emergency_sessions -> location_share_tokens

    plt.tight_layout()
    path = os.path.join(OUT_DIR, "fig3_database_er_diagram.png")
    plt.savefig(path, facecolor=fig.get_facecolor(), edgecolor='none')
    plt.close()
    print("Saved:", path)

# -------------------------------------------------------------
# DIAGRAM 4: Map Tile Ingestion & MapLibre Rendering Lifecycle
# -------------------------------------------------------------
def generate_diagram_4():
    fig, ax = plt.subplots(figsize=(11, 6.5), dpi=300)
    fig.patch.set_facecolor(COLOR_BG)
    ax.set_facecolor(COLOR_BG)
    ax.set_xlim(0, 100)
    ax.set_ylim(0, 100)
    ax.axis('off')

    ax.text(50, 96, "Figure 4: Map Tile Ingestion, Failover & MapLibre GL Rendering Pipeline", 
            ha='center', va='center', fontsize=14, fontweight='bold', color=COLOR_TEXT_MAIN)
    ax.text(50, 92.5, "Multi-Provider Raster Fallback Matrix, Offline Cache Handling & Layer Stacking", 
            ha='center', va='center', fontsize=9.5, color=COLOR_TEXT_MUTED)

    # 4 Pipeline Stages
    stages = [
        ("1. Tile Request Dispatcher", 12, [
            "MapLibre GL Map Instance",
            "Calculate {z}/{x}/{y} Tile Grid",
            "Check Browser Memory & Cache API",
            "Initiate Async Network Fetch"
        ], COLOR_PRIMARY),
        ("2. Multi-Tier Tile Provider Fallback", 37, [
            "Primary: OpenFreeMap Vector/Raster",
            "Secondary: OpenStreetMap Standard",
            "Tertiary: CartoDB Positron / Basemaps",
            "Fallback: Local Cached Stubs"
        ], COLOR_ACCENT),
        ("3. WebGL Layer Compositor", 62, [
            "WebGL Texture Rasterization",
            "Base Map Tile Rendering",
            "OSRM Route GeoJSON Layer (#0D9488)",
            "Pulsing GPS Accuracy Circle Layer"
        ], '#6366F1'),
        ("4. Interactive Overlay & Controls", 87, [
            "Custom User Location DOM Marker",
            "Accuracy Radius Bubble",
            "Emergency Siren / SOS HUD Overlay",
            "Touch Pan/Zoom Gestures (60 FPS)"
        ], COLOR_SUCCESS)
    ]

    for title, x, items, col in stages:
        p = FancyBboxPatch((x - 11, 20), 22, 65, boxstyle="round,pad=0.5,rounding_size=1.2",
                           ec=col, fc='#FFFFFF', lw=1.5)
        ax.add_patch(p)
        # Header banner
        hp = FancyBboxPatch((x - 11, 77), 22, 8, boxstyle="round,pad=0.2,rounding_size=0.6",
                            ec=col, fc=col, lw=1)
        ax.add_patch(hp)
        ax.text(x, 81, title, ha='center', va='center', fontsize=8, fontweight='bold', color='#FFFFFF', wrap=True)

        # Step cards
        item_y = 66
        for it in items:
            ip = FancyBboxPatch((x - 9.5, item_y), 19, 9, boxstyle="round,pad=0.2,rounding_size=0.6",
                                ec='#E2E8F0', fc=COLOR_CARD_BG, lw=1)
            ax.add_patch(ip)
            ax.text(x, item_y + 4.5, it, ha='center', va='center', fontsize=7.2, color=COLOR_TEXT_MAIN,
                    multialignment='center', wrap=True)
            item_y -= 12

    # Flow arrows
    for x_arr in [23, 48, 73]:
        ax.annotate('', xy=(x_arr + 3, 52), xytext=(x_arr, 52),
                    arrowprops=dict(arrowstyle="-|>", color=COLOR_PRIMARY, lw=2, mutation_scale=15))

    # Notes bar
    np_box = FancyBboxPatch((6, 5), 88, 10, boxstyle="round,pad=0.3,rounding_size=0.8",
                            ec=COLOR_BORDER, fc='#FEF3C7', lw=1)
    ax.add_patch(np_box)
    ax.text(50, 10, "Architectural Invariant: Zero proprietary token dependency. System dynamically evaluates tile server health\nand silently degrades to public OpenStreetMap mirrors without freezing map interactions.",
            ha='center', va='center', fontsize=8, color='#92400E', multialignment='center')

    plt.tight_layout()
    path = os.path.join(OUT_DIR, "fig4_map_tile_lifecycle.png")
    plt.savefig(path, facecolor=fig.get_facecolor(), edgecolor='none')
    plt.close()
    print("Saved:", path)

# -------------------------------------------------------------
# DIAGRAM 5: GPS Telemetry & Accuracy Processing Pipeline
# -------------------------------------------------------------
def generate_diagram_5():
    fig, ax = plt.subplots(figsize=(11, 6.5), dpi=300)
    fig.patch.set_facecolor(COLOR_BG)
    ax.set_facecolor(COLOR_BG)
    ax.set_xlim(0, 100)
    ax.set_ylim(0, 100)
    ax.axis('off')

    ax.text(50, 96, "Figure 5: Hardware GPS Telemetry & Noise Filtering Pipeline", 
            ha='center', va='center', fontsize=14, fontweight='bold', color=COLOR_TEXT_MAIN)
    ax.text(50, 92.5, "HTML5 Geolocation watchPosition, Drift Clamping & Low-Latency Sync", 
            ha='center', va='center', fontsize=9.5, color=COLOR_TEXT_MUTED)

    steps = [
        ("Hardware GNSS / Sensor Fusion", 10, "GNSS (GPS/GLONASS/Galileo)\n+ Wi-Fi & Cellular Triangulation\nnavigator.geolocation", COLOR_PRIMARY),
        ("watchPosition Stream Buffer", 30, "enableHighAccuracy: true\ntimeout: 10,000ms\nmaximumAge: 0 (Strict Freshness)", COLOR_ACCENT),
        ("Accuracy & Noise Threshold", 50, "Reject fixes where accuracy > 100m\nHaversine delta > minimum distance\nClamp GPS multipath drift", '#6366F1'),
        ("Dual Ingestion Dispatch", 70, "1. MapService: Pan marker & update HUD\n2. EmergencyService: Transmit telemetry\nThrottled at 5,000ms cadence", COLOR_WARNING),
        ("Backend WAL Persistence", 90, "INSERT INTO location_updates\nUpdate emergency_sessions latest fix\nBroadcast SSE to Live Viewers", COLOR_SUCCESS)
    ]

    for title, x, desc, col in steps:
        p = FancyBboxPatch((x - 8.5, 30), 17, 48, boxstyle="round,pad=0.4,rounding_size=1",
                           ec=col, fc='#FFFFFF', lw=1.5)
        ax.add_patch(p)
        
        hp = FancyBboxPatch((x - 8.5, 68), 17, 10, boxstyle="round,pad=0.2,rounding_size=0.6",
                            ec=col, fc=col, lw=1)
        ax.add_patch(hp)
        ax.text(x, 73, title, ha='center', va='center', fontsize=7.5, fontweight='bold', color='#FFFFFF',
                multialignment='center')

        ax.text(x, 48, desc, ha='center', va='center', fontsize=7.2, color=COLOR_TEXT_MAIN,
                multialignment='center')

    for x_arr in [19, 39, 59, 79]:
        ax.annotate('', xy=(x_arr + 2.5, 54), xytext=(x_arr - 0.5, 54),
                    arrowprops=dict(arrowstyle="-|>", color=COLOR_PRIMARY, lw=2, mutation_scale=14))

    # Metric annotations below
    metrics = [
        ("Target Fix Accuracy", "< 15 meters (Urban Open)"),
        ("Sampling Frequency", "1 Hz (Client) / 0.2 Hz (Server Sync)"),
        ("Battery Conservation", "Dynamic throttling when idle"),
        ("Offline Failover", "Local IndexedDB/localStorage buffering")
    ]
    mx = 14
    for label, val in metrics:
        mp = FancyBboxPatch((mx - 10, 8), 20, 14, boxstyle="round,pad=0.2,rounding_size=0.6",
                            ec=COLOR_BORDER, fc=COLOR_CARD_BG, lw=1)
        ax.add_patch(mp)
        ax.text(mx, 17, label, ha='center', va='center', fontsize=7.2, fontweight='bold', color=COLOR_TEXT_MAIN)
        ax.text(mx, 12, val, ha='center', va='center', fontsize=6.8, color=COLOR_PRIMARY)
        mx += 24

    plt.tight_layout()
    path = os.path.join(OUT_DIR, "fig5_gps_telemetry_pipeline.png")
    plt.savefig(path, facecolor=fig.get_facecolor(), edgecolor='none')
    plt.close()
    print("Saved:", path)

# -------------------------------------------------------------
# DIAGRAM 6: Route Request & OSRM Polyline Workflow
# -------------------------------------------------------------
def generate_diagram_6():
    fig, ax = plt.subplots(figsize=(11, 7), dpi=300)
    fig.patch.set_facecolor(COLOR_BG)
    ax.set_facecolor(COLOR_BG)
    ax.set_xlim(0, 100)
    ax.set_ylim(0, 100)
    ax.axis('off')

    ax.text(50, 96, "Figure 6: OSRM Polyline Routing & Journey Execution Workflow", 
            ha='center', va='center', fontsize=14, fontweight='bold', color=COLOR_TEXT_MAIN)
    ax.text(50, 92.5, "Turn-by-Turn Geometry Decode, Real-Time Deviation Check & ETA Estimation", 
            ha='center', va='center', fontsize=9.5, color=COLOR_TEXT_MUTED)

    # 4 Horizontal blocks with branching fallback
    nodes = [
        ("Origin & Destination Selection", 10, 60, 18, 22, "User GPS / Pin Drop\n-> Lat/Lng Waypoints\n(routingService.js)", COLOR_PRIMARY),
        ("OSRM Demo Routing Query", 35, 60, 18, 22, "GET router.project-osrm.org\n/route/v1/driving/{coords}\noverview=full&geometries=geojson", COLOR_ACCENT),
        ("Polyline GeoJSON Rendering", 60, 60, 18, 22, "MapLibre addSource('route')\nLineLayer: #0D9488, 4px width\nFit bounds to route coordinates", '#6366F1'),
        ("Active Journey Supervision", 85, 60, 18, 22, "Calculate distance & ETA\nEvaluate off-route threshold\nSafety Timer auto-extension", COLOR_SUCCESS),

        # Fallback node below
        ("Synthetic Fallback Route Generator", 35, 20, 22, 22, "Triggered on OSRM HTTP 429/500/Offline\nComputes direct Haversine geodesic line\nEmits synthetic waypoint geometry", COLOR_DANGER),
        ("Safety Alert & Reroute Prompt", 65, 20, 22, 22, "Prompts user to confirm route safety\nNotifies contacts if off-path > 200m\nFallback ETA based on 4.5 km/h walking speed", COLOR_WARNING)
    ]

    for title, x, y, w, h, desc, col in nodes:
        p = FancyBboxPatch((x - w/2, y - h/2), w, h, boxstyle="round,pad=0.3,rounding_size=1",
                           ec=col, fc='#FFFFFF', lw=1.5)
        ax.add_patch(p)
        hp = FancyBboxPatch((x - w/2, y + h/2 - 6), w, 6, boxstyle="round,pad=0.2,rounding_size=0.5",
                            ec=col, fc=col, lw=1)
        ax.add_patch(hp)
        ax.text(x, y + h/2 - 3, title, ha='center', va='center', fontsize=7.2, fontweight='bold', color='#FFFFFF',
                multialignment='center')
        ax.text(x, y - 2, desc, ha='center', va='center', fontsize=6.8, color=COLOR_TEXT_MAIN,
                multialignment='center')

    # Connections
    ax.annotate('', xy=(26, 60), xytext=(19, 60), arrowprops=dict(arrowstyle="-|>", color=COLOR_PRIMARY, lw=1.8))
    ax.annotate('', xy=(51, 60), xytext=(44, 60), arrowprops=dict(arrowstyle="-|>", color=COLOR_ACCENT, lw=1.8))
    ax.annotate('', xy=(76, 60), xytext=(69, 60), arrowprops=dict(arrowstyle="-|>", color='#6366F1', lw=1.8))

    # Error branch
    ax.annotate('Network Error / Timeout', xy=(35, 31), xytext=(35, 49),
                arrowprops=dict(arrowstyle="-|>", color=COLOR_DANGER, lw=1.5, linestyle='--'),
                ha='center', fontsize=7, color=COLOR_DANGER, va='center',
                bbox=dict(boxstyle='square,pad=0.1', fc='#FFFFFF', ec='none'))
    ax.annotate('', xy=(54, 20), xytext=(46, 20), arrowprops=dict(arrowstyle="-|>", color=COLOR_WARNING, lw=1.8))

    plt.tight_layout()
    path = os.path.join(OUT_DIR, "fig6_route_osrm_workflow.png")
    plt.savefig(path, facecolor=fig.get_facecolor(), edgecolor='none')
    plt.close()
    print("Saved:", path)

# -------------------------------------------------------------
# DIAGRAM 7: SOS Sequential Calling State Machine
# -------------------------------------------------------------
def generate_diagram_7():
    fig, ax = plt.subplots(figsize=(12, 7.5), dpi=300)
    fig.patch.set_facecolor(COLOR_BG)
    ax.set_facecolor(COLOR_BG)
    ax.set_xlim(0, 100)
    ax.set_ylim(0, 100)
    ax.axis('off')

    ax.text(50, 96, "Figure 7: SOS Sequential Calling State Machine & Escalation Engine", 
            ha='center', va='center', fontsize=14, fontweight='bold', color=COLOR_TEXT_MAIN)
    ax.text(50, 92.5, "Strict 1-Attempt-Per-Contact Ladder, Answer Halting & Truthful Channel Logging", 
            ha='center', va='center', fontsize=9.5, color=COLOR_TEXT_MUTED)

    states = [
        ("IDLE / STANDBY", 10, 65, 14, 16, "No active emergency\nListening for UI press\nor voice activation", COLOR_PRIMARY),
        ("COUNTDOWN (3s)", 28, 65, 14, 16, "Cancel window active\nAudible chime playing\nPrevents accidental SOS", COLOR_ACCENT),
        ("EMERGENCY LOCKED", 48, 65, 16, 16, "emergency_sessions row\nStatus = 'active'\nTokens minted & locked", COLOR_DANGER),
        ("CALL ATTEMPT (Contact #k)", 72, 65, 18, 16, "Dial Contact priority #k\nmax_attempts = 1\ncall_status = 'in-progress'", COLOR_WARNING),
        ("CALL COMPLETED / HALT", 72, 25, 18, 16, "Contact Answered Call\nCall status = 'completed'\nEscalation Ladder Stops", COLOR_SUCCESS),
        ("ADVANCE TO CONTACT #k+1", 48, 25, 18, 16, "Contact Busy / No Answer\nEvaluate Contact #(k+1)\nLoop back to Dial Attempt", '#6366F1'),
        ("ALL CONTACTS EXHAUSTED", 20, 25, 18, 16, "All N contacts attempted\nMark escalation done\nSMS/WhatsApp broadcast remains active", COLOR_TEXT_MUTED)
    ]

    for title, x, y, w, h, desc, col in states:
        p = FancyBboxPatch((x - w/2, y - h/2), w, h, boxstyle="round,pad=0.4,rounding_size=1",
                           ec=col, fc='#FFFFFF', lw=1.6)
        ax.add_patch(p)
        hp = FancyBboxPatch((x - w/2, y + h/2 - 4.5), w, 4.5, boxstyle="round,pad=0.2,rounding_size=0.5",
                            ec=col, fc=col, lw=1)
        ax.add_patch(hp)
        ax.text(x, y + h/2 - 2.2, title, ha='center', va='center', fontsize=6.8, fontweight='bold', color='#FFFFFF')
        ax.text(x, y - 1.8, desc, ha='center', va='center', fontsize=6.5, color=COLOR_TEXT_MAIN,
                multialignment='center')

    # State Transitions
    def draw_trans(p1, p2, label, style="-|>", col=COLOR_TEXT_MAIN, curve=0):
        ax.annotate(label, xy=p2, xytext=p1,
                    arrowprops=dict(arrowstyle=style, color=col, lw=1.4, mutation_scale=12,
                                    connectionstyle=f"arc3,rad={curve}"),
                    ha='center', va='center', fontsize=6.8, color=col,
                    bbox=dict(boxstyle='square,pad=0.15', fc='#FFFFFF', ec='none', alpha=0.9))

    draw_trans((17, 65), (21, 65), "Press SOS", col=COLOR_PRIMARY)
    draw_trans((35, 65), (40, 65), "T = 0 elapsed", col=COLOR_ACCENT)
    draw_trans((56, 65), (63, 65), "Select Contact #1", col=COLOR_DANGER)
    
    # Success branch
    draw_trans((72, 57), (72, 33), "status == 'completed'\n(Answered)", col=COLOR_SUCCESS)

    # Busy / No answer branch
    draw_trans((63, 60), (55, 33), "status in (busy, no-answer, failed)", col='#6366F1')

    # Next contact loop
    draw_trans((57, 33), (65, 57), "More Contacts exist\n(k < N)", col=COLOR_WARNING, curve=0.2)

    # Exhausted branch
    draw_trans((39, 25), (29, 25), "k == N (None left)", col=COLOR_TEXT_MUTED)

    plt.tight_layout()
    path = os.path.join(OUT_DIR, "fig7_sos_state_machine.png")
    plt.savefig(path, facecolor=fig.get_facecolor(), edgecolor='none')
    plt.close()
    print("Saved:", path)

# -------------------------------------------------------------
# DIAGRAM 8: Location Sharing & Token Lifecycle
# -------------------------------------------------------------
def generate_diagram_8():
    fig, ax = plt.subplots(figsize=(11, 6.5), dpi=300)
    fig.patch.set_facecolor(COLOR_BG)
    ax.set_facecolor(COLOR_BG)
    ax.set_xlim(0, 100)
    ax.set_ylim(0, 100)
    ax.axis('off')

    ax.text(50, 96, "Figure 8: Cryptographic Token Lifecycle & Live Location Sharing", 
            ha='center', va='center', fontsize=14, fontweight='bold', color=COLOR_TEXT_MAIN)
    ax.text(50, 92.5, "CSPRNG Token Minting, Zero-Auth Recipient Map View & Instant Revocation", 
            ha='center', va='center', fontsize=9.5, color=COLOR_TEXT_MUTED)

    steps = [
        ("1. Token Generation", 15, 60, [
            "random_bytes(32) -> bin2hex()",
            "64-Character Hex Entropy (256-bit)",
            "Stored in location_share_tokens",
            "Default TTL: 120 minutes"
        ], COLOR_PRIMARY),
        ("2. Distribution Gateway", 40, 60, [
            "Encapsulate in shareable URL:",
            "https://app/live.html?token={tok}",
            "Dispatched via SMS & WhatsApp",
            "QR Code generation for in-person share"
        ], COLOR_ACCENT),
        ("3. Authenticated Recipient Ingestion", 65, 60, [
            "Recipient opens live.html in browser",
            "Zero login or app install needed",
            "GET /api/location/share/stream?token=...",
            "SSE Real-Time Push or 3s Polling"
        ], '#6366F1'),
        ("4. Revocation & Expiry", 90, 60, [
            "User clicks 'Stop Sharing' in UI",
            "UPDATE is_active = 0, revoked_at = NOW()",
            "Subsequent token requests return HTTP 410 Gone",
            "Telemetry stream terminates immediately"
        ], COLOR_DANGER)
    ]

    for title, x, y, items, col in steps:
        p = FancyBboxPatch((x - 11, y - 22), 22, 44, boxstyle="round,pad=0.3,rounding_size=1",
                           ec=col, fc='#FFFFFF', lw=1.5)
        ax.add_patch(p)
        hp = FancyBboxPatch((x - 11, y + 15), 22, 7, boxstyle="round,pad=0.2,rounding_size=0.5",
                            ec=col, fc=col, lw=1)
        ax.add_patch(hp)
        ax.text(x, y + 18.5, title, ha='center', va='center', fontsize=7.5, fontweight='bold', color='#FFFFFF')
        
        iy = y + 10
        for it in items:
            ax.text(x, iy, it, ha='center', va='center', fontsize=6.8, color=COLOR_TEXT_MAIN, wrap=True,
                    multialignment='center')
            iy -= 7

    # Flow arrows
    for x_arr in [26, 51, 76]:
        ax.annotate('', xy=(x_arr + 3, 60), xytext=(x_arr, 60),
                    arrowprops=dict(arrowstyle="-|>", color=COLOR_PRIMARY, lw=1.8, mutation_scale=12))

    # Security banner below
    sb = FancyBboxPatch((8, 10), 84, 16, boxstyle="round,pad=0.3,rounding_size=0.8",
                        ec=COLOR_SUCCESS, fc=COLOR_SUCCESS_LIGHT, lw=1.2)
    ax.add_patch(sb)
    ax.text(50, 18, "Cryptographic Security Guarantees:", ha='center', fontsize=8.5, fontweight='bold', color='#14532D')
    ax.text(50, 13, "• Token space 2^256 makes brute-force enumeration mathematically infeasible.\n• Tokens grant read-only telemetry access scoped strictly to the current session (no user profile or contact exposure).\n• One-click revocation immediately severs live coordinate streaming across all viewer clients.",
            ha='center', fontsize=7.2, color='#166534', multialignment='center')

    plt.tight_layout()
    path = os.path.join(OUT_DIR, "fig8_location_sharing_lifecycle.png")
    plt.savefig(path, facecolor=fig.get_facecolor(), edgecolor='none')
    plt.close()
    print("Saved:", path)

# -------------------------------------------------------------
# DIAGRAM 9: Dual-Engine AI Safety Assistant Architecture
# -------------------------------------------------------------
def generate_diagram_9():
    fig, ax = plt.subplots(figsize=(11, 7), dpi=300)
    fig.patch.set_facecolor(COLOR_BG)
    ax.set_facecolor(COLOR_BG)
    ax.set_xlim(0, 100)
    ax.set_ylim(0, 100)
    ax.axis('off')

    ax.text(50, 96, "Figure 9: Dual-Engine AI Safety Assistant Architecture", 
            ha='center', va='center', fontsize=14, fontweight='bold', color=COLOR_TEXT_MAIN)
    ax.text(50, 92.5, "Deterministic Rule Engine (Zero-Latency Fallback) + Bounded Context LLM Proxy", 
            ha='center', va='center', fontsize=9.5, color=COLOR_TEXT_MUTED)

    # Left: User Input
    p_in = FancyBboxPatch((4, 45), 18, 30, boxstyle="round,pad=0.3,rounding_size=1",
                          ec=COLOR_PRIMARY, fc='#FFFFFF', lw=1.5)
    ax.add_patch(p_in)
    ax.text(13, 71, "User Query\n& App State", ha='center', va='center', fontsize=8.5, fontweight='bold', color=COLOR_PRIMARY)
    ax.text(13, 56, "• Natural language text\n• Current GPS lat/lng\n• Active SOS state\n• Battery & Night mode",
            ha='center', va='center', fontsize=7, color=COLOR_TEXT_MAIN)

    # Middle Center: Intent Classifier & Router
    p_router = FancyBboxPatch((28, 45), 20, 30, boxstyle="round,pad=0.3,rounding_size=1",
                              ec=COLOR_ACCENT, fc='#FFFFFF', lw=1.5)
    ax.add_patch(p_router)
    ax.text(38, 71, "Safety Intent\nRouter", ha='center', va='center', fontsize=8.5, fontweight='bold', color=COLOR_ACCENT)
    ax.text(38, 56, "Regex & Keyword\nHeuristics:\n• 'follow', 'stalk'\n• 'cab', 'taxi'\n• 'sos', 'emergency'\n• 'timer', 'checkin'",
            ha='center', va='center', fontsize=7, color=COLOR_TEXT_MAIN)

    # Top Branch: Rule Engine
    p_rule = FancyBboxPatch((55, 60), 40, 26, boxstyle="round,pad=0.3,rounding_size=1",
                            ec=COLOR_SUCCESS, fc='#FFFFFF', lw=1.5)
    ax.add_patch(p_rule)
    ax.text(75, 82, "Primary Deterministic Engine (RuleBasedSafetyAdvisor.php)", ha='center', va='center',
            fontsize=8, fontweight='bold', color=COLOR_SUCCESS)
    ax.text(75, 71, "• Zero latency (<5ms execution)\n• Guaranteed safety protocol compliance (no hallucination)\n• Injects UI Action Chips: [Share Live Location], [Start Timer], [Trigger SOS]\n• Fully operational without external API keys or Internet access",
            ha='center', va='center', fontsize=7, color=COLOR_TEXT_MAIN)

    # Bottom Branch: LLM Proxy
    p_llm = FancyBboxPatch((55, 20), 40, 28, boxstyle="round,pad=0.3,rounding_size=1",
                           ec='#6366F1', fc='#FFFFFF', lw=1.5)
    ax.add_patch(p_llm)
    ax.text(75, 44, "Secondary External LLM Proxy (ExternalLLMProvider.php)", ha='center', va='center',
            fontsize=8, fontweight='bold', color='#6366F1')
    ax.text(75, 31, "• Engaged only when API key is provided and query is general conversational\n• Strict System Guardrail: 'You are Gavali Safety Advisor. Never claim to have dispatched police directly.'\n• Context memory bounded to last 6 dialogue turns in assistant_messages\n• Automatic fallback to Rule Engine on HTTP timeout (3,000ms)",
            ha='center', va='center', fontsize=7, color=COLOR_TEXT_MAIN)

    # Connections
    ax.annotate('', xy=(28, 60), xytext=(22, 60), arrowprops=dict(arrowstyle="-|>", color=COLOR_PRIMARY, lw=1.8))
    ax.annotate('Keyword / Emergency Match', xy=(55, 73), xytext=(48, 65),
                arrowprops=dict(arrowstyle="-|>", color=COLOR_SUCCESS, lw=1.5),
                fontsize=6.8, color=COLOR_SUCCESS, va='bottom')
    ax.annotate('General Dialogue & Key Present', xy=(55, 34), xytext=(48, 55),
                arrowprops=dict(arrowstyle="-|>", color='#6366F1', lw=1.5),
                fontsize=6.8, color='#6366F1', va='top')

    # Output convergence
    ax.text(50, 8, "Strict Architectural Safety Contract: The AI Assistant is an informational triage and emergency guidance tool.\nIt never bypasses the physical SOS state machine and cannot fabricate emergency responder dispatch.",
            ha='center', va='center', fontsize=7.8, color=COLOR_DANGER, fontweight='bold')

    plt.tight_layout()
    path = os.path.join(OUT_DIR, "fig9_ai_assistant_architecture.png")
    plt.savefig(path, facecolor=fig.get_facecolor(), edgecolor='none')
    plt.close()
    print("Saved:", path)

# -------------------------------------------------------------
# DIAGRAM 10: Future Cloud & Mobile Production Architecture
# -------------------------------------------------------------
def generate_diagram_10():
    fig, ax = plt.subplots(figsize=(11, 7.5), dpi=300)
    fig.patch.set_facecolor(COLOR_BG)
    ax.set_facecolor(COLOR_BG)
    ax.set_xlim(0, 100)
    ax.set_ylim(0, 100)
    ax.axis('off')

    ax.text(50, 96, "Figure 10: Future Production Cloud & Native Packaging Architecture", 
            ha='center', va='center', fontsize=14, fontweight='bold', color=COLOR_TEXT_MAIN)
    ax.text(50, 92.5, "Migration from Localhost XAMPP to High-Availability Cloud (AWS/OCI + Docker + Capacitor)", 
            ha='center', va='center', fontsize=9.5, color=COLOR_TEXT_MUTED)

    # 3 Large Columns: Mobile Clients, Cloud Backend, Managed Services
    cols = [
        ("Mobile Client Packaging", 18, [
            "Android APK (Capacitor Bridge)",
            "iOS App Bundle (Swift / Capacitor)",
            "Background Geolocation Plugin",
            "Hardware Button SOS Trigger",
            "Biometric Quick Unlock"
        ], COLOR_PRIMARY),
        ("High-Availability Cloud Cluster", 50, [
            "Cloudflare Edge CDN (DDoS & WAF)",
            "Nginx Reverse Proxy & SSL Termination",
            "PHP-FPM 8.2 Container Auto-Scaling",
            "Redis 7.0 (Session Cache & Rate Limiting)",
            "PostgreSQL 16 Cluster + PostGIS"
        ], COLOR_ACCENT),
        ("Production Telephony & Cloud Services", 82, [
            "Twilio Voice (Elastic SIP Trunking)",
            "Meta WhatsApp Cloud API Gateway",
            "Self-Hosted OSRM High-Performance Engine",
            "AWS S3 (Encrypted Audio Evidence)",
            "Firebase Cloud Messaging (FCM High-Priority)"
        ], '#6366F1')
    ]

    for title, x, items, col in cols:
        p = FancyBboxPatch((x - 14, 15), 28, 72, boxstyle="round,pad=0.4,rounding_size=1.2",
                           ec=col, fc='#FFFFFF', lw=1.5)
        ax.add_patch(p)
        hp = FancyBboxPatch((x - 14, 80), 28, 7, boxstyle="round,pad=0.2,rounding_size=0.6",
                            ec=col, fc=col, lw=1)
        ax.add_patch(hp)
        ax.text(x, 83.5, title, ha='center', va='center', fontsize=8, fontweight='bold', color='#FFFFFF')

        iy = 72
        for it in items:
            ip = FancyBboxPatch((x - 12.5, iy - 4), 25, 8, boxstyle="round,pad=0.2,rounding_size=0.5",
                                ec='#CBD5E1', fc=COLOR_CARD_BG, lw=1)
            ax.add_patch(ip)
            ax.text(x, iy, it, ha='center', va='center', fontsize=7, color=COLOR_TEXT_MAIN)
            iy -= 11.5

    # Connectors
    ax.annotate('', xy=(36, 52), xytext=(32, 52), arrowprops=dict(arrowstyle="-|>", color=COLOR_PRIMARY, lw=2))
    ax.annotate('', xy=(68, 52), xytext=(64, 52), arrowprops=dict(arrowstyle="-|>", color=COLOR_ACCENT, lw=2))

    # Bottom Migration Benefits
    bb = FancyBboxPatch((4, 3), 92, 9, boxstyle="round,pad=0.3,rounding_size=0.6",
                        ec=COLOR_SUCCESS, fc=COLOR_SUCCESS_LIGHT, lw=1)
    ax.add_patch(bb)
    ax.text(50, 7.5, "Production Roadmap Target: Replaces SQLite WAL with PostGIS geospatial indexing (ST_DWithin queries);\nreplaces public OSRM demo server with dedicated instance, guaranteeing 99.99% emergency SLA and sub-50ms latency.",
            ha='center', va='center', fontsize=7.5, color='#14532D', multialignment='center')

    plt.tight_layout()
    path = os.path.join(OUT_DIR, "fig10_future_production_architecture.png")
    plt.savefig(path, facecolor=fig.get_facecolor(), edgecolor='none')
    plt.close()
    print("Saved:", path)

if __name__ == '__main__':
    print("Generating all 10 technical architecture diagrams...")
    generate_diagram_1()
    generate_diagram_2()
    generate_diagram_3()
    generate_diagram_4()
    generate_diagram_5()
    generate_diagram_6()
    generate_diagram_7()
    generate_diagram_8()
    generate_diagram_9()
    generate_diagram_10()
    print("All diagrams generated successfully!")
