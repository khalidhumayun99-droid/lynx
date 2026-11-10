// UI-only dashboard catalog. Add entries as individual dashboards are approved.
// The collection intentionally starts empty: no fake metrics or data bindings.
export type SdrDashboard = {
  id: string
  title: string
  description: string
  path: string
}
export const SDR_DASHBOARDS: readonly SdrDashboard[] = []
