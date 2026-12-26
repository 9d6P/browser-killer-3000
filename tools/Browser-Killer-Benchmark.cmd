@echo off
setlocal
title Browser Killer - RAM and CPU benchmark
set "BK_SCRIPT=%~f0"
powershell.exe -NoLogo -NoProfile -Command "try { $code = [IO.File]::ReadAllText($env:BK_SCRIPT); & ([scriptblock]::Create(($code -split '(?m)^# POWERSHELL_START\r?$',2)[1])) } catch { Write-Host $_.Exception.Message -ForegroundColor Red; exit 1 }"
set "result=%errorlevel%"
echo.
pause
exit /b %result%
# POWERSHELL_START
$ErrorActionPreference = 'Stop'
$cores = [Environment]::ProcessorCount
$folder = Join-Path ([Environment]::GetFolderPath('MyDocuments')) ('Browser-Killer-Test-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
New-Item -Path $folder -ItemType Directory | Out-Null
$summary = Join-Path $folder 'Summary.csv'
$raw = Join-Path $folder 'Samples.csv'

function Get-BrowserSample([string]$exe) {
    $procs = @(Get-Process -Name $exe -ErrorAction SilentlyContinue | Where-Object { $_.SessionId -eq $script:sessionId })
    if (!$procs.Count) { throw "No $exe.exe processes in your Windows session." }
    $counters = Get-CimInstance -ClassName Win32_PerfRawData_PerfProc_Process -Filter "Name LIKE '$exe%'" -Property IDProcess,WorkingSetPrivate
    $ram = @{}
    foreach ($item in $counters) {
        if ($null -ne $item.WorkingSetPrivate) { $ram[[int]$item.IDProcess] = [double]$item.WorkingSetPrivate }
    }
    $times = @{}
    $bytes = 0.0
    foreach ($proc in $procs) {
        if (!$ram.ContainsKey($proc.Id)) { continue }
        try {
            $key = '{0}-{1}' -f $proc.Id,$proc.StartTime.Ticks
            $seconds = $proc.TotalProcessorTime.TotalSeconds
            if ($null -eq $seconds) { continue }
            $times[$key] = [double]$seconds
            $bytes += $ram[$proc.Id]
        } catch { continue }
    }
    if (!$times.Count) { throw 'No readable browser counters. Check Windows performance counters and browser permissions.' }
    [pscustomobject]@{Time=[Diagnostics.Stopwatch]::GetTimestamp(); CPU=$times; MB=$bytes/1MB; Skipped=$procs.Count-$times.Count}
}

function Measure-State([string]$exe,[string]$name,[string]$state) {
    Write-Host 'Settling for 40 seconds. Leave the browser alone and keep the popup closed.'
    Start-Sleep -Seconds 40
    $prev = Get-BrowserSample $exe
    $elapsed = 0.0
    $total = 0.0
    $weighted = 0.0
    $changes = 0
    $missing = $prev.Skipped
    $records = @()
    while ($elapsed -lt 60) {
        Write-Progress -Activity "$name - $state" -Status ("Sampling: {0:N0} / 60 seconds" -f $elapsed) -PercentComplete ($elapsed*100/60)
        Start-Sleep -Seconds 2
        $next = Get-BrowserSample $exe
        $dt = ($next.Time-$prev.Time)/[double][Diagnostics.Stopwatch]::Frequency
        $used = 0.0
        $matched = 0
        foreach ($key in $next.CPU.Keys) {
            if ($prev.CPU.ContainsKey($key)) {
                $used += [math]::Max(0.0,($next.CPU[$key]-$prev.CPU[$key]))
                $matched++
            }
        }
        if (!$matched) { throw 'Browser restarted during sampling. Repeat this state.' }
        $changes += $prev.CPU.Count+$next.CPU.Count-2*$matched
        $missing += $next.Skipped
        $total += $used
        $elapsed += $dt
        $weighted += $dt*($prev.MB+$next.MB)/2
        $records += [pscustomobject]@{
            Browser=$name; State=$state; LocalTime=(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')
            IntervalSeconds=[math]::Round($dt,3); PrivateRAM_MiB=[math]::Round($next.MB,2)
            CPU_Percent=[math]::Round(100*$used/$dt/$cores,4)
            Processes=$next.CPU.Count; Matched=$matched; Skipped=$next.Skipped
        }
        $prev = $next
    }
    Write-Progress -Activity "$name - $state" -Completed
    $records | Export-Csv -Path $raw -NoTypeInformation -Encoding UTF8 -Append
    [pscustomobject]@{MB=$weighted/$elapsed; CPU=100*$total/$elapsed/$cores; Changes=$changes; Missing=$missing; Seconds=$elapsed}
}

$script:sessionId = (Get-Process -Id $PID).SessionId
Write-Host 'BROWSER KILLER  |  WINDOWS PERFORMANCE TEST' -ForegroundColor Cyan
Write-Host "Reports: $folder"
Write-Host 'Tests all matching browser processes in this Windows session, including other profiles.'
Write-Host 'Save your work. Use a clean test profile with one about:blank tab and no other extensions.'
Write-Host 'Close other profiles of the browser being tested. Keep the same tabs, window size and focus.'
Write-Host 'Close DevTools. Avoid downloads, video or other activity. Do not let the PC sleep.'
Write-Host 'This script only measures. YOU set the timer states. Stop the timer if interrupted.'
Write-Host 'Allow about 7 minutes per browser plus setup. Ctrl+C cancels the script only.'
$targets = @(
    @{Name='Chrome'; Exe='chrome'; Page='chrome://extensions'},
    @{Name='Brave'; Exe='brave'; Page='brave://extensions'},
    @{Name='Firefox'; Exe='firefox'; Page='about:addons or about:debugging'}
)
$steps = [ordered]@{
    Disabled='Disable Browser Killer or leave it uninstalled. This is the baseline.'
    Off='Enable or load Browser Killer. Ensure the button says START (grey icon).'
    Running='Set a full SIX HOURS and click START. Check the red icon. Do not use a short timer.'
    Paused='Click Pause and check the green icon. Keep the timer paused.'
}
foreach ($target in $targets) {
    $name=$target.Name
    Write-Host "---- $name ----" -ForegroundColor Cyan
    if ((Read-Host "Open $name now. Enter to test or S to skip") -eq 's') { continue }
    Write-Host ("Manage the extension at " + $target.Page)
    $base=$null
    foreach ($state in $steps.Keys) {
        $m=$null
        while ($true) {
            Write-Host "$name / $state" -ForegroundColor Yellow
            Write-Host $steps[$state]
            Write-Host 'Close the extension manager and popup. Leave just the blank tab.'
            if ((Read-Host 'Press Enter when ready or Q to skip the rest of this browser') -eq 'q') {break}
            try {
                $m=Measure-State $target.Exe $name $state
                if ($state -eq 'Disabled') { $base=$m }
                $row=[pscustomobject]@{
                    Browser=$name; State=$state; PrivateRAM_MiB=[math]::Round($m.MB,2)
                    CPU_Percent=[math]::Round($m.CPU,4)
                    RAM_Delta_MiB=[math]::Round(($m.MB-$base.MB),2)
                    CPU_Delta_Points=[math]::Round(($m.CPU-$base.CPU),4)
                    Seconds=[math]::Round($m.Seconds,1); ProcessChanges=$m.Changes; SkippedReadings=$m.Missing
                }
                $row | Export-Csv -Path $summary -NoTypeInformation -Encoding UTF8 -Append
                $row | Format-Table Browser,State,PrivateRAM_MiB,CPU_Percent,RAM_Delta_MiB,CPU_Delta_Points -AutoSize | Out-Host
                if ($m.Changes -or $m.Missing) { Write-Warning 'Processes changed or were unreadable. CPU may be understated.' }
                break
            } catch { $m=$null; Write-Warning $_.Exception.Message }
        }
        if (!$m) { break }
    }
    Write-Host "Before continuing, STOP any active or paused $name timer." -ForegroundColor Yellow
}
if (Test-Path $summary) {
    Import-Csv $summary | Format-Table Browser,State,PrivateRAM_MiB,CPU_Percent,RAM_Delta_MiB,CPU_Delta_Points -AutoSize | Out-Host
    Write-Host 'CPU is a percentage of total logical CPU capacity. RAM is summed private working set.'
    Write-Host 'Deltas estimate overhead versus Disabled. Background noise can produce negative values.'
    Write-Host 'For small differences, repeat the run and compare the medians. Results are saved in:'
    Write-Host $folder -ForegroundColor Green
} else { Write-Host 'No completed measurements.' }
