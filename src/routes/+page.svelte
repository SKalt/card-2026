<script lang="ts">
	import { onMount } from 'svelte';
	import { colorizeScene, initSnowCounts, TextMatrix, Uint8Matrix } from '#lib';
	import treeSource from '#lib/assets/tree.txt?raw';

	const INITIAL_COLS = 80;
	const INITIAL_ROWS = Math.max(1, Math.ceil(INITIAL_COLS / 2));
	const BG_ROW_RATIO = 0.8;
	const BG_DENSITY = 0.05;
	const FG_DENSITY = 0.01;
	const backgroundRows = (rows: number) => Math.max(1, Math.floor(rows * BG_ROW_RATIO));

	const treeLines = treeSource.replaceAll('\r\n', '\n').split('\n');
	while (treeLines.length > 0 && treeLines[0].trim() === '') treeLines.shift();
	while (treeLines.length > 0 && treeLines[treeLines.length - 1].trim() === '') treeLines.pop();
	const treeCols = Math.max(...treeLines.map((line) => line.length));

	let cols = $state(INITIAL_COLS);
	let rows = $state(INITIAL_ROWS);
	let bgMat = $state(initSnowCounts(INITIAL_COLS, backgroundRows(INITIAL_ROWS), BG_DENSITY));
	let fgMat = $state(initSnowCounts(INITIAL_COLS, INITIAL_ROWS, FG_DENSITY));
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
		fgMat.toAsterisks(output);
		return output.toString();
	};

	const resizeMatrix = (
		source: Uint8Matrix,
		cols: number,
		rows: number,
		density: number
	): Uint8Matrix => {
		const target = initSnowCounts(cols, rows, density);
		const copyCols = Math.min(source.cols, cols);
		const copyRows = Math.min(source.rows, rows);

		for (let row = 0; row < copyRows; row++) {
			for (let col = 0; col < copyCols; col++) {
				target.set(col, row, source.get(col, row));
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
			const nextBgMat = resizeMatrix(bgMat, nextCols, nextBgRows, BG_DENSITY);
			const nextFgMat = resizeMatrix(fgMat, nextCols, nextRows, FG_DENSITY);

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
			bgMat.transitionIndependently(0.3, 0.7);
			fgMat.transitionIndependently(0.1, 0.3);
			scene = render();
		}, 300);

		return () => {
			resizeObserver.disconnect();
			clearInterval(interval);
		};
	});
</script>

<main>
    <h1>Happy holidays from Philadelphia, PA!</h1>
	<figure bind:this={fig} style="max-width:80vw; max-height: 80vh;">
		<pre role="img" aria-label="ASCII art of a pine tree amid falling snow.">{@html colorizeScene(
				scene
			)}</pre>
	</figure>
	<!-- <div style="position: absolute; top: 0; right:0">{output.cols}x{output.rows}</div> -->
</main>

<style>
	:global(:root) {
		color-scheme: light dark;
		--page-bg: #fdfdfd;
		--page-fg: #16181d;
		--fg-snow: #3b82f6;
		--bg-snow: #9bb7c9;
		--bark: #8b5e34;
		--tree-main: #2f855a;
	}

	@media (prefers-color-scheme: dark) {
		:global(:root) {
			--page-bg: #0b1026;
			--page-fg: #e6edf7;
			--fg-snow: #d6ecff;
			--bg-snow: #7897ad;
			--bark: #c08a5a;
			--tree-main: #4fbf7a;
		}
	}

	:global(body) {
		margin: 0;
		background: var(--page-bg);
		color: var(--page-fg);
	}

	main {
		width: 100vw;
		display: flex;
		flex-direction: column;
		align-items: center;
	}
	figcaption {
	   width: 100%;
		display: flex;
	justify-content: center;
	}

	pre {
		font-variant-ligatures: none;
		padding: 2em;
		border: 1px solid red;
	}
	pre :global(.fg-snow) {
		color: var(--fg-snow);
	}
	pre :global(.bg-snow) {
		color: var(--bg-snow);
	}
	pre :global(.bark) {
		color: var(--bark);
	}
	pre :global(.tree-main) {
		color: var(--tree-main);
	}
</style>
