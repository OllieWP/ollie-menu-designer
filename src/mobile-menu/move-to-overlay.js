/**
 * WordPress dependencies
 */
import { __, sprintf } from '@wordpress/i18n';
import { createPortal, useEffect, useState } from '@wordpress/element';
import {
	Button,
	Modal,
	Notice,
	TextControl,
	__experimentalHStack as HStack,
	__experimentalToggleGroupControl as ToggleGroupControl,
	__experimentalToggleGroupControlOption as ToggleGroupControlOption,
	__experimentalVStack as VStack,
} from '@wordpress/components';
import { useRegistry } from '@wordpress/data';
import { store as coreStore } from '@wordpress/core-data';
import { createBlock, parse, serialize } from '@wordpress/blocks';
import { decodeEntities } from '@wordpress/html-entities';

// Core's area for the template parts its Navigation overlay uses.
const OVERLAY_AREA = 'navigation-overlay';

// The default overlay's spacing, which Menu Designer mobile menus were
// laid out in: the site's root padding, plus room at the top for the
// close button (core places its default one there).
const ROOT_PADDING = ( side ) =>
	`clamp(1rem, var(--wp--style--root--padding-${ side }), 20rem)`;

const cleanSlug = ( text ) =>
	text
		.toLowerCase()
		.replace( /[^a-z0-9]+/g, '-' )
		.replace( /^-+|-+$/g, '' ) || 'mobile-menu-overlay';

/**
 * Copy a mobile menu template part into a new overlay template part.
 *
 * @param {Object} registry Data registry.
 * @param {string} menuSlug The mobile menu's template part slug.
 * @return {Promise<Object>} The new template part.
 */
async function copyToOverlay( registry, menuSlug ) {
	const { getEntityRecords } = registry.resolveSelect( coreStore );
	const parts =
		( await getEntityRecords( 'postType', 'wp_template_part', {
			per_page: -1,
		} ) ) || [];
	const menu =
		parts.find(
			( part ) => part.slug === menuSlug && part.area === 'menu'
		) || parts.find( ( part ) => part.slug === menuSlug );
	if ( ! menu ) {
		throw new Error(
			__(
				'We couldn’t find your mobile menu’s template.',
				'ollie-menu-designer'
			)
		);
	}

	// Unsaved edits to the menu come along too.
	const edited = registry
		.select( coreStore )
		.getEditedEntityRecord( 'postType', 'wp_template_part', menu.id );
	const content =
		typeof edited?.content === 'function'
			? edited.content( edited )
			: edited?.content ?? menu.content?.raw ?? '';

	const wrapper = createBlock(
		'core/group',
		{
			metadata: { name: __( 'Mobile Menu', 'ollie-menu-designer' ) },
			style: {
				dimensions: { minHeight: '100vh' },
				spacing: {
					padding: {
						top: `calc(${ ROOT_PADDING( 'top' ) } + 2rem + 24px)`,
						right: ROOT_PADDING( 'right' ),
						bottom: ROOT_PADDING( 'bottom' ),
						left: ROOT_PADDING( 'left' ),
					},
				},
			},
			layout: { type: 'default' },
		},
		parse( content )
	);

	const menuTitle =
		decodeEntities( menu.title?.rendered || menu.title?.raw || '' ) ||
		__( 'Mobile Menu', 'ollie-menu-designer' );
	const title = sprintf(
		/* translators: %s: the mobile menu's name. */
		__( '%s Overlay', 'ollie-menu-designer' ),
		menuTitle
	);
	const taken = new Set( parts.map( ( part ) => part.slug ) );
	const base = cleanSlug( title );
	let slug = base;
	for ( let i = 2; taken.has( slug ); i++ ) {
		slug = `${ base }-${ i }`;
	}

	return registry.dispatch( coreStore ).saveEntityRecord(
		'postType',
		'wp_template_part',
		{
			slug,
			title,
			content: serialize( [ wrapper ] ),
			area: OVERLAY_AREA,
		},
		{ throwOnError: true }
	);
}

/**
 * The sunset notice in the Mobile Menu panel, and the window that moves
 * the mobile menu to core's overlay template.
 * @param root0
 * @param root0.mobileMenuSlug
 * @param root0.setAttributes
 */
export function MoveToOverlayNotice( { mobileMenuSlug, setAttributes } ) {
	const registry = useRegistry();
	const [ isOpen, setIsOpen ] = useState( false );
	const [ isMoving, setIsMoving ] = useState( false );
	const [ moved, setMoved ] = useState( null );
	const [ error, setError ] = useState( '' );

	const close = () => {
		setIsOpen( false );
		setMoved( null );
		setError( '' );
	};

	const move = async () => {
		setIsMoving( true );
		setError( '' );
		try {
			const part = await copyToOverlay( registry, mobileMenuSlug );
			setAttributes( { overlay: part.slug, mobileMenuSlug: undefined } );
			setMoved(
				decodeEntities(
					part.title?.rendered || part.title?.raw || part.slug
				)
			);
		} catch ( e ) {
			setError(
				e?.message ||
					__(
						'Something went wrong. Please try again.',
						'ollie-menu-designer'
					)
			);
		} finally {
			setIsMoving( false );
		}
	};

	return (
		<>
			{ /* Notice drops a style prop, so the spacing sits on a wrapper. */ }
			<div style={ { marginBottom: '16px' } }>
				<Notice
					status="info"
					isDismissible={ false }
					className="omd-sunset-notice"
				>
					{ mobileMenuSlug
						? __(
								'WordPress now has its own mobile menu so this setting will be retired soon. Moving your menu over only takes a click.',
								'ollie-menu-designer'
						  )
						: __(
								'WordPress now has its own mobile menu so this setting will be retired soon. Pick a menu template in the Mobile Menu panel instead.',
								'ollie-menu-designer'
						  ) }
					{ mobileMenuSlug && (
						// A plain button: the editor's button styles (height,
						// border) would turn a core link Button into a box.
						<button
							type="button"
							onClick={ () => setIsOpen( true ) }
							style={ {
								display: 'block',
								marginTop: '8px',
								padding: 0,
								border: 0,
								background: 'none',
								color: 'var(--wp-admin-theme-color, #3858e9)',
								font: 'inherit',
								fontWeight: 500,
								textDecoration: 'underline',
								textUnderlineOffset: '2px',
								cursor: 'pointer',
							} }
						>
							{ __(
								'Move my mobile menu',
								'ollie-menu-designer'
							) }
						</button>
					) }
				</Notice>
			</div>
			{ isOpen && (
				<Modal
					title={
						moved
							? __( 'All done', 'ollie-menu-designer' )
							: __(
									'Move your mobile menu',
									'ollie-menu-designer'
							  )
					}
					onRequestClose={ isMoving ? () => {} : close }
					size="small"
				>
					<VStack spacing={ 4 }>
						{ moved ? (
							<p style={ { margin: 0 } }>
								{ sprintf(
									/* translators: %s: the new overlay template's name. */
									__(
										'Your mobile menu now lives in the “%s” template. Edit it any time from Mobile menu template in the Mobile Menu panel. Save your changes to finish.',
										'ollie-menu-designer'
									),
									moved
								) }
							</p>
						) : (
							<>
								<p style={ { margin: 0 } }>
									{ __(
										'We’ll copy your mobile menu into a WordPress mobile menu template and switch this navigation over to it.',
										'ollie-menu-designer'
									) }
								</p>
								<p style={ { margin: 0 } }>
									{ __(
										'Afterward, edit it any time from Mobile menu template in the Mobile Menu panel. Your breakpoint and colors come along, and the original menu stays put.',
										'ollie-menu-designer'
									) }
								</p>
							</>
						) }
						{ error && (
							<Notice status="error" isDismissible={ false }>
								{ error }
							</Notice>
						) }
						<HStack justify="flex-end">
							{ moved ? (
								<Button
									__next40pxDefaultSize
									variant="primary"
									onClick={ close }
								>
									{ __( 'Done', 'ollie-menu-designer' ) }
								</Button>
							) : (
								<>
									<Button
										__next40pxDefaultSize
										variant="tertiary"
										onClick={ close }
										disabled={ isMoving }
									>
										{ __(
											'Cancel',
											'ollie-menu-designer'
										) }
									</Button>
									<Button
										__next40pxDefaultSize
										variant="primary"
										onClick={ move }
										isBusy={ isMoving }
										disabled={ isMoving }
										accessibleWhenDisabled
									>
										{ __(
											'Move menu',
											'ollie-menu-designer'
										) }
									</Button>
								</>
							) }
						</HStack>
					</VStack>
				</Modal>
			) }
		</>
	);
}

/**
 * A spot in core's Overlay panel, just under Overlay Visibility. Core
 * gives the panel no slot, so this finds the panel by its template
 * selector (shown when the overlay is on) and places the spot after the
 * control holding the panel's first toggle group (Overlay Visibility),
 * in the panel's stack, which spaces it like core's own controls.
 *
 * @param {boolean} enabled Whether to look for it.
 * @return {Element|null} The spot, or null.
 */
function useOverlayPanelSpot( enabled ) {
	const [ spot, setSpot ] = useState( null );

	useEffect( () => {
		if ( ! enabled ) {
			return;
		}
		const host = document.createElement( 'div' );
		host.className = 'omd-overlay-panel-spot';

		// The stack item holding Overlay Visibility.
		const findAnchor = () => {
			const selector = document.querySelector(
				'.wp-block-navigation__overlay-selector'
			);
			let anchor = selector
				?.closest( '.components-panel__body' )
				?.querySelector( '.components-toggle-group-control' );
			while (
				anchor?.parentElement &&
				! anchor.parentElement.contains( selector )
			) {
				anchor = anchor.parentElement;
			}
			return anchor || null;
		};

		// Core's menu button preview, which opens its Show icon button
		// toggle and icon picker, gives way to the Menu button control in
		// the spot (and so do those controls, if open). Core mounts it
		// again when Overlay Visibility changes, so this runs on every
		// change.
		const hidePreview = () => {
			const panel = host.parentElement;
			// And core's paragraph under the template picker (An overlay
			// template allows you to customize…): the picker says enough.
			const about = panel?.querySelector(
				'.wp-block-navigation__overlay-help-text-wrapper'
			);
			if ( about ) {
				about.style.display = 'none';
			}
			const preview = panel?.querySelector(
				'.wp-block-navigation__overlay-menu-preview'
			);
			if ( ! preview || 'none' === preview.style.display ) {
				return;
			}
			preview.style.display = 'none';
			const controls = preview.getAttribute( 'aria-controls' );
			const open = controls && document.getElementById( controls );
			if ( open ) {
				open.style.display = 'none';
			}
		};

		const place = () => {
			const anchor = findAnchor();
			if ( ! anchor ) {
				setSpot( null );
				return;
			}
			if ( host.previousElementSibling !== anchor ) {
				anchor.after( host );
			}
			// The inspector gives every control but the last a 16px bottom
			// margin, on top of the stack's 16px gap; with the spot after it,
			// Overlay Visibility would sit 32px above. The gap alone spaces it.
			anchor.style.marginBottom = '0';
			hidePreview();
			setSpot( host );
		};

		place();
		const observer = new window.MutationObserver( () => {
			if (
				host.isConnected &&
				host.previousElementSibling === findAnchor()
			) {
				hidePreview();
				return;
			}
			place();
		} );
		observer.observe( document.body, { childList: true, subtree: true } );

		return () => {
			observer.disconnect();
			if ( host.previousElementSibling ) {
				host.previousElementSibling.style.marginBottom = '';
			}
			host.parentElement
				?.querySelectorAll(
					'.wp-block-navigation__overlay-menu-preview, .wp-block-navigation__overlay-help-text-wrapper'
				)
				.forEach( ( el ) => el.style.removeProperty( 'display' ) );
			host.remove();
			setSpot( null );
		};
	}, [ enabled ] );

	return spot;
}

// Core's two menu button icons (handle, and @wordpress/icons' menu).
const MENU_ICONS = {
	handle: (
		<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
			<rect x="4" y="7.5" width="16" height="1.5" />
			<rect x="4" y="15" width="16" height="1.5" />
		</svg>
	),
	menu: (
		<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
			<path d="M5 5v1.5h14V5H5zm0 7.8h14v-1.5H5v1.5zM5 19h14v-1.5H5V19z" />
		</svg>
	),
};

/**
 * Our controls in core's Overlay panel, under Overlay Visibility:
 *
 * - Breakpoint (px), with the menu button on mobile. One field: a width
 *   turns the custom breakpoint on, an empty field turns it off (core's
 *   600px). It keeps both saved attributes, so navigations set up with
 *   the old toggle work as they did: on shows its width, off shows empty
 *   even if a width was left saved.
 * - Menu button: core's two icons or text, in one choice, instead of
 *   core's preview button that opens a Show icon button toggle (text when
 *   off) and an icon picker. Same attributes (hasIcon, icon).
 *
 * @param {Object}   props
 * @param {boolean}  props.isSelected
 * @param {Object}   props.attributes
 * @param {Function} props.setAttributes
 */
export function OverlayPanelControls( {
	isSelected,
	attributes,
	setAttributes,
} ) {
	const {
		overlayMenu = 'mobile',
		mobileMenuBreakpointEnabled,
		mobileMenuBreakpoint,
		hasIcon = true,
		icon = 'handle',
	} = attributes;
	const spot = useOverlayPanelSpot( isSelected && 'never' !== overlayMenu );

	if ( ! spot ) {
		return null;
	}

	// A plain wrapper: the inspector spaces its controls (a bottom margin
	// on all but the last).
	return createPortal(
		<div>
			{ 'mobile' === overlayMenu && (
				<TextControl
					__nextHasNoMarginBottom
					__next40pxDefaultSize
					label={ __( 'Breakpoint (px)', 'ollie-menu-designer' ) }
					type="number"
					value={
						mobileMenuBreakpointEnabled && mobileMenuBreakpoint
							? mobileMenuBreakpoint
							: ''
					}
					placeholder="600"
					min={ 200 }
					max={ 2000 }
					onChange={ ( value ) => {
						if ( value === '' ) {
							setAttributes( {
								mobileMenuBreakpointEnabled: false,
								mobileMenuBreakpoint: undefined,
							} );
							return;
						}
						const numValue = parseInt( value, 10 );
						if ( ! isNaN( numValue ) ) {
							setAttributes( {
								mobileMenuBreakpointEnabled: true,
								mobileMenuBreakpoint: numValue,
							} );
						}
					} }
				/>
			) }
			<ToggleGroupControl
				__nextHasNoMarginBottom
				__next40pxDefaultSize
				isBlock
				label={ __( 'Menu button', 'ollie-menu-designer' ) }
				value={ hasIcon ? icon : 'text' }
				onChange={ ( value ) =>
					setAttributes(
						'text' === value
							? { hasIcon: false }
							: { hasIcon: true, icon: value }
					)
				}
			>
				<ToggleGroupControlOption
					value="handle"
					aria-label={ __( 'Two lines', 'ollie-menu-designer' ) }
					label={ MENU_ICONS.handle }
				/>
				<ToggleGroupControlOption
					value="menu"
					aria-label={ __( 'Three lines', 'ollie-menu-designer' ) }
					label={ MENU_ICONS.menu }
				/>
				<ToggleGroupControlOption
					value="text"
					label={ __( 'Text', 'ollie-menu-designer' ) }
				/>
			</ToggleGroupControl>
		</div>,
		spot
	);
}
