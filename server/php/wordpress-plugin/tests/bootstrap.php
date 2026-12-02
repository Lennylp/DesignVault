<?php
/**
 * Test bootstrap for the pure-logic unit suite (no WordPress). Versioning diff,
 * change description, validation and id generation have no WP dependency; the few
 * WP functions they reference are shimmed here. Database stores and REST handlers
 * are covered by WordPress integration tests against a real WP install.
 */

if (!defined('ABSPATH')) { define('ABSPATH', __DIR__ . '/'); }

if (!function_exists('wp_json_encode')) {
    function wp_json_encode($data, $options = 0, $depth = 512) { return json_encode($data, $options, $depth); }
}

require_once __DIR__ . '/../src/Versioning/Ids.php';
require_once __DIR__ . '/../src/Versioning/ObjectSchema.php';
require_once __DIR__ . '/../src/Versioning/SnapshotDiff.php';
require_once __DIR__ . '/../src/Versioning/Validator.php';
require_once __DIR__ . '/../src/Versioning/TokenSecret.php';
