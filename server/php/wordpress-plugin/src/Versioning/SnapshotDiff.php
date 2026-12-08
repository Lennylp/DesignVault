<?php
namespace DesignVault\Versioning;

if (!defined('ABSPATH')) { exit; }

/**
 * Pure comparison of two design-system snapshots, keyed by stable object id.
 *
 * Snapshot categories are read from the shared object schema.
 * No WordPress dependency, so the diff, equality check and automatic change
 * description can be unit-tested in isolation and reused by the versioning
 * engine, the compare view and the IDML exporter.
 */
final class SnapshotDiff {
    /** True when both snapshots are semantically identical (order-independent). */
    public static function equal($a, $b) {
        return self::canonical($a) === self::canonical($b);
    }

    /** Canonical JSON: each category sorted by id, each object's keys sorted. */
    public static function canonical($system) {
        $out = array();
        foreach (array_keys(ObjectSchema::categories()) as $cat) {
            $items = isset($system[$cat]) && is_array($system[$cat]) ? $system[$cat] : array();
            $byId = array();
            foreach ($items as $item) {
                if (!is_array($item)) { continue; }
                self::sortRecursive($item);
                $byId[(string) ($item['id'] ?? '')] = $item;
            }
            ksort($byId);
            $out[$cat] = array_values($byId);
        }
        return function_exists('wp_json_encode') ? wp_json_encode($out) : json_encode($out);
    }

    /**
     * Structured diff per category: added / removed / changed (with per-field
     * from/to). Used by the compare view.
     */
    public static function diff($old, $new) {
        $result = array();
        foreach (array_keys(ObjectSchema::categories()) as $cat) {
            $oldById = self::byId($old, $cat);
            $newById = self::byId($new, $cat);
            $added = array();
            $removed = array();
            $changed = array();
            foreach ($newById as $id => $obj) {
                if (!isset($oldById[$id])) { $added[] = $obj; }
            }
            foreach ($oldById as $id => $obj) {
                if (!isset($newById[$id])) { $removed[] = $obj; continue; }
                $fields = self::fieldChanges($obj, $newById[$id]);
                if ($fields) { $changed[] = array('id' => $id, 'name' => self::objectName($newById[$id]), 'fields' => $fields); }
            }
            $result[$cat] = array('added' => $added, 'removed' => $removed, 'changed' => $changed);
        }
        return $result;
    }

    /**
     * Human-readable, German change description (see spec §2.2). Returns one line
     * per change; empty string means no changes.
     */
    public static function describe($old, $new) {
        $definitions = ObjectSchema::types();
        $categories = ObjectSchema::categories();
        $translations = ObjectSchema::definition()['translations'] ?? array();
        $lines = array();
        $diff = self::diff($old, $new);
        foreach (array_keys($categories) as $cat) {
            $type = $categories[$cat];
            $label = $translations['de']['audit'][$type] ?? $type;
            foreach ($diff[$cat]['added'] as $obj) { $lines[] = $label . ' ' . self::nameOf($cat, $obj) . ' hinzugefügt'; }
            foreach ($diff[$cat]['removed'] as $obj) { $lines[] = $label . ' ' . self::nameOf($cat, $obj) . ' gelöscht'; }
            foreach ($diff[$cat]['changed'] as $change) {
                $display = $change['name'] ?? $change['id'];
                if ($type === 'color') {
                    $reps = array('hex' => 'RGB', 'rgb' => 'RGB', 'cmyk' => 'CMYK', 'pantone' => 'Pantone', 'ral' => 'RAL');
                    $emitted = false;
                    foreach ($reps as $field => $repLabel) {
                        if (isset($change['fields'][$field])) {
                            $from = self::valueString($change['fields'][$field]['from']);
                            $to = self::valueString($change['fields'][$field]['to']);
                            $lines[] = $display . ' ' . $repLabel . ': ' . ($from === '' ? '–' : $from) . ' → ' . ($to === '' ? '–' : $to);
                            $emitted = true;
                        }
                    }
                    if (!$emitted) { $lines[] = $label . ' ' . $display . ' geändert'; }
                } else {
                    $lines[] = $label . ' ' . $display . ' geändert';
                }
            }
        }
        return implode("\n", $lines);
    }

    private static function nameOf($cat, $obj) {
        $p = isset($obj['properties']) && is_array($obj['properties']) ? $obj['properties'] : array();
        $type = $obj['type'] ?? (ObjectSchema::categories()[$cat] ?? '');
        $fields = ObjectSchema::types()[$type]['displayName'] ?? array('name');
        $parts = array(); foreach ($fields as $field) { if (isset($p[$field]) && $p[$field] !== '') { $parts[] = (string) $p[$field]; } }
        return implode(' ', $parts) ?: (string) ($obj['id'] ?? '');
    }

    private static function objectName($obj) { $type = $obj['type'] ?? ''; $category = ObjectSchema::types()[$type]['category'] ?? ''; return self::nameOf($category, $obj); }

    private static function valueString($value) {
        if (is_array($value)) { return implode(' ', array_map('strval', $value)); }
        return (string) $value;
    }

    private static function byId($system, $cat) {
        $out = array();
        $items = isset($system[$cat]) && is_array($system[$cat]) ? $system[$cat] : array();
        foreach ($items as $item) {
            if (is_array($item) && isset($item['id'])) { $out[(string) $item['id']] = $item; }
        }
        return $out;
    }

    private static function fieldChanges($before, $after) {
        $fields = array();
        $before = isset($before['properties']) && is_array($before['properties']) ? $before['properties'] : array();
        $after = isset($after['properties']) && is_array($after['properties']) ? $after['properties'] : array();
        $keys = array_unique(array_merge(array_keys($before), array_keys($after)));
        foreach ($keys as $key) {
            if ($key === 'type') { continue; }
            $a = $before[$key] ?? null;
            $b = $after[$key] ?? null;
            if ($a !== $b) { $fields[$key] = array('from' => $a, 'to' => $b); }
        }
        return $fields;
    }

    private static function sortRecursive(&$value) {
        if (!is_array($value)) { return; }
        foreach ($value as &$item) { self::sortRecursive($item); }
        unset($item); ksort($value);
    }
}
