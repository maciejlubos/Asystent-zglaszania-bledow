# Laczy opisy projektow z projects/*.md w jeden plik js/projects-data.js.
# Uruchom po kazdej zmianie w folderze projects/:
#   powershell -ExecutionPolicy Bypass -File tools\build-projects.ps1
#
# Skrypt celowo zawiera tylko znaki ASCII (Windows PowerShell 5.1 czyta pliki
# bez BOM jako ANSI), polskie znaki w wyrazeniach regularnych skladane z [char]0xXXXX.

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$utf8 = New-Object System.Text.UTF8Encoding($false)

$projects = @()
foreach ($file in Get-ChildItem -Path (Join-Path $root 'projects') -Filter '*.md' | Sort-Object Name) {
    $text = [System.IO.File]::ReadAllText($file.FullName, $utf8) -replace "`r`n", "`n"

    # Naglowek (front matter) miedzy liniami ---
    $meta = @{}
    $body = $text
    if ($text -match '(?s)^---\n(.*?)\n---\n(.*)$') {
        $header = $Matches[1]
        $body = $Matches[2].Trim()
        foreach ($line in $header -split "`n") {
            if ($line -match '^\s*([\w-]+)\s*:\s*(.+?)\s*$') { $meta[$Matches[1]] = $Matches[2] }
        }
    }

    # Lista modulow z sekcji "## Moduly": linie "- **Nazwa** - opis" (myslnik lub polpauza)
    $modules = @()
    $sectionPattern = '(?s)## Modu' + [char]0x0142 + 'y\n(.*?)(\n## |\z)'
    $modulePattern  = '^- \*\*(.+?)\*\*\s*[' + [char]0x2013 + '-]\s*(.+)$'
    if ($body -match $sectionPattern) {
        foreach ($line in $Matches[1] -split "`n") {
            if ($line -match $modulePattern) {
                $modules += [pscustomobject]@{ name = $Matches[1]; description = $Matches[2].Trim() }
            }
        }
    }

    if (-not $meta.id -or -not $meta.nazwa) { throw "Brak pola id lub nazwa w naglowku pliku $($file.Name)" }
    if ($modules.Count -eq 0) { throw "Brak sekcji z lista modulow w pliku $($file.Name)" }

    $projects += [pscustomobject]@{
        id       = $meta.id
        name     = $meta.nazwa
        type     = $meta.typ
        modules  = $modules
        markdown = $body
    }
}

$json = ConvertTo-Json -InputObject $projects -Depth 5
$out = "// PLIK WYGENEROWANY przez tools/build-projects.ps1 z folderu projects/ - nie edytuj recznie.`n" +
       "window.App = window.App || {};`n" +
       "App.projects = $json;`n"

[System.IO.File]::WriteAllText((Join-Path $root 'js\projects-data.js'), $out, $utf8)
Write-Host "Zapisano js/projects-data.js ($($projects.Count) projekty)"
