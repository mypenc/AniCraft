//! Text export: dynamic and input fields become `DefineEditText`. Static text is drawn as
//! vector outlines (the `TextBlock` already stores laid-out glyph outlines) and is handled by
//! the shape encoder in [`crate::export`].

use anicraft_doc::{LineType, TextAlign, TextBlock, TextKind};
use anicraft_geom::Rect;
use crate::writer::{px_to_twips, Writer};

fn twips(v: f32) -> i32 {
    px_to_twips(v)
}

pub(crate) fn font_name(text: &TextBlock) -> &str {
    if text.font.trim().is_empty() { "_sans" } else { text.font.trim() }
}

/// `DefineFont2` (tag 48) body with no glyphs: the player draws with a font of this name.
pub(crate) fn device_font(font_id: u16, name: &str) -> Vec<u8> {
    let name = &name.as_bytes()[..name.len().min(255)];
    let mut w = Writer::new();
    w.u16(font_id);
    w.u8(0); // no layout, ANSI, narrow codes, regular
    w.u8(1); // Latin
    w.u8(name.len() as u8);
    w.bytes(name);
    w.u16(0); // NumGlyphs
    w.u16(2); // CodeTableOffset
    w.into_bytes()
}

/// `DefineEditText` (tag 37) body, without the tag header. `name` is the field's instance name.
/// Uses `HasFontClass` with the block's font family and `FontHeight` in twips, plus `HasLayout`
/// for alignment and leading (SWF v19 §11).
///
/// `font_id` names a [`device_font`] character. AVM1 players resolve a field's font through
/// one; only AVM2 movies can name a font class.
pub(crate) fn define_edit_text(char_id: u16, name: &str, text: &TextBlock, font_id: Option<u16>) -> Vec<u8> {
    let field = text.field.as_ref();
    let has_text = !text.text.is_empty();
    let multiline = field.is_some_and(|f| f.lines.multiline());
    let word_wrap = multiline && text.width.is_some();
    let password = field.is_some_and(|f| f.lines == LineType::Password);
    let readonly = field.is_none_or(|f| f.kind != TextKind::Input);
    let border = field.is_some_and(|f| f.border);
    let max_length = field.and_then(|f| (f.max_chars > 0).then_some(f.max_chars));
    let font_class = font_name(text);
    let font_height = twips(text.size.clamp(1.0, 1024.0)).clamp(20, i32::from(u16::MAX)) as u16;
    let align_code: u8 = match text.align {
        TextAlign::Left => 0,
        TextAlign::Right => 1,
        TextAlign::Center => 2,
    };
    let leading = twips(text.line_spacing).clamp(i32::from(i16::MIN), i32::from(i16::MAX)) as i16;

    let mut w = Writer::new();
    w.u16(char_id);
    let b = Rect::new(0.0, 0.0, text.box_width.max(0.0), text.box_height.max(0.0));
    w.rect(twips(b.min.x), twips(b.max.x), twips(b.min.y), twips(b.max.y));
    w.bit(has_text);
    w.bit(word_wrap); // WordWrap
    w.bit(multiline);
    w.bit(password);
    w.bit(readonly);
    w.bit(true); // HasTextColor
    w.bit(max_length.is_some());
    w.bit(font_id.is_some()); // HasFont
    w.bit(font_id.is_none()); // HasFontClass
    w.bit(false); // AutoSize
    w.bit(true); // HasLayout
    w.bit(false); // NoSelect
    w.bit(border);
    w.bit(false); // WasStatic
    w.bit(false); // HTML
    w.bit(false); // UseOutlines
    match font_id {
        Some(id) => w.u16(id),
        None => w.string(font_class),
    }
    w.u16(font_height);
    w.rgba(text.color);
    if let Some(n) = max_length {
        w.u16(n.clamp(0, u16::MAX as u32) as u16);
    }
    w.u8(align_code);
    w.u16(0); // LeftMargin
    w.u16(0); // RightMargin
    w.u16(0); // Indent
    w.i16(leading);
    w.string(name);
    if has_text {
        w.string(&text.text);
    }
    w.into_bytes()
}
