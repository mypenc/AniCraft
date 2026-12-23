//! `cargo run -p anicraft-web-compile --example build -- game.fla out.swf [class.as...]`
#![allow(clippy::unwrap_used, clippy::print_stdout)]

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let fla = std::fs::read(&args[0]).unwrap();
    let names = args[2..].to_vec();
    let sources = names.iter().map(|p| std::fs::read_to_string(p).unwrap().trim_start_matches('\u{feff}').to_owned()).collect();
    let out = anicraft_web_compile::compile_movie(&fla, names, sources).unwrap();
    std::fs::write(&args[1], out.swf()).unwrap();
    println!("{}", out.report());
}
