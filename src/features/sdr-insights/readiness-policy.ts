/** Never persist or reuse private QBO records across login, logout or role change. */
export function shouldReuseInsightsCache(input:{demo:boolean;cacheAgeMs:number}):boolean{
 return input.demo && Number.isFinite(input.cacheAgeMs) && input.cacheAgeMs>=0 && input.cacheAgeMs<30000
}

/** Forecast readiness is owned by CHUCK's QFR refresh publication status. */
export function isForecastSourceFresh(snapshot:{
 demo:boolean;dataQuality?:{forecastReady?:boolean}|null
}):boolean{
 return snapshot.demo || snapshot.dataQuality?.forecastReady===true
}
