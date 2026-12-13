import { describe, expect, it } from 'vitest';
import {
	BitMatrix,
	colorizeScene,
	getTransition,
	initSnowCounts,
	sceneClass,
	TextMatrix,
	toBraille,
	Uint8Matrix
} from './index';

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

describe('BitMatrix.transitionWithMasks', () => {
	it('moves a bit right when the right mask is set', () => {
		const matrix = new BitMatrix(4, 4);
		matrix.setBit(0, 0);
		const right = new BitMatrix(4, 4);
		right.setBit(0, 0);
		const down = new BitMatrix(4, 4);

		matrix.transitionWithMasks(right, down);

		expect(matrix.getBit(1, 0)).toBe(1);
		expect(matrix.getBit(0, 0)).toBe(0);
	});

	it('moves a bit down when the down mask is set', () => {
		const matrix = new BitMatrix(4, 4);
		matrix.setBit(0, 0);
		const right = new BitMatrix(4, 4);
		const down = new BitMatrix(4, 4);
		down.setBit(0, 0);

		matrix.transitionWithMasks(right, down);

		expect(matrix.getBit(0, 1)).toBe(1);
		expect(matrix.getBit(0, 0)).toBe(0);
	});

	it('keeps a bit in place when neither mask is set', () => {
		const matrix = new BitMatrix(4, 4);
		matrix.setBit(2, 3);

		matrix.transitionWithMasks(new BitMatrix(4, 4), new BitMatrix(4, 4));

		expect(matrix.getBit(2, 3)).toBe(1);
	});

	it('copies a bit to both destinations when both masks are set', () => {
		const matrix = new BitMatrix(4, 4);
		matrix.setBit(1, 1);
		const right = new BitMatrix(4, 4);
		right.setBit(1, 1);
		const down = new BitMatrix(4, 4);
		down.setBit(1, 1);

		matrix.transitionWithMasks(right, down);

		expect(matrix.getBit(2, 1)).toBe(1);
		expect(matrix.getBit(1, 2)).toBe(1);
		expect(matrix.getBit(1, 1)).toBe(0);
	});

	it('does not wrap bits that leave the matrix', () => {
		const matrix = new BitMatrix(3, 3);
		matrix.setBit(2, 2);
		const right = new BitMatrix(3, 3);
		right.setBit(2, 2);
		const down = new BitMatrix(3, 3);
		down.setBit(2, 2);

		matrix.transitionWithMasks(right, down, () => 0.5);

		for (let row = 0; row < 3; row++) {
			for (let col = 0; col < 3; col++) {
				expect(matrix.getBit(col, row)).toBe(0);
			}
		}
	});

	it('re-seeds fallen bits at random empty cells to keep the initial density', () => {
		const matrix = new BitMatrix(4, 4, 0.25);
		matrix.setBit(0, 0);
		matrix.setBit(1, 0);
		matrix.setBit(2, 0);
		matrix.setBit(3, 3);
		const right = new BitMatrix(4, 4);
		right.setBit(3, 3);
		const down = new BitMatrix(4, 4);
		down.setBit(3, 3);

		matrix.transitionWithMasks(right, down, () => 0);

		expect(matrix.getBit(3, 3)).toBe(0);
		expect(matrix.getBit(3, 0)).toBe(1);
	});

	it('ignores unset input bits', () => {
		const matrix = new BitMatrix(2, 2);
		const right = new BitMatrix(2, 2);
		const down = new BitMatrix(2, 2);
		for (let row = 0; row < 2; row++) {
			for (let col = 0; col < 2; col++) {
				right.setBit(col, row);
				down.setBit(col, row);
			}
		}

		matrix.transitionWithMasks(right, down);

		for (let row = 0; row < 2; row++) {
			for (let col = 0; col < 2; col++) {
				expect(matrix.getBit(col, row)).toBe(0);
			}
		}
	});

	it('requires masks that match the matrix dimensions', () => {
		const matrix = new BitMatrix(2, 2);

		expect(() => matrix.transitionWithMasks(new BitMatrix(3, 2), new BitMatrix(2, 2))).toThrow();
	});
});

describe('BitMatrix.transitionIndependently', () => {
	it('keeps every bit when both chances are zero', () => {
		const matrix = new BitMatrix(4, 4);
		matrix.setBit(1, 2);
		matrix.setBit(3, 0);

		matrix.transitionIndependently(0, 0, () => 0.5);

		expect(matrix.getBit(1, 2)).toBe(1);
		expect(matrix.getBit(3, 0)).toBe(1);
	});

	it('moves every bit when both chances are one', () => {
		const matrix = new BitMatrix(4, 4);
		matrix.setBit(0, 0);

		matrix.transitionIndependently(1, 1, () => 0.5);

		expect(matrix.getBit(0, 0)).toBe(0);
		expect(matrix.getBit(1, 0)).toBe(1);
		expect(matrix.getBit(0, 1)).toBe(1);
	});

	it('re-seeds bits that leave the matrix', () => {
		const matrix = new BitMatrix(2, 2, 0.25);
		matrix.setBit(1, 0);

		matrix.transitionIndependently(1, 0, () => 0.5);

		expect(matrix.getBit(1, 0)).toBe(0);
		expect(matrix.getBit(0, 1)).toBe(1);
	});
});

describe('Uint8Matrix', () => {
	it('stores per-cell counts and totals them', () => {
		const matrix = new Uint8Matrix(3, 2);
		matrix.set(0, 0, 5);
		matrix.set(2, 1, 3);

		expect(matrix.get(0, 0)).toBe(5);
		expect(matrix.get(2, 1)).toBe(3);
		expect(matrix.total()).toBe(8);
	});

	it('clamps counts to the Uint8 range', () => {
		const matrix = new Uint8Matrix(1, 1);
		matrix.set(0, 0, 300);
		expect(matrix.get(0, 0)).toBe(255);

		matrix.set(0, 0, -4);
		expect(matrix.get(0, 0)).toBe(0);
	});

	it('clears every cell', () => {
		const matrix = new Uint8Matrix(2, 2);
		matrix.set(0, 0, 2);
		matrix.set(1, 1, 3);

		matrix.clear();

		expect(matrix.total()).toBe(0);
	});

	it('wraps counts when shifting', () => {
		const matrix = new Uint8Matrix(2, 2);
		matrix.set(0, 0, 2);
		matrix.set(1, 0, 3);

		matrix.shift(1, 1);

		expect(matrix.get(1, 1)).toBe(2);
		expect(matrix.get(0, 1)).toBe(3);
		expect(matrix.total()).toBe(5);
	});

	it('moves counts right and down', () => {
		const matrix = new Uint8Matrix(3, 3);
		matrix.set(0, 0, 4);
		matrix.set(2, 1, 3);
		matrix.set(1, 2, 1);

		const right = new BitMatrix(3, 3);
		right.setBit(0, 0);
		const down = new BitMatrix(3, 3);
		down.setBit(2, 1);

		matrix.transitionWithMasks(right, down, () => 0.5);

		expect(matrix.get(1, 0)).toBe(4);
		expect(matrix.get(2, 2)).toBe(3);
		expect(matrix.get(1, 2)).toBe(1);
		expect(matrix.total()).toBe(8);
	});

	it('splits counts between right and down when both masks are set', () => {
		const matrix = new Uint8Matrix(2, 2);
		matrix.set(0, 0, 10);

		const right = new BitMatrix(2, 2);
		right.setBit(0, 0);
		const down = new BitMatrix(2, 2);
		down.setBit(0, 0);

		matrix.transitionWithMasks(right, down, () => 0.5);

		expect(matrix.get(0, 0)).toBe(0);
		expect(matrix.get(1, 0)).toBe(5);
		expect(matrix.get(0, 1)).toBe(5);
		expect(matrix.total()).toBe(10);
	});

	it('wraps counts that leave the right edge to the left side', () => {
		const matrix = new Uint8Matrix(3, 2);
		matrix.set(2, 0, 4);

		const right = new BitMatrix(3, 2);
		right.setBit(2, 0);

		matrix.transitionWithMasks(right, new BitMatrix(3, 2));

		expect(matrix.get(2, 0)).toBe(0);
		expect(matrix.get(0, 0)).toBe(4);
		expect(matrix.total()).toBe(4);
	});

	it('wraps counts that leave the bottom edge to the top side', () => {
		const matrix = new Uint8Matrix(2, 3);
		matrix.set(0, 2, 4);

		const down = new BitMatrix(2, 3);
		down.setBit(0, 2);

		matrix.transitionWithMasks(new BitMatrix(2, 3), down);

		expect(matrix.get(0, 2)).toBe(0);
		expect(matrix.get(0, 0)).toBe(4);
		expect(matrix.total()).toBe(4);
	});

	it('wraps each split when both masks send counts off the edges', () => {
		const matrix = new Uint8Matrix(2, 2);
		matrix.set(1, 1, 7);

		const right = new BitMatrix(2, 2);
		right.setBit(1, 1);
		const down = new BitMatrix(2, 2);
		down.setBit(1, 1);

		matrix.transitionWithMasks(right, down, () => 0.5);

		expect(matrix.get(1, 1)).toBe(0);
		expect(matrix.get(0, 1)).toBe(4);
		expect(matrix.get(1, 0)).toBe(3);
		expect(matrix.total()).toBe(7);
	});

	it('redistributes overflow without changing the total', () => {
		const matrix = new Uint8Matrix(2, 2);
		for (let row = 0; row < 2; row++) {
			for (let col = 0; col < 2; col++) matrix.set(col, row, 200);
		}

		const right = new BitMatrix(2, 2);
		const down = new BitMatrix(2, 2);
		for (let row = 0; row < 2; row++) {
			for (let col = 0; col < 2; col++) {
				right.setBit(col, row);
				down.setBit(col, row);
			}
		}

		matrix.transitionWithMasks(right, down, () => 0.5);

		expect(matrix.total()).toBe(800);
	});

	it('keeps the total constant across many independent transitions', () => {
		let seed = 123456789;
		const random = () => {
			seed = (seed * 1664525 + 1013904223) % 4294967296;
			return seed / 4294967296;
		};

		const matrix = new Uint8Matrix(4, 4);
		for (let row = 0; row < 4; row++) {
			for (let col = 0; col < 4; col++) matrix.set(col, row, 1);
		}

		for (let step = 0; step < 50; step++) {
			matrix.transitionIndependently(0.3, 0.7, random);
		}

		expect(matrix.total()).toBe(16);
	});

	it('renders occupied cells as periods', () => {
		const matrix = new Uint8Matrix(2, 2);
		matrix.set(0, 0, 3);
		matrix.set(1, 1, 1);

		expect(matrix.toPeriods()).toBe('. \n .');
	});

	it('renders occupied cells as asterisks into a shared buffer', () => {
		const matrix = new Uint8Matrix(2, 2);
		matrix.set(1, 0, 2);

		const output = new TextMatrix(2, 2);
		output.set(0, 1, 'X');

		expect(matrix.toAsterisks(output)).toBe(output);
		expect(output.toString()).toBe(' *\nX ');
	});
});

describe('initSnowCounts', () => {
	it('creates exactly the requested number of flakes', () => {
		const matrix = initSnowCounts(4, 4, 0.25, () => 0);

		expect(matrix.total()).toBe(4);
	});

	it('fills every cell at density 1', () => {
		const matrix = initSnowCounts(3, 2, 1, () => 0);

		expect(matrix.total()).toBe(6);
		for (let row = 0; row < 2; row++) {
			for (let col = 0; col < 3; col++) {
				expect(matrix.get(col, row)).toBe(1);
			}
		}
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

describe('colorizeScene', () => {
	it('maps characters to their span classes', () => {
		expect(sceneClass('*')).toBe('fg-snow');
		expect(sceneClass('.')).toBe('bg-snow');
		expect(sceneClass('|')).toBe('bark');
		expect(sceneClass('@')).toBe('tree-main');
		expect(sceneClass(' ')).toBe('');
		expect(sceneClass('\n')).toBe('');
	});

	it('groups adjacent characters with the same class into one span', () => {
		expect(colorizeScene('@@|*')).toBe(
			'<span class="tree-main">@@</span><span class="bark">|</span><span class="fg-snow">*</span>'
		);
	});

	it('wraps whitespace so the scene keeps its alignment', () => {
		expect(colorizeScene(' @\n.')).toBe(
			'<span> </span><span class="tree-main">@</span><span>\n</span><span class="bg-snow">.</span>'
		);
	});

	it('colors the bottom tree base as bark', () => {
		expect(colorizeScene("T\n'TT'")).toBe(
			'<span class="tree-main">T</span><span>\n</span><span class="bark">\'TT\'</span>'
		);
	});

	it('leaves other T characters as tree-main', () => {
		expect(colorizeScene("'T^\n'TT'")).toBe(
			'<span class="tree-main">\'T^</span><span>\n</span><span class="bark">\'TT\'</span>'
		);
	});

	it('escapes HTML special characters', () => {
		expect(colorizeScene('<&>')).toBe('<span class="tree-main">&lt;&amp;&gt;</span>');
	});
});
