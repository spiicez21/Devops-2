import React, { useState, useCallback, useEffect, useRef } from 'react'
import './App.css'

// ── Color math ──────────────────────────────────────────────────────────────

function hexToHsl(hex: string): [number, number, number] {
  const r = parseInt(hex.slice(1, 3), 16) / 255
  const g = parseInt(hex.slice(3, 5), 16) / 255
  const b = parseInt(hex.slice(5, 7), 16) / 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return [0, 0, Math.round(l * 100)]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h = 0
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6
  else if (max === g) h = ((b - r) / d + 2) / 6
  else h = ((r - g) / d + 4) / 6
  return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)]
}

function hslToHex(h: number, s: number, l: number): string {
  s /= 100; l /= 100
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  const toHex = (x: number) => Math.round(x * 255).toString(16).padStart(2, '0')
  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n))
}

function isValidHex(hex: string) {
  return /^#[0-9a-fA-F]{6}$/.test(hex)
}

function randomHex() {
  return '#' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0')
}

// ── Palette generation ──────────────────────────────────────────────────────

type Swatch = { hex: string; label: string }

function generatePalette(base: string): Swatch[] {
  const [h, s, l] = hexToHsl(base)
  return [
    { hex: hslToHex(h, clamp(s - 20, 5, 100), clamp(l + 32, 5, 95)), label: 'TINT 2'   },
    { hex: hslToHex(h, clamp(s - 8,  5, 100), clamp(l + 16, 5, 95)), label: 'TINT 1'   },
    { hex: base,                                                       label: 'BASE'     },
    { hex: hslToHex(h, clamp(s + 8,  0, 100), clamp(l - 16, 5, 95)), label: 'SHADE 1'  },
    { hex: hslToHex(h, clamp(s + 18, 0, 100), clamp(l - 32, 5, 95)), label: 'SHADE 2'  },
  ]
}

function generateAccents(base: string): Swatch[] {
  const [h, s, l] = hexToHsl(base)
  return [
    { hex: hslToHex((h + 30)  % 360, s, l), label: 'ANALOG −' },
    { hex: hslToHex((h + 180) % 360, s, l), label: 'COMPL'    },
    { hex: hslToHex((h + 330) % 360, s, l), label: 'ANALOG +'  },
  ]
}

function buildCssVars(palette: Swatch[], accents: Swatch[]) {
  const lines = [
    ...palette.map((s, i)  => `  --color-${i + 1}: ${s.hex};`),
    ...accents.map((s, i)  => `  --accent-${i + 1}: ${s.hex};`),
  ]
  return `:root {\n${lines.join('\n')}\n}`
}

// ── Swatch ──────────────────────────────────────────────────────────────────

function SwatchCard({ swatch, index }: { swatch: Swatch; index: number }) {
  const [copied, setCopied] = useState(false)
  const [h, s, l] = hexToHsl(swatch.hex)
  const isLight = l > 58

  function copy() {
    navigator.clipboard.writeText(swatch.hex)
    setCopied(true)
    setTimeout(() => setCopied(false), 1400)
  }

  return (
    <div
      className="swatch"
      style={{ '--swatch-color': swatch.hex, '--delay': `${index * 55}ms` } as React.CSSProperties}
    >
      <div className="swatch-block" onClick={copy}>
        <div
          className="swatch-copy-hint"
          style={{ color: isLight ? 'rgba(0,0,0,0.6)' : 'rgba(255,255,255,0.7)' }}
        >
          {copied ? 'COPIED ✓' : 'COPY'}
        </div>
      </div>
      <div className="swatch-info">
        <span className="swatch-label">{swatch.label}</span>
        <button className="swatch-hex" onClick={copy}>
          {swatch.hex.toUpperCase()}
          {copied && <span className="copied-flash"> ✓</span>}
        </button>
        <span className="swatch-hsl">{h}° {s}% {l}%</span>
      </div>
    </div>
  )
}

// ── App ─────────────────────────────────────────────────────────────────────

export default function App() {
  const [inputVal, setInputVal]   = useState('#3a7bd5')
  const [baseColor, setBaseColor] = useState('#3a7bd5')
  const [palette, setPalette]     = useState<Swatch[]>(() => generatePalette('#3a7bd5'))
  const [accents, setAccents]     = useState<Swatch[]>(() => generateAccents('#3a7bd5'))
  const [error, setError]         = useState(false)
  const [cssCopied, setCssCopied] = useState(false)
  const pickerRef = useRef<HTMLInputElement>(null)

  const apply = useCallback((hex: string) => {
    if (!isValidHex(hex)) { setError(true); return }
    setError(false)
    setBaseColor(hex)
    setPalette(generatePalette(hex))
    setAccents(generateAccents(hex))
  }, [])

  function handleTextChange(e: React.ChangeEvent<HTMLInputElement>) {
    const val = e.target.value
    setInputVal(val)
    if (isValidHex(val)) apply(val)
    else setError(val.length > 1)
  }

  function handleRandomize() {
    const hex = randomHex()
    setInputVal(hex)
    apply(hex)
  }

  function handlePickerChange(e: React.ChangeEvent<HTMLInputElement>) {
    const hex = e.target.value
    setInputVal(hex)
    apply(hex)
  }

  function handleCopyCSS() {
    navigator.clipboard.writeText(buildCssVars(palette, accents))
    setCssCopied(true)
    setTimeout(() => setCssCopied(false), 1600)
  }

  useEffect(() => {
    document.documentElement.style.setProperty('--accent-live', baseColor)
  }, [baseColor])

  const cssPreview = palette.slice(0, 3).map((s, i) => `--color-${i + 1}: ${s.hex}`).join(';  ')

  return (
    <div className="app">
      <header className="header">
        <div className="wordmark">COLOR SPICEZ</div>
        <span className="tagline">palette generator</span>
      </header>

      <section className="controls">
        <div className={`input-row ${error ? 'has-error' : ''}`}>
          <div
            className="picker-swatch"
            style={{ background: isValidHex(inputVal) ? inputVal : '#3a7bd5' }}
            onClick={() => pickerRef.current?.click()}
            title="Open color picker"
          />
          <input
            ref={pickerRef}
            type="color"
            className="color-picker-hidden"
            value={isValidHex(inputVal) ? inputVal : '#3a7bd5'}
            onChange={handlePickerChange}
          />
          <input
            type="text"
            className="hex-input"
            value={inputVal}
            onChange={handleTextChange}
            onKeyDown={e => e.key === 'Enter' && apply(inputVal)}
            placeholder="#3a7bd5"
            spellCheck={false}
            maxLength={7}
          />
          <button className="btn-ghost" onClick={handleRandomize}>RANDOM</button>
          <button className="btn-primary" onClick={() => apply(inputVal)}>GENERATE</button>
        </div>

        {error && <p className="error-msg">enter a valid hex — e.g. #ff6b35</p>}

        <div className="css-bar">
          <span className="css-preview">
            <span>:root</span> {'{ '}{cssPreview}{'  … }'}
          </span>
          <button className="btn-ghost" onClick={handleCopyCSS}>
            {cssCopied ? 'COPIED ✓' : 'COPY CSS VARS'}
          </button>
        </div>
      </section>

      <section className="palette-section">
        <div className="section-header">
          <span className="section-label">PALETTE</span>
          <div className="section-divider" />
        </div>
        <div className="palette">
          {palette.map((s, i) => <SwatchCard key={s.label} swatch={s} index={i} />)}
        </div>
      </section>

      <section className="palette-section">
        <div className="section-header">
          <span className="section-label">HARMONICS</span>
          <div className="section-divider" />
        </div>
        <div className="palette">
          {accents.map((s, i) => <SwatchCard key={s.label} swatch={s} index={i} />)}
        </div>
      </section>
    </div>
  )
}
