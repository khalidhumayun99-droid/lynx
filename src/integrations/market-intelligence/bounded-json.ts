export async function readBoundedJson(message:Request|Response,maxBytes:number):Promise<unknown>{
 const declared=message.headers.get('content-length')
 if(declared!==null&&/^\d+$/.test(declared)&&Number(declared)>maxBytes){await message.body?.cancel();throw Error('TOO_LARGE')}
 const reader=message.body?.getReader();if(!reader)throw Error('INVALID_JSON')
 const chunks:Uint8Array[]=[];let length=0
 try{
  while(true){
   const part=await reader.read();if(part.done)break
   length+=part.value.byteLength
   if(length>maxBytes){await reader.cancel();throw Error('TOO_LARGE')}
   chunks.push(part.value)
  }
 }finally{reader.releaseLock()}
 const bytes=new Uint8Array(length);let offset=0
 for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length}
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)) as unknown
}
