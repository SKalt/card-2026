// place files you want to import through the `#lib` alias in this folder.

/** 0-255 unsigned integer representing a 2-col-by-4-row braille character. */
type Byte = number;
// translate a 2-col by 4-row
export const toBraille = (byte: Byte) => String.fromCharCode(byte + 0x2800);

export type AllowedXTransition = -2 | -1 | 0 | 1 | 2;
export type AllowedYTransition = -1 | 0 | 1;
/** Probabilities of moving x by -1, moving x by +1, and moving y by +1. */
export type TransitionMatrix = [number, number, number];
export interface Transition {
	x: AllowedXTransition;
	y: AllowedYTransition;
}

export function getTransition(
	matrix: TransitionMatrix,
	randomX = Math.random(),
	randomY = Math.random()
): Transition {
	const x: AllowedXTransition =
		matrix[0] >= randomX ? (matrix[1] + matrix[0] >= randomX ? 1 : -1) : 0;
	const y: AllowedYTransition = matrix[2] >= randomY ? 1 : 0;
	return { x, y };
}

const wrap = (value: number, modulus: number) => ((value % modulus) + modulus) % modulus;

/** Bit position, within a braille byte, of each dot in a 2-col by 4-row cell. */
const BRAILLE_DOT_BITS = [
	[0, 3],
	[1, 4],
	[2, 5],
	[6, 7]
] as const;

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

export class BitMatrix {
	mat: Uint8Array;
	/**
	 *
	 * @param cols
	 * @param rows
	 * @param density Initial fraction of set bits, used when replenishing snow that leaves the matrix.
	 */
	constructor(
		readonly cols: number,
		readonly rows: number,
		readonly density = 0
	) {
		this.mat = new Uint8Array(Math.ceil((cols * rows) / 8)).fill(0);
	}

	getBit(col: number, row: number): number {
		const i = row * this.cols + col;
		return (this.mat[Math.floor(i / 8)] >> (i % 8)) & 1;
	}

	setBit(col: number, row: number, value: 0 | 1 = 1): void {
		const i = row * this.cols + col;
		const byte = Math.floor(i / 8);
		const mask = 1 << (i % 8);
		this.mat[byte] = value ? this.mat[byte] | mask : this.mat[byte] & ~mask;
	}

	/** Move all set bits by (dx, dy), wrapping at the edges. Mutates this matrix. */
	shift(dx: number, dy: number): void {
		if (this.cols === 0 || this.rows === 0) return;

		const shiftX = Math.trunc(dx);
		const shiftY = Math.trunc(dy);
		const source = this.mat.slice();
		this.mat.fill(0);

		for (let row = 0; row < this.rows; row++) {
			const destinationRow = wrap(row + shiftY, this.rows);

			for (let col = 0; col < this.cols; col++) {
				const sourceIndex = row * this.cols + col;
				const bit = (source[Math.floor(sourceIndex / 8)] >> (sourceIndex % 8)) & 1;
				if (bit === 0) continue;

				const destinationCol = wrap(col + shiftX, this.cols);
				const destinationIndex = destinationRow * this.cols + destinationCol;
				this.mat[Math.floor(destinationIndex / 8)] |= 1 << (destinationIndex % 8);
			}
		}
	}

	/** Advance this matrix one step according to a snowfall transition matrix. */
	transition(matrix: TransitionMatrix, randomX = Math.random(), randomY = Math.random()): void {
		const { x, y } = getTransition(matrix, randomX, randomY);
		this.shift(x, y);
	}

	/**
	 * Advance every set bit independently using per-bit transition masks.
	 *
	 * A set bit at (col, row) moves to (col + 1, row) when `right` is set at
	 * (col, row), and to (col, row + 1) when `down` is set there. When both
	 * masks are set the bit is copied to both destinations; when neither is
	 * set it stays in place.
	 *
	 * Bits that move past the right or bottom edge are not wrapped. Instead,
	 * they are replaced at random empty cells, up to the matrix's initial
	 * density. Mutates this matrix.
	 */
	transitionWithMasks(right: BitMatrix, down: BitMatrix, random: () => number = Math.random): void {
		if (
			right.cols !== this.cols ||
			right.rows !== this.rows ||
			down.cols !== this.cols ||
			down.rows !== this.rows
		) {
			throw new Error('Transition masks must match the matrix dimensions');
		}
		if (this.cols === 0 || this.rows === 0) return;

		const source = this.mat.slice();
		this.mat.fill(0);
		let fallen = 0;

		for (let row = 0; row < this.rows; row++) {
			for (let col = 0; col < this.cols; col++) {
				const index = row * this.cols + col;
				const bit = (source[Math.floor(index / 8)] >> (index % 8)) & 1;
				if (bit === 0) continue;

				const movesRight = right.getBit(col, row);
				const movesDown = down.getBit(col, row);

				if (!movesRight && !movesDown) {
					this.setBit(col, row);
					continue;
				}

				let fellOff = false;
				if (movesRight) {
					if (col + 1 < this.cols) this.setBit(col + 1, row);
					else fellOff = true;
				}
				if (movesDown) {
					if (row + 1 < this.rows) this.setBit(col, row + 1);
					else fellOff = true;
				}
				if (fellOff) fallen++;
			}
		}

		// Re-seed at random empty cells rather than wrapping snow around the edges.
		const total = this.cols * this.rows;
		const target = Math.min(total, Math.max(0, Math.round(this.density * total)));
		const replacements = Math.min(fallen, Math.max(0, target - this.countBits()));

		for (let i = 0; i < replacements; i++) this.setRandomEmptyBit(random);
	}

	/**
	 * Generate right and down transition masks for every bit, then advance
	 * each set bit independently.
	 */
	transitionIndependently(
		rightChance: number,
		downChance: number,
		random: () => number = Math.random
	): void {
		this.transitionWithMasks(
			initSnow(this.cols, this.rows, rightChance, random),
			initSnow(this.cols, this.rows, downChance, random),
			random
		);
	}

	private countBits(): number {
		let count = 0;
		for (let row = 0; row < this.rows; row++) {
			for (let col = 0; col < this.cols; col++) {
				if (this.getBit(col, row)) count++;
			}
		}
		return count;
	}

	/** Set a random empty cell, scanning forward if the chosen cell is occupied. */
	private setRandomEmptyBit(random: () => number): void {
		const total = this.cols * this.rows;
		if (total === 0) return;

		const start = Math.floor(random() * total);
		for (let offset = 0; offset < total; offset++) {
			const index = (start + offset) % total;
			const col = index % this.cols;
			const row = Math.floor(index / this.cols);
			if (this.getBit(col, row) === 0) {
				this.setBit(col, row);
				return;
			}
		}
	}

	/** return a copy of this cols x rows bit matrix swizzled as in 2-col by 4-row chunks */
	swizzleBraille(): Uint8Array {
		const blockCols = Math.ceil(this.cols / 2);
		const blockRows = Math.ceil(this.rows / 4);
		const result = new Uint8Array(blockCols * blockRows).fill(0);

		for (let blockRow = 0; blockRow < blockRows; blockRow++) {
			for (let blockCol = 0; blockCol < blockCols; blockCol++) {
				const block = blockRow * blockCols + blockCol;

				for (let row = 0; row < 4; row++) {
					const sourceRow = blockRow * 4 + row;
					if (sourceRow >= this.rows) continue;

					for (let col = 0; col < 2; col++) {
						const sourceCol = blockCol * 2 + col;
						if (sourceCol >= this.cols) continue;

						const bit = block * 8 + BRAILLE_DOT_BITS[row][col];
						result[Math.floor(bit / 8)] |= this.getBit(sourceCol, sourceRow) << (bit % 8);
					}
				}
			}
		}

		return result;
	}

	toBraille(): string;
	toBraille(output: TextMatrix): TextMatrix;
	toBraille(output?: TextMatrix): string | TextMatrix {
		const bytes = this.swizzleBraille();
		const blockCols = Math.ceil(this.cols / 2);
		const blockRows = Math.ceil(this.rows / 4);
		const target = output ?? new TextMatrix(blockCols, blockRows);
		for (let blockRow = 0; blockRow < blockRows; blockRow++) {
			for (let blockCol = 0; blockCol < blockCols; blockCol++) {
				const byte = bytes[blockRow * blockCols + blockCol];
				// When compositing into a shared buffer, blank cells are transparent.
				if (byte === 0 && output) continue;
				target.set(blockCol, blockRow, toBraille(byte));
			}
		}

		return output ?? target.toString();
	}

	toAsterixes(): string;
	toAsterixes(output: TextMatrix): TextMatrix;
	toAsterixes(output?: TextMatrix): string | TextMatrix {
		const target = output ?? new TextMatrix(this.cols, this.rows);

		for (let row = 0; row < this.rows; row++) {
			for (let col = 0; col < this.cols; col++) {
				if (this.getBit(col, row) === 0) continue;
				target.set(col, row, '*');
			}
		}

		return output ?? target.toString();
	}

	toPeriods(): string;
	toPeriods(output: TextMatrix): TextMatrix;
	toPeriods(output?: TextMatrix): string | TextMatrix {
		const target = output ?? new TextMatrix(this.cols, this.rows);

		for (let row = 0; row < this.rows; row++) {
			for (let col = 0; col < this.cols; col++) {
				if (this.getBit(col, row) === 0) continue;
				target.set(col, row, '.');
			}
		}

		return output ?? target.toString();
	}

	toVerticalSubcells(): string;
	toVerticalSubcells(output: TextMatrix): TextMatrix;
	toVerticalSubcells(output?: TextMatrix): string | TextMatrix {
		const textRows = Math.ceil(this.rows / 2);
		const target = output ?? new TextMatrix(this.cols, textRows);

		for (let row = 0; row < textRows; row++) {
			for (let col = 0; col < this.cols; col++) {
				const top = this.getBit(col, row * 2);
				const bottom = row * 2 + 1 < this.rows ? this.getBit(col, row * 2 + 1) : 0;
				const char = top ? (bottom ? ':' : "'") : bottom ? '.' : ' ';
				if (char === ' ') continue;
				target.set(col, row, char);
			}
		}

		return output ?? target.toString();
	}
}

/**
 * A cols-by-rows matrix where each cell stores a count of snowflakes.
 *
 * Counts are stored as `Uint8` values, so each cell can hold 0-255 flakes.
 * Transitions never create or destroy flakes: flakes that leave an edge wrap
 * to the opposite edge, keeping the total count constant.
 */
export class Uint8Matrix {
	readonly cols: number;
	readonly rows: number;
	readonly mat: Uint8Array;

	constructor(cols: number, rows: number) {
		this.cols = cols;
		this.rows = rows;
		this.mat = new Uint8Array(cols * rows);
	}

	get(col: number, row: number): number {
		return this.mat[row * this.cols + col];
	}

	set(col: number, row: number, value: number): void {
		this.mat[row * this.cols + col] = Math.max(0, Math.min(255, Math.trunc(value)));
	}

	clear(): void {
		this.mat.fill(0);
	}

	/** Total number of snowflakes in the matrix. */
	total(): number {
		let sum = 0;
		for (let index = 0; index < this.mat.length; index++) sum += this.mat[index];
		return sum;
	}

	/** Move every count by (dx, dy), wrapping at the edges. */
	shift(dx: number, dy: number): void {
		if (this.cols === 0 || this.rows === 0) return;

		const shiftX = Math.trunc(dx);
		const shiftY = Math.trunc(dy);
		const source = this.mat.slice();
		this.mat.fill(0);

		for (let row = 0; row < this.rows; row++) {
			const destinationRow = wrap(row + shiftY, this.rows);

			for (let col = 0; col < this.cols; col++) {
				const count = source[row * this.cols + col];
				if (count === 0) continue;

				const destinationCol = wrap(col + shiftX, this.cols);
				this.mat[destinationRow * this.cols + destinationCol] = count;
			}
		}
	}

	/** Advance every count one step according to a snowfall transition matrix. */
	transition(matrix: TransitionMatrix, randomX = Math.random(), randomY = Math.random()): void {
		const { x, y } = getTransition(matrix, randomX, randomY);
		this.shift(x, y);
	}

	/**
	 * Advance every cell using per-cell right and down transition masks.
	 *
	 * A cell's flakes move right when `right` is set and down when `down` is
	 * set. If both masks are set, the flakes are split between both
	 * destinations. Flakes that leave the right or bottom edge wrap around to
	 * the left or top edge, so the total count is unchanged.
	 */
	transitionWithMasks(right: BitMatrix, down: BitMatrix, random: () => number = Math.random): void {
		if (
			right.cols !== this.cols ||
			right.rows !== this.rows ||
			down.cols !== this.cols ||
			down.rows !== this.rows
		) {
			throw new Error('Transition masks must match the matrix dimensions');
		}
		if (this.cols === 0 || this.rows === 0) return;

		const total = this.cols * this.rows;
		const next = new Uint32Array(total);
		let spill = 0;

		for (let row = 0; row < this.rows; row++) {
			for (let col = 0; col < this.cols; col++) {
				const count = this.mat[row * this.cols + col];
				if (count === 0) continue;

				const movesRight = right.getBit(col, row);
				const movesDown = down.getBit(col, row);

				if (!movesRight && !movesDown) {
					next[row * this.cols + col] += count;
					continue;
				}

				if (movesRight && movesDown) {
					const rightCount = Math.min(count, Math.max(0, Math.floor(random() * (count + 1))));
					this.moveToNext(next, col + 1, row, rightCount);
					this.moveToNext(next, col, row + 1, count - rightCount);
				} else if (movesRight) {
					this.moveToNext(next, col + 1, row, count);
				} else {
					this.moveToNext(next, col, row + 1, count);
				}
			}
		}

		// Write back, collecting anything that does not fit in a Uint8 cell.
		this.mat.fill(0);
		for (let index = 0; index < total; index++) {
			const count = next[index];
			this.mat[index] = Math.min(255, count);
			spill += Math.max(0, count - 255);
		}

		// Redistribute overflow into cells with spare capacity.
		while (spill > 0) {
			const start = Math.floor(random() * total);
			let placed = false;

			for (let offset = 0; offset < total; offset++) {
				const index = (start + offset) % total;
				const available = 255 - this.mat[index];
				if (available === 0) continue;

				const amount = Math.min(available, spill);
				this.mat[index] += amount;
				spill -= amount;
				placed = true;
				break;
			}

			if (!placed) throw new Error('Cannot redistribute snow: matrix is at capacity');
		}
	}

	/** Generate right and down transition masks for every cell, then advance. */
	transitionIndependently(
		rightChance: number,
		downChance: number,
		random: () => number = Math.random
	): void {
		this.transitionWithMasks(
			initSnow(this.cols, this.rows, rightChance, random),
			initSnow(this.cols, this.rows, downChance, random),
			random
		);
	}

	/** Add `count` flakes to a cell in `next`, wrapping at the edges. */
	private moveToNext(next: Uint32Array, col: number, row: number, count: number): void {
		if (count === 0) return;

		const wrappedCol = wrap(col, this.cols);
		const wrappedRow = wrap(row, this.rows);
		next[wrappedRow * this.cols + wrappedCol] += count;
	}

	toAsterixes(): string;
	toAsterixes(output: TextMatrix): TextMatrix;
	toAsterixes(output?: TextMatrix): string | TextMatrix {
		return this.toText(output, '*');
	}

	toPeriods(): string;
	toPeriods(output: TextMatrix): TextMatrix;
	toPeriods(output?: TextMatrix): string | TextMatrix {
		return this.toText(output, '.');
	}

	private toText(output: TextMatrix | undefined, char: string): string | TextMatrix {
		const target = output ?? new TextMatrix(this.cols, this.rows);

		for (let row = 0; row < this.rows; row++) {
			for (let col = 0; col < this.cols; col++) {
				if (this.get(col, row) === 0) continue;
				target.set(col, row, char);
			}
		}

		return output ?? target.toString();
	}
}

/**
 *
 * @param cols
 * @param rows
 * @param density 0-1
 * @param random random source, defaulting to Math.random
 */
export const initSnow = (
	cols: number,
	rows: number,
	density: number,
	random: () => number = Math.random
) => {
	let mat = new BitMatrix(cols, rows, density);
	for (let col = 0; col < cols; col++) {
		for (let row = 0; row < rows; row++) {
			if (random() <= density) mat.setBit(col, row);
		}
	}
	return mat;
};

/**
 * Create a count matrix with exactly `round(cols * rows * density)` flakes,
 * distributed randomly across cells.
 */
export const initSnowCounts = (
	cols: number,
	rows: number,
	density: number,
	random: () => number = Math.random
): Uint8Matrix => {
	const matrix = new Uint8Matrix(cols, rows);
	const cells = cols * rows;
	if (cells === 0) return matrix;

	const target = Math.min(cells * 255, Math.max(0, Math.round(cells * density)));
	const base = Math.floor(target / cells);
	const remainder = target % cells;

	if (base > 0) matrix.mat.fill(base);
	for (let i = 0; i < remainder; i++) {
		const index = Math.min(cells - 1, Math.floor(random() * cells));
		matrix.mat[index]++;
	}

	return matrix;
};
