<?php
namespace DesignVault\Api;

use DesignVault\Domain\RepositoryService;
use DesignVault\Domain\VersionService;
use DesignVault\Infrastructure\RepositoryStore;
use DesignVault\Infrastructure\VersionStore;

if (!defined('ABSPATH')) { exit; }

final class RestController {
    private static function service() { return new RepositoryService(new RepositoryStore()); }

    public static function register_routes() {
        register_rest_route('designvault/v1', '/repositories', array(
            'methods' => 'POST', 'callback' => array(__CLASS__, 'create_repository'),
            'permission_callback' => array(__CLASS__, 'admin_permission'),
        ));
        register_rest_route('designvault/v1', '/session', array(
            'methods' => 'GET', 'callback' => array(__CLASS__, 'open_session'),
            'permission_callback' => array(__CLASS__, 'token_permission'),
        ));
        register_rest_route('designvault/v1', '/repositories/(?P<id>[a-f0-9-]{32}|[a-f0-9-]{36})', array(
            'methods' => 'GET', 'callback' => array(__CLASS__, 'get_repository'),
            'permission_callback' => array(__CLASS__, 'read_permission'),
        ));
        register_rest_route('designvault/v1', '/repositories/(?P<id>[a-f0-9-]{32}|[a-f0-9-]{36})/objects', array(
            array('methods' => 'GET', 'callback' => array(__CLASS__, 'get_objects'), 'permission_callback' => array(__CLASS__, 'read_permission')),
            array('methods' => 'POST', 'callback' => array(__CLASS__, 'save_objects'), 'permission_callback' => array(__CLASS__, 'write_permission')),
        ));
        register_rest_route('designvault/v1', '/repositories/(?P<id>[a-f0-9-]{32}|[a-f0-9-]{36})/typography', array(
            'methods' => 'GET', 'callback' => array(__CLASS__, 'get_typography'), 'permission_callback' => array(__CLASS__, 'read_permission'),
        ));
        register_rest_route('designvault/v1', '/repositories/(?P<id>[a-f0-9-]{32}|[a-f0-9-]{36})/font-assets', array(
            'methods' => 'GET', 'callback' => array(__CLASS__, 'get_font_assets'), 'permission_callback' => array(__CLASS__, 'read_permission'),
        ));
        register_rest_route('designvault/v1', '/repositories/(?P<id>[a-f0-9-]{32}|[a-f0-9-]{36})/schema', array(
            'methods' => 'GET', 'callback' => array(__CLASS__, 'get_attribute_schema'),
            'permission_callback' => array(__CLASS__, 'read_permission'),
        ));
        register_rest_route('designvault/v1', '/repositories/(?P<id>[a-f0-9-]{32}|[a-f0-9-]{36})/branches', array(
            array('methods' => 'GET', 'callback' => array(__CLASS__, 'get_branches'), 'permission_callback' => array(__CLASS__, 'read_permission')),
            array('methods' => 'POST', 'callback' => array(__CLASS__, 'create_branch'), 'permission_callback' => array(__CLASS__, 'write_permission')),
        ));
        register_rest_route('designvault/v1', '/repositories/(?P<id>[a-f0-9-]{32}|[a-f0-9-]{36})/export', array(
            'methods' => 'GET', 'callback' => array(__CLASS__, 'export_branch'),
            'permission_callback' => array(__CLASS__, 'read_permission'),
        ));
        register_rest_route('designvault/v1', '/repositories/(?P<id>[a-f0-9-]{32}|[a-f0-9-]{36})/imports', array(
            'methods' => 'POST', 'callback' => array(__CLASS__, 'import_file'),
            'permission_callback' => array(__CLASS__, 'write_permission'),
        ));
        register_rest_route('designvault/v1', '/repositories/(?P<id>[a-f0-9-]{32}|[a-f0-9-]{36})/history', array(
            'methods' => 'GET', 'callback' => array(__CLASS__, 'get_history'),
            'permission_callback' => array(__CLASS__, 'read_permission'),
        ));
        // Linear version snapshots (spec §9).
        register_rest_route('designvault/v1', '/repositories/(?P<id>[a-f0-9-]{32}|[a-f0-9-]{36})/latest', array(
            'methods' => 'GET', 'callback' => array(__CLASS__, 'get_latest'), 'permission_callback' => array(__CLASS__, 'read_permission'),
        ));
        register_rest_route('designvault/v1', '/repositories/(?P<id>[a-f0-9-]{32}|[a-f0-9-]{36})/versions', array(
            array('methods' => 'GET', 'callback' => array(__CLASS__, 'get_versions'), 'permission_callback' => array(__CLASS__, 'read_permission')),
            array('methods' => 'POST', 'callback' => array(__CLASS__, 'save_version'), 'permission_callback' => array(__CLASS__, 'write_permission')),
        ));
        register_rest_route('designvault/v1', '/repositories/(?P<id>[a-f0-9-]{32}|[a-f0-9-]{36})/versions/compare', array(
            'methods' => 'GET', 'callback' => array(__CLASS__, 'compare_versions'), 'permission_callback' => array(__CLASS__, 'read_permission'),
        ));
        register_rest_route('designvault/v1', '/repositories/(?P<id>[a-f0-9-]{32}|[a-f0-9-]{36})/versions/(?P<version>[0-9]+)', array(
            'methods' => 'GET', 'callback' => array(__CLASS__, 'get_version'), 'permission_callback' => array(__CLASS__, 'read_permission'),
        ));
        register_rest_route('designvault/v1', '/repositories/(?P<id>[a-f0-9-]{32}|[a-f0-9-]{36})/versions/(?P<version>[0-9]+)/restore', array(
            'methods' => 'POST', 'callback' => array(__CLASS__, 'restore_version'), 'permission_callback' => array(__CLASS__, 'write_permission'),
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
        return self::authorize_token($request, false);
    }

    public static function write_permission($request) {
        return self::authorize_token($request, true);
    }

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

    private static function selected_branch($request) {
        $name = sanitize_text_field((string) $request->get_param('branch'));
        return $name !== '' ? $name : 'main';
    }

    public static function get_branches($request) {
        $repo = self::service()->get($request['id']);
        return self::success(array('branches' => self::service()->branches($repo['id'])));
    }

    public static function create_branch($request) {
        $name = sanitize_text_field((string) $request->get_param('name'));
        $from = sanitize_text_field((string) $request->get_param('from')) ?: 'main';
        if ($name === '' || strlen($name) > 100 || !preg_match('/^[a-zA-Z0-9][a-zA-Z0-9._\/-]*$/', $name)) {
            return self::error('validation_error', 'Branch name must use letters, numbers, dots, underscores, slashes, or hyphens.', 400);
        }
        $repo = self::service()->get($request['id']);
        $branch = self::service()->create_branch($repo['id'], $name, $from);
        return $branch ? self::success(array('branch' => $branch), 201) : self::error('branch_error', 'Branch could not be created. Check that its source exists and the name is unused.', 400);
    }

    public static function get_objects($request) {
        $repo = self::service()->get($request['id']);
        $branch = self::service()->branch($repo['id'], self::selected_branch($request));
        if (!$branch) { return self::error('not_found', 'Branch not found.', 404); }
        return self::success(array('objects' => $branch['objects'], 'branch' => $branch['name'], 'version' => $branch['version']));
    }

    private static function typed_objects_response($request, $type) {
        $repo = self::service()->get($request['id']);
        $branch = self::service()->branch($repo['id'], self::selected_branch($request));
        if (!$branch) { return self::error('not_found', 'Branch not found.', 404); }
        $objects = array_values(array_filter($branch['objects'], function ($object) use ($type) {
            $object_type = strtolower((string) ($object['type'] ?? ''));
            if ($type === 'fontAsset') { return in_array($object_type, array('fontasset', 'font_asset'), true) || ($object_type === 'asset' && in_array(($object['format'] ?? ''), array('otf', 'ttf', 'woff', 'woff2'), true)); }
            return $object_type === 'typography';
        }));
        $key = $type === 'fontAsset' ? 'fontAssets' : 'typography';
        return self::success(array($key => $objects, 'branch' => $branch['name'], 'version' => $branch['version']));
    }

    public static function get_typography($request) { return self::typed_objects_response($request, 'typography'); }
    public static function get_font_assets($request) { return self::typed_objects_response($request, 'fontAsset'); }

    public static function get_attribute_schema($request) {
        $path = dirname(__DIR__, 2) . '/config/attribute-schema.json';
        $contents = is_readable($path) ? file_get_contents($path) : false;
        $schema = $contents ? json_decode($contents, true) : null;
        if (!is_array($schema)) { return self::error('schema_unavailable', 'Attribute schema could not be loaded.', 500); }
        return self::success(array('schema' => $schema));
    }

    private static function clean_object($object) {
        if (!is_array($object) || empty($object['type']) || empty($object['name'])) { return false; }
        $clean = array(
            'id' => !empty($object['id']) ? sanitize_text_field((string) $object['id']) : wp_generate_uuid4(),
            'type' => sanitize_key((string) $object['type']),
            'name' => sanitize_text_field((string) $object['name']),
        );
        foreach ($object as $key => $value) {
            if (in_array($key, array('id', 'type', 'name'), true)) { continue; }
            $safe_key = is_string($key) && preg_match('/^[a-zA-Z][a-zA-Z0-9]*$/', $key) ? $key : sanitize_key((string) $key);
            if ($safe_key !== '') { $clean[$safe_key] = self::clean_value($value); }
        }
        return $clean;
    }

    private static function clean_value($value, $depth = 0) {
        if ($depth > 8) { return null; }
        if (is_string($value)) { return sanitize_text_field($value); }
        if (is_int($value) || is_float($value) || is_bool($value) || $value === null) { return $value; }
        if (is_array($value)) {
            $clean = array();
            foreach ($value as $key => $item) {
                $safe_key = is_string($key) && preg_match('/^[a-zA-Z][a-zA-Z0-9]*$/', $key) ? $key : (is_string($key) ? sanitize_key($key) : $key);
                $clean[$safe_key] = self::clean_value($item, $depth + 1);
            }
            return $clean;
        }
        return null;
    }

    private static function persist_imported($repository_id, $branch_name, $incoming) {
        $branch = self::service()->branch($repository_id, $branch_name);
        if (!$branch) { return false; }
        $objects = $branch['objects'];
        foreach ($incoming as $item) {
            $clean = self::clean_object($item);
            if (!$clean) { continue; }
            $replaced = false;
            foreach ($objects as $index => $existing) {
                if (isset($existing['id']) && $existing['id'] === $clean['id']) { $objects[$index] = $clean; $replaced = true; break; }
            }
            if (!$replaced) { $objects[] = $clean; }
        }
        return self::service()->save_objects($repository_id, $branch_name, $objects);
    }

    private static function validate_object_references($current, $incoming) {
        $merged = array_values($current);
        foreach ($incoming as $item) {
            $clean = self::clean_object($item);
            if (!$clean) { return 'Each object needs a type and name.'; }
            $found = false;
            foreach ($merged as $index => $existing) {
                if (isset($existing['id']) && $existing['id'] === $clean['id']) { $merged[$index] = $clean; $found = true; break; }
            }
            if (!$found) { $merged[] = $clean; }
        }
        $by_id = array();
        foreach ($merged as $object) { if (!empty($object['id'])) { $by_id[$object['id']] = $object; } }
        $based_on = array();
        foreach ($merged as $object) {
            if (($object['type'] ?? '') !== 'typography') { continue; }
            foreach (array('fontAssetId', 'basedOn', 'nextStyle') as $field) {
                if (empty($object[$field])) { continue; }
                $target = $by_id[$object[$field]] ?? null;
                $target_type = strtolower((string) ($target['type'] ?? ''));
                $expected = $field === 'fontAssetId' ? array('fontasset', 'asset') : array('typography');
                if (!$target || !in_array($target_type, $expected, true) || ($field === 'fontAssetId' && $target_type === 'asset' && !in_array(($target['format'] ?? ''), array('otf', 'ttf', 'woff', 'woff2'), true))) {
                    return $field . ' must reference an existing ' . ($field === 'fontAssetId' ? 'font asset' : 'typography object') . ' ID.';
                }
                if ($field === 'basedOn') { $based_on[$object['id']] = $object[$field]; }
            }
        }
        foreach (array_keys($based_on) as $start) {
            $seen = array(); $cursor = $start;
            while (isset($based_on[$cursor])) {
                if (isset($seen[$cursor])) { return 'Based-on relationships cannot contain cycles.'; }
                $seen[$cursor] = true; $cursor = $based_on[$cursor];
            }
        }
        return true;
    }

    private static function idml_value($node, $name) {
        $attribute = (string) $node[$name];
        if ($attribute !== '') { return $attribute; }
        $matches = $node->xpath('.//*[local-name()="' . $name . '"]');
        return $matches ? trim((string) $matches[0]) : '';
    }

    public static function save_objects($request) {
        $payload = $request->get_json_params();
        $incoming = isset($payload['objects']) ? $payload['objects'] : (isset($payload['object']) ? array($payload['object']) : array());
        if (!is_array($incoming)) { return self::error('validation_error', 'Objects must be an array.', 400); }
        $repo = self::service()->get($request['id']);
        $branchName = self::selected_branch($request);
        $branch = self::service()->branch($repo['id'], $branchName);
        if (!$branch) { return self::error('not_found', 'Branch not found.', 404); }
        foreach ($incoming as $item) { if (!self::clean_object($item)) { return self::error('validation_error', 'Each object needs a type and name.', 400); } }
        $references = self::validate_object_references($branch['objects'], $incoming);
        if ($references !== true) { return self::error('validation_error', $references, 400); }
        $saved = self::persist_imported($repo['id'], $branchName, $incoming);
        if (!$saved) { return self::error('storage_error', 'Objects could not be saved.', 500); }
        return self::success(array('objects' => $saved['objects'], 'branch' => $saved['name'], 'version' => $saved['version']));
    }

    public static function import_file($request) {
        $repo = self::service()->get($request['id']);
        $branch_name = self::selected_branch($request);
        $branch = self::service()->branch($repo['id'], $branch_name);
        if (!$branch) { return self::error('not_found', 'Branch not found.', 404); }
        $format = sanitize_key((string) $request->get_param('format'));
        $files = $request->get_file_params();
        $file = isset($files['file']) ? $files['file'] : null;
        if (!$file || !empty($file['error']) || empty($file['tmp_name']) || !is_uploaded_file($file['tmp_name'])) {
            return self::error('upload_error', 'Select a valid file and try again.', 400);
        }
        if ((int) $file['size'] > 15 * 1024 * 1024) { return self::error('file_too_large', 'The file must be smaller than 15 MB.', 413); }
        $objects = array();
        $attachment_id = 0;
        if ($format === 'idml') {
            if (strtolower(pathinfo($file['name'], PATHINFO_EXTENSION)) !== 'idml') { return self::error('invalid_file', 'Choose an IDML file.', 400); }
            if (!class_exists('ZipArchive') || !function_exists('simplexml_load_string')) { return self::error('import_unavailable', 'IDML import requires the PHP ZIP and SimpleXML extensions.', 501); }
            $zip = new \ZipArchive();
            if ($zip->open($file['tmp_name']) !== true) { return self::error('invalid_idml', 'The IDML file could not be opened.', 400); }
            $styles_stat = $zip->statName('Resources/Styles.xml');
            if ($styles_stat && isset($styles_stat['size']) && $styles_stat['size'] > 20 * 1024 * 1024) { $zip->close(); return self::error('invalid_idml', 'The IDML styles file is too large.', 413); }
            $xml_text = $zip->getFromName('Resources/Styles.xml');
            $zip->close();
            if (!$xml_text) { return self::error('invalid_idml', 'The IDML file does not contain Resources/Styles.xml.', 400); }
            $xml = simplexml_load_string($xml_text, 'SimpleXMLElement', LIBXML_NONET | LIBXML_NOCDATA);
            if (!$xml) { return self::error('invalid_idml', 'The paragraph styles could not be read.', 400); }
            $styles = $xml->xpath('//*[local-name()="ParagraphStyle"]');
            foreach ($styles ?: array() as $style) {
                $name = self::idml_value($style, 'Name');
                if ($name === '') { continue; }
                $item = array('type' => 'typography', 'name' => $name, 'description' => 'Imported from IDML');
                $family = self::idml_value($style, 'AppliedFont');
                $weight = self::idml_value($style, 'FontStyle');
                if ($family !== '') { $item['family'] = $family; }
                if ($weight !== '') { $item['weight'] = $weight; }
                $details = array();
                $point_size = self::idml_value($style, 'PointSize');
                $leading = self::idml_value($style, 'Leading');
                if ($point_size !== '') { $details[] = $point_size . ' pt'; }
                if ($leading !== '') { $details[] = 'leading ' . $leading; }
                if ($weight !== '') { $details[] = $weight; }
                if ($details) { $item['value'] = implode(' · ', $details); }
                $objects[] = $item;
            }
            if (!$objects) { return self::error('empty_idml', 'No paragraph styles were found in this IDML file.', 400); }
        } elseif ($format === 'font') {
            $extension = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
            $allowed = array('woff', 'woff2', 'ttf', 'otf');
            if (!in_array($extension, $allowed, true)) { return self::error('invalid_font', 'Use a WOFF, WOFF2, TTF, or OTF font file.', 400); }
            $font_signatures = array(
                'woff' => array('wOFF'),
                'woff2' => array('wOF2'),
                'ttf' => array("\x00\x01\x00\x00", 'OTTO', 'true', 'typ1'),
                'otf' => array("\x00\x01\x00\x00", 'OTTO', 'true', 'typ1'),
            );
            $handle = @fopen($file['tmp_name'], 'rb');
            $signature = $handle ? fread($handle, 4) : false;
            if ($handle) { fclose($handle); }
            if ($signature === false || !in_array($signature, $font_signatures[$extension], true)) {
                return self::error('invalid_font', 'The selected file does not contain a valid ' . strtoupper($extension) . ' font signature.', 400);
            }
            require_once ABSPATH . 'wp-admin/includes/file.php';
            require_once ABSPATH . 'wp-admin/includes/image.php';
            require_once ABSPATH . 'wp-admin/includes/media.php';
            $mime_map = array('woff' => 'font/woff', 'woff2' => 'font/woff2', 'ttf' => 'font/ttf', 'otf' => 'font/otf');
            $mime_filter = function ($mimes) use ($extension, $mime_map) { $mimes[$extension] = $mime_map[$extension]; return $mimes; };
            $type_filter = function ($data, $path, $filename, $mimes, $real_mime = null) use ($file, $extension, $mime_map) {
                if ($path === $file['tmp_name'] && isset($mime_map[$extension])) {
                    return array('ext' => $extension, 'type' => $mime_map[$extension], 'proper_filename' => false);
                }
                return $data;
            };
            add_filter('upload_mimes', $mime_filter);
            add_filter('wp_check_filetype_and_ext', $type_filter, 10, 5);
            try {
                $attachment_id = media_handle_sideload($file, 0, sanitize_text_field(pathinfo($file['name'], PATHINFO_FILENAME)));
            } catch (\Throwable $exception) {
                $exception_message = sanitize_text_field($exception->getMessage());
                error_log('[DesignVault] Font sideload exception (' . get_class($exception) . '): ' . $exception_message);
                $public_message = preg_replace('~(?:[A-Za-z]:)?[\\/](?:[^\\/\s]+[\\/]?)+~', '[server path]', $exception_message);
                $public_message = $public_message ?: 'Unknown PHP exception';
                return self::error('font_upload_failed', 'Font upload exception (' . get_class($exception) . '): ' . $public_message, 500);
            } finally {
                remove_filter('wp_check_filetype_and_ext', $type_filter, 10);
                remove_filter('upload_mimes', $mime_filter);
            }
            if (is_wp_error($attachment_id)) {
                $upload_error_code = $attachment_id->get_error_code();
                error_log('[DesignVault] Font sideload failed: ' . sanitize_key((string) $upload_error_code));
                if ($upload_error_code === 'upload_dir_error') {
                    return self::error('font_upload_failed', 'WordPress could not access its uploads directory. Check that it exists and is writable.', 500);
                }
                if ($upload_error_code === 'upload_error') {
                    return self::error('font_upload_failed', 'WordPress could not move the uploaded font. Check the server upload limit and temporary directory.', 500);
                }
                return self::error('font_upload_failed', 'WordPress could not store the font in the media library. The server logged the upload error code: ' . sanitize_key((string) $upload_error_code) . '.', 500);
            }
            update_post_meta($attachment_id, '_designvault_repository_id', $repo['id']);
            $font_name = sanitize_text_field(pathinfo($file['name'], PATHINFO_FILENAME));
            $objects[] = array(
                'id' => wp_generate_uuid4(), 'type' => 'fontAsset', 'name' => $font_name,
                'familyName' => preg_replace('/[-_ ]*(?:regular|book|medium|semibold|demibold|bold|black|light|thin|italic|oblique)(?:[-_ ]*(?:italic|oblique))?$/i', '', $font_name),
                'fileName' => sanitize_file_name($file['name']), 'format' => $extension,
                'style' => preg_match('/italic|oblique/i', $font_name) ? 'italic' : 'normal',
                'weight' => self::font_weight_from_name($font_name), 'fileSize' => (int) $file['size'],
                'mimeType' => $mime_map[$extension], 'storageRef' => (string) $attachment_id,
                'fileUrl' => wp_get_attachment_url($attachment_id), 'uploadedAt' => gmdate('c'),
                'sha256' => hash_file('sha256', $file['tmp_name']), 'description' => 'Font file asset',
            );
        } else {
            return self::error('unsupported_format', 'Supported file imports are IDML and font files.', 400);
        }
        $saved = self::persist_imported($repo['id'], $branch_name, $objects);
        if (!$saved) {
            if ($attachment_id) { wp_delete_attachment($attachment_id, true); }
            return self::error('storage_error', 'Imported objects could not be saved.', 500);
        }
        return self::success(array('objects' => $saved['objects'], 'imported' => count($objects), 'branch' => $saved['name'], 'version' => $saved['version']), 201);
    }

    private static function font_weight_from_name($name) {
        $weights = array('thin' => 100, 'light' => 300, 'regular' => 400, 'book' => 400, 'medium' => 500, 'semibold' => 600, 'demibold' => 600, 'bold' => 700, 'extrabold' => 800, 'black' => 900);
        foreach ($weights as $label => $weight) { if (preg_match('/(?:^|[-_ ])' . $label . '(?:$|[-_ ])/i', $name)) { return $weight; } }
        return 400;
    }

    public static function export_branch($request) {
        $repo = self::service()->get($request['id']);
        $branch = self::service()->branch($repo['id'], self::selected_branch($request));
        if (!$branch) { return self::error('not_found', 'Branch not found.', 404); }
        $format = sanitize_key((string) $request->get_param('format')) ?: 'json';
        if (!in_array($format, array('json', 'css'), true)) { return self::error('unsupported_format', 'Choose JSON or CSS export.', 400); }
        if ($format === 'css') {
            $lines = array('/* DesignVault branch: ' . sanitize_text_field($branch['name']) . ' | version: ' . sanitize_text_field($branch['version']) . ' */', ':root {');
            foreach ($branch['objects'] as $object) {
                if (($object['type'] ?? '') === 'color' && !empty($object['name']) && !empty($object['value']) && preg_match('/^(#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|(?:rgb|rgba|hsl|hsla)\([0-9.,%\s+\/-]+\)|[a-zA-Z]{1,32})$/', $object['value'])) {
                    $variable = strtolower(preg_replace('/[^a-zA-Z0-9_-]+/', '-', $object['name']));
                    if (trim($variable, '-') !== '') { $lines[] = '  --' . trim($variable, '-') . ': ' . $object['value'] . ';'; }
                }
            }
            $lines[] = '}';
            return self::success(array('format' => 'css', 'content' => implode("\n", $lines), 'branch' => $branch['name'], 'version' => $branch['version']));
        }
        $payload = array('repository' => self::present($repo), 'branch' => $branch['name'], 'version' => $branch['version'], 'objects' => $branch['objects']);
        return self::success(array('format' => 'json', 'content' => $payload, 'branch' => $branch['name'], 'version' => $branch['version']));
    }
    public static function get_history($request) { return self::success(array('history' => array())); }

    // --- Linear versioning (spec §2, §9) ---------------------------------

    private static function version_service() { return new VersionService(new VersionStore()); }

    /** Ensure an initial version exists, migrating the legacy main branch once. */
    private static function ensure_versions($repository_id) {
        $service = self::version_service();
        $branch = self::service()->branch($repository_id, 'main');
        $service->ensureInitial($repository_id, $branch ? $branch['objects'] : array());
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
        $a = (int) $request->get_param('a');
        $b = (int) $request->get_param('b');
        $diff = $service->compare($repo['id'], $a, $b);
        if ($diff === null) { return self::error('not_found', 'One of the versions was not found.', 404); }
        return self::success(array('from' => $a, 'to' => $b, 'diff' => $diff));
    }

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
