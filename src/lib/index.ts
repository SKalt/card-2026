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

export class BitMatrix {
	// TODO: store ROWS, COLS as associated constants?
	readonly cols: number;
	readonly rows: number;
	mat: Uint8Array;
	constructor(cols: number, rows: number) {
		this.mat = new Uint8Array(Math.ceil((cols * rows) / 8)).fill(0);
		this.cols = cols;
		this.rows = rows;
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
 *
 * @param cols
 * @param rows
 * @param density 0-1
 */
export const initSnow = (cols: number, rows: number, density: number) => {
	let mat = new BitMatrix(cols, rows);
	for (let col = 0; col < cols; col++) {
		for (let row = 0; row < rows; row++) {
			if (Math.random() <= density) mat.setBit(col, row);
		}
	}
	return mat;
};
