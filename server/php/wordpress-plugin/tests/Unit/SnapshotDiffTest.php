<?php
namespace DesignVault\Tests\Unit;

use DesignVault\Versioning\SnapshotDiff;
use PHPUnit\Framework\TestCase;

final class SnapshotDiffTest extends TestCase {
    private function system($colors = array(), $fonts = array(), $styles = array(), $resources = array()) {
        return array('colors' => $colors, 'fonts' => $fonts, 'paragraphStyles' => $styles, 'resources' => $resources);
    }
    private function color($id, $name, $cmyk) {
        return array('id' => $id, 'name' => $name, 'rgb' => array(), 'cmyk' => $cmyk, 'pantone' => '', 'ral' => '');
    }

    public function testEqualIgnoresOrderAndKeyOrder(): void {
        $a = $this->system(array($this->color('c1', 'A', array(1, 2)), $this->color('c2', 'B', array(3, 4))));
        $b = $this->system(array($this->color('c2', 'B', array(3, 4)), $this->color('c1', 'A', array(1, 2))));
        self::assertTrue(SnapshotDiff::equal($a, $b));
    }

    public function testNotEqualWhenValueChanges(): void {
        $a = $this->system(array($this->color('c1', 'A', array(1, 2))));
        $b = $this->system(array($this->color('c1', 'A', array(1, 9))));
        self::assertFalse(SnapshotDiff::equal($a, $b));
    }

    public function testDescribeColorValueChange(): void {
        $old = $this->system(array($this->color('color-blau', 'MeinKundenBlau', array(100, 80, 0, 10))));
        $new = $this->system(array($this->color('color-blau', 'MeinKundenBlau', array(100, 70, 0, 5))));
        self::assertSame('MeinKundenBlau CMYK: 100 80 0 10 → 100 70 0 5', SnapshotDiff::describe($old, $new));
    }

    public function testDescribeHexColorChange(): void {
        $oldColor = array_merge($this->color('color-blau', 'Blau', array()), array('hex' => '#112233'));
        $newColor = array_merge($this->color('color-blau', 'Blau', array()), array('hex' => '#445566'));
        self::assertSame('Blau HEX: #112233 → #445566', SnapshotDiff::describe($this->system(array($oldColor)), $this->system(array($newColor))));
    }

    public function testResourceChangesAreVersionedAndDescribed(): void {
        $resource = array('id' => 'resource-drive', 'name' => 'Brand assets', 'type' => 'link', 'url' => 'https://example.com/brand', 'description' => '');
        $diff = SnapshotDiff::diff($this->system(), $this->system(array(), array(), array(), array($resource)));
        self::assertSame(array($resource), $diff['resources']['added']);
        self::assertSame('Ressource Brand assets hinzugefügt', SnapshotDiff::describe($this->system(), $this->system(array(), array(), array(), array($resource))));
    }

    public function testDescribeAddedFontAndDeletedColor(): void {
        $old = $this->system(array($this->color('color-rot', 'MeinKundenRot', array(0, 100, 100, 0))));
        $new = $this->system(array(), array(array('id' => 'font-arial-bold', 'family' => 'Arial', 'style' => 'Bold', 'file' => 'f.ttf')));
        $desc = SnapshotDiff::describe($old, $new);
        self::assertStringContainsString('Font Arial Bold hinzugefügt', $desc);
        self::assertStringContainsString('Farbe MeinKundenRot gelöscht', $desc);
    }

    public function testDescribeChangedParagraphStyle(): void {
        $old = $this->system(array(), array(), array(array('id' => 'ps-h1', 'name' => 'Ueberschrift_H1', 'pointSize' => 24)));
        $new = $this->system(array(), array(), array(array('id' => 'ps-h1', 'name' => 'Ueberschrift_H1', 'pointSize' => 28)));
        self::assertSame('Absatzformat Ueberschrift_H1 geändert', SnapshotDiff::describe($old, $new));
    }

    public function testDiffStructure(): void {
        $old = $this->system(array($this->color('c1', 'Keep', array(1)), $this->color('c2', 'Gone', array(2))));
        $new = $this->system(array($this->color('c1', 'Keep', array(9)), $this->color('c3', 'New', array(3))));
        $diff = SnapshotDiff::diff($old, $new);
        self::assertCount(1, $diff['colors']['added']);
        self::assertCount(1, $diff['colors']['removed']);
        self::assertCount(1, $diff['colors']['changed']);
        self::assertArrayHasKey('cmyk', $diff['colors']['changed'][0]['fields']);
    }
}
