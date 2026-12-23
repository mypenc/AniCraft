//! Compiles a Flash `.fla` and its sibling `.as` files into an AS2 (AVM1) SWF, in the browser.

use wasm_bindgen::prelude::*;

/// A compiled movie and what the exporter had to leave out.
#[wasm_bindgen]
pub struct Compiled {
    swf: Vec<u8>,
    info: String,
}

#[wasm_bindgen]
impl Compiled {
    /// The SWF bytes.
    #[wasm_bindgen(getter)]
    pub fn swf(&self) -> Vec<u8> {
        self.swf.clone()
    }

    /// JSON: `{compiled, unsupported, notes}`.
    #[wasm_bindgen(getter)]
    pub fn info(&self) -> String {
        self.info.clone()
    }
}

/// Sets the fonts for laying out static text; a browser offers the compiler none of its own.
/// Call once, before [`compile`]; later calls are ignored.
#[wasm_bindgen]
pub fn set_fonts(regular: Vec<u8>, bold: Vec<u8>) {
    anicraft_text::Fonts::register(vec![regular.into(), bold.into()]);
}

/// `names[i]` is the file name of the ActionScript source `sources[i]`.
#[wasm_bindgen]
pub fn compile(fla: &[u8], names: Vec<String>, sources: Vec<String>) -> Result<Compiled, String> {
    let (doc, _) = anicraft_fla::import(fla).map_err(|e| e.to_string())?;
    let options = anicraft_swf::ExportOptions {
        version: 8,
        script_target: anicraft_doc::publish::SwfScriptTarget::ActionScript2,
        as2_files: names.into_iter().zip(sources).collect(),
        ..Default::default()
    };
    let out = anicraft_swf::export(&doc, &options)?;
    let info = serde_json::json!({
        "compiled": out.report.scripts_compiled,
        "unsupported": out.report.scripts_unsupported,
        "notes": out.report.notes,
    });
    Ok(Compiled { swf: out.swf, info: info.to_string() })
}
