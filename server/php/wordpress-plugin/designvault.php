<?php
/**
 * Plugin Name: DesignVault API
 * Description: REST API and native WordPress repository management for DesignVault.
 * Version: 0.2.1
 * Requires at least: 6.2
 * Requires PHP: 7.4
 * Author: DesignVault
 * Text Domain: designvault
 */

if (!defined('ABSPATH')) { exit; }

define('DESIGNVAULT_VERSION', '0.3.0');
define('DESIGNVAULT_DB_VERSION', '4');
define('DESIGNVAULT_PLUGIN_FILE', __FILE__);

require_once __DIR__ . '/src/Infrastructure/Installer.php';
require_once __DIR__ . '/src/Infrastructure/RepositoryStore.php';
require_once __DIR__ . '/src/Infrastructure/VersionStore.php';
require_once __DIR__ . '/src/Versioning/Ids.php';
require_once __DIR__ . '/src/Versioning/SnapshotDiff.php';
require_once __DIR__ . '/src/Versioning/Validator.php';
require_once __DIR__ . '/src/Domain/RepositoryService.php';
require_once __DIR__ . '/src/Domain/VersionService.php';
require_once __DIR__ . '/src/Api/RestController.php';
require_once __DIR__ . '/src/Admin/AdminPage.php';

register_activation_hook(__FILE__, array('DesignVault\\Infrastructure\\Installer', 'activate'));
add_action('plugins_loaded', array('DesignVault\\Infrastructure\\Installer', 'maybe_migrate'));
add_action('rest_api_init', array('DesignVault\\Api\\RestController', 'register_routes'));
add_action('admin_menu', array('DesignVault\\Admin\\AdminPage', 'register_menu'));
