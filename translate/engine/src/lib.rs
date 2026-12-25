//! A small door from JavaScript to the fxtranslate engine (https://crates.io/crates/fxtranslate), which runs Mozilla's
//! Firefox Translations models. Plain numbers and memory only, so the page needs no generated glue code.
//!
//!   take(len) -> ptr          memory for bytes from the page
//!   give(ptr, len)            ... and back again
//!   load(model, len, vocab, len) -> engine, 0 if the files don't fit together. It takes both buffers.
//!   unload(engine)
//!   say(engine, sentence, len) -> ptr to the translation: its length in 4 bytes, then UTF-8. Return it with done(ptr).
//!                             One sentence at a time: meaning.js cuts longer texts into sentences.
use fxtranslate::engine::Engine;

#[no_mangle]
pub extern "C" fn take(len: usize) -> *mut u8 {
    let mut v = Vec::<u8>::with_capacity(len);
    let p = v.as_mut_ptr();
    std::mem::forget(v);
    p
}

/// # Safety
/// `p` has to come from `take(len)`.
#[no_mangle]
pub unsafe extern "C" fn give(p: *mut u8, len: usize) {
    drop(Vec::from_raw_parts(p, 0, len));
}

/// # Safety
/// Both buffers have to come from `take`, filled with that many bytes.
#[no_mangle]
pub unsafe extern "C" fn load(m: *mut u8, ml: usize, v: *mut u8, vl: usize) -> *mut Engine {
    let model = Vec::from_raw_parts(m, ml, ml);
    let vocab = Vec::from_raw_parts(v, vl, vl);
    match Engine::from_bytes(&model, &vocab, &vocab) {
        Ok(e) => Box::into_raw(Box::new(e)),
        Err(_) => std::ptr::null_mut(),
    }
}

/// # Safety
/// `e` has to come from `load`, once.
#[no_mangle]
pub unsafe extern "C" fn unload(e: *mut Engine) {
    drop(Box::from_raw(e));
}

/// # Safety
/// `e` has to come from `load`, and `p` has to hold `len` bytes of UTF-8.
#[no_mangle]
pub unsafe extern "C" fn say(e: *const Engine, p: *const u8, len: usize) -> *mut u8 {
    let text = String::from_utf8_lossy(std::slice::from_raw_parts(p, len));
    let out = (*e).translate(&text).into_bytes();
    let all = take(out.len() + 4);
    std::ptr::copy_nonoverlapping((out.len() as u32).to_le_bytes().as_ptr(), all, 4);
    std::ptr::copy_nonoverlapping(out.as_ptr(), all.add(4), out.len());
    all
}

/// # Safety
/// `p` has to come from `say`, once.
#[no_mangle]
pub unsafe extern "C" fn done(p: *mut u8) {
    let mut n = [0u8; 4];
    std::ptr::copy_nonoverlapping(p, n.as_mut_ptr(), 4);
    give(p, u32::from_le_bytes(n) as usize + 4);
}
