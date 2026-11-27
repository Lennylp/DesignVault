<?php
namespace DesignVault\Api;

use DesignVault\Domain\RepositoryService;
use DesignVault\Infrastructure\RepositoryStore;

if (!defined('ABSPATH')) { exit; }

final class RestController {
    private static function service() { return new RepositoryService(new RepositoryStore()); }

    public static function register_routes() {
        register_rest_route('designvault/v1', '/repositories', array(
            'methods' => 'POST', 'callback' => array(__CLASS__, 'create_repository'),
            'permission_callback' => array(__CLASS__, 'admin_permission'),
        ));
        register_rest_route('designvault/v1', '/repositories/(?P<id>[a-f0-9-]{32}|[a-f0-9-]{36})', array(
            'methods' => 'GET', 'callback' => array(__CLASS__, 'get_repository'),
            'permission_callback' => array(__CLASS__, 'read_permission'),
        ));
        register_rest_route('designvault/v1', '/repositories/(?P<id>[a-f0-9-]{32}|[a-f0-9-]{36})/objects', array(
            'methods' => 'GET', 'callback' => array(__CLASS__, 'get_objects'),
            'permission_callback' => array(__CLASS__, 'read_permission'),
        ));
        register_rest_route('designvault/v1', '/repositories/(?P<id>[a-f0-9-]{32}|[a-f0-9-]{36})/history', array(
            'methods' => 'GET', 'callback' => array(__CLASS__, 'get_history'),
            'permission_callback' => array(__CLASS__, 'read_permission'),
        ));
        register_rest_route('designvault/v1', '/repositories/(?P<id>[a-f0-9-]{32}|[a-f0-9-]{36})/tokens', array(
            'methods' => 'POST', 'callback' => array(__CLASS__, 'create_token'),
            'permission_callback' => array(__CLASS__, 'admin_permission'),
        ));
        register_rest_route('designvault/v1', '/repositories/(?P<id>[a-f0-9-]{32}|[a-f0-9-]{36})/tokens/(?P<token_id>[0-9]+)', array(
            'methods' => 'DELETE', 'callback' => array(__CLASS__, 'revoke_token'),
            'permission_callback' => array(__CLASS__, 'admin_permission'),
        ));
    }

    public static function admin_permission() {
        return current_user_can('manage_options') ? true : self::error('forbidden', 'Administrator permission is required.', 403);
    }

    public static function read_permission($request) {
        $header = $request->get_header('authorization');
        if (!$header || !preg_match('/^Bearer\s+(\S+)$/i', trim($header), $matches)) {
            return self::error('unauthorized', 'A bearer token is required.', 401);
        }
        $repository = self::service()->get($request['id']);
        if (!$repository) { return self::error('not_found', 'Repository not found.', 404); }
        $permission = self::service()->authenticate($matches[1], $repository['id']);
        if (!$permission) { return self::error('unauthorized', 'The token is invalid or revoked.', 401); }
        $request->set_param('_designvault_permission', $permission);
        return true;
    }

    public static function create_repository($request) {
        $name = sanitize_text_field((string) $request->get_param('name'));
        $description = sanitize_textarea_field((string) $request->get_param('description'));
        if ($name === '' || strlen($name) > 190 || strlen($description) > 5000) {
            return self::error('validation_error', 'Name is required (max 190 characters); description must be at most 5000 characters.', 400);
        }
        $repo = self::service()->create($name, $description, get_current_user_id());
        if (!$repo) { return self::error('storage_error', 'Repository could not be created.', 500); }
        return self::success(array('repository' => self::present($repo)), 201);
    }

    public static function get_repository($request) {
        $repo = self::service()->get($request['id']);
        if (!$repo) { return self::error('not_found', 'Repository not found.', 404); }
        return self::success(array('repository' => self::present($repo), 'permission' => $request->get_param('_designvault_permission')));
    }

    public static function get_objects($request) { return self::success(array('objects' => array())); }
    public static function get_history($request) { return self::success(array('history' => array())); }

    public static function create_token($request) {
        $repository = self::service()->get($request['id']);
        if (!$repository) { return self::error('not_found', 'Repository not found.', 404); }
        $name = sanitize_text_field((string) $request->get_param('name'));
        $permission = $request->get_param('permission');
        if ($name === '' || strlen($name) > 190 || !in_array($permission, array('read', 'write'), true)) {
            return self::error('validation_error', 'Name and permission (read or write) are required.', 400);
        }
        $token = self::service()->token($repository['id'], $name, $permission);
        if (!$token) { return self::error('storage_error', 'Token could not be created.', 500); }
        return self::success(array('id' => $token['id'], 'token' => $token['token'], 'permission' => $permission), 201);
    }

    public static function revoke_token($request) {
        $repository = self::service()->get($request['id']);
        if (!$repository) { return self::error('not_found', 'Repository not found.', 404); }
        $result = self::service()->revoke_token($repository['id'], (int) $request['token_id']);
        if (!$result) { return self::error('not_found', 'Active token not found.', 404); }
        return self::success(array('revoked' => true));
    }

    private static function present($repo) {
        return array(
            'id' => $repo['id'], 'slug' => $repo['slug'], 'name' => $repo['name'],
            'description' => $repo['description'], 'ownerId' => (int) $repo['owner_id'],
            'createdAt' => gmdate('c', strtotime($repo['created_at'] . ' UTC')),
            'url' => home_url('/designvault/repository/' . rawurlencode($repo['slug'])),
        );
    }

    private static function success($data, $status = 200) {
        return new \WP_REST_Response(array('data' => $data), $status);
    }

    private static function error($code, $message, $status) {
        return new \WP_REST_Response(array('error' => array('code' => $code, 'message' => $message, 'details' => new \stdClass())), $status);
    }
}
