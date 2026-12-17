import { useEffect, useMemo, useRef, useState } from "react"
import { useTranslation } from "react-i18next"

const ACT_PALETTE = [
  "#c9a84c",
  "#4c9ac9",
  "#68b684",
  "#d97b59",
  "#a67ec9",
  "#d4b483",
  "#5ea8a7",
  "#c96b84",
]

const EDGE_TYPES = ["REFERENCES", "REQUIRES", "INVOKES", "AMENDED_BY"]
const STOPWORDS = new Set(["that", "this", "with", "from", "have", "been", "were", "will", "shall", "such", "other", "than", "into", "under", "upon", "any", "all", "for", "and", "the", "not", "are", "may", "can"])

function buildWordingsGraph(sourceNodes) {
  const wordNodes = new Map()
  const edges = []
  const edgeKeys = new Set()

  sourceNodes.forEach((statute, sIdx) => {
    const words = Array.from(
      new Set(
        (statute.text || "")
          .toLowerCase()
          .replace(/[^a-z0-9\s]/g, " ")
          .split(/\s+/)
          .filter((w) => w.length >= 4 && !STOPWORDS.has(w))
      )
    ).slice(0, 12)

    words.forEach((word, wIdx) => {
      const id = `word:${word}`
      if (!wordNodes.has(id)) {
        const angle = ((sIdx * 13 + wIdx) % 36) * ((2 * Math.PI) / 36)
        const r = 0.35 + ((wIdx % 5) * 0.12)
        wordNodes.set(id, {
          id,
          type: "wording",
          label: word,
          act: statute.act || "WORD",
          act_name: statute.act_name || "Statute Wording",
          kind: "wording",
          section: statute.section || "",
          text: `Invoked in ${statute.id}: ${statute.label}`,
          degree: 0,
          x: Math.cos(angle) * r,
          y: Math.sin(angle) * r,
          z: (((sIdx + wIdx) % 7) - 3) * 0.15,
        })
      }
      wordNodes.get(id).degree += 1
    })

    for (let i = 0; i < words.length; i += 1) {
      for (let j = i + 1; j < words.length; j += 1) {
        const s = `word:${words[i]}`
        const t = `word:${words[j]}`
        const key = s < t ? `${s}|${t}` : `${t}|${s}`
        if (!edgeKeys.has(key)) {
          edgeKeys.add(key)
          edges.push({ s, t, type: "INVOKES", verified: true })
        }
      }
    }
  })

  return { nodes: Array.from(wordNodes.values()), edges }
}

function project3D(x, y, z, rotY, rotX, width, height, zoom) {
  const cosY = Math.cos(rotY)
  const sinY = Math.sin(rotY)
  const x1 = x * cosY - z * sinY
  const z1 = x * sinY + z * cosY

  const cosX = Math.cos(rotX)
  const sinX = Math.sin(rotX)
  const y2 = y * cosX - z1 * sinX
  const z2 = y * sinX + z1 * cosX

  const perspective = 2.4 / (2.4 - z2 * 0.7)
  const scale = Math.min(width, height) * 0.36 * zoom * perspective
  return {
    sx: width / 2 + x1 * scale,
    sy: height / 2 - y2 * scale,
    depth: z2,
    perspective,
  }
}

export default function GraphExplorer({
  graphData,
  jurisdiction,
  onJurisdictionChange,
  replayFinding,
}) {
  const { t } = useTranslation()
  const canvasRef = useRef(null)
  const containerRef = useRef(null)
  const [search, setSearch] = useState("")
  const [actFilter, setActFilter] = useState("")
  const [viewMode, setViewMode] = useState("wordings")
  const [enabledEdges, setEnabledEdges] = useState(() => new Set(EDGE_TYPES))
  const [depth, setDepth] = useState(1)
  const [selectedId, setSelectedId] = useState("")
  const [hoveredId, setHoveredId] = useState("")
  const [autoRotate, setAutoRotate] = useState(false)
  const [replayActive, setReplayActive] = useState(Boolean(replayFinding))
  const [replayStep, setReplayStep] = useState(0)
  const [rotation, setRotation] = useState({ x: 0.25, y: 0.45 })
  const [zoom, setZoom] = useState(1)
  const [canvasSupported, setCanvasSupported] = useState(true)
  const dragRef = useRef(null)
  const projectedRef = useRef([])

  const rawNodes = graphData?.nodes || []
  const rawEdges = graphData?.edges || []
  const wordingsGraph = useMemo(() => {
    const scoped = actFilter
      ? rawNodes.filter((n) => (n.act || n.act_name || "UNKNOWN") === actFilter)
      : rawNodes
    return buildWordingsGraph(scoped)
  }, [rawNodes, actFilter])
  const nodes = viewMode === "wordings" ? wordingsGraph.nodes : rawNodes
  const edges = viewMode === "wordings" ? wordingsGraph.edges : rawEdges
  const stats = viewMode === "wordings"
    ? { nodes: nodes.length, edges: edges.length, edges_by_type: { INVOKES: edges.length }, isolated: 0 }
    : (graphData?.stats || { nodes: rawNodes.length, edges: rawEdges.length, edges_by_type: {}, isolated: 0 })

  const acts = useMemo(() => {
    const map = new Map()
    nodes.forEach((node) => {
      const key = node.act || node.act_name || "UNKNOWN"
      if (!map.has(key)) map.set(key, node.act_name || key)
    })
    return Array.from(map.entries()).map(([key, name], idx) => ({
      key,
      name,
      color: ACT_PALETTE[idx % ACT_PALETTE.length],
    }))
  }, [nodes])

  const actColorMap = useMemo(() => {
    const map = {}
    acts.forEach((item) => {
      map[item.key] = item.color
    })
    return map
  }, [acts])

  const filteredNodes = useMemo(() => {
    const q = search.trim().toLowerCase()
    return nodes.filter((node) => {
      const actKey = node.act || node.act_name || "UNKNOWN"
      if (actFilter && actKey !== actFilter) return false
      if (!q) return true
      return (
        node.id.toLowerCase().includes(q) ||
        (node.label || "").toLowerCase().includes(q) ||
        (node.act_name || "").toLowerCase().includes(q)
      )
    })
  }, [nodes, actFilter, search])

  const nodeMap = useMemo(() => {
    const map = new Map()
    nodes.forEach((node) => map.set(node.id, node))
    return map
  }, [nodes])

  const visibleNodeIds = useMemo(() => new Set(filteredNodes.map((n) => n.id)), [filteredNodes])

  const filteredEdges = useMemo(
    () =>
      edges.filter(
        (edge) =>
          enabledEdges.has(edge.type) &&
          visibleNodeIds.has(edge.s) &&
          visibleNodeIds.has(edge.t)
      ),
    [edges, enabledEdges, visibleNodeIds]
  )

  const neighborInfo = useMemo(() => {
    const hop1 = new Set()
    const hop2 = new Set()
    const grouped = {}
    if (!selectedId) return { hop1, hop2, grouped }

    filteredEdges.forEach((edge) => {
      if (edge.s === selectedId) {
        hop1.add(edge.t)
        grouped[edge.type] = grouped[edge.type] || []
        grouped[edge.type].push(edge.t)
      } else if (edge.t === selectedId) {
        hop1.add(edge.s)
        grouped[edge.type] = grouped[edge.type] || []
        grouped[edge.type].push(edge.s)
      }
    })

    if (depth === 2) {
      filteredEdges.forEach((edge) => {
        if (hop1.has(edge.s) && edge.t !== selectedId) hop2.add(edge.t)
        if (hop1.has(edge.t) && edge.s !== selectedId) hop2.add(edge.s)
      })
    }
    return { hop1, hop2, grouped }
  }, [selectedId, filteredEdges, depth])

  const selectedNode = selectedId ? nodeMap.get(selectedId) : null
  const hoveredNode = hoveredId ? nodeMap.get(hoveredId) : null

  useEffect(() => {
    setSelectedId("")
    setHoveredId("")
    setActFilter("")
    setSearch("")
  }, [jurisdiction])

  useEffect(() => {
    if (!replayActive) {
      setReplayStep(0)
      return undefined
    }
    const timer = window.setInterval(() => {
      setReplayStep((prev) => (prev + 1) % 3)
    }, 1800)
    return () => window.clearInterval(timer)
  }, [replayActive])

  useEffect(() => {
    if (!autoRotate) return undefined
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
    if (reduced) return undefined
    let frameId = 0
    const tick = () => {
      setRotation((prev) => ({ ...prev, y: prev.y + 0.004 }))
      frameId = window.requestAnimationFrame(tick)
    }
    frameId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(frameId)
  }, [autoRotate])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext?.("2d")
    if (!ctx) {
      setCanvasSupported(false)
      return
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    const width = canvas.clientWidth || 720
    const height = canvas.clientHeight || 440
    canvas.width = Math.floor(width * dpr)
    canvas.height = Math.floor(height * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    ctx.fillStyle = "#0f1b2d"
    ctx.fillRect(0, 0, width, height)

    const projectedMap = new Map()
    const projectedList = []
    filteredNodes.forEach((node) => {
      const p = project3D(node.x || 0, node.y || 0, node.z || 0, rotation.y, rotation.x, width, height, zoom)
      projectedMap.set(node.id, p)
      projectedList.push({ node, ...p })
    })
    projectedList.sort((a, b) => a.depth - b.depth)
    projectedRef.current = projectedList

    filteredEdges.forEach((edge) => {
      const a = projectedMap.get(edge.s)
      const b = projectedMap.get(edge.t)
      if (!a || !b) return
      const highlighted = selectedId && (edge.s === selectedId || edge.t === selectedId)
      ctx.beginPath()
      ctx.moveTo(a.sx, a.sy)
      ctx.lineTo(b.sx, b.sy)
      if (edge.verified) {
        ctx.strokeStyle = highlighted ? "#e5c158" : "rgba(201, 168, 76, 0.55)"
        ctx.setLineDash([])
        ctx.lineWidth = highlighted ? 1.8 : 1
      } else {
        ctx.strokeStyle = highlighted ? "rgba(201, 168, 76, 0.7)" : "rgba(201, 168, 76, 0.18)"
        ctx.setLineDash([4, 4])
        ctx.lineWidth = 1
      }
      ctx.stroke()
    })
    ctx.setLineDash([])

    projectedList.forEach(({ node, sx, sy, perspective }) => {
      const actKey = node.act || node.act_name || "UNKNOWN"
      const baseColor = actColorMap[actKey] || "#c9a84c"
      const isSelected = node.id === selectedId
      const isNeighbor = neighborInfo.hop1.has(node.id) || neighborInfo.hop2.has(node.id)
      const dimmed = Boolean(selectedId && !isSelected && !isNeighbor)
      const radius = Math.max(3, Math.min(9, (3 + Math.sqrt(node.degree || 0) * 1.4) * perspective))

      if (isSelected) {
        ctx.beginPath()
        ctx.arc(sx, sy, radius + 5, 0, Math.PI * 2)
        ctx.strokeStyle = "#f4e3a1"
        ctx.lineWidth = 2
        ctx.stroke()
      }

      ctx.beginPath()
      ctx.arc(sx, sy, radius, 0, Math.PI * 2)
      ctx.globalAlpha = dimmed ? 0.22 : 0.95
      ctx.fillStyle = baseColor
      ctx.fill()
      ctx.globalAlpha = 1
    })
  }, [filteredNodes, filteredEdges, rotation, zoom, selectedId, neighborInfo, actColorMap])

  function handleCanvasClick(event) {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const mx = event.clientX - rect.left
    const my = event.clientY - rect.top
    let best = null
    let bestDist = 14
    for (const item of projectedRef.current) {
      const dist = Math.hypot(item.sx - mx, item.sy - my)
      if (dist < bestDist) {
        bestDist = dist
        best = item.node.id
      }
    }
    if (best) setSelectedId(best)
  }

  function handleCanvasMove(event) {
    if (dragRef.current) {
      const dx = event.clientX - dragRef.current.x
      const dy = event.clientY - dragRef.current.y
      dragRef.current = { x: event.clientX, y: event.clientY }
      setRotation((prev) => ({
        x: Math.max(-1.4, Math.min(1.4, prev.x + dy * 0.006)),
        y: prev.y + dx * 0.006,
      }))
      return
    }
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const mx = event.clientX - rect.left
    const my = event.clientY - rect.top
    let best = ""
    let bestDist = 14
    for (const item of projectedRef.current) {
      const dist = Math.hypot(item.sx - mx, item.sy - my)
      if (dist < bestDist) {
        bestDist = dist
        best = item.node.id
      }
    }
    setHoveredId(best)
  }

  function toggleEdgeType(type) {
    setEnabledEdges((prev) => {
      const next = new Set(prev)
      if (next.has(type)) next.delete(type)
      else next.add(type)
      return next
    })
  }

  const isolatedPct = stats.nodes ? Math.round((stats.isolated / stats.nodes) * 100) : 0
  const replayCaptions = [
    t("graph.replayStage1"),
    t("graph.replayStage2"),
    t("graph.replayStage3"),
  ]

  return (
    <div className="graph-explorer" ref={containerRef}>
      <div className="graph-toolbar">
        <label>
          <span>{t("graph.jurisdiction")}</span>
          <select value={jurisdiction} onChange={(e) => onJurisdictionChange(e.target.value)}>
            <option value="india">{t("dashboard.india")}</option>
            <option value="uk">{t("dashboard.unitedKingdom")}</option>
          </select>
        </label>
        <label>
          <span>View</span>
          <select value={viewMode} onChange={(e) => setViewMode(e.target.value)}>
            <option value="wordings">Wordings (INVOKES)</option>
            <option value="statutes">Statute provisions</option>
          </select>
        </label>
        <label>
          <span>{t("common.search")}</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("graph.searchPlaceholder")}
          />
        </label>
        <label>
          <span>{t("graph.filterAct")}</span>
          <select value={actFilter} onChange={(e) => setActFilter(e.target.value)}>
            <option value="">{t("graph.allActs")}</option>
            {acts.map((act) => (
              <option key={act.key} value={act.key}>
                {act.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>{t("graph.depth")}</span>
          <select value={depth} onChange={(e) => setDepth(Number(e.target.value))}>
            <option value={1}>1</option>
            <option value={2}>2</option>
          </select>
        </label>
        <div className="graph-toolbar-actions">
          <button className="ghost-btn" type="button" onClick={() => setZoom(1)}>
            {t("graph.fitView")}
          </button>
          <button
            className="ghost-btn"
            type="button"
            onClick={() => {
              setZoom(1)
              setRotation({ x: 0.25, y: 0.45 })
              setSelectedId("")
            }}
          >
            {t("graph.reset")}
          </button>
          <button
            className="ghost-btn"
            type="button"
            aria-pressed={autoRotate}
            onClick={() => setAutoRotate((v) => !v)}
          >
            {t("graph.autoRotate")}
          </button>
          <button
            className="ghost-btn"
            type="button"
            aria-pressed={replayActive}
            onClick={() => setReplayActive((v) => !v)}
          >
            {t("graph.retrievalReplay")}
          </button>
        </div>
      </div>

      <div className="graph-edge-toggles" role="group" aria-label={t("graph.edgeTypes")}>
        {EDGE_TYPES.map((type) => (
          <label key={type} className="checkbox-field">
            <input
              type="checkbox"
              checked={enabledEdges.has(type)}
              onChange={() => toggleEdgeType(type)}
            />
            <span>{type}</span>
          </label>
        ))}
      </div>

      {replayActive && (
        <div className="recommendation-banner" role="status">
          <strong>{t("graph.retrievalReplay")}</strong>
          {replayFinding ? ` (${replayFinding})` : ""}: {replayCaptions[replayStep]}
        </div>
      )}

      <div className="graph-main-grid">
        <div className="graph-canvas-wrap">
          {canvasSupported ? (
            <div style={{ position: "relative" }}>
              <canvas
                ref={canvasRef}
                className="graph-canvas"
                style={{ width: "100%", height: "440px", borderRadius: "12px", display: "block", cursor: "grab" }}
                onClick={handleCanvasClick}
                onMouseDown={(e) => {
                  dragRef.current = { x: e.clientX, y: e.clientY }
                }}
                onMouseUp={() => {
                  dragRef.current = null
                }}
                onMouseLeave={() => {
                  dragRef.current = null
                  setHoveredId("")
                }}
                onMouseMove={handleCanvasMove}
                onWheel={(e) => {
                  e.preventDefault()
                  setZoom((z) => Math.max(0.5, Math.min(2.5, z - e.deltaY * 0.001)))
                }}
                aria-label={t("graph.canvasLabel")}
              />
              {hoveredNode && (
                <div className="graph-hover-badge">
                  <strong>{hoveredNode.id}</strong> — {hoveredNode.label}
                </div>
              )}
            </div>
          ) : (
            <p className="muted">{t("graph.noWebgl")}</p>
          )}

          <div className="graph-legend">
            {acts.slice(0, 8).map((act) => (
              <span key={act.key} className="chip">
                <span
                  aria-hidden="true"
                  style={{
                    display: "inline-block",
                    width: 8,
                    height: 8,
                    borderRadius: "50%",
                    background: act.color,
                    marginRight: 6,
                  }}
                />
                {act.name}
              </span>
            ))}
          </div>
        </div>

        <aside className="graph-side-panel">
          <section className="dashboard-card">
            <h3>{t("graph.statsTitle")}</h3>
            <p>
              {t("graph.nodesCount")}: <strong>{stats.nodes}</strong> · {t("graph.edgesCount")}:{" "}
              <strong>{stats.edges}</strong> · {t("graph.isolatedPct")}: <strong>{isolatedPct}%</strong>
            </p>
            {stats.edges === 0 && <p className="muted">{t("graph.noEdgesNotice")}</p>}
          </section>

          <section className="dashboard-card" aria-live="polite">
            {selectedNode ? (
              <>
                <p className="page-eyebrow">{selectedNode.act_name}</p>
                <h3>{selectedNode.label}</h3>
                <p className="muted">
                  {selectedNode.id}
                  {selectedNode.section ? ` · ${t("report.section")} ${selectedNode.section}` : ""}
                </p>
                {selectedNode.text && <p>{selectedNode.text}</p>}
                {Object.keys(neighborInfo.grouped).length > 0 && (
                  <div>
                    <h4>{t("graph.neighbours")}</h4>
                    {Object.entries(neighborInfo.grouped).map(([edgeType, ids]) => (
                      <div key={edgeType}>
                        <strong>{edgeType}</strong>: {ids.join(", ")}
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <p className="muted">{t("graph.selectPrompt")}</p>
            )}
          </section>
        </aside>
      </div>

      <section className="dashboard-card" aria-label={t("graph.tableTitle")}>
        <h3>{t("graph.tableTitle")}</h3>
        <div className="responsive-table">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>{t("graph.act")}</th>
                <th>{t("graph.label")}</th>
                <th>{t("graph.degree")}</th>
              </tr>
            </thead>
            <tbody>
              {filteredNodes.slice(0, 50).map((node) => (
                <tr
                  key={node.id}
                  tabIndex={0}
                  onClick={() => setSelectedId(node.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault()
                      setSelectedId(node.id)
                    }
                  }}
                  style={{ cursor: "pointer" }}
                >
                  <td>{node.id}</td>
                  <td>{node.act_name}</td>
                  <td>{node.label}</td>
                  <td>{node.degree}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
