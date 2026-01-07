{selected && selected.visible !== false && (
  <>
    {/* Handle Box */}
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

    {/* Overlay Controls */}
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
        title="حذف"
        onClick={delSelected}
      >
        🗑
      </button>

      <button
        className="iconBtn"
        title="کوچک‌تر"
        onClick={() => scaleSelected(-0.08)}
      >
        −
      </button>

      <button
        className="iconBtn"
        title="بزرگ‌تر"
        onClick={() => scaleSelected(0.08)}
      >
        +
      </button>

      {selected.type === 'logo' && (
        <button
          className="iconBtn"
          title="تغییر شکل لوگو"
          onClick={toggleLogoShape}
        >
          ⬛
        </button>
      )}
    </div>
  </>
)}
