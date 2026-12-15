import { strict as assert } from 'node:assert'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it } from 'node:test'

import {
  isInSrgb,
  hexToOklch,
  getRgbRelativeLuminance,
  oklchToHex,
} from '../src/color/oklch.ts'

/*
  Expected values from culori 4.0.1, run once in a scratch folder outside
  the repository (culori is no dependency): formatHex for a color sRGB
  holds, formatHex(clampRgb()) for one it does not, and converter('oklch')
  for hex back to OKLCH.
*/
const TO_HEX = [
  [0.2, 0.02, 40, '#1e130f', true],
  [0.35, 0.08, 150, '#144623', true],
  [0.5, 0.12, 260, '#3862a7', true],
  [0.62, 0.1, 20, '#bb6d6d', true],
  [0.7, 0.05, 100, '#a5a07c', true],
  [0.85, 0.04, 300, '#d1c8e5', true],
  [0.95, 0.01, 85, '#f1eee7', true],
  [0.99, 0.002, 250, '#fbfcfd', true],
  [0.4, 0.14, 18, '#821829', true],
  [0.54, 0.19, 257, '#0369da', true],
  [0.6, 0, 0, '#808080', true],
  [0.3, 0.06, 330, '#3e223c', true],
  [0.42, 0.075, 192, '#005a58', false],
  [0.94, 0.0495, 52, '#ffe3ce', false],
  [0.82, 0.14, 257, '#88c6ff', false],
  [0.94, 0.05, 18, '#ffdfdf', false],
  [0.9, 0.25, 140, '#73ff4f', false],
  [0.3, 0.25, 280, '#2f00a5', false],
]

const FROM_HEX = [
  ['#1d4ed8', 0.488198, 0.217165, 264.3763],
  ['#b91c1c', 0.50542, 0.190493, 27.5181],
  ['#0f766e', 0.510938, 0.086055, 186.3914],
  ['#f5f5f4', 0.969871, 0.001324, 106.4238],
  ['#7c2d12', 0.408389, 0.116468, 38.1715],
]

describe("the theme's OKLCH math, against culori", () => {
  it('gives the hex culori gives, clamping each channel outside sRGB', () => {
    for (const [L, C, h, hex, inside] of TO_HEX) {
      assert.equal(oklchToHex(L, C, h), hex, `oklch(${L} ${C} ${h})`)
      assert.equal(isInSrgb(L, C, h), inside, `oklch(${L} ${C} ${h}) inside`)
    }
  })

  it('reads a hex back as culori does', () => {
    for (const [hex, L, C, h] of FROM_HEX) {
      const [l, c, hue] = hexToOklch(hex)
      assert.ok(Math.abs(l - L) < 1e-4, `${hex} L`)
      assert.ok(Math.abs(c - C) < 1e-4, `${hex} C`)
      assert.ok(Math.abs(hue - h) < 0.05, `${hex} h`)
    }
  })
})

describe('the colors the theme ships', () => {
  it('lie inside sRGB, so every screen shows the color the palette names', () => {
    const files = [
      'src/css/tokens.css',
      ...readdirSync('src/css/palettes').map((f) =>
        join('src/css/palettes', f),
      ),
      ...readdirSync('gallery/palettes').map((f) =>
        join('gallery/palettes', f),
      ),
    ]
    const outside = []
    for (const file of files) {
      for (const [color, l, pct, c, h] of readFileSync(file, 'utf8').matchAll(
        /oklch\(([0-9.]+)(%?) ([0-9.]+) ([0-9.]+)\)/g,
      )) {
        const L = pct ? Number(l) / 100 : Number(l)
        if (!isInSrgb(L, Number(c), Number(h)))
          outside.push(`${file}: ${color}`)
      }
    }
    assert.deepEqual(outside, [])
  })
})

describe('WCAG relative luminance of an 8-bit sRGB color', () => {
  it('is 0 for black, 1 for white, and linear in the middle', () => {
    assert.equal(getRgbRelativeLuminance(0, 0, 0), 0)
    assert.equal(getRgbRelativeLuminance(255, 255, 255), 1)
    // #777777: 0.184 by WCAG 2.x's formula.
    assert.ok(Math.abs(getRgbRelativeLuminance(119, 119, 119) - 0.1845) < 1e-3)
  })
})
