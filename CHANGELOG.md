# Changelog

All notable changes to this project follow
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- `--fix` rewrites descriptions in place, keeps the original as `<file>.bak`, and `--dry-run` prints the diff first
- `--fix` hardening: backup also when `--out` is the source file, existing backups are numbered instead of overwritten, CRLF is preserved, and invalid input or flags are usage errors (exit 2)
- see the open issues — anything labelled 💰 Reward can be picked up

## [0.1.0] - 2026-10-20

### Added
- first release of `tool-schema-lint`
- MIT licensed, CI on Node 20/22/24
