This directory preserves the exact stylesheet previously imported from the
installed shadcn 4.22.1 package at dist/tailwind.css. The package is an MIT-
licensed component-generation CLI. LYNX used no JavaScript imports from that
CLI, but declaring it as an application dependency introduced unnecessary
systeminformation/deepmerge advisory paths.

shadcn-tailwind-4.22.1.css is copied unchanged. Copyright and permission terms
are retained in shadcn-LICENSE.txt. Existing generated React components and
components.json remain in place; no CLI or downloaded component execution is
part of the runtime or build. Future CLI use is a separate reviewed tooling
decision; do not silently reintroduce it as an application dependency.

The dependency-remediation verification records the source file hash and
checks built CSS parity and browser regression behavior.
