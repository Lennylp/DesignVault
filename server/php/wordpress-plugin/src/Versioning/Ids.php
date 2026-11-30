<?php
namespace DesignVault\Versioning;

if (!defined('ABSPATH')) { exit; }

/**
 * Deterministic, stable object ids and IDML Self-values. Pure logic.
 *
 * Display names may change freely; ids never do. IDML Self-values are derived
 * centrally and deterministically from the stable id (ASCII only, no spaces or
 * umlauts, no invalid XML characters) — see spec §3.1 and §8.4.
 */
final class Ids {
    public static function color($name) { return 'color-' . self::slug($name); }
    public static function font($family, $style) { return 'font-' . self::slug(trim($family . ' ' . $style)); }
    public static function paragraphStyle($name) { return 'ps-' . self::slug($name); }

    /** Lower-case ASCII kebab slug with a few common transliterations. */
    public static function slug($value) {
        $value = (string) $value;
        $map = array('ä' => 'ae', 'ö' => 'oe', 'ü' => 'ue', 'Ä' => 'ae', 'Ö' => 'oe', 'Ü' => 'ue', 'ß' => 'ss');
        $value = strtr($value, $map);
        if (function_exists('remove_accents')) { $value = remove_accents($value); }
        $value = strtolower($value);
        $value = preg_replace('/[^a-z0-9]+/', '-', $value);
        $value = trim((string) $value, '-');
        return $value !== '' ? $value : 'item';
    }

    /**
     * IDML Self-value from a stable id: ASCII, no spaces/umlauts, valid XML.
     * Must be unique within a document; the exporter de-duplicates.
     */
    public static function selfValue($id) {
        $id = (string) $id;
        $map = array('ä' => 'ae', 'ö' => 'oe', 'ü' => 'ue', 'Ä' => 'Ae', 'Ö' => 'Oe', 'Ü' => 'Ue', 'ß' => 'ss');
        $id = strtr($id, $map);
        if (function_exists('remove_accents')) { $id = remove_accents($id); }
        $id = preg_replace('/[^A-Za-z0-9._-]+/', '-', $id);
        $id = trim((string) $id, '-');
        return $id !== '' ? $id : 'item';
    }
}
