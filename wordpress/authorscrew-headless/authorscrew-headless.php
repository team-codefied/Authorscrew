<?php
/**
 * Plugin Name:       AuthorScrew Headless
 * Description:       Connects this WordPress site to the AuthorScrew website: refreshes the website when content changes, exposes SEO fields to it and sends visitors of this CMS to the real article.
 * Version:           1.0.0
 * Requires at least: 6.0
 * Requires PHP:      7.4
 * Author:            Authors Crew
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

const ACH_OPTION = 'authorscrew_headless';
const ACH_STATUS = 'authorscrew_headless_last';

/** Settings from the admin screen; wp-config.php constants take priority. */
function ach_settings() {
	$saved = wp_parse_args(
		(array) get_option( ACH_OPTION, array() ),
		array(
			'url'      => 'https://authorscrew.com',
			'secret'   => '',
			'redirect' => 0,
		)
	);
	if ( defined( 'AUTHORSCREW_FRONTEND_URL' ) ) {
		$saved['url'] = AUTHORSCREW_FRONTEND_URL;
	}
	if ( defined( 'AUTHORSCREW_REVALIDATE_SECRET' ) ) {
		$saved['secret'] = AUTHORSCREW_REVALIDATE_SECRET;
	}
	$saved['url'] = untrailingslashit( $saved['url'] );
	return $saved;
}

/* ------------------------------------------------------------------ Webhook */

/** Remember that something public changed; one request is sent after WordPress has saved everything. */
function ach_queue( $event ) {
	static $hooked = false;
	$GLOBALS['ach_events'][ $event ] = true;
	if ( ! $hooked ) {
		$hooked = true;
		add_action( 'shutdown', 'ach_send' );
	}
}

function ach_send( $manual = false ) {
	$s      = ach_settings();
	$events = implode( ',', array_keys( isset( $GLOBALS['ach_events'] ) ? $GLOBALS['ach_events'] : array() ) );
	if ( ! $s['url'] || ! $s['secret'] ) {
		return;
	}
	$response = wp_remote_post(
		$s['url'] . '/api/revalidate',
		array(
			'timeout' => 10,
			'headers' => array(
				'Content-Type'     => 'application/json',
				'x-webhook-secret' => $s['secret'],
			),
			'body'    => wp_json_encode( array( 'event' => $events ? $events : 'manual' ) ),
		)
	);
	$result   = is_wp_error( $response )
		? 'Failed: ' . $response->get_error_message()
		: ( 200 === wp_remote_retrieve_response_code( $response ) ? 'Success' : 'Failed: the website answered ' . wp_remote_retrieve_response_code( $response ) );
	update_option( ACH_STATUS, current_time( 'mysql' ) . ' - ' . $result, false );
}

// Publish, scheduled publish, update, unpublish and move to trash all pass through here.
add_action(
	'transition_post_status',
	function ( $new, $old, $post ) {
		if ( 'post' === $post->post_type && ( 'publish' === $new || 'publish' === $old ) ) {
			ach_queue( 'post-' . ( 'publish' === $new ? ( 'publish' === $old ? 'updated' : 'published' ) : 'removed' ) );
		}
	},
	10,
	3
);
add_action(
	'before_delete_post',
	function ( $id ) {
		if ( 'post' === get_post_type( $id ) && 'trash' !== get_post_status( $id ) ) {
			ach_queue( 'post-deleted' );
		}
	}
);
// Featured image or SEO fields changed on a published post without the post itself being saved.
foreach ( array( 'added_post_meta', 'updated_post_meta', 'deleted_post_meta' ) as $ach_hook ) {
	add_action(
		$ach_hook,
		function ( $meta_id, $post_id, $key ) {
			if ( ( '_thumbnail_id' === $key || 0 === strpos( $key, 'rank_math_' ) || 0 === strpos( $key, '_yoast_wpseo_' ) )
				&& 'post' === get_post_type( $post_id ) && 'publish' === get_post_status( $post_id ) ) {
				ach_queue( 'post-meta' );
			}
		},
		10,
		3
	);
}
foreach ( array( 'created_term', 'edited_term', 'delete_term' ) as $ach_hook ) {
	add_action(
		$ach_hook,
		function () {
			ach_queue( 'terms' );
		}
	);
}
add_action(
	'profile_update',
	function () {
		ach_queue( 'author' );
	}
);
add_action(
	'attachment_updated',
	function () {
		ach_queue( 'media' );
	}
);

/* --------------------------------------------------------------- SEO fields */

function ach_seo_field( $post ) {
	$id   = (int) $post['id'];
	$meta = function ( $key ) use ( $id ) {
		return (string) get_post_meta( $id, $key, true );
	};
	$rank = defined( 'RANK_MATH_VERSION' );
	if ( ! $rank && ! defined( 'WPSEO_VERSION' ) ) {
		return null;
	}

	$title       = $rank ? $meta( 'rank_math_title' ) : $meta( '_yoast_wpseo_title' );
	$description = $rank ? $meta( 'rank_math_description' ) : $meta( '_yoast_wpseo_metadesc' );

	// Turn templates such as %title% into text.
	$expand = function ( $text ) use ( $rank, $id ) {
		if ( '' === $text || false === strpos( $text, '%' ) ) {
			return $text;
		}
		if ( $rank && class_exists( '\RankMath\Helper' ) ) {
			return \RankMath\Helper::replace_vars( $text, get_post( $id ) );
		}
		if ( ! $rank && function_exists( 'wpseo_replace_vars' ) ) {
			return wpseo_replace_vars( $text, get_post( $id ) );
		}
		return '';
	};
	$robots = get_post_meta( $id, 'rank_math_robots', true );

	return array(
		// Drop a trailing "- Site name": the website adds its own.
		'title'       => trim( preg_replace( '/\s*[-–—|]\s*' . preg_quote( get_bloginfo( 'name' ), '/' ) . '\s*$/iu', '', $expand( $title ) ) ),
		'description' => $expand( $description ),
		'canonical'   => $rank ? $meta( 'rank_math_canonical_url' ) : $meta( '_yoast_wpseo_canonical' ),
		'image'       => $rank ? $meta( 'rank_math_facebook_image' ) : $meta( '_yoast_wpseo_opengraph-image' ),
		'noindex'     => $rank ? ( is_array( $robots ) && in_array( 'noindex', $robots, true ) ) : '1' === $meta( '_yoast_wpseo_meta-robots-noindex' ),
	);
}

add_action(
	'rest_api_init',
	function () {
		register_rest_field(
			'post',
			'authorscrew_seo',
			array(
				'get_callback' => 'ach_seo_field',
				'schema'       => array(
					'type'    => array( 'object', 'null' ),
					'context' => array( 'view' ),
				),
			)
		);
	}
);

// The website does its own caching, so the API must always return fresh data.
add_filter(
	'rest_post_dispatch',
	function ( $response, $server, $request ) {
		if ( 'GET' === $request->get_method() && 0 === strpos( $request->get_route(), '/wp/v2/' ) && ! is_user_logged_in() ) {
			$response->header( 'Cache-Control', 'no-cache, max-age=0' );
		}
		return $response;
	},
	10,
	3
);

/* ------------------------------------------------- Send visitors to website */

add_action(
	'template_redirect',
	function () {
		$s = ach_settings();
		if ( ! $s['redirect'] || ! $s['url'] || is_user_logged_in() || is_preview() || is_feed() || is_robots() ) {
			return;
		}
		$path = '/blog';
		if ( is_singular( 'post' ) ) {
			$path .= '/' . get_post_field( 'post_name', get_queried_object_id() );
		} elseif ( is_category() ) {
			$path .= '/category/' . get_queried_object()->slug;
		} elseif ( is_tag() ) {
			$path .= '/tag/' . get_queried_object()->slug;
		}
		wp_redirect( $s['url'] . $path, 301 ); // phpcs:ignore WordPress.Security.SafeRedirect -- the website is a different domain.
		exit;
	}
);

// "View post" and "Preview on site" links in the dashboard open the public website.
add_filter(
	'post_link',
	function ( $link, $post ) {
		$s = ach_settings();
		return ( is_admin() && 'publish' === $post->post_status && $s['url'] ) ? $s['url'] . '/blog/' . $post->post_name : $link;
	},
	10,
	2
);

/* ----------------------------------------------------------------- Settings */

add_action(
	'admin_init',
	function () {
		register_setting(
			ACH_OPTION,
			ACH_OPTION,
			array(
				'sanitize_callback' => function ( $in ) {
					$old = (array) get_option( ACH_OPTION, array() );
					$secret = isset( $in['secret'] ) ? trim( sanitize_text_field( $in['secret'] ) ) : '';
					return array(
						'url'      => esc_url_raw( trim( isset( $in['url'] ) ? $in['url'] : '' ) ),
						// An empty box keeps the saved secret.
						'secret'   => $secret ? $secret : ( isset( $old['secret'] ) ? $old['secret'] : '' ),
						'redirect' => empty( $in['redirect'] ) ? 0 : 1,
					);
				},
			)
		);
	}
);

add_action(
	'admin_menu',
	function () {
		add_options_page( 'AuthorScrew Headless', 'AuthorScrew Headless', 'manage_options', ACH_OPTION, 'ach_settings_page' );
	}
);

function ach_settings_page() {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}
	if ( isset( $_POST['ach_test'] ) && check_admin_referer( 'ach_test' ) ) {
		ach_send( true );
	}
	$s = ach_settings();
	?>
	<div class="wrap">
		<h1>AuthorScrew Headless</h1>
		<form method="post" action="options.php">
			<?php settings_fields( ACH_OPTION ); ?>
			<table class="form-table" role="presentation">
				<tr>
					<th scope="row"><label for="ach-url">Website address</label></th>
					<td><input id="ach-url" class="regular-text" type="url" name="<?php echo esc_attr( ACH_OPTION ); ?>[url]" value="<?php echo esc_attr( $s['url'] ); ?>"></td>
				</tr>
				<tr>
					<th scope="row"><label for="ach-secret">Webhook secret</label></th>
					<td>
						<input id="ach-secret" class="regular-text" type="password" autocomplete="new-password" name="<?php echo esc_attr( ACH_OPTION ); ?>[secret]" placeholder="<?php echo $s['secret'] ? 'Saved. Leave empty to keep it.' : 'Same value as WORDPRESS_WEBHOOK_SECRET'; ?>">
						<p class="description">Must match <code>WORDPRESS_WEBHOOK_SECRET</code> on the website.</p>
					</td>
				</tr>
				<tr>
					<th scope="row">Visitors to this CMS</th>
					<td><label><input type="checkbox" name="<?php echo esc_attr( ACH_OPTION ); ?>[redirect]" value="1" <?php checked( $s['redirect'], 1 ); ?>> Redirect them to the website (turn on once the website blog is live)</label></td>
				</tr>
			</table>
			<?php submit_button(); ?>
		</form>
		<hr>
		<h2>Connection test</h2>
		<p><strong>Last refresh:</strong> <?php echo esc_html( get_option( ACH_STATUS, 'Never' ) ); ?></p>
		<form method="post">
			<?php wp_nonce_field( 'ach_test' ); ?>
			<?php submit_button( 'Refresh website now', 'secondary', 'ach_test', false ); ?>
		</form>
	</div>
	<?php
}
