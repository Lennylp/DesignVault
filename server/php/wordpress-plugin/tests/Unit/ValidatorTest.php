<?php
namespace DesignVault\Tests\Unit;

use DesignVault\Versioning\Validator;
use PHPUnit\Framework\TestCase;

final class ValidatorTest extends TestCase {
    private function base() {
        return array(
            'colors' => array(array('id' => 'color-blue', 'type' => 'color', 'properties' => array('name' => 'Blue', 'rgb' => array(20, 80, 160), 'cmyk' => array(100, 80, 0, 10)))),
            'fonts' => array(array('id' => 'font-arial-bold', 'type' => 'font', 'properties' => array('family' => 'Arial', 'style' => 'Bold', 'file' => 'media/arial-bold.ttf'))),
            'paragraphStyles' => array(array('id' => 'ps-h1', 'type' => 'paragraphStyle', 'properties' => array('name' => 'H1', 'fontId' => 'font-arial-bold', 'colorId' => 'color-blue'))),
            'resources' => array(),
        );
    }
    private function fields($errors) { return array_map(function ($e) { return $e['field']; }, $errors); }

    public function testValidTypedPropertiesHaveNoErrors(): void { self::assertSame(array(), Validator::validate($this->base())); }

    public function testColorNeedsOnlyNameAndAllowsCMYKWithoutRGBOrHex(): void {
        $s=$this->base(); $s['colors'][0]['properties']=array('name'=>'Spot ink','cmyk'=>array(10,20,30,40));
        self::assertSame(array(),Validator::validate($s));
        $s['colors'][0]['properties']=array('name'=>'Named color');
        self::assertSame(array(),Validator::validate($s));
    }

    public function testColorNameIsRequiredAndCMYKShapeIsValidated(): void {
        $s=$this->base(); $s['colors'][0]['properties']=array('cmyk'=>array(10,20));
        $fields=$this->fields(Validator::validate($s));
        self::assertContains('name',$fields); self::assertContains('cmyk',$fields);
    }

    public function testParagraphReferencesAreOptionalButValidatedWhenPresent(): void {
        $s=$this->base(); $s['paragraphStyles'][0]['properties']=array('name'=>'H1');
        self::assertSame(array(),Validator::validate($s));
        $s['paragraphStyles'][0]['properties']['fontId']='font-missing';
        self::assertContains('fontId',$this->fields(Validator::validate($s)));
    }

    public function testFontRequiresFamilyStyleAndFile(): void {
        $s=$this->base(); $s['fonts'][0]['properties']['file']='';
        self::assertContains('file',$this->fields(Validator::validate($s)));
    }

    public function testResourceRequiresNameAndValidHttpUrl(): void {
        $s=$this->base(); $s['resources']=array(array('id'=>'resource-1','type'=>'resource','properties'=>array('name'=>'','url'=>'javascript:alert(1)')));
        $fields=$this->fields(Validator::validate($s)); self::assertContains('name',$fields); self::assertContains('url',$fields);
    }

    public function testObjectTypeAndPropertiesContainerAreRequired(): void {
        $s=$this->base(); $s['colors'][0]=array('id'=>'color-x','name'=>'flat object');
        self::assertContains('properties',$this->fields(Validator::validate($s)));
    }

    public function testBasedOnCycleDetected(): void {
        $s=$this->base(); $font='font-arial-bold'; $color='color-blue';
        $ps=function($id,$based)use($font,$color){return array('id'=>$id,'type'=>'paragraphStyle','properties'=>array('name'=>$id,'fontId'=>$font,'colorId'=>$color,'basedOnId'=>$based));};
        $s['paragraphStyles']=array($ps('a','b'),$ps('b','c'),$ps('c','a'));
        self::assertContains('basedOnId',$this->fields(Validator::validate($s)));
    }
}
