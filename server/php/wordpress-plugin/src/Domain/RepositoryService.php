<?php
namespace DesignVault\Domain;

use DesignVault\Infrastructure\RepositoryStore;

final class RepositoryService {
    private $store;
    public function __construct(RepositoryStore $store) { $this->store = $store; }

    public function create($name, $description, $owner_id) {
        return $this->store->create_repository(trim($name), trim($description), (int) $owner_id);
    }

    public function get($id) { return $this->store->get_repository($id); }
    public function repositories($archived = false) { return $this->store->get_repositories((bool) $archived); }
    public function update($id, $name, $description) { return $this->store->update_repository($id, trim($name), trim($description)); }
    public function archive($id) { return $this->store->archive_repository($id); }
    public function restore($id) { return $this->store->restore_repository($id); }
    public function delete($id) { return $this->store->delete_repository($id); }
    public function get_for_token($token) { return $this->store->get_repository_for_token($token); }
    public function token($id, $name, $permission) { return $this->store->create_token($id, $name, $permission); }
    public function revoke_token($id, $token_id) { return $this->store->revoke_token($id, $token_id); }
    public function tokens($id) { return $this->store->get_tokens($id); }
    public function authenticate($token, $id) { return $this->store->authenticate($token, $id); }
    public function branches($id) { return $this->store->get_branches($id); }
    public function branch($id, $name) { return $this->store->get_branch($id, $name); }
    public function create_branch($id, $name, $from) { return $this->store->create_branch($id, $name, $from); }
    public function save_objects($id, $branch, $objects) { return $this->store->save_objects($id, $branch, $objects); }
}
