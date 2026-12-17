// qrc — Generate QR codes in the terminal using Unicode block characters.
//
// Copyright (c) 2026 S-Tech Solutions — https://stech-sol.com
// SPDX-License-Identifier: MIT
// https://github.com/s-tech-labs/qrc · https://labs.stech-sol.com/tools/qrc

// Types for the encoder-only entry point of the qrcode package, which leaves
// out the PNG, SVG and canvas renderers that the package's main entry loads.
declare module "qrcode/lib/core/qrcode.js" {
  export { create } from "qrcode";
}
