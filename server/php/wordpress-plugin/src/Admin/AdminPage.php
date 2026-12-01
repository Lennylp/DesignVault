<?php
namespace DesignVault\Admin;

use DesignVault\Domain\RepositoryService;
use DesignVault\Infrastructure\RepositoryStore;

if (!defined('ABSPATH')) { exit; }

final class AdminPage {
    private static $service;

    private static function service() {
        if (!self::$service) { self::$service = new RepositoryService(new RepositoryStore()); }
        return self::$service;
    }

    public static function register_menu() {
        $hook = add_menu_page(
            __('DesignVault repositories', 'designvault'),
            esc_html__('DesignVault', 'designvault'),
            'manage_options',
            'designvault',
            array(__CLASS__, 'render'),
            'dashicons-art',
            58
        );
        add_action('admin_enqueue_scripts', function ($current_hook) use ($hook) {
            if ($current_hook !== $hook) { return; }
            wp_register_style('designvault-admin', false, array(), DESIGNVAULT_VERSION);
            wp_enqueue_style('designvault-admin');
            wp_add_inline_style('designvault-admin', self::styles());
            wp_register_script('designvault-admin', false, array(), DESIGNVAULT_VERSION, true);
            wp_enqueue_script('designvault-admin');
            wp_add_inline_script('designvault-admin', self::script());
        });
    }

    public static function render() {
        if (!current_user_can('manage_options')) { wp_die(esc_html__('You do not have permission to manage repositories.', 'designvault')); }
        // Never let this page be served from a page cache or the browser's
        // back/forward cache: a stale copy carries an expired wp_nonce, so the
        // next edit fails check_admin_referer and throws the admin out ("Are you
        // sure you want to do this?"), forcing a manual reload. no-store also
        // keeps bfcache from restoring the page with an outdated nonce.
        if (!defined('DONOTCACHEPAGE')) { define('DONOTCACHEPAGE', true); }
        nocache_headers();
        header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
        $notice = '';
        $error = '';
        $token_result = null;
        if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['dv_action'])) {
            check_admin_referer('designvault_admin_action', 'designvault_nonce');
            $result = self::handle_action();
            $notice = isset($result['notice']) ? $result['notice'] : '';
            $error = isset($result['error']) ? $result['error'] : '';
            $token_result = isset($result['token']) ? $result['token'] : null;
            if (!empty($result['redirect'])) {
                wp_safe_redirect(add_query_arg(array('page' => 'designvault', 'dv_notice' => $result['redirect']), admin_url('admin.php')));
                exit;
            }
            if ($token_result) {
                nocache_headers();
                header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
            }
        }
        if (!$notice && isset($_GET['dv_notice'])) { $notice = self::notice_text(sanitize_key(wp_unslash($_GET['dv_notice']))); }

        $active = self::service()->repositories(false);
        $archived = self::service()->repositories(true);
        ?>
        <div class="wrap dv-admin">
            <div class="dv-page-heading">
                <div><h1><?php esc_html_e('DesignVault', 'designvault'); ?></h1><p><?php esc_html_e('Repository management', 'designvault'); ?></p></div>
                <button type="button" class="button button-primary" data-dv-open-dialog><?php esc_html_e('+ New Repository', 'designvault'); ?></button>
            </div>

            <?php if ($notice) : ?><div class="notice notice-success is-dismissible"><p><?php echo esc_html($notice); ?></p></div><?php endif; ?>
            <?php if ($error) : ?><div class="notice notice-error"><p><?php echo esc_html($error); ?></p></div><?php endif; ?>

            <?php if ($token_result) : ?>
                <section class="dv-token-result" aria-labelledby="dv-token-result-title">
                    <div><h2 id="dv-token-result-title"><?php esc_html_e('Token ready to copy', 'designvault'); ?></h2><p><?php esc_html_e('The token is encrypted at rest. Copy it now; only administrators can reveal it from this page.', 'designvault'); ?></p></div>
                    <div class="dv-copy-row"><textarea id="dv-new-token" readonly rows="2" aria-label="<?php esc_attr_e('New access token', 'designvault'); ?>"><?php echo esc_textarea($token_result['value']); ?></textarea><button type="button" class="button button-primary" data-dv-copy><?php esc_html_e('Copy token', 'designvault'); ?></button></div>
                    <p class="dv-copy-status" data-dv-copy-status><?php esc_html_e('Copying token to clipboard…', 'designvault'); ?></p>
                    <a class="button" href="<?php echo esc_url(admin_url('admin.php?page=designvault')); ?>"><?php esc_html_e('Back to repositories', 'designvault'); ?></a>
                </section>
            <?php endif; ?>

            <section class="dv-section" aria-labelledby="dv-active-title">
                <div class="dv-section-heading"><h2 id="dv-active-title"><?php esc_html_e('Active repositories', 'designvault'); ?></h2><span><?php echo esc_html(number_format_i18n(count($active))); ?></span></div>
                <?php if (!$active) : ?><div class="dv-empty"><?php esc_html_e('No active repositories.', 'designvault'); ?></div><?php endif; ?>
                <?php foreach ($active as $repository) : self::render_repository($repository); endforeach; ?>
            </section>

            <details class="dv-archive-section" <?php echo $archived ? '' : 'hidden'; ?>>
                <summary><span><?php esc_html_e('Archived repositories', 'designvault'); ?></span><span class="dv-archive-count"><?php echo esc_html(number_format_i18n(count($archived))); ?></span></summary>
                <?php foreach ($archived as $repository) : self::render_archived_repository($repository); endforeach; ?>
            </details>

            <dialog class="dv-dialog" data-dv-dialog>
                <form method="post" action="<?php echo esc_url(admin_url('admin.php?page=designvault')); ?>">
                    <?php wp_nonce_field('designvault_admin_action', 'designvault_nonce'); ?>
                    <input type="hidden" name="dv_action" value="create_repository" />
                    <div class="dv-dialog-heading"><div><span class="dv-kicker"><?php esc_html_e('Repository', 'designvault'); ?></span><h2><?php esc_html_e('New Repository', 'designvault'); ?></h2></div><button type="button" class="button-link" data-dv-close-dialog aria-label="<?php esc_attr_e('Close', 'designvault'); ?>">×</button></div>
                    <label><?php esc_html_e('Repository name', 'designvault'); ?><input type="text" name="repository_name" maxlength="190" required autofocus /></label>
                    <label><?php esc_html_e('Description (optional)', 'designvault'); ?><textarea name="repository_description" maxlength="5000" rows="3"></textarea></label>
                    <div class="dv-dialog-actions"><button type="button" class="button" data-dv-close-dialog><?php esc_html_e('Cancel', 'designvault'); ?></button><button type="submit" class="button button-primary"><?php esc_html_e('Create repository', 'designvault'); ?></button></div>
                </form>
            </dialog>
        </div>
        <?php
    }

    private static function handle_action() {
        $action = isset($_POST['dv_action']) ? sanitize_key(wp_unslash($_POST['dv_action'])) : '';
        $id = isset($_POST['repository_id']) ? sanitize_text_field(wp_unslash($_POST['repository_id'])) : '';
        $repository = $id ? self::service()->get($id) : false;

        if ($action === 'create_repository') {
            $name = isset($_POST['repository_name']) ? sanitize_text_field(wp_unslash($_POST['repository_name'])) : '';
            $description = isset($_POST['repository_description']) ? sanitize_textarea_field(wp_unslash($_POST['repository_description'])) : '';
            if ($name === '' || strlen($name) > 190 || strlen($description) > 5000) { return array('error' => __('Enter a name up to 190 characters and a description up to 5000 characters.', 'designvault')); }
            $created = self::service()->create($name, $description, get_current_user_id());
            return $created ? array('redirect' => 'created') : array('error' => __('Repository could not be created.', 'designvault'));
        }

        if (!$repository) { return array('error' => __('Repository not found.', 'designvault')); }
        if ($action === 'update_repository') {
            $name = isset($_POST['repository_name']) ? sanitize_text_field(wp_unslash($_POST['repository_name'])) : '';
            $description = isset($_POST['repository_description']) ? sanitize_textarea_field(wp_unslash($_POST['repository_description'])) : '';
            if ($name === '' || strlen($name) > 190 || strlen($description) > 5000) { return array('error' => __('Enter a name up to 190 characters and a description up to 5000 characters.', 'designvault')); }
            return self::service()->update($id, $name, $description) ? array('redirect' => 'updated') : array('error' => __('Repository could not be updated.', 'designvault'));
        }
        if ($action === 'archive_repository') {
            return empty($repository['archived_at']) && self::service()->archive($id) ? array('redirect' => 'archived') : array('error' => __('Repository could not be archived.', 'designvault'));
        }
        if ($action === 'restore_repository') {
            return !empty($repository['archived_at']) && self::service()->restore($id) ? array('redirect' => 'restored') : array('error' => __('Repository could not be restored.', 'designvault'));
        }
        if ($action === 'delete_repository') {
            if (empty($repository['archived_at'])) { return array('error' => __('Archive the repository before deleting it permanently.', 'designvault')); }
            if (!isset($_POST['confirm_delete']) || wp_unslash($_POST['confirm_delete']) !== 'yes') { return array('error' => __('Confirm permanent deletion to continue.', 'designvault')); }
            return self::service()->delete($id) ? array('redirect' => 'deleted') : array('error' => __('Repository could not be deleted.', 'designvault'));
        }
        if ($action === 'create_token') {
            if (!empty($repository['archived_at'])) { return array('error' => __('Restore the repository before creating a token.', 'designvault')); }
            $permission = isset($_POST['token_permission']) ? sanitize_key(wp_unslash($_POST['token_permission'])) : '';
            if (!in_array($permission, array('read', 'write'), true)) { return array('error' => __('Choose a valid token permission.', 'designvault')); }
            $label = $permission === 'read' ? __('Read-only', 'designvault') : __('Read-write', 'designvault');
            $created = self::service()->token($id, sprintf(__('Admin %s token', 'designvault'), $label), $permission);
            return $created ? array('token' => array('value' => $created['token'])) : array('error' => __('Token could not be created.', 'designvault'));
        }
        if ($action === 'copy_token') {
            $token_id = isset($_POST['token_id']) ? absint($_POST['token_id']) : 0;
            $secret = $token_id ? self::service()->token_secret($id, $token_id) : false;
            if ($secret !== false) { return array('token' => array('value' => $secret)); }
            return array('error' => __('This older token cannot be recovered. Use “Replace and copy” to issue a new token, then update its clients.', 'designvault'));
        }
        if ($action === 'rotate_token') {
            if (!empty($repository['archived_at'])) { return array('error' => __('Restore the repository before replacing a token.', 'designvault')); }
            $token_id = isset($_POST['token_id']) ? absint($_POST['token_id']) : 0;
            $old_token = false;
            foreach (self::service()->tokens($id) as $candidate) { if ((int) $candidate['id'] === $token_id) { $old_token = $candidate; break; } }
            if (!$old_token) { return array('error' => __('Active token not found.', 'designvault')); }
            $created = self::service()->token($id, $old_token['name'], $old_token['permission']);
            if (!$created) { return array('error' => __('Replacement token could not be created.', 'designvault')); }
            if (!self::service()->revoke_token($id, $token_id)) {
                self::service()->revoke_token($id, $created['id']);
                return array('error' => __('The old token could not be revoked; no replacement was kept.', 'designvault'));
            }
            return array('token' => array('value' => $created['token']));
        }
        if ($action === 'revoke_token') {
            $token_id = isset($_POST['token_id']) ? absint($_POST['token_id']) : 0;
            return $token_id && self::service()->revoke_token($id, $token_id) ? array('redirect' => 'token_revoked') : array('error' => __('Token could not be revoked.', 'designvault'));
        }
        return array('error' => __('Unknown action.', 'designvault'));
    }

    private static function render_repository($repository) {
        $tokens = self::service()->tokens($repository['id']);
        ?>
        <article class="dv-repository-card">
            <header class="dv-card-heading"><div><h3><?php echo esc_html($repository['name']); ?></h3><p><?php echo esc_html($repository['description'] !== '' ? $repository['description'] : __('No description.', 'designvault')); ?></p></div><span class="dv-state"><?php esc_html_e('Active', 'designvault'); ?></span></header>
            <div class="dv-repository-id"><span><?php esc_html_e('Repository ID', 'designvault'); ?></span><code><?php echo esc_html($repository['id']); ?></code></div>
            <details class="dv-edit-details"><summary><?php esc_html_e('Edit repository', 'designvault'); ?></summary>
                <form method="post" action="<?php echo esc_url(admin_url('admin.php?page=designvault')); ?>" class="dv-inline-form">
                    <?php wp_nonce_field('designvault_admin_action', 'designvault_nonce'); ?><input type="hidden" name="dv_action" value="update_repository" /><input type="hidden" name="repository_id" value="<?php echo esc_attr($repository['id']); ?>" />
                    <label><?php esc_html_e('Name', 'designvault'); ?><input name="repository_name" maxlength="190" required value="<?php echo esc_attr($repository['name']); ?>" /></label>
                    <label><?php esc_html_e('Description', 'designvault'); ?><textarea name="repository_description" maxlength="5000" rows="2"><?php echo esc_textarea($repository['description']); ?></textarea></label>
                    <button class="button" type="submit"><?php esc_html_e('Save changes', 'designvault'); ?></button>
                </form>
            </details>
            <section class="dv-token-section"><div class="dv-token-heading"><h4><?php esc_html_e('Access tokens', 'designvault'); ?></h4><p><?php esc_html_e('Secrets are shown once when generated. Only token metadata is stored.', 'designvault'); ?></p></div>
                <?php foreach (array('read' => __('Read-only', 'designvault'), 'write' => __('Read-write', 'designvault')) as $permission => $label) : ?>
                    <div class="dv-token-group"><div class="dv-token-group-heading"><strong><?php echo esc_html($label); ?></strong><form method="post" action="<?php echo esc_url(admin_url('admin.php?page=designvault')); ?>" class="dv-token-create-form">
                        <?php wp_nonce_field('designvault_admin_action', 'designvault_nonce'); ?><input type="hidden" name="dv_action" value="create_token" /><input type="hidden" name="repository_id" value="<?php echo esc_attr($repository['id']); ?>" /><input type="hidden" name="token_permission" value="<?php echo esc_attr($permission); ?>" />
                        <button class="button button-small" type="submit"><?php echo esc_html(sprintf(__('Generate %s token', 'designvault'), strtolower($label))); ?></button>
                    </form></div>
                    <?php $matching_tokens = array_filter($tokens, function ($token) use ($permission) { return $token['permission'] === $permission; }); ?>
                    <?php if (!$matching_tokens) : ?><p class="dv-no-token"><?php esc_html_e('No active token.', 'designvault'); ?></p><?php endif; ?>
                    <?php foreach ($matching_tokens as $token) : ?>
                        <div class="dv-token-row"><div><code>dv_••••••••••••</code><span><?php echo esc_html($token['name']); ?> · <?php echo esc_html($token['created_at']); ?></span></div><div class="dv-token-row-actions">
                            <form method="post" action="<?php echo esc_url(admin_url('admin.php?page=designvault')); ?>" <?php if (empty($token['has_secret'])) : ?>data-dv-confirm="<?php echo esc_attr__('Replacing this older token revokes it immediately. Any client using it must be updated.', 'designvault'); ?>"<?php endif; ?>>
                                <?php wp_nonce_field('designvault_admin_action', 'designvault_nonce'); ?><input type="hidden" name="dv_action" value="<?php echo !empty($token['has_secret']) ? 'copy_token' : 'rotate_token'; ?>" /><input type="hidden" name="repository_id" value="<?php echo esc_attr($repository['id']); ?>" /><input type="hidden" name="token_id" value="<?php echo esc_attr($token['id']); ?>" /><button class="button button-small" type="submit"><?php echo !empty($token['has_secret']) ? esc_html__('Copy token', 'designvault') : esc_html__('Replace and copy', 'designvault'); ?></button>
                            </form>
                            <form method="post" action="<?php echo esc_url(admin_url('admin.php?page=designvault')); ?>" data-dv-confirm="<?php echo esc_attr__('Revoke this token? Any client using it will lose access.', 'designvault'); ?>">
                                <?php wp_nonce_field('designvault_admin_action', 'designvault_nonce'); ?><input type="hidden" name="dv_action" value="revoke_token" /><input type="hidden" name="repository_id" value="<?php echo esc_attr($repository['id']); ?>" /><input type="hidden" name="token_id" value="<?php echo esc_attr($token['id']); ?>" /><button class="button-link-delete" type="submit"><?php esc_html_e('Revoke', 'designvault'); ?></button>
                            </form></div></div>
                    <?php endforeach; ?>
                    </div>
                <?php endforeach; ?>
            </section>
            <footer class="dv-card-actions"><form method="post" action="<?php echo esc_url(admin_url('admin.php?page=designvault')); ?>" data-dv-confirm="<?php echo esc_attr__('Archive this repository? Data will be kept; its tokens will be disabled until restored.', 'designvault'); ?>">
                <?php wp_nonce_field('designvault_admin_action', 'designvault_nonce'); ?><input type="hidden" name="dv_action" value="archive_repository" /><input type="hidden" name="repository_id" value="<?php echo esc_attr($repository['id']); ?>" /><button class="button" type="submit"><?php esc_html_e('Archive', 'designvault'); ?></button>
            </form></footer>
        </article>
        <?php
    }

    private static function render_archived_repository($repository) {
        ?>
        <article class="dv-repository-card dv-archived-card">
            <header class="dv-card-heading"><div><h3><?php echo esc_html($repository['name']); ?></h3><p><?php echo esc_html($repository['description'] !== '' ? $repository['description'] : __('No description.', 'designvault')); ?></p></div><span class="dv-state dv-state-archived"><?php esc_html_e('Archived', 'designvault'); ?></span></header>
            <div class="dv-repository-id"><span><?php esc_html_e('Repository ID', 'designvault'); ?></span><code><?php echo esc_html($repository['id']); ?></code></div>
            <p class="dv-archive-note"><?php esc_html_e('Tokens are disabled while this repository is archived. Restore it to use them again.', 'designvault'); ?></p>
            <footer class="dv-card-actions">
                <form method="post" action="<?php echo esc_url(admin_url('admin.php?page=designvault')); ?>">
                    <?php wp_nonce_field('designvault_admin_action', 'designvault_nonce'); ?><input type="hidden" name="dv_action" value="restore_repository" /><input type="hidden" name="repository_id" value="<?php echo esc_attr($repository['id']); ?>" /><button class="button" type="submit"><?php esc_html_e('Restore', 'designvault'); ?></button>
                </form>
                <form method="post" action="<?php echo esc_url(admin_url('admin.php?page=designvault')); ?>" data-dv-confirm="<?php echo esc_attr__('Delete this repository, its versions, tokens, and DesignVault media permanently? This cannot be undone.', 'designvault'); ?>">
                    <?php wp_nonce_field('designvault_admin_action', 'designvault_nonce'); ?><input type="hidden" name="dv_action" value="delete_repository" /><input type="hidden" name="repository_id" value="<?php echo esc_attr($repository['id']); ?>" /><label class="dv-delete-check"><input type="checkbox" name="confirm_delete" value="yes" required /> <?php esc_html_e('Confirm permanent deletion', 'designvault'); ?></label><button class="button button-link-delete" type="submit"><?php esc_html_e('Delete permanently', 'designvault'); ?></button>
                </form>
            </footer>
        </article>
        <?php
    }

    private static function notice_text($code) {
        $notices = array(
            'created' => __('Repository created.', 'designvault'), 'updated' => __('Repository updated.', 'designvault'),
            'archived' => __('Repository archived. Its tokens are disabled until restore.', 'designvault'), 'restored' => __('Repository restored. Its tokens are active again.', 'designvault'),
            'deleted' => __('Repository and associated data deleted.', 'designvault'), 'token_revoked' => __('Token revoked.', 'designvault'),
        );
        return isset($notices[$code]) ? $notices[$code] : '';
    }

    private static function styles() {
        return '.dv-admin{max-width:1180px}.dv-page-heading,.dv-section-heading,.dv-card-heading,.dv-token-group-heading,.dv-card-actions,.dv-copy-row{display:flex;align-items:center;justify-content:space-between;gap:16px}.dv-page-heading{margin:24px 0}.dv-page-heading h1{margin:0 0 5px}.dv-page-heading p,.dv-token-heading p{margin:0;color:#646970}.dv-section{margin-top:28px}.dv-section-heading{margin-bottom:12px}.dv-section-heading h2{margin:0}.dv-section-heading>span,.dv-archive-count{color:#646970;font-variant-numeric:tabular-nums}.dv-repository-card{border:1px solid #c3c4c7;border-radius:8px;background:#fff;padding:20px 22px;margin:12px 0;box-shadow:0 1px 2px #00000008}.dv-card-heading{align-items:flex-start}.dv-card-heading h3{margin:0 0 6px;font-size:16px}.dv-card-heading p{margin:0;color:#646970;overflow-wrap:anywhere}.dv-state{border-radius:999px;padding:4px 9px;background:#edf6ef;color:#176b35;font-size:12px;white-space:nowrap}.dv-state-archived{background:#f0f0f1;color:#50575e}.dv-repository-id{display:flex;align-items:center;gap:12px;margin:16px 0;color:#646970;font-size:12px}.dv-repository-id code,.dv-token-row code{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;color:#1d2327}.dv-edit-details{border-top:1px solid #f0f0f1;border-bottom:1px solid #f0f0f1;padding:12px 0;margin:12px 0}.dv-edit-details summary{cursor:pointer;font-weight:600}.dv-inline-form{display:grid;grid-template-columns:1fr 2fr auto;align-items:end;gap:12px;margin-top:14px}.dv-inline-form label,.dv-dialog label{display:grid;gap:5px;font-weight:600}.dv-inline-form input,.dv-inline-form textarea,.dv-dialog input,.dv-dialog textarea{width:100%}.dv-token-section{padding:4px 0 12px}.dv-token-heading h4{margin:10px 0 4px}.dv-token-heading p{font-size:12px}.dv-token-group{border:1px solid #e2e4e7;border-radius:6px;padding:12px 14px;margin:10px 0}.dv-token-group-heading{margin-bottom:8px}.dv-token-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:9px 0;border-top:1px solid #f0f0f1}.dv-token-row>div:first-child{display:grid;gap:4px;min-width:0}.dv-token-row-actions{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.dv-token-row-actions form{display:inline-flex;align-items:center;margin:0}.dv-token-row span,.dv-no-token{font-size:12px;color:#646970;overflow-wrap:anywhere}.dv-no-token{margin:8px 0 2px}.dv-archive-note{margin:0 0 14px;color:#646970;font-size:12px}.dv-card-actions{justify-content:flex-start;border-top:1px solid #f0f0f1;padding-top:14px;flex-wrap:wrap}.dv-card-actions form{display:flex;align-items:center;gap:10px}.dv-delete-check{font-size:12px;color:#50575e}.dv-archive-section{margin-top:32px;border-top:1px solid #c3c4c7;padding-top:18px}.dv-archive-section summary{display:flex;gap:10px;align-items:center;cursor:pointer;font-size:16px;font-weight:600}.dv-archive-section[hidden]{display:none}.dv-empty{border:1px dashed #c3c4c7;border-radius:8px;padding:28px;text-align:center;color:#646970;background:#fff}.dv-dialog{width:min(520px,calc(100% - 32px));border:1px solid #c3c4c7;border-radius:10px;padding:24px;box-shadow:0 20px 60px #0003}.dv-dialog::backdrop{background:#1d232780}.dv-dialog form{display:grid;gap:16px}.dv-dialog-heading{display:flex;justify-content:space-between;align-items:flex-start}.dv-dialog-heading h2{margin:4px 0 0}.dv-dialog-heading .button-link{font-size:24px;line-height:1}.dv-kicker{font:11px ui-monospace,SFMono-Regular,Consolas,monospace;color:#646970;text-transform:uppercase}.dv-dialog-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:4px}.dv-token-result{border:1px solid #8cce9b;border-left:4px solid #00a32a;border-radius:7px;background:#f6fbf7;padding:18px 20px;margin:18px 0 26px}.dv-token-result h2{margin:0 0 5px}.dv-token-result p{margin:0 0 12px}.dv-token-result textarea{flex:1;min-width:0;resize:vertical;font:13px ui-monospace,SFMono-Regular,Consolas,monospace}.dv-copy-status{font-size:12px;color:#646970}.dv-archived-card{background:#fbfbfc}.dv-archived-card .dv-card-heading h3{font-size:14px}@media(max-width:782px){.dv-inline-form{grid-template-columns:1fr}.dv-page-heading,.dv-card-heading{align-items:flex-start}.dv-card-actions{align-items:flex-start}.dv-card-actions form{flex-wrap:wrap}.dv-token-row{align-items:flex-start;flex-direction:column}.dv-copy-row{align-items:stretch;flex-direction:column}}';
    }

    private static function script() {
        $messages = array(
            'archive' => __('Archive this repository? Data will be kept; its tokens will be disabled until restored.', 'designvault'),
            'delete' => __('Delete this repository and its data permanently? This cannot be undone.', 'designvault'),
            'revoke' => __('Revoke this token? Any client using it will lose access.', 'designvault'),
            'copied' => __('Token copied to clipboard.', 'designvault'),
            'copyFailed' => __('Automatic copy failed. Use the Copy token button.', 'designvault'),
        );
        return '(()=>{const m=' . wp_json_encode($messages) . ';document.querySelectorAll("form[data-dv-confirm]").forEach(f=>f.addEventListener("submit",e=>{if(!window.confirm(f.dataset.dvConfirm)){e.preventDefault()}}));const d=document.querySelector("[data-dv-dialog]");document.querySelector("[data-dv-open-dialog]")?.addEventListener("click",()=>d?.showModal());document.querySelectorAll("[data-dv-close-dialog]").forEach(b=>b.addEventListener("click",()=>d?.close()));const field=document.getElementById("dv-new-token");const status=document.querySelector("[data-dv-copy-status]");if(!field)return;const fallback=()=>{field.focus();field.select();return document.execCommand("copy")};const copy=async()=>{try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(field.value)}else if(!fallback())throw new Error();if(status)status.textContent=m.copied}catch(e){if(status)status.textContent=fallback()?m.copied:m.copyFailed}};document.querySelector("[data-dv-copy]")?.addEventListener("click",copy);copy()})();';
    }
}
