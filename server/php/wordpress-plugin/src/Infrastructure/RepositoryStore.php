<?php
namespace DesignVault\Infrastructure;

if (!defined('ABSPATH')) { exit; }

final class RepositoryStore {
    private $db;
    private $repositories;
    private $tokens;
    private $branches;

    public function __construct() {
        global $wpdb;
        $this->db = $wpdb;
        $this->repositories = $wpdb->prefix . 'dv_repositories';
        $this->tokens = $wpdb->prefix . 'dv_tokens';
        $this->branches = $wpdb->prefix . 'dv_branches';
    }

    public function create_repository($name, $description, $owner_id) {
        $id = wp_generate_uuid4();
        $slug = bin2hex(random_bytes(16));
        $ok = $this->db->insert($this->repositories, array(
            'id' => $id, 'slug' => $slug, 'name' => $name, 'description' => $description,
            'owner_id' => $owner_id, 'created_at' => current_time('mysql', true),
        ), array('%s', '%s', '%s', '%s', '%d', '%s'));
        if (!$ok) { return false; }
        if (!$this->insert_branch($id, 'main', '0.1', array())) {
            $this->db->delete($this->repositories, array('id' => $id), array('%s'));
            return false;
        }
        return $this->get_repository($id);
    }

    private function insert_branch($repository_id, $name, $version, $objects) {
        return $this->db->insert($this->branches, array(
            'repository_id' => $repository_id, 'name' => $name, 'version' => $version,
            'objects' => wp_json_encode(array_values($objects)), 'updated_at' => current_time('mysql', true),
        ), array('%s', '%s', '%s', '%s', '%s'));
    }

    private function ensure_main_branch($repository_id) {
        $this->db->query($this->db->prepare(
            "INSERT IGNORE INTO {$this->branches} (repository_id, name, version, objects, updated_at) VALUES (%s, %s, %s, %s, %s)",
            $repository_id, 'main', '0.1', wp_json_encode(array()), current_time('mysql', true)
        ));
    }

    public function get_branches($repository_id) {
        $this->ensure_main_branch($repository_id);
        return $this->db->get_results($this->db->prepare("SELECT name, version, updated_at AS updatedAt FROM {$this->branches} WHERE repository_id = %s ORDER BY name", $repository_id), ARRAY_A) ?: array();
    }

    public function get_branch($repository_id, $name) {
        $this->ensure_main_branch($repository_id);
        $row = $this->db->get_row($this->db->prepare("SELECT name, version, objects FROM {$this->branches} WHERE repository_id = %s AND name = %s LIMIT 1", $repository_id, $name), ARRAY_A);
        if (!$row) { return false; }
        $row['objects'] = json_decode($row['objects'], true);
        if (!is_array($row['objects'])) { $row['objects'] = array(); }
        return $row;
    }

    public function create_branch($repository_id, $name, $from) {
        if ($this->get_branch($repository_id, $name)) { return false; }
        $source = $this->get_branch($repository_id, $from);
        if (!$source) { return false; }
        $ok = $this->insert_branch($repository_id, $name, $source['version'], $source['objects']);
        return $ok ? array('name' => $name, 'version' => $source['version']) : false;
    }

    public function save_objects($repository_id, $branch_name, $objects) {
        $branch = $this->get_branch($repository_id, $branch_name);
        if (!$branch) { return false; }
        $parts = explode('.', $branch['version']);
        $last = array_pop($parts);
        $parts[] = (string) (((int) $last) + 1);
        $version = implode('.', $parts);
        $updated = $this->db->update($this->branches, array(
            'objects' => wp_json_encode(array_values($objects)), 'version' => $version,
            'updated_at' => current_time('mysql', true),
        ), array('repository_id' => $repository_id, 'name' => $branch_name), array('%s', '%s', '%s'), array('%s', '%s'));
        return $updated === false ? false : $this->get_branch($repository_id, $branch_name);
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
        $repository = $this->get_repository($id);
        if (!$repository) { return false; }
        $branch_rows = $this->db->get_results($this->db->prepare("SELECT objects FROM {$this->branches} WHERE repository_id = %s", $id), ARRAY_A) ?: array();
        $attachment_ids = array();
        foreach ($branch_rows as $branch_row) {
            $objects = json_decode($branch_row['objects'], true);
            foreach (is_array($objects) ? $objects : array() as $object) {
                if (!empty($object['fileUrl']) && function_exists('attachment_url_to_postid')) {
                    $attachment_id = attachment_url_to_postid($object['fileUrl']);
                    if ($attachment_id && get_post_meta($attachment_id, '_designvault_repository_id', true) === $id) { $attachment_ids[] = (int) $attachment_id; }
                }
            }
        }
        $this->db->query('START TRANSACTION');
        $tokens_deleted = $this->db->delete($this->tokens, array('repository_id' => $id), array('%s'));
        $branches_deleted = $this->db->delete($this->branches, array('repository_id' => $id), array('%s'));
        $repository_deleted = $this->db->delete($this->repositories, array('id' => $id), array('%s'));
        if ($tokens_deleted === false || $branches_deleted === false || $repository_deleted !== 1) {
            $this->db->query('ROLLBACK');
            return false;
        }
        $this->db->query('COMMIT');
        foreach (array_unique($attachment_ids) as $attachment_id) { wp_delete_attachment($attachment_id, true); }
        return true;
    }

    public function get_tokens($repository_id) {
        return $this->db->get_results($this->db->prepare("SELECT id, name, permission, created_at FROM {$this->tokens} WHERE repository_id = %s AND revoked_at IS NULL ORDER BY created_at DESC", $repository_id), ARRAY_A) ?: array();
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
