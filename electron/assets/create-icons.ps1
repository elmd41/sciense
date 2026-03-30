# 使用 PowerShell 创建简单的 ICO 图标
Add-Type -AssemblyName System.Drawing

Write-Host "Creating icons..."

# 创建应用图标 (256x256)
$bmp = New-Object System.Drawing.Bitmap(256, 256)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = 'AntiAlias'

# 紫色渐变背景
$brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    (New-Object System.Drawing.Point(0, 0)),
    (New-Object System.Drawing.Point(256, 256)),
    [System.Drawing.Color]::FromArgb(79, 70, 229),
    [System.Drawing.Color]::FromArgb(124, 58, 237)
)
$g.FillEllipse($brush, 8, 8, 240, 240)

# 原子核 (黄色)
$yellowBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(252, 211, 77))
$g.FillEllipse($yellowBrush, 108, 108, 40, 40)

# 电子轨道 (蓝色)
$bluePen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(96, 165, 250), 6)
$bluePen.DashCap = 'Round'
$g.DrawEllipse($bluePen, 58, 98, 140, 60)

# 保存为 ICO
$icon = [System.Drawing.Icon]::FromHandle($bmp.GetHicon())
$stream = [System.IO.File]::OpenWrite("$PWD\icon.ico")
$icon.Save($stream)
$stream.Close()
Write-Host "Created icon.ico (256x256)"

# 创建托盘图标 (32x32)
$bmp32 = New-Object System.Drawing.Bitmap(32, 32)
$g32 = [System.Drawing.Graphics]::FromImage($bmp32)
$g32.SmoothingMode = 'AntiAlias'

# 紫色背景
$g32.FillEllipse($brush, 2, 2, 28, 28)

# 原子核
$g32.FillEllipse($yellowBrush, 14, 14, 4, 4)

# 保存托盘图标
$icon32 = [System.Drawing.Icon]::FromHandle($bmp32.GetHicon())
$stream32 = [System.IO.File]::OpenWrite("$PWD\tray.ico")
$icon32.Save($stream32)
$stream32.Close()
Write-Host "Created tray.ico (32x32)"

# 清理资源
$bmp.Dispose()
$bmp32.Dispose()
$g.Dispose()
$g32.Dispose()
$brush.Dispose()
$yellowBrush.Dispose()
$bluePen.Dispose()

Write-Host "Icons created successfully!"
