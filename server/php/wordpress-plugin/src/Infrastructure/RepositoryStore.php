<?php
namespace DesignVault\Infrastructure;

if (!defined('ABSPATH')) { exit; }

final class RepositoryStore {
    private $db;
    private $repositories;
    private $tokens;

    public function __construct() {
        global $wpdb;
        $this->db = $wpdb;
        $this->repositories = $wpdb->prefix . 'dv_repositories';
        $this->tokens = $wpdb->prefix . 'dv_tokens';
    }

    public function create_repository($name, $description, $owner_id) {
        $id = wp_generate_uuid4();
        $slug = bin2hex(random_bytes(16));
        $ok = $this->db->insert($this->repositories, array(
            'id' => $id, 'slug' => $slug, 'name' => $name, 'description' => $description,
            'owner_id' => $owner_id, 'created_at' => current_time('mysql', true),
        ), array('%s', '%s', '%s', '%s', '%d', '%s'));
        return $ok ? $this->get_repository($id) : false;
    }

    public function get_repository($id) {
        return $this->db->get_row($this->db->prepare("SELECT id, slug, name, description, owner_id, created_at FROM {$this->repositories} WHERE id = %s OR slug = %s LIMIT 1", $id, $id), ARRAY_A);
    }

    public function create_token($repository_id, $name, $permission) {
        $token = 'dv_' . bin2hex(random_bytes(32));
        $ok = $this->db->insert($this->tokens, array(
            'repository_id' => $repository_id, 'name' => $name,
            'token_hash' => hash('sha256', $token), 'permission' => $permission,
            'created_at' => current_time('mysql', true), 'revoked_at' => null,
        ), array('%s', '%s', '%s', '%s', '%s', '%s'));
        return $ok ? array('id' => (int) $this->db->insert_id, 'token' => $token) : false;
    }

    public function revoke_token($repository_id, $token_id) {
        $result = $this->db->query($this->db->prepare(
            "UPDATE {$this->tokens} SET revoked_at = %s WHERE id = %d AND repository_id = %s AND revoked_at IS NULL",
            current_time('mysql', true), (int) $token_id, $repository_id
        ));
        return $result > 0;
    }

    public function authenticate($token, $repository_id) {
        if (!is_string($token) || strpos($token, 'dv_') !== 0) { return false; }
        $hash = hash('sha256', $token);
        $record = $this->db->get_row($this->db->prepare(
            "SELECT token_hash, permission FROM {$this->tokens} WHERE repository_id = %s AND token_hash = %s AND revoked_at IS NULL",
            $repository_id, $hash
        ), ARRAY_A);
        if (!$record || !hash_equals($record['token_hash'], $hash)) { return false; }
        return $record['permission'];
    }
}
