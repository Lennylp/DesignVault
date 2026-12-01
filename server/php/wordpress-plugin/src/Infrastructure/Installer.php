<?php
namespace DesignVault\Infrastructure;

if (!defined('ABSPATH')) { exit; }

final class Installer {
    public static function activate() { self::migrate(); }

    public static function maybe_migrate() {
        if (get_option('designvault_db_version') !== DESIGNVAULT_DB_VERSION) { self::migrate(); }
    }

    private static function migrate() {
        global $wpdb;
        require_once ABSPATH . 'wp-admin/includes/upgrade.php';
        $charset = $wpdb->get_charset_collate();
        $repositories = $wpdb->prefix . 'dv_repositories';
        $tokens = $wpdb->prefix . 'dv_tokens';
        $branches = $wpdb->prefix . 'dv_branches';
        dbDelta("CREATE TABLE {$repositories} (
            id char(36) NOT NULL,
            slug char(32) NOT NULL,
            name varchar(190) NOT NULL,
            description text NOT NULL,
            owner_id bigint(20) unsigned NOT NULL,
            created_at datetime NOT NULL,
            archived_at datetime NULL,
            PRIMARY KEY  (id),
            UNIQUE KEY slug (slug),
            KEY owner_id (owner_id)
        ) {$charset};");
        dbDelta("CREATE TABLE {$tokens} (
            id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
            repository_id char(36) NOT NULL,
            name varchar(190) NOT NULL,
            token_hash char(64) NOT NULL,
            token_ciphertext varchar(512) NULL,
            permission varchar(8) NOT NULL,
            created_at datetime NOT NULL,
            revoked_at datetime NULL,
            PRIMARY KEY  (id),
            UNIQUE KEY token_hash (token_hash),
            KEY repository_id (repository_id)
        ) {$charset};");
        dbDelta("CREATE TABLE {$branches} (
            id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
            repository_id char(36) NOT NULL,
            name varchar(100) NOT NULL,
            version varchar(32) NOT NULL DEFAULT '0.1',
            objects longtext NOT NULL,
            updated_at datetime NOT NULL,
            PRIMARY KEY  (id),
            UNIQUE KEY repository_branch (repository_id,name),
            KEY repository_id (repository_id)
        ) {$charset};");
        // Linear, immutable version snapshots (spec §2/§11). No author column —
        // DesignVault has no accounts. The version number is unique per repository.
        $versions = $wpdb->prefix . 'dv_versions';
        dbDelta("CREATE TABLE {$versions} (
            id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
            repository_id char(36) NOT NULL,
            version int(10) unsigned NOT NULL,
            created_at datetime NOT NULL,
            change_description longtext NOT NULL,
            comment text NULL,
            snapshot longtext NOT NULL,
            PRIMARY KEY  (id),
            UNIQUE KEY repository_version (repository_id,version),
            KEY repository_id (repository_id)
        ) {$charset};");
        update_option('designvault_db_version', DESIGNVAULT_DB_VERSION, false);
    }
}
