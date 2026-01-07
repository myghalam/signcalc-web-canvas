import { safeAreaRatios } from './engine.js'

function clamp(n,a,b){ return Math.max(a, Math.min(b, n)) }

export function makeElementsFromPreset({ preset, faText, enText, logoShape }){
  const els = []
  const lines = preset.lines || 1
  const align = (preset.alignment || 'CENTER').toLowerCase()
  const supportsLogo = !!preset.supports?.logo

  if(supportsLogo){
    els.push({
      id: 'logo_1', type:'logo', shape: logoShape || 'circle',
      x: (preset.stackDirection === 'HORIZONTAL' && (preset.layoutType||'').includes('RIGHT')) ? 0.82 : (preset.stackDirection === 'HORIZONTAL' ? 0.18 : 0.5),
      y: (preset.stackDirection === 'VERTICAL' && (preset.layoutType||'').includes('BOTTOM')) ? 0.78 : (preset.stackDirection === 'VERTICAL' ? 0.22 : 0.5),
      wRatio: 0.22, hRatio: 0.22, scale: 1.0, visible: true
    })
  }

  if((faText||'').trim()){
    els.push({
      id:'fa_1', type:'text_fa', text: faText.trim(),
      x: supportsLogo && preset.stackDirection === 'HORIZONTAL'
        ? ((preset.layoutType||'').includes('RIGHT') ? 0.38 : 0.62)
        : 0.5,
      y: lines >= 2 ? 0.44 : 0.52,
      align: align === 'right' ? 'right' : (align === 'left' ? 'left' : 'center'),
      baseHeightRatio: preset.primaryLineHeightRatio || 0.34,
      scale: 1.0, visible: true,
      previewStroke: 0
    })
  }

  if((enText||'').trim()){
    els.push({
      id:'en_1', type:'text_en', text: enText.trim(),
      x: supportsLogo && preset.stackDirection === 'HORIZONTAL'
        ? ((preset.layoutType||'').includes('RIGHT') ? 0.38 : 0.62)
        : 0.5,
      y: lines >= 2 ? 0.62 : 0.68,
      align: 'center',
      baseHeightRatio: preset.secondaryLineHeightRatio || Math.max(0.14, (preset.primaryLineHeightRatio||0.34)*0.55),
      scale: 1.0, visible: true,
      previewStroke: 0
    })
  }

  return els
}

export function enforceSafeArea(el){
  const { safeX, safeY } = safeAreaRatios()
  const x = clamp(el.x ?? 0.5, 0, 1)
  const y = clamp(el.y ?? 0.5, 0, 1)
  return { ...el, x, y, _safeX: safeX, _safeY: safeY }
}

export function nudgeScale(el, delta){
  const s = clamp((el.scale || 1) + delta, 0.35, 2.2)
  return { ...el, scale: s }
}
