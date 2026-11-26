-- AI-Based Women Safety & Security Alert System
-- Master Database Schema (ANSI SQL / SQLite / MySQL compatible)

-- 1. Users
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(128) NOT NULL,
    email VARCHAR(191) UNIQUE NOT NULL,
    phone VARCHAR(32) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    avatar VARCHAR(255) DEFAULT 'assets/avatar.png',
    status VARCHAR(32) DEFAULT 'active',
    auth_provider VARCHAR(32) DEFAULT 'email',
    google_id VARCHAR(128) NULL,
    email_verified_at DATETIME NULL,
    phone_verified_at DATETIME NULL,
    created_at DATETIME NOT NULL,
    updated_at DATETIME NOT NULL,
    last_login_at DATETIME NULL
);

-- 2. User Authentication Tokens
CREATE TABLE IF NOT EXISTS user_tokens (
    token VARCHAR(128) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    device_info VARCHAR(255) NULL,
    expires_at DATETIME NOT NULL,
    created_at DATETIME NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 3. Emergency Contacts
CREATE TABLE IF NOT EXISTS emergency_contacts (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    name VARCHAR(128) NOT NULL,
    phone_number VARCHAR(32) NOT NULL,
    relationship VARCHAR(64) NOT NULL,
    priority INTEGER NOT NULL,
    call_enabled INTEGER NOT NULL DEFAULT 1,
    sms_enabled INTEGER NOT NULL DEFAULT 1,
    push_enabled INTEGER NOT NULL DEFAULT 1,
    whatsapp_location_enabled INTEGER NOT NULL DEFAULT 1,
    is_active INTEGER NOT NULL DEFAULT 1,
    avatar_class VARCHAR(64) DEFAULT 'avatar-purple',
    badge_class VARCHAR(64) DEFAULT 'badge-purple',
    created_at DATETIME NOT NULL,
    updated_at DATETIME NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 4. Emergency & Live Sessions
CREATE TABLE IF NOT EXISTS emergency_sessions (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    session_type VARCHAR(32) NOT NULL, -- 'SOS', 'LOCATION_SHARE', 'JOURNEY'
    status VARCHAR(32) NOT NULL,       -- 'ACTIVE', 'RESOLVED', 'CANCELLED', 'EXPIRED'
    trigger_type VARCHAR(32) DEFAULT 'HOLD_BUTTON',
    auth_secret VARCHAR(128) NOT NULL,
    meta_json TEXT NULL,
    started_at DATETIME NOT NULL,
    ended_at DATETIME NULL,
    ended_reason VARCHAR(128) NULL,
    last_latitude REAL NULL,
    last_longitude REAL NULL,
    last_accuracy REAL NULL,
    last_speed REAL NULL,
    last_heading REAL NULL,
    last_location_at DATETIME NULL,
    created_at DATETIME NOT NULL,
    updated_at DATETIME NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 5. Emergency Call Escalation Attempts (State Machine)
CREATE TABLE IF NOT EXISTS call_attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    emergency_session_id VARCHAR(64) NOT NULL,
    contact_id VARCHAR(64) NOT NULL,
    attempt_number INTEGER NOT NULL,
    status VARCHAR(32) NOT NULL, -- 'queued', 'dialing', 'ringing', 'answered', 'rejected', 'no_answer', 'unreachable', 'failed', 'completed', 'skipped'
    started_at DATETIME NOT NULL,
    answered_at DATETIME NULL,
    ended_at DATETIME NULL,
    failure_reason VARCHAR(255) NULL,
    provider_call_id VARCHAR(128) NULL,
    created_at DATETIME NOT NULL,
    FOREIGN KEY (emergency_session_id) REFERENCES emergency_sessions(id) ON DELETE CASCADE,
    FOREIGN KEY (contact_id) REFERENCES emergency_contacts(id) ON DELETE CASCADE
);

-- 6. Emergency Multi-Channel Alert Deliveries (SMS, Push, WhatsApp)
CREATE TABLE IF NOT EXISTS alert_deliveries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    emergency_session_id VARCHAR(64) NOT NULL,
    contact_id VARCHAR(64) NOT NULL,
    channel VARCHAR(32) NOT NULL, -- 'sms', 'push', 'whatsapp', 'call'
    status VARCHAR(32) NOT NULL,  -- 'queued', 'sent', 'delivered', 'failed', 'not_configured', 'skipped'
    provider VARCHAR(64) NULL,
    provider_message_id VARCHAR(128) NULL,
    message_body TEXT NULL,
    error_code VARCHAR(64) NULL,
    failure_reason VARCHAR(255) NULL,
    sent_at DATETIME NULL,
    delivered_at DATETIME NULL,
    failed_at DATETIME NULL,
    created_at DATETIME NOT NULL,
    FOREIGN KEY (emergency_session_id) REFERENCES emergency_sessions(id) ON DELETE CASCADE,
    FOREIGN KEY (contact_id) REFERENCES emergency_contacts(id) ON DELETE CASCADE
);

-- 6b. Device Push Tokens for Gavali Registered Users (Web Push / FCM)
CREATE TABLE IF NOT EXISTS device_tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id VARCHAR(64) NOT NULL,
    token TEXT NOT NULL,
    platform VARCHAR(32) NOT NULL DEFAULT 'web', -- 'web', 'android', 'ios'
    endpoint TEXT NULL,
    auth_key TEXT NULL,
    p256dh_key TEXT NULL,
    updated_at DATETIME NOT NULL,
    created_at DATETIME NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 7. High-Frequency Real GPS Location Telemetry
CREATE TABLE IF NOT EXISTS location_updates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id VARCHAR(64) NOT NULL,
    latitude REAL NOT NULL,
    longitude REAL NOT NULL,
    accuracy REAL NULL,
    speed REAL NULL,
    heading REAL NULL,
    altitude REAL NULL,
    recorded_at DATETIME NOT NULL,
    created_at DATETIME NOT NULL,
    FOREIGN KEY (session_id) REFERENCES emergency_sessions(id) ON DELETE CASCADE
);

-- 8. Cryptographic Live-Location Access Tokens for Contacts
CREATE TABLE IF NOT EXISTS location_share_tokens (
    token VARCHAR(128) PRIMARY KEY,
    session_id VARCHAR(64) NOT NULL,
    contact_id VARCHAR(64) NULL,
    contact_name VARCHAR(128) NOT NULL,
    contact_channel VARCHAR(32) NULL,
    is_revoked INTEGER NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL,
    expires_at DATETIME NOT NULL,
    FOREIGN KEY (session_id) REFERENCES emergency_sessions(id) ON DELETE CASCADE
);

-- 9. Journey Mode
CREATE TABLE IF NOT EXISTS journeys (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    destination_name VARCHAR(191) NOT NULL,
    destination_address VARCHAR(255) NULL,
    destination_latitude REAL NULL,
    destination_longitude REAL NULL,
    origin_latitude REAL NULL,
    origin_longitude REAL NULL,
    trusted_contact_id VARCHAR(64) NULL,
    status VARCHAR(32) NOT NULL, -- 'planned', 'active', 'on_track', 'off_track', 'completed', 'cancelled'
    eta_minutes INTEGER NULL,
    estimated_duration_minutes INTEGER NULL,
    started_at DATETIME NOT NULL,
    ended_at DATETIME NULL,
    created_at DATETIME NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 10. Safety Timers
CREATE TABLE IF NOT EXISTS safety_timers (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    duration_seconds INTEGER NOT NULL,
    started_at DATETIME NOT NULL,
    expires_at DATETIME NOT NULL,
    status VARCHAR(32) NOT NULL, -- 'active', 'completed', 'cancelled', 'expired', 'escalated'
    completed_at DATETIME NULL,
    emergency_session_id VARCHAR(64) NULL,
    created_at DATETIME NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 11. Privacy Settings
CREATE TABLE IF NOT EXISTS privacy_settings (
    user_id VARCHAR(64) PRIMARY KEY,
    location_privacy INTEGER NOT NULL DEFAULT 1,
    location_history INTEGER NOT NULL DEFAULT 0,
    data_retention_days INTEGER NOT NULL DEFAULT 30,
    analytics_enabled INTEGER NOT NULL DEFAULT 0,
    updated_at DATETIME NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 12. Safety Preferences
CREATE TABLE IF NOT EXISTS safety_preferences (
    user_id VARCHAR(64) PRIMARY KEY,
    sos_countdown_seconds INTEGER NOT NULL DEFAULT 3,
    auto_audio_record INTEGER NOT NULL DEFAULT 1,
    voice_safety_enabled INTEGER NOT NULL DEFAULT 0,
    voice_trigger_phrase VARCHAR(64) DEFAULT 'Help Me',
    updated_at DATETIME NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 13. System & App Notifications
CREATE TABLE IF NOT EXISTS notifications (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    type VARCHAR(32) NOT NULL,
    title VARCHAR(191) NOT NULL,
    message TEXT NOT NULL,
    data_json TEXT NULL,
    read_at DATETIME NULL,
    created_at DATETIME NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 14. AI Safety Assistant Conversations & Prompts
CREATE TABLE IF NOT EXISTS assistant_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id VARCHAR(64) NOT NULL,
    role VARCHAR(32) NOT NULL, -- 'user', 'assistant'
    message TEXT NOT NULL,
    scenario_type VARCHAR(64) NULL,
    recommendations_json TEXT NULL,
    created_at DATETIME NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 15. Security & Audit Logs
CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id VARCHAR(64) NULL,
    event_type VARCHAR(64) NOT NULL,
    ip_address VARCHAR(45) NULL,
    user_agent VARCHAR(255) NULL,
    details_json TEXT NULL,
    created_at DATETIME NOT NULL
);
