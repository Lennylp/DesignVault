<?php
namespace DesignVault\Tests\Unit;

use DesignVault\Versioning\Ids;
use PHPUnit\Framework\TestCase;

final class IdsTest extends TestCase {
    public function testColorId(): void {
        self::assertSame('color-meinkundenblau', Ids::color('MeinKundenBlau'));
    }

    public function testFontId(): void {
        self::assertSame('font-arial-bold', Ids::font('Arial', 'Bold'));
    }

    public function testParagraphStyleIdTransliteratesUmlauts(): void {
        self::assertSame('ps-ueberschrift-h1', Ids::paragraphStyle('Überschrift_H1'));
    }

    public function testSlugFallbackForEmpty(): void {
        self::assertSame('item', Ids::slug('—'));
    }

    public function testSelfValueIsAsciiSafe(): void {
        $self = Ids::selfValue('ps-überschrift h1');
        self::assertSame('ps-ueberschrift-h1', $self);
        self::assertSame(1, preg_match('/^[A-Za-z0-9._-]+$/', $self));
    }
}
