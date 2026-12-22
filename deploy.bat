@echo off
REM Haris DevLab - deploy template ke Drive + katalog web
REM Pemakaian:  deploy <folder-template>    (contoh: deploy starlink)
node "%~dp0deploy\deploy.js" %*
