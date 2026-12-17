#!/usr/bin/env bun
// qrc — Generate QR codes in the terminal using Unicode block characters.
//
// Copyright (c) 2026 S-Tech Solutions — https://stech-sol.com
// SPDX-License-Identifier: MIT
// https://github.com/s-tech-labs/qrc · https://labs.stech-sol.com/tools/qrc

/*!
 * qrc - https://github.com/s-tech-labs/qrc
 * Copyright (c) 2026 S-Tech Solutions. MIT License.
 *
 * The single-file release also bundles these MIT-licensed packages:
 *   qrcode 1.5.4 - Copyright (c) 2012 Ryan Day
 *   dijkstrajs 1.0.3 - Copyright (C) 2008 Wyatt Baldwin
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

import * as fs from "node:fs";
import { create } from "qrcode/lib/core/qrcode.js";

const TOOL = "qrc";
const VERSION = "0.1.1";
const DESCRIPTION = "Generate QR codes in the terminal using Unicode block characters.";

// The largest QR code (version 40) holds at most 7089 characters.
const MAX_INPUT_BYTES = 8192;
// Light border around the code, in modules, so scanners can find its edges.
const QUIET_ZONE = 2;

// Light modules are drawn with block characters and dark modules are left
// blank, which reads correctly on a dark background. On a terminal the lines
// are also coloured white-on-black, so the code scans in light themes too.
const FULL = "\u2588"; // █
const UPPER = "\u2580"; // ▀
const LOWER = "\u2584"; // ▄
const COLOR_ON = "\x1b[97;40m";
const COLOR_OFF = "\x1b[0m";

export type Size = 1 | 2;

export interface RenderOptions {
  /** 1: half-block characters, two module rows per line. 2: two full blocks per module. */
  size?: Size;
  /** Wrap each line in white-on-black ANSI colours. */
  color?: boolean;
}

const VERSION_TEXT = `==> S-Tech Labs / ${TOOL} v${VERSION} <==

  Description:  ${DESCRIPTION}
  Repo:         https://github.com/s-tech-labs/${TOOL}
  License:      MIT
  Copyright:    (c) 2026 S-Tech Solutions — https://stech-sol.com

  Part of S-Tech Labs — https://labs.stech-sol.com`;

const HELP_TEXT = `${TOOL} v${VERSION} — ${DESCRIPTION}

Usage:
  qrc [-s <SIZE>] -d <TEXT>
  qrc [-s <SIZE>] -f <FILE>
  qrc [-s <SIZE>] <TEXT>

Options:
  -d, --data <TEXT>   Text to encode in the QR code
  -f, --file <FILE>   Read the text from a file (- for stdin)
  -s, --size <SIZE>   1 = compact half blocks, 2 = full blocks (default: 2)
  -h, --help          Show this help and exit
  -V, --version       Show version and licence and exit

Examples:
  qrc -d 'https://example.com'
  qrc --data 'WIFI:T:WPA;S:network;P:password;;'
  qrc -f url.txt
  qrc -s 1 'https://example.com'
  qrc -f - < wifi.txt

Notes:
  On a terminal the code is drawn white-on-black; set NO_COLOR to turn that
  off. Uncoloured output (for example when piped) assumes a dark background.
  Give secrets such as Wi-Fi passwords with -f, not -d, to keep them out of
  the process list.

Exit status:
  0  The QR code was printed
  1  The input could not be read, is empty, or is too long for a QR code
  2  Usage error (bad option or argument)

Manual: https://labs.stech-sol.com/tools/${TOOL}`;

/** The module grid of the QR code for `data`, quiet zone included; true marks a dark module. */
export function qrMatrix(data: string, quietZone = QUIET_ZONE): boolean[][] {
  const { modules } = create(data, { errorCorrectionLevel: "M" });
  const width = modules.size + quietZone * 2;
  const grid: boolean[][] = [];
  for (let row = 0; row < width; row++) {
    const line: boolean[] = [];
    for (let col = 0; col < width; col++) {
      const r = row - quietZone;
      const c = col - quietZone;
      const inside = r >= 0 && c >= 0 && r < modules.size && c < modules.size;
      line.push(inside && modules.get(r, c) === 1);
    }
    grid.push(line);
  }
  return grid;
}

/** Draws the QR code for `data` with Unicode block characters. */
export function renderQR(data: string, options: RenderOptions = {}): string {
  const { size = 2, color = false } = options;
  const grid = qrMatrix(data);
  const lines: string[] = [];

  if (size === 1) {
    for (let row = 0; row < grid.length; row += 2) {
      const top = grid[row]!;
      const bottom = grid[row + 1];
      let line = "";
      for (let col = 0; col < top.length; col++) {
        const topLight = !top[col];
        // Past the last row is outside the code: leave it blank.
        const bottomLight = bottom !== undefined && !bottom[col];
        line += topLight ? (bottomLight ? FULL : UPPER) : bottomLight ? LOWER : " ";
      }
      lines.push(line);
    }
  } else {
    for (const row of grid) {
      lines.push(row.map((dark) => (dark ? "  " : FULL + FULL)).join(""));
    }
  }

  return lines.map((line) => (color ? COLOR_ON + line + COLOR_OFF : line)).join("\n");
}

/** Reads at most MAX_INPUT_BYTES from a file, pipe or stdin ("-"), dropping trailing line breaks. */
export function readInput(filePath: string): string {
  const isStdin = filePath === "-";
  const fd = isStdin ? 0 : fs.openSync(filePath, "r");
  try {
    if (fs.fstatSync(fd).isDirectory()) {
      throw new Error(`${filePath} is a directory`);
    }
    const buf = Buffer.alloc(MAX_INPUT_BYTES + 1);
    let length = 0;
    let n: number;
    while (length < buf.length && (n = fs.readSync(fd, buf, length, buf.length - length, null)) > 0) {
      length += n;
    }
    if (length > MAX_INPUT_BYTES) {
      throw new Error(`input is larger than ${MAX_INPUT_BYTES} bytes, too much for a QR code`);
    }
    return buf.toString("utf-8", 0, length).replace(/[\r\n]+$/, "");
  } finally {
    if (!isStdin) fs.closeSync(fd);
  }
}

/** Reports a mistake on the command line and returns exit status 2. */
function usageError(message: string): number {
  console.error(`${TOOL}: ${message}`);
  console.error(`Run '${TOOL} --help' for usage.`);
  return 2;
}

/** Runs the command line and returns the exit status. */
export function main(args: string[], color = false): number {
  let data: string | undefined;
  let filePath: string | undefined;
  let size: Size = 2;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    switch (arg) {
      case "-V":
      case "--version":
        console.log(VERSION_TEXT);
        return 0;
      case "-h":
      case "--help":
        console.log(HELP_TEXT);
        return 0;
      case "-d":
      case "--data": {
        const next = args[++i];
        if (next === undefined) return usageError(`${arg} requires text`);
        data = next;
        break;
      }
      case "-f":
      case "--file": {
        const next = args[++i];
        if (!next) return usageError(`${arg} requires a path`);
        filePath = next;
        break;
      }
      case "-s":
      case "--size": {
        const next = args[++i];
        if (next !== "1" && next !== "2") return usageError(`${arg} must be 1 or 2`);
        size = next === "1" ? 1 : 2;
        break;
      }
      default:
        if (arg.startsWith("-")) return usageError(`unknown option: ${arg}`);
        if (data !== undefined) return usageError(`unexpected argument: ${arg}`);
        data = arg;
    }
  }

  if (data !== undefined && filePath !== undefined) {
    return usageError("use either text (-d/--data) or a file (-f/--file), not both");
  }
  if (filePath === undefined && !data) {
    return usageError("no data given: use -d <TEXT> or -f <FILE>");
  }

  if (filePath !== undefined && filePath !== "-" && !fs.existsSync(filePath)) {
    console.error(`Error: File not found: ${filePath}`);
    return 1;
  }

  try {
    let text = data ?? "";
    if (filePath !== undefined) {
      text = readInput(filePath);
      if (!text) {
        console.error(`Error: Nothing to encode: ${filePath === "-" ? "stdin" : filePath} is empty`);
        return 1;
      }
    }
    console.log(renderQR(text, { size, color }));
    return 0;
  } catch (e) {
    console.error("Error generating QR code: " + (e as Error).message);
    return 1;
  }
}

if (import.meta.main) {
  const color = Boolean(process.stdout.isTTY) && !process.env.NO_COLOR;
  process.exitCode = main(process.argv.slice(2), color);
}
