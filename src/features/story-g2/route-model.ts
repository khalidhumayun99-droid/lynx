/** G2 is a presentation alias of Story, not a new authorization namespace. */
export const isG2Path=(path:string)=>/^\/g2(?:\/|$)/i.test(path)
export const canonicalStoryPath=(path:string)=>isG2Path(path)?path.replace(/^\/g2(?=\/|$)/i,'/story'):path
export const g2Href=(href:string)=>/^\/story(?:\/|[?#]|$)/i.test(href)?href.replace(/^\/story(?=\/|[?#]|$)/i,'/G2'):href
export function g2Active(path:string){
 const p=canonicalStoryPath(path).toLowerCase().replace(/\/+$/,'')
 return p==='/story'||p==='/story/today'?'/story/':p==='/story/account-intelligence'||p.startsWith('/story/client/')?'/story/account-intelligence':'/story/workspace'
}
