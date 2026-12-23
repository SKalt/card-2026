// place files you want to import through the `#lib` alias in this folder.

export class TextMatrix {
	readonly mat: string[][];

	constructor(
		readonly cols: number,
		readonly rows: number
	) {
		this.mat = Array.from({ length: rows }, () => Array<string>(cols).fill(' '));
	}

	set(col: number, row: number, char: string): void {
		if (col < 0 || col >= this.cols || row < 0 || row >= this.rows) return;
		this.mat[row][col] = char;
	}

	clear(): void {
		for (const row of this.mat) row.fill(' ');
	}

	toString(): string {
		return this.mat.map((line) => line.join('')).join('\n');
	}
}

export interface ColorRun {
	text: string;
	className: string;
}

const SCENE_CLASS_BY_CHAR: Record<string, string> = {
	'*': 'fg-snow',
	'.': 'bg-snow',
	'|': 'bark'
};

/**
 * Index range of the bottom tree row (`'TT'`), which is bark despite not
 * being made of `|`. Snow may cover part of it, so only tree characters are
 * considered when matching.
 */
const findBaseRange = (text: string): [number, number] | undefined => {
	let start = 0;
	let range: [number, number] | undefined;

	for (const line of text.split('\n')) {
		const treeChars = line.replace(/[\s*.]/g, '');
		if (treeChars.length > 0 && /^['T]+$/.test(treeChars)) {
			range = [start, start + line.length];
		}
		start += line.length + 1;
	}

	return range;
};

/** CSS class for a rendered scene character. Whitespace has no class. */
export const sceneClass = (char: string): string => {
	const className = SCENE_CLASS_BY_CHAR[char];
	if (className) return className;
	if (/\s/.test(char)) return '';
	return 'tree-main';
};

/** Group rendered text into maximal runs of characters with the same class. */
export const sceneRuns = (text: string): ColorRun[] => {
	const runs: ColorRun[] = [];
	const base = findBaseRange(text);

	for (let index = 0; index < text.length; index++) {
		const char = text[index];
		const isBase = base !== undefined && index >= base[0] && index < base[1];
		const className =
			isBase && char !== '*' && char !== '.' && !/\s/.test(char) ? 'bark' : sceneClass(char);
		const current = runs[runs.length - 1];

		if (current && current.className === className) current.text += char;
		else runs.push({ text: char, className });
	}

	return runs;
};

const escapeHtml = (text: string) =>
	text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/**
 * Post-process rendered scene text into colored HTML, wrapping each run of
 * characters and whitespace in a span.
 */
export const colorizeScene = (text: string): string =>
	sceneRuns(text)
		.map(({ text: run, className }) =>
			className
				? `<span class="${className}">${escapeHtml(run)}</span>`
				: `<span>${escapeHtml(run)}</span>`
		)
		.join('');

function n(cols: number, rows: number, density: number): number {
	return Math.ceil(cols * rows * density);
}

export class SparseMatrix {
	char: string;
	cols: number;
	rows: number;
	private xs: Uint8Array; // we don't support more than 256x256 rows x cols
	private ys: Uint8Array;
	private readonly density: number;
	private n: number;
	constructor(
		char: string,
		cols: number = 80,
		rows: number = 40,
		density: number,
		private readonly right: number,
		private readonly down: number
	) {
		this.char = char;
		this.density = density;
		this.right = right;
		this.down = down;

		this.cols = this.rows = this.n = 0;
		this.xs = this.ys = new Uint8Array(0);
		this.resize(cols, rows);
	}

	transition(random: () => number = Math.random) {
		for (let i = 0; i < this.n; i++) {
			this.xs[i] = (this.xs[i] + (random() <= this.right ? 1 : 0)) % this.cols;
			this.ys[i] = (this.ys[i] + (random() <= this.down ? 1 : 0)) % this.rows;
		}
	}
	private populateFrom(
		startIndex: number,
		cols: number = this.cols,
		rows: number = this.rows,
		random: () => number = Math.random
	) {
		for (let i = startIndex; i < this.n; i++) {
			const x = Math.floor(random() * cols);
			const y = Math.floor(random() * rows);
			this.xs[i] = x;
			this.ys[i] = y;
		}
	}
	resize(cols: number, rows: number) {
		const oldN = this.n;
		const oldCols = this.cols;
		const oldRows = this.rows;
		this.n = n(cols, rows, this.density);
		if (this.n > oldN) {
			// allocate more space
			const xs = new Uint8Array(this.n);
			const ys = new Uint8Array(this.n);
			for (let i = 0; i < this.n; i++) {
				xs[i] = this.xs[i];
				ys[i] = this.ys[i];
			}
			this.cols = cols;
			this.rows = rows;
			this.xs = xs;
			this.ys = ys;
			this.populateFrom(oldN);
			// ensure the newly-allocated flakes exist in the new rows x cols
			for (let i = oldN; i < this.n; i++) {
				if (this.ys[i] < oldRows) {
					this.xs[i] = (this.xs[i] % (cols - oldCols)) + oldCols;
				}
			}
		}
	}
	draw(target: TextMatrix | undefined) {
		target = target ?? new TextMatrix(this.cols, this.rows);
		for (let i = 0; i < this.n; i++) {
			target.set(this.xs[i], this.ys[i], this.char);
		}
	}
}
