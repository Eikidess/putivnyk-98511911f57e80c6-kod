param(
    [string]$Proj = "C:\Users\roman\OneDrive\Рабочий стол\Впск",
    [string]$Out = ""
)

$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $Out) { $Out = Join-Path (Split-Path -Parent $here) "data\project.js" }
$utf8 = [System.Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = $utf8

function Read-Text($path) { [System.IO.File]::ReadAllText($path, $utf8).Replace("`r`n", "`n") }

function JsonStr([string]$s) {
    $sb = New-Object System.Text.StringBuilder ($s.Length + 64)
    [void]$sb.Append('"')
    foreach ($ch in $s.ToCharArray()) {
        $code = [int]$ch
        if ($ch -eq '"') { [void]$sb.Append('\"') }
        elseif ($ch -eq '\') { [void]$sb.Append('\\') }
        elseif ($code -eq 10) { [void]$sb.Append('\n') }
        elseif ($code -eq 13) { }
        elseif ($code -eq 9) { [void]$sb.Append('\t') }
        elseif ($ch -eq '<') { [void]$sb.Append('\u003c') }
        elseif ($code -lt 32 -or $code -eq 0x2028 -or $code -eq 0x2029) { [void]$sb.Append(('\u{0:x4}' -f $code)) }
        else { [void]$sb.Append($ch) }
    }
    [void]$sb.Append('"')
    $sb.ToString()
}

$fileList = @(
    ".editorconfig", ".gitattributes", ".gitignore", ".vscode/extensions.json", "README.md",
    "index.html", "map.html", "history.html", "compare.html",
    "css/base.css", "css/map.css", "css/search.css", "css/story.css",
    "js/theme-init.js", "js/theme.js", "js/layout.js", "js/utils.js", "js/search.js", "js/map.js", "js/history.js", "js/compare.js",
    "data/lyceum-data.js", "data/region-names.js", "data/surnames-data.js",
    "images/ukraine.svg", "images/background.webp",
    "tools/validate-data.html", "tools/validate-data.js"
)

$files = [ordered]@{}
$res = [ordered]@{}

foreach ($f in $fileList) {
    $full = Join-Path $Proj ($f -replace "/", "\")
    if ($f -eq "images/background.webp") {
        $files[$f] = "// Це зображення (картина), а не текст, тому показати його як код неможливо.`n// Його видно на сторінці «Сайт»: це напівпрозорий фон стартової сторінки.`n// Підключається в css/search.css рядком: background: url(`"../images/background.webp`") …"
        continue
    }
    $text = Read-Text $full
    if ($f -eq "data/surnames-data.js") {
        $res[$f] = $text
        $lines = $text -split "`n"
        $shown = ($lines | Select-Object -First 64) -join "`n"
        $files[$f] = $shown + "`n`n  // … далі йдуть ще 98 записів прізвищ у такому самому форматі (тут показано початок файлу)`n];"
        continue
    }
    if ($f -eq "images/ukraine.svg") {
        $res[$f] = $text
        $lines = $text -split "`n"
        $head = ($lines | Select-Object -First 13) -join "`n"
        $dLine = ($lines | Where-Object { $_ -match '^\s+d="' } | Select-Object -First 1).Trim()
        $short = $dLine.Substring(0, [Math]::Min($dLine.Length, 110)) + " … (ще кілька тисяч символів координат)`""
        $files[$f] = $head + "`n  <path`n     " + $short + "`n     title=`"Sevastpol' City`"`n     id=`"UA-40`" />`n  <!-- … далі ще 26 таких елементів <path>: по одному на кожну область (id=`"UA-43`", `"UA-71`", `"UA-18`" та інші) -->`n</svg>"
        continue
    }
    $files[$f] = $text
}

$timeline = [ordered]@{}
foreach ($f in $fileList) {
    if ($f -eq "images/background.webp") { continue }
    $raw = & git -C $Proj log --follow --format="%h|%ad|%s" --date=short -- $f 2>$null
    $items = @()
    foreach ($line in $raw) {
        if (-not $line) { continue }
        $p = $line -split "\|", 3
        $items += ,@($p[0], $p[1], $p[2])
    }
    $timeline[$f] = $items
}

$sb = New-Object System.Text.StringBuilder
[void]$sb.Append("window.GUIDE = {`n")
[void]$sb.Append("fileList: [" + (($fileList | ForEach-Object { JsonStr $_ }) -join ",") + "],`n")
[void]$sb.Append("nonCode: {`"images/background.webp`": true},`n")
[void]$sb.Append("startFile: `"index.html`",`n")
[void]$sb.Append("files: {`n")
[void]$sb.Append((($files.Keys | ForEach-Object { (JsonStr $_) + ": " + (JsonStr $files[$_]) }) -join ",`n"))
[void]$sb.Append("},`nres: {`n")
[void]$sb.Append((($res.Keys | ForEach-Object { (JsonStr $_) + ": " + (JsonStr $res[$_]) }) -join ",`n"))
[void]$sb.Append("},`ntimeline: {`n")
$tl = @()
foreach ($k in $timeline.Keys) {
    $entries = @()
    foreach ($e in $timeline[$k]) { $entries += ("{h:" + (JsonStr $e[0]) + ",d:" + (JsonStr $e[1]) + ",s:" + (JsonStr $e[2]) + "}") }
    $tl += ((JsonStr $k) + ": [" + ($entries -join ",") + "]")
}
[void]$sb.Append(($tl -join ",`n"))
[void]$sb.Append("},`nann: {}, idents: {}, dict: {}, qa: [], ref: [], uimap: []`n};`n")

[System.IO.File]::WriteAllText($Out, $sb.ToString(), $utf8)
"OK: $Out ($([Math]::Round((Get-Item $Out).Length / 1KB)) KB)"
