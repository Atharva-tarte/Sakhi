<?php
/**
 * Safety Controller (Safety Timer & Safety Preferences)
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/../repositories/SafetyTimerRepository.php';
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../utils/Response.php';
require_once __DIR__ . '/../utils/Logger.php';

class SafetyController
{
    private SafetyTimerRepository $timerRepo;
    private PDO $pdo;

    public function __construct()
    {
        $this->timerRepo = new SafetyTimerRepository();
        $this->pdo = Database::getConnection();
    }

    public function getActiveTimer(array $user): void
    {
        $timer = $this->timerRepo->getActiveTimer($user['id']);
        Response::success(['timer' => $timer]);
    }

    public function startTimer(array $user, array $body): void
    {
        $durationSeconds = (int)($body['duration_seconds'] ?? 900); // 15 min default
        if ($durationSeconds < 60 || $durationSeconds > 86400) {
            Response::error('INVALID_DURATION', 'Duration must be between 60s and 24 hours.', 422);
        }

        // Cancel previous active timer if any
        $active = $this->timerRepo->getActiveTimer($user['id']);
        if ($active) {
            $this->timerRepo->updateStatus($active['id'], $user['id'], 'cancelled');
        }

        $timerId = $this->timerRepo->startTimer($user['id'], $durationSeconds);
        $timer = $this->timerRepo->getActiveTimer($user['id']);

        Logger::audit('SAFETY_TIMER_STARTED', $user['id'], ['timer_id' => $timerId, 'duration' => $durationSeconds]);
        Response::success(['timer' => $timer], 'Safety timer started.', 201);
    }

    public function confirmTimer(array $user, string $timerId): void
    {
        $this->timerRepo->updateStatus($timerId, $user['id'], 'completed');
        Logger::audit('SAFETY_TIMER_CONFIRMED', $user['id'], ['timer_id' => $timerId]);
        Response::success(null, 'Safety check confirmed. You are safe.');
    }

    public function checkin(array $user, string $timerId): void
    {
        $this->confirmTimer($user, $timerId);
    }

    public function cancelTimer(array $user, string $timerId): void
    {
        $this->timerRepo->updateStatus($timerId, $user['id'], 'cancelled');
        Logger::audit('SAFETY_TIMER_CANCELLED', $user['id'], ['timer_id' => $timerId]);
        Response::success(null, 'Safety timer cancelled.');
    }

    public function getPreferences(array $user): void
    {
        $stmt = $this->pdo->prepare("SELECT * FROM safety_preferences WHERE user_id = :uid LIMIT 1");
        $stmt->execute([':uid' => $user['id']]);
        $pref = $stmt->fetch();

        if (!$pref) {
            $now = gmdate('Y-m-d H:i:s');
            $this->pdo->prepare("
                INSERT INTO safety_preferences (user_id, sos_countdown_seconds, auto_audio_record, voice_safety_enabled, voice_trigger_phrase, updated_at)
                VALUES (:uid, 3, 1, 0, 'Help Me', :now)
            ")->execute([':uid' => $user['id'], ':now' => $now]);
            $pref = [
                'user_id' => $user['id'],
                'sos_countdown_seconds' => 3,
                'auto_audio_record' => 1,
                'voice_safety_enabled' => 0,
                'voice_trigger_phrase' => 'Help Me'
            ];
        }

        Response::success([
            'preferences' => [
                'sos_countdown_seconds' => (int)$pref['sos_countdown_seconds'],
                'auto_audio_record' => (bool)$pref['auto_audio_record'],
                'voice_safety_enabled' => (bool)$pref['voice_safety_enabled'],
                'voice_trigger_phrase' => $pref['voice_trigger_phrase']
            ]
        ]);
    }

    public function updatePreferences(array $user, array $body): void
    {
        $fields = [];
        $params = [':uid' => $user['id'], ':now' => gmdate('Y-m-d H:i:s')];

        if (isset($body['sos_countdown_seconds'])) {
            $fields[] = "sos_countdown_seconds = :sc";
            $params[':sc'] = max(1, min(10, (int)$body['sos_countdown_seconds']));
        }
        if (isset($body['auto_audio_record'])) {
            $fields[] = "auto_audio_record = :aar";
            $params[':aar'] = (int)$body['auto_audio_record'];
        }
        if (isset($body['voice_safety_enabled'])) {
            $fields[] = "voice_safety_enabled = :vse";
            $params[':vse'] = (int)$body['voice_safety_enabled'];
        }
        if (isset($body['voice_trigger_phrase'])) {
            $fields[] = "voice_trigger_phrase = :vtp";
            $params[':vtp'] = trim((string)$body['voice_trigger_phrase']);
        }

        if (!empty($fields)) {
            $sql = "UPDATE safety_preferences SET " . implode(', ', $fields) . ", updated_at = :now WHERE user_id = :uid";
            $this->pdo->prepare($sql)->execute($params);
        }

        $this->getPreferences($user);
    }
}
