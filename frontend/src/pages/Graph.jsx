import { Suspense, lazy, useEffect, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { useTranslation } from "react-i18next"
import PageIntro from "../components/PageIntro"
import { fetchGraph } from "../api/client"

const GraphExplorer = lazy(() => import("../components/three/GraphExplorer"))

export default function GraphPage() {
  const { t } = useTranslation()
  const [searchParams] = useSearchParams()
  const initialJurisdiction = searchParams.get("jurisdiction") === "uk" ? "uk" : "india"
  const replayFinding = searchParams.get("finding") || ""
  const [jurisdiction, setJurisdiction] = useState(initialJurisdiction)
  const [graphData, setGraphData] = useState(null)

  useEffect(() => {
    let cancelled = false
    fetchGraph(jurisdiction).then((data) => {
      if (!cancelled) setGraphData(data)
    })
    return () => {
      cancelled = true
    }
  }, [jurisdiction])

  return (
    <>
      <PageIntro
        eyebrow={t("graph.eyebrow")}
        title={t("graph.title")}
        purpose={t("graph.purpose")}
        steps={[t("graph.step1"), t("graph.step2"), t("graph.step3"), t("graph.step4")]}
      />
      <Suspense fallback={<p className="muted">{t("common.loading")}</p>}>
        <GraphExplorer
          graphData={graphData}
          jurisdiction={jurisdiction}
          onJurisdictionChange={setJurisdiction}
          replayFinding={replayFinding}
        />
      </Suspense>
    </>
  )
}
