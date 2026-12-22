//! Fills a folder with packed copies of the sound files of another folder.
//!   packer FROM TO
//! Wave files become NAME.wav.pk and are unpacked again to prove that nothing changed. Other files are copied.
//! Files that are already packed and not older than their source are left alone. Leftovers are removed.
#[path = "../../../src-tauri/src/wave.rs"]
mod wave;

use std::collections::BTreeSet;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::sync::atomic::{AtomicU64, Ordering};

fn list(dir: &Path, out: &mut Vec<PathBuf>) -> std::io::Result<()> {
    for e in fs::read_dir(dir)? {
        let p = e?.path();
        if p.is_dir() { list(&p, out)? } else { out.push(p) }
    }
    Ok(())
}
fn one(from: &Path, to: &Path) -> Result<bool, String> {
    let say = |e: std::io::Error| format!("{}: {e}", from.display());
    let was = fs::metadata(from).and_then(|m| m.modified()).map_err(say)?;
    if fs::metadata(to).and_then(|m| m.modified()).is_ok_and(|t| t >= was) {
        return Ok(false);
    }
    if let Some(dir) = to.parent() {
        fs::create_dir_all(dir).map_err(say)?;
    }
    let raw = fs::read(from).map_err(say)?;
    let body = if to.extension().is_some_and(|e| e == "pk") {
        let p = wave::pack(&raw).ok_or(format!("{} is not a 16-bit wave file", from.display()))?;
        if wave::unpack(&p).as_deref() != Some(&raw[..]) {
            return Err(format!("{} did not come back unchanged", from.display()));
        }
        p
    } else {
        raw
    };
    // A stopped run must not leave half a file that looks finished.
    let part = to.with_extension("part");
    fs::write(&part, body).and_then(|()| fs::rename(&part, to)).map_err(say)?;
    Ok(true)
}

fn main() {
    let args: Vec<PathBuf> = std::env::args_os().skip(1).map(PathBuf::from).collect();
    let [from, to] = &args[..] else {
        eprintln!("packer FROM TO");
        std::process::exit(2);
    };
    let mut files = Vec::new();
    list(from, &mut files).expect("the sound folder can be read");
    let jobs: Vec<(PathBuf, PathBuf)> = files
        .into_iter()
        .map(|f| {
            let mut t = to.join(f.strip_prefix(from).expect("inside the folder")).into_os_string();
            if f.extension().is_some_and(|e| e == "wav") {
                t.push(".pk");
            }
            (f, PathBuf::from(t))
        })
        .collect();
    let want: BTreeSet<PathBuf> = jobs.iter().map(|j| j.1.clone()).collect();
    let queue = Mutex::new(jobs.iter());
    let errors = Mutex::new(Vec::new());
    let made = AtomicU64::new(0);
    // One processor stays free for the person at the computer.
    let hands = std::thread::available_parallelism()
        .map_or(2, |n| n.get().saturating_sub(1))
        .clamp(1, 8);
    std::thread::scope(|s| {
        for _ in 0..hands {
            s.spawn(|| {
                loop {
                    let Some((f, t)) = queue.lock().expect("no job panics").next() else {
                        break;
                    };
                    match one(f, t) {
                        Ok(new) => {
                            made.fetch_add(u64::from(new), Ordering::Relaxed);
                        }
                        Err(e) => errors.lock().expect("no job panics").push(e),
                    }
                }
            });
        }
    });
    let mut have = Vec::new();
    list(to, &mut have).expect("the packed folder can be read");
    for f in have.iter().filter(|f| !want.contains(*f)) {
        fs::remove_file(f).expect("a leftover can be removed");
    }
    let size = |v: &mut dyn Iterator<Item = &PathBuf>| v.filter_map(|f| fs::metadata(f).ok()).map(|m| m.len()).sum::<u64>();
    let (a, b) = (size(&mut jobs.iter().map(|j| &j.0)), size(&mut jobs.iter().map(|j| &j.1)));
    let errors = errors.into_inner().expect("no job panics");
    errors.iter().for_each(|e| eprintln!("{e}"));
    println!(
        "{} files, {} packed now, {} MB instead of {} MB",
        jobs.len(),
        made.into_inner(),
        b / 1_000_000,
        a / 1_000_000
    );
    std::process::exit(i32::from(!errors.is_empty()));
}
