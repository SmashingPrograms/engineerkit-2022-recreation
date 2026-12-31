import {publish} from "@/lib/github"
import {randomUUID} from "node:crypto"
import {current} from "@/lib/session"
import {db,transaction} from "@/lib/database"

export async function POST(req:Request,{params}: {params:Promise<{lesson:string}>}){
 const user=await current()
 if(!user||req.headers.get("x-ek")!=="work")return new Response("Sign in again to save.",{status:401})
 const {lesson}=await params
 const conn=db()
 const valid=new Set(conn.prepare("SELECT id FROM prompts WHERE lesson=?").all(lesson).map(r=>r.id))
 if(!valid.size)return new Response(null,{status:404})
 const reject=(s:string)=>new Response(s,{status:400})
 if(Number(req.headers.get("content-length"))>17*1024*1024)return reject("Upload too large.")
 const touch=conn.prepare("INSERT INTO progress VALUES(?,?,?,?) ON CONFLICT(user,lesson) DO UPDATE SET status=excluded.status,updated=excluded.updated")
 if(req.headers.get("content-type")?.startsWith("multipart/form-data")){
 const file=(await req.formData()).get("file")
 if(!(file instanceof File)||!file.size||file.size>16*1024*1024||!(/\.(png|jpe?g|webp|gif|pdf|md|txt|csv|json|log|zip|mp3|wav|mp4|webm|ts|tsx|js|py|rb|sh|sql)$/i.test(file.name)))return reject("Choose a supported file up to 16 MB.")
 const id=randomUUID()
 const bytes=Buffer.from(await file.arrayBuffer())
 conn.prepare("INSERT INTO attachments VALUES(?,?,?,?,?)").run(id,user.id,lesson,file.name,bytes)
 conn.prepare("INSERT OR IGNORE INTO progress VALUES(?,?,?,?)").run(user.id,lesson,"started",Date.now())
 return Response.json({id,name:file.name})
 }
 const body=await req.json()
 if(!body?.answers||typeof body.answers!=="object"||typeof body.complete!=="boolean")return reject("Invalid submission.")
 const rows=Object.entries(body.answers) as [string,string][]
 if(rows.some(([key,v])=>!valid.has(key)||typeof v!=="string"||v.length>500000))return reject("Invalid answer or answer exceeds 500,000 characters.")
 const up=conn.prepare("INSERT INTO answers VALUES(?,?,?) ON CONFLICT(user,prompt) DO UPDATE SET value=excluded.value")
 transaction(conn,()=>{
 for(const [key,v] of rows)up.run(user.id,key,v)
 touch.run(user.id,lesson,body.complete?"completed":"started",Date.now())
 })
 const mod=conn.prepare("SELECT module FROM lessons WHERE id=?").get(lesson)
 const sync=body.submit===true&&body.complete&&mod?await publish(user.id,String(mod.module),true):""
 return Response.json({saved:true,sync})
}
