/**
 * WordPress dependencies
 */
import { __ } from '@wordpress/i18n';
import { InspectorControls, useStyleOverride as _useStyleOverride } from '@wordpress/block-editor';

// Fallback for WP < 6.7 where useStyleOverride doesn't exist.
// Pre-6.7 editors aren't iframed, so document.head styles cover the canvas.
const useStyleOverride = _useStyleOverride || function () {};
import { PanelBody } from '@wordpress/components';
import { createHigherOrderComponent } from '@wordpress/compose';
import { addFilter } from '@wordpress/hooks';
import { createInterpolateElement, useEffect } from '@wordpress/element';
import { useEntityRecords } from '@wordpress/core-data';
import { useSelect } from '@wordpress/data';

/**
 * Internal dependencies
 */
import TemplateSelector from '../components/TemplateSelector';
import MenuDesignerGuide from '../components/MenuDesignerGuide';
import useTemplateCreation from '../hooks/useTemplateCreation';
import MobileMenuColorControls from './mobile-menu-color-controls';
import { MoveToOverlayNotice, OverlayPanelControls } from './move-to-overlay';

/**
 * Add mobile menu controls to the navigation block
 */
// Navigation blocks selected right now, by client ID (see the wording
// filter at the end).
const selectedNavigations = new Set();

const withMobileMenuControls = createHigherOrderComponent( ( BlockEdit ) => {
	return ( props ) => {
		const { name, attributes, setAttributes } = props;

		// Only add controls to navigation block
		if ( name !== 'core/navigation' ) {
			return <BlockEdit { ...props } />;
		}

		// Noted during render, before core's edit below asks for its
		// strings, so the wording filter at the end of this file knows a
		// Navigation block is selected (in whichever editor's store).
		if ( props.isSelected ) {
			selectedNavigations.add( props.clientId );
		} else {
			selectedNavigations.delete( props.clientId );
		}
		// And forgotten when the block goes (removed while selected).
		useEffect(
			() => () => selectedNavigations.delete( props.clientId ),
			[ props.clientId ]
		);

		const {
			mobileMenuSlug,
			mobileMenuBackgroundColor,
			mobileIconBackgroundColor,
			mobileIconColor,
		} = attributes;

		// Check if menu templates are available
		const { records: templates, isResolving } = useEntityRecords( 'postType', 'wp_template_part', {
			per_page: -1,
			area: 'menu',
		} );
		const hasTemplates = !isResolving && templates && templates.length > 0;

		// Get the active theme slug for creating new template parts
		const themeSlug = useSelect( ( select ) => {
			const currentTheme = select( 'core' ).getCurrentTheme();
			return currentTheme?.stylesheet || 'theme';
		}, [] );

		// Use the shared template creation hook
		const { createTemplate: createMobileMenuTemplate, isCreating } = useTemplateCreation( {
			templateArea: 'menu',
			baseSlug: 'mobile-menu',
			baseTitle: __( 'Mobile Menu', 'ollie-menu-designer' ),
			existingTemplates: templates,
			currentTheme: themeSlug,
			onSuccess: ( newTemplate ) => {
				// Update the selected mobile menu template
				setAttributes( { mobileMenuSlug: newTemplate.slug } );
			},
		} );


		// Resolve color attribute values to valid CSS
		const getColorValue = ( slug, customColor ) => {
			if ( slug ) {
				return `var(--wp--preset--color--${ slug })`;
			}
			return customColor || '';
		};

		const iconBgColorValue = getColorValue( mobileIconBackgroundColor, attributes.customMobileIconBackgroundColor );
		const iconColorValue = getColorValue( mobileIconColor, attributes.customMobileIconColor );

		// Inject styles into the sidebar (outside iframe) for the overlay menu preview button
		useEffect( () => {
			if ( ! iconBgColorValue && ! iconColorValue ) return;

			const styleId = 'menu-designer-mobile-icon-styles';
			let styleElement = document.getElementById( styleId );

			if ( ! styleElement ) {
				styleElement = document.createElement( 'style' );
				styleElement.id = styleId;
				document.head.appendChild( styleElement );
			}

			const styles = [
				iconBgColorValue && `.wp-block-navigation__overlay-menu-preview svg { background-color: ${ iconBgColorValue } !important; }`,
				iconColorValue && `.wp-block-navigation__overlay-menu-preview svg { fill: ${ iconColorValue } !important; }`,
			].filter( Boolean ).join( '\n' );

			styleElement.textContent = styles;

			return () => {
				if ( styleElement.parentNode ) {
					styleElement.parentNode.removeChild( styleElement );
				}
			};
		}, [ iconBgColorValue, iconColorValue ] );

		// Also inject into the iframed editor canvas for the actual responsive toggle button
		const canvasToggleCss = [
			iconBgColorValue && `.wp-block-navigation__responsive-container-open { background-color: ${ iconBgColorValue } !important; }`,
			iconColorValue && `.wp-block-navigation__responsive-container-open svg { fill: ${ iconColorValue } !important; }`,
		].filter( Boolean ).join( '\n' );

		useStyleOverride( canvasToggleCss ? { css: canvasToggleCss } : {} );

		return (
			<>
				<BlockEdit { ...props } />
				<InspectorControls group="settings">
					<PanelBody
						title={ __( 'Mobile Menu (Retired)', 'ollie-menu-designer' ) }
						initialOpen={ !! mobileMenuSlug }
					>
						<MoveToOverlayNotice
							mobileMenuSlug={ mobileMenuSlug }
							setAttributes={ setAttributes }
						/>
						<MenuDesignerGuide />
						<TemplateSelector
							value={ mobileMenuSlug }
							onChange={ ( value ) =>
								setAttributes( { mobileMenuSlug: value } )
							}
							templateArea="menu"
							label={ __(
								'Mobile Menu',
								'ollie-menu-designer'
							) }
							help={
								isResolving ? (
									__( 'Loading templates...', 'ollie-menu-designer' )
								) : hasTemplates ? (
									createInterpolateElement(
										__( 'Select a menu to use as the mobile menu or <create>create a new one</create> in the <editor>Site Editor</editor>.', 'ollie-menu-designer' ),
										{
											create: (
												<a
													href="#"
													onClick={ ( e ) => {
														e.preventDefault();
														if ( ! isCreating ) {
															createMobileMenuTemplate();
														}
													} }
													style={{
														textDecoration: 'underline',
														cursor: isCreating ? 'default' : 'pointer',
														opacity: isCreating ? 0.6 : 1
													}}
												/>
											),
											editor: (
												<a
													href={ `${window.menuDesignerData.adminUrl}site-editor.php?postType=wp_template_part&categoryId=menu` }
													target="_blank"
													rel="noreferrer"
													style={{ textDecoration: 'underline' }}
												/>
											),
										}
									)
								) : (
									createInterpolateElement(
										__( 'No menus found. <a>Create your first menu</a>.', 'ollie-menu-designer' ),
										{
											a: (
												<a
													href="#"
													onClick={ ( e ) => {
														e.preventDefault();
														if ( ! isCreating ) {
															createMobileMenuTemplate();
														}
													} }
													style={{
														textDecoration: 'underline',
														cursor: isCreating ? 'default' : 'pointer',
														opacity: isCreating ? 0.6 : 1
													}}
												/>
											),
										}
									)
								)
							}
							previewBackgroundColor={ mobileMenuBackgroundColor }
						/>
					</PanelBody>
				</InspectorControls>
				<OverlayPanelControls
					isSelected={ props.isSelected }
					attributes={ attributes }
					setAttributes={ setAttributes }
				/>
				<InspectorControls group="color">
					<MobileMenuColorControls
						attributes={ attributes }
						setAttributes={ setAttributes }
						clientId={ props.clientId }
					/>
				</InspectorControls>
			</>
		);
	};
}, 'withMobileMenuControls' );

/**
 * Add the mobile menu attributes to the navigation block
 */
const addMobileMenuAttribute = ( settings, name ) => {
	if ( name !== 'core/navigation' ) {
		return settings;
	}

	return {
		...settings,
		attributes: {
			...settings.attributes,
			mobileMenuSlug: {
				type: 'string',
				default: '',
			},
			mobileMenuBackgroundColor: {
				type: 'string',
				default: '',
			},
			customMobileMenuBackgroundColor: {
				type: 'string',
				default: '',
			},
			mobileIconBackgroundColor: {
				type: 'string',
				default: '',
			},
			customMobileIconBackgroundColor: {
				type: 'string',
				default: '',
			},
			mobileIconColor: {
				type: 'string',
				default: '',
			},
			customMobileIconColor: {
				type: 'string',
				default: '',
			},
			mobileMenuBreakpointEnabled: {
				type: 'boolean',
				default: false,
			},
			mobileMenuBreakpoint: {
				type: 'number',
				default: 600,
			},
		},
	};
};

// Add filters
addFilter(
	'blocks.registerBlockType',
	'menu-designer/add-mobile-menu-attribute',
	addMobileMenuAttribute
);

addFilter(
	'editor.BlockEdit',
	'menu-designer/with-mobile-menu-controls',
	withMobileMenuControls
);

// Core's Overlay panel calls it the overlay; people moving over from
// Menu Designer know it as the mobile menu. Just the wording, through
// core's own strings (matched in English, whatever the site's language),
// and only while a Navigation block is selected: "Overlay" is also the
// Cover block's color setting. The selection comes from the block itself
// (selectedNavigations), since an editor may keep its own store.
const MOBILE_MENU_WORDING = {
	Overlay: __( 'Mobile Menu', 'ollie-menu-designer' ),
	'Overlay Visibility': __( 'Mobile Menu Visibility', 'ollie-menu-designer' ),
	'Configure overlay visibility': __(
		'Configure mobile menu visibility',
		'ollie-menu-designer'
	),
	'Collapses the navigation options in a menu icon opening an overlay.': __(
		'Collapses the navigation options in a menu icon opening a mobile menu.',
		'ollie-menu-designer'
	),
	'Configure the visual appearance of the button that toggles the overlay menu.':
		__(
			'Configure the visual appearance of the button that toggles the mobile menu.',
			'ollie-menu-designer'
		),
	'Overlay template': __( 'Mobile menu template', 'ollie-menu-designer' ),
	'Select an overlay for navigation.': __(
		'Select a mobile menu for navigation.',
		'ollie-menu-designer'
	),
	'An overlay template allows you to customize the appearance of the dialog that opens when the menu button is pressed.':
		__(
			'A mobile menu template allows you to customize the appearance of the menu that opens when the menu button is pressed.',
			'ollie-menu-designer'
		),
	'Create overlay': __( 'Create mobile menu', 'ollie-menu-designer' ),
	'Create new overlay template': __(
		'Create new mobile menu template',
		'ollie-menu-designer'
	),
	'Edit overlay': __( 'Edit mobile menu', 'ollie-menu-designer' ),
	/* translators: %s: the mobile menu template's name. */
	'Edit overlay: %s': __( 'Edit mobile menu: %s', 'ollie-menu-designer' ),
	'No overlays found.': __( 'No mobile menus found.', 'ollie-menu-designer' ),
	'An error occurred while creating the overlay.': __(
		'An error occurred while creating the mobile menu.',
		'ollie-menu-designer'
	),
	'The selected overlay template part is missing or has been deleted. <clearButton>Reset to default overlay</clearButton> or <createButton>create a new overlay</createButton>.':
		__(
			'The selected mobile menu template is missing or has been deleted. <clearButton>Reset to the default mobile menu</clearButton> or <createButton>create a new mobile menu</createButton>.',
			'ollie-menu-designer'
		),
};

addFilter(
	'i18n.gettext_default',
	'menu-designer/mobile-menu-wording',
	( translation, text ) =>
		selectedNavigations.size && Object.hasOwn( MOBILE_MENU_WORDING, text )
			? MOBILE_MENU_WORDING[ text ]
			: translation
);
