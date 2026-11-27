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
    public function token($id, $name, $permission) { return $this->store->create_token($id, $name, $permission); }
    public function revoke_token($id, $token_id) { return $this->store->revoke_token($id, $token_id); }
    public function authenticate($token, $id) { return $this->store->authenticate($token, $id); }
}
