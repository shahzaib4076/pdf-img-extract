"""Start the backend and the Angular dev server for local development."""
import os
import shutil
import subprocess
import sys
import time
import webbrowser

BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(BACKEND_DIR)
FRONTEND_DIR = os.path.join(ROOT_DIR, "frontend")


def get_executable(name):
    """Find an executable (like npm) so the script works on any platform."""
    exe = shutil.which(name)
    if not exe:
        print(f"Error: could not find '{name}' on PATH.")
        sys.exit(1)
    return exe


def run_step(label, args, cwd):
    print(f"=== {label} ===")
    subprocess.run(args, cwd=cwd, check=True)


def stop_all(processes):
    for process in processes:
        if process.poll() is None:
            process.terminate()
    for process in processes:
        try:
            process.wait(timeout=10)
        except subprocess.TimeoutExpired:
            process.kill()


def main():
    python_exe = sys.executable
    npm_exe = get_executable("npm")
    children = []

    try:
        run_step(
            "Installing backend dependencies",
            [python_exe, "-m", "pip", "install", "-r", "requirements.txt"],
            BACKEND_DIR,
        )
        run_step("Installing frontend dependencies", [npm_exe, "ci"], FRONTEND_DIR)

        print("=== Starting backend on http://localhost:8000 ===")
        children.append(
            subprocess.Popen(
                [python_exe, "-m", "uvicorn", "main:app", "--reload", "--port", "8000"],
                cwd=BACKEND_DIR,
            )
        )

        print("=== Starting frontend on http://localhost:4200 ===")
        children.append(
            subprocess.Popen([npm_exe, "run", "start"], cwd=FRONTEND_DIR)
        )

        print("Waiting for the dev servers to compile...")
        time.sleep(6)
        print("Opening http://localhost:4200 in the default web browser...")
        webbrowser.open("http://localhost:4200")

        print("Dev servers are running. Press Ctrl+C to stop.")
        for child in children:
            child.wait()

    except subprocess.CalledProcessError as error:
        print(f"Error: dependency installation failed ({error}).")
    except KeyboardInterrupt:
        print("Caught Ctrl+C. Stopping dev servers...")
    finally:
        stop_all(children)
        print("Dev servers stopped.")


if __name__ == "__main__":
    main()
