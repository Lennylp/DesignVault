<?php
namespace DesignVault\Domain;

use DesignVault\Infrastructure\VersionStore;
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
    public function save($repository_id, $system, $comment) {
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

        $row = $this->versions->create($repository_id, $system, $description, $comment);
        return $row ? array('status' => 'saved', 'version' => $row) : array('status' => 'error');
    }

    public function latest($repository_id) {
        $latest = $this->versions->latest($repository_id);
        return $latest ?: array('version' => 0, 'snapshot' => self::emptySystem(), 'changeDescription' => '', 'comment' => null, 'createdAt' => null);
    }

    public function get($repository_id, $version) { return $this->versions->get($repository_id, $version); }
    public function history($repository_id) { return $this->versions->history($repository_id); }

    /**
     * Restore a historical version by saving its full content as a NEW version
     * (spec §2.5). Older versions are never modified.
     */
    public function restore($repository_id, $version) {
        $target = $this->versions->get($repository_id, $version);
        if (!$target) { return array('status' => 'not_found'); }
        $latest = $this->versions->latest($repository_id);
        $latest_number = $latest ? $latest['version'] : 0;
        $description = 'Stand ' . $latest_number . ' – wiederhergestellt aus Stand ' . (int) $version;
        $row = $this->versions->create($repository_id, $target['snapshot'], $description, null);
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
     * Ensure a repository has its initial empty version. Idempotent.
     */
    public function ensureInitial($repository_id) {
        if ($this->versions->count($repository_id) > 0) { return; }
        $this->versions->create($repository_id, self::emptySystem(), 'Initialer Stand', null);
    }

    public static function emptySystem() {
        return array('colors' => array(), 'fonts' => array(), 'paragraphStyles' => array(), 'resources' => array());
    }

    public static function normalize($system) {
        return array(
            'colors' => array_values(isset($system['colors']) && is_array($system['colors']) ? $system['colors'] : array()),
            'fonts' => array_values(isset($system['fonts']) && is_array($system['fonts']) ? $system['fonts'] : array()),
            'paragraphStyles' => array_values(isset($system['paragraphStyles']) && is_array($system['paragraphStyles']) ? $system['paragraphStyles'] : array()),
            'resources' => array_values(isset($system['resources']) && is_array($system['resources']) ? $system['resources'] : array()),
        );
    }

}
