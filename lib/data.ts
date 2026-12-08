import sitesJson from "@/data/sites.json"
import trafficJson from "@/data/traffic.json"
import revenueJson from "@/data/revenue.json"
import { existsSync, readFileSync } from "node:fs"
import articlesJson from "@/data/articles.json"
import {
  Article,
  ByPeriod,
  Day,
  PERIODS,
  Period,
  Query,
  Seo,
  Site,
  SiteSeo,
  View,
  buildView,
  mergeDaily,
} from "./metrics"

// Build-time only: imported from server components so raw JSON never ships to the client.
export const sites: Site[] = sitesJson

const traffic = trafficJson as Record<string, Omit<Day, "revenue">[]>
const revenue = revenueJson as Record<
  string,
  { date: string; revenue: number }[]
>

export const daily: Record<string, Day[]> = Object.fromEntries(
  sites.map((s) => [s.id, mergeDaily(traffic[s.id] ?? [], revenue[s.id])])
)

export const viewsFor = (list: Site[]) =>
  Object.fromEntries(
    PERIODS.map((p) => [p, buildView(list, daily, p)])
  ) as Record<Period, View>

export const views = viewsFor(sites)

export const lastUpdated = daily[sites[0]?.id]?.at(-1)?.date ?? ""

export const articles = articlesJson as Article[]
const siteSeo = sites.flatMap((s): [string, SiteSeo][] => {
  const file = `data/seo/${s.id}.json`
  return existsSync(file) ? [[s.id, JSON.parse(readFileSync(file, "utf8"))]] : []
})

// UI gets each site's top 50 queries per period (by impressions); full lists stay in data/seo/
const topQueries = (site: string, queries: SiteSeo["queries"]): Query[] => {
  const keep = new Set(
    PERIODS.flatMap((p) =>
      [...queries]
        .sort(
          (a, b) =>
            b.periods[p].current.impressions - a.periods[p].current.impressions
        )
        .slice(0, 50)
        .map((q) => q.query)
    )
  )
  return queries.filter((q) => keep.has(q.query)).map((q) => ({ site, ...q }))
}

export const seo = {
  sites: Object.fromEntries(
    siteSeo.map(([id, d]) => [id, d.totals])
  ) as Record<string, ByPeriod<Seo>>,
  queries: siteSeo.flatMap(([id, d]) => topQueries(id, d.queries)),
}
