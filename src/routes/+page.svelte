<script lang="ts">
	import { onMount } from 'svelte';
	import { initSnow, TextMatrix } from '#lib';

	let cols = $state(80);
	let rows = $state(Math.max(1, Math.ceil(cols / 2)));
	let bgMat = $derived(initSnow(cols * 2, cols * 2, 0.2));
	let fgMat = $derived(initSnow(cols, rows, 0.01));
	let output = $derived(new TextMatrix(cols, rows));
	let fig: HTMLElement;

	const render = () => {
		output.clear();
		bgMat.toBraille(output);
		fgMat.toAsterixes(output);
		return output.toString();
	};

	let scene = $state(render());

	onMount(() => {
		const updateCols = () => {
		    const el = document.documentElement
		    const style = getComputedStyle(el)
			const rem = parseFloat(style.fontSize) || 16;
			const width = el.clientWidth
			const height = el.clientHeight
			console.log({width, height})
			rows = Math.max(1, Math.floor(height * .8 / rem));
			cols = Math.max(1, Math.floor(width *.8 * 2 / rem));

			scene = render();
		};

		const resizeObserver = new ResizeObserver(updateCols);
		resizeObserver.observe(fig);
		updateCols();

		const interval = setInterval(() => {
			bgMat.transition([0.3, 0.3, 0.7]);
			fgMat.transition([0.1, 0.1, 0.3]);
			scene = render();
		}, 300);

		return () => {
			resizeObserver.disconnect();
			clearInterval(interval);
		};
	});
</script>

<figure bind:this={fig} style="max-width:80vw; max-height: 80vh;">
	<figcaption>snow.</figcaption>
	<pre  role="img">{scene}</pre>
</figure>
<div style="position: absolute; top: 0; right:0">{output.cols}x{output.rows}</div>
