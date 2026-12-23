import { describe, expect, it } from 'vitest';
import { colorizeScene, sceneClass, TextMatrix } from './index';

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
