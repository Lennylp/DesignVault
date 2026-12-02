<?php
namespace DesignVault\Versioning;

if (!defined('ABSPATH')) { exit; }

/** Reads the shared declarative object and property definitions. */
final class ObjectSchema {
    private static $cached;

    public static function definition() {
        if (self::$cached !== null) { return self::$cached; }
        $directory = dirname(__DIR__, 2) . '/config';
        $manifest_json = is_readable($directory . '/object-schema.json') ? file_get_contents($directory . '/object-schema.json') : false;
        $manifest = $manifest_json !== false ? json_decode($manifest_json, true) : null;
        $types = array();
        if (is_array($manifest)) {
            $files = array();
            if (!empty($manifest['colorsFile'])) { $files[] = $directory . '/' . basename($manifest['colorsFile']); }
            if (!empty($manifest['objectsDirectory'])) {
                $objects_directory = $directory . '/' . basename($manifest['objectsDirectory']);
                $files = array_merge($files, glob($objects_directory . '/*.json') ?: array());
            }
            foreach ($files as $file) {
                $json = is_readable($file) ? file_get_contents($file) : false;
                $decoded = $json !== false ? json_decode($json, true) : null;
                if (!is_array($decoded)) { continue; }
                foreach ($decoded as $type => $definition) {
                    if (is_string($type) && is_array($definition) && !empty($definition['category']) && isset($definition['properties']) && is_array($definition['properties'])) { $types[$type] = $definition; }
                }
            }
        }
        self::$cached = array('schemaVersion' => (int) ($manifest['schemaVersion'] ?? 1), 'objectTypes' => $types);
        return self::$cached;
    }

    public static function types() { return self::definition()['objectTypes']; }

    public static function categories() {
        $categories = array();
        foreach (self::types() as $type => $definition) {
            if (!empty($definition['category'])) { $categories[$definition['category']] = $type; }
        }
        return $categories;
    }

    public static function emptySystem() {
        $system = array();
        foreach (array_keys(self::categories()) as $category) { $system[$category] = array(); }
        return $system;
    }
}
