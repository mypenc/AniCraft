#!/usr/bin/env bash
# Builds the player site into dist/player.
set -euo pipefail
out=dist/player
rm -rf "$out"; mkdir -p "$out/compiler" "$out/ruffle"
cp web-player/*.html web-player/*.js "$out/"
cargo build --release --target wasm32-unknown-unknown -p anicraft-web-compile
version="$(awk '/^name = "wasm-bindgen"$/ { getline; gsub(/version = |"/, ""); print; exit }' Cargo.lock)"
command -v wasm-bindgen >/dev/null && wasm-bindgen --version | grep -q "$version" || cargo install wasm-bindgen-cli --version "$version" --locked
wasm-bindgen --target web --out-dir "$out/compiler" target/wasm32-unknown-unknown/release/anicraft_web_compile.wasm
# Self-hosted Ruffle, pinned.
tmp=$(mktemp -d)
(cd "$tmp" && npm pack --silent @ruffle-rs/ruffle@"$RUFFLE_VERSION" >/dev/null && tar xzf ./*.tgz)
cp -r "$tmp"/package/. "$out/ruffle/"
