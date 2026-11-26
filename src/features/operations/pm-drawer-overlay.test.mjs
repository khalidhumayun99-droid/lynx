import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const page=readFileSync(new URL('../pm-workspace/page.tsx',import.meta.url),'utf8')
const shellStyles=readFileSync(new URL('../lynx-og/og.css',import.meta.url),'utf8')

test('PM meeting detail drawer stacks above the OG sticky header',()=>{
 assert.match(shellStyles,/\.og-shell-header\{[^}]*z-index:70/)
 assert.match(page,/import \{createPortal\} from 'react-dom'/)
 assert.match(page,/selected&&createPortal\(<div className="fixed inset-0 z-\[100\]/)
 assert.match(page,/document\.querySelector\('\.og-shell'\)\?\?document\.body/)
 assert.match(page,/className="sticky top-0 z-10 flex items-start justify-between/)
 assert.match(page,/role="dialog" aria-modal="true"/)
})

test('PM drawer locks background scroll and supports escape-to-close',()=>{
 assert.match(page,/document\.body\.style\.overflow='hidden'/)
 assert.match(page,/document\.body\.style\.overflow=previous/)
 assert.match(page,/event\.key==='Escape'/)
 assert.match(page,/overscroll-y-contain/)
})

test('PM toolbar keeps one pair of navigation arrows and an on-demand date popover',()=>{
 assert.match(page,/aria-label="Choose meeting dates"/)
 assert.match(page,/aria-label="Previous meeting period"/)
 assert.match(page,/aria-label="Next meeting period"/)
 assert.match(page,/Custom range/)
 assert.match(page,/Apply range/)
 assert.doesNotMatch(page,/function DateAdjust\(/)
 assert.match(page,/advancedFilters&&/)
 assert.match(page,/sourceSync\?\.sourceDiffers/)
})

test('Response ID and Action are the only horizontally frozen /PM table columns',()=>{
 assert.match(page,/const columns:ColumnKey\[\]=\['id','meeting','client','prospect','followup','outcome',/)
 assert.match(page,/const mandatory=new Set<ColumnKey>\(\['id','meeting','action'\]\)/)
 assert.match(page,/const visibleCols=columns\.filter\(x=>visible\.includes\(x\)\)/)
 assert.match(page,/if\(key==='id'\)return 'sticky left-0 '/)
 assert.match(page,/if\(key==='action'\)return 'sticky right-0 '/)
 assert.match(page,/return ''\n}/)
 assert.match(page,/pinnedColumnClass\(key,true\)/)
 assert.match(page,/pinnedColumnClass\(key\)}/)
 assert.match(page,/aria-label="Meeting table with frozen Response ID and Action columns"/)
 assert.match(page,/min-h-\[500px\] overflow-auto/)
 assert.match(page,/<colgroup>\{visibleCols\.map\(key=><col key=\{key\} style=\{\{width:columnWidths\[key\]\}\}\/>\)\}<\/colgroup>/)
 assert.match(page,/const tableWidth=visibleCols\.reduce\(\(sum,key\)=>sum\+columnWidths\[key\],0\)/)
 assert.match(page,/header\?'bg-\[#f8f9fc\]':'bg-inherit group-hover:bg-indigo-50'/)
 assert.match(page,/key==='meeting'\?'Required':'Frozen'/)
})
