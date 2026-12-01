// Ventana nativa que carga la web de producción. La web no tiene acceso a
// las APIs de Tauri (sin IPC remoto): solo es un navegador dedicado.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("error al iniciar Convivo");
}
