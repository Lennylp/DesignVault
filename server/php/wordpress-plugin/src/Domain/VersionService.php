<?php
namespace DesignVault\Domain;

use DesignVault\Infrastructure\VersionStore;
use DesignVault\Versioning\Ids;
use DesignVault\Versioning\SnapshotDiff;
use DesignVault\Versioning\Validator;

if (!defined('ABSPATH')) { exit; }

/**
 * Linear, immutable snapshot versioning (spec §2). Every save that actually
 * changes the design system appends a new, complete, immutable version with an
 * automatically generated change description. No branches, merges or drafts.
 */
final class VersionService {
    private $versions;

    public function __construct(VersionStore $versions) { $this->versions = $versions; }

    /**
     * Save the current full design system as a new version.
     *
     * @return array one of:
     *   ['status' => 'saved', 'version' => row]
     *   ['status' => 'unchanged']
     *   ['status' => 'invalid', 'errors' => [...]]
     *   ['status' => 'error']
     */
    public function save($repository_id, $system, $author, $comment) {
        $system = self::normalize($system);
        $errors = Validator::validate($system);
        if ($errors) { return array('status' => 'invalid', 'errors' => $errors); }

        $latest = $this->versions->latest($repository_id);
        if ($latest && SnapshotDiff::equal($latest['snapshot'], $system)) {
            return array('status' => 'unchanged');
        }
        $previous = $latest ? $latest['snapshot'] : self::emptySystem();
        $description = $latest ? SnapshotDiff::describe($previous, $system) : 'Initialer Stand';
        if ($description === '') { $description = 'Aktualisiert'; }

        $row = $this->versions->create($repository_id, $system, $author, $description, $comment);
        return $row ? array('status' => 'saved', 'version' => $row) : array('status' => 'error');
    }

    public function latest($repository_id) {
        $latest = $this->versions->latest($repository_id);
        return $latest ?: array('version' => 0, 'snapshot' => self::emptySystem(), 'changeDescription' => '', 'comment' => null, 'author' => '', 'createdAt' => null);
    }

    public function get($repository_id, $version) { return $this->versions->get($repository_id, $version); }
    public function history($repository_id) { return $this->versions->history($repository_id); }

    /**
     * Restore a historical version by saving its full content as a NEW version
     * (spec §2.5). Older versions are never modified.
     */
    public function restore($repository_id, $version, $author) {
        $target = $this->versions->get($repository_id, $version);
        if (!$target) { return array('status' => 'not_found'); }
        $latest = $this->versions->latest($repository_id);
        $latest_number = $latest ? $latest['version'] : 0;
        $description = 'Stand ' . $latest_number . ' – wiederhergestellt aus Stand ' . (int) $version;
        $row = $this->versions->create($repository_id, $target['snapshot'], $author, $description, null);
        return $row ? array('status' => 'saved', 'version' => $row) : array('status' => 'error');
    }

    /** Structured diff between two versions, or null if either is missing. */
    public function compare($repository_id, $a, $b) {
        $va = $this->versions->get($repository_id, $a);
        $vb = $this->versions->get($repository_id, $b);
        if (!$va || !$vb) { return null; }
        return SnapshotDiff::diff($va['snapshot'], $vb['snapshot']);
    }

    /**
     * Ensure a repository has an initial version, migrating legacy branch objects
     * into the three-type model if present (spec §13). Idempotent.
     */
    public function ensureInitial($repository_id, $legacy_objects, $author) {
        if ($this->versions->count($repository_id) > 0) { return; }
        $system = self::fromLegacy(is_array($legacy_objects) ? $legacy_objects : array());
        $this->versions->create($repository_id, $system, $author, 'Initialer Stand', null);
    }

    public static function emptySystem() {
        return array('colors' => array(), 'fonts' => array(), 'paragraphStyles' => array());
    }

    public static function normalize($system) {
        return array(
            'colors' => array_values(isset($system['colors']) && is_array($system['colors']) ? $system['colors'] : array()),
            'fonts' => array_values(isset($system['fonts']) && is_array($system['fonts']) ? $system['fonts'] : array()),
            'paragraphStyles' => array_values(isset($system['paragraphStyles']) && is_array($system['paragraphStyles']) ? $system['paragraphStyles'] : array()),
        );
    }

    /** Map legacy generic {type,...} objects onto the three-type model. */
    public static function fromLegacy($objects) {
        $system = self::emptySystem();
        foreach ($objects as $object) {
            if (!is_array($object)) { continue; }
            $type = strtolower((string) ($object['type'] ?? ''));
            $name = (string) ($object['name'] ?? '');
            if ($type === 'color') {
                $system['colors'][] = array(
                    'id' => (string) ($object['id'] ?? Ids::color($name)),
                    'name' => $name,
                    'model' => (string) ($object['model'] ?? 'Process'),
                    'space' => (string) ($object['space'] ?? 'RGB'),
                    'value' => $object['value'] ?? '',
                );
            } elseif ($type === 'fontasset' || $type === 'asset' || $type === 'font') {
                $family = (string) ($object['familyName'] ?? ($object['family'] ?? $name));
                $style = (string) ($object['style'] ?? 'Regular');
                $system['fonts'][] = array(
                    'id' => (string) ($object['id'] ?? Ids::font($family, $style)),
                    'family' => $family,
                    'style' => $style,
                    'postscriptName' => (string) ($object['postscriptName'] ?? ''),
                    'file' => (string) ($object['fileUrl'] ?? ($object['file'] ?? ($object['fileName'] ?? ''))),
                );
            } elseif ($type === 'typography') {
                $system['paragraphStyles'][] = array(
                    'id' => (string) ($object['id'] ?? Ids::paragraphStyle($name)),
                    'name' => $name,
                    'fontId' => isset($object['fontId']) ? (string) $object['fontId'] : (string) ($object['fontAssetId'] ?? ''),
                    'pointSize' => isset($object['pointSize']) ? $object['pointSize'] : null,
                    'leading' => isset($object['leading']) ? $object['leading'] : null,
                    'colorId' => (string) ($object['colorId'] ?? ''),
                    'basedOnId' => isset($object['basedOnId']) ? $object['basedOnId'] : ($object['basedOn'] ?? null),
                    'nextStyleId' => isset($object['nextStyleId']) ? $object['nextStyleId'] : ($object['nextStyle'] ?? null),
                );
            }
        }
        return $system;
    }
}
