import React, { useMemo, useRef, useState } from 'react'
import presets from './presets.json'
import {
  buildSvgPreview,
  textPerimeterMeters,
  circlePerimeterMeters,
  rectPerimeterMeters,
} from './engine.js'
import {
  makeElementsFromPreset,
  enforceSafeArea,
  nudgeScale,
} from './layout.js'

const DEFAULTS = {
  widthM: 6,
  heightM: 4,
  presetId: 'P32',
  faText: 'دفتر فنی قلم',
  enText: 'Galam',
  logoShape: 'circle', // circle | square | rect
  fontUiHint: 'System',
  fontFaUrl: '/fonts/Peyda-Black.ttf',
  fontEnUrl: '/fonts/Montserrat-Black.ttf',
}

function Field({ label, children }) {
  return (
    <div className="field">
      <div className="label">{label}</div>
      {children}
    </div>
  )
}
const Input = (p) => <input {...p} className="input" />
const Select = (p) => <select {...p} className="select" />
const Button = ({ primary, ...p }) => (
  <button {...p} className={'btn ' + (primary ? 'btnPrimary' : '')} />
)

function StepHeader({ step, title }) {
  return (
    <div className="stepHdr">
      <div className="stepTitle">{title}</div>
      <div className="pill">مرحله {step} از 3</div>
    </div>
  )
}

function fmt(n) {
  return (Math.round(n * 100) / 100).toFixed(2)
}

function CanvasEditor({
  open,
  onClose,
  widthM,
  heightM,
  elements,
  setElements,
  svg,
}) {
  const stageRef = useRef(null)
  const [selectedId, setSelectedId] = useState(
    elements.find((e) => e.visible !== false)?.id || null
  )

  const pointer = useRef({
    dragging: false,
    id: null,
    startX: 0,
    startY: 0,
    elX: 0,
    elY: 0,
  })

  const selected = elements.find((e) => e.id === selectedId)

  const aspect = Math.max(1.2, Math.min(3.0, widthM / Math.max(0.1, heightM)))
  const innerStyle = { aspectRatio: `${aspect} / 1` }

  function getNormXY(ev) {
    const r = stageRef.current.getBoundingClientRect()
    const cx = ev.clientX - r.left
    const cy = ev.clientY - r.top
    const x = Math.max(0, Math.min(1, cx / r.width))
    const y = Math.max(0, Math.min(1, cy / r.height))
    return { x, y }
  }

  function onPointerDown(ev, id) {
    ev.preventDefault()
    ev.stopPropagation()

    const el = elements.find((e) => e.id === id)
    if (!el) return

    setSelectedId(id)

    const p = getNormXY(ev)
    pointer.current = {
      dragging: true,
      id,
      startX: p.x,
      startY: p.y,
      elX: el.x ?? 0.5,
      elY: el.y ?? 0.5,
    }
    ev.currentTarget.setPointerCapture?.(ev.pointerId)
  }

  function onPointerMove(ev) {
    if (!pointer.current.dragging) return
    ev.preventDefault()

    const p = getNormXY(ev)
    const dx = p.x - pointer.current.startX
    const dy = p.y - pointer.current.startY
    const id = pointer.current.id

    setElements((prev) =>
      prev.map((e) => {
        if (e.id !== id) return e
        return enforceSafeArea({
          ...e,
          x: pointer.current.elX + dx,
          y: pointer.current.elY + dy,
        })
      })
    )
  }

  function onPointerUp() {
    pointer.current.dragging = false
  }

  function delSelected() {
    if (!selected) return
    setElements((prev) =>
      prev.map((e) => (e.id === selected.id ? { ...e, visible: false } : e))
    )
    const next = elements.find(
      (e) => e.visible !== false && e.id !== selected.id
    )
    setSelectedId(next?.id || null)
  }

  function scaleSelected(delta) {
    if (!selected) return
    setElements((prev) =>
      prev.map((e) => (e.id === selected.id ? nudgeScale(e, delta) : e))
    )
  }

  function toggleLogoShape() {
    if (!selected || selected.type !== 'logo') return
    const order = ['circle', 'square', 'rect']
    const cur = selected.shape || 'circle'
    const next = order[(order.indexOf(cur) + 1) % order.length]
    setElements((prev) =>
      prev.map((e) => (e.id === selected.id ? { ...e, shape: next } : e))
    )
  }

  function addPhoneBox() {
    const id = 'box_' + Math.random().toString(16).slice(2, 6)
    setElements((prev) =>
      prev.concat([
        {
          id,
          type: 'box',
          text: '0912xxxxxxx',
          x: 0.5,
          y: 0.85,
          wRatio: 0.5,
          hRatio: 0.12,
          scale: 1.0,
          cornerRadiusPx: 14,
          visible: true,
        },
      ])
    )
    setSelectedId(id)
  }

  function addSecondLine() {
    const id = 'tag_' + Math.random().toString(16).slice(2, 6)
    setElements((prev) =>
      prev.concat([
        {
          id,
          type: 'text_fa',
          text: 'جمله دوم',
          x: 0.5,
          y: 0.75,
          baseHeightRatio: 0.16,
          scale: 1.0,
          align: 'center',
          visible: true,
          previewStroke: 0,
        },
      ])
    )
    setSelectedId(id)
  }

  if (!open) return null

  return (
    <div className="modalBg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modalHdr">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <b>ویرایش چیدمان (Canvas)</b>
            <div className="small">
              Drag برای جابه‌جایی، +/− برای اندازه، 🗑 برای حذف
            </div>
          </div>
          <div className="row">
            <button className="btn" onClick={onClose}>
              ذخیره و بازگشت
            </button>
          </div>
        </div>

        <div className="modalBody">
          <div style={{ padding: 12 }}>
            <div
              className="stage"
              ref={stageRef}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            >
              <div className="stageInner" style={innerStyle}>
                <div
                  className="stageSvg"
                  dangerouslySetInnerHTML={{ __html: svg }}
                />

                <div className="stageOverlay">
                  {elements
                    .filter((e) => e.visible !== false)
                    .map((e) => (
                      <div
                        key={e.id}
                        style={{
                          position: 'absolute',
                          left: `${(e.x ?? 0.5) * 100}%`,
                          top: `${(e.y ?? 0.5) * 100}%`,
                          transform: 'translate(-50%, -50%)',
                          width: 42,
                          height: 42,
                          borderRadius: 14,
                          background: 'rgba(0,0,0,0.0)',
                        }}
                        onPointerDown={(ev) => onPointerDown(ev, e.id)}
                        title="Drag"
                      />
                    ))}

                  {selected && selected.visible !== false && (
                    <>
                      <div
                        className="handleBox"
                        style={{
                          left: `${(selected.x ?? 0.5) * 100}%`,
                          top: `${(selected.y ?? 0.5) * 100}%`,
                          transform: 'translate(-50%, -50%)',
                          width: 120,
                          height: 80,
                        }}
                      />

                      <div
                        className="overlayBar"
                        style={{
                          left: `${(selected.x ?? 0.5) * 100}%`,
                          top: `${(selected.y ?? 0.5) * 100}%`,
                          transform: 'translate(-50%, calc(-50% - 70px))',
                        }}
                      >
                        <button
                          className="iconBtn"
                          onClick={delSelected}
                          title="حذف"
                        >
                          🗑
                        </button>

                        <button
                          className="iconBtn"
                          onClick={() => scaleSelected(-0.08)}
                          title="کوچک‌تر"
                        >
                          −
                        </button>

                        <button
                          className="iconBtn"
                          onClick={() => scaleSelected(0.08)}
                          title="بزرگ‌تر"
                        >
                          +
                        </button>

                        {selected.type === 'logo' && (
                          <button
                            className="iconBtn"
                            onClick={toggleLogoShape}
                            title="شکل لوگو"
                          >
                            ⬛
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="note">
              نکته: خروج از کادر جلوگیری می‌شود (Safe Area). جابه‌جایی روی محاسبه متر
              دور اثر ندارد، اما تغییر اندازه اثر مستقیم دارد.
            </div>
          </div>

          <div className="canvasPane">
            <b>المان‌ها</b>
            <div className="small" style={{ marginTop: 4 }}>
              در صورت شلوغی، آیتم را انتخاب و حذف کن یا اندازه را تغییر بده.
            </div>

            <hr className="sep" />

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {elements.map((e) => (
                <button
                  key={e.id}
                  className="btn"
                  style={{
                    textAlign: 'right',
                    opacity: e.visible === false ? 0.55 : 1,
                  }}
                  onClick={() => {
                    setSelectedId(e.id)
                    if (e.visible === false) {
                      setElements((prev) =>
                        prev.map((x) =>
                          x.id === e.id ? { ...x, visible: true } : x
                        )
                      )
                    }
                  }}
                >
                  {e.type === 'text_fa'
                    ? 'متن فارسی'
                    : e.type === 'text_en'
                      ? 'متن انگلیسی'
                      : e.type === 'logo'
                        ? `لوگو (${e.shape || 'circle'})`
                        : e.type === 'box'
                          ? 'باکس'
                          : 'آیتم'}
                  {e.visible === false ? ' (حذف شده)' : ''}
                </button>
              ))}
            </div>

            <hr className="sep" />

            <b>➕ افزودن آیتم</b>
            <div className="small" style={{ marginTop: 6 }}>
              نسخه اول: باکس تلفن و جمله دوم.
            </div>

            <div
              style={{
                display: 'flex',
                gap: 10,
                marginTop: 10,
                flexWrap: 'wrap',
              }}
            >
              <button className="btn" onClick={addPhoneBox}>
                باکس تلفن
              </button>
              <button className="btn" onClick={addSecondLine}>
                جمله دوم
              </button>
            </div>

            <div className="note">
              لوگو می‌تواند دایره/مربع/مستطیل باشد. در نسخه بعد، آپلود لوگو (SVG/PNG)
              اضافه می‌شود.
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function App() {
  const [step, setStep] = useState(1)
  const [s, setS] = useState(DEFAULTS)

  const preset = useMemo(
    () => presets.find((p) => p.id === s.presetId) || presets[0],
    [s.presetId]
  )

  const [elements, setElements] = useState(() =>
    makeElementsFromPreset({
      preset: presets.find((p) => p.id === DEFAULTS.presetId) || presets[0],
      faText: DEFAULTS.faText,
      enText: DEFAULTS.enText,
      logoShape: DEFAULTS.logoShape,
    }).map(enforceSafeArea)
  )

  const [result, setResult] = useState(null)
  const [editorOpen, setEditorOpen] = useState(false)

  function rebuildFromPreset() {
    const els = makeElementsFromPreset({
      preset,
      faText: s.faText,
      enText: s.enText,
      logoShape: s.logoShape,
    }).map(enforceSafeArea)
    setElements(els)
  }

  const svg = useMemo(
    () =>
      buildSvgPreview({
        widthM: s.widthM,
        heightM: s.heightM,
        elements,
      }),
    [s.widthM, s.heightM, elements]
  )

  async function calculate() {
    let faM = 0,
      enM = 0,
      logoM = 0,
      boxM = 0

    for (const el of elements.filter((e) => e.visible !== false)) {
      if (el.type === 'text_fa' && (el.text || '').trim()) {
        const capH =
          (el.baseHeightRatio ??
            preset.primaryLineHeightRatio ??
            0.34) *
          s.heightM *
          (el.scale || 1)

        faM += await textPerimeterMeters({
          text: el.text.trim(),
          fontUrl: s.fontFaUrl,
          targetCapHeightMeters: capH,
        })
      }

      if (el.type === 'text_en' && (el.text || '').trim()) {
        const capH =
          (el.baseHeightRatio ??
            preset.secondaryLineHeightRatio ??
            0.18) *
          s.heightM *
          (el.scale || 1)

        enM += await textPerimeterMeters({
          text: el.text.trim(),
          fontUrl: s.fontEnUrl,
          targetCapHeightMeters: capH,
        })
      }

      if (el.type === 'logo') {
        const wM = (el.wRatio ?? 0.22) * s.widthM * 0.5
        const hM = (el.hRatio ?? 0.22) * s.heightM * 0.5
        const shape = el.shape || 'circle'

        if (shape === 'circle') {
          const dia = Math.min(wM, hM)
          logoM += circlePerimeterMeters(dia)
        } else if (shape === 'square') {
          const side = Math.min(wM, hM)
          logoM += rectPerimeterMeters(side, side)
        } else {
          logoM += rectPerimeterMeters(wM, hM * 0.7)
        }
      }

      if (el.type === 'box') {
        const wM = (el.wRatio ?? 0.5) * s.widthM * 0.6
        const hM = (el.hRatio ?? 0.12) * s.heightM * 0.6
        boxM += rectPerimeterMeters(wM, hM)

        if ((el.text || '').trim()) {
          const capH = 0.1 * s.heightM * (el.scale || 1)
          enM += await textPerimeterMeters({
            text: el.text.trim(),
            fontUrl: s.fontEnUrl,
            targetCapHeightMeters: capH,
          })
        }
      }
    }

    const totalM = faM + enM + logoM + boxM
    setResult({ faM, enM, logoM, boxM, totalM, svg })
    setStep(3)
  }

  return (
    <div className="container">
      <div className="header">
        <div>
          <div className="brand">SignCalc (نسخه وب + Canvas)</div>
          <div className="sub">
            محاسبه متر دور بر اساس outline فونت + ویرایش چیدمان روی پیش‌نمایش
          </div>
        </div>
        <div className="pill">فونت UI: {s.fontUiHint}</div>
      </div>

      <div className="card" style={{ marginTop: 12 }}>
        {step === 1 && (
          <>
            <StepHeader step={1} title="ابعاد و پریست" />

            <div className="grid2" style={{ marginTop: 12 }}>
              <Field label="عرض تابلو (متر)">
                <Input
                  type="number"
                  value={s.widthM}
                  onChange={(e) =>
                    setS({ ...s, widthM: Number(e.target.value) })
                  }
                />
              </Field>

              <Field label="ارتفاع تابلو (متر)">
                <Input
                  type="number"
                  value={s.heightM}
                  onChange={(e) =>
                    setS({ ...s, heightM: Number(e.target.value) })
                  }
                />
              </Field>
            </div>

            <div style={{ marginTop: 12 }}>
              <Field label="انتخاب پریست (۱۸ حالت)">
                <Select
                  value={s.presetId}
                  onChange={(e) => {
                    const pid = e.target.value
                    const p = presets.find((x) => x.id === pid) || presets[0]
                    setS({ ...s, presetId: pid })

                    const els = makeElementsFromPreset({
                      preset: p,
                      faText: s.faText,
                      enText: s.enText,
                      logoShape: s.logoShape,
                    }).map(enforceSafeArea)

                    setElements(els)
                  }}
                >
                  {presets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.id} — {p.title}
                    </option>
                  ))}
                </Select>
              </Field>

              <div className="small" style={{ marginTop: 6 }}>
                پریست فقط نقطه شروع است؛ در Canvas می‌توانی همه چیز را Drag/Scale/Delete
                کنی.
              </div>
            </div>

            <div style={{ marginTop: 12 }} className="grid2">
              <Field label="شکل لوگو (در Canvas هم قابل تغییر)">
                <Select
                  value={s.logoShape}
                  onChange={(e) => {
                    const sh = e.target.value
                    setS({ ...s, logoShape: sh })
                    setElements((prev) =>
                      prev.map((x) =>
                        x.type === 'logo' ? { ...x, shape: sh, visible: true } : x
                      )
                    )
                  }}
                >
                  <option value="circle">دایره</option>
                  <option value="square">مربع</option>
                  <option value="rect">مستطیل</option>
                </Select>
              </Field>

              <Field label="دکمه‌ها">
                <div className="row">
                  <Button onClick={rebuildFromPreset}>Reset به پریست</Button>
                  <Button primary onClick={() => setStep(2)}>
                    ادامه
                  </Button>
                </div>
              </Field>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <StepHeader step={2} title="متن‌ها و ویرایش چیدمان" />

            <div style={{ marginTop: 12 }} className="grid2">
              <Field label="متن فارسی (تابلو)">
                <Input
                  value={s.faText}
                  onChange={(e) => {
                    const t = e.target.value
                    setS({ ...s, faText: t })
                    setElements((prev) =>
                      prev.map((x) =>
                        x.type === 'text_fa'
                          ? { ...x, text: t, visible: !!t.trim() }
                          : x
                      )
                    )
                  }}
                />
              </Field>

              <Field label="متن انگلیسی (اختیاری)">
                <Input
                  value={s.enText}
                  onChange={(e) => {
                    const t = e.target.value
                    setS({ ...s, enText: t })
                    setElements((prev) =>
                      prev.map((x) =>
                        x.type === 'text_en'
                          ? { ...x, text: t, visible: !!t.trim() }
                          : x
                      )
                    )
                  }}
                />
              </Field>
            </div>

            <div className="note">
              برای محاسبه دقیق، این فایل‌ها باید داخل <b>public/fonts</b> باشند:
              <div
                style={{
                  direction: 'ltr',
                  fontFamily:
                    'ui-monospace, SFMono-Regular, Menlo, monospace',
                  marginTop: 8,
                  padding: 10,
                  background: '#f9fafb',
                  border: '1px solid var(--border)',
                  borderRadius: 12,
                }}
              >
                public/fonts/Peyda-Black.ttf
                <br />
                public/fonts/Montserrat-Black.ttf
                <br />
                (اختیاری UI) public/fonts/Vazirmatn-Regular.ttf
              </div>
            </div>

            <div style={{ marginTop: 12 }} className="previewWrap">
              <div className="previewTop">
                <div className="previewTitle">پیش‌نمایش (SVG) — ریسپانسیو</div>
                <div className="row">
                  <a
                    className="small"
                    href={'data:image/svg+xml;utf8,' + encodeURIComponent(svg)}
                    download={'sign-preview.svg'}
                  >
                    دانلود SVG
                  </a>
                  <Button onClick={() => setEditorOpen(true)}>ویرایش چیدمان</Button>
                </div>
              </div>

              <div className="preview" dangerouslySetInnerHTML={{ __html: svg }} />
            </div>

            <div className="row" style={{ marginTop: 14, justifyContent: 'space-between' }}>
              <Button onClick={() => setStep(1)}>بازگشت</Button>
              <Button primary onClick={calculate}>
                محاسبه متر دور + خروجی
              </Button>
            </div>
          </>
        )}

        {step === 3 && result && (
          <>
            <StepHeader step={3} title="خروجی" />

            <div className="grid2" style={{ marginTop: 12 }}>
              <div className="card" style={{ borderRadius: 14 }}>
                <div style={{ fontWeight: 900 }}>متر دور فارسی</div>
                <div style={{ fontSize: 22, fontWeight: 900, marginTop: 6 }}>
                  m {fmt(result.faM)}
                </div>
              </div>

              <div className="card" style={{ borderRadius: 14 }}>
                <div style={{ fontWeight: 900 }}>متر دور انگلیسی/شماره</div>
                <div style={{ fontSize: 22, fontWeight: 900, marginTop: 6 }}>
                  m {fmt(result.enM)}
                </div>
              </div>

              <div className="card" style={{ borderRadius: 14 }}>
                <div style={{ fontWeight: 900 }}>متر دور لوگو</div>
                <div style={{ fontSize: 22, fontWeight: 900, marginTop: 6 }}>
                  m {fmt(result.logoM)}
                </div>
              </div>

              <div className="card" style={{ borderRadius: 14 }}>
                <div style={{ fontWeight: 900 }}>متر دور باکس‌ها</div>
                <div style={{ fontSize: 22, fontWeight: 900, marginTop: 6 }}>
                  m {fmt(result.boxM)}
                </div>
              </div>

              <div
                className="card"
                style={{
                  border: '1px solid var(--blue)',
                  background: 'var(--blue-soft)',
                  borderRadius: 14,
                }}
              >
                <div style={{ fontWeight: 900 }}>جمع کل</div>
                <div style={{ fontSize: 22, fontWeight: 900, marginTop: 6 }}>
                  m {fmt(result.totalM)}
                </div>
              </div>
            </div>

            <div style={{ marginTop: 12 }} className="previewWrap">
              <div className="previewTop">
                <div className="previewTitle">پیش‌نمایش نهایی</div>
                <div className="row">
                  <a
                    className="small"
                    href={'data:image/svg+xml;utf8,' + encodeURIComponent(result.svg)}
                    download={'sign-preview.svg'}
                  >
                    دانلود SVG
                  </a>
                  <Button onClick={() => setEditorOpen(true)}>ویرایش چیدمان</Button>
                </div>
              </div>

              <div className="preview" dangerouslySetInnerHTML={{ __html: result.svg }} />
            </div>

            <div className="row" style={{ marginTop: 14, justifyContent: 'space-between' }}>
              <Button onClick={() => setStep(2)}>ویرایش</Button>
              <Button
                primary
                onClick={() => {
                  setResult(null)
                  setStep(1)
                }}
              >
                پروژه جدید
              </Button>
            </div>

            <div className="note">
              یادداشت: فارسی در بعضی فونت‌ها ممکن است shaping مثل نرم‌افزارهای گرافیکی
              نباشد؛ برای نسخه دقیق‌تر می‌توان HarfBuzz اضافه کرد.
            </div>
          </>
        )}
      </div>

      <CanvasEditor
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        widthM={s.widthM}
        heightM={s.heightM}
        elements={elements}
        setElements={setElements}
        svg={svg}
      />
    </div>
  )
}
