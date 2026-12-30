#!/usr/bin/env python3
"""
Losslessly rebuilds a glTF 2.0 (.glb) binary buffer while recompressing embedded
PNG textures to crisp 1024x1024 4:4:4 JPEG (no chroma subsampling -> clean normals)
so Meshy 2K PBR .glb assets drop from ~10 MB to ~1 MB for instant Web/Mobile loading.
"""
import io
import json
import struct
import sys
from PIL import Image

MAX_SIZE = 1024
JPEG_QUALITY = 90

def compress_glb(in_path: str, out_path: str | None = None):
    if out_path is None:
        out_path = in_path

    with open(in_path, "rb") as f:
        data = f.read()

    if len(data) < 20 or data[:4] != b"glTF":
        raise ValueError(f"Invalid GLB: {in_path}")

    offset = 12
    gltf = None
    bin_chunk = b""
    while offset + 8 <= len(data):
        clen, ctype = struct.unpack_from("<II", data, offset)
        cdata = data[offset + 8 : offset + 8 + clen]
        if ctype == 0x4E4F534A:
            gltf = json.loads(cdata.decode("utf-8"))
        elif ctype == 0x004E4942:
            bin_chunk = cdata
        offset += 8 + clen

    if gltf is None:
        raise ValueError("Missing JSON chunk")

    images = gltf.get("images", [])
    bvs = gltf.get("bufferViews", [])
    if not images or not bvs:
        return

    image_bv_indices = {img["bufferView"] for img in images if "bufferView" in img}

    # Rebuild binary buffer: copy non-image bufferViews verbatim, recompress image bufferViews
    new_bin_parts = []
    cur_offset = 0

    def append_aligned(chunk: bytes) -> tuple[int, int]:
        nonlocal cur_offset
        pad = (4 - (cur_offset % 4)) % 4
        if pad:
            new_bin_parts.append(b"\x00" * pad)
            cur_offset += pad
        start = cur_offset
        new_bin_parts.append(chunk)
        cur_offset += len(chunk)
        return start, len(chunk)

    # Map bufferView -> image objects referencing it
    bv_to_imgs = {}
    for img in images:
        bv_idx = img.get("bufferView")
        if bv_idx is not None:
            bv_to_imgs.setdefault(bv_idx, []).append(img)

    for idx, bv in enumerate(bvs):
        bo = bv.get("byteOffset", 0)
        bl = bv["byteLength"]
        raw = bin_chunk[bo : bo + bl]
        if idx in image_bv_indices:
            im = Image.open(io.BytesIO(raw))
            if im.width > MAX_SIZE or im.height > MAX_SIZE:
                im.thumbnail((MAX_SIZE, MAX_SIZE), Image.Resampling.LANCZOS)
            # Keep PNG if image actually uses non-opaque alpha; else 4:4:4 JPEG
            has_alpha = im.mode in ("RGBA", "LA") and im.getextrema()[-1][0] < 254
            out_buf = io.BytesIO()
            if has_alpha:
                im.save(out_buf, format="PNG", optimize=True)
                mime = "image/png"
            else:
                if im.mode != "RGB":
                    im = im.convert("RGB")
                im.save(out_buf, format="JPEG", quality=JPEG_QUALITY, subsampling=0, optimize=True)
                mime = "image/jpeg"
            compressed = out_buf.getvalue()
            new_off, new_len = append_aligned(compressed)
            bv["byteOffset"] = new_off
            bv["byteLength"] = new_len
            for img in bv_to_imgs[idx]:
                img["mimeType"] = mime
        else:
            new_off, new_len = append_aligned(raw)
            bv["byteOffset"] = new_off
            bv["byteLength"] = new_len

    new_bin = b"".join(new_bin_parts)
    bin_pad = (4 - (len(new_bin) % 4)) % 4
    if bin_pad:
        new_bin += b"\x00" * bin_pad

    if gltf.get("buffers"):
        gltf["buffers"][0]["byteLength"] = len(new_bin)

    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    json_pad = (4 - (len(json_bytes) % 4)) % 4
    if json_pad:
        json_bytes += b" " * json_pad

    total_len = 12 + 8 + len(json_bytes) + 8 + len(new_bin)
    header = struct.pack("<4sII", b"glTF", 2, total_len)
    json_hdr = struct.pack("<II", len(json_bytes), 0x4E4F534A)
    bin_hdr = struct.pack("<II", len(new_bin), 0x004E4942)

    with open(out_path, "wb") as f:
        f.write(header + json_hdr + json_bytes + bin_hdr + new_bin)

    print(f"[CompressGLB] {out_path}: {len(data)/1024:.0f} KB -> {total_len/1024:.0f} KB")

if __name__ == "__main__":
    for p in sys.argv[1:]:
        compress_glb(p)
