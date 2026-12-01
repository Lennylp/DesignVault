<?php
namespace DesignVault\Infrastructure;

if (!defined('ABSPATH')) { exit; }

/**
 * Persistence for repositories and their access tokens. The design-system data
 * itself lives in immutable version snapshots (see VersionStore); there are no
 * branches. The legacy dv_branches table is read once for migration only.
 */
final class RepositoryStore {
    private $db;
    private $repositories;
    private $tokens;
    private $branches;
    private $versions;

    public function __construct() {
        global $wpdb;
        $this->db = $wpdb;
        $this->repositories = $wpdb->prefix . 'dv_repositories';
        $this->tokens = $wpdb->prefix . 'dv_tokens';
        $this->branches = $wpdb->prefix . 'dv_branches';
        $this->versions = $wpdb->prefix . 'dv_versions';
    }

    public function create_repository($name, $description, $owner_id) {
        $id = wp_generate_uuid4();
        $slug = bin2hex(random_bytes(16));
        $ok = $this->db->insert($this->repositories, array(
            'id' => $id, 'slug' => $slug, 'name' => $name, 'description' => $description,
            'owner_id' => $owner_id, 'created_at' => current_time('mysql', true),
        ), array('%s', '%s', '%s', '%s', '%d', '%s'));
        // The initial version is created lazily on first API access.
        return $ok ? $this->get_repository($id) : false;
    }

    public function get_repository($id) {
        return $this->db->get_row($this->db->prepare("SELECT id, slug, name, description, owner_id, created_at, archived_at FROM {$this->repositories} WHERE id = %s OR slug = %s LIMIT 1", $id, $id), ARRAY_A);
    }

    public function get_repositories($archived = false) {
        $condition = $archived ? 'IS NOT NULL' : 'IS NULL';
        return $this->db->get_results("SELECT id, slug, name, description, owner_id, created_at, archived_at FROM {$this->repositories} WHERE archived_at {$condition} ORDER BY created_at DESC", ARRAY_A) ?: array();
    }

    public function update_repository($id, $name, $description) {
        $updated = $this->db->update($this->repositories, array('name' => $name, 'description' => $description), array('id' => $id), array('%s', '%s'), array('%s'));
        return $updated !== false;
    }

    public function archive_repository($id) {
        $updated = $this->db->update($this->repositories, array('archived_at' => current_time('mysql', true)), array('id' => $id, 'archived_at' => null), array('%s'), array('%s', '%s'));
        return $updated !== false && $updated > 0;
    }

    public function restore_repository($id) {
        $updated = $this->db->update($this->repositories, array('archived_at' => null), array('id' => $id), array('%s'), array('%s'));
        return $updated !== false && $updated > 0;
    }

    public function delete_repository($id) {
        if (!$this->get_repository($id)) { return false; }
        $media_ids = get_posts(array('post_type'=>'attachment','post_status'=>'inherit','posts_per_page'=>-1,'fields'=>'ids','meta_key'=>'_designvault_repository_id','meta_value'=>$id));
        $this->db->query('START TRANSACTION');
        $this->db->delete($this->versions, array('repository_id' => $id), array('%s'));
        $this->db->delete($this->branches, array('repository_id' => $id), array('%s'));
        $tokens_deleted = $this->db->delete($this->tokens, array('repository_id' => $id), array('%s'));
        $repository_deleted = $this->db->delete($this->repositories, array('id' => $id), array('%s'));
        if ($tokens_deleted === false || $repository_deleted !== 1) {
            $this->db->query('ROLLBACK');
            return false;
        }
        $this->db->query('COMMIT');
        foreach ($media_ids as $media_id) {
            if ((string)get_post_meta($media_id, '_designvault_repository_id', true) === (string)$id) { wp_delete_attachment((int)$media_id, true); }
        }
        return true;
    }

    public function get_tokens($repository_id) {
        return $this->db->get_results($this->db->prepare("SELECT id, name, permission, created_at, (token_ciphertext IS NOT NULL AND token_ciphertext <> '') AS has_secret FROM {$this->tokens} WHERE repository_id = %s AND revoked_at IS NULL ORDER BY created_at DESC", $repository_id), ARRAY_A) ?: array();
    }

    public function get_repository_for_token($token) {
        if (!is_string($token) || strpos($token, 'dv_') !== 0) { return false; }
        $hash = hash('sha256', $token);
        $record = $this->db->get_row($this->db->prepare(
            "SELECT r.id, r.slug, r.name, r.description, r.owner_id, r.created_at, r.archived_at, t.permission, t.token_hash FROM {$this->tokens} t INNER JOIN {$this->repositories} r ON r.id = t.repository_id WHERE t.token_hash = %s AND t.revoked_at IS NULL LIMIT 1",
            $hash
        ), ARRAY_A);
        if (!$record || !hash_equals($record['token_hash'], $hash)) { return false; }
        unset($record['token_hash']);
        return $record;
    }

    public function create_token($repository_id, $name, $permission) {
        $token = 'dv_' . bin2hex(random_bytes(32));
        $ciphertext = \DesignVault\Versioning\TokenSecret::encrypt($token, wp_salt('auth'));
        if ($ciphertext === false) { return false; }
        $ok = $this->db->insert($this->tokens, array(
            'repository_id' => $repository_id, 'name' => $name,
            'token_hash' => hash('sha256', $token), 'token_ciphertext' => $ciphertext, 'permission' => $permission,
            'created_at' => current_time('mysql', true), 'revoked_at' => null,
        ), array('%s', '%s', '%s', '%s', '%s', '%s', '%s'));
        return $ok ? array('id' => (int) $this->db->insert_id, 'token' => $token) : false;
    }

    public function get_token_secret($repository_id, $token_id) {
        $ciphertext = $this->db->get_var($this->db->prepare(
            "SELECT token_ciphertext FROM {$this->tokens} WHERE repository_id = %s AND id = %d AND revoked_at IS NULL",
            $repository_id, (int) $token_id
        ));
        if (!is_string($ciphertext) || $ciphertext === '') { return false; }
        return \DesignVault\Versioning\TokenSecret::decrypt($ciphertext, wp_salt('auth'));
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
