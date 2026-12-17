// Tests for qrc: the QR module grid, both block renderings and the command line.
//
// Copyright (c) 2026 S-Tech Solutions — https://stech-sol.com
// SPDX-License-Identifier: MIT

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { qrMatrix, readInput, renderQR } from "./qrc.ts";

const CLI = path.join(import.meta.dir, "qrc.ts");
const { version: VERSION } = JSON.parse(fs.readFileSync(path.join(import.meta.dir, "package.json"), "utf-8"));
const DESCRIPTION = "Generate QR codes in the terminal using Unicode block characters.";
const EXAMPLE_URL = "https://example.com";
const WIFI = "WIFI:T:WPA;S:network;P:password;;";

let workDir = "";

beforeAll(() => {
  workDir = fs.mkdtempSync(path.join(os.tmpdir(), "qrc-test-"));
  fs.writeFileSync(path.join(workDir, "url.txt"), EXAMPLE_URL + "\n");
});

afterAll(() => {
  fs.rmSync(workDir, { recursive: true, force: true });
});

/** Runs the CLI the way a user would: `qrc <args...>`, from workDir. */
function qrc(args: string[], stdin?: string) {
  const proc = Bun.spawnSync([process.execPath, "--no-install", CLI, ...args], {
    cwd: workDir,
    stdin: stdin === undefined ? "ignore" : Buffer.from(stdin),
  });
  return { code: proc.exitCode, stdout: proc.stdout.toString(), stderr: proc.stderr.toString() };
}

/** Reads rendered output back into a grid (true = dark module), undoing renderQR. */
function parseRendering(text: string, size: 1 | 2): boolean[][] {
  const grid: boolean[][] = [];
  for (const line of text.split("\n")) {
    const chars = Array.from(line);
    if (size === 2) {
      const row: boolean[] = [];
      for (let i = 0; i < chars.length; i += 2) row.push(chars[i] === " ");
      grid.push(row);
    } else {
      grid.push(chars.map((c) => c === " " || c === "\u2584"));
      grid.push(chars.map((c) => c === " " || c === "\u2580"));
    }
  }
  return grid;
}

describe("library", () => {
  test("qrMatrix builds the module grid with a light quiet zone", () => {
    const grid = qrMatrix("hi");
    // A short text fits a version 1 code: 21 modules plus 2 light modules each side.
    expect(grid.length).toBe(25);
    expect(grid.every((row) => row.length === 25)).toBe(true);
    expect(grid[0]!.some((dark) => dark)).toBe(false);
    expect(grid.map((row) => row[0]).some((dark) => dark)).toBe(false);
  });

  test("the grid has the three finder patterns scanners look for", () => {
    const grid = qrMatrix(EXAMPLE_URL);
    const n = grid.length - 4;
    for (const [top, left] of [[2, 2], [2, n - 5], [n - 5, 2]] as const) {
      // A 7x7 dark ring around a light ring around a dark 3x3 centre.
      expect(grid[top]!.slice(left, left + 7)).toEqual(Array(7).fill(true));
      expect(grid[top + 1]!.slice(left, left + 7)).toEqual([true, false, false, false, false, false, true]);
      expect(grid[top + 3]!.slice(left, left + 7)).toEqual([true, false, true, true, true, false, true]);
    }
  });

  test("renderQR draws with Unicode block characters only, no escape codes", () => {
    for (const size of [1, 2] as const) {
      const text = renderQR(EXAMPLE_URL, { size });
      expect(text).not.toContain("\x1b");
      expect(text).toMatch(/^[\u2588\u2580\u2584 \n]+$/);
    }
  });

  test("size 2 draws each module as two full blocks, one line per row", () => {
    const grid = qrMatrix(EXAMPLE_URL);
    const text = renderQR(EXAMPLE_URL, { size: 2 });
    expect(text.split("\n").length).toBe(grid.length);
    expect(parseRendering(text, 2)).toEqual(grid);
  });

  test("size 1 packs two rows into each line with half blocks", () => {
    const grid = qrMatrix(WIFI);
    const text = renderQR(WIFI, { size: 1 });
    expect(text.split("\n").length).toBe(Math.ceil(grid.length / 2));
    // Nothing is lost: the drawing reads back as the same grid.
    expect(parseRendering(text, 1).slice(0, grid.length)).toEqual(grid);
  });

  test("color wraps every line in white-on-black so light terminal themes scan too", () => {
    const lines = renderQR("hi", { color: true }).split("\n");
    expect(lines.every((l) => l.startsWith("\x1b[97;40m") && l.endsWith("\x1b[0m"))).toBe(true);
  });

  test("unicode text is encoded too", () => {
    expect(() => renderQR("Zoë ✓ 東京")).not.toThrow();
  });

  test("readInput drops the trailing newline and refuses oversized input", () => {
    expect(readInput(path.join(workDir, "url.txt"))).toBe(EXAMPLE_URL);
    const big = path.join(workDir, "big.txt");
    fs.writeFileSync(big, "a".repeat(9000));
    expect(() => readInput(big)).toThrow("too much for a QR code");
    expect(() => readInput(workDir)).toThrow("is a directory");
  });
});

describe("CLI: website usage examples", () => {
  test("qrc -d 'https://example.com'", () => {
    const { code, stdout } = qrc(["-d", EXAMPLE_URL]);
    expect(code).toBe(0);
    expect(stdout).toBe(renderQR(EXAMPLE_URL) + "\n");
  });

  test("qrc --data 'WIFI:T:WPA;S:network;P:password;;'", () => {
    const { code, stdout } = qrc(["--data", WIFI]);
    expect(code).toBe(0);
    expect(stdout).toBe(renderQR(WIFI) + "\n");
  });

  test("qrc -f url.txt reads the text from a file", () => {
    const { code, stdout } = qrc(["-f", "url.txt"]);
    expect(code).toBe(0);
    expect(stdout).toBe(renderQR(EXAMPLE_URL) + "\n");
  });
});

describe("CLI: every flag", () => {
  test("text may be given without -d", () => {
    expect(qrc([EXAMPLE_URL]).stdout).toBe(renderQR(EXAMPLE_URL) + "\n");
  });

  test("--file - reads stdin, keeping secrets such as Wi-Fi passwords out of the process list", () => {
    expect(qrc(["--file", "-"], WIFI + "\n").stdout).toBe(renderQR(WIFI) + "\n");
  });

  test("-s/--size 1 prints the compact form", () => {
    expect(qrc(["-s", "1", "-d", EXAMPLE_URL]).stdout).toBe(renderQR(EXAMPLE_URL, { size: 1 }) + "\n");
    expect(qrc(["--size", "1", EXAMPLE_URL]).stdout).toBe(renderQR(EXAMPLE_URL, { size: 1 }) + "\n");
  });

  test("piped output has no colour codes", () => {
    expect(qrc(["-d", EXAMPLE_URL]).stdout).not.toContain("\x1b");
  });

  test("-V/--version prints the S-Tech Labs banner", () => {
    const banner =
      `==> S-Tech Labs / qrc v${VERSION} <==\n` +
      "\n" +
      `  Description:  ${DESCRIPTION}\n` +
      "  Repo:         https://github.com/s-tech-labs/qrc\n" +
      "  License:      MIT\n" +
      "  Copyright:    (c) 2026 S-Tech Solutions — https://stech-sol.com\n" +
      "\n" +
      "  Part of S-Tech Labs — https://labs.stech-sol.com\n";
    for (const flag of ["-V", "--version"]) {
      expect(qrc([flag])).toEqual({ code: 0, stdout: banner, stderr: "" });
    }
  });

  test("-h/--help documents every option, the website examples and the manual", () => {
    const { code, stdout, stderr } = qrc(["--help"]);
    expect(code).toBe(0);
    expect(stderr).toBe("");
    expect(stdout.startsWith(`qrc v${VERSION} — ${DESCRIPTION}\n\nUsage:\n`)).toBe(true);
    for (const option of ["-d, --data", "-f, --file", "-s, --size", "-h, --help", "-V, --version"]) {
      expect(stdout).toContain(`\n  ${option} `);
    }
    for (const example of [`qrc -d '${EXAMPLE_URL}'`, `qrc --data '${WIFI}'`, "qrc -f url.txt"]) {
      expect(stdout).toContain(`\n  ${example}\n`);
    }
    expect(stdout).toContain("\n  2  Usage error (bad option or argument)\n");
    expect(stdout.endsWith("\n\nManual: https://labs.stech-sol.com/tools/qrc\n")).toBe(true);
    expect(qrc(["-h"]).stdout).toBe(stdout);
  });

  test("usage errors exit with status 2 and point to --help", () => {
    expect(qrc(["--bogus"])).toEqual({
      code: 2,
      stdout: "",
      stderr: "qrc: unknown option: --bogus\nRun 'qrc --help' for usage.\n",
    });
    expect(qrc([])).toMatchObject({ code: 2, stderr: expect.stringContaining("qrc: no data given") });
    expect(qrc(["-d", ""])).toMatchObject({ code: 2, stderr: expect.stringContaining("qrc: no data given") });
    expect(qrc(["-s", "3", "x"])).toMatchObject({
      code: 2,
      stderr: expect.stringContaining("qrc: -s must be 1 or 2\n"),
    });
    expect(qrc(["-d", "x", "-f", "url.txt"])).toMatchObject({ code: 2, stderr: expect.stringContaining("not both") });
    expect(qrc(["one", "two"])).toMatchObject({
      code: 2,
      stderr: expect.stringContaining("qrc: unexpected argument: two\n"),
    });
  });

  test("unreadable, empty or oversized input exits with status 1", () => {
    expect(qrc(["-f", "missing.txt"])).toMatchObject({ code: 1, stderr: "Error: File not found: missing.txt\n" });
    fs.writeFileSync(path.join(workDir, "empty.txt"), "\n");
    expect(qrc(["-f", "empty.txt"])).toMatchObject({
      code: 1,
      stderr: "Error: Nothing to encode: empty.txt is empty\n",
    });
    expect(qrc(["-f", "-"], "")).toMatchObject({ code: 1, stderr: "Error: Nothing to encode: stdin is empty\n" });
    expect(qrc(["-d", "a".repeat(3000)])).toMatchObject({
      code: 1,
      stderr: expect.stringContaining("too big to be stored in a QR Code"),
    });
  });
});
