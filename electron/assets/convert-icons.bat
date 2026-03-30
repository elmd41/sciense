@echo off
REM SVG 转 ICO 转换脚本
REM 需要先安装 ImageMagick: https://imagemagick.org/script/download.php#windows

echo Converting SVG to ICO...

REM 检查 ImageMagick 是否安装
where magick >nul 2>&1
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] ImageMagick not found!
    echo.
    echo Please install ImageMagick from:
    echo https://imagemagick.org/script/download.php#windows
    echo.
    echo Or use online converter:
    echo https://icoconvert.com/
    echo https://convertio.co/svg-ico/
    echo.
    pause
    exit /b 1
)

REM 转换应用图标 (多尺寸)
echo Converting icon.svg to icon.ico...
magick convert icon.svg -define icon:auto-resize=256,128,96,64,48,32,16 icon.ico
if %errorlevel% neq 0 (
    echo [ERROR] Failed to convert icon.svg
    pause
    exit /b 1
)

REM 转换托盘图标 (单尺寸)
echo Converting tray.svg to tray.ico...
magick convert tray.svg -resize 32x32 tray.ico
if %errorlevel% neq 0 (
    echo [ERROR] Failed to convert tray.svg
    pause
    exit /b 1
)

echo.
echo ✓ Conversion complete!
echo   - icon.ico (multi-size)
echo   - tray.ico (32x32)
echo.
pause
