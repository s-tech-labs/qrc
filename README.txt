qrc 0.1.1
Generate QR codes in the terminal using Unicode block characters.

Generates QR codes rendered as Unicode block characters in the terminal.
Perfect for sharing URLs, Wi-Fi credentials, or contact information directly
in the terminal without needing a separate app or website. Takes text input
and outputs a scannable QR code using UTF-8 block characters for terminal
display.

  Version:   0.1.1
  Language:  TypeScript (Bun)
  Platform:  Linux, with the Bun runtime
  Licence:   MIT
  Manual:    https://labs.stech-sol.com/tools/qrc
  Source:    https://github.com/s-tech-labs/qrc

FEATURES
  - Generates scannable QR codes in terminal
  - Unicode block character rendering
  - Reads input from command line or file
  - Useful for URLs, Wi-Fi configs, and contact data

INSTALL
  curl -LO https://labs.stech-sol.com/downloads/qrc/0.1.1/qrc_linux_amd64
  chmod +x qrc_linux_amd64
  sudo mv qrc_linux_amd64 /usr/local/bin/qrc
  # needs the Bun runtime on PATH: https://bun.sh

  Check the download against the published SHA-256 checksums:
    curl -LO https://labs.stech-sol.com/downloads/qrc/0.1.1/qrc_0.1.1_checksums.txt
    sha256sum --check --ignore-missing qrc_0.1.1_checksums.txt

USAGE
  qrc v0.1.1 — Generate QR codes in the terminal using Unicode block characters.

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

  Manual: https://labs.stech-sol.com/tools/qrc

REQUIREMENTS
  - Bun (https://bun.sh). The download is a single bundled script with nothing
    to install from npm.
  - Dependencies: Bun runtime — the qrcode encoder (npm, MIT) is bundled into
    the single-file download; no npm install or network needed

BUILD FROM SOURCE
  git clone https://github.com/s-tech-labs/qrc.git
  cd qrc
  bun install --frozen-lockfile
  bun build ./qrc.ts --target=bun --outfile=dist/qrc
  ./dist/qrc --version

TEST
  bun install --frozen-lockfile
  bun test

LICENCE
  MIT. Copyright (c) 2026 S-Tech Solutions. See LICENSE.

---
Part of S-Tech Labs (https://labs.stech-sol.com), the open source side of
S-Tech Solutions (https://stech-sol.com). For work bigger than a small tool,
Corporate IO (https://corporate-io.com) is S-Tech's custom software house.
