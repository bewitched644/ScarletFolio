[CmdletBinding()]
param(
    [string]$OutputDirectory = (Join-Path $PSScriptRoot '..\src-tauri\icons')
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$output = [IO.Path]::GetFullPath($OutputDirectory)
New-Item -ItemType Directory -Force -Path $output | Out-Null

function New-FolioIcon([int]$Size) {
    $bitmap = [Drawing.Bitmap]::new($Size, $Size, [Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $graphics = [Drawing.Graphics]::FromImage($bitmap)
    try {
        $graphics.Clear([Drawing.Color]::Transparent)
        $graphics.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::AntiAlias
        $graphics.ScaleTransform($Size / 256.0, $Size / 256.0)

        $forest = [Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#285D4A'))
        $sun = [Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#F1CB70'))
        $paper = [Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#FFF9E8'))
        $paperShade = [Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#F4E8C8'))
        $ribbon = [Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#E4AE4F'))
        $ink = [Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml('#214B3C'), 5)
        $fineInk = [Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml('#86AE99'), 4)
        $ink.StartCap = [Drawing.Drawing2D.LineCap]::Round
        $ink.EndCap = [Drawing.Drawing2D.LineCap]::Round
        $fineInk.StartCap = [Drawing.Drawing2D.LineCap]::Round
        $fineInk.EndCap = [Drawing.Drawing2D.LineCap]::Round

        try {
            $graphics.FillEllipse($forest, 12, 12, 232, 232)
            $graphics.FillEllipse($sun, 166, 36, 48, 48)

            $leftPage = [Drawing.Point[]]@(
                [Drawing.Point]::new(46, 96),
                [Drawing.Point]::new(116, 80),
                [Drawing.Point]::new(124, 188),
                [Drawing.Point]::new(52, 176)
            )
            $rightPage = [Drawing.Point[]]@(
                [Drawing.Point]::new(116, 80),
                [Drawing.Point]::new(132, 80),
                [Drawing.Point]::new(210, 96),
                [Drawing.Point]::new(204, 176),
                [Drawing.Point]::new(132, 188),
                [Drawing.Point]::new(124, 188)
            )
            $graphics.FillPolygon($paperShade, $leftPage)
            $graphics.FillPolygon($paper, $rightPage)
            $graphics.DrawPolygon($ink, $leftPage)
            $graphics.DrawPolygon($ink, $rightPage)
            $graphics.DrawLine($ink, 124, 81, 136, 187)

            $graphics.DrawLine($fineInk, 66, 116, 104, 107)
            $graphics.DrawLine($fineInk, 68, 135, 108, 126)
            $graphics.DrawLine($fineInk, 70, 154, 108, 146)
            $graphics.DrawLine($fineInk, 151, 107, 190, 116)
            $graphics.DrawLine($fineInk, 153, 127, 190, 136)
            $graphics.DrawLine($fineInk, 153, 146, 188, 154)

            $bookmark = [Drawing.Point[]]@(
                [Drawing.Point]::new(157, 86),
                [Drawing.Point]::new(181, 90),
                [Drawing.Point]::new(180, 140),
                [Drawing.Point]::new(169, 131),
                [Drawing.Point]::new(157, 138)
            )
            $graphics.FillPolygon($ribbon, $bookmark)
            $graphics.DrawPolygon($ink, $bookmark)
        }
        finally {
            $forest.Dispose()
            $sun.Dispose()
            $paper.Dispose()
            $paperShade.Dispose()
            $ribbon.Dispose()
            $ink.Dispose()
            $fineInk.Dispose()
        }
    }
    finally {
        $graphics.Dispose()
    }
    return $bitmap
}

function Convert-ToPngBytes([Drawing.Bitmap]$Bitmap) {
    $stream = [IO.MemoryStream]::new()
    try {
        $Bitmap.Save($stream, [Drawing.Imaging.ImageFormat]::Png)
        return $stream.ToArray()
    }
    finally {
        $stream.Dispose()
    }
}

$pngTargets = @{
    32 = '32x32.png'
    128 = '128x128.png'
    256 = '128x128@2x.png'
}

foreach ($entry in $pngTargets.GetEnumerator()) {
    $bitmap = New-FolioIcon $entry.Key
    try {
        $bitmap.Save((Join-Path $output $entry.Value), [Drawing.Imaging.ImageFormat]::Png)
    }
    finally {
        $bitmap.Dispose()
    }
}

# Windows resources accept a 256 px PNG-compressed ICO frame. Keeping one
# standards-compliant frame also avoids invalid small PNG frames that make
# System.Drawing and Explorer fall back to the generic application icon.
$iconBitmap = New-FolioIcon 256
try {
    [byte[]]$frameBytes = Convert-ToPngBytes $iconBitmap
}
finally {
    $iconBitmap.Dispose()
}
$icoBytes = [IO.MemoryStream]::new()
$writer = [IO.BinaryWriter]::new($icoBytes)
try {
    $writer.Write([uint16]0)
    $writer.Write([uint16]1)
    $writer.Write([uint16]1)
    $writer.Write([byte]0)
    $writer.Write([byte]0)
    $writer.Write([byte]0)
    $writer.Write([byte]0)
    $writer.Write([uint16]1)
    $writer.Write([uint16]32)
    $writer.Write([uint32]$frameBytes.Length)
    $writer.Write([uint32]22)
    $writer.Write($frameBytes)
    $writer.Flush()
    [IO.File]::WriteAllBytes((Join-Path $output 'icon.ico'), $icoBytes.ToArray())
}
finally {
    $writer.Dispose()
    $icoBytes.Dispose()
}

Get-ChildItem -LiteralPath $output -File |
    Where-Object { $_.Extension -in '.png', '.ico' } |
    Sort-Object Name |
    Select-Object Name, Length
