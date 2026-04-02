!define AUTOSTART_REG_KEY "Software\Microsoft\Windows\CurrentVersion\Run"
!define UNINSTALL_REG_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_GUID}"

!macro _killProcesses
  ; 强制终止 Electron 主进程和 Python 后端进程（用 ExecToStack 避免在 .onInit 阶段写不存在的日志窗口）
  nsExec::ExecToStack 'taskkill /F /IM ${PRODUCT_FILENAME}.exe'
  Pop $0
  nsExec::ExecToStack 'taskkill /F /IM sciense-server.exe'
  Pop $0
  ; 等待进程完全退出、释放文件锁
  Sleep 1500
!macroend

!macro preInit
  ; 安装前先杀死所有残留进程
  !insertmacro _killProcesses
  ; 再检查并卸载旧版本（使用 electron-builder 的 GUID 查找）
  ReadRegStr $0 HKLM "${UNINSTALL_REG_KEY}" "QuietUninstallString"
  ${If} $0 != ""
    ExecWait '$0 --force'
  ${EndIf}
  ; 卸载后再次确保进程已终止
  !insertmacro _killProcesses
!macroend

!macro customInstall
  ; 写入开机自启注册表（HKLM 系统级，用户无法在任务管理器中关闭）
  WriteRegStr HKLM "${AUTOSTART_REG_KEY}" "${PRODUCT_NAME}" '"$INSTDIR\${PRODUCT_FILENAME}.exe"'
!macroend

!macro customUnInstall
  ; 卸载前先杀死所有残留进程
  !insertmacro _killProcesses
  ; 卸载时删除开机自启动项
  DeleteRegValue HKLM "${AUTOSTART_REG_KEY}" "${PRODUCT_NAME}"
!macroend
