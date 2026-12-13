import { describe, expect, it } from 'vitest';
import { BitMatrix, getTransition, TextMatrix, toBraille } from './index';

describe('TextMatrix', () => {
	it('starts blank', () => {
		expect(new TextMatrix(3, 2).toString()).toBe('   \n   ');
	});

	it('clears previously written characters', () => {
		const matrix = new TextMatrix(2, 2);
		matrix.set(0, 0, 'X');
		matrix.set(1, 1, 'Y');

		matrix.clear();

		expect(matrix.toString()).toBe('  \n  ');
	});
});

describe('toBraille', () => {
	it('maps an empty braille cell', () => {
		expect(toBraille(0)).toBe('\u2800');
		expect(toBraille(0)).toHaveLength(1);
	});

	it('maps each individual dot', () => {
		const dots: Array<[number, string]> = [
			[0x01, '⠁'],
			[0x02, '⠂'],
			[0x04, '⠄'],
			[0x08, '⠈'],
			[0x10, '⠐'],
			[0x20, '⠠'],
			[0x40, '⡀'],
			[0x80, '⢀']
		];

		for (const [byte, character] of dots) {
			expect(toBraille(byte)).toBe(character);
		}
	});

	it('maps a full braille cell', () => {
		expect(toBraille(0xff)).toBe('⣿');
	});

	it('maps every byte to its braille code point', () => {
		for (let byte = 0; byte <= 0xff; byte++) {
			const result = toBraille(byte);

			expect(result).toHaveLength(1);
			expect(result.charCodeAt(0)).toBe(0x2800 + byte);
		}
	});
});

describe('getTransition', () => {
	it('does not move when randomX exceeds the horizontal chance', () => {
		expect(getTransition([0.5, 0.5, 0.5], 0.6, 0.6)).toEqual({ x: 0, y: 0 });
	});

	it('moves right when randomX falls within the horizontal range', () => {
		expect(getTransition([0.5, 0.5, 0.5], 0.4, 0.6)).toEqual({ x: 1, y: 0 });
	});

	it('falls when randomY is within the fall chance', () => {
		expect(getTransition([0.5, 0.5, 0.5], 0.6, 0.4)).toEqual({ x: 0, y: 1 });
	});

	it('includes the configured threshold in the fall chance', () => {
		expect(getTransition([0.5, 0.5, 0.5], 0.6, 0.5)).toEqual({ x: 0, y: 1 });
	});
});

describe('BitMatrix.getBit', () => {
	it('returns zero for a newly constructed matrix', () => {
		const matrix = new BitMatrix(4, 3);

		for (let row = 0; row < matrix.rows; row++) {
			for (let col = 0; col < matrix.cols; col++) {
				expect(matrix.getBit(col, row)).toBe(0);
			}
		}
	});

	it('returns only the requested bit', () => {
		const matrix = new BitMatrix(8, 1);
		// Set every bit in the first byte except bit 0.
		for (let col = 1; col < 8; col++) {
			matrix.setBit(col, 0);
		}

		expect(matrix.getBit(0, 0)).toBe(0);
		for (let col = 1; col < 8; col++) {
			expect(matrix.getBit(col, 0)).toBe(1);
		}
	});

	it('reads every position in row-major bit order', () => {
		for (let row = 0; row < 7; row++) {
			for (let col = 0; col < 5; col++) {
				const matrix = new BitMatrix(5, 7);
				matrix.setBit(col, row);

				let setBits = 0;
				for (let r = 0; r < matrix.rows; r++) {
					for (let c = 0; c < matrix.cols; c++) {
						setBits += matrix.getBit(c, r);
					}
				}

				expect(matrix.getBit(col, row)).toBe(1);
				expect(setBits).toBe(1);
			}
		}
	});
});

describe('BitMatrix.shift', () => {
	it('moves bits right and down, wrapping at the edges', () => {
		const matrix = new BitMatrix(5, 5);
		matrix.setBit(4, 4);

		matrix.shift(1, 1);

		expect(matrix.getBit(0, 0)).toBe(1);
		expect(matrix.getBit(4, 4)).toBe(0);
	});

	it('moves bits left and up, wrapping at the edges', () => {
		const matrix = new BitMatrix(5, 5);
		matrix.setBit(0, 0);

		matrix.shift(-1, -1);

		expect(matrix.getBit(4, 4)).toBe(1);
		expect(matrix.getBit(0, 0)).toBe(0);
	});

	it('preserves every bit when shifting a full matrix', () => {
		const matrix = new BitMatrix(7, 5);
		for (let row = 0; row < matrix.rows; row++) {
			for (let col = 0; col < matrix.cols; col++) {
				matrix.setBit(col, row);
			}
		}

		matrix.shift(3, -2);

		for (let row = 0; row < matrix.rows; row++) {
			for (let col = 0; col < matrix.cols; col++) {
				expect(matrix.getBit(col, row)).toBe(1);
			}
		}
	});

	it('mutates the existing backing array', () => {
		const matrix = new BitMatrix(4, 4);
		const backing = matrix.mat;
		matrix.setBit(0, 0);

		matrix.shift(1, 0);

		expect(matrix.mat).toBe(backing);
		expect(matrix.getBit(1, 0)).toBe(1);
	});
});

describe('BitMatrix.transition', () => {
	it('applies the transition in place', () => {
		const matrix = new BitMatrix(4, 4);
		matrix.setBit(0, 0);

		matrix.transition([1, 1, 1], 0, 0);

		expect(matrix.getBit(1, 1)).toBe(1);
		expect(matrix.getBit(0, 0)).toBe(0);
	});

	it('can leave the matrix unchanged', () => {
		const matrix = new BitMatrix(4, 4);
		matrix.setBit(2, 3);

		matrix.transition([0, 0, 0], 0.5, 0.5);

		expect(matrix.getBit(2, 3)).toBe(1);
	});
});

describe('BitMatrix.swizzleBraille', () => {
	it('maps each dot of a 2x4 cell to its braille bit', () => {
		const expected = [
			['⠁', '⠈'],
			['⠂', '⠐'],
			['⠄', '⠠'],
			['⡀', '⢀']
		];

		for (let row = 0; row < 4; row++) {
			for (let col = 0; col < 2; col++) {
				const matrix = new BitMatrix(2, 4);
				matrix.setBit(col, row);

				const result = matrix.swizzleBraille();

				expect(result).toHaveLength(1);
				expect(toBraille(result[0])).toBe(expected[row][col]);
			}
		}
	});

	it('maps all dots of a full braille cell', () => {
		const matrix = new BitMatrix(2, 4);
		for (let row = 0; row < 4; row++) {
			for (let col = 0; col < 2; col++) {
				matrix.setBit(col, row);
			}
		}

		expect(matrix.swizzleBraille()).toEqual(new Uint8Array([0xff]));
		expect(toBraille(matrix.swizzleBraille()[0])).toBe('⣿');
	});

	it('orders blocks top-to-bottom, then left-to-right', () => {
		const matrix = new BitMatrix(4, 8);
		matrix.setBit(0, 0); // top-left cell, dot 1
		matrix.setBit(3, 1); // top-right cell, dot 5
		matrix.setBit(1, 6); // bottom-left cell, dot 6
		matrix.setBit(2, 7); // bottom-right cell, dot 7

		expect(matrix.swizzleBraille()).toEqual(new Uint8Array([0x01, 0x10, 0x20, 0x40]));
	});

	it('does not modify the source matrix', () => {
		const matrix = new BitMatrix(4, 8);
		matrix.setBit(0, 0);
		matrix.setBit(2, 3);
		const original = matrix.mat.slice();

		matrix.swizzleBraille();

		expect(matrix.mat).toEqual(original);
	});

	it('pads partial 2-col by 4-row blocks', () => {
		const matrix = new BitMatrix(3, 5);
		matrix.setBit(2, 4); // second block column, second block row

		expect(matrix.swizzleBraille()).toEqual(new Uint8Array([0, 0, 0, 0x01]));
	});

	it('swizzles a full 20x40 matrix into 100 braille bytes', () => {
		const matrix = new BitMatrix(20, 40);
		for (let row = 0; row < matrix.rows; row++) {
			for (let col = 0; col < matrix.cols; col++) {
				matrix.setBit(col, row);
			}
		}

		const result = matrix.swizzleBraille();

		expect(result).toHaveLength(100);
		expect(result).toEqual(new Uint8Array(100).fill(0xff));
	});
});

describe('BitMatrix.toBraille', () => {
	it('renders a single full braille cell', () => {
		const matrix = new BitMatrix(2, 4);
		for (let row = 0; row < matrix.rows; row++) {
			for (let col = 0; col < matrix.cols; col++) {
				matrix.setBit(col, row);
			}
		}

		expect(matrix.toBraille()).toBe('⣿');
	});

	it('renders one text line per four source rows', () => {
		const matrix = new BitMatrix(4, 8);
		for (let row = 0; row < matrix.rows; row++) {
			for (let col = 0; col < matrix.cols; col++) {
				matrix.setBit(col, row);
			}
		}

		expect(matrix.toBraille()).toBe('⣿⣿\n⣿⣿');
	});

	it('pads partial blocks with blank braille cells', () => {
		const matrix = new BitMatrix(3, 5);
		matrix.setBit(2, 4);

		expect(matrix.toBraille()).toBe('\u2800\u2800\n\u2800⠁');
	});

	it('renders a full 20x40 matrix as 10 lines of 10 cells', () => {
		const matrix = new BitMatrix(20, 40);
		for (let row = 0; row < matrix.rows; row++) {
			for (let col = 0; col < matrix.cols; col++) {
				matrix.setBit(col, row);
			}
		}

		const lines = matrix.toBraille().split('\n');

		expect(lines).toHaveLength(10);
		for (const line of lines) {
			expect(line).toBe('⣿'.repeat(10));
		}
	});

	it('writes into a provided TextMatrix without erasing other characters', () => {
		const matrix = new BitMatrix(4, 8);
		for (let row = 0; row < matrix.rows; row++) {
			for (let col = 0; col < matrix.cols; col++) {
				matrix.setBit(col, row);
			}
		}

		const output = new TextMatrix(3, 3);
		output.set(2, 2, 'X');

		expect(matrix.toBraille(output)).toBe(output);
		expect(output.toString()).toBe('⣿⣿ \n⣿⣿ \n  X');
	});
});

describe('BitMatrix.toAsterixes', () => {
	it('renders set bits as asterisks', () => {
		const matrix = new BitMatrix(2, 2);
		matrix.setBit(0, 0);
		matrix.setBit(1, 1);

		expect(matrix.toAsterixes()).toBe('* \n *');
	});

	it('composites onto a shared TextMatrix', () => {
		const background = new BitMatrix(4, 8);
		for (let row = 0; row < background.rows; row++) {
			for (let col = 0; col < background.cols; col++) {
				background.setBit(col, row);
			}
		}

		const foreground = new BitMatrix(2, 2);
		foreground.setBit(1, 1);

		const output = new TextMatrix(2, 2);
		background.toBraille(output);
		foreground.toAsterixes(output);

		expect(output.toString()).toBe('⣿⣿\n⣿*');
	});
});

describe('BitMatrix.toPeriods', () => {
	it('renders set bits as periods', () => {
		const matrix = new BitMatrix(2, 2);
		matrix.setBit(0, 0);
		matrix.setBit(1, 1);

		expect(matrix.toPeriods()).toBe('. \n .');
	});

	it('composites onto a shared TextMatrix', () => {
		const background = new BitMatrix(2, 2);
		background.setBit(1, 0);

		const output = new TextMatrix(2, 2);
		background.toPeriods(output);

		expect(output.toString()).toBe(' .\n  ');
	});
});

describe('BitMatrix.toVerticalSubcells', () => {
	it('renders top, both, and bottom subcells', () => {
		const matrix = new BitMatrix(4, 2);
		matrix.setBit(0, 0); // top only
		matrix.setBit(1, 0); // both
		matrix.setBit(1, 1);
		matrix.setBit(2, 1); // bottom only

		expect(matrix.toVerticalSubcells()).toBe("':. ");
	});

	it('composites without erasing existing characters', () => {
		const matrix = new BitMatrix(2, 2);
		matrix.setBit(0, 1); // bottom only

		const output = new TextMatrix(2, 1);
		output.set(1, 0, 'X');
		matrix.toVerticalSubcells(output);

		expect(output.toString()).toBe('.X');
	});
});
