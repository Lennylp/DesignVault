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
        $colors = self::index($system, 'colors');
        $fonts = self::index($system, 'fonts');
        $styles = self::index($system, 'paragraphStyles');

        foreach (self::items($system, 'colors') as $color) {
            // Color representations are stored independently; conversion is a UI action.
            $hex = trim((string) ($color['hex'] ?? ''));
            $hasHex = $hex !== '';
            if ($hasHex && !preg_match('/^#?(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/', $hex)) {
                $errors[] = self::err('hex', $color['id'] ?? '', 'Farbe "' . self::name($color) . '" benötigt einen gültigen HEX-Wert.');
            }
            $hasRgb = isset($color['rgb']) && is_array($color['rgb']) && $color['rgb'] !== array();
            $hasCmyk = isset($color['cmyk']) && is_array($color['cmyk']) && $color['cmyk'] !== array();
            $hasPantone = isset($color['pantone']) && trim((string) $color['pantone']) !== '';
            $hasRal = isset($color['ral']) && trim((string) $color['ral']) !== '';
            if (!$hasHex && !$hasRgb && !$hasCmyk && !$hasPantone && !$hasRal) {
                $errors[] = self::err('value', $color['id'] ?? '', 'Farbe "' . self::name($color) . '" benötigt mindestens einen Farbwert (HEX, RGB, CMYK, Pantone oder RAL).');
            }
        }

        foreach (self::items($system, 'fonts') as $font) {
            if (empty($font['file'])) {
                $errors[] = self::err('file', $font['id'] ?? '', 'Font "' . self::fontName($font) . '" benötigt eine Fontdatei.');
            }
        }

        foreach (self::items($system, 'resources') as $resource) {
            $id = (string) ($resource['id'] ?? '');
            if (trim((string) ($resource['name'] ?? '')) === '') {
                $errors[] = self::err('name', $id, 'Jede Ressource benötigt einen Namen.');
            }
            $url = trim((string) ($resource['url'] ?? ''));
            $parts = $url !== '' ? parse_url($url) : false;
            $validUrl = $parts && isset($parts['scheme'], $parts['host'])
                && in_array(strtolower($parts['scheme']), array('http', 'https'), true)
                && empty($parts['user']) && empty($parts['pass'])
                && filter_var($url, FILTER_VALIDATE_URL);
            if (!$validUrl) {
                $errors[] = self::err('url', $id, 'Die URL einer Ressource muss eine gültige HTTP- oder HTTPS-Adresse sein.');
            }
            if (!in_array($resource['type'] ?? '', array('link', 'image'), true)) {
                $errors[] = self::err('type', $id, 'Der Ressourcentyp muss Link oder Bild sein.');
            }
        }

        foreach (self::items($system, 'paragraphStyles') as $style) {
            $id = (string) ($style['id'] ?? '');
            $name = self::name($style);
            if (empty($style['fontId'])) {
                $errors[] = self::err('fontId', $id, 'Absatzformat "' . $name . '" muss einen Font referenzieren.');
            } elseif (!isset($fonts[$style['fontId']])) {
                $errors[] = self::err('fontId', $id, 'Absatzformat "' . $name . '" referenziert einen nicht existierenden Font.');
            }
            if (empty($style['colorId'])) {
                $errors[] = self::err('colorId', $id, 'Absatzformat "' . $name . '" muss eine Farbe referenzieren.');
            } elseif (!isset($colors[$style['colorId']])) {
                $errors[] = self::err('colorId', $id, 'Absatzformat "' . $name . '" referenziert eine nicht existierende Farbe.');
            }
            foreach (array('basedOnId', 'nextStyleId') as $rel) {
                $ref = $style[$rel] ?? null;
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
            $based = $style['basedOnId'] ?? null;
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

    private static function name($obj) { return (string) ($obj['name'] ?? ($obj['id'] ?? '')); }
    private static function fontName($obj) { return trim(((string) ($obj['family'] ?? '')) . ' ' . ((string) ($obj['style'] ?? ''))) ?: (string) ($obj['id'] ?? ''); }
    private static function err($field, $id, $message) { return array('field' => $field, 'objectId' => $id, 'message' => $message); }
}
