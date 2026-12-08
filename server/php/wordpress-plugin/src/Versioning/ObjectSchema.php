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
            foreach (($manifest['objectTypes'] ?? array()) as $type => $relative_file) {
                if (!is_string($type) || !is_string($relative_file)) { continue; }
                $file = self::configFile($directory, $relative_file);
                if ($file === null) { continue; }
                $json = is_readable($file) ? file_get_contents($file) : false;
                $decoded = $json !== false ? json_decode($json, true) : null;
                $definition = is_array($decoded) ? ($decoded[$type] ?? null) : null;
                if (is_array($definition) && !empty($definition['category']) && isset($definition['properties']) && is_array($definition['properties'])) { $types[$type] = $definition; }
            }
        }
        $translations = array();
        foreach (($manifest['languages'] ?? array()) as $language => $relative_file) {
            if (!is_string($language) || !is_string($relative_file)) { continue; }
            $file = self::configFile($directory, $relative_file);
            $json = $file !== null && is_readable($file) ? file_get_contents($file) : false;
            $decoded = $json !== false ? json_decode($json, true) : null;
            if (is_array($decoded)) { $translations[$language] = $decoded; }
        }
        self::$cached = array('schemaVersion' => (int) ($manifest['schemaVersion'] ?? 1), 'objectTypes' => $types, 'translations' => $translations);
        return self::$cached;
    }

    private static function configFile($directory, $relative_file) {
        if ($relative_file === '' || strpos($relative_file, '..') !== false || $relative_file[0] === '/' || substr($relative_file, -5) !== '.json') { return null; }
        return $directory . '/' . $relative_file;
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
