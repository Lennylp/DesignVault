<?php
namespace DesignVault\Api;

use DesignVault\Domain\RepositoryService;
use DesignVault\Domain\VersionService;
use DesignVault\Infrastructure\RepositoryStore;
use DesignVault\Infrastructure\VersionStore;
use DesignVault\Versioning\ObjectSchema;

if (!defined('ABSPATH')) { exit; }

/**
 * REST surface for DesignVault.
 *
 * The model is linear and immutable (no branches, merges, drafts). A repository
 * has exactly one current version and a chronological history of full snapshots.
 * Repositories manage three object types only: colors, fonts, paragraph styles.
 */
final class RestController {
    private const ID = '(?P<id>[a-f0-9-]{32}|[a-f0-9-]{36})';

    private static function service() { return new RepositoryService(new RepositoryStore()); }
    private static function version_service() { return new VersionService(new VersionStore()); }

    public static function register_routes() {
        register_rest_route('designvault/v1', '/repositories/' . self::ID . '/schema', array(
            'methods' => 'GET', 'callback' => array(__CLASS__, 'get_object_schema'), 'permission_callback' => array(__CLASS__, 'token_permission'),
        ));
        register_rest_route('designvault/v1', '/repositories', array(
            'methods' => 'POST', 'callback' => array(__CLASS__, 'create_repository'), 'permission_callback' => array(__CLASS__, 'admin_permission'),
        ));
        register_rest_route('designvault/v1', '/session', array(
            'methods' => 'GET', 'callback' => array(__CLASS__, 'open_session'), 'permission_callback' => array(__CLASS__, 'token_permission'),
        ));
        register_rest_route('designvault/v1', '/repositories/' . self::ID, array(
            'methods' => 'GET', 'callback' => array(__CLASS__, 'get_repository'), 'permission_callback' => array(__CLASS__, 'read_permission'),
        ));
        register_rest_route('designvault/v1', '/repositories/' . self::ID . '/latest', array(
            'methods' => 'GET', 'callback' => array(__CLASS__, 'get_latest'), 'permission_callback' => array(__CLASS__, 'read_permission'),
        ));
        register_rest_route('designvault/v1', '/repositories/' . self::ID . '/versions', array(
            array('methods' => 'GET', 'callback' => array(__CLASS__, 'get_versions'), 'permission_callback' => array(__CLASS__, 'read_permission')),
            array('methods' => 'POST', 'callback' => array(__CLASS__, 'save_version'), 'permission_callback' => array(__CLASS__, 'write_permission')),
        ));
        register_rest_route('designvault/v1', '/repositories/' . self::ID . '/versions/compare', array(
            'methods' => 'GET', 'callback' => array(__CLASS__, 'compare_versions'), 'permission_callback' => array(__CLASS__, 'read_permission'),
        ));
        register_rest_route('designvault/v1', '/repositories/' . self::ID . '/versions/(?P<version>[0-9]+)', array(
            'methods' => 'GET', 'callback' => array(__CLASS__, 'get_version'), 'permission_callback' => array(__CLASS__, 'read_permission'),
        ));
        register_rest_route('designvault/v1', '/repositories/' . self::ID . '/versions/(?P<version>[0-9]+)/restore', array(
            'methods' => 'POST', 'callback' => array(__CLASS__, 'restore_version'), 'permission_callback' => array(__CLASS__, 'write_permission'),
        ));
        register_rest_route('designvault/v1', '/repositories/' . self::ID . '/fonts', array(
            'methods' => 'POST', 'callback' => array(__CLASS__, 'upload_font'), 'permission_callback' => array(__CLASS__, 'write_permission'),
        ));
        register_rest_route('designvault/v1', '/repositories/' . self::ID . '/media', array(
            array('methods' => 'GET', 'callback' => array(__CLASS__, 'list_media'), 'permission_callback' => array(__CLASS__, 'read_permission')),
            array('methods' => 'POST', 'callback' => array(__CLASS__, 'upload_resource'), 'permission_callback' => array(__CLASS__, 'write_permission')),
        ));
        register_rest_route('designvault/v1', '/repositories/' . self::ID . '/tokens', array(
            'methods' => 'POST', 'callback' => array(__CLASS__, 'create_token'), 'permission_callback' => array(__CLASS__, 'admin_permission'),
        ));
        register_rest_route('designvault/v1', '/repositories/' . self::ID . '/tokens/(?P<token_id>[0-9]+)', array(
            'methods' => 'DELETE', 'callback' => array(__CLASS__, 'revoke_token'), 'permission_callback' => array(__CLASS__, 'admin_permission'),
        ));
    }

    // --- Permissions ------------------------------------------------------

    public static function admin_permission() {
        return current_user_can('manage_options') ? true : self::error('forbidden', 'Administrator permission is required.', 403);
    }
    public static function read_permission($request) { return self::authorize_token($request, false); }
    public static function write_permission($request) { return self::authorize_token($request, true); }

    private static function authorize_token($request, $write_required) {
        $header = $request->get_header('authorization');
        if (!$header || !preg_match('/^Bearer\s+(\S+)$/i', trim($header), $matches)) {
            return self::error('unauthorized', 'A bearer token is required.', 401);
        }
        $repository = self::service()->get($request['id']);
        if (!$repository) { return self::error('not_found', 'Repository not found.', 404); }
        $permission = self::service()->authenticate($matches[1], $repository['id']);
        if (!$permission) { return self::error('unauthorized', 'The token is invalid or revoked.', 401); }
        if (!empty($repository['archived_at'])) { return self::error('repository_archived', 'This repository is archived and cannot be accessed.', 403); }
        if ($write_required && $permission !== 'write') { return self::error('forbidden', 'This token has read-only access.', 403); }
        $request->set_param('_designvault_permission', $permission);
        return true;
    }

    public static function token_permission($request) {
        $header = $request->get_header('authorization');
        if (!$header || !preg_match('/^Bearer\s+(\S+)$/i', trim($header), $matches)) {
            return self::error('unauthorized', 'A bearer token is required.', 401);
        }
        $repository = self::service()->get_for_token($matches[1]);
        if (!$repository) { return self::error('unauthorized', 'The token is invalid or revoked.', 401); }
        if (!empty($repository['archived_at'])) { return self::error('repository_archived', 'This repository is archived and cannot be opened.', 403); }
        $request->set_param('_designvault_session', $repository);
        return true;
    }

    // --- Repository / session --------------------------------------------

    public static function get_object_schema($request) {
        return self::success(array('schema' => ObjectSchema::definition()));
    }

    public static function open_session($request) {
        $repository = $request->get_param('_designvault_session');
        return self::success(array('repository' => self::present($repository), 'permission' => $repository['permission']));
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

    // --- Linear versioning (spec §2, §9) ---------------------------------

    /** Ensure an initial empty version exists when a repository is first read. */
    private static function ensure_versions($repository_id) {
        $service = self::version_service();
        $service->ensureInitial($repository_id);
        return $service;
    }

    public static function get_latest($request) {
        $repo = self::service()->get($request['id']);
        $service = self::ensure_versions($repo['id']);
        return self::success(array('version' => $service->latest($repo['id'])));
    }

    public static function get_versions($request) {
        $repo = self::service()->get($request['id']);
        $service = self::ensure_versions($repo['id']);
        return self::success(array('versions' => $service->history($repo['id'])));
    }

    public static function get_version($request) {
        $repo = self::service()->get($request['id']);
        $service = self::ensure_versions($repo['id']);
        $version = $service->get($repo['id'], (int) $request['version']);
        if (!$version) { return self::error('not_found', 'Version not found.', 404); }
        return self::success(array('version' => $version));
    }

    public static function save_version($request) {
        $repo = self::service()->get($request['id']);
        self::ensure_versions($repo['id']);
        $payload = $request->get_json_params();
        $system = isset($payload['system']) && is_array($payload['system']) ? $payload['system'] : null;
        if ($system === null) { return self::error('validation_error', 'A design system object is required.', 400); }
        $comment = isset($payload['comment']) ? sanitize_textarea_field((string) $payload['comment']) : null;
        $result = self::version_service()->save($repo['id'], $system, $comment);
        if ($result['status'] === 'invalid') { return self::error('validation_error', 'Das Designsystem ist ungültig und wurde nicht gespeichert.', 422, array('errors' => $result['errors'])); }
        if ($result['status'] === 'unchanged') { return self::success(array('status' => 'unchanged', 'message' => 'Keine Änderungen – es wurde kein neuer Stand gespeichert.')); }
        if ($result['status'] !== 'saved') { return self::error('storage_error', 'Der Stand konnte nicht gespeichert werden.', 500); }
        return self::success(array('status' => 'saved', 'version' => $result['version']), 201);
    }

    public static function restore_version($request) {
        $repo = self::service()->get($request['id']);
        self::ensure_versions($repo['id']);
        $result = self::version_service()->restore($repo['id'], (int) $request['version']);
        if ($result['status'] === 'not_found') { return self::error('not_found', 'Version not found.', 404); }
        if ($result['status'] !== 'saved') { return self::error('storage_error', 'Der Stand konnte nicht wiederhergestellt werden.', 500); }
        return self::success(array('status' => 'saved', 'version' => $result['version']), 201);
    }

    public static function compare_versions($request) {
        $repo = self::service()->get($request['id']);
        $service = self::ensure_versions($repo['id']);
        $diff = $service->compare($repo['id'], (int) $request->get_param('a'), (int) $request->get_param('b'));
        if ($diff === null) { return self::error('not_found', 'One of the versions was not found.', 404); }
        return self::success(array('from' => (int) $request->get_param('a'), 'to' => (int) $request->get_param('b'), 'diff' => $diff));
    }

    // --- Fonts (upload a single cut; stored as a WordPress media asset) ---

    public static function upload_font($request) {
        $repo = self::service()->get($request['id']);
        $files = $request->get_file_params();
        $file = isset($files['file']) ? $files['file'] : null;
        if (!$file || !empty($file['error']) || empty($file['tmp_name']) || !is_uploaded_file($file['tmp_name'])) {
            return self::error('upload_error', 'Select a valid font file and try again.', 400);
        }
        if ((int) $file['size'] > 15 * 1024 * 1024) { return self::error('file_too_large', 'The font must be smaller than 15 MB.', 413); }
        $extension = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
        $allowed = array('woff', 'woff2', 'ttf', 'otf');
        if (!in_array($extension, $allowed, true)) { return self::error('invalid_font', 'Use a WOFF, WOFF2, TTF, or OTF font file.', 400); }
        $signatures = array(
            'woff' => array('wOFF'), 'woff2' => array('wOF2'),
            'ttf' => array("\x00\x01\x00\x00", 'OTTO', 'true', 'typ1'),
            'otf' => array("\x00\x01\x00\x00", 'OTTO', 'true', 'typ1'),
        );
        $handle = @fopen($file['tmp_name'], 'rb');
        $signature = $handle ? fread($handle, 4) : false;
        if ($handle) { fclose($handle); }
        if ($signature === false || !in_array($signature, $signatures[$extension], true)) {
            return self::error('invalid_font', 'The file does not contain a valid ' . strtoupper($extension) . ' font signature.', 400);
        }

        require_once ABSPATH . 'wp-admin/includes/file.php';
        require_once ABSPATH . 'wp-admin/includes/image.php';
        require_once ABSPATH . 'wp-admin/includes/media.php';
        $mime_map = array('woff' => 'font/woff', 'woff2' => 'font/woff2', 'ttf' => 'font/ttf', 'otf' => 'font/otf');
        $mime_filter = function ($mimes) use ($extension, $mime_map) { $mimes[$extension] = $mime_map[$extension]; return $mimes; };
        $type_filter = function ($data, $path, $filename, $mimes, $real_mime = null) use ($file, $extension, $mime_map) {
            if ($path === $file['tmp_name']) { return array('ext' => $extension, 'type' => $mime_map[$extension], 'proper_filename' => false); }
            return $data;
        };
        add_filter('upload_mimes', $mime_filter);
        add_filter('wp_check_filetype_and_ext', $type_filter, 10, 5);
        try {
            $attachment_id = media_handle_sideload($file, 0, sanitize_text_field(pathinfo($file['name'], PATHINFO_FILENAME)));
        } catch (\Throwable $exception) {
            return self::error('font_upload_failed', 'The font could not be stored.', 500);
        } finally {
            remove_filter('wp_check_filetype_and_ext', $type_filter, 10);
            remove_filter('upload_mimes', $mime_filter);
        }
        if (is_wp_error($attachment_id)) { return self::error('font_upload_failed', 'WordPress could not store the font in the media library.', 500); }
        update_post_meta($attachment_id, '_designvault_repository_id', $repo['id']);
        update_post_meta($attachment_id, '_designvault_media_kind', 'font');
        wp_set_object_terms($attachment_id, 'DesignVault Fonts', 'designvault_media_category', false);

        $base = sanitize_text_field(pathinfo($file['name'], PATHINFO_FILENAME));
        $family = preg_replace('/[-_ ]*(?:regular|book|medium|semibold|demibold|bold|black|light|thin|italic|oblique)(?:[-_ ]*(?:italic|oblique))?$/i', '', $base);
        $style = preg_match('/italic|oblique/i', $base) ? 'Italic' : 'Regular';
        return self::success(array('font' => array(
            'family' => $family !== '' ? $family : $base,
            'style' => $style,
            'postscriptName' => '',
            'file' => (string) wp_get_attachment_url($attachment_id),
            'fileName' => sanitize_file_name($file['name']),
            'format' => $extension,
            'size' => (int) $file['size'],
            'storageRef' => (string) $attachment_id,
        )), 201);
    }

    public static function list_media($request) {
        $repo = self::service()->get($request['id']);
        $kind = sanitize_key((string) $request->get_param('kind'));
        if (!in_array($kind, array('font', 'resource'), true)) { return self::error('invalid_media_kind', 'Choose font or resource media.', 400); }
        $query = array('post_type'=>'attachment','post_status'=>'inherit','posts_per_page'=>-1,'fields'=>'ids','orderby'=>'date','order'=>'DESC');
        if ($kind === 'font') {
            // Existing media-library fonts are selectable too; MIME filtering
            // keeps images, portfolio work, and unrelated media out of the list.
            $query['post_mime_type'] = array('font/woff','font/woff2','font/ttf','font/otf','application/font-woff','application/x-font-ttf','application/vnd.ms-opentype');
        } else {
            $query['meta_query'] = array(array('key'=>'_designvault_repository_id','value'=>$repo['id']),array('key'=>'_designvault_media_kind','value'=>'resource'));
        }
        $ids = get_posts($query);
        $media = array();
        foreach ($ids as $id) {
            $url = wp_get_attachment_url($id); if (!$url) { continue; }
            $path = get_attached_file($id);
            $media[] = array('id'=>(string)$id,'title'=>get_the_title($id),'fileName'=>$path ? basename($path) : basename((string)parse_url($url, PHP_URL_PATH)), 'mimeType'=>(string)get_post_mime_type($id),'url'=>$url);
        }
        return self::success(array('media'=>$media));
    }

    public static function upload_resource($request) {
        $repo = self::service()->get($request['id']); $files=$request->get_file_params(); $file=$files['file']??null;
        if (!$file || !empty($file['error']) || empty($file['tmp_name']) || !is_uploaded_file($file['tmp_name'])) { return self::error('upload_error','Select a valid file and try again.',400); }
        if ((int)$file['size'] > 50*1024*1024) { return self::error('file_too_large','Resources must be smaller than 50 MB.',413); }
        $extension=strtolower(pathinfo($file['name'],PATHINFO_EXTENSION));
        $allowed=array('png','jpg','jpeg','gif','webp','pdf');
        if (!in_array($extension,$allowed,true)) { return self::error('invalid_resource','Use an image or PDF file.',400); }
        require_once ABSPATH.'wp-admin/includes/file.php'; require_once ABSPATH.'wp-admin/includes/image.php'; require_once ABSPATH.'wp-admin/includes/media.php';
        $attachment_id=media_handle_sideload($file,0,sanitize_text_field(pathinfo($file['name'],PATHINFO_FILENAME)));
        if (is_wp_error($attachment_id)) { return self::error('resource_upload_failed','WordPress could not store the resource in the media library.',500); }
        update_post_meta($attachment_id,'_designvault_repository_id',$repo['id']); update_post_meta($attachment_id,'_designvault_media_kind','resource');
        wp_set_object_terms($attachment_id, 'DesignVault Assets', 'designvault_media_category', false);
        return self::success(array('media'=>self::present_media($attachment_id)),201);
    }

    private static function present_media($id) {
        $url=wp_get_attachment_url($id);$path=get_attached_file($id);
        return array('id'=>(string)$id,'title'=>get_the_title($id),'fileName'=>$path?basename($path):'','mimeType'=>(string)get_post_mime_type($id),'url'=>(string)$url);
    }

    // --- Tokens (administrator only) -------------------------------------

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

    // --- Shared ----------------------------------------------------------

    private static function present($repo) {
        return array(
            'id' => $repo['id'], 'slug' => $repo['slug'], 'name' => $repo['name'],
            'description' => $repo['description'], 'ownerId' => (int) $repo['owner_id'],
            'createdAt' => gmdate('c', strtotime($repo['created_at'] . ' UTC')),
            'url' => home_url('/designvault/repository/' . rawurlencode($repo['slug'])),
        );
    }

    private static function success($data, $status = 200) {
        $response = new \WP_REST_Response(array('data' => $data), $status);
        self::set_private_headers($response);
        return $response;
    }

    private static function error($code, $message, $status, $details = null) {
        $response = new \WP_REST_Response(array('error' => array('code' => $code, 'message' => $message, 'details' => $details !== null ? $details : new \stdClass())), $status);
        self::set_private_headers($response);
        return $response;
    }

    private static function set_private_headers($response) {
        $response->header('Cache-Control', 'private, no-store, no-cache, must-revalidate, max-age=0');
        $response->header('Pragma', 'no-cache');
        $response->header('Vary', 'Authorization');
    }
}
