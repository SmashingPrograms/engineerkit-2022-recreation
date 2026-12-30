"use server"
import {randomBytes} from "node:crypto"
import {cookies} from "next/headers"
import {redirect} from "next/navigation"
import {db,verify} from "@/lib/database"
import {digest} from "@/lib/session"

export async function login(form:FormData){
 const name=String(form.get("name")).trim()
 const password=String(form.get("password"))
 const dest=String(form.get("next")||"/")
 const row=db().prepare("SELECT * FROM users WHERE name=?").get(name)
 if(!row||!verify(password,String(row.password)))redirect("/login?error=1&next="+encodeURIComponent(dest))
 const token=randomBytes(32).toString("hex")
 const maxAge=7*86400
 db().prepare("DELETE FROM sessions WHERE expires<=?").run(Date.now())
 db().prepare("INSERT INTO sessions VALUES (?,?,?)").run(digest(token),row.id,Date.now()+maxAge*1000)
 ;(await cookies()).set("ek-session",token,{httpOnly:true,sameSite:"lax",secure:process.env.EK_HTTPS==="true",maxAge,path:"/"})
 redirect(/^\/[a-z0-9/-]*$/.test(dest)&&!dest.startsWith("//")?dest:"/")
}
export async function logout(){
 const jar=await cookies()
 db().prepare("DELETE FROM sessions WHERE token=?").run(digest(jar.get("ek-session")?.value||""))
 jar.delete("ek-session")
 redirect("/")
}
