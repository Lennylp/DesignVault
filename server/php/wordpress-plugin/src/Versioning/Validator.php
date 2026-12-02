<?php
namespace DesignVault\Versioning;

if (!defined('ABSPATH')) { exit; }

/**
 * Validates a design-system snapshot (spec §7). Pure logic: reference integrity
 * and cycle detection with no WordPress dependency. The file-readability check
 * for fonts happens in the domain layer, which has access to WordPress.
 *
 * Returns a list of { field, objectId, message } errors; an empty list is valid.
 */
final class Validator {
    public static function validate($system) {
        $errors = array();
        foreach (ObjectSchema::categories() as $category => $type) {
            foreach (self::items($system, $category) as $object) {
                if (!is_array($object) || ($object['type'] ?? '') !== $type || !isset($object['properties']) || !is_array($object['properties'])) {
                    $errors[] = self::err('properties', is_array($object) ? ($object['id'] ?? '') : '', 'Objekte müssen den Typ "' . $type . '" und ein properties-Objekt enthalten.');
                }
            }
        }
        $known_categories = ObjectSchema::categories();
        foreach ($system as $category => $items) {
            if (!isset($known_categories[$category])) { $errors[] = self::err('category', '', 'Unbekannte Snapshot-Kategorie "' . $category . '".'); }
        }
        foreach (ObjectSchema::types() as $type => $definition) {
            foreach (self::items($system, $definition['category']) as $object) {
                if (!is_array($object)) { continue; }
                $properties = self::properties($object); $id = $object['id'] ?? '';
                foreach ($definition['required'] as $required) {
                    if (self::missing($properties[$required] ?? null)) {
                        $property_label = $definition['properties'][$required]['labelKey'] ?? $required;
                        $errors[] = self::err($required, $id, ($definition['singularLabelKey'] ?? $type) . ' benötigt die Pflicht-Eigenschaft "' . $property_label . '".');
                    }
                }
                foreach ($definition['properties'] as $key => $property_definition) {
                    if (array_key_exists($key, $properties)) { self::validateProperty($system, $type, $id, $key, $properties[$key], $property_definition, $errors); }
                }
            }
        }
        foreach (self::cycles($system) as $cycle) {
            $errors[] = self::err('basedOnId', $cycle[0], 'Zirkuläre basedOnId-Beziehung: ' . implode(' → ', $cycle) . '.');
        }

        return $errors;
    }

    /** @return string[][] each cycle as an ordered list of style ids */
    public static function cycles($system) {
        $parent = array();
        foreach (self::items($system, 'paragraphStyles') as $style) {
            $id = (string) ($style['id'] ?? '');
            $based = self::properties($style)['basedOnId'] ?? null;
            if ($id !== '' && $based !== null && $based !== '') { $parent[$id] = (string) $based; }
        }
        $cycles = array();
        $reported = array();
        foreach (array_keys($parent) as $start) {
            $seen = array();
            $cursor = $start;
            $path = array();
            while (isset($parent[$cursor]) && !isset($seen[$cursor])) {
                $seen[$cursor] = count($path);
                $path[] = $cursor;
                $cursor = $parent[$cursor];
            }
            if (isset($seen[$cursor])) {
                $cycle = array_slice($path, $seen[$cursor]);
                sort($cycle);
                $key = implode(',', $cycle);
                if (!isset($reported[$key])) { $reported[$key] = true; $cycles[] = $cycle; }
            }
        }
        return $cycles;
    }

    private static function items($system, $cat) {
        return isset($system[$cat]) && is_array($system[$cat]) ? $system[$cat] : array();
    }

    private static function validateProperty($system, $type, $id, $key, $value, $definition, &$errors) {
        $kind = $definition['type'] ?? 'text'; $label = $definition['labelKey'] ?? $key; $valid = true; $message = 'Eigenschaft "' . $label . '" ist ungültig.';
        if ($value === null || $value === '') { return; }
        if (in_array($kind, array('text', 'textarea'), true)) { $valid = is_scalar($value); }
        elseif ($kind === 'number' || $kind === 'numberOrAuto') { $valid = ($kind === 'numberOrAuto' && $value === 'auto') || (is_numeric($value) && (!isset($definition['min']) || $value >= $definition['min']) && (!isset($definition['max']) || $value <= $definition['max'])); }
        elseif ($kind === 'boolean') { $valid = is_bool($value); }
        elseif ($kind === 'select') { $valid = in_array($value, $definition['options'] ?? array(), true); }
        elseif ($kind === 'numberArray') { $valid = is_array($value) && count($value) === (int) ($definition['length'] ?? count($value)) && self::range($value, $definition['min'] ?? -INF, $definition['max'] ?? INF); }
        elseif ($kind === 'url') {
            $parts = is_string($value) ? parse_url(trim($value)) : false;
            $valid = $parts && isset($parts['scheme'], $parts['host']) && in_array(strtolower($parts['scheme']), array('http','https'), true) && empty($parts['user']) && empty($parts['pass']) && filter_var($value, FILTER_VALIDATE_URL);
            $message = 'Die URL-Eigenschaft "' . $label . '" muss eine gültige HTTP- oder HTTPS-Adresse sein.';
        } elseif ($kind === 'reference') {
            $target = ObjectSchema::types()[$definition['targetType'] ?? ''] ?? null;
            $found = false;
            if ($target) { foreach (self::items($system, $target['category']) as $candidate) { if (is_array($candidate) && (string) ($candidate['id'] ?? '') === (string) $value) { $found = true; break; } } }
            $valid = $found; $message = 'Die Referenz-Eigenschaft "' . $label . '" verweist auf kein vorhandenes Objekt.';
        }
        if (($definition['format'] ?? '') === 'hex') { $valid = $valid && is_string($value) && preg_match('/^#?(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/', trim($value)); $message = 'RGB muss ein gültiger HEX-Farbwert sein.'; }
        if (!$valid) { $errors[] = self::err($key, $id, $message); }
    }

    private static function missing($value) { return $value === null || (is_string($value) && trim($value) === '') || (is_array($value) && count($value) === 0); }
    private static function properties($obj) { return isset($obj['properties']) && is_array($obj['properties']) ? $obj['properties'] : array(); }
    private static function range($values, $min, $max) { foreach ($values as $value) { if (!is_numeric($value) || $value < $min || $value > $max) { return false; } } return true; }
    private static function err($field, $id, $message) { return array('field' => $field, 'objectId' => $id, 'message' => $message); }
}
