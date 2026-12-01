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
        foreach (array('colors' => 'color', 'fonts' => 'font', 'paragraphStyles' => 'paragraphStyle', 'resources' => 'resource') as $category => $type) {
            foreach (self::items($system, $category) as $object) {
                if (!is_array($object) || ($object['type'] ?? '') !== $type || !isset($object['properties']) || !is_array($object['properties'])) {
                    $errors[] = self::err('properties', is_array($object) ? ($object['id'] ?? '') : '', 'Objekte müssen den Typ "' . $type . '" und ein properties-Objekt enthalten.');
                }
            }
        }
        $colors = self::index($system, 'colors');
        $fonts = self::index($system, 'fonts');
        $styles = self::index($system, 'paragraphStyles');

        foreach (self::items($system, 'colors') as $color) {
            $p = self::properties($color); $id = $color['id'] ?? '';
            if (trim((string) ($p['name'] ?? '')) === '') { $errors[] = self::err('name', $id, 'Jede Farbe benötigt einen Namen.'); }
            if (isset($p['hex']) && $p['hex'] !== '' && !preg_match('/^#?(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/', trim((string) $p['hex']))) { $errors[] = self::err('hex', $id, 'HEX muss ein 3- oder 6-stelliger Farbwert sein.'); }
            if (isset($p['rgb']) && (!is_array($p['rgb']) || count($p['rgb']) !== 3 || !self::range($p['rgb'], 0, 255))) { $errors[] = self::err('rgb', $id, 'RGB benötigt drei Werte zwischen 0 und 255.'); }
            if (isset($p['cmyk']) && (!is_array($p['cmyk']) || count($p['cmyk']) !== 4 || !self::range($p['cmyk'], 0, 100))) { $errors[] = self::err('cmyk', $id, 'CMYK benötigt vier Werte zwischen 0 und 100.'); }
        }

        foreach (self::items($system, 'fonts') as $font) {
            $p = self::properties($font); $id = $font['id'] ?? '';
            foreach (array('family', 'style', 'file') as $required) { if (trim((string) ($p[$required] ?? '')) === '') { $errors[] = self::err($required, $id, 'Font-Eigenschaft "' . $required . '" ist erforderlich.'); } }
        }

        foreach (self::items($system, 'resources') as $resource) {
            $id = (string) ($resource['id'] ?? '');
            $p = self::properties($resource);
            if (trim((string) ($p['name'] ?? '')) === '') {
                $errors[] = self::err('name', $id, 'Jede Ressource benötigt einen Namen.');
            }
            $url = trim((string) ($p['url'] ?? ''));
            $parts = $url !== '' ? parse_url($url) : false;
            $validUrl = $parts && isset($parts['scheme'], $parts['host'])
                && in_array(strtolower($parts['scheme']), array('http', 'https'), true)
                && empty($parts['user']) && empty($parts['pass'])
                && filter_var($url, FILTER_VALIDATE_URL);
            if (!$validUrl) {
                $errors[] = self::err('url', $id, 'Die URL einer Ressource muss eine gültige HTTP- oder HTTPS-Adresse sein.');
            }
            if (isset($p['type']) && !in_array($p['type'], array('link', 'image'), true)) {
                $errors[] = self::err('type', $id, 'Der Ressourcentyp muss Link oder Bild sein.');
            }
        }

        foreach (self::items($system, 'paragraphStyles') as $style) {
            $id = (string) ($style['id'] ?? '');
            $p = self::properties($style); $name = self::name($style);
            if (trim((string) ($p['name'] ?? '')) === '') { $errors[] = self::err('name', $id, 'Jedes Absatzformat benötigt einen Namen.'); }
            if (!empty($p['fontId']) && !isset($fonts[$p['fontId']])) {
                $errors[] = self::err('fontId', $id, 'Absatzformat "' . $name . '" referenziert einen nicht existierenden Font.');
            }
            if (!empty($p['colorId']) && !isset($colors[$p['colorId']])) {
                $errors[] = self::err('colorId', $id, 'Absatzformat "' . $name . '" referenziert eine nicht existierende Farbe.');
            }
            foreach (array('basedOnId', 'nextStyleId') as $rel) {
                $ref = $p[$rel] ?? null;
                if ($ref !== null && $ref !== '' && !isset($styles[$ref])) {
                    $errors[] = self::err($rel, $id, 'Absatzformat "' . $name . '": ' . $rel . ' verweist auf ein nicht existierendes Absatzformat.');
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

    private static function index($system, $cat) {
        $out = array();
        foreach (self::items($system, $cat) as $item) {
            if (is_array($item) && isset($item['id'])) { $out[(string) $item['id']] = $item; }
        }
        return $out;
    }

    private static function properties($obj) { return isset($obj['properties']) && is_array($obj['properties']) ? $obj['properties'] : array(); }
    private static function range($values, $min, $max) { foreach ($values as $value) { if (!is_numeric($value) || $value < $min || $value > $max) { return false; } } return true; }
    private static function name($obj) { $p = self::properties($obj); return (string) ($p['name'] ?? ($obj['id'] ?? '')); }
    private static function err($field, $id, $message) { return array('field' => $field, 'objectId' => $id, 'message' => $message); }
}
