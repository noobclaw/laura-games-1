"""Verify the release APK and the exact signed bundle before uploading."""
import os
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile


def run(*args):
    return subprocess.check_output(args, text=True)


def require(ok, message):
    if not ok:
        raise SystemExit(f"::error::{message}")


def check_libs(archive):
    count = 0
    with ZipFile(archive) as package, TemporaryDirectory() as tmp:
        lib = Path(tmp) / "lib.so"
        for entry in package.infolist():
            if not entry.filename.endswith(".so"):
                continue
            lib.write_bytes(package.read(entry))
            with lib.open("rb") as stream:
                ident = stream.read(5)
            require(ident in (b"\x7fELF\x01", b"\x7fELF\x02"), f"Invalid ELF: {entry.filename}")
            if ident[-1] != 2:
                continue
            headers = run("readelf", "-lW", lib)
            loads = [row.split() for row in headers.splitlines() if row.strip().startswith("LOAD ")]
            require(loads, f"No LOAD segments in {entry.filename}")
            for row in loads:
                align = int(row[-1], 0)
                offset, vaddr = int(row[1], 0), int(row[2], 0)
                require(align >= 16384 and align & (align - 1) == 0 and (vaddr - offset) % 16384 == 0,
                        f"{entry.filename} is not 16 KB aligned: {row}")
            count += 1
    print(f"{archive.name}: verified 16 KB alignment for {count} 64-bit native libraries")


def verify():
    out = Path(os.environ["APP_DIR"]) / "app/build/outputs"
    apk = out / "apk/release/app-release.apk"
    aab = out / "bundle/release/app-release.aab"
    tools = Path(os.environ["ANDROID_HOME"]) / "build-tools/36.0.0"
    package = "com.coinnaut.hexvial"
    badging = run(tools / "aapt2", "dump", "badging", apk)
    header = next(line for line in badging.splitlines() if line.startswith("package: "))
    print(header)
    require(header.startswith(f"package: name='{package}' "), "Unexpected application ID")
    require("compileSdkVersion='36'" in header, "Expected compileSdk 36")
    require("targetSdkVersion:'36'" in badging.splitlines(), "Expected targetSdk 36")
    require(f"versionCode='{os.environ['GITHUB_RUN_NUMBER']}'" in header, "Wrong version code")
    permissions = run(tools / "aapt2", "dump", "permissions", apk)
    print(permissions)
    require("android.permission.INTERNET" not in permissions, "INTERNET permission forbidden")
    billing = "name='com.android.vending.BILLING'" in permissions
    require(billing, "Missing Google Play BILLING permission")
    require("versionName='1.2.0'" in header, "Expected HexVial 1.2.0")
    for archive, prefix in ((apk, ""), (aab, "base/")):
        with ZipFile(archive) as package_zip:
            js = package_zip.read(prefix + "assets/hexvial/game.js")
            require(b"const IOS_FREE_TRIAL=true" in js and b"window.HexVialAndroid.store(action)" in js,
                    f"{archive.name} is missing the Android trial bridge")

    certs = run(tools / "apksigner", "verify", "--print-certs", apk)
    dns = re.findall(r"^Signer #\d+ certificate DN: (.+)$", certs, re.M)
    require(len(dns) == 1 and re.search(r"(?:^|,\s*)CN=CoinNaut(?:,|$)", dns[0])
            and "android debug" not in dns[0].lower(), f"Unexpected APK signer: {dns}")
    digest = re.search(r"certificate SHA-256 digest: ([0-9a-fA-F]+)", certs)[1]
    result = run("jarsigner", "-verify", aab)
    require("jar verified." in result and "unsigned entries" not in result, "Invalid AAB signature")
    bundle_cert = run("keytool", "-printcert", "-jarfile", aab)
    fingerprint = re.search(r"SHA256:\s*([0-9A-Fa-f:]+)", bundle_cert)[1]
    require(fingerprint.replace(":", "").lower() == digest.lower(), "APK and AAB signers differ")
    print(f"Verified APK and AAB signed by {dns[0]}")
    for archive in (apk, aab):
        check_libs(archive)


if __name__ == "__main__":
    verify()
