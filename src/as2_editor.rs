//! Syntax colouring and word completion for ActionScript in the Actions panel.

const KEYWORDS: &[&str] = &["break", "case", "class", "continue", "default", "delete", "do", "else", "false", "for", "function", "if", "in", "import", "new", "null", "return", "static", "switch", "this", "true", "typeof", "undefined", "var", "void", "while", "with", "extends", "private", "public"];
const NAMES: &[&str] = &["_root", "_parent", "_global", "_x", "_y", "_xscale", "_yscale", "_rotation", "_alpha", "_visible", "_width", "_height", "_currentframe", "_totalframes", "_xmouse", "_ymouse", "_quality", "attachMovie", "createEmptyMovieClip", "createTextField", "duplicateMovieClip", "removeMovieClip", "gotoAndPlay", "gotoAndStop", "nextFrame", "prevFrame", "play", "stop", "trace", "onEnterFrame", "onPress", "onRelease", "onRollOver", "onRollOut", "onKeyDown", "onKeyUp", "onMouseDown", "onMouseUp", "onMouseMove", "onClipEvent", "on", "hitTest", "getDepth", "getNextHighestDepth", "swapDepths", "setMask", "startDrag", "stopDrag", "loadMovie", "loadVariables", "getTimer", "getURL", "setInterval", "clearInterval", "random", "Math", "Key", "Mouse", "Sound", "Color", "Array", "String", "Number", "Object", "XML", "LoadVars", "SharedObject", "Selection", "Stage", "length", "push", "splice", "charAt", "charCodeAt", "indexOf", "substr", "substring", "split", "join", "floor", "ceil", "round", "abs", "min", "max", "sqrt", "isDown", "getLocal", "flush", "attachSound", "setVolume", "textColor", "text"];

fn word(c: char) -> bool {
    c.is_alphanumeric() || c == '_' || c == '$'
}

/// Colours comments, strings, numbers, keywords and built-in names.
pub fn highlight(src: &str, font: &egui::FontId, plain: egui::Color32, dark: bool) -> egui::text::LayoutJob {
    let pick = |d: (u8, u8, u8), l: (u8, u8, u8)| {
        let c = if dark { d } else { l };
        egui::Color32::from_rgb(c.0, c.1, c.2)
    };
    let (comment, string, number, keyword, name) = (pick((120, 160, 110), (90, 120, 80)), pick((110, 200, 110), (0, 128, 0)), pick((230, 160, 90), (170, 80, 0)), pick((110, 160, 255), (0, 0, 200)), pick((120, 210, 220), (0, 105, 130)));
    let mut job = egui::text::LayoutJob::default();
    let mut rest = src;
    while let Some(first) = rest.chars().next() {
        let (len, color) = if rest.starts_with("//") {
            (rest.find('\n').unwrap_or(rest.len()), comment)
        } else if rest.starts_with("/*") {
            (rest.find("*/").map_or(rest.len(), |i| i + 2), comment)
        } else if first == '"' || first == '\'' {
            let mut escaped = false;
            let end = rest.char_indices().skip(1).find(|&(_, c)| {
                let stop = !escaped && (c == first || c == '\n');
                escaped = !escaped && c == '\\';
                stop
            });
            (end.map_or(rest.len(), |(i, c)| i + c.len_utf8()), string)
        } else if word(first) {
            let len = rest.find(|c: char| !word(c)).unwrap_or(rest.len());
            let w = rest.get(..len).unwrap_or(rest);
            let color = if first.is_ascii_digit() { number } else if KEYWORDS.contains(&w) { keyword } else if NAMES.contains(&w) { name } else { plain };
            (len, color)
        } else {
            (first.len_utf8(), plain)
        };
        let (token, after) = rest.split_at(len.max(first.len_utf8()));
        job.append(token, 0.0, egui::TextFormat { font_id: font.clone(), color, ..Default::default() });
        rest = after;
    }
    job
}

/// The word being typed before character `cursor`, and what could finish it: built-in names,
/// keywords and words already in the script.
pub fn completions(src: &str, cursor: usize) -> (String, Vec<String>) {
    let before: Vec<char> = src.chars().take(cursor).collect();
    let start = before.iter().rposition(|c| !word(*c)).map_or(0, |i| i + 1);
    let prefix: String = before.iter().skip(start).collect();
    if prefix.len() < 2 {
        return (prefix, Vec::new());
    }
    let lower = prefix.to_lowercase();
    let mut found: Vec<String> = Vec::new();
    for w in NAMES.iter().chain(KEYWORDS).copied().chain(src.split(|c: char| !word(c))) {
        if w != prefix && w.to_lowercase().starts_with(&lower) && !found.iter().any(|f| f == w) {
            found.push(w.to_string());
        }
    }
    found.truncate(8);
    (prefix, found)
}

/// A multiline code editor with colouring and a row of completions (Tab takes the first).
/// Returns whether `code` changed.
pub fn editor(ui: &mut egui::Ui, id: egui::Id, code: &mut String, font: egui::FontId, margin: i8, hint: &str) -> egui::Response {
    let cursor = egui::text_edit::TextEditState::load(ui.ctx(), id).and_then(|s| s.cursor.char_range()).map(|r| r.primary.index.0);
    let (prefix, found) = cursor.map(|c| completions(code, c)).unwrap_or_default();
    let tab = !found.is_empty() && ui.memory(|m| m.has_focus(id)) && ui.input_mut(|i| i.consume_key(egui::Modifiers::NONE, egui::Key::Tab));
    let plain = ui.visuals().text_color();
    let dark = ui.visuals().dark_mode;
    let layout_font = font.clone();
    let mut layouter = move |ui: &egui::Ui, buf: &dyn egui::TextBuffer, _wrap: f32| {
        let job = highlight(buf.as_str(), &layout_font, plain, dark);
        ui.fonts_mut(|f| f.layout_job(job))
    };
    ui.vertical(|ui| {
        let mut response = ui.add(egui::TextEdit::multiline(code).id(id).code_editor().font(font).margin(egui::Margin::symmetric(6, margin)).desired_rows(12).desired_width(f32::INFINITY).hint_text(hint).layouter(&mut layouter));
        let mut chosen = if tab { found.first().cloned() } else { None };
        if !found.is_empty() {
            ui.horizontal_wrapped(|ui| {
                for w in &found {
                    if ui.small_button(w).clicked() {
                        chosen = Some(w.clone());
                    }
                }
            });
        }
        if let (Some(w), Some(at)) = (chosen, cursor) {
            let start = at.saturating_sub(prefix.chars().count());
            let byte = |n: usize| code.char_indices().nth(n).map_or(code.len(), |(i, _)| i);
            let range = byte(start)..byte(at);
            code.replace_range(range, &w);
            if let Some(mut state) = egui::text_edit::TextEditState::load(ui.ctx(), id) {
                let end = egui::text::CCursor::new(start + w.chars().count());
                state.cursor.set_char_range(Some(egui::text::CCursorRange::one(end)));
                state.store(ui.ctx(), id);
            }
            ui.memory_mut(|m| m.request_focus(id));
            response.mark_changed();
        }
        response
    })
    .inner
}
