<?php
namespace DesignVault\Infrastructure;

if (!defined('ABSPATH')) { exit; }

/**
 * Persistence for immutable, linear version snapshots (spec §2, §11.1).
 *
 * Each row is a complete, self-contained snapshot of a repository's design
 * system. Rows are never updated after creation. Version numbers are assigned
 * transactionally (SELECT MAX ... FOR UPDATE) so concurrent saves can never
 * produce a duplicate number.
 */
final class VersionStore {
    private $db;
    private $table;

    public function __construct() {
        global $wpdb;
        $this->db = $wpdb;
        $this->table = $wpdb->prefix . 'dv_versions';
    }

    public function count($repository_id) {
        return (int) $this->db->get_var($this->db->prepare("SELECT COUNT(*) FROM {$this->table} WHERE repository_id = %s", $repository_id));
    }

    public function latest($repository_id) {
        $row = $this->db->get_row($this->db->prepare(
            "SELECT * FROM {$this->table} WHERE repository_id = %s ORDER BY version DESC LIMIT 1", $repository_id
        ), ARRAY_A);
        return $row ? $this->hydrate($row) : false;
    }

    public function get($repository_id, $version) {
        $row = $this->db->get_row($this->db->prepare(
            "SELECT * FROM {$this->table} WHERE repository_id = %s AND version = %d LIMIT 1", $repository_id, (int) $version
        ), ARRAY_A);
        return $row ? $this->hydrate($row) : false;
    }

    /** Chronological metadata list (no snapshot payload), newest first. */
    public function history($repository_id) {
        $rows = $this->db->get_results($this->db->prepare(
            "SELECT version, author, created_at, change_description, comment FROM {$this->table} WHERE repository_id = %s ORDER BY version DESC", $repository_id
        ), ARRAY_A) ?: array();
        return array_map(array($this, 'present_meta'), $rows);
    }

    /**
     * Append a new immutable version. Returns the created row (hydrated) or false.
     * The version number is max(version)+1 for the repository, assigned inside a
     * transaction to stay unique under concurrency.
     */
    public function create($repository_id, $snapshot, $author, $description, $comment) {
        $json = function_exists('wp_json_encode') ? wp_json_encode($snapshot) : json_encode($snapshot);
        $now = current_time('mysql', true);
        $this->db->query('START TRANSACTION');
        $next = (int) $this->db->get_var($this->db->prepare(
            "SELECT COALESCE(MAX(version), 0) + 1 FROM {$this->table} WHERE repository_id = %s FOR UPDATE", $repository_id
        ));
        $ok = $this->db->insert($this->table, array(
            'repository_id' => $repository_id,
            'version' => $next,
            'author' => (string) $author,
            'created_at' => $now,
            'change_description' => (string) $description,
            'comment' => $comment !== null && $comment !== '' ? (string) $comment : null,
            'snapshot' => $json,
        ), array('%s', '%d', '%s', '%s', '%s', '%s', '%s'));
        if (!$ok) { $this->db->query('ROLLBACK'); return false; }
        $this->db->query('COMMIT');
        return $this->get($repository_id, $next);
    }

    private function hydrate($row) {
        $snapshot = json_decode($row['snapshot'], true);
        if (!is_array($snapshot)) { $snapshot = array('colors' => array(), 'fonts' => array(), 'paragraphStyles' => array()); }
        return array(
            'version' => (int) $row['version'],
            'author' => $row['author'],
            'createdAt' => gmdate('c', strtotime($row['created_at'] . ' UTC')),
            'changeDescription' => $row['change_description'],
            'comment' => $row['comment'],
            'snapshot' => $snapshot,
        );
    }

    private function present_meta($row) {
        return array(
            'version' => (int) $row['version'],
            'author' => $row['author'],
            'createdAt' => gmdate('c', strtotime($row['created_at'] . ' UTC')),
            'changeDescription' => $row['change_description'],
            'comment' => $row['comment'],
        );
    }
}
