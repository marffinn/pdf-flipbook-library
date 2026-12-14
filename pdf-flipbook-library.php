<?php
/**
 * Plugin Name: PDF Flipbook Library
 * Description: A beautiful PDF library with per-document shortcodes, download buttons, and an interactive page-flip reader.
 * Version: 1.3.1
 * Author: Tomasz "Uttanka" Drozdowski
 * License: GPL-2.0-or-later
 * Text Domain: pdf-flipbook-library
 */
if (!defined('ABSPATH')) exit;

final class PFL_PDF_Flipbook_Library {
    const VERSION = '1.3.1';
    private $front_reader_assets_enqueued = false;
    public function __construct() {
        add_action('admin_menu', [$this, 'admin_menu']);
        add_action('admin_init', [$this, 'register_settings']);
        add_action('add_meta_boxes_attachment', [$this, 'add_attachment_metabox']);
        add_action('edit_attachment', [$this, 'save_attachment_meta']);
        add_action('admin_enqueue_scripts', [$this, 'attachment_assets']);
        add_action('admin_enqueue_scripts', [$this, 'admin_assets']);
        add_action('wp_enqueue_scripts', [$this, 'front_assets']);
        add_shortcode('pdf_flipbook', [$this, 'shortcode']);
        add_shortcode('pdf_flipbook_library', [$this, 'library_shortcode']);
        add_filter('media_row_actions', [$this, 'media_row_action'], 10, 2);
        add_filter('script_loader_tag', [$this, 'front_module_script_tag'], 10, 3);
    }


    private function defaults() {
        return ['red'=>'#e32636','red_hover'=>'#c91f2d','text'=>'#1a1d23','muted'=>'#5c6570','border'=>'#e5e8ec','bg'=>'#f7f9fb','card'=>'#ffffff','soft'=>'#f0f3f6','animation'=>'smooth','duration'=>650,'shadow'=>'medium','reader_theme'=>'dark','cover_style'=>'book','show_description'=>1,'show_meta'=>1,'download_button'=>1,'language'=>'pl','viewport_size'=>94];
    }
    private function settings() { return wp_parse_args(get_option('pfl_settings', []), $this->defaults()); }
    public function register_settings() {
        register_setting('pfl_settings_group', 'pfl_settings', ['type'=>'array','sanitize_callback'=>[$this,'sanitize_settings'],'default'=>$this->defaults()]);
    }
    public function sanitize_settings($input) {
        $input = is_array($input) ? $input : [];
        $d=$this->defaults(); $o=[];
        foreach (['red','red_hover','text','muted','border','bg','card','soft'] as $k) { $v=isset($input[$k])?sanitize_hex_color($input[$k]):false; $o[$k]=$v?:$d[$k]; }
        $o['animation']=in_array(($input['animation']??''),['snappy','smooth','dramatic'],true)?$input['animation']:$d['animation'];
        $o['duration']=min(1600,max(200,absint($input['duration']??$d['duration'])));
        $o['viewport_size']=min(100,max(50,absint($input['viewport_size']??$d['viewport_size'])));
        $o['shadow']=in_array(($input['shadow']??''),['none','soft','medium','bold'],true)?$input['shadow']:$d['shadow'];
        $o['reader_theme']=in_array(($input['reader_theme']??''),['dark','light','brand'],true)?$input['reader_theme']:$d['reader_theme'];
        $o['cover_style']=in_array(($input['cover_style']??''),['book','flat','minimal'],true)?$input['cover_style']:$d['cover_style'];
        $languages=['pl','en','de','fr','es','it','nl','cs','sk','uk','pt','ro'];
        $o['language']=in_array(($input['language']??''),$languages,true)?$input['language']:$d['language'];
        foreach (['show_description','show_meta','download_button'] as $k) $o[$k]=empty($input[$k])?0:1;
        return $o;
    }
    public function add_attachment_metabox() {
        add_meta_box('pfl_pdf_cover', __('Flipbook thumbnail','pdf-flipbook-library'), [$this,'render_attachment_metabox'], 'attachment','side','default');
    }
    public function render_attachment_metabox($post) {
        if (get_post_mime_type($post->ID)!=='application/pdf') { echo '<p>'.esc_html__('Available for PDF attachments.','pdf-flipbook-library').'</p>'; return; }
        wp_nonce_field('pfl_cover_'.$post->ID,'pfl_cover_nonce');
        $cover=absint(get_post_meta($post->ID,'_pfl_cover_id',true)); $src=$cover?wp_get_attachment_image_url($cover,'medium'):'';
        echo '<div class="pfl-cover-meta-preview" style="margin-bottom:10px">';
        if ($src) echo '<img src="'.esc_url($src).'" style="display:block;width:100%;height:auto;border-radius:8px" alt="">';
        else echo '<div style="padding:30px 10px;background:#f0f3f6;text-align:center;border-radius:8px;color:#5c6570">'.esc_html__('No custom thumbnail selected','pdf-flipbook-library').'</div>';
        echo '</div><input type="hidden" id="pfl_cover_id" name="pfl_cover_id" value="'.esc_attr($cover).'"><p><button type="button" class="button" id="pfl-select-cover">'.esc_html__('Choose thumbnail','pdf-flipbook-library').'</button> <button type="button" class="button" id="pfl-remove-cover">'.esc_html__('Remove','pdf-flipbook-library').'</button></p><p class="description">'.esc_html__('Choose an image from your Media Library. This image is used as the book cover.','pdf-flipbook-library').'</p>';
    }
    public function save_attachment_meta($post_id) {
        if (!isset($_POST['pfl_cover_nonce']) || !wp_verify_nonce(sanitize_text_field(wp_unslash($_POST['pfl_cover_nonce'])),'pfl_cover_'.$post_id)) return;
        if (!current_user_can('edit_post',$post_id) || get_post_mime_type($post_id)!=='application/pdf') return;
        $cover=isset($_POST['pfl_cover_id'])?absint($_POST['pfl_cover_id']):0;
        if ($cover && strpos((string)get_post_mime_type($cover),'image/')!==0) $cover=0;
        if ($cover) update_post_meta($post_id,'_pfl_cover_id',$cover); else delete_post_meta($post_id,'_pfl_cover_id');
    }
    public function attachment_assets($hook) {
        if (!in_array($hook,['post.php','post-new.php'],true)) return;
        $screen=get_current_screen(); if (!$screen || $screen->id!=='attachment') return;
        wp_enqueue_media();
        wp_add_inline_script('jquery', "jQuery(function($){var frame;$('#pfl-select-cover').on('click',function(e){e.preventDefault();if(frame){frame.open();return;}frame=wp.media({title:'Choose book thumbnail',button:{text:'Use this image'},library:{type:'image'},multiple:false});frame.on('select',function(){var a=frame.state().get('selection').first().toJSON();$('#pfl_cover_id').val(a.id);var img=$('<img>',{src:a.url,alt:''}).css({display:'block',width:'100%',height:'auto',borderRadius:'8px'});$('.pfl-cover-meta-preview').empty().append(img);});frame.open();});$('#pfl-remove-cover').on('click',function(e){e.preventDefault();$('#pfl_cover_id').val('0');var empty=$('<div>').text('No custom thumbnail selected').css({padding:'30px 10px',background:'#f0f3f6',textAlign:'center',borderRadius:'8px',color:'#5c6570'});$('.pfl-cover-meta-preview').empty().append(empty);});});");
    }
    public function render_settings() {
        if (!current_user_can('manage_options')) return;
        $s=$this->settings(); ?>
        <div class="wrap pfl-wrap">
          <div class="pfl-hero"><div class="pfl-hero-mark"><span class="dashicons dashicons-admin-customizer"></span></div><div><p class="pfl-eyebrow">MAKE IT YOURS</p><h1>Display settings</h1><p>Match your brand, tune the reading experience, and shape every book card.</p></div></div>
          <form method="post" action="options.php" class="pfl-settings-form"><?php settings_fields('pfl_settings_group'); ?>
            <section class="pfl-settings-panel"><div class="pfl-settings-heading"><span class="dashicons dashicons-art"></span><div><h2>Your website palette</h2><p>Defaulted to the color system you provided.</p></div></div><div class="pfl-color-grid">
            <?php foreach (['red'=>'Accent red','red_hover'=>'Accent hover','text'=>'Main text','muted'=>'Muted text','border'=>'Borders','bg'=>'Page background','card'=>'Card background','soft'=>'Soft background'] as $k=>$label): ?>
              <label class="pfl-color-field"><span><?php echo esc_html($label); ?></span><span class="pfl-color-control"><input type="color" name="pfl_settings[<?php echo esc_attr($k); ?>]" value="<?php echo esc_attr($s[$k]); ?>"><code><?php echo esc_html($s[$k]); ?></code></span></label>
            <?php endforeach; ?></div></section>
            <section class="pfl-settings-panel"><div class="pfl-settings-heading"><span class="dashicons dashicons-controls-play"></span><div><h2>Page-flip animation</h2><p>Choose the mood and speed of page turns.</p></div></div><div class="pfl-setting-grid">
              <label class="pfl-setting-field"><span>Flip style</span><select name="pfl_settings[animation]"><option value="snappy" <?php selected($s['animation'],'snappy'); ?>>Snappy</option><option value="smooth" <?php selected($s['animation'],'smooth'); ?>>Smooth and natural</option><option value="dramatic" <?php selected($s['animation'],'dramatic'); ?>>Dramatic / slow</option></select><small>Controls turn duration and shadow intensity.</small></label>
              <label class="pfl-setting-field"><span>Animation duration</span><div class="pfl-range-row"><input type="range" min="200" max="1600" step="50" name="pfl_settings[duration]" value="<?php echo esc_attr($s['duration']); ?>" id="pfl-duration"><output for="pfl-duration"><?php echo esc_html($s['duration']); ?> ms</output></div><small>From quick turns to cinematic page flips.</small></label>
              <label class="pfl-setting-field"><span>Reader appearance</span><select name="pfl_settings[reader_theme]"><option value="dark" <?php selected($s['reader_theme'],'dark'); ?>>Dark immersive</option><option value="light" <?php selected($s['reader_theme'],'light'); ?>>Light minimal</option><option value="brand" <?php selected($s['reader_theme'],'brand'); ?>>Brand red</option></select><small>Changes reader frame and controls.</small></label>
              <label class="pfl-setting-field"><span>Card shadow</span><select name="pfl_settings[shadow]"><option value="none" <?php selected($s['shadow'],'none'); ?>>None</option><option value="soft" <?php selected($s['shadow'],'soft'); ?>>Soft</option><option value="medium" <?php selected($s['shadow'],'medium'); ?>>Medium</option><option value="bold" <?php selected($s['shadow'],'bold'); ?>>Bold</option></select><small>Choose the depth of book cards.</small></label>
              <label class="pfl-setting-field"><span>Book cover style</span><select name="pfl_settings[cover_style]"><option value="book" <?php selected($s['cover_style'],'book'); ?>>Book-like cover</option><option value="flat" <?php selected($s['cover_style'],'flat'); ?>>Flat image</option><option value="minimal" <?php selected($s['cover_style'],'minimal'); ?>>Minimal</option></select><small>Presentation of the thumbnail.</small></label>
            </div></section>
            <section class="pfl-settings-panel"><div class="pfl-settings-heading"><span class="dashicons dashicons-editor-expand"></span><div><h2>Reader size</h2><p>Set how much of the browser viewport the opened reader occupies.</p></div></div><div class="pfl-setting-grid"><label class="pfl-setting-field"><span>Viewport size</span><div class="pfl-range-row"><input type="range" min="50" max="100" step="1" name="pfl_settings[viewport_size]" value="<?php echo esc_attr($s['viewport_size']); ?>" id="pfl-viewport-size"><output for="pfl-viewport-size"><?php echo esc_html($s['viewport_size']); ?>%</output></div><small>Controls both the reader width and height. On small screens the reader remains responsive.</small></label></div></section>
            <section class="pfl-settings-panel"><div class="pfl-settings-heading"><span class="dashicons dashicons-translation"></span><div><h2>Frontend language</h2><p>Choose the language used for flipbook cards and reader controls.</p></div></div><div class="pfl-setting-grid"><label class="pfl-setting-field"><span>Display language</span><select name="pfl_settings[language]">
              <?php foreach (['pl'=>'Polski','en'=>'English','de'=>'Deutsch','fr'=>'Français','es'=>'Español','it'=>'Italiano','nl'=>'Nederlands','cs'=>'Čeština','sk'=>'Slovenčina','uk'=>'Українська','pt'=>'Português','ro'=>'Română'] as $code=>$label): ?><option value="<?php echo esc_attr($code); ?>" <?php selected($s['language'],$code); ?>><?php echo esc_html($label); ?></option><?php endforeach; ?>
            </select><small>Applies to interface labels only. PDF titles and descriptions remain as entered.</small></label></div></section>
            <section class="pfl-settings-panel"><div class="pfl-settings-heading"><span class="dashicons dashicons-visibility"></span><div><h2>Card content</h2><p>Choose which details visitors see.</p></div></div><div class="pfl-toggle-list">
            <?php foreach (['show_description'=>'Show book description','show_meta'=>'Show PDF and reader details','download_button'=>'Show download button'] as $k=>$label): ?><label class="pfl-toggle"><span><strong><?php echo esc_html($label); ?></strong><small><?php echo esc_html($k==='show_description'?'Display the optional description set in each shortcode.':($k==='show_meta'?'Show small metadata below the book summary.':'Allow visitors to download the original PDF.')); ?></small></span><input type="checkbox" name="pfl_settings[<?php echo esc_attr($k); ?>]" value="1" <?php checked($s[$k],1); ?>><i></i></label><?php endforeach; ?>
            </div></section><div class="pfl-settings-save"><p>Settings apply to every PDF flipbook on your site.</p><?php submit_button('Save display settings','primary','submit',false); ?></div>
          </form>
        </div><?php
    }

    public function admin_menu() {
        add_menu_page(
            __('PDF Flipbook Library', 'pdf-flipbook-library'),
            __('PDF Flipbooks', 'pdf-flipbook-library'),
            'upload_files',
            'pdf-flipbook-library',
            [$this, 'render_admin'],
            'dashicons-book-alt',
            26
        );
        add_submenu_page('pdf-flipbook-library', __('Display settings', 'pdf-flipbook-library'), __('Display settings', 'pdf-flipbook-library'), 'manage_options', 'pdf-flipbook-settings', [$this, 'render_settings']);
    }

    public function admin_assets($hook) {
        // WordPress hook suffixes can vary with the registered parent/menu slug.
        // Match the actual admin screen as well so styles cannot silently disappear.
        $screen = function_exists('get_current_screen') ? get_current_screen() : null;
        $is_plugin_screen = (strpos((string) $hook, 'pdf-flipbook') !== false)
            || ($screen && strpos((string) $screen->id, 'pdf-flipbook') !== false);
        if (!$is_plugin_screen) return;
        wp_enqueue_media();
        wp_enqueue_style('pfl-admin', plugin_dir_url(__FILE__) . 'assets/admin.css', [], self::VERSION);
        wp_enqueue_script('pfl-admin', plugin_dir_url(__FILE__) . 'assets/admin.js', ['jquery'], self::VERSION, true);
        wp_localize_script('pfl-admin', 'PFLAdmin', [
            'selectTitle' => __('Select PDF files', 'pdf-flipbook-library'),
            'selectButton' => __('Use selected PDFs', 'pdf-flipbook-library'),
            'nonce' => wp_create_nonce('pfl_admin'),
        ]);
    }

    private function enqueue_reader_assets() {
        if ($this->front_reader_assets_enqueued) return;

        // The reader is an ES module: PDF.js and the maintained page-flip engine
        // are imported as pinned, versioned ESM packages by assets/front.mjs.
        wp_enqueue_script(
            'pfl-front',
            plugin_dir_url(__FILE__) . 'assets/front.mjs',
            [],
            self::VERSION,
            true
        );
        $this->front_reader_assets_enqueued = true;
    }

    /** Mark only the reader entry point as an ES module (WP 6.0 compatibility). */
    public function front_module_script_tag($tag, $handle, $src) {
        if ($handle !== 'pfl-front') return $tag;

        return sprintf(
            '<script type="module" src="%s" id="pfl-front-js"></script>' . "\n",
            esc_url($src)
        );
    }

    public function front_assets() {
        // Keep the small card stylesheet available for shortcode output from content,
        // builders and widgets. The heavier reader scripts are only loaded when needed.
        wp_enqueue_style('pfl-front', plugin_dir_url(__FILE__) . 'assets/front.css', [], self::VERSION);
        global $post;
        if (!$post instanceof WP_Post) return;
        $has_flipbook = has_shortcode($post->post_content, 'pdf_flipbook')
            || has_shortcode($post->post_content, 'pdf_flipbook_library');
        if ($has_flipbook) $this->enqueue_reader_assets();
    }

    public function media_row_action($actions, $post) {
        if ($post instanceof WP_Post && $post->post_type === 'attachment' && get_post_mime_type($post->ID) === 'application/pdf' && current_user_can('upload_files')) {
            $actions['pfl_shortcode'] = '<a href="' . esc_url(admin_url('admin.php?page=pdf-flipbook-library&pdf=' . absint($post->ID))) . '">' . esc_html__('Get flipbook shortcode', 'pdf-flipbook-library') . '</a>';
        }
        return $actions;
    }

    private function get_pdfs() {
        return get_posts([
            'post_type' => 'attachment',
            'post_status' => 'inherit',
            'post_mime_type' => 'application/pdf',
            'posts_per_page' => -1,
            'orderby' => 'date',
            'order' => 'DESC',
        ]);
    }

    public function render_admin() {
        if (!current_user_can('upload_files')) return;
        $pdfs = $this->get_pdfs();
        $selected = isset($_GET['pdf']) ? absint($_GET['pdf']) : 0;
        ?>
        <div class="wrap pfl-wrap">
            <div class="pfl-hero">
                <div class="pfl-hero-mark"><span class="dashicons dashicons-book-alt"></span></div>
                <div>
                    <p class="pfl-eyebrow"><?php esc_html_e('YOUR DIGITAL SHELF', 'pdf-flipbook-library'); ?></p>
                    <h1><?php esc_html_e('PDF Flipbook Library', 'pdf-flipbook-library'); ?></h1>
                    <p><?php esc_html_e('Turn your PDFs into an elegant reading experience. Upload, copy a shortcode, and publish.', 'pdf-flipbook-library'); ?></p>
                </div>
                <button type="button" class="button pfl-upload-btn" id="pfl-upload"><?php esc_html_e('+ Add PDF books', 'pdf-flipbook-library'); ?></button>
            </div>

            <div class="pfl-stats">
                <div class="pfl-stat"><span class="pfl-stat-icon">▤</span><div><strong><?php echo esc_html(count($pdfs)); ?></strong><span><?php esc_html_e('PDF books', 'pdf-flipbook-library'); ?></span></div></div>
                <div class="pfl-stat"><span class="pfl-stat-icon">⌘</span><div><strong><?php esc_html_e('One per book', 'pdf-flipbook-library'); ?></strong><span><?php esc_html_e('Unique shortcode', 'pdf-flipbook-library'); ?></span></div></div>
                <div class="pfl-stat"><span class="pfl-stat-icon">↗</span><div><strong><?php esc_html_e('Ready to share', 'pdf-flipbook-library'); ?></strong><span><?php esc_html_e('View + download buttons', 'pdf-flipbook-library'); ?></span></div></div>
            </div>

            <div class="pfl-toolbar">
                <div><h2><?php esc_html_e('Your collection', 'pdf-flipbook-library'); ?></h2><p><?php esc_html_e('Every PDF in your Media Library appears here.', 'pdf-flipbook-library'); ?></p></div>
                <label class="pfl-search"><span class="dashicons dashicons-search"></span><input id="pfl-search" type="search" placeholder="<?php esc_attr_e('Search books…', 'pdf-flipbook-library'); ?>"></label>
            </div>

            <?php if (!$pdfs): ?>
                <div class="pfl-empty"><div class="pfl-empty-icon">▤</div><h3><?php esc_html_e('Your shelf is waiting', 'pdf-flipbook-library'); ?></h3><p><?php esc_html_e('Add your first PDF to create a shareable flipbook.', 'pdf-flipbook-library'); ?></p><button type="button" class="button button-primary" id="pfl-empty-upload"><?php esc_html_e('Upload a PDF', 'pdf-flipbook-library'); ?></button></div>
            <?php else: ?>
                <div class="pfl-grid" id="pfl-grid">
                    <?php foreach ($pdfs as $pdf):
                        $url = wp_get_attachment_url($pdf->ID);
                        if (!$url) continue;
                        $title = get_the_title($pdf->ID);
                        $shortcode = '[pdf_flipbook id="' . absint($pdf->ID) . '"]';
                        $cover_id = absint(get_post_meta($pdf->ID, '_pfl_cover_id', true));
                        $thumb = $cover_id ? wp_get_attachment_image_url($cover_id, 'medium') : wp_get_attachment_image_url($pdf->ID, 'medium');
                        ?>
                        <article class="pfl-book-card" data-title="<?php echo esc_attr(strtolower($title)); ?>">
                            <div class="pfl-book-cover">
                                <?php if ($thumb): ?><img src="<?php echo esc_url($thumb); ?>" alt=""><?php else: ?><div class="pfl-cover-placeholder"><span class="dashicons dashicons-pdf"></span><small>PDF</small></div><?php endif; ?>
                                <span class="pfl-format">PDF</span>
                            </div>
                            <div class="pfl-book-content">
                                <h3 title="<?php echo esc_attr($title); ?>"><?php echo esc_html($title); ?></h3>
                                <p class="pfl-book-meta"><?php echo esc_html(size_format((int) (get_attached_file($pdf->ID) && file_exists(get_attached_file($pdf->ID)) ? filesize(get_attached_file($pdf->ID)) : 0))); ?> <span>·</span> <?php echo esc_html(get_the_date('', $pdf)); ?></p>
                                <label class="pfl-shortcode-label"><?php esc_html_e('SHORTCODE', 'pdf-flipbook-library'); ?></label>
                                <div class="pfl-shortcode-row"><code><?php echo esc_html($shortcode); ?></code><button type="button" class="pfl-copy" data-copy="<?php echo esc_attr($shortcode); ?>" aria-label="<?php esc_attr_e('Copy shortcode', 'pdf-flipbook-library'); ?>"><span class="dashicons dashicons-admin-page"></span></button></div>
                                <div class="pfl-card-actions"><a class="button" href="<?php echo esc_url(get_edit_post_link($pdf->ID)); ?>"><?php esc_html_e('Edit details', 'pdf-flipbook-library'); ?></a><a class="button button-primary" href="<?php echo esc_url($url); ?>" target="_blank" rel="noopener"><?php esc_html_e('Open PDF ↗', 'pdf-flipbook-library'); ?></a></div>
                            </div>
                        </article>
                    <?php endforeach; ?>
                </div>
                <div class="pfl-no-results" id="pfl-no-results" hidden><?php esc_html_e('No books match your search.', 'pdf-flipbook-library'); ?></div>
            <?php endif; ?>
            <div class="pfl-footer-note"><span class="dashicons dashicons-lightbulb"></span> <?php esc_html_e('Tip: Paste a book’s shortcode into any page, post, or shortcode block. The card and reader will appear automatically.', 'pdf-flipbook-library'); ?></div>
        </div>
        <?php
    }


    /**
     * Wrap individual PDF shortcodes in a responsive three-column library grid.
     * Use an explicit list of child shortcodes so no other Media Library PDFs are exposed.
     */
    public function library_shortcode($atts, $content = null) {
        if (!is_string($content) || trim($content) === '') return '';
        return '<div class="pfl-public-grid">' . do_shortcode($content) . '</div>';
    }

    private function frontend_text($key, $language) {
        $t = [
          'pl'=>['progress_download'=>'Pobieranie pliku PDF','progress_render'=>'Renderowanie stron','progress_finalize'=>'Finalizowanie czytnika','progress_unknown'=>'Pobieranie danych…','progress_start'=>'Łączenie z plikiem PDF…','edition'=>'WYDANIE CYFROWE','kicker'=>'CZYTAJ • ODKRYWAJ • POZNAWAJ','description'=>'Otwórz interaktywne wydanie i przeglądaj strony we własnym tempie.','pdf'=>'Dokument PDF','reader'=>'Czytnik interaktywny','read'=>'Czytaj książkę','download_pdf'=>'Pobierz PDF','digital_reader'=>'CZYTNIK CYFROWY','download'=>'Pobierz','close'=>'Zamknij czytnik','loading'=>'Przygotowywanie książki…','error'=>'Nie można otworzyć tego pliku PDF. Spróbuj pobrać go zamiast tego.','previous'=>'Poprzednia','next'=>'Następna'],
          'en'=>['progress_download'=>'Downloading PDF','progress_render'=>'Rendering pages','progress_finalize'=>'Finalizing reader','progress_unknown'=>'Receiving data…','progress_start'=>'Connecting to PDF…','edition'=>'DIGITAL EDITION','kicker'=>'READ • DISCOVER • EXPLORE','description'=>'Open the interactive edition and enjoy the pages at your own pace.','pdf'=>'PDF document','reader'=>'Interactive reader','read'=>'Read the book','download_pdf'=>'Download PDF','digital_reader'=>'DIGITAL READER','download'=>'Download','close'=>'Close reader','loading'=>'Preparing your book…','error'=>'Sorry, this PDF could not be opened. Please try downloading it instead.','previous'=>'Previous','next'=>'Next'],
          'de'=>['progress_download'=>'PDF wird heruntergeladen','progress_render'=>'Seiten werden gerendert','progress_finalize'=>'Reader wird vorbereitet','progress_unknown'=>'Daten werden empfangen…','progress_start'=>'Verbindung zum PDF…','edition'=>'DIGITALE AUSGABE','kicker'=>'LESEN • ENTDECKEN • ERLEBEN','description'=>'Öffnen Sie die interaktive Ausgabe und genießen Sie die Seiten in Ihrem eigenen Tempo.','pdf'=>'PDF-Dokument','reader'=>'Interaktiver Reader','read'=>'Buch lesen','download_pdf'=>'PDF herunterladen','digital_reader'=>'DIGITALER READER','download'=>'Herunterladen','close'=>'Reader schließen','loading'=>'Ihr Buch wird vorbereitet…','error'=>'Dieses PDF konnte leider nicht geöffnet werden. Bitte laden Sie es stattdessen herunter.','previous'=>'Zurück','next'=>'Weiter'],
          'fr'=>['progress_download'=>'Téléchargement du PDF','progress_render'=>'Rendu des pages','progress_finalize'=>'Finalisation du lecteur','progress_unknown'=>'Réception des données…','progress_start'=>'Connexion au PDF…','edition'=>'ÉDITION NUMÉRIQUE','kicker'=>'LIRE • DÉCOUVRIR • EXPLORER','description'=>'Ouvrez cette édition interactive et parcourez les pages à votre rythme.','pdf'=>'Document PDF','reader'=>'Lecteur interactif','read'=>'Lire le livre','download_pdf'=>'Télécharger le PDF','digital_reader'=>'LECTEUR NUMÉRIQUE','download'=>'Télécharger','close'=>'Fermer le lecteur','loading'=>'Préparation de votre livre…','error'=>'Impossible d’ouvrir ce PDF. Veuillez essayer de le télécharger.','previous'=>'Précédent','next'=>'Suivant'],
          'es'=>['progress_download'=>'Descargando PDF','progress_render'=>'Procesando páginas','progress_finalize'=>'Preparando el lector','progress_unknown'=>'Recibiendo datos…','progress_start'=>'Conectando con el PDF…','edition'=>'EDICIÓN DIGITAL','kicker'=>'LEE • DESCUBRE • EXPLORA','description'=>'Abre la edición interactiva y disfruta de sus páginas a tu propio ritmo.','pdf'=>'Documento PDF','reader'=>'Lector interactivo','read'=>'Leer el libro','download_pdf'=>'Descargar PDF','digital_reader'=>'LECTOR DIGITAL','download'=>'Descargar','close'=>'Cerrar lector','loading'=>'Preparando tu libro…','error'=>'No se ha podido abrir este PDF. Intenta descargarlo.','previous'=>'Anterior','next'=>'Siguiente'],
          'it'=>['progress_download'=>'Download del PDF','progress_render'=>'Rendering delle pagine','progress_finalize'=>'Preparazione del lettore','progress_unknown'=>'Ricezione dati…','progress_start'=>'Connessione al PDF…','edition'=>'EDIZIONE DIGITALE','kicker'=>'LEGGI • SCOPRI • ESPLORA','description'=>'Apri l’edizione interattiva e sfoglia le pagine al tuo ritmo.','pdf'=>'Documento PDF','reader'=>'Lettore interattivo','read'=>'Leggi il libro','download_pdf'=>'Scarica PDF','digital_reader'=>'LETTORE DIGITALE','download'=>'Scarica','close'=>'Chiudi lettore','loading'=>'Preparazione del libro…','error'=>'Impossibile aprire questo PDF. Prova a scaricarlo.','previous'=>'Precedente','next'=>'Successiva'],
          'nl'=>['progress_download'=>'PDF downloaden','progress_render'=>'Pagina’s verwerken','progress_finalize'=>'Lezer afronden','progress_unknown'=>'Gegevens ontvangen…','progress_start'=>'Verbinden met PDF…','edition'=>'DIGITALE EDITIE','kicker'=>'LEES • ONTDEK • VERKEN','description'=>'Open de interactieve editie en blader op je eigen tempo door de pagina’s.','pdf'=>'PDF-document','reader'=>'Interactieve lezer','read'=>'Boek lezen','download_pdf'=>'PDF downloaden','digital_reader'=>'DIGITALE LEZER','download'=>'Downloaden','close'=>'Lezer sluiten','loading'=>'Je boek wordt voorbereid…','error'=>'Deze PDF kon niet worden geopend. Probeer het bestand te downloaden.','previous'=>'Vorige','next'=>'Volgende'],
          'cs'=>['progress_download'=>'Stahování PDF','progress_render'=>'Vykreslování stránek','progress_finalize'=>'Dokončování čtečky','progress_unknown'=>'Přijímání dat…','progress_start'=>'Připojování k PDF…','edition'=>'DIGITÁLNÍ VYDÁNÍ','kicker'=>'ČTĚTE • OBJEVUJTE • PROZKOUMÁVEJTE','description'=>'Otevřete interaktivní vydání a prohlížejte si stránky vlastním tempem.','pdf'=>'Dokument PDF','reader'=>'Interaktivní čtečka','read'=>'Číst knihu','download_pdf'=>'Stáhnout PDF','digital_reader'=>'DIGITÁLNÍ ČTEČKA','download'=>'Stáhnout','close'=>'Zavřít čtečku','loading'=>'Připravujeme knihu…','error'=>'Tento soubor PDF se nepodařilo otevřít. Zkuste jej stáhnout.','previous'=>'Předchozí','next'=>'Další'],
          'sk'=>['progress_download'=>'Sťahovanie PDF','progress_render'=>'Vykresľovanie strán','progress_finalize'=>'Dokončovanie čítačky','progress_unknown'=>'Prijímanie údajov…','progress_start'=>'Pripájanie k PDF…','edition'=>'DIGITÁLNE VYDANIE','kicker'=>'ČÍTAJTE • OBJAVUJTE • SKÚMAJTE','description'=>'Otvorte interaktívne vydanie a prezerajte si stránky vlastným tempom.','pdf'=>'Dokument PDF','reader'=>'Interaktívna čítačka','read'=>'Čítať knihu','download_pdf'=>'Stiahnuť PDF','digital_reader'=>'DIGITÁLNA ČÍTAČKA','download'=>'Stiahnuť','close'=>'Zavrieť čítačku','loading'=>'Pripravujeme knihu…','error'=>'Tento súbor PDF sa nepodarilo otvoriť. Skúste si ho stiahnuť.','previous'=>'Predchádzajúca','next'=>'Ďalšia'],
          'uk'=>['progress_download'=>'Завантаження PDF','progress_render'=>'Обробка сторінок','progress_finalize'=>'Завершення підготовки','progress_unknown'=>'Отримання даних…','progress_start'=>'Підключення до PDF…','edition'=>'ЦИФРОВЕ ВИДАННЯ','kicker'=>'ЧИТАЙТЕ • ВІДКРИВАЙТЕ • ДОСЛІДЖУЙТЕ','description'=>'Відкрийте інтерактивне видання та переглядайте сторінки у власному темпі.','pdf'=>'Документ PDF','reader'=>'Інтерактивна читалка','read'=>'Читати книгу','download_pdf'=>'Завантажити PDF','digital_reader'=>'ЦИФРОВА ЧИТАЛКА','download'=>'Завантажити','close'=>'Закрити читалку','loading'=>'Підготовка книги…','error'=>'Не вдалося відкрити цей PDF. Спробуйте завантажити його.','previous'=>'Назад','next'=>'Далі'],
          'pt'=>['progress_download'=>'A transferir PDF','progress_render'=>'A processar páginas','progress_finalize'=>'A finalizar o leitor','progress_unknown'=>'A receber dados…','progress_start'=>'A ligar ao PDF…','edition'=>'EDIÇÃO DIGITAL','kicker'=>'LER • DESCOBRIR • EXPLORAR','description'=>'Abra a edição interativa e percorra as páginas ao seu próprio ritmo.','pdf'=>'Documento PDF','reader'=>'Leitor interativo','read'=>'Ler o livro','download_pdf'=>'Descarregar PDF','digital_reader'=>'LEITOR DIGITAL','download'=>'Descarregar','close'=>'Fechar leitor','loading'=>'A preparar o seu livro…','error'=>'Não foi possível abrir este PDF. Tente descarregá-lo.','previous'=>'Anterior','next'=>'Seguinte'],
          'ro'=>['progress_download'=>'Se descarcă PDF-ul','progress_render'=>'Se redau paginile','progress_finalize'=>'Se finalizează cititorul','progress_unknown'=>'Se primesc date…','progress_start'=>'Conectare la PDF…','edition'=>'EDIȚIE DIGITALĂ','kicker'=>'CITEȘTE • DESCOPERĂ • EXPLOREAZĂ','description'=>'Deschide ediția interactivă și parcurge paginile în ritmul tău.','pdf'=>'Document PDF','reader'=>'Cititor interactiv','read'=>'Citește cartea','download_pdf'=>'Descarcă PDF','digital_reader'=>'CITITOR DIGITAL','download'=>'Descarcă','close'=>'Închide cititorul','loading'=>'Se pregătește cartea…','error'=>'Acest PDF nu a putut fi deschis. Încearcă să îl descarci.','previous'=>'Anterior','next'=>'Următor']
        ];
        $language = isset($t[$language]) ? $language : 'en';
        return $t[$language][$key] ?? $t['en'][$key] ?? $key;
    }

    public function shortcode($atts) {
        $atts = shortcode_atts(['id' => 0, 'title' => '', 'description' => ''], $atts, 'pdf_flipbook');
        $id = absint($atts['id']);
        if (!$id || get_post_type($id) !== 'attachment' || get_post_mime_type($id) !== 'application/pdf') return '';
        $url = wp_get_attachment_url($id);
        if (!$url) return '';
        $this->enqueue_reader_assets();
        $title = $atts['title'] !== '' ? sanitize_text_field($atts['title']) : get_the_title($id);
        $description = sanitize_text_field($atts['description']);
        $cover_id = absint(get_post_meta($id, '_pfl_cover_id', true));
        $thumb = $cover_id ? wp_get_attachment_image_url($cover_id, 'large') : wp_get_attachment_image_url($id, 'large');
        $settings = $this->settings();
        $lang = $settings['language'];
        $tr = function($key) use ($lang) { return $this->frontend_text($key, $lang); };
        $inline_style = '--pfl-red:'.$settings['red'].';--pfl-red-hover:'.$settings['red_hover'].';--pfl-text:'.$settings['text'].';--pfl-muted:'.$settings['muted'].';--pfl-border:'.$settings['border'].';--pfl-bg:'.$settings['bg'].';--pfl-card:'.$settings['card'].';--pfl-soft:'.$settings['soft'];
        $uid = 'pfl-' . wp_generate_uuid4();
        ob_start(); ?>
        <section class="pfl-public-card pfl-shadow-<?php echo esc_attr($settings['shadow']); ?> pfl-cover-<?php echo esc_attr($settings['cover_style']); ?>" id="<?php echo esc_attr($uid); ?>" style="<?php echo esc_attr($inline_style); ?>">
            <div class="pfl-public-art">
                <?php if ($thumb): ?><img src="<?php echo esc_url($thumb); ?>" alt="" loading="lazy"><?php else: ?><div class="pfl-public-placeholder"><span>PDF</span><small><?php echo esc_html($tr('edition')); ?></small></div><?php endif; ?>
                <span class="pfl-public-ribbon"><?php echo esc_html($tr('edition')); ?></span>
            </div>
            <div class="pfl-public-info">
                <span class="pfl-public-kicker"><?php echo esc_html($tr('kicker')); ?></span>
                <h3><?php echo esc_html($title); ?></h3>
                <?php if ($settings['show_description']): ?><?php if ($description): ?><p class="pfl-public-description"><?php echo esc_html($description); ?></p><?php else: ?><p class="pfl-public-description"><?php echo esc_html($tr('description')); ?></p><?php endif; ?><?php endif; ?>
                <?php if ($settings['show_meta']): ?><div class="pfl-public-meta"><span><i>▤</i> <?php echo esc_html($tr('pdf')); ?></span><span><i>↗</i> <?php echo esc_html($tr('reader')); ?></span></div><?php endif; ?>
                <div class="pfl-public-actions">
                    <button type="button" class="pfl-view-button" data-pfl-open="<?php echo esc_attr($uid); ?>" data-pfl-pdf="<?php echo esc_url($url); ?>"><span><?php echo esc_html($tr('read')); ?></span><b>↗</b></button>
                    <?php if ($settings['download_button']): ?><a class="pfl-download-button" href="<?php echo esc_url($url); ?>" download><span class="pfl-download-icon">↓</span><span><?php echo esc_html($tr('download_pdf')); ?></span></a><?php endif; ?>
                </div>
            </div>
        </section>
        <div class="pfl-reader-modal" data-pfl-modal="<?php echo esc_attr($uid); ?>" aria-hidden="true" role="dialog" aria-modal="true" aria-label="<?php echo esc_attr($title); ?>">
            <div class="pfl-reader-shell pfl-reader-theme-<?php echo esc_attr($settings['reader_theme']); ?>" data-pfl-duration="<?php echo esc_attr($settings['duration']); ?>" data-pfl-animation="<?php echo esc_attr($settings['animation']); ?>" style="--pfl-reader-viewport-size:<?php echo esc_attr($settings['viewport_size']); ?>;">
                <header class="pfl-reader-header"><div class="pfl-reader-brand"><span class="pfl-reader-mark">▤</span><div><strong><?php echo esc_html($title); ?></strong><small><?php echo esc_html($tr('digital_reader')); ?></small></div></div><div class="pfl-reader-header-actions"><a href="<?php echo esc_url($url); ?>" download class="pfl-reader-download">↓ <span><?php echo esc_html($tr('download')); ?></span></a><button type="button" class="pfl-reader-close" aria-label="<?php echo esc_attr($tr('close')); ?>">×</button></div></header>
                <div class="pfl-reader-stage"><div class="pfl-reader-loading" role="status" aria-live="polite" data-label-download="<?php echo esc_attr($tr('progress_download')); ?>" data-label-render="<?php echo esc_attr($tr('progress_render')); ?>" data-label-finalize="<?php echo esc_attr($tr('progress_finalize')); ?>" data-label-unknown="<?php echo esc_attr($tr('progress_unknown')); ?>"><div class="pfl-loading-heading"><span class="pfl-loading-mark">PDF</span><div><strong class="pfl-loading-title"><?php echo esc_html($tr('loading')); ?></strong><small class="pfl-loading-detail"><?php echo esc_html($tr('progress_start')); ?></small></div><span class="pfl-loading-percent">0%</span></div><div class="pfl-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="PDF loading progress"><span class="pfl-progress-fill" style="width:0%"></span></div><div class="pfl-loading-footer"><span class="pfl-loading-phase"><?php echo esc_html($tr('progress_download')); ?></span><span class="pfl-loading-count"></span></div></div><div class="pfl-reader-error" hidden><?php echo esc_html($tr('error')); ?></div><div class="pfl-flipbook" aria-live="polite"></div></div>
                <footer class="pfl-reader-controls"><button type="button" class="pfl-nav-button pfl-prev" disabled aria-label="<?php echo esc_attr($tr('previous').' '.$tr('page')); ?>">← <span><?php echo esc_html($tr('previous')); ?></span></button><div class="pfl-page-status"><span class="pfl-current-page">1</span><span class="pfl-page-divider">/</span><span class="pfl-total-pages">—</span></div><button type="button" class="pfl-nav-button pfl-next" disabled aria-label="<?php echo esc_attr($tr('next').' '.$tr('page')); ?>"><span><?php echo esc_html($tr('next')); ?></span> →</button></footer>
            </div>
        </div>
        <?php return ob_get_clean();
    }
}
new PFL_PDF_Flipbook_Library();
