//! Durable files in the app data folder. A slot is one file with a temporary and a backup sibling.
//! Every change writes and syncs a new file first and then renames it, so a power cut leaves either
//! the old state or the new one.
use serde::Serialize;
use std::fs::{self, File};
use std::io::{ErrorKind, Read, Write};
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

/// The game refuses saves above 8 MiB. A little more is read so that it can say so itself.
pub const MAX_BYTES: u64 = 9 * 1024 * 1024;

#[derive(Serialize, Debug, PartialEq)]
pub struct Copies {
    pub primary: Option<String>,
    pub backup: Option<String>,
    pub temp: Option<String>,
}

type Res<T> = Result<T, String>;

fn say(what: &str) -> impl Fn(std::io::Error) -> String + '_ {
    // Paths are left out on purpose: messages may end up in a shared report.
    move |e| format!("{what} ({})", e.kind())
}

fn file(dir: &Path, slot: u8, ext: &str) -> Res<PathBuf> {
    if !(1..=3).contains(&slot) {
        return Err("There is no such save slot.".into());
    }
    Ok(dir.join(format!("slot-{slot}.{ext}")))
}

pub fn text_of(path: &Path) -> Res<Option<String>> {
    let f = match File::open(path) {
        Ok(f) => f,
        Err(e) if e.kind() == ErrorKind::NotFound => return Ok(None),
        Err(e) => return Err(say("A save file could not be opened.")(e)),
    };
    let mut bytes = Vec::new();
    f.take(MAX_BYTES + 1)
        .read_to_end(&mut bytes)
        .map_err(say("A save file could not be read."))?;
    // Damaged bytes are passed on as text, fail the checksum in the game and are kept aside there.
    Ok(Some(String::from_utf8_lossy(&bytes).into_owned()))
}

fn sync_dir(dir: &Path) {
    // Windows has no directory sync. A failure elsewhere only weakens the guarantee against power loss.
    #[cfg(unix)]
    let _ = File::open(dir).and_then(|d| d.sync_all());
    #[cfg(not(unix))]
    let _ = dir;
}

fn put(path: &Path, text: &str) -> Res<()> {
    if text.len() as u64 > MAX_BYTES {
        return Err("This save is too large.".into());
    }
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(say("The save folder could not be created."))?;
    }
    let mut f = File::create(path).map_err(say("The save could not be written."))?;
    f.write_all(text.as_bytes()).map_err(say("The save could not be written."))?;
    f.sync_all().map_err(say("The save could not be written."))?;
    drop(f);
    if text_of(path)?.as_deref() != Some(text) {
        return Err("The save could not be verified after writing.".into());
    }
    Ok(())
}

fn remove(path: &Path) -> Res<()> {
    match fs::remove_file(path) {
        Err(e) if e.kind() != ErrorKind::NotFound => Err(say("An old save file could not be removed.")(e)),
        _ => Ok(()),
    }
}

pub fn read(dir: &Path, slot: u8) -> Res<Copies> {
    Ok(Copies {
        primary: text_of(&file(dir, slot, "json")?)?,
        backup: text_of(&file(dir, slot, "json.bak")?)?,
        temp: text_of(&file(dir, slot, "json.tmp")?)?,
    })
}

/// Temp, verify, rotate a readable primary to backup, promote.
pub fn write(dir: &Path, slot: u8, text: &str) -> Res<()> {
    let primary = file(dir, slot, "json")?;
    let temp = file(dir, slot, "json.tmp")?;
    put(&temp, text)?;
    if let Some(old) = text_of(&primary)?
        && serde_json::from_str::<serde::de::IgnoredAny>(&old).is_ok()
    {
        let next = file(dir, slot, "json.bak.new")?;
        put(&next, &old)?;
        fs::rename(&next, file(dir, slot, "json.bak")?).map_err(say("The backup could not be updated."))?;
    }
    fs::rename(&temp, &primary).map_err(say("The save could not be put in place."))?;
    sync_dir(dir);
    Ok(())
}

/// Installs one text as the only copy, or empties the slot.
pub fn replace(dir: &Path, slot: u8, text: Option<&str>) -> Res<()> {
    let primary = file(dir, slot, "json")?;
    if let Some(t) = text {
        let next = file(dir, slot, "json.new")?;
        put(&next, t)?;
        fs::rename(&next, &primary).map_err(say("The save could not be put in place."))?;
    }
    // Older copies go before an emptied primary, so a retired state can never come back.
    remove(&file(dir, slot, "json.bak")?)?;
    remove(&file(dir, slot, "json.tmp")?)?;
    if text.is_none() {
        remove(&primary)?;
    }
    sync_dir(dir);
    Ok(())
}

pub fn quarantine(dir: &Path, slot: u8, text: &str) -> Res<()> {
    let t = SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_millis());
    put(&file(dir, slot, &format!("broken-{t}.json"))?, text)
}

fn meta(dir: &Path, key: &str) -> Res<PathBuf> {
    if key.is_empty() || key.len() > 32 || !key.bytes().all(|b| b.is_ascii_lowercase()) {
        return Err("Unknown setting.".into());
    }
    Ok(dir.join(format!("meta-{key}.json")))
}
pub fn meta_get(dir: &Path, key: &str) -> Res<Option<String>> {
    text_of(&meta(dir, key)?)
}
pub fn meta_set(dir: &Path, key: &str, value: &str) -> Res<()> {
    let to = meta(dir, key)?;
    let next = to.with_extension("json.new");
    put(&next, value)?;
    fs::rename(&next, &to).map_err(say("A setting could not be stored."))
}

#[cfg(test)]
mod tests {
    use super::*;

    struct Dir(PathBuf);
    impl Dir {
        fn new(name: &str) -> Self {
            let d = std::env::temp_dir().join(format!("vertical-vania-test-{}-{name}", std::process::id()));
            let _ = fs::remove_dir_all(&d);
            Dir(d)
        }
    }
    impl Drop for Dir {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }
    fn some(s: &str) -> Option<String> {
        Some(s.into())
    }

    #[test]
    fn a_write_keeps_the_previous_state_as_backup() {
        let d = Dir::new("write");
        assert_eq!(
            read(&d.0, 1).unwrap(),
            Copies {
                primary: None,
                backup: None,
                temp: None
            }
        );
        write(&d.0, 1, "{\"a\":1}").unwrap();
        write(&d.0, 1, "{\"a\":2}").unwrap();
        assert_eq!(
            read(&d.0, 1).unwrap(),
            Copies {
                primary: some("{\"a\":2}"),
                backup: some("{\"a\":1}"),
                temp: None
            }
        );
        assert_eq!(read(&d.0, 2).unwrap().primary, None);
    }
    #[test]
    fn a_damaged_primary_never_replaces_a_good_backup() {
        let d = Dir::new("rotate");
        write(&d.0, 1, "{\"a\":1}").unwrap();
        write(&d.0, 1, "{\"a\":2}").unwrap();
        fs::write(d.0.join("slot-1.json"), [0xff, 0xfe, 0x00]).unwrap();
        assert!(read(&d.0, 1).unwrap().primary.is_some());
        write(&d.0, 1, "{\"a\":3}").unwrap();
        assert_eq!(read(&d.0, 1).unwrap().backup, some("{\"a\":1}"));
    }
    #[test]
    fn an_interrupted_write_leaves_both_the_old_state_and_the_finished_temporary_file() {
        let d = Dir::new("interrupt");
        write(&d.0, 1, "{\"a\":1}").unwrap();
        put(&d.0.join("slot-1.json.tmp"), "{\"a\":2}").unwrap();
        let c = read(&d.0, 1).unwrap();
        assert_eq!((c.primary, c.temp), (some("{\"a\":1}"), some("{\"a\":2}")));
    }
    #[test]
    fn a_reset_retires_every_older_copy() {
        let d = Dir::new("reset");
        write(&d.0, 3, "{\"a\":1}").unwrap();
        write(&d.0, 3, "{\"a\":2}").unwrap();
        replace(&d.0, 3, Some("{}")).unwrap();
        assert_eq!(
            read(&d.0, 3).unwrap(),
            Copies {
                primary: some("{}"),
                backup: None,
                temp: None
            }
        );
        replace(&d.0, 3, None).unwrap();
        assert_eq!(
            read(&d.0, 3).unwrap(),
            Copies {
                primary: None,
                backup: None,
                temp: None
            }
        );
    }
    #[test]
    fn broken_copies_are_kept_beside_the_slot() {
        let d = Dir::new("broken");
        quarantine(&d.0, 2, "{half").unwrap();
        let kept: Vec<_> = fs::read_dir(&d.0)
            .unwrap()
            .map(|e| e.unwrap().file_name().into_string().unwrap())
            .collect();
        assert_eq!(kept.len(), 1);
        assert!(kept[0].starts_with("slot-2.broken-"));
    }
    #[test]
    fn names_from_the_page_cannot_leave_the_folder() {
        let d = Dir::new("names");
        for slot in [0, 4, 255] {
            assert!(write(&d.0, slot, "{}").is_err());
        }
        for key in ["", "../x", "a/b", "A", "a.b", "a\\b"] {
            assert!(meta_set(&d.0, key, "1").is_err());
        }
        meta_set(&d.0, "slot", "2").unwrap();
        meta_set(&d.0, "slot", "3").unwrap();
        assert_eq!(meta_get(&d.0, "slot").unwrap(), some("3"));
    }
    #[test]
    fn oversized_text_is_refused() {
        let d = Dir::new("size");
        write(&d.0, 1, "{}").unwrap();
        assert!(write(&d.0, 1, &"x".repeat(MAX_BYTES as usize + 1)).is_err());
        assert_eq!(read(&d.0, 1).unwrap().primary, some("{}"));
    }
}
