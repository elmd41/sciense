# 配置 Python 3.8 环境变量
$pythonPath = "D:\Python_V\pyshen3.8"
$scriptsPath = "D:\Python_V\pyshen3.8\Scripts"

# 获取当前用户 PATH
$currentPath = [Environment]::GetEnvironmentVariable("Path", "User")

# 检查是否已存在
if ($currentPath -like "*$pythonPath*") {
    Write-Host "PATH 已包含 Python 3.8 路径"
} else {
    # 添加到 PATH 开头
    $newPath = "$pythonPath;$scriptsPath;$currentPath"
    [Environment]::SetEnvironmentVariable("Path", $newPath, "User")
    Write-Host "已添加 Python 3.8 到用户环境变量"
    Write-Host "路径: $pythonPath"
    Write-Host "路径: $scriptsPath"
}

# 验证
Write-Host ""
Write-Host "验证安装:"
& "$pythonPath\python.exe" --version
& "$pythonPath\Scripts\pip.exe" --version

Write-Host ""
Write-Host "环境变量配置完成！请重启终端或重新打开命令行窗口生效。"
