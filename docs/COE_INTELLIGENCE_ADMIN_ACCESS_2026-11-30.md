# COE Intelligence — Admin read access

Requested extension of the existing COE Intelligence dashboard to the Admin workspace. Reuse /COE/Dashboard and its existing analytics, comparison, presentation, and account-to-COE QBO scope. Admin Control links directly to it; the dashboard links back.

Access is read-only for active verified employees with an unrevoked lynx.admin grant and consistent active canonical employee registry. Both the LYNX gateway and CHUCK Data Engine independently check the live session/grant; ordinary COE/TL/ATL roles, general Insights overrides and management-viewer grants alone confer no access. Neither worker needs a new D1 table or binding. The sole Super Admin's write permissions and grant-management authority are unchanged. Current preflight: two active verified staff Admin grants including one full-admin grant; seven separate management-viewer grants not included.

Deploy the tested CHUCK Data Engine version first, then LYNX from exact merged main builds. Previous LYNX gates remain restrictive if only the backend is deployed. No production grants or database records are changed. Actual authenticated Admin browser validation must use a genuine authorized session.
