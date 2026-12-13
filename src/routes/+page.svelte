<script lang="ts">
	import { onMount } from 'svelte';
	import { BitMatrix, initSnow, TextMatrix } from '#lib';
	import treeSource from '#lib/assets/tree.txt?raw';

	const INITIAL_COLS = 80;
	const INITIAL_ROWS = Math.max(1, Math.ceil(INITIAL_COLS / 2));
	const BG_ROW_RATIO = 0.8;
	const backgroundRows = (rows: number) => Math.max(1, Math.floor(rows * BG_ROW_RATIO));

	const treeLines = treeSource.replaceAll('\r\n', '\n').split('\n');
	while (treeLines.length > 0 && treeLines[0].trim() === '') treeLines.shift();
	while (treeLines.length > 0 && treeLines[treeLines.length - 1].trim() === '') treeLines.pop();
	const treeCols = Math.max(...treeLines.map((line) => line.length));

	let cols = $state(INITIAL_COLS);
	let rows = $state(INITIAL_ROWS);
	let bgMat = $state(initSnow(INITIAL_COLS, backgroundRows(INITIAL_ROWS), 0.1));
	let fgMat = $state(initSnow(INITIAL_COLS, INITIAL_ROWS, 0.01));
	let output = $derived(new TextMatrix(cols, rows));
	let fig: HTMLElement;

	const drawTree = () => {
		const left = Math.max(0, Math.floor((cols - treeCols) / 2));
		const bottomMargin = Math.floor(rows * 0.1);
		const top = Math.max(0, rows - treeLines.length - bottomMargin);

		for (let row = 0; row < treeLines.length; row++) {
			const line = treeLines[row];

			for (let col = 0; col < line.length; col++) {
				if (line[col] === ' ') continue;
				output.set(left + col, top + row, line[col]);
			}
		}
	};

	const render = () => {
		output.clear();
		bgMat.toPeriods(output);
		drawTree();
		fgMat.toAsterixes(output);
		return output.toString();
	};

	const resizeMatrix = (
		source: BitMatrix,
		cols: number,
		rows: number,
		density: number
	): BitMatrix => {
		const target = initSnow(cols, rows, density);
		const copyCols = Math.min(source.cols, cols);
		const copyRows = Math.min(source.rows, rows);

		for (let row = 0; row < copyRows; row++) {
			for (let col = 0; col < copyCols; col++) {
				target.setBit(col, row, source.getBit(col, row) ? 1 : 0);
			}
		}

		return target;
	};

	let scene = $state(render());

	onMount(() => {
		const updateSize = () => {
			const el = document.documentElement;
			const style = getComputedStyle(el);
			const rem = parseFloat(style.fontSize) || 16;
			const width = el.clientWidth;
			const height = el.clientHeight;
			const nextRows = Math.max(1, Math.floor((height * 0.8) / rem));
			const nextCols = Math.max(1, Math.floor((width * 0.8 * 2) / rem));

			if (nextCols === cols && nextRows === rows) return;

			const nextBgRows = backgroundRows(nextRows);
			const nextBgMat = resizeMatrix(bgMat, nextCols, nextBgRows, 0.1);
			const nextFgMat = resizeMatrix(fgMat, nextCols, nextRows, 0.01);

			cols = nextCols;
			rows = nextRows;
			bgMat = nextBgMat;
			fgMat = nextFgMat;
			scene = render();
		};

		const resizeObserver = new ResizeObserver(updateSize);
		resizeObserver.observe(fig);
		updateSize();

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
	<pre role="img">{scene}</pre>
</figure>
<div style="position: absolute; top: 0; right:0">{output.cols}x{output.rows}</div>

<style>
	pre {
		font-variant-ligatures: none;
	}
</style>
