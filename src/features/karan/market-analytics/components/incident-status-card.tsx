export function IncidentStatusCard(){
 return <section className="space-y-2 rounded-lg border border-border p-3" aria-label="Overview operational attention">
  <h3 className="text-xs font-semibold">Operational attention</h3>
  <dl className="space-y-2 text-xs text-muted-foreground">
   <div><dt className="font-medium text-foreground">Account usage and budget approval</dt><dd>Unavailable — account-wide billing is not connected to this view.</dd></div>
   <div><dt className="font-medium text-foreground">Live queue, schedule and incident status</dt><dd>Unavailable — this summary does not read operational telemetry.</dd></div>
   <div><dt className="font-medium text-foreground">Operational release approval</dt><dd>Unavailable — maintainers must verify source versions, permissions, recovery and business acceptance.</dd></div>
  </dl>
  <p className="text-[11px] leading-5 text-muted-foreground">Unavailable status is not zero incidents, an approved budget or permission to run work.</p>
 </section>
}
