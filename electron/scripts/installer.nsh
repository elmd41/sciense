!macro customInstall
  ; 添加开机自启动选项
  MessageBox MB_YESNO "是否设置开机自动启动？" IDYES setAutostart IDNO skipAutostart
  
  setAutostart:
    ; 写入注册表
    WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Sciense" "$INSTDIR\Sciense.exe"
    DetailPrint "已设置开机自启动"
    Goto doneAutostart
  
  skipAutostart:
    DetailPrint "跳过开机自启动设置"
  
  doneAutostart:
!macroend

!macro customUnInstall
  ; 卸载时删除开机自启动项
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Sciense"
  DetailPrint "已移除开机自启动"
!macroend
