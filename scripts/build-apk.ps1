<#
  Builds the installable release APK on Windows.

  React Native's C++ modules (Reanimated, Worklets, Gesture Handler codegen...) are
  compiled with CMake + Ninja, whose object paths can exceed Windows' 260-character
  limit. Two measures keep them short without admin rights or registry changes:
    1. the Expo config plugin plugins/with-short-object-paths.js sets
       CMAKE_OBJECT_PATH_MAX so CMake hashes overlong object paths;
    2. Gradle runs from a short directory junction (default C:\Users\<you>\cal)
       pointing at this project, so the app module's own paths stay short.

  Usage:
    powershell -ExecutionPolicy Bypass -File scripts\build-apk.ps1
    powershell -ExecutionPolicy Bypass -File scripts\build-apk.ps1 -Install   # also installs on the connected device/emulator
#>
param(
  [string]$Junction = "$env:USERPROFILE\cal",
  [string]$JavaHome = "$env:USERPROFILE\Android\jdk17",
  [string]$AndroidHome = "$env:USERPROFILE\Android\Sdk",
  [string]$Abis = 'arm64-v8a,x86_64',
  [switch]$Install
)

$ErrorActionPreference = 'Stop'
$src = Split-Path -Parent $PSScriptRoot

if (Test-Path $Junction) {
  # The project may have moved since the junction was made: point it here again.
  # rmdir without /s removes only the link, never the folder it points to.
  $target = @((Get-Item $Junction).Target)[0]
  if ($target -and ($target.TrimEnd('\') -ne $src.TrimEnd('\'))) {
    Write-Host "Junction $Junction pointed to $target, repointing"
    cmd /c rmdir "$Junction"
  }
}
if (-not (Test-Path $Junction)) {
  Write-Host "Creating junction $Junction -> $src"
  cmd /c mklink /J "$Junction" "$src" | Out-Null
}

$env:JAVA_HOME = $JavaHome
$env:ANDROID_HOME = $AndroidHome
$env:ANDROID_SDK_ROOT = $AndroidHome
$env:NODE_ENV = 'production'

# Sync the native project with app.config.ts on every build, so the version and the
# permission texts never go stale. Without --clean, Gradle's caches are kept.
Push-Location $Junction
npx expo prebuild --platform android --no-install
$code = $LASTEXITCODE
Pop-Location
if ($code -ne 0) { throw "expo prebuild failed ($code)" }

Push-Location "$Junction\android"
& .\gradlew.bat assembleRelease "-PreactNativeArchitectures=$Abis" --console=plain
$code = $LASTEXITCODE
Pop-Location
if ($code -ne 0) { throw "Gradle build failed ($code)" }

$apk = "$src\android\app\build\outputs\apk\release\app-release.apk"
New-Item -ItemType Directory -Force "$src\dist" | Out-Null
Copy-Item $apk "$src\dist\cal-release.apk" -Force
Write-Host "APK: $src\dist\cal-release.apk"

if ($Install) {
  & "$AndroidHome\platform-tools\adb.exe" install -r "$src\dist\cal-release.apk"
}
