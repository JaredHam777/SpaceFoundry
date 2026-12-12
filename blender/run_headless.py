"""Run an asset build script inside Blender headlessly.

Usage:
  python blender/run_headless.py blender/build_core.py [--blender PATH]

Finds blender.exe automatically (Blender 5.x or 4.x) unless --blender is given,
then runs the script with --background --python and streams its output.
"""
import os
import subprocess
import sys


def find_blender():
    candidates = []
    for root in (r"C:\Program Files\Blender Foundation", r"C:\Program Files"):
        if os.path.isdir(root):
            for name in sorted(os.listdir(root), reverse=True):
                p = os.path.join(root, name, "blender.exe")
                if os.path.isfile(p):
                    candidates.append(p)
    if not candidates:
        raise SystemExit("Could not find blender.exe; pass --blender PATH")
    return candidates[0]


def main():
    args = sys.argv[1:]
    blender = None
    if "--blender" in args:
        i = args.index("--blender")
        blender = args[i + 1]
        del args[i:i + 2]
    if not args:
        raise SystemExit("usage: python blender/run_headless.py <script.py> [--blender PATH]")
    script = os.path.abspath(args[0])
    extra = [a for a in args[1:] if a != "--"]
    if blender is None:
        blender = find_blender()
    cmd = [blender, "--background", "--factory-startup", "--python", script]
    if extra:
        cmd += ["--"] + extra
    print("RUN", " ".join(cmd))
    env = dict(os.environ)
    env["OF_HEADLESS"] = "1"
    proc = subprocess.run(cmd, capture_output=True, text=True, env=env)
    out = proc.stdout + proc.stderr
    # Surface just our result lines plus any traceback.
    for line in out.splitlines():
        if any(k in line for k in ("BUILD_RESULT", "Error", "Traceback", "error:", "Exception", "Saved", "Finished", "RUN")):
            print(line)
    if proc.returncode != 0:
        print("EXIT", proc.returncode)
        print(out[-3000:])
    sys.exit(proc.returncode)


if __name__ == "__main__":
    main()

