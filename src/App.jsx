import { useCallback, useEffect, useRef, useState } from 'react'
import { jsPDF } from 'jspdf'
import JsBarcode from 'jsbarcode'
import './App.css'

const CW = 420
const CH = 670

const defaultForm = {
  name: '',
  position: '',
  id: '',
  email: '',
  phone: '',
  address: '',
  company: '',
  photo: null,
  logo: null,
}

function App() {
  const [form, setForm] = useState(defaultForm)
  const [photoPreview, setPhotoPreview] = useState(null)
  const [logoPreview, setLogoPreview] = useState(null)
  const [downloading, setDownloading] = useState(false)
  const canvasRef = useRef(null)
  const photoFileRef = useRef(null)
  const logoFileRef = useRef(null)

  const handleChange = (event) => {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  const handlePhoto = (event) => {
    const file = event.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = reader.result
      setPhotoPreview(dataUrl)
      setForm((current) => ({ ...current, photo: dataUrl }))
      if (photoFileRef.current) photoFileRef.current.value = ''
    }
    reader.readAsDataURL(file)
  }

  const handleLogo = (event) => {
    const file = event.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = reader.result
      setLogoPreview(dataUrl)
      setForm((current) => ({ ...current, logo: dataUrl }))
      if (logoFileRef.current) logoFileRef.current.value = ''
    }
    reader.readAsDataURL(file)
  }

  const hexClip = (ctx, cx, cy, r) => {
    ctx.beginPath()
    for (let i = 0; i < 6; i += 1) {
      const angle = (Math.PI / 3) * i - Math.PI / 6
      const x = cx + r * Math.cos(angle)
      const y = cy + r * Math.sin(angle)
      if (i === 0) {
        ctx.moveTo(x, y)
      } else {
        ctx.lineTo(x, y)
      }
    }
    ctx.closePath()
  }

  const drawBarcode = (ctx, x, y, w, h) => {
    const pattern = [
      2, 1, 2, 3, 1, 1, 3, 1, 2, 1, 3, 2, 1, 1, 2, 1, 3, 1, 2, 2, 1, 3, 1, 2,
      1, 1, 2, 3, 1, 2, 3, 1, 1, 2, 1, 3, 2, 1, 1, 2,
    ]
    const total = pattern.reduce((sum, segment) => sum + segment, 0)
    const unit = w / total
    let cursor = x

    pattern.forEach((segment, index) => {
      const barWidth = segment * unit
      if (index % 2 === 0) {
        ctx.fillStyle = '#222'
        ctx.fillRect(Math.round(cursor), y, Math.max(1, Math.round(barWidth) - 1), h)
      }
      cursor += barWidth
    })
  }

  const generateBarcodeImage = useCallback((idValue) => {
    // Always generate barcode, even if empty (will show fallback)
    return new Promise((resolve) => {
      try {
        const barcodeValue = idValue && idValue.trim() ? idValue : '000000000000'
        
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
        JsBarcode(svg, barcodeValue, {
          format: 'CODE128',
          width: 2.5,
          height: 60,
          displayValue: false,
          margin: 0,
          lineColor: '#000000',
          background: '#ffffff',
        })

        const img = new Image()
        const svgData = new XMLSerializer().serializeToString(svg)
        const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' })
        const url = URL.createObjectURL(svgBlob)

        img.onload = () => {
          resolve(img)
          // Don't revoke immediately - keep it alive
        }
        img.onerror = (err) => {
          console.error('Barcode image load error:', err)
          resolve(null)
        }
        img.src = url
      } catch (e) {
        console.error('Barcode generation error:', e)
        resolve(null)
      }
    })
  }, [])

  const fitText = (ctx, value, maxWidth) => {
    if (!value) return ''
    if (ctx.measureText(value).width <= maxWidth) return value

    let trimmed = value
    while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
      trimmed = trimmed.slice(0, -1)
    }
    return `${trimmed}…`
  }

  const drawCard = useCallback(
    (ctx, assets = {}) => {
      const { photoImg, logoImg, barcodeImg } = assets
      const width = CW
      const height = CH

      ctx.clearRect(0, 0, width, height)
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      rr(ctx, 0, 0, width, height, 20)
      ctx.fill()

      const headerH = 185
      ctx.fillStyle = '#2e7d52'
      ctx.beginPath()
      rr(ctx, 0, 0, width, headerH, { tl: 20, tr: 20, br: 0, bl: 0 })
      ctx.fill()

      const wingTipY = 370
      const wingCenterX = width / 2

      ctx.fillStyle = '#1b2f4e'
      ctx.beginPath()
      ctx.moveTo(0, headerH)
      ctx.lineTo(wingCenterX - 10, headerH)
      ctx.lineTo(wingCenterX, wingTipY)
      ctx.lineTo(0, wingTipY)
      ctx.closePath()
      ctx.fill()

      ctx.fillStyle = '#1b2f4e'
      ctx.beginPath()
      ctx.moveTo(wingCenterX + 10, headerH)
      ctx.lineTo(width, headerH)
      ctx.lineTo(width, wingTipY)
      ctx.lineTo(wingCenterX, wingTipY)
      ctx.closePath()
      ctx.fill()

      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.moveTo(0, wingTipY - 30)
      ctx.lineTo(wingCenterX - 60, wingTipY + 20)
      ctx.lineTo(wingCenterX - 60, wingTipY + 60)
      ctx.lineTo(0, wingTipY + 60)
      ctx.closePath()
      ctx.fill()

      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.moveTo(width, wingTipY - 30)
      ctx.lineTo(wingCenterX + 60, wingTipY + 20)
      ctx.lineTo(wingCenterX + 60, wingTipY + 60)
      ctx.lineTo(width, wingTipY + 60)
      ctx.closePath()
      ctx.fill()

      const logoY = 55
      const iconX = width / 2 - 55

      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(iconX, logoY, 20, 0, Math.PI * 2)
      ctx.fill()

      if (logoImg) {
        ctx.save()
        ctx.beginPath()
        ctx.arc(iconX, logoY, 17, 0, Math.PI * 2)
        ctx.clip()
        ctx.drawImage(logoImg, iconX - 17, logoY - 17, 34, 34)
        ctx.restore()
      } else {
        ctx.fillStyle = '#b6ab0f'
        ctx.beginPath()
        ctx.arc(iconX, logoY - 7, 6, 0, Math.PI * 2)
        ctx.fill()

        ctx.fillStyle = '#2e1ebe'
        ctx.beginPath()
        ctx.arc(iconX - 6, logoY + 7, 7, 0, Math.PI * 2)
        ctx.fill()
        ctx.beginPath()
        ctx.arc(iconX + 6, logoY + 7, 7, 0, Math.PI * 2)
        ctx.fill()
      }

      ctx.fillStyle = '#ffffff'
      ctx.font = 'bold 18px Georgia, serif'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      const companyName = form.company || 'Company Name'
      const parts = companyName.split(' ')
      if (parts.length >= 2) {
        const lineOne = fitText(ctx, parts[0], width - (iconX + 28) - 16)
        const lineTwo = fitText(ctx, parts.slice(1).join(' '), width - (iconX + 28) - 16)
        ctx.fillText(lineOne, iconX + 28, logoY - 9)
        ctx.fillText(lineTwo, iconX + 28, logoY + 11)
      } else {
        ctx.fillText(fitText(ctx, companyName, width - (iconX + 28) - 16), iconX + 28, logoY)
      }

      const hexCX = width / 2
      const hexCY = 280
      const hexOuter = 95
      const hexMid = 88
      const hexInner = 82

      ctx.fillStyle = '#107dc5'
      hexClip(ctx, hexCX, hexCY, hexOuter)
      ctx.fill()

      ctx.fillStyle = '#ffffff'
      hexClip(ctx, hexCX, hexCY, hexMid)
      ctx.fill()

      ctx.save()
      hexClip(ctx, hexCX, hexCY, hexInner)
      ctx.clip()
      if (photoImg) {
        ctx.drawImage(photoImg, hexCX - hexInner, hexCY - hexInner, hexInner * 2, hexInner * 2)
      } else {
        ctx.fillStyle = '#e2eef6'
        ctx.fillRect(hexCX - hexInner, hexCY - hexInner, hexInner * 2, hexInner * 2)
        ctx.fillStyle = '#aac4d8'
        ctx.font = '60px serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText('Photo', hexCX, hexCY + 4)
      }
      ctx.restore()

      const nameY = 420
      ctx.fillStyle = '#1b2f4e'
      ctx.font = 'bold 30px Georgia,  san serif'
      ctx.textAlign = 'middle'
      ctx.textBaseline = 'alphabetic'
      const fittedName = fitText(ctx, form.name || 'Full Name', width - 64)
      ctx.fillText(fittedName, 32, nameY)

      const roleText = fitText(ctx, form.position || 'Position ', width - 40)
      ctx.font = 'bold 20px Arial, sans-serif'
      ctx.textAlign = 'center'
      const roleW = ctx.measureText(roleText).width + 30
      const roleBadgeY = nameY + 10
      const roleBadgeH = 30
      const roleBadgeX = (width - roleW) / 2

      ctx.fillStyle = '#2e7d52'
      ctx.beginPath()
      rr(ctx, roleBadgeX, roleBadgeY, roleW, roleBadgeH, 5)
      ctx.fill()

      ctx.fillStyle = '#ffffff'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(roleText, roleBadgeX + roleW / 2, roleBadgeY + roleBadgeH / 2)

      // Display info fields in straight vertical line format
      const infStartY = roleBadgeY + roleBadgeH + 18
      const lineGap = 24

      const infoFields = [
        { label: 'ID No', val: form.id || '....' },
        { label: 'Email', val: form.email || '....' },
        { label: 'Phone', val: form.phone || '....' },
        { label: 'Address', val: form.address || '....' },
      ]

      infoFields.forEach(({ label, val }, index) => {
        const y = infStartY + index * lineGap
        const labelX = 32
        const valueX = 120

        ctx.fillStyle = '#1b4e41'
        ctx.font = 'bold 12px Arial, sans-serif'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'middle'
        ctx.fillText(label, labelX, y)

        ctx.fillStyle = '#333'
        ctx.font = '11px Arial, sans-serif'
        ctx.fillText(':', 108, y)

        ctx.fillStyle = '#333333'
        ctx.font = '12px Arial, sans-serif'
        const maxWidth = width - valueX - 32
        ctx.fillText(fitText(ctx, val, maxWidth), valueX, y)
      })

      const footerY = infStartY + 3 * lineGap + 32
      const footerH = height - footerY

      ctx.fillStyle = '#2e7d52'
      ctx.beginPath()
      rr(ctx, 0, footerY, width, footerH, { tl: 0, tr: 0, br: 20, bl: 20 })
      ctx.fill()

      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(0, footerY, 34, 0, Math.PI / 2)
      ctx.lineTo(0, footerY)
      ctx.closePath()
      ctx.fill()

      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(width, footerY, 34, Math.PI / 2, Math.PI)
      ctx.lineTo(width, footerY)
      ctx.closePath()
      ctx.fill()

      const barcodeWidth = 240
      const barcodeHeight = 35
      const barcodeX = (width - barcodeWidth) / 2
      const barcodeY = footerY + 10

      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      rr(ctx, barcodeX - 12, barcodeY - 8, barcodeWidth + 24, barcodeHeight + 22, 4)
      ctx.fill()

      // Draw the generated barcode image (scannable CODE128)
      if (barcodeImg) {
        try {
          ctx.drawImage(barcodeImg, barcodeX, barcodeY, barcodeWidth, barcodeHeight)
        } catch (err) {
          console.error('Error drawing barcode image:', err)
          // Fallback to pattern
          drawBarcode(ctx, barcodeX, barcodeY, barcodeWidth, barcodeHeight)
        }
      } else {
        // Fallback: draw decorative pattern if barcode not ready
        drawBarcode(ctx, barcodeX, barcodeY, barcodeWidth, barcodeHeight)
      }

      // Display barcode number below
      ctx.fillStyle = '#444'
      ctx.font = "8px 'Courier New', monospace"
      ctx.textAlign = 'center'
      ctx.textBaseline = 'alphabetic'
      const barcodeNumber = (form.id || '000000000000').replace(/\D/g, '').padEnd(13, '0').slice(0, 13)
      ctx.fillText(barcodeNumber, width / 2, barcodeY + barcodeHeight + 12)

      ctx.strokeStyle = '#cccccc'
      ctx.lineWidth = 1
      ctx.beginPath()
      rr(ctx, 0.5, 0.5, width - 1, height - 1, 20)
      ctx.stroke()
    },
    [form]
  )

  const loadImage = useCallback((source) => {
    if (!source) return Promise.resolve(null)

    return new Promise((resolve) => {
      const image = new Image()
      image.crossOrigin = 'anonymous'
      image.onload = () => resolve(image)
      image.onerror = () => resolve(null)
      image.src = source
    })
  }, [])

  const waitForNextFrame = useCallback(
    () => new Promise((resolve) => window.requestAnimationFrame(() => resolve())),
    []
  )

  const renderCanvas = useCallback(async () => {
    const canvas = canvasRef.current
    if (!canvas) return undefined

    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined

    let cancelled = false

    const [photoImg, logoImg, barcodeImg] = await Promise.all([
      loadImage(form.photo),
      loadImage(form.logo),
      generateBarcodeImage(form.id),
    ])

    if (!cancelled) drawCard(ctx, { photoImg, logoImg, barcodeImg })
  }, [drawCard, form.id, form.logo, form.photo, generateBarcodeImage, loadImage])

  useEffect(() => {
    renderCanvas()
  }, [renderCanvas])

  const handleGenerate = async () => {
    await renderCanvas()
  }

  const handleDownload = async () => {
    setDownloading(true)

    await renderCanvas()
    await waitForNextFrame()

    const canvas = canvasRef.current
    if (!canvas) {
      setDownloading(false)
      return
    }

    const imageData = canvas.toDataURL('image/png')
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'pt',
      format: [CW, CH],
      compress: true,
    })

    pdf.addImage(imageData, 'PNG', 0, 0, CW, CH)

    const blob = pdf.output('blob')
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `id-card-${form.name || 'card'}.pdf`
    link.click()
    URL.revokeObjectURL(url)
    setDownloading(false)
  }

  return (
    <div className="app-shell">
      <header className="hero-banner">
        <h1>ID Card Generator</h1>
        <p className="subtitle">Create and download a  ID card form.</p>
      </header>

      <main className="layout">
        <section className="panel form-panel">
          <div className="panel-head">1. Enter details</div>

          <button className="photo-box" type="button" onClick={() => photoFileRef.current?.click()}>
            {photoPreview ? (
              <img src={photoPreview} alt="Uploaded preview" className="photo-img" />
            ) : (
              <div className="photo-placeholder">
                <span className="photo-icon">📷</span>
                <span>Click to upload photo</span>
              </div>
            )}
          </button>

          <input
            ref={photoFileRef}
            type="file"
            accept="image/*"
            onChange={handlePhoto}
            className="hidden-input"
          />

          {[
            { label: 'Full Name', name: 'name', ph: '' },
            { label: 'Position', name: 'position', ph: '' },
            { label: 'Company', name: 'company', ph: '' },
          ].map(({ label, name, ph }) => (
            <label key={name} className="field">
              <span>{label}</span>
              <input name={name} value={form[name]} onChange={handleChange} placeholder={ph} />
            </label>
          ))}

          <div className="logo-row">
            <button className="logo-box" type="button" onClick={() => logoFileRef.current?.click()}>
              {logoPreview ? (
                <img src={logoPreview} alt="Uploaded company logo" className="logo-img" />
              ) : (
                <span className="logo-placeholder">Add company logo</span>
              )}
            </button>
            <input
              ref={logoFileRef}
              type="file"
              accept="image/*"
              onChange={handleLogo}
              className="hidden-input"
            />
          </div>

          {[
            { label: 'ID Number', name: 'id', ph: 'e.g. 123-456-7890' },
            { label: 'Email', name: 'email', ph: 'e.g. name@gmail.com' },
            { label: 'Phone', name: 'phone', ph: 'e.g. +977-9800000000' },
            { label: 'Address', name: 'address', ph: 'e.g. Kathmandu, Nepal' },
          ].map(({ label, name, ph }) => (
            <label key={name} className="field">
              <span>{label}</span>
              <input name={name} value={form[name]} onChange={handleChange} placeholder={ph} />
            </label>
          ))}

          <div className="button-row">
            <button type="button" className="secondary-button" onClick={handleGenerate}>
               Preview
            </button>
            <button type="button" className="primary-button" onClick={handleDownload} disabled={downloading}>
              {downloading ? 'Building…' : 'Download PDF'}
            </button>
          </div>
        </section>

        <section className="panel preview-panel">
          <div className="panel-head">2. Id Card preview</div>
          <div className="canvas-frame">
            <canvas ref={canvasRef} width={CW} height={CH} className="card-canvas" />
          </div>
          <p className="hint">Click  Preview to see ID card. </p>
        </section>
      </main>
    </div>
  )
}

function rr(ctx, x, y, w, h, r) {
  if (typeof r === 'number') r = { tl: r, tr: r, br: r, bl: r }
  ctx.moveTo(x + r.tl, y)
  ctx.lineTo(x + w - r.tr, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r.tr)
  ctx.lineTo(x + w, y + h - r.br)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r.br, y + h)
  ctx.lineTo(x + r.bl, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r.bl)
  ctx.lineTo(x, y + r.tl)
  ctx.quadraticCurveTo(x, y, x + r.tl, y)
  ctx.closePath()
}

function buildPDF(imageDataUrl, imageWidth, imageHeight) {
  const base64 = imageDataUrl.split(',')[1]
  const raw = atob(base64)
  const length = raw.length
  const objects = []
  const offsets = []
  const push = (value) => objects.push(value)
  const tell = () => objects.reduce((sum, value) => sum + value.length, 0)

  push('%PDF-1.4\n')
  offsets[1] = tell()
  push('1 0 obj\n<</Type/Catalog/Pages 2 0 R>>\nendobj\n')
  offsets[2] = tell()
  push('2 0 obj\n<</Type/Pages/Kids[3 0 R]/Count 1>>\nendobj\n')
  offsets[3] = tell()
  push(`3 0 obj\n<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${imageWidth} ${imageHeight}]/Contents 4 0 R/Resources<</XObject<</I 5 0 R>>>>>>\nendobj\n`)

  const stream = `q ${imageWidth} 0 0 ${imageHeight} 0 0 cm /I Do Q`
  offsets[4] = tell()
  push(`4 0 obj\n<</Length ${stream.length}>>\nstream\n${stream}\nendstream\nendobj\n`)
  offsets[5] = tell()
  push(`5 0 obj\n<</Type/XObject/Subtype/Image/Width ${imageWidth}/Height ${imageHeight}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${length}>>\nstream\n`)
  push(raw)
  push('\nendstream\nendobj\n')

  const xref = tell()
  push('xref\n0 6\n0000000000 65535 f \n')
  for (let i = 1; i <= 5; i += 1) {
    push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`)
  }
  push(`trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`)
  return objects.join('')
}

export default App
