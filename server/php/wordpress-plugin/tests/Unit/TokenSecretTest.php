<?php
namespace DesignVault\Tests\Unit;

use DesignVault\Versioning\TokenSecret;
use PHPUnit\Framework\TestCase;

final class TokenSecretTest extends TestCase {
    public function testEncryptedTokenCanBeRecoveredWithSiteSalt(): void {
        $token = 'dv_' . str_repeat('a1', 32);
        $encrypted = TokenSecret::encrypt($token, 'site salt for test');
        self::assertIsString($encrypted);
        self::assertStringStartsWith('v1:', $encrypted);
        self::assertNotSame($token, $encrypted);
        self::assertSame($token, TokenSecret::decrypt($encrypted, 'site salt for test'));
    }

    public function testWrongSaltAndTamperedCiphertextCannotRevealToken(): void {
        $encrypted = TokenSecret::encrypt('dv_secret', 'correct salt');
        self::assertFalse(TokenSecret::decrypt($encrypted, 'wrong salt'));
        $tampered = substr($encrypted, 0, -2) . 'AA';
        self::assertFalse(TokenSecret::decrypt($tampered, 'correct salt'));
    }
}
