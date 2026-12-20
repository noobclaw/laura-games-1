@echo off
set "PAGE=file:///%~dp0hexvial/index.html"
start "" msedge.exe --app="%PAGE:\=/%" --start-maximized --disable-features=msEdgeSidebarV2
