<?php
/**
 * PHP file to use when rendering the block type on the server to show on the front end.
 *
 * The following variables are exposed to the file:
 *     $attributes (array): The block attributes.
 *     $content (string): The block default content.
 *     $block (WP_Block): The block instance.
 *
 * @see https://github.com/WordPress/gutenberg/blob/trunk/docs/reference-guides/block-api/block-metadata.md#render
 */

// Exit if accessed directly.
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

$disable_when_collapsed = $attributes['disableWhenCollapsed'] ?? false;
$show_on_hover          = $attributes['showOnHover'] ?? false;
$url                    = esc_url( $attributes['url'] ?? '' );
$label                  = esc_html( $attributes['label'] ?? '' );
$description            = esc_html( $attributes['description'] ?? '' );
$title                  = esc_attr( $attributes['title'] ?? '' );
$menu_slug              = esc_attr( $attributes['menuSlug'] ?? '');
$collapsed_url          = esc_url( $attributes['collapsedUrl'] ?? '');
$justify_menu           = esc_attr( $attributes['justifyMenu'] ?? '');
$menu_width             = esc_attr( $attributes['width'] ?? 'content');
$custom_width           = intval( $attributes['customWidth'] ?? 600 );
$top_spacing            = intval( $attributes['topSpacing'] ?? 0 );
$animation              = esc_attr( $attributes['animation'] ?? 'fade' );

// Generate unique ID for ARIA attributes
$unique_id = wp_unique_id( 'mega-menu-' );
$menu_id = $unique_id . '-dropdown';
$button_id = $unique_id . '-button';

// Don't display the dropdown link if there is no label or no menu slug.
if ( ! $label || ! $menu_slug ) {
	return null;
}

$classes  = $disable_when_collapsed ? 'disable-menu-when-collapsed ' : '';
$classes .= $collapsed_url ? 'has-collapsed-link ' : '';

// Add current-menu-item class if the menu item URL matches the current page.
if ( $url ) {
	$current_url = untrailingslashit( home_url( $_SERVER['REQUEST_URI'] ?? '' ) );
	$menu_url    = untrailingslashit( $url );
	if ( $current_url === $menu_url ) {
		$classes .= 'current-menu-item ';
	}
}

$wrapper_attributes = get_block_wrapper_attributes(
	array( 'class' => $classes . 'wp-block-navigation-item' )
);

$menu_classes  = 'wp-block-ollie-mega-menu__menu-container';
$menu_classes .= ' menu-width-' . $menu_width;
$menu_classes .= $justify_menu ? ' menu-justified-' . $justify_menu : '';
$menu_classes .= 'slide' === $animation ? ' menu-animation-slide' : '';

// Icons.
$close_icon  = '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M11.5 10.3L17.6 4L16.6 3L10.5 9.2L4.4 3L3.4 4L9.5 10.3L3 17L4 18L10.5 11.4L17 18L18 17L11.5 10.3Z" fill="black"/></svg>';
$toggle_icon = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" focusable="false" fill="none"><path d="M1.50002 4L6.00002 8L10.5 4" stroke-width="1.5"></path></svg>';

// Allowed HTML for sanitized output in menu toggle and close button icons.
$allowed_html = array(
	'span' => array(
		'class' => true,
		'id' => true,
		'aria-hidden' => true,
	),
	'svg' => array(
		'xmlns' => true,
		// Kses lowercases attribute names before matching, so this key must
		// be all-lowercase for the viewBox attribute to survive.
		'viewbox' => true,
		'width' => true,
		'height' => true,
		'aria-hidden' => true,
		'focusable' => true,
		'fill' => true,
	),
	'path' => array(
		'd' => true,
		'stroke-width' => true,
	),
);
?>

<li
	<?php echo wp_kses_post( $wrapper_attributes ); ?>
	data-wp-interactive='{ "namespace": "ollie/mega-menu" }'
	data-wp-context='{ "menuOpenedBy": { "click": false, "focus": false, "hover": false }, "showOnHover": <?php echo $show_on_hover ? 'true' : 'false'; ?>, "url": "<?php echo esc_attr( $url ); ?>", "topSpacing": <?php echo intval( $top_spacing ); ?> }'
	data-wp-on--focusout="actions.handleMenuFocusout"
	data-wp-on--keydown="actions.handleMenuKeydown"
	data-wp-on--mouseenter="actions.handleMouseEnter"
	data-wp-on--mouseleave="actions.handleMouseLeave"
	data-wp-watch="callbacks.initMenu"
	data-wp-watch---layout="callbacks.initMenuLayout"
	data-wp-on-window--resize="actions.handleResize"
>
	<?php
	// Label and optional description for the top-level item.
	$item_content = '<span class="wp-block-navigation-item__label">' . $label . '</span>';
	if ( $description ) {
		$item_content .= '<span id="' . esc_attr( $unique_id ) . '-desc" class="wp-block-navigation-item__description">' . $description . '</span>';
	}
	$toggle_icon_html = '<span class="wp-block-ollie-mega-menu__toggle-icon" aria-hidden="true">' . $toggle_icon . '</span>';
	?>
	<?php if ( $url ) : ?>
		<a
			class="wp-block-ollie-mega-menu__link wp-block-navigation-item__content"
			href="<?php echo esc_url( $url ); ?>"
			<?php if ( $title ) : ?>
			title="<?php echo esc_attr( $title ); ?>"
			<?php endif; ?>
			<?php if ( $description ) : ?>
			aria-describedby="<?php echo esc_attr( $unique_id ); ?>-desc"
			<?php endif; ?>
		>
			<?php echo wp_kses( $item_content, $allowed_html ); ?>
		</a>
		<button
			id="<?php echo esc_attr( $button_id ); ?>"
			class="wp-block-ollie-mega-menu__toggle wp-block-ollie-mega-menu__submenu-toggle"
			type="button"
			data-wp-on--click="actions.toggleMenuOnClick"
			data-wp-bind--aria-expanded="state.isMenuOpen"
			aria-controls="<?php echo esc_attr( $menu_id ); ?>"
			aria-label="<?php echo esc_attr( sprintf( /* translators: %s: menu item label. */ __( '%s submenu', 'ollie-menu-designer' ), $label ) ); ?>"
		>
			<?php echo wp_kses( $toggle_icon_html, $allowed_html ); ?>
		</button>
	<?php else : ?>
		<button
			id="<?php echo esc_attr( $button_id ); ?>"
			class="wp-block-ollie-mega-menu__toggle wp-block-navigation-item__content"
			type="button"
			data-wp-on--click="actions.toggleMenuOnClick"
			data-wp-bind--aria-expanded="state.isMenuOpen"
			aria-controls="<?php echo esc_attr( $menu_id ); ?>"
			<?php if ( $title ) : ?>
			title="<?php echo esc_attr( $title ); ?>"
			<?php endif; ?>
			<?php if ( $description ) : ?>
			aria-describedby="<?php echo esc_attr( $unique_id ); ?>-desc"
			<?php endif; ?>
		>
			<?php echo wp_kses( $item_content . $toggle_icon_html, $allowed_html ); ?>
		</button>
	<?php endif; ?>

	<div
		id="<?php echo esc_attr( $menu_id ); ?>"
		class="<?php echo esc_attr( $menu_classes ); ?>"
		tabindex="-1"
		data-top-spacing="<?php echo intval( $top_spacing ); ?>"
		data-custom-width="<?php echo intval( $custom_width ); ?>"
		role="group"
		aria-labelledby="<?php echo esc_attr( $button_id ); ?>"
	>
		<?php
		// Recursion guard: prevent infinite loops when a template part contains
		// navigation blocks that themselves include mega menu blocks pointing back
		// to an ancestor slug (directly or transitively).
		static $rendering_slugs = array();

		if ( ! isset( $rendering_slugs[ $menu_slug ] ) ) {
			$rendering_slugs[ $menu_slug ] = true;

			ob_start();
			try {
				block_template_part( $menu_slug );
			} catch ( \Throwable $e ) {
				// Gracefully handle fatal errors from invalid references
				// (e.g., wp_navigation posts that don't exist on this site).
				ob_end_clean();
				ob_start();
			}
			$omd_menu_content = ob_get_clean();

			unset( $rendering_slugs[ $menu_slug ] );

			if ( $omd_menu_content ) {
				echo do_shortcode( $omd_menu_content );
			}
		}
		?>
		<button
			aria-label="<?php echo esc_attr( __( 'Close menu', 'ollie-menu-designer' ) ); ?>"
			class="menu-container__close-button"
			data-wp-on--click="actions.closeMenuOnClick"
			type="button"
		>
			<?php
			echo wp_kses( $close_icon, $allowed_html );
			?>
		</button>
	</div>

	<?php if ( $disable_when_collapsed && $collapsed_url ) { ?>
		<a class="wp-block-ollie-mega-menu__collapsed-link wp-block-navigation-item__content" href="<?php echo esc_url( $collapsed_url ); ?>"<?php if ( $title ) : ?> title="<?php echo esc_attr( $title ); ?>"<?php endif; ?>>
			<span class="wp-block-navigation-item__label"><?php echo esc_html( $label ); ?></span><?php if ( $description ) : ?><span class="wp-block-navigation-item__description"><?php echo esc_html( $description ); ?></span><?php endif; ?>
		</a>
	<?php } ?>
</li>
