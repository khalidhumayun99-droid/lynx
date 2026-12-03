import {forwardRef,useCallback} from 'react'
import {Link,Navigate,useLocation,useNavigate,type LinkProps,type NavigateProps,type NavigateFunction,type NavigateOptions,type To} from 'react-router-dom'
import {isG2Path,canonicalStoryPath,g2Href} from './route-model.ts'
export function useG2(){return isG2Path(useLocation().pathname)}
export function useStoryLocation(){
 const location=useLocation()
 return isG2Path(location.pathname)?{...location,pathname:canonicalStoryPath(location.pathname)}:location
}
function mapTo(to:To,g2:boolean):To{
 if(!g2)return to
 return typeof to==='string'?g2Href(to):to.pathname?{...to,pathname:g2Href(to.pathname)}:to
}
export const G2Link=forwardRef<HTMLAnchorElement,LinkProps>(function G2Link({to,...props},ref){
 const g2=useG2()
 return <Link {...props} ref={ref} to={mapTo(to,g2)}/>
})
export function G2Navigate({to,...props}:NavigateProps){
 const g2=useG2()
 return <Navigate {...props} to={mapTo(to,g2)}/>
}
export function useStoryNavigate():NavigateFunction{
 const g2=useG2(),navigate=useNavigate()
 return useCallback((to:To|number,options?:NavigateOptions)=>typeof to==='number'?navigate(to):navigate(mapTo(to,g2),options),[g2,navigate]) as NavigateFunction
}
