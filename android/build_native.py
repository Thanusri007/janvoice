import os, subprocess
from pathlib import Path
app=Path(__file__).resolve().parent
build=app/"build"
ndk=Path(os.environ.get("JANVOICE_NDK",build/"android-ndk-r28c"))
for abi in ["arm64-v8a","x86_64"]:
    target=build/abi
    subprocess.run(["cmake","-S",app,"-B",target,"-G","Ninja",
        "-DCMAKE_TOOLCHAIN_FILE="+(ndk/"build/cmake/android.toolchain.cmake").as_posix(),
        "-DANDROID_ABI="+abi,"-DANDROID_PLATFORM=android-29","-DANDROID_STL=c++_static",
        "-DCMAKE_BUILD_TYPE=Release","-DCMAKE_POLICY_VERSION_MINIMUM=3.5"],check=True)
    subprocess.run(["cmake","--build",target,"--target","janvoice","-j","5"],check=True)
