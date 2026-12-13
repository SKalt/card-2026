<script lang="ts">
	import favicon from '#lib/assets/favicon.svg';
	import faviconPng from '#lib/assets/favicon.png';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} type="image/svg+xml" sizes="any" />
	<link rel="icon" href={faviconPng} type="image/png" sizes="64x64" />
</svelte:head>

{@render children()}
