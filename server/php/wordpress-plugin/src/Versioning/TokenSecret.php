<?php
namespace DesignVault\Versioning;

if (!defined('ABSPATH')) { exit; }

/** Encrypts token secrets for admin copy actions; authentication still uses hashes. */
final class TokenSecret {
    public static function encrypt($token, $site_salt) {
        if (!function_exists('openssl_encrypt') || !is_string($token) || $token === '' || !is_string($site_salt) || $site_salt === '') { return false; }
        try { $nonce = random_bytes(12); } catch (\Throwable $error) { return false; }
        $tag = '';
        $cipher = openssl_encrypt($token, 'aes-256-gcm', self::key($site_salt), OPENSSL_RAW_DATA, $nonce, $tag, 'DesignVault token v1', 16);
        if ($cipher === false || strlen($tag) !== 16) { return false; }
        return 'v1:' . base64_encode($nonce . $tag . $cipher);
    }

    public static function decrypt($encoded, $site_salt) {
        if (!function_exists('openssl_decrypt') || !is_string($encoded) || strpos($encoded, 'v1:') !== 0 || !is_string($site_salt) || $site_salt === '') { return false; }
        $payload = base64_decode(substr($encoded, 3), true);
        if ($payload === false || strlen($payload) < 29) { return false; }
        $nonce = substr($payload, 0, 12); $tag = substr($payload, 12, 16); $cipher = substr($payload, 28);
        $plain = openssl_decrypt($cipher, 'aes-256-gcm', self::key($site_salt), OPENSSL_RAW_DATA, $nonce, $tag, 'DesignVault token v1');
        return is_string($plain) ? $plain : false;
    }

    private static function key($site_salt) { return hash_hmac('sha256', 'designvault-token-encryption-v1', $site_salt, true); }
}
