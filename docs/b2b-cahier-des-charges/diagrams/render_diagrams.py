#!/usr/bin/env python3
import os
import glob
import urllib.request
import urllib.error

DIAGRAMS_DIR = os.path.dirname(os.path.abspath(__file__))

def render_puml_to_png(puml_path, output_png_path):
    print(f"Rendering {os.path.basename(puml_path)} -> {os.path.basename(output_png_path)}...")
    with open(puml_path, "r", encoding="utf-8") as f:
        puml_content = f.read()
    
    url = "https://kroki.io/plantuml/png"
    req = urllib.request.Request(
        url,
        data=puml_content.encode("utf-8"),
        headers={
            "Content-Type": "text/plain; charset=utf-8",
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
        }
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            png_bytes = resp.read()
            with open(output_png_path, "wb") as out_f:
                out_f.write(png_bytes)
            print(f"  [OK] Saved {output_png_path} ({len(png_bytes)} bytes)")
            return True
    except urllib.error.URLError as e:
        print(f"  [ERROR] Failed to render {puml_path}: {e}")
        return False

def main():
    puml_files = glob.glob(os.path.join(DIAGRAMS_DIR, "*.puml"))
    if not puml_files:
        print("No .puml files found in", DIAGRAMS_DIR)
        return
    
    success_count = 0
    for puml_file in puml_files:
        png_file = os.path.splitext(puml_file)[0] + ".png"
        if render_puml_to_png(puml_file, png_file):
            success_count += 1
            
    print(f"Finished rendering: {success_count}/{len(puml_files)} diagrams succeeded.")

if __name__ == "__main__":
    main()
