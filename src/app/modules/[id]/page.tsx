import {notFound} from "next/navigation"
import {progress,summaries} from "@/lib/session"
import Link from "next/link"
import {pad,pathFor} from "@/lib/model"
import {ArrowRight,CheckCircle2} from "lucide-react"

export default async function ModulePage({params}:{params:Promise<{id:string}>}){
 const {id}=await params
 const m=summaries().find(m=>m.id===id)
 if(!m)notFound()
 const state=await progress()
 return <div className="reading">
 <Link className="back" href="/#modules">← All modules</Link>
 <img className="cover" src={"/original/"+id+".webp"} alt=""/>
 <span className="kicker">Module {pad(m.number)} · {m.level}</span>
 <h1>{m.name}</h1><p>{m.description}</p>
 <h2>Lessons</h2>
 {m.lessons.map((l,i)=><Link className="result" key={l.id} href={pathFor(l.id)}><span className="kicker">{pad(i+1)}</span><div>{l.topic}<small>{l.exercise} · {l.duration}</small></div>{state[l.id]==="completed"?<CheckCircle2/>:state[l.id]&&<small>In progress</small>}<ArrowRight size={18}/></Link>)}
 </div>
}
