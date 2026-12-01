<?php
namespace DesignVault\Tests\Unit;

use DesignVault\Domain\VersionService;
use PHPUnit\Framework\TestCase;

final class VersionServiceTest extends TestCase {
    public function testNormalizePreservesHexAndResources(): void {
        $resource = array('id' => 'resource-drive', 'type' => 'resource', 'properties' => array('name' => 'Brand assets', 'type' => 'link', 'url' => 'https://example.com/assets'));
        $normalized = VersionService::normalize(array(
            'colors' => array(array('id' => 'color-blue', 'type' => 'color', 'properties' => array('name' => 'Blue', 'hex' => '#123456'))),
            'fonts' => array(), 'paragraphStyles' => array(),
            'resources' => array($resource),
        ));

        self::assertSame('#123456', $normalized['colors'][0]['properties']['hex']);
        self::assertSame(array($resource), $normalized['resources']);
    }

    public function testNormalizeDefaultsResourcesWhenAbsent(): void {
        $normalized = VersionService::normalize(array('colors' => array(), 'fonts' => array(), 'paragraphStyles' => array()));
        self::assertSame(array(), $normalized['resources']);
    }
}
