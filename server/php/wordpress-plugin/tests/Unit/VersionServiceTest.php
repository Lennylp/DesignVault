<?php
namespace DesignVault\Tests\Unit;

use DesignVault\Domain\VersionService;
use PHPUnit\Framework\TestCase;

final class VersionServiceTest extends TestCase {
    public function testNormalizePreservesHexAndResources(): void {
        $resource = array('id' => 'resource-drive', 'name' => 'Brand assets', 'type' => 'link', 'url' => 'https://example.com/assets', 'description' => '');
        $normalized = VersionService::normalize(array(
            'colors' => array(array('id' => 'color-blue', 'hex' => '#123456')),
            'resources' => array($resource),
        ));

        self::assertSame('#123456', $normalized['colors'][0]['hex']);
        self::assertSame(array($resource), $normalized['resources']);
    }

    public function testNormalizeDefaultsResourcesForOlderSnapshots(): void {
        $normalized = VersionService::normalize(array('colors' => array(), 'fonts' => array(), 'paragraphStyles' => array()));
        self::assertSame(array(), $normalized['resources']);
    }
}
