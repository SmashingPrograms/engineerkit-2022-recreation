import {current} from "@/lib/session"
import {db} from "@/lib/database"
type Context={params:Promise<{id:string}>}
export async function GET(_:Request,{params}:Context){
 const user=await current()
 const row=user&&db().prepare("SELECT name,bytes FROM attachments WHERE id=? AND user=?").get((await params).id,user.id)
 if(!row)return new Response(null,{status:404})
 return new Response(new Uint8Array(row.bytes as Uint8Array),{headers:{"Content-Disposition":"attachment; filename*=UTF-8''"+encodeURIComponent(String(row.name)),"Content-Type":"application/octet-stream","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}})
}
export async function DELETE(req:Request,{params}:Context){
 const user=await current()
 if(!user||req.headers.get("x-ek")!=="work")return new Response(null,{status:403})
 db().prepare("DELETE FROM attachments WHERE user=? AND id=?").run(user.id,(await params).id)
 return Response.json({deleted:true})
}
