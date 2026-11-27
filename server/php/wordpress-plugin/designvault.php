<?php
/**
 * Plugin Name: DesignVault API
 * Description: Versioned REST API for DesignVault repositories.
 * Version: 0.1.0
 * Requires at least: 6.2
 * Requires PHP: 7.4
 * Author: DesignVault
 * Text Domain: designvault
 */

if (!defined('ABSPATH')) { exit; }

define('DESIGNVAULT_VERSION', '0.1.0');
define('DESIGNVAULT_DB_VERSION', '1');
define('DESIGNVAULT_PLUGIN_FILE', __FILE__);

require_once __DIR__ . '/src/Infrastructure/Installer.php';
require_once __DIR__ . '/src/Infrastructure/RepositoryStore.php';
require_once __DIR__ . '/src/Domain/RepositoryService.php';
require_once __DIR__ . '/src/Api/RestController.php';

register_activation_hook(__FILE__, array('DesignVault\\Infrastructure\\Installer', 'activate'));
add_action('plugins_loaded', array('DesignVault\\Infrastructure\\Installer', 'maybe_migrate'));
add_action('rest_api_init', array('DesignVault\\Api\\RestController', 'register_routes'));
