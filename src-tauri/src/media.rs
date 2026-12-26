//! Read-only access to the packaged artwork and sound. Only plain relative names with a known ending are served.
//! The package holds sound in packed form (see `wave`). The page asks for the ordinary name and gets the ordinary file.
use crate::wave;
use std::fs;
use std::path::{Path, PathBuf};
use tauri::http::{Response, StatusCode, header};

pub fn kind(path: &str) -> Option<&'static str> {
    Some(match path.rsplit_once('.')?.1 {
        "png" => "image/png",
        "webp" => "image/webp",
        "svg" => "image/svg+xml",
        "wav" => "audio/wav",
        "ogg" => "audio/ogg",
        "mp3" => "audio/mpeg",
        "json" => "application/json",
        _ => return None,
    })
}

/// Resolves a requested name inside the media folder, or nothing.
pub fn locate(root: &Path, raw: &str) -> Option<PathBuf> {
    let name = raw.trim_start_matches('/');
    let clean = !name.is_empty()
        && name.split('/').all(|part| {
            !part.is_empty() && !part.starts_with('.') && part.bytes().all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'-' | b'_'))
        });
    (clean && kind(name).is_some()).then(|| root.join(name))
}

/// The file itself, or its packed copy restored to the original bytes.
fn load(path: &Path) -> Option<Vec<u8>> {
    if let Ok(body) = fs::read(path) {
        return Some(body);
    }
    let mut packed = path.as_os_str().to_owned();
    packed.push(".pk");
    wave::unpack(&fs::read(packed).ok()?)
}

pub fn serve(root: &Path, path: &str) -> Response<Vec<u8>> {
    let answer = |status: StatusCode, mime: &str, body: Vec<u8>| {
        Response::builder()
            .status(status)
            .header(header::CONTENT_TYPE, mime)
            .header(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*")
            .header(header::CACHE_CONTROL, "no-store")
            .header(header::X_CONTENT_TYPE_OPTIONS, "nosniff")
            .body(body)
            .expect("fixed headers are valid")
    };
    match locate(root, path).and_then(|p| load(&p).zip(kind(path))) {
        Some((body, mime)) => answer(StatusCode::OK, mime, body),
        None => answer(StatusCode::NOT_FOUND, "text/plain", Vec::new()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_plain_media_names_are_served() {
        let r = Path::new("root");
        assert_eq!(locate(r, "/art/limbo/sky.webp"), Some(r.join("art/limbo/sky.webp")));
        assert_eq!(
            locate(r, "audio/combat/scythe.open.wav"),
            Some(r.join("audio/combat/scythe.open.wav"))
        );
        for bad in [
            "",
            "/",
            "/../secret.json",
            "/art/../../x.json",
            "/art//x.json",
            "/C:/x.json",
            "/art\\x.json",
            "/%2e%2e/x.json",
            "/x.exe",
            "/art/.hidden.json",
        ] {
            assert_eq!(locate(r, bad), None, "{bad}");
        }
    }
    #[test]
    fn packed_sound_arrives_as_the_original() {
        let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../public");
        let own = std::env::temp_dir().join(format!("vertical-vania-media-{}", std::process::id()));
        fs::create_dir_all(own.join("audio")).unwrap();
        for (i, name) in ["audio/combat/scythe.open.wav", "afterfall/audio/fx/swap.wav"].iter().enumerate() {
            let raw = fs::read(root.join(name)).unwrap();
            fs::write(own.join(format!("audio/{i}.wav.pk")), wave::pack(&raw).unwrap()).unwrap();
            let r = serve(&own, &format!("/audio/{i}.wav"));
            assert_eq!(r.status(), StatusCode::OK);
            assert_eq!(r.headers()[header::CONTENT_TYPE], "audio/wav");
            assert!(r.body() == &raw, "{name}");
        }
        fs::write(own.join("audio/bad.wav.pk"), b"VVP1 damaged").unwrap();
        assert_eq!(serve(&own, "/audio/bad.wav").status(), StatusCode::NOT_FOUND);
        assert_eq!(serve(&own, "/audio/0.wav.pk").status(), StatusCode::NOT_FOUND);
        fs::remove_dir_all(own).unwrap();
    }
    #[test]
    fn supplied_files_arrive_whole() {
        let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../public");
        let r = serve(&root, "/ui/bell.svg");
        assert_eq!(r.status(), StatusCode::OK);
        assert_eq!(r.body(), &fs::read(root.join("ui/bell.svg")).unwrap());
        assert_eq!(serve(&root, "/ui/none.svg").status(), StatusCode::NOT_FOUND);
    }
}
