import {cache} from "react"
import {cookies} from "next/headers"
import {createHash} from "node:crypto"
import {curriculum,db} from "./database"
import type {Progress,Summary} from "./model"

export const digest=(value:string)=>createHash("sha256").update(value).digest("hex")
export const current=cache(async()=>{
 const token=(await cookies()).get("ek-session")?.value
 if(!token)return
 return db().prepare("SELECT id,name FROM users JOIN sessions ON users.id=sessions.user WHERE token=? AND expires>?").get(digest(token),Date.now()) as {id:number;name:string}|undefined
})
export const catalog=cache(()=>curriculum())
export const summaries=cache(():Summary[]=>catalog().map(m=>({...m,lessons:m.lessons.map(({id,topic,exercise,duration,umbrella})=>({id,topic,exercise,duration,umbrella}))})))
export const progress=cache(async():Promise<Progress>=>{
 const user=await current()
 return user?Object.fromEntries(db().prepare("SELECT lesson,status FROM progress WHERE user=? ORDER BY updated DESC").all(user.id).map(r=>[r.lesson,r.status])):{}
})
