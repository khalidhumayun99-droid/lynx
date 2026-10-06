export type Section = { path: string; group: string; title: string; body: string }

export const SECTIONS: Section[] = [
  { path: 'history', group: 'Prospecting', title: 'History', body: 'Every domain check run, with input, classification counts, and exported lists.' },
  { path: 'clients', group: 'Records', title: 'Clients', body: 'Client accounts, ownership windows, and the domains each client has worked.' },
  { path: 'campaigns', group: 'Records', title: 'Campaigns', body: 'Active and archived campaigns with product focus and target lists.' },
  { path: 'suppression', group: 'Records', title: 'Suppression', body: 'Global and client-level Do Not Prospect lists, with reasons and expiry.' },
  { path: 'qbo', group: 'Records', title: 'QBO', body: 'Customers synced from QuickBooks Online that are excluded from prospecting.' },
  { path: 'analytics', group: 'Insights', title: 'Analytics', body: 'Yield, overlap, and suppression trends across clients and campaigns.' },
]
