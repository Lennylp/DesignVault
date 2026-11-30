<?php
namespace DesignVault\Tests\Unit;

use DesignVault\Versioning\Validator;
use PHPUnit\Framework\TestCase;

final class ValidatorTest extends TestCase {
    private function base() {
        return array(
            'colors' => array(array('id' => 'color-blau', 'name' => 'Blau', 'rgb' => array(20, 80, 160), 'cmyk' => array(100, 80, 0, 10), 'pantone' => '', 'ral' => '')),
            'fonts' => array(array('id' => 'font-arial-bold', 'family' => 'Arial', 'style' => 'Bold', 'file' => 'media/arial-bold.ttf')),
            'paragraphStyles' => array(array('id' => 'ps-h1', 'name' => 'H1', 'fontId' => 'font-arial-bold', 'colorId' => 'color-blau', 'basedOnId' => null, 'nextStyleId' => null)),
        );
    }
    private function fields($errors) { return array_map(function ($e) { return $e['field']; }, $errors); }

    public function testValidSystemHasNoErrors(): void {
        self::assertSame(array(), Validator::validate($this->base()));
    }

    public function testMissingFontReference(): void {
        $s = $this->base();
        $s['paragraphStyles'][0]['fontId'] = '';
        self::assertContains('fontId', $this->fields(Validator::validate($s)));
    }

    public function testInvalidFontReference(): void {
        $s = $this->base();
        $s['paragraphStyles'][0]['fontId'] = 'font-missing';
        self::assertContains('fontId', $this->fields(Validator::validate($s)));
    }

    public function testInvalidColorReference(): void {
        $s = $this->base();
        $s['paragraphStyles'][0]['colorId'] = 'color-missing';
        self::assertContains('colorId', $this->fields(Validator::validate($s)));
    }

    public function testInvalidBasedOnAndNextStyle(): void {
        $s = $this->base();
        $s['paragraphStyles'][0]['basedOnId'] = 'ps-x';
        $s['paragraphStyles'][0]['nextStyleId'] = 'ps-y';
        $fields = $this->fields(Validator::validate($s));
        self::assertContains('basedOnId', $fields);
        self::assertContains('nextStyleId', $fields);
    }

    public function testFontMissingFile(): void {
        $s = $this->base();
        $s['fonts'][0]['file'] = '';
        self::assertContains('file', $this->fields(Validator::validate($s)));
    }

    public function testColorWithoutAnyRepresentation(): void {
        $s = $this->base();
        $s['colors'][0] = array('id' => 'color-blau', 'name' => 'Blau', 'rgb' => array(), 'cmyk' => array(), 'pantone' => '', 'ral' => '');
        self::assertContains('value', $this->fields(Validator::validate($s)));
    }

    public function testColorWithOnlyPantoneIsValid(): void {
        $s = $this->base();
        $s['colors'][0] = array('id' => 'color-blau', 'name' => 'Blau', 'rgb' => array(), 'cmyk' => array(), 'pantone' => '300 C', 'ral' => '');
        self::assertNotContains('value', $this->fields(Validator::validate($s)));
    }

    public function testColorWithOnlyHexIsValid(): void {
        $s = $this->base();
        $s['colors'][0] = array('id' => 'color-blau', 'name' => 'Blau', 'hex' => '#12AbEF', 'rgb' => array(), 'cmyk' => array(), 'pantone' => '', 'ral' => '');
        self::assertSame(array(), Validator::validate($s));
    }

    public function testInvalidHexIsRejected(): void {
        $s = $this->base();
        $s['colors'][0]['hex'] = '#12345';
        self::assertContains('hex', $this->fields(Validator::validate($s)));
    }

    public function testResourcesRequireHttpUrlAndName(): void {
        $s = $this->base();
        $s['resources'] = array(array('id' => 'resource-1', 'name' => '', 'type' => 'image', 'url' => 'javascript:alert(1)'));
        $fields = $this->fields(Validator::validate($s));
        self::assertContains('name', $fields);
        self::assertContains('url', $fields);
    }

    public function testHttpsResourceIsValid(): void {
        $s = $this->base();
        $s['resources'] = array(array('id' => 'resource-drive', 'name' => 'Brand assets', 'type' => 'link', 'url' => 'https://drive.google.com/drive/folders/example', 'description' => ''));
        self::assertSame(array(), Validator::validate($s));
    }

    public function testBasedOnCycleDetected(): void {
        $s = $this->base();
        $font = $s['fonts'][0]['id'];
        $color = $s['colors'][0]['id'];
        $ps = function ($id, $based) use ($font, $color) {
            return array('id' => $id, 'name' => $id, 'fontId' => $font, 'colorId' => $color, 'basedOnId' => $based, 'nextStyleId' => null);
        };
        $s['paragraphStyles'] = array($ps('a', 'b'), $ps('b', 'c'), $ps('c', 'a'));
        self::assertContains('basedOnId', $this->fields(Validator::validate($s)));
    }

    public function testCyclesHelperReturnsMembers(): void {
        $s = $this->base();
        $font = 'font-arial-bold'; $color = 'color-blau';
        $ps = function ($id, $based) use ($font, $color) {
            return array('id' => $id, 'name' => $id, 'fontId' => $font, 'colorId' => $color, 'basedOnId' => $based, 'nextStyleId' => null);
        };
        $s['paragraphStyles'] = array($ps('a', 'b'), $ps('b', 'a'));
        $cycles = Validator::cycles($s);
        self::assertCount(1, $cycles);
        self::assertSame(array('a', 'b'), $cycles[0]);
    }
}
