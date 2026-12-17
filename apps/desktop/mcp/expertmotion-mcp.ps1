# ADR-044 "Hubungkan Claude (MCP)": the stdio side for Claude Desktop / Claude Code.
# Started as: powershell.exe -NoProfile -ExecutionPolicy Bypass -File "<install>\resources\mcp\expertmotion-mcp.ps1"
# Reads newline-delimited JSON-RPC on stdin, forwards each message to the running Local Service (POST /mcp) with the MCP token
# from %APPDATA%\Expertmotion\mcp-connection.json (written by the Service while MCP is on), writes the response line to stdout.
# Starts Expertmotion once when it is not reachable. Loopback only; never touches the Service Token or the keyring.
# (An Electron GUI process gets no stdin/stdout pipes on Windows, so the bridge cannot live in Expertmotion.exe itself.)
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
[Console]::InputEncoding = $utf8
[Console]::OutputEncoding = $utf8
$stdin = New-Object System.IO.StreamReader([Console]::OpenStandardInput(), $utf8)
$stdout = New-Object System.IO.StreamWriter([Console]::OpenStandardOutput(), $utf8)
$stdout.AutoFlush = $true

$connFile = Join-Path $env:APPDATA 'Expertmotion\mcp-connection.json'
$exe = Join-Path (Split-Path (Split-Path $PSScriptRoot -Parent) -Parent) 'Expertmotion.exe'
if ($env:EXPERTMOTION_EXE) { $exe = $env:EXPERTMOTION_EXE }
$notConnected = 'Expertmotion is not reachable. Open Expertmotion and turn on Penyedia AI > Hubungkan Claude (MCP) (and keep Private Mode off), then try again.'
$script:launched = $false
$waitSeconds = 45
if ($env:EXPERTMOTION_MCP_WAIT) { $waitSeconds = [int]$env:EXPERTMOTION_MCP_WAIT }

function Read-Connection {
  try {
    $c = Get-Content -Raw -LiteralPath $connFile -Encoding UTF8 | ConvertFrom-Json
    if ($c.url -notmatch '^http://127\.0\.0\.1:\d{2,5}/mcp$') { return $null }
    if ($c.token -notmatch '^[A-Za-z0-9_-]{43}$') { return $null }
    return $c
  } catch { return $null }
}

function Send-Message([string]$body) {
  $deadline = (Get-Date).AddSeconds($waitSeconds)
  while ($true) {
    $c = Read-Connection
    if ($c) {
      try {
        $req = [System.Net.HttpWebRequest]::Create($c.url)
        $req.Method = 'POST'; $req.ContentType = 'application/json'; $req.Accept = 'application/json'
        $req.Headers.Add('Authorization', "Bearer $($c.token)")
        $req.Timeout = 900000; $req.ReadWriteTimeout = 900000; $req.Proxy = $null
        $bytes = $utf8.GetBytes($body)
        $req.ContentLength = $bytes.Length
        $s = $req.GetRequestStream(); $s.Write($bytes, 0, $bytes.Length); $s.Close()
        try { $resp = $req.GetResponse() } catch [System.Net.WebException] { if ($_.Exception.Response) { $resp = $_.Exception.Response } else { throw } }
        $status = [int]$resp.StatusCode
        $r = New-Object System.IO.StreamReader($resp.GetResponseStream(), $utf8)
        $text = $r.ReadToEnd(); $r.Close(); $resp.Close()
        return @{ status = $status; text = $text }
      } catch { }
    }
    if (-not $script:launched) {
      $script:launched = $true
      if (Test-Path -LiteralPath $exe) { try { Start-Process -FilePath $exe -WorkingDirectory (Split-Path $exe -Parent) | Out-Null } catch { } }
    }
    if ((Get-Date) -gt $deadline) { return $null }
    Start-Sleep -Milliseconds 1000
  }
}

function Write-Error-Line($id, [int]$code, [string]$message) {
  $o = [ordered]@{ jsonrpc = '2.0'; id = $id; error = [ordered]@{ code = $code; message = $message } }
  $stdout.WriteLine(($o | ConvertTo-Json -Compress -Depth 5))
}

while ($null -ne ($line = $stdin.ReadLine())) {
  $line = $line.Trim()
  if (-not $line) { continue }
  try { $msg = $line | ConvertFrom-Json } catch { Write-Error-Line $null -32700 'Parse error'; continue }
  $isRequest = $null -ne $msg.PSObject.Properties['id']
  $r = Send-Message $line
  if (-not $r) { if ($isRequest) { Write-Error-Line $msg.id -32001 $notConnected }; continue }
  if ($r.status -eq 202 -or -not $r.text) { continue }
  $text = $r.text
  # a guard refusal (MCP off, 401) carries "id": null — answer with the request's id so the client can match it
  if ($isRequest -and $text -match '"id":null') { $text = $text -replace '"id":null', ('"id":' + ($msg.id | ConvertTo-Json -Compress)) }
  $stdout.WriteLine($text)
}
