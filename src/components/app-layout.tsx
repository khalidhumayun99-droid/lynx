import { Outlet } from 'react-router-dom'

// The reusable OG shell owns workspace navigation and appearance.
// Keep this nested router layout as an outlet for the existing routes.
export function AppLayout(){return <div className="min-w-0"><Outlet/></div>}
