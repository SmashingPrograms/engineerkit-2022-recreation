"use client"
import {useEffect,useRef,useState} from "react"
import Link from "next/link"
import dynamic from "next/dynamic"
import {useRouter} from "next/navigation"
import {ArrowRight,CheckCircle2,Paperclip,Trash2,Code2} from "lucide-react"
import {type Lesson,type Kind,type Attachment,pathFor} from "@/lib/model"

const Editor=dynamic(()=>import("./editor"),{ssr:false,loading:()=> <p>Loading editor…</p>})
const sections=["Study","Exercise","Questions","Reflection"]
const HTML=({html}:{html:string})=><div className="prose" dangerouslySetInnerHTML={{__html:html}}/>
const headers={"x-ek":"work"}

export default function Workbook({lesson,initial,signed,completed,attachments,next}:{
 lesson:Lesson;initial:Record<string,string>;signed:boolean;completed:boolean;attachments:Attachment[];next?:string
}){
 const router=useRouter()
 const [tab,setTab]=useState(0)
 const [answers,setAnswers]=useState(initial)
 const [done,setDone]=useState(completed)
 const [files,setFiles]=useState(attachments)
 const [note,notify]=useState("")
 const [error,warn]=useState("")
 const [busy,loading]=useState(false)
 const [code,showCode]=useState(!!initial[lesson.id+"/code/1"])
 const endpoint="/api/work/"+lesson.id
 const pending=useRef<ReturnType<typeof setTimeout>|undefined>(undefined)
 const queue=useRef(Promise.resolve())
 const version=useRef(0)
 const snapshot=useRef({answers,complete:done})
 const dirty=useRef(false)
 function save(submit=false){
  clearTimeout(pending.current)
  if(!signed||!dirty.current)return queue.current
  const body=JSON.stringify({...snapshot.current,submit})
  const revision=version.current
  notify("Saving…")
  queue.current=queue.current.then(async()=>{
   try{
    const response=await fetch(endpoint,{method:"POST",headers:{...headers,"content-type":"application/json"},body})
    if(!response.ok)throw Error(await response.text())
    const {sync}=await response.json()
    if(version.current===revision){dirty.current=false;notify(sync?"Saved · GitHub · "+sync:"Saved")}
   }catch(e){notify(e instanceof Error?e.message:"Save failed")}
  })
  return queue.current
 }
 function change(values:Record<string,string>,complete=done){
  setAnswers(values);setDone(complete)
  snapshot.current={answers:values,complete}
  version.current++
  dirty.current=true
  if(signed){
   clearTimeout(pending.current)
   notify("Unsaved")
   pending.current=setTimeout(save,650)
  }
 }
 useEffect(()=>{
  const hash=()=>setTab(Math.max(0,sections.findIndex(s=>"#"+s.toLowerCase()===location.hash)))
  const guard=(e:BeforeUnloadEvent)=>{if(signed&&dirty.current){e.preventDefault();e.returnValue=true}}
  hash()
  window.addEventListener("hashchange",hash)
  window.addEventListener("beforeunload",guard)
  return ()=>{window.removeEventListener("hashchange",hash);window.removeEventListener("beforeunload",guard);if(pending.current)void save()}
 },[])
 const prompts=(kind:Kind)=>lesson.prompts.filter(p=>p.kind===kind)
 const answer=(id:string,v:string)=>change({...answers,[id]:v})
 function fields(kind:Kind){
  return prompts(kind).map((p,i)=><div className="field" key={p.id}>
  <div id={p.id} className="question"><span>{i+1}.</span><HTML html={p.html}/></div>
  {p.hint&&<details><summary>Why ask this?</summary><HTML html={p.hint}/></details>}
  <textarea aria-labelledby={p.id} placeholder="Write your answer…" value={answers[p.id]||""} onChange={e=>answer(p.id,e.target.value)}/></div>)
 }
 const idFor=(kind:string)=>lesson.id+"/"+kind+"/1"
 async function upload(file?:File){
  if(!file)return
  if(file.size>16*1024*1024)return warn("Choose a file up to 16 MB.")
  loading(true);warn("")
  try{
  const form=new FormData()
  form.set("file",file)
  const result=await fetch(endpoint,{method:"POST",headers,body:form})
  if(!result.ok)throw Error(await result.text())
  const attachment=await result.json()
  setFiles(list=>[...list,attachment])
  }catch(e){warn(e instanceof Error?e.message:"Upload failed")}finally{loading(false)}
 }
 async function remove(file:Attachment){
  if(!confirm("Remove "+file.name+"?"))return
  try{const res=await fetch("/api/files/"+file.id,{method:"DELETE",headers})
  if(!res.ok)throw Error()
  setFiles(list=>list.filter(f=>f.id!==file.id))}catch{warn("Could not remove file.")}
 }
 function select(i:number){
  setTab(i);history.replaceState(null,"","#"+sections[i].toLowerCase())
  document.querySelector(".tabs")?.scrollIntoView({block:"start"})
 }
 const steps=prompts("step")
 return <>
 {!signed&&<p className="notice"><Link href={"/login?next="+pathFor(lesson.id)}>Sign in</Link> before you start to save answers and upload work. Preview edits are temporary.</p>}
 <div className="tabs">{sections.map((s,i)=><button key={s} aria-pressed={i===tab} onClick={()=>select(i)}>{s}</button>)}</div>
 {signed&&<div className="save row"><span>{done?"Completed":"Self-paced lesson"}</span><span aria-live="polite">{note}</span><button onClick={()=>{if(!dirty.current)change(answers);void save()}}>Save now</button></div>}
 {tab===0&&<>
 <h2>Learning outcomes</h2>{fields("outcome")}
 <h2>Resources</h2>
 {prompts("resource").map((p,i,all)=><div key={p.id}>
 {p.hint&&p.hint!==all[i-1]?.hint&&<HTML html={p.hint}/>}
 <div className="resource"><input aria-label={"Mark resource "+(i+1)+" read"} type="checkbox" checked={answers[p.id]==="yes"} onChange={e=>answer(p.id,e.target.checked?"yes":"")}/><HTML html={p.html}/></div></div>)}
 </>}
 {tab===1&&<>
 <h2>{lesson.exercise}</h2>
 {lesson.umbrella&&<Link href="/overview#umbrella-project"><img src="/original/umbrella.svg" alt="Umbrella project"/></Link>}
 <HTML html={lesson.overview}/>
 <h2>Steps</h2><HTML html={lesson.steps}/>
 {steps.length>0&&<div className="checks">{steps.map((p,i)=><label key={p.id}><input type="checkbox" checked={answers[p.id]==="yes"} onChange={e=>answer(p.id,e.target.checked?"yes":"")}/>Step {i+1}</label>)}</div>}
 <h2>Your submission</h2>
 <textarea rows={6} aria-label="Submission" value={answers[idFor("work")]||""} onChange={e=>answer(idFor("work"),e.target.value)} placeholder="Describe your work, paste output or add a project link…"/>
 <button className="outline" onClick={()=>showCode(!code)}><Code2 size={19}/>{code?"Hide code editor":"Open code editor"}</button>
 {code&&<Editor values={Object.fromEntries(["language","indent","code"].map(k=>[k,answers[idFor(k)]]))} update={(k,v)=>answer(idFor(k),v)}/>}
 {signed&&<><label className="upload"><Paperclip size={17}/>{busy?"Uploading…":"Attach file"}<input disabled={busy} type="file" onChange={e=>{void upload(e.target.files?.[0]);e.target.value=""}}/></label><small>Images, common source files, documents, ZIP or media · 16 MB each. Remove secrets before uploading.</small></>}
 {files.map(f=><div className="row resource" key={f.id}><a href={"/api/files/"+f.id}>{f.name}</a><button aria-label={"Remove "+f.name} onClick={()=>remove(f)}><Trash2 size={17}/></button></div>)}
 {error&&<p role="alert">{error}</p>}
 {prompts("activity").length>0&&<><h2>Additional exercises</h2>{fields("activity")}</>}
 </>}
 {tab===2&&<>
 {prompts("question").length>0&&<><h2>Exercise questions</h2>{fields("question")}</>}
 {prompts("embedded").length>0&&<><h2>Questions in the instructions</h2>{fields("embedded")}</>}
 {!prompts("question").length&&!prompts("embedded").length&&<p>This exercise uses the reflection prompts. <button className="text" onClick={()=>select(3)}>Go to reflection</button></p>}
 </>}
 {tab===3&&<><h2>Reflection</h2><p>Reflect on your experience independently or discuss it with a mentor.</p>{fields("reflection")}
 <p>Completion is self-assessed. You can revisit your saved answers at any time.</p>
 {signed?<button className="primary" disabled={busy} onClick={async()=>{loading(true);change(answers,!done);await save(!done);loading(false);if(!dirty.current)router.refresh();else setDone(done)}}><CheckCircle2 size={18}/>{done?"Reopen lesson":"Submit & complete lesson"}</button>:<Link className="primary" href={"/login?next="+pathFor(lesson.id)}>Sign in to submit</Link>}</>}
 <div className="row lessonFoot"><Link href="https://discord.gg/bDVYvG3Czd" target="_blank">Discord help ↗</Link>
 {tab<3?<button className="text" onClick={()=>select(tab+1)}>{sections[tab+1]} <ArrowRight size={18}/></button>:<Link href={next?pathFor(next):"/progress"}>{next?"Next lesson":"My progress"} →</Link>}</div>
 </>
}
