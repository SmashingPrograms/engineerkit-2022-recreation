import {catalog,current,progress} from "@/lib/session"
import {db} from "@/lib/database"
import {notFound} from "next/navigation"
import {type Attachment,pad,pathFor} from "@/lib/model"
import Link from "next/link"
import {CheckCircle2} from "lucide-react"
import Workbook from "./workbook"
export default async function LessonPage({params}:{params:Promise<{id:string}>}){
 const {id}=await params
 const all=catalog()
 const m=all.find(mod=>mod.lessons.some(l=>l.id===id))
 if(!m)notFound()
 const lesson=m.lessons.find(l=>l.id===id)!
 const lessons=all.flatMap(m=>m.lessons)
 const next=lessons[lessons.indexOf(lesson)+1]
 const user=await current(),state=await progress()
 const answers=user?Object.fromEntries(db().prepare("SELECT prompt,value FROM answers JOIN prompts ON prompt=prompts.id WHERE user=? AND lesson=?").all(user.id,id).map(r=>[r.prompt,r.value])):{}
 const files=user?db().prepare("SELECT id,name FROM attachments WHERE user=? AND lesson=?").all(user.id,id).map(row=>({...row})) as Attachment[]:[]
 return <div className="lesson">
 <aside><Link className="back" href={"/modules/"+m.id}>← Module {pad(m.number)}</Link><h3>{m.name}</h3>
 {m.lessons.map((l,i)=><Link key={l.id} aria-current={l.id===id?"page":undefined} className="side" href={pathFor(l.id)}>{state[l.id]==="completed"?<CheckCircle2 size={17}/>:<b>{pad(i+1)}</b>}{l.topic}</Link>)}
 </aside>
 <article><div className="kicker">Lesson {pad(m.lessons.indexOf(lesson)+1)} / 05</div><h1>{lesson.topic}</h1><div className="prose" dangerouslySetInnerHTML={{__html:lesson.intro}}/>
 <Workbook key={id+(user?.id||"")} lesson={lesson} initial={answers} signed={!!user} completed={state[id]==="completed"} attachments={files} next={next?.id}/></article></div>
}
