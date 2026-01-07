import opentype from 'opentype.js'

function clamp(n, a, b){ return Math.max(a, Math.min(b, n)) }

export function safeAreaRatios(){
  return { safeX: 0.08, safeY: 0.10 }
}

export function circlePerimeterMeters(diameterM){ return Math.PI * diameterM }
export function rectPerimeterMeters(wM, hM){ return 2*(wM + hM) }

async function loadFont(fontUrl){
  const res = await fetch(fontUrl)
  if(!res.ok) throw new Error('Cannot load font: ' + fontUrl)
  const buf = await res.arrayBuffer()
  return opentype.parse(buf)
}

function metersToPx(m, pxPerMeter){ return m * pxPerMeter }
function pxToMeters(px, pxPerMeter){ return px / pxPerMeter }

function dist(x1,y1,x2,y2){ return Math.hypot(x2-x1, y2-y1) }
function quadPoint(t,x0,y0,x1,y1,x2,y2){
  const mt=1-t
  return { x: mt*mt*x0 + 2*mt*t*x1 + t*t*x2, y: mt*mt*y0 + 2*mt*t*y1 + t*t*y2 }
}
function cubicPoint(t,x0,y0,x1,y1,x2,y2,x3,y3){
  const mt=1-t
  return {
    x: mt*mt*mt*x0 + 3*mt*mt*t*x1 + 3*mt*t*t*x2 + t*t*t*x3,
    y: mt*mt*mt*y0 + 3*mt*mt*t*y1 + 3*mt*t*t*y2 + t*t*t*y3
  }
}
function curveLength(pointFn){
  const steps = 28
  let prev = pointFn(0)
  let len = 0
  for(let i=1;i<=steps;i++){
    const p = pointFn(i/steps)
    len += dist(prev.x,prev.y,p.x,p.y)
    prev = p
  }
  return len
}
function quadLength(x0,y0,x1,y1,x2,y2){ return curveLength(t => quadPoint(t,x0,y0,x1,y1,x2,y2)) }
function cubicLength(x0,y0,x1,y1,x2,y2,x3,y3){ return curveLength(t => cubicPoint(t,x0,y0,x1,y1,x2,y2,x3,y3)) }

function approximatePathLength(path){
  let x=0, y=0, startX=0, startY=0, total=0
  for(const cmd of path.commands){
    if(cmd.type === 'M'){ x=cmd.x; y=cmd.y; startX=x; startY=y }
    else if(cmd.type === 'L'){ total += dist(x,y,cmd.x,cmd.y); x=cmd.x; y=cmd.y }
    else if(cmd.type === 'C'){ total += cubicLength(x,y,cmd.x1,cmd.y1,cmd.x2,cmd.y2,cmd.x,cmd.y); x=cmd.x; y=cmd.y }
    else if(cmd.type === 'Q'){ total += quadLength(x,y,cmd.x1,cmd.y1,cmd.x,cmd.y); x=cmd.x; y=cmd.y }
    else if(cmd.type === 'Z'){ total += dist(x,y,startX,startY); x=startX; y=startY }
  }
  return total
}

export async function textPerimeterMeters({ text, fontUrl, targetCapHeightMeters }){
  const font = await loadFont(fontUrl)
  const pxPerMeter = 1400
  const unitsPerEm = font.unitsPerEm || 1000

  const sample = /[A-Za-z]/.test(text) ? 'H' : 'ا'
  const glyph = font.charToGlyph(sample)
  const bbox = glyph.getBoundingBox()
  const capUnits = Math.max(1, bbox.y2 - bbox.y1)

  const targetPx = metersToPx(targetCapHeightMeters, pxPerMeter)
  const fontSizePx = targetPx * (unitsPerEm / capUnits)

  const path = font.getPath(text, 0, 0, fontSizePx)
  const lenPx = approximatePathLength(path)
  return pxToMeters(lenPx, pxPerMeter)
}

function esc(s){
  return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
}

export function buildSvgPreview({ widthM, heightM, elements }){
  const pxPerMeter = 140
  const W = Math.max(280, Math.round(widthM * pxPerMeter))
  const H = Math.max(180, Math.round(heightM * pxPerMeter))

  const { safeX, safeY } = safeAreaRatios()
  const safePxX = Math.round(W * safeX)
  const safePxY = Math.round(H * safeY)
  const innerX = safePxX
  const innerY = safePxY
  const innerW = W - 2*safePxX
  const innerH = H - 2*safePxY

  let body = ''
  body += `<rect x="0" y="0" width="${W}" height="${H}" fill="#ffffff" stroke="#e5e7eb"/>`
  body += `<rect x="${innerX}" y="${innerY}" width="${innerW}" height="${innerH}" fill="none" stroke="#f3f4f6"/>`

  for(const el of elements.filter(e => e.visible !== false)){
    const x = innerX + clamp(el.x ?? 0.5, 0, 1) * innerW
    const y = innerY + clamp(el.y ?? 0.5, 0, 1) * innerH

    if(el.type === 'logo'){
      const w = (el.wRatio ?? 0.18) * innerW
      const h = (el.hRatio ?? 0.18) * innerH
      const cx = x
      const cy = y
      const shape = el.shape || 'circle'
      if(shape === 'circle'){
        const r = Math.min(w,h) * 0.30
        body += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#111827" stroke-width="3"/>`
      }else if(shape === 'square'){
        const s = Math.min(w,h) * 0.65
        body += `<rect x="${cx - s/2}" y="${cy - s/2}" width="${s}" height="${s}" rx="${Math.max(0, el.cornerRadiusPx||10)}" fill="none" stroke="#111827" stroke-width="3"/>`
      }else{
        const rw = w * 0.70
        const rh = h * 0.50
        body += `<rect x="${cx - rw/2}" y="${cy - rh/2}" width="${rw}" height="${rh}" rx="${Math.max(0, el.cornerRadiusPx||10)}" fill="none" stroke="#111827" stroke-width="3"/>`
      }
    }

    if(el.type === 'box'){
      const rw = (el.wRatio ?? 0.35) * innerW
      const rh = (el.hRatio ?? 0.12) * innerH
      body += `<rect x="${x - rw/2}" y="${y - rh/2}" width="${rw}" height="${rh}" rx="${Math.max(0, el.cornerRadiusPx||12)}" fill="none" stroke="#111827" stroke-width="2"/>`
      if(el.text){
        body += `<text x="${x}" y="${y+6}" font-size="${Math.max(12, Math.round(H*0.06*(el.scale||1)))}" font-weight="900" fill="#111827" text-anchor="middle" direction="ltr">${esc(el.text)}</text>`
      }
    }

    if(el.type === 'text_fa' || el.type === 'text_en'){
      const basePx = Math.round((el.baseHeightRatio ?? 0.30) * H)
      const fontSize = Math.max(14, Math.round(basePx * (el.scale || 1)))
      const dir = el.type === 'text_fa' ? 'rtl' : 'ltr'
      const anchor = el.align === 'left' ? 'start' : (el.align === 'right' ? 'end' : 'middle')
      let tx = x
      if(anchor === 'start') tx = innerX
      if(anchor === 'end') tx = innerX + innerW
      const stroke = el.previewStroke ? ` stroke="#111827" stroke-width="${el.previewStroke}" paint-order="stroke"` : ''
      body += `<text x="${tx}" y="${y}" font-size="${fontSize}" font-weight="900" fill="#111827" text-anchor="${anchor}" direction="${dir}"${stroke}>${esc(el.text||'')}</text>`
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">
    ${body}
  </svg>`
}
