import {progress,summaries,current} from "@/lib/session"
import Link from "next/link"
import {pad,pathFor} from "@/lib/model"
import {ArrowRight} from "lucide-react"
export default async function Progress(){
 const modules=summaries(),state=await progress(),user=await current()
 const done=Object.values(state).filter(s=>s==="completed").length
 const lessons=modules.flatMap(m=>m.lessons)
 return <div className="reading"><h1>My progress</h1>
 <div className="panel"><h2>{done} of 75 lessons complete</h2>
 <progress value={done} max={75}/>
 {user?<p>{Object.keys(state).length-done} lessons in progress</p>:<p><Link href="/login?next=/progress">Sign in</Link> to save your work and track completed lessons.</p>}</div>
 {Object.keys(state).length>0&&<><h2>Recent work</h2>{Object.keys(state).map(k=><Link key={k} className="result" href={pathFor(k)}>{lessons.find(l=>l.id===k)?.exercise}<small>{state[k]==="completed"?"Completed":"In progress"}</small><ArrowRight size={18}/></Link>)}</>}
 <h2>Modules</h2>{modules.map(m=><Link key={m.id} className="result" href={"/modules/"+m.id}><span className="kicker">{pad(m.number)}</span>{m.name}<small>{m.lessons.filter(l=>state[l.id]==="completed").length} / 5</small><ArrowRight size={18}/></Link>)}
 </div>
}
