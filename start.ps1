$projectRoot = "C:\Users\shubham bajaj\OneDrive\Desktop\chatbot ppdf"
$env:Path = [System.Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [System.Environment]::GetEnvironmentVariable('Path','User')

$backend = Start-Process -FilePath "C:\Program Files\nodejs\node.exe" -ArgumentList "server.js" -WorkingDirectory "$projectRoot\backend" -PassThru
$frontend = Start-Process -FilePath "C:\Program Files\nodejs\node.exe" -ArgumentList "C:\Users\shubham bajaj\OneDrive\Desktop\chatbot ppdf\node_modules\vite\bin\vite.js","--host","0.0.0.0" -WorkingDirectory "$projectRoot\frontend" -PassThru

Write-Host "Backend PID: $($backend.Id)"
Write-Host "Frontend PID: $($frontend.Id)"
Write-Host "Open http://localhost:5173"
Write-Host "Backend health: http://localhost:3001/health"
